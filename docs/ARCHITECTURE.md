# TransducerLab Platform Architecture

## Goals

Build a dependable, cross-platform loudspeaker engineering system whose catalog can resolve any entered manufacturer, brand, family, model, and configuration using traceable evidence. The shared catalog must grow continuously as users and research agents contribute verified information.

## System boundaries

1. **Client applications** — Windows desktop, web, and mobile. They provide search, model selection, specification display, document access, and simulation UI.
2. **Catalog API** — FastAPI service. It resolves identities, returns accepted specifications and provenance, accepts submissions, and enforces roles.
3. **PostgreSQL** — authoritative shared catalog, claims, resolved values, document metadata, review state, and audit history.
4. **Object storage** — durable PDF binaries and derived page assets. Store by content hash; do not put large PDF binaries in PostgreSQL.
5. **Research workers** — asynchronous discovery, permitted document acquisition, PDF parsing/OCR, multi-model extraction, identity resolution, validation, and review-candidate creation.
6. **Review workflow** — proposed records and claims remain pending until an authorized catalog administrator approves them.

## Identity model

Organization (legal manufacturer/operator) → Brand → Product family → Driver model → Driver configuration.

A model is not a configuration. Coil variants such as D2 and D4 are distinct configurations with their own electrical and measured specifications. The model may have several configurations. A single source document may be linked to multiple models and configurations.

## Evidence model

Raw source claims are immutable observations. Each claim records its source, document version, page, evidence excerpt, raw value, normalized value/unit, test conditions, extraction method, confidence, and review state.

Resolved specifications are the accepted values used by simulation. Each resolved value points to one or more supporting claims. Conflicting claims remain visible with their sources and review status; they are not silently collapsed.

## Document model

A logical document can have multiple immutable versions. Each version has a content hash, original filename, source URL, storage key, page count, rights/archiving status, and retrieval metadata. Documents link to organizations, brands, families, models, and/or configurations. A PDF covering multiple drivers is stored once and linked to every applicable record.

If archiving is not permitted, retain permitted bibliographic metadata and a source link only. Do not redistribute a PDF merely because it is publicly viewable.

## Agent pipeline

1. Discover candidate manufacturer and product sources.
2. Resolve identity against the hierarchy; flag ambiguous matches.
3. Acquire documents only under the acquisition policy.
4. Extract text and page boundaries; OCR scanned pages where permitted.
5. Detect every model and configuration represented in the source.
6. Extract specifications as individual source claims.
7. Normalize units and validate physical relationships without fabricating values.
8. Create pending candidates and a review packet with evidence.
9. Administrator approves or rejects; accepted claims update resolved specifications.
10. Audit all changes.

## Simulation boundary

The catalog API supplies resolved, provenance-bearing parameters. Simulation engines remain separate and consume a stable parameter object. Do not alter existing power calculations, equations, or power UI as part of catalog work unless explicitly requested.

## Initial implementation order

1. Schema and migration tests.
2. API models, repositories, and read-only catalog search.
3. Document metadata and object-storage adapter.
4. PDF extraction and multi-model candidate detection.
5. Specification claim extraction and validation.
6. Authentication, roles, submission, and approval workflow.
7. Client integration and regression tests.
8. Hosting, monitoring, backups, and operational runbooks.
