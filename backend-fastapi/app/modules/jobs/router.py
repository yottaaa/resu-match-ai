from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, role_guard
from app.errors import AppError
from app.modules.applicants.service import applicants_service
from app.modules.jobs.service import jobs_service
from app.schemas import JobCreateRequest, JobUpdateRequest

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

recruiter_only = role_guard("recruiter")


@router.get("")
@router.get("/")
async def list_active():
    return await jobs_service.find_active_jobs()


@router.get("/recruiter")
async def list_for_recruiter(_: CurrentUser = Depends(recruiter_only)):
    jobs = await jobs_service.find_all_jobs()
    result = []
    for job in jobs:
        metrics = await applicants_service.get_metrics_for_job(job["_id"])
        result.append({**job, "metrics": metrics})
    return result


@router.post("/recruiter", status_code=201)
async def create_job(body: JobCreateRequest, _: CurrentUser = Depends(recruiter_only)):
    return await jobs_service.create_job(
        title=body.title,
        department=body.department,
        description=body.description,
        requirements=body.requirements,
        status=body.status,
    )


@router.get("/recruiter/{job_id}")
async def get_recruiter_job_detail(job_id: str, _: CurrentUser = Depends(recruiter_only)):
    job = await jobs_service.find_by_id(job_id)
    if not job:
        raise AppError(404, "Job not found")

    metrics = await applicants_service.get_metrics_for_job(job_id)
    applicants = await applicants_service.find_by_job_sorted_by_score(job_id)
    return {"job": job, "metrics": metrics, "applicants": applicants}


@router.put("/recruiter/{job_id}")
async def update_job(job_id: str, body: JobUpdateRequest, _: CurrentUser = Depends(recruiter_only)):
    update = body.model_dump(exclude_none=True)
    if not update:
        raise AppError(400, "At least one field is required to update")
    return await jobs_service.update_job(job_id, update)


@router.delete("/recruiter/{job_id}")
async def delete_job(job_id: str, _: CurrentUser = Depends(recruiter_only)):
    await jobs_service.delete_job(job_id)
    return {"message": "Job deleted successfully"}


@router.get("/{job_id}")
async def get_by_id(job_id: str):
    job = await jobs_service.find_active_by_id(job_id)
    if not job:
        raise AppError(404, "Job not found")
    return job
