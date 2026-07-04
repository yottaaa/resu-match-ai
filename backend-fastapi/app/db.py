from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.config import settings


class Database:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None


_state = Database()


async def connect_database() -> None:
    _state.client = AsyncIOMotorClient(settings.mongodb_uri)
    _state.db = _state.client[settings.mongodb_db_name]
    # Trigger a round-trip so startup fails fast on bad credentials/URI.
    await _state.db.command("ping")
    print("Connected to MongoDB")


async def disconnect_database() -> None:
    if _state.client is not None:
        _state.client.close()
        _state.client = None
        _state.db = None


def get_db() -> AsyncIOMotorDatabase:
    if _state.db is None:
        raise RuntimeError("Database is not initialised. Call connect_database() first.")
    return _state.db


# Collection accessors (mirror the Mongoose model collection names)
def users_collection():
    return get_db()["users"]


def jobs_collection():
    return get_db()["jobs"]


def applicants_collection():
    return get_db()["applicants"]
