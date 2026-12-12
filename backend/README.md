# TransducerLab Catalog API (initial scaffold)

This is the first read-only API slice. It provides a health endpoint, model/configuration search, and configuration detail with accepted source-linked specifications.

## Local setup

Requires Python 3.11+ and PostgreSQL 14+ with the migration in `database/migrations/001_catalog_documents.sql` applied.

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
Copy-Item .env.example .env
# Edit DATABASE_URL in .env
uvicorn transducerlab_api.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

## Endpoints

- `GET /health`
- `GET /v1/catalog/search?q=JL%20Audio`
- `GET /v1/configurations/{configuration_id}`

Write operations, authentication/authorization, PDF upload/storage, worker queues, and AI ingestion are intentionally not implemented in this initial slice.
