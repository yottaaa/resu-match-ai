"""Helpers to turn raw Mongo documents into JSON-friendly dicts.

The React frontend was written against the Express/Mongoose API, so it expects
`_id` as a string and `createdAt`/`updatedAt` as ISO date strings. These helpers
reproduce that shape.
"""
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId


def _iso(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def jsonify(value: Any) -> Any:
    """Recursively convert ObjectId/datetime values into JSON-serialisable ones."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        return _iso(value)
    if isinstance(value, list):
        return [jsonify(item) for item in value]
    if isinstance(value, dict):
        return {key: jsonify(val) for key, val in value.items()}
    return value


def serialize_doc(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    """Serialise a single Mongo document, dropping the Mongoose `__v` field."""
    if doc is None:
        return None
    result = jsonify(doc)
    result.pop("__v", None)
    return result


def to_object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        from app.errors import AppError

        raise AppError(400, "Invalid ID format")
    return ObjectId(value)
