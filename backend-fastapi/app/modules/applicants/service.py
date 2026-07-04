import os
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId

from app.config import settings
from app.db import applicants_collection, jobs_collection
from app.errors import AppError
from app.serialize import jsonify, serialize_doc

VALID_STATUSES = {"applied", "reviewing", "matched", "rejected"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


class ApplicantsService:
    async def create_applicant(
        self,
        *,
        first_name: str,
        last_name: str,
        email: str,
        job_id: str,
        user_id: str | None,
        resume_path: str,
    ) -> dict[str, Any]:
        if not ObjectId.is_valid(job_id):
            raise AppError(404, "Job not found or inactive")

        job = await jobs_collection().find_one({"_id": ObjectId(job_id)})
        if not job or job.get("status") != "active":
            raise AppError(404, "Job not found or inactive")

        resume_url = f"/uploads/{os.path.basename(resume_path)}"
        now = _now()
        doc: dict[str, Any] = {
            "firstName": first_name,
            "lastName": last_name,
            "email": email.lower(),
            "resumeUrl": resume_url,
            "jobId": ObjectId(job_id),
            "status": "applied",
            "createdAt": now,
            "updatedAt": now,
            "__v": 0,
        }
        if user_id and ObjectId.is_valid(user_id):
            doc["userId"] = ObjectId(user_id)

        result = await applicants_collection().insert_one(doc)
        doc["_id"] = result.inserted_id
        return doc

    async def set_status(self, applicant_id: ObjectId, status: str) -> None:
        await applicants_collection().update_one(
            {"_id": applicant_id},
            {"$set": {"status": status, "updatedAt": _now()}},
        )

    async def apply_evaluation(
        self,
        applicant_id: ObjectId,
        *,
        status: str,
        ai_score: float,
        ai_reason: str | None,
    ) -> None:
        update: dict[str, Any] = {"updatedAt": _now()}
        if status in VALID_STATUSES:
            update["status"] = status
        update["aiScore"] = ai_score
        if ai_reason:
            update["aiReason"] = ai_reason

        await applicants_collection().update_one({"_id": applicant_id}, {"$set": update})

    async def evaluate_and_update(self, applicant_id: ObjectId, resume_path: str) -> None:
        """Run the LangChain resume screener and persist the result.

        Replaces the old n8n forward + callback round-trip. Runs as a background task.
        """
        from app.ai.resume_screener import screen_resume

        await self.set_status(applicant_id, "reviewing")

        try:
            applicant = await applicants_collection().find_one({"_id": applicant_id})
            if not applicant:
                return

            job = await jobs_collection().find_one({"_id": applicant["jobId"]})
            if not job:
                return

            evaluation = await screen_resume(
                resume_path=resume_path,
                description=job.get("description", ""),
                requirements=job.get("requirements", ""),
                threshold=settings.match_threshold,
            )

            status = evaluation["decision"] if evaluation["decision"] in VALID_STATUSES else "reviewing"
            await self.apply_evaluation(
                applicant_id,
                status=status,
                ai_score=evaluation["score"],
                ai_reason=evaluation["reason"],
            )
        except Exception as error:  # noqa: BLE001 - background task must not crash the app
            print(f"[screener] Evaluation failed for applicant {applicant_id}: {error!r}")

    async def get_metrics_for_job(self, job_id: str) -> dict[str, int]:
        col = applicants_collection()
        oid = ObjectId(job_id) if ObjectId.is_valid(job_id) else job_id
        applicants = await col.find({"jobId": oid}).to_list(length=None)

        def count(status: str) -> int:
            return sum(1 for a in applicants if a.get("status") == status)

        return {
            "totalApplicants": len(applicants),
            "applied": count("applied"),
            "reviewing": count("reviewing"),
            "matched": count("matched"),
            "rejected": count("rejected"),
        }

    async def find_by_job_sorted_by_score(self, job_id: str) -> list[dict[str, Any]]:
        col = applicants_collection()
        oid = ObjectId(job_id) if ObjectId.is_valid(job_id) else job_id
        applicants = await col.find({"jobId": oid}).to_list(length=None)

        def sort_key(a: dict[str, Any]):
            score = a.get("aiScore")
            score = score if isinstance(score, (int, float)) else -1
            created = a.get("createdAt") or datetime.min.replace(tzinfo=timezone.utc)
            return (-score, -created.timestamp())

        applicants.sort(key=sort_key)
        return [serialize_doc(a) for a in applicants]

    async def find_by_candidate(self, user_id: str, email: str) -> list[dict[str, Any]]:
        col = applicants_collection()
        or_conditions: list[dict[str, Any]] = [{"email": email.lower()}]
        if ObjectId.is_valid(user_id):
            or_conditions.append({"userId": ObjectId(user_id)})

        applicants = await col.find({"$or": or_conditions}).sort("createdAt", -1).to_list(length=None)

        views: list[dict[str, Any]] = []
        jobs_col = jobs_collection()
        for applicant in applicants:
            job = await jobs_col.find_one({"_id": applicant["jobId"]})
            if not job:
                continue
            views.append(
                {
                    "_id": str(applicant["_id"]),
                    "status": applicant.get("status"),
                    "aiScore": applicant.get("aiScore"),
                    "aiReason": applicant.get("aiReason"),
                    "resumeUrl": applicant.get("resumeUrl"),
                    "createdAt": jsonify(applicant.get("createdAt")),
                    "updatedAt": jsonify(applicant.get("updatedAt")),
                    "job": {
                        "_id": str(job["_id"]),
                        "title": job.get("title"),
                        "department": job.get("department"),
                        "status": job.get("status"),
                    },
                }
            )
        return views

    async def get_dashboard_metrics(self) -> dict[str, int]:
        jobs_col = jobs_collection()
        applicants_col = applicants_collection()
        total_jobs = await jobs_col.count_documents({})
        active_jobs = await jobs_col.count_documents({"status": "active"})
        total_applicants = await applicants_col.count_documents({})
        matched_applicants = await applicants_col.count_documents({"status": "matched"})
        return {
            "totalJobs": total_jobs,
            "activeJobs": active_jobs,
            "totalApplicants": total_applicants,
            "matchedApplicants": matched_applicants,
        }


applicants_service = ApplicantsService()
