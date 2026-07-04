# ResuMatch AI — FastAPI + LangChain Backend

A drop-in replacement for the Express backend (`../backend-express`). It exposes the
**exact same HTTP API** the React frontend expects, backed by the **same MongoDB
collections**, and replaces the two **n8n** workflows with **LangChain** running
in-process:

| Old (n8n)                          | New (LangChain)                                  |
| ---------------------------------- | ------------------------------------------------ |
| Resume Screener Pipeline workflow  | `app/ai/resume_screener.py` (runs on `apply`)    |
| ChatBot workflow                   | `app/ai/chat_agent.py` (tool-calling agent)      |
| OpenRouter Chat Model node         | `ChatOpenAI` pointed at an OpenRouter endpoint   |
| MongoDB Tool / Find documents node | native `motor` queries                           |
| Webhook + callback round-trip      | in-process FastAPI background task               |

## Architecture

```
backend-fastapi/
├── app/
│   ├── main.py              # FastAPI app, CORS, /uploads static, /health, routers
│   ├── config.py            # env-driven settings (pydantic-settings)
│   ├── db.py                # motor client + collection accessors
│   ├── security.py          # bcrypt hashing + JWT (HS256, Express-compatible)
│   ├── dependencies.py      # auth / role guards
│   ├── errors.py            # AppError + JSON error handlers
│   ├── serialize.py         # Mongo doc -> frontend-shaped JSON
│   ├── schemas.py           # pydantic request/response models
│   ├── ai/
│   │   ├── llm.py           # shared ChatOpenAI factory
│   │   ├── resume_screener.py  # PDF -> LLM score/decision/reason
│   │   └── chat_agent.py    # LangChain agent + mongodb_job_search tool + memory
│   └── modules/
│       ├── auth/            # register / login / me
│       ├── jobs/            # public + recruiter CRUD, metrics
│       ├── applicants/      # apply (upload), my-applications, dashboard metrics
│       └── chat/            # POST /api/chat/message
├── scripts/seed.py          # seed sample jobs + demo users
├── run.py                   # uvicorn entrypoint
├── requirements.txt
└── .env.example
```

## Application flow (apply)

1. Candidate submits application (multipart + PDF) → `POST /api/applicants/apply`
2. Backend saves the applicant (`applied`) and stores the PDF in `uploads/`
3. A background task sets status `reviewing`, extracts the PDF text, loads the job,
   and asks the LLM for a `score` / `decision` / `reason`
4. The applicant is updated to `matched` / `rejected` with `aiScore` and `aiReason`
5. Recruiter views sorted applicants in the dashboard

## Prerequisites

- **Python 3.11+**
- **MongoDB** (local or Atlas) — the same database the Express backend used
- An **OpenRouter** (or other OpenAI-compatible) API key for AI features

## Setup

```bash
cd backend-fastapi

python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate

pip install -r requirements.txt

cp .env.example .env   # then edit values (MONGODB_URI, JWT_SECRET, LLM_API_KEY, ...)
```

> Set `JWT_SECRET` to the **same value** the Express backend used if you want existing
> logged-in sessions/tokens to keep working.

### Seed demo data

```bash
python -m scripts.seed
```

| Role      | Email                   | Password                     |
| --------- | ----------------------- | ---------------------------- |
| Candidate | `candidate@example.com` | `please-change-the-password` |
| Recruiter | `recruiter@example.com` | `please-change-the-password` |

### Run

```bash
python run.py
# or:
uvicorn app.main:app --reload --port 3001
```

API at `http://localhost:3001`. Interactive docs at `http://localhost:3001/docs`.
The frontend needs no changes — point `VITE_API_URL` at this server (or leave the
Vite proxy as-is).

## Configuration

| Variable              | Description                                                       |
| --------------------- | ----------------------------------------------------------------- |
| `PORT`                | API server port (default `3001`)                                  |
| `MONGODB_URI`         | MongoDB connection string                                         |
| `MONGODB_DB_NAME`     | Database name (default `resu-match-ai`)                           |
| `UPLOAD_DIR`          | Local folder for resume PDFs (default `uploads`)                  |
| `JWT_SECRET`          | Secret for signing auth tokens (match Express to interop)         |
| `JWT_EXPIRES_IN_DAYS` | Token lifetime in days (default `7`)                              |
| `CORS_ORIGINS`        | Comma-separated origins, or `*`                                   |
| `LLM_API_KEY`         | API key for the OpenAI-compatible endpoint (OpenRouter)           |
| `LLM_BASE_URL`        | Base URL (default `https://openrouter.ai/api/v1`)                 |
| `LLM_MODEL`           | Model id (e.g. `openai/gpt-4o-mini`)                              |
| `LLM_TEMPERATURE`     | Sampling temperature (default `0.2`)                              |
| `MATCH_THRESHOLD`     | Score ≥ threshold ⇒ `matched` (default `75`)                      |
| `CHAT_MEMORY_WINDOW`  | Recent messages retained per chat session (default `20`)          |

> The chat agent uses tool calling, so `LLM_MODEL` must be a model that supports
> function/tool calling.

## API reference

Identical to the Express backend:

| Method | Endpoint                             | Auth        |
| ------ | ------------------------------------ | ----------- |
| POST   | `/api/auth/register`                 | —           |
| POST   | `/api/auth/login`                    | —           |
| GET    | `/api/auth/me`                       | Bearer      |
| GET    | `/api/jobs`                          | —           |
| GET    | `/api/jobs/{id}`                     | —           |
| GET    | `/api/jobs/recruiter`                | recruiter   |
| POST   | `/api/jobs/recruiter`                | recruiter   |
| GET    | `/api/jobs/recruiter/{id}`           | recruiter   |
| PUT    | `/api/jobs/recruiter/{id}`           | recruiter   |
| DELETE | `/api/jobs/recruiter/{id}`           | recruiter   |
| GET    | `/api/applicants/my-applications`    | candidate   |
| GET    | `/api/applicants/dashboard/metrics`  | recruiter   |
| POST   | `/api/applicants/apply`              | candidate   |
| POST   | `/api/chat/message`                  | —           |
| GET    | `/health`                            | —           |

> Note: the old `POST /api/applicants/n8n-callback` endpoint is gone — resume
> evaluation now happens in-process via LangChain, so there is no external callback.
