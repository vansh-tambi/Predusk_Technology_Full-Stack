# NexusExtract - Document Extraction System

## Project Overview
NexusExtract is a high-performance, asynchronous full-stack document processing application designed to extract structured fields and metadata from uploaded documents using a background Celery worker processing pipeline. The backend is decoupled via Redis to ensure standard web iterations (request/response) remain lightweight and non-blocking, scaling smoothly under high load operations.

## Architecture Flow
```text
React Frontend (Upload File) 
   │
   ▼
FastAPI (POST /upload) 
   │  └── Extracts document meta, saves `document` (status: queued) and `job` into Postgres.
   │
   ├──▶ Returns 202 Accepted to Frontend -> Navigates to Polling Dashboard
   │
   ▼  [Triggers Celery Async Function]
Celery Worker Process
   │
   ├──▶ Stages 1-2 (Updates DB: status->processing) -> Publishes status to Redis!
   ├──▶ Stages 3-5 (Simulates processing & AI parsing delay) -> Publishes to Redis!
   ├──▶ Stages 6-8 (Generates extracted payload and saves `result` to Postgres)
   └──▶ Stages 9-10 (Marks status completed) -> Publishes to Redis!
   
[Simultaneously]
FastAPI Redis Listener (Background Task)
   └── Subscribes to Redis `document_progress` channel.
   └── Reads JSON payload -> Asynchronously updates Postgres `job` struct (current_stage, progress).
   
React Frontend
   └── Polls GET /progress/{id}. Shows sleek Framer Motion progress bars until Status = Complete.
```

## Tech Stack
**Frontend:**
- React (scaffolded via Vite)
- TypeScript
- Tailwind CSS 3 (Deep dark mode with custom HSL values)
- Framer Motion (Smooth stage animations)
- Axios & React Router
- Lucide React (Icons)

**Backend:**
- FastAPI (Async framework)
- Python 3.12
- SQLAlchemy (AsyncPG for pure non-blocking IO to the DB)
- PostgreSQL (Primary metadata & data warehouse)
- Redis (Broker, Result Backend, and Pub/Sub channel)
- Celery (Distributed task queue)

## Setup Instructions
To run this application locally, you just need Docker Desktop installed.

1. **Clone the Repo**.
2. **Start the Infrastructure**:
   ```bash
   docker-compose up --build -d
   ```
   *This automatically builds the FastAPI backend, mounts Celery workers, runs Postgres, and caches Redis concurrently.*
3. **Start the Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. **Visit `http://localhost:5173`**.

## API Endpoints
| HTTP Method | Endpoint | Description |
|-----------|-----------|-------------|
| `POST` | `/api/documents/upload` | Ingests `.pdf/.png`, creates Jobs, delegates to Celery. |
| `GET` | `/api/documents/` | Pagination, Filtering (`status`), Search (`filename`). |
| `GET` | `/api/documents/{id}` | Hydrated endpoint returning `doc`, `job`, and `result` tables via joins. |
| `GET` | `/api/documents/progress/{id}` | Lightweight polling endpoint explicitly querying the decoupled `jobs` table tracking progress. |
| `POST` | `/api/documents/retry/{id}` | Triggers `process_document.delay()` again if the document reached the Failed state. |
| `PUT` | `/api/documents/{id}` | Updates AI results (title, summary keywords, category). |
| `POST` | `/api/documents/finalize/{id}` | Swaps boolean tracking to `finalized: true`. |
| `GET` | `/api/documents/export/{id}` | Creates dynamic file stream download of the result in JSON or CSV. |

## Tradeoffs, Assumptions, & Limitations
- **Polling vs WebSockets**: The current system relies on short-polling (every 2 seconds) on the frontend rather than standard WebSockets. While this is extremely easy to scale vertically up to thousands of requests, WebSockets provide better bidirectional streaming capabilities. We used Polling to fulfill immediate time constraints while still decoupling the state machine entirely (via the Redis Listener updater).
- **Assumed Environment Constraints**: Used simulated "random" extraction generation as AI integration (Langchain/OpenAI/AWS Textract) takes highly specified external keys not assumed out of box here.
- **Relational Integrity**: Used `asyncpg` within `AsyncSession Local` for FastAPI. Celery *requires* a synchronous connection, meaning two engine pools connect to the same Postgres base locally.

## Future Improvements
- Implement **Websockets (`/ws/progress/{id}`)** in FastAPI to remove frontend polling entirely, publishing straight back over the wire.
- Embed full JWT User Auth layers. Owner bounds could segment out which users can see which extraction files.
- Move from default FileSystem saving schemas into AWS S3 chunk streams to support multi-gigabyte document rendering.
