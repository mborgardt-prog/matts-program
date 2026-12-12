# Shared Catalog Database

## Technology

Use PostgreSQL for the hosted multi-user catalog. Keep database access behind the API. SQLite may be used for local development and automated tests, but it is not the shared production source of truth.

## Core identity hierarchy

- `organizations`: legal manufacturer or operating company.
- `brands`: brand identity, owned/operated by an organization when known.
- `product_families`: named product series.
- `driver_models`: exact model/generation identity.
- `driver_configurations`: selectable variants such as D2, D4, dual voice coil, impedance, or other manufacturer-defined configuration.

Do not infer an organization from a brand name when ownership is unknown. Unknown identity fields remain null and flagged for review.

## Provenance

- `spec_definitions` defines canonical parameter names and units.
- `spec_claims` stores immutable source observations, including raw and normalized values, source/document/page, evidence, conditions, extraction method, confidence, and review state.
- `resolved_specs` stores the current accepted value for a configuration and parameter, with a reference to its supporting claim.
- Conflicts remain in `spec_claims`; resolution is an explicit reviewed action.

## Documents

- `documents` identifies a logical document.
- `document_versions` stores immutable revisions, SHA-256, source URL, filename, object key, page count, and rights status.
- `document_links` associates one document version with multiple catalog entities.
- `document_pages` stores extracted page text and extraction metadata for search and evidence review.

Binary PDFs belong in S3-compatible object storage, not a database byte column. Content-hash deduplication prevents duplicate storage. Keep original bytes unchanged.

## Ingestion and audit

`source_registry` tracks approved source domains/APIs and access constraints. `ingestion_jobs` tracks worker jobs. `ingestion_candidates` holds unapproved identity/configuration candidates. `agent_runs` records agent activity. `audit_events` records material changes and approvals.

## Access model

- Visitor: read public catalog fields and permitted documents.
- Registered user: search and submit candidates.
- Trusted contributor: submit evidence and respond to review.
- Catalog administrator: approve identities, claims, resolved values, and document-rights decisions.

The API enforces role checks. Never rely on client-side hiding as authorization.

## Operational requirements

Use migrations, foreign keys, uniqueness constraints, transactions, backups, restore tests, and audit logs. Secrets are environment variables or managed secrets, never repository files. Document retention and redistribution depend on source rights and policy.
