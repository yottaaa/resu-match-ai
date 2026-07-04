"""Seed sample jobs and demo users (mirrors the Express `npm run seed`).

Run from the backend-fastapi directory:  python -m scripts.seed
"""
import asyncio
from datetime import datetime, timezone

from app.db import connect_database, disconnect_database, jobs_collection, users_collection
from app.security import hash_password

SEED_JOBS = [
    {
        "title": "Senior Full-Stack Developer",
        "department": "Engineering",
        "description": "We are looking for an experienced full-stack developer to build scalable web applications using React, Node.js, and MongoDB.",
        "requirements": "5+ years experience, TypeScript, React, Node.js, MongoDB, REST APIs, CI/CD",
        "status": "active",
    },
    {
        "title": "Product Designer",
        "department": "Design",
        "description": "Join our design team to create intuitive user experiences for our ATS platform and related products.",
        "requirements": "3+ years UX/UI design, Figma, design systems, user research, prototyping",
        "status": "active",
    },
    {
        "title": "DevOps Engineer",
        "department": "Infrastructure",
        "description": "Help us build and maintain cloud infrastructure, CI/CD pipelines, and monitoring for our automation platform.",
        "requirements": "AWS/GCP, Docker, Kubernetes, Terraform, monitoring tools",
        "status": "active",
    },
    {
        "title": "Data Analyst",
        "department": "Analytics",
        "description": "Analyze hiring funnel metrics and candidate data to drive recruiting decisions.",
        "requirements": "SQL, Python, data visualization, statistics, MongoDB aggregation",
        "status": "inactive",
    },
]

SEED_USERS = [
    {
        "firstName": "Jane",
        "lastName": "Candidate",
        "email": "candidate@example.com",
        "password": "please-change-this-password",
        "role": "candidate",
    },
    {
        "firstName": "John",
        "lastName": "Recruiter",
        "email": "recruiter@example.com",
        "password": "please-change-this-password",
        "role": "recruiter",
    },
]


async def seed() -> None:
    await connect_database()
    now = datetime.now(timezone.utc)

    jobs_col = jobs_collection()
    if await jobs_col.count_documents({}) == 0:
        await jobs_col.insert_many(
            [{**job, "createdAt": now, "updatedAt": now, "__v": 0} for job in SEED_JOBS]
        )
        print(f"Seeded {len(SEED_JOBS)} jobs.")
    else:
        count = await jobs_col.count_documents({})
        print(f"Database already has {count} jobs. Skipping job seed.")

    users_col = users_collection()
    if await users_col.count_documents({}) == 0:
        docs = [
            {
                "firstName": user["firstName"],
                "lastName": user["lastName"],
                "email": user["email"],
                "password": hash_password(user["password"]),
                "role": user["role"],
                "createdAt": now,
                "updatedAt": now,
                "__v": 0,
            }
            for user in SEED_USERS
        ]
        await users_col.insert_many(docs)
        print(f"Seeded {len(SEED_USERS)} users.")
        print("  Candidate: candidate@example.com / password123")
        print("  Recruiter: recruiter@example.com / password123")
    else:
        count = await users_col.count_documents({})
        print(f"Database already has {count} users. Skipping user seed.")

    await disconnect_database()


if __name__ == "__main__":
    asyncio.run(seed())
