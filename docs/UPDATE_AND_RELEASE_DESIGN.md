# TransducerLab update and release design

## Separate software from user data

Application releases and catalog content are separate update streams.

- **Application release:** UI, simulation modules, bug fixes, and features.
- **Catalog refresh:** new models, configurations, source documents, claims, and corrections.
- **User data:** local preferences, user-created designs, measurements, and local documents.
- **Shared service data:** centrally managed catalog records and permitted document archive.

An ordinary application update must never replace or reset the catalog or user-data stores.

## Update channels

- **Development:** active work and experimental features.
- **Beta:** opt-in preview for testing.
- **Stable:** approved releases suitable for normal use.

Users can select whether to receive update notifications and whether eligible low-risk updates may install automatically. Major releases, simulation behavior changes, and data migrations require explicit approval.

## Safe update transaction

1. Verify the release signature and compatibility metadata.
2. Check available disk space and application health.
3. Create and verify a restorable backup of affected data.
4. Download and stage the new application version side-by-side.
5. Run preflight checks and database migration dry-run where supported.
6. Apply migrations transactionally where possible, with a recorded migration version.
7. Switch the application to the new version.
8. Run health checks and a small regression suite.
9. Mark the release successful only after checks pass.
10. If a check fails, restore the previous application version and execute the documented data-recovery path.

Do not assume that rolling back application binaries automatically reverses a database migration. Migrations must be backward-compatible where possible; otherwise require a verified backup and an explicit migration/rollback plan.

## Backups and retention

- Back up the local database and user-created data before any risky update.
- Verify backups by checking integrity and performing periodic restore tests.
- Keep multiple restore points, including a pre-update snapshot.
- Keep original PDF binaries and document versions independent of application packages.
- Never delete user data as a side effect of uninstalling or updating the application.

## Release engineering

Every release should have a version, changelog, compatibility declaration, checksums/signature, test results, and rollback notes. Build artifacts should be immutable once published. CI should run syntax checks, unit tests, database migration tests, and regression tests before a release can be promoted.

## Current implementation status

This document defines the intended behavior. The automatic updater, signed release pipeline, backup/restore orchestration, and rollback manager have not yet been implemented.
