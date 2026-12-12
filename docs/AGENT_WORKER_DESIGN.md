# TransducerLab background agent and worker design

## Purpose

TransducerLab should be able to perform lengthy catalog research and document processing in the background while the user continues using the application. These are application-owned workers, separate from the conversational assistant used to develop the software.

## Initial agent roles

1. **Source discovery worker** — finds official manufacturer product pages, datasheets, permitted APIs, and other traceable sources.
2. **Document acquisition worker** — retrieves permitted documents, computes hashes, deduplicates files, records rights status, and stores approved archives.
3. **PDF/OCR worker** — extracts page-specific text and tables; detects scanned pages and invokes OCR when appropriate.
4. **Product identity worker** — separates manufacturer, brand, family, exact model, generation, and configuration. It must identify multiple products/configurations in one source.
5. **Specification extraction worker** — proposes parameter claims with units, test conditions, source URL/document, page number, evidence excerpt, and confidence.
6. **Validation worker** — checks units, physical plausibility, duplicate claims, source conflicts, and cross-parameter consistency. It must not silently overwrite conflicting claims.
7. **Catalog review assistant** — prepares a concise evidence-backed review package for an authorized human approver.
8. **Regression/test worker** — runs application tests and reports failures. Coding agents may propose changes on isolated branches but cannot silently publish to the stable branch.

## Job lifecycle

Use a durable queue and explicit state transitions:

`queued -> running -> needs_review | succeeded | retry_wait -> failed`

Each job records:
- job type, input, requester or schedule, and priority;
- attempt count, timestamps, worker version, and status;
- source/document references and output artifact references;
- structured logs, warnings, and error details;
- approval state and audit events.

Jobs must be idempotent, retryable, rate-limited, and safe to resume after worker restarts. Failed jobs must remain inspectable rather than disappearing.

## Human approval boundaries

- Research and extraction workers may discover sources and propose claims.
- Workers must not invent missing values or convert uncertain identity matches into confirmed records.
- Official catalog values require authorized review according to the catalog's approval policy.
- Copyright, licensing, robots, rate limits, and source terms must be respected. If archiving or redistribution is not permitted, keep a permitted reference link and rights metadata instead.
- Code agents may work in feature branches and submit proposed changes; stable releases require tests and approval.
- Destructive actions, schema migrations with data risk, and production releases require explicit approval.

## Execution architecture

Keep the API responsive by running background workers as separate processes. Start with a durable queue abstraction and a worker interface so the implementation can evolve from local development to hosted infrastructure without changing the UI or domain contracts. A Redis-backed queue (for example, Dramatiq or Celery) is a suitable hosted implementation; the queue provider should remain replaceable.

The UI should show queued/running/review/failed states, progress, source evidence, and a way to cancel or retry eligible jobs.

## Operational controls

Provide per-agent enable/disable switches, schedules, concurrency limits, source-domain allow/deny rules, retry limits, budget limits where applicable, and a complete audit trail. No agent should be granted broad database or repository write access when a narrower capability is sufficient.
