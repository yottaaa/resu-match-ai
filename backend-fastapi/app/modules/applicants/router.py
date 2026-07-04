import os
import random
import time

from bson import ObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, UploadFile
from fastapi.responses import JSONResponse

from app.config import settings
from app.dependencies import CurrentUser, get_current_user, role_guard
from app.errors import AppError
from app.modules.applicants.service import applicants_service
from app.modules.auth.service import auth_service

router = APIRouter(prefix="/api/applicants", tags=["applicants"])

candidate_only = role_guard("candidate")
recruiter_only = role_guard("recruiter")

MAX_RESUME_BYTES = 10 * 1024 * 1024


@router.get("/my-applications")
async def my_applications(current: CurrentUser = Depends(candidate_only)):
    user = await auth_service.get_user_by_id(current.user_id)
    return await applicants_service.find_by_candidate(current.user_id, user.email)


@router.get("/dashboard/metrics")
async def dashboard_metrics(_: CurrentUser = Depends(recruiter_only)):
    return await applicants_service.get_dashboard_metrics()


@router.post("/apply", status_code=202)
async def apply(
    background_tasks: BackgroundTasks,
    firstName: str = Form(...),
    lastName: str = Form(...),
    email: str = Form(...),
    jobId: str = Form(...),
    resume: UploadFile = File(...),
    current: CurrentUser = Depends(candidate_only),
):
    if resume.content_type != "application/pdf":
        raise AppError(400, "Only PDF files are allowed")

    contents = await resume.read()
    if len(contents) > MAX_RESUME_BYTES:
        raise AppError(400, "File too large")

    os.makedirs(settings.upload_dir, exist_ok=True)
    unique_suffix = f"{int(time.time() * 1000)}-{random.randint(0, 1_000_000_000)}"
    safe_name = os.path.basename(resume.filename or "resume.pdf")
    resume_path = os.path.join(settings.upload_dir, f"{unique_suffix}-{safe_name}")

    with open(resume_path, "wb") as handle:
        handle.write(contents)

    applicant = await applicants_service.create_applicant(
        first_name=firstName,
        last_name=lastName,
        email=email,
        job_id=jobId,
        user_id=current.user_id,
        resume_path=resume_path,
    )

    applicant_id: ObjectId = applicant["_id"]
    background_tasks.add_task(applicants_service.evaluate_and_update, applicant_id, resume_path)

    return JSONResponse(
        status_code=202,
        content={
            "message": "Application received. AI evaluation is running in the background.",
            "applicant": {
                "id": str(applicant_id),
                "firstName": applicant["firstName"],
                "lastName": applicant["lastName"],
                "email": applicant["email"],
                "status": "reviewing",
            },
        },
    )
