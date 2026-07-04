from datetime import datetime, timezone
from typing import Any

from bson import ObjectId

from app.db import jobs_collection
from app.errors import AppError
from app.serialize import serialize_doc, to_object_id


def _now() -> datetime:
    return datetime.now(timezone.utc)


class JobsService:
    async def find_active_jobs(self) -> list[dict[str, Any]]:
        docs = await jobs_collection().find({"status": "active"}).sort("createdAt", -1).to_list(length=None)
        return [serialize_doc(d) for d in docs]

    async def find_all_jobs(self) -> list[dict[str, Any]]:
        docs = await jobs_collection().find().sort("createdAt", -1).to_list(length=None)
        return [serialize_doc(d) for d in docs]

    async def find_by_id(self, job_id: str) -> dict[str, Any] | None:
        oid = to_object_id(job_id)
        return serialize_doc(await jobs_collection().find_one({"_id": oid}))

    async def find_active_by_id(self, job_id: str) -> dict[str, Any] | None:
        oid = to_object_id(job_id)
        return serialize_doc(await jobs_collection().find_one({"_id": oid, "status": "active"}))

    async def create_job(
        self,
        *,
        title: str,
        department: str,
        description: str,
        requirements: str,
        status: str = "active",
    ) -> dict[str, Any]:
        now = _now()
        doc = {
            "title": title,
            "department": department,
            "description": description,
            "requirements": requirements,
            "status": status,
            "createdAt": now,
            "updatedAt": now,
            "__v": 0,
        }
        result = await jobs_collection().insert_one(doc)
        doc["_id"] = result.inserted_id
        return serialize_doc(doc)

    async def update_job(self, job_id: str, update: dict[str, Any]) -> dict[str, Any]:
        oid = to_object_id(job_id)
        clean = {k: v for k, v in update.items() if v is not None}
        clean["updatedAt"] = _now()

        result = await jobs_collection().find_one_and_update(
            {"_id": oid},
            {"$set": clean},
            return_document=True,
        )
        if not result:
            raise AppError(404, "Job not found")
        return serialize_doc(result)

    async def delete_job(self, job_id: str) -> None:
        oid = to_object_id(job_id)
        result = await jobs_collection().find_one_and_delete({"_id": oid})
        if not result:
            raise AppError(404, "Job not found")


jobs_service = JobsService()
