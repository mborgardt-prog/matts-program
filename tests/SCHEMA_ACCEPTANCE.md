# Catalog Schema Acceptance Checks

Run the PostgreSQL migration against a clean PostgreSQL 14+ test database.

Required checks:
- Migration applies cleanly and can be tracked by the migration runner.
- Organization, brand, family, model, and configuration foreign keys work.
- A single model accepts separate D2 and D4 configuration rows.
- Duplicate configuration code within one model is rejected.
- One document version can link to multiple models/configurations.
- A source claim retains its source URL or document version, page, raw value, normalized value, and evidence excerpt.
- A resolved specification points to an accepted source claim.
- Conflicting claims can coexist without overwriting one another.
- Deleting a model cascades its configurations and their claims/resolved values.
- Document version SHA-256 is unique for deduplication.
- Pending candidates remain separate from approved catalog records.

The initial SQLite migration validation performed locally is documented in the development package. This PostgreSQL migration still requires execution against a live PostgreSQL test instance before it can be marked validated.
