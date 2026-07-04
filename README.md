# ResuMatch AI — Application Tracking System

A full-stack ATS with separate **Candidate** and **Recruiter** portals, a shared **React** frontend, **MongoDB**, and two interchangeable backend options:

| Backend | Folder | AI approach |
|---|---|---|
| **Express + n8n** | `backend-express/` | External n8n workflows (webhooks + callback) |
| **FastAPI + LangChain** | `backend-fastapi/` | In-process LangChain agents (no n8n required) |

Both backends expose the **same HTTP API** on port `3001`. The frontend works with either one — pick the stack that fits your setup.

---

## Project structure

```
resu-match-ai/
├── backend-express/     # Express + TypeScript + Mongoose + n8n webhooks
│   └── src/modules/
│       ├── auth/            # Registration, login, JWT
│       ├── jobs/            # Job listings & recruiter CRUD
│       ├── applicants/      # Applications, uploads, n8n integration
│       └── chat/            # Forwards chat to n8n webhook
├── backend-fastapi/     # FastAPI + motor + LangChain (drop-in replacement)
│   └── app/
│       ├── ai/              # resume_screener.py, chat_agent.py
│       └── modules/         # auth, jobs, applicants, chat
└── frontend/            # React + Vite + Tailwind CSS
    └── src/pages/       # Job board, application flow, recruiter dashboard
```

See also: [`backend-fastapi/README.md`](backend-fastapi/README.md) for FastAPI-specific architecture details.

---

## Architecture comparison

### Express + n8n — resume screening

AI runs **outside** the API in n8n. Express saves the application, triggers a webhook, and waits for n8n to call back with the score.

```mermaid
sequenceDiagram
    participant C as Candidate
    participant FE as React Frontend
    participant API as Express API
    participant DB as MongoDB
    participant N8N as n8n Workflow
    participant LLM as LLM via n8n

    C->>FE: Apply with PDF resume
    FE->>API: POST /api/applicants/apply
    API->>DB: Save applicant (status: applied)
    API->>API: Store PDF in uploads/
    API->>N8N: Webhook (applicant data + resume binary)
    N8N->>LLM: Extract text, score vs job description
    LLM-->>N8N: aiScore, status, reason
    N8N->>API: POST /api/applicants/n8n-callback
    API->>DB: Update applicant (matched / rejected)
    Note over FE,DB: Recruiter dashboard reads sorted applicants from MongoDB
```

### FastAPI + LangChain — resume screening

AI runs **inside** the API as a background task. No external webhook or callback.

```mermaid
sequenceDiagram
    participant C as Candidate
    participant FE as React Frontend
    participant API as FastAPI API
    participant DB as MongoDB
    participant LC as LangChain resume_screener

    C->>FE: Apply with PDF resume
    FE->>API: POST /api/applicants/apply
    API->>DB: Save applicant (status: applied)
    API->>API: Store PDF in uploads/
    API-->>FE: 201 Created (immediate response)
    API->>API: Background task (status: reviewing)
    API->>LC: Extract PDF text + job requirements → LLM
    LC-->>API: score, decision, reason
    API->>DB: Update applicant (matched / rejected + aiScore)
    Note over FE,DB: Recruiter dashboard reads sorted applicants from MongoDB
```

### Express + n8n — job-search chatbot

The chat widget hits Express, which proxies each message to an n8n chat workflow.

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Chat Widget
    participant API as Express API
    participant N8N as n8n Chat Workflow
    participant DB as MongoDB
    participant LLM as LLM via n8n

    U->>FE: "What React jobs are open?"
    FE->>API: POST /api/chat/message
    API->>N8N: Forward message + sessionId
    N8N->>DB: MongoDB tool — search active jobs
    DB-->>N8N: Job listings
    N8N->>LLM: Generate reply from DB results
    LLM-->>N8N: Response text
    N8N-->>API: Reply
    API-->>FE: { reply, sessionId }
```

### FastAPI + LangChain — job-search chatbot

The same chat endpoint is handled in-process by a LangChain tool-calling agent.

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Chat Widget
    participant API as FastAPI API
    participant LC as LangChain chat_agent
    participant DB as MongoDB
    participant LLM as OpenRouter / OpenAI-compatible

    U->>FE: "What React jobs are open?"
    FE->>API: POST /api/chat/message
    API->>LC: Agent invoke (session memory)
    LC->>LLM: Decide to call mongodb_job_search tool
    LC->>DB: Query active jobs (motor)
    DB-->>LC: Job listings
    LC->>LLM: Generate reply from tool results
    LLM-->>LC: Response text
    LC-->>API: Reply
    API-->>FE: { reply, sessionId }
```

### Side-by-side summary

```mermaid
flowchart LR
    subgraph Express["Express + n8n"]
        E1[Express API] --> N1[n8n Resume Workflow]
        N1 --> E1
        E2[Express API] --> N2[n8n Chat Workflow]
        N2 --> E2
    end

    subgraph FastAPI["FastAPI + LangChain"]
        F1[FastAPI API] --> L1[resume_screener.py]
        L1 --> F1
        F2[FastAPI API] --> L2[chat_agent.py]
        L2 --> F2
    end

    FE[React Frontend] --> E1
    FE --> F1
    E1 --> DB[(MongoDB)]
    F1 --> DB
```

| Concern | Express + n8n | FastAPI + LangChain |
|---|---|---|
| Runtime | Node.js 18+ | Python 3.11+ |
| Extra services | n8n instance | OpenRouter (or OpenAI-compatible) API key |
| Resume AI | `N8N_WEBHOOK_URL` → callback | `app/ai/resume_screener.py` (background task) |
| Chat AI | `N8N_CHAT_WEBHOOK_URL` | `app/ai/chat_agent.py` (tool-calling agent) |
| n8n callback endpoint | `POST /api/applicants/n8n-callback` | Not used |
| API docs | — | `http://localhost:3001/docs` |

> Run **one** backend at a time on port `3001`.

---

## Prerequisites

Shared:

- **MongoDB** — local install or Atlas URI
- **Node.js** 18+ — frontend (and Express backend)

Backend-specific:

- **n8n** — required for Express path only ([workflow setup below](#n8n-workflow-setup-express-backend-only))
- **Python 3.11+** — required for FastAPI path only
- **LLM API key** — required for FastAPI path only (OpenRouter by default)

---

## Shared setup

### 1. Start MongoDB

```bash
# Local MongoDB (if installed as a service)
mongod

# Or use Docker
docker run -d -p 27017:27017 --name mongodb mongo:7
```

### 2. Install and run the frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

App available at `http://localhost:5173`

| Variable | Description |
|---|---|
| `VITE_API_URL` | Leave empty in dev (Vite proxies to `localhost:3001`). Set to your API URL in production. |

### 3. Seed demo data

Edit the `backend-express/src/scripts/seed.ts` or `backend-fastapi/scripts/seed.py`
Seed **once** against your MongoDB database (either backend's seed script works on an empty DB):

---

## Option A — Express + n8n backend
### Install and configure

```bash
cd backend-express
npm install
cp .env.example .env
# Edit .env: MONGODB_URI, N8N_WEBHOOK_URL, N8N_CALLBACK_SECRET, N8N_CHAT_WEBHOOK_URL, JWT_SECRET
```

**Environment variables (`backend-express/.env`)**

| Variable | Description |
|---|---|
| `PORT` | API server port (default `3001`) |
| `MONGODB_URI` | MongoDB connection string |
| `UPLOAD_DIR` | Local folder for resume PDFs (default `uploads`) |
| `N8N_WEBHOOK_URL` | n8n webhook for resume evaluation |
| `N8N_CALLBACK_SECRET` | Shared secret n8n sends in `x-n8n-callback-secret` header |
| `N8N_CHAT_WEBHOOK_URL` | n8n webhook for the job-search chatbot |
| `N8N_CHAT_TIMEOUT_MS` | Chat webhook timeout in ms (default `120000`) |
| `PUBLIC_BASE_URL` | Public URL of this API (for resume links in n8n payload) |
| `JWT_SECRET` | Secret for signing auth tokens |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |

### Seed and run

```bash
cd backend-express
npm run seed
npm run dev
```

API at `http://localhost:3001`

---

## Option B — FastAPI + LangChain backend

Drop-in replacement for Express. Same routes, same MongoDB collections, AI runs in-process via LangChain.

| n8n workflow | LangChain module |
|---|---|
| Resume Screener Pipeline | `app/ai/resume_screener.py` |
| ChatBot workflow | `app/ai/chat_agent.py` |
| OpenRouter Chat Model node | `ChatOpenAI` (OpenRouter-compatible endpoint) |
| MongoDB Tool node | Native `motor` queries |
| Webhook + callback round-trip | FastAPI background task |

### Install and configure

```bash
cd backend-fastapi

python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit .env: MONGODB_URI, JWT_SECRET, LLM_API_KEY
```

> Set `JWT_SECRET` to the **same value** as Express if you want existing JWT tokens to keep working.

**Environment variables (`backend-fastapi/.env`)**

| Variable | Description |
|---|---|
| `PORT` | API server port (default `3001`) |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB_NAME` | Database name (default `resu-match-ai`) |
| `UPLOAD_DIR` | Local folder for resume PDFs (default `uploads`) |
| `JWT_SECRET` | Secret for signing auth tokens |
| `JWT_EXPIRES_IN_DAYS` | Token lifetime in days (default `7`) |
| `CORS_ORIGINS` | Comma-separated origins, or `*` |
| `LLM_API_KEY` | API key for OpenRouter (or other OpenAI-compatible endpoint) |
| `LLM_BASE_URL` | Base URL (default `https://openrouter.ai/api/v1`) |
| `LLM_MODEL` | Model id (e.g. `openai/gpt-4o-mini`) — must support tool calling for chat |
| `LLM_TEMPERATURE` | Sampling temperature (default `0.2`) |
| `MATCH_THRESHOLD` | Score ≥ threshold ⇒ `matched` (default `75`) |
| `CHAT_MEMORY_WINDOW` | Recent messages retained per chat session (default `20`) |

### Seed and run

```bash
cd backend-fastapi
python -m scripts.seed
uvicorn app.main:app --reload --port 3001
```

API at `http://localhost:3001` · Interactive docs at `http://localhost:3001/docs`

---

## n8n workflow setup (Express backend only)

Skip this section if you use the FastAPI + LangChain backend.

### Resume evaluation workflow

Create a workflow in n8n with these nodes:

#### 1. Webhook (trigger)

- **Method:** POST
- **Path:** `resume-evaluate` (or match your `N8N_WEBHOOK_URL`)
- **Response mode:** Immediately
- **Binary data:** enabled (receives `resume` PDF field)

**Incoming fields from the ATS:**

| Field | Type |
|---|---|
| `applicantId` | string |
| `firstName` | string |
| `lastName` | string |
| `email` | string |
| `jobId` | string |
| `resumeUrl` | string |
| `callbackUrl` | string |
| `resume` | binary (PDF) |

#### 2. AI evaluation node(s)

Add your LLM / scoring logic. Produce:

- `aiScore` (number 0–100)
- `status` (`matched` if score ≥ threshold, else `rejected`)

#### 3. HTTP Request (callback)

- **Method:** POST
- **URL:** `{{ $json.callbackUrl }}` (or `http://localhost:3001/api/applicants/n8n-callback`)
- **Headers:**
  - `x-n8n-callback-secret`: your `N8N_CALLBACK_SECRET` value
  - `Content-Type`: `application/json`
- **Body (JSON):**

```json
{
  "applicantId": "{{ $('Webhook').item.json.applicantId }}",
  "status": "matched",
  "aiScore": 85
}
```

### Chat workflow

Create a separate n8n workflow triggered by a webhook at the path configured in `N8N_CHAT_WEBHOOK_URL` (default `http://localhost:5678/webhook/chat`). It should accept `message` and `sessionId`, use a MongoDB tool to search active jobs, and return a text reply.

---

## API reference

Both backends implement the same routes unless noted.

### Auth

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create candidate or recruiter account |
| POST | `/api/auth/login` | Sign in and receive JWT |
| GET | `/api/auth/me` | Get current user (Bearer token required) |

**Register body:**

```json
{
  "firstName": "Jane",
  "lastName": "Doe",
  "email": "jane@example.com",
  "password": "password123",
  "role": "candidate"
}
```

`role` must be `candidate` or `recruiter`.

### Jobs (public / candidate)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/jobs` | List active jobs |
| GET | `/api/jobs/:id` | Get active job details |

### Jobs (recruiter)

| Method | Endpoint | Auth |
|---|---|---|
| GET | `/api/jobs/recruiter` | recruiter |
| POST | `/api/jobs/recruiter` | recruiter |
| GET | `/api/jobs/recruiter/:id` | recruiter |
| PUT | `/api/jobs/recruiter/:id` | recruiter |
| DELETE | `/api/jobs/recruiter/:id` | recruiter |

### Applicants

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| POST | `/api/applicants/apply` | candidate | multipart/form-data |
| GET | `/api/applicants/my-applications` | candidate | |
| GET | `/api/applicants/dashboard/metrics` | recruiter | |
| POST | `/api/applicants/n8n-callback` | — | **Express + n8n only** (secret header) |

**Apply endpoint fields:**

```
Content-Type: multipart/form-data

firstName: string
lastName: string
email: string
jobId: string (MongoDB ObjectId)
resume: file (PDF only, max 10 MB)
```

### Chat

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat/message` | Job-search chatbot (`message`, `sessionId`) |

Express forwards to n8n; FastAPI handles via LangChain agent.

### Health

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check (FastAPI; Express may vary) |

---

## Frontend routes

| Route | Role | Description |
|---|---|---|
| `/` | Public | Job board |
| `/jobs/:id` | Public view; candidate auth to apply | Job details + application form |
| `/login/candidate` | — | Candidate sign in |
| `/login/recruiter` | — | Recruiter sign in |
| `/register/candidate` | — | Create candidate account |
| `/register/recruiter` | — | Create recruiter account |
| `/recruiter` | Recruiter (protected) | Dashboard with metrics |
| `/recruiter/jobs/:id` | Recruiter (protected) | Applicant table sorted by AI score |

The floating **chat widget** is available on public pages and calls `POST /api/chat/message`.

---

## Production build

```bash
# Express backend
cd backend-express
npm run build
npm start

# FastAPI backend
cd backend-fastapi
uvicorn app.main:app --host 0.0.0.0 --port 3001

# Frontend
cd frontend
# Set VITE_API_URL=http://your-api-host:3001
npm run build
npm run preview
```

---

## Tech stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Lucide icons, shadcn-style UI components
- **Backend (option A):** Express.js, TypeScript, Mongoose, Multer, n8n webhooks
- **Backend (option B):** FastAPI, motor, LangChain, pypdf, bcrypt, python-jose
- **Database:** MongoDB (shared collections)
- **AI (option A):** n8n workflows + external LLM nodes
- **AI (option B):** LangChain in-process (`ChatOpenAI` via OpenRouter)
