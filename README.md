# TransducerLab

TransducerLab is being rebuilt as a cross-platform loudspeaker engineering application backed by a shared, source-traceable speaker knowledge catalog.

## Project status

This repository is the new platform foundation. The existing implementation is preserved on branch `backup/pre-transducerlab-rebuild-2026-12-12`.

The current commit establishes the architecture, data model, acquisition rules, deployment plan, and first catalog migration. It is not yet a deployed hosted service. API, authentication, PDF ingestion, AI research workers, and client integration remain implementation work.

## Product principles

- Resolve manufacturer, brand, family, exact model, and configuration as separate identities.
- Treat D2 and D4 (and other variants) as separate selectable configurations.
- Never invent manufacturer identity or missing specifications.
- Preserve conflicting source claims; never silently overwrite provenance.
- Link each specification to its source document, revision, page, and evidence.
- Store one PDF once and link it to every model/configuration it covers.
- Keep catalog services separate from simulation calculations and existing power UI.
- Use one shared expandable catalog for all connected clients.

## Planned platform

- GitHub: source control and CI.
- FastAPI: catalog and document API.
- PostgreSQL: shared catalog and authentication.
- S3-compatible object storage (planned Cloudflare R2): PDF archive.
- Background workers: discovery, download, extraction/OCR, identity resolution, validation, and review queue.
- Windows, web, and mobile clients: consume the same API.

See [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE_ARCHITECTURE.md), [Acquisition policy](docs/DATA_ACQUISITION_POLICY.md), and [Publishing plan](docs/PUBLISHING_AND_DEPLOYMENT.md).

## First migration

The initial PostgreSQL migration is in `database/migrations/001_catalog_documents.sql`. It defines identity, configurations, source claims, resolved specifications, document versions, document links, ingestion jobs, and audit records.

## Not yet configured

No production database, object-storage bucket, API host, credentials, or deployment has been created. Infrastructure accounts and secrets must be owned by the project owner and supplied through secure environment settings, never committed to Git.
