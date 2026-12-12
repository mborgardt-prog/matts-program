# Publishing and Deployment Plan

## Proposed services

- GitHub: private source repository and automated CI.
- Supabase PostgreSQL/Auth: shared relational catalog and identity.
- Cloudflare R2: permitted PDF binaries and derived assets.
- FastAPI on Render: catalog API.
- Separate worker service: long-running research, extraction, OCR, and validation jobs.
- GitHub Actions: tests and controlled deployments.

These are proposed choices, not provisioned services. No production infrastructure or account credentials are configured by this repository.

## Environments

Maintain local development, staging, and production separately. Use independent databases and storage buckets. Production secrets must be configured in the hosting provider's secret manager.

## Deployment sequence

1. Provision database, storage, API host, and worker.
2. Configure TLS, environment variables, service identities, and least-privilege access.
3. Apply versioned database migrations.
4. Deploy API and worker separately.
5. Configure object-storage lifecycle, access policies, and backups.
6. Run smoke tests and migration verification.
7. Connect clients to the versioned API endpoint.

## Security and operations

- Keep this repository private while the platform is under development.
- Never commit API keys, passwords, database URLs, signing secrets, or private PDFs.
- Use role-based authorization and audit administrative changes.
- Restrict object access; use short-lived signed download URLs where appropriate.
- Enable database backups and periodically test restoration.
- Monitor API errors, worker failures, queue depth, storage usage, and ingestion outcomes.
- Keep catalog and PDF storage independent of source control.

## Ownership boundary

The project owner controls service accounts, billing, credentials, and final administrative authority. Automation can research, extract, validate, and prepare catalog changes within granted permissions; it must not claim ownership of external infrastructure.
