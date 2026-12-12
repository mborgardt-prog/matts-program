# TransducerLab product rules and modular design

## Product direction

TransducerLab is a continuously evolving loudspeaker engineering workbench. Development does not stop at first publication. The application must support frequent feature additions, refinements, corrections, and releases without destabilizing existing engineering behavior or user data.

## Non-negotiable visual baseline

The existing supplied TransducerLab interface is the visual baseline.

- Preserve its current color palette, overall layout, controls, graphs, engineering objects, labels, and familiar interaction patterns.
- Do not replace the existing interface with a newly invented dashboard or generic redesign.
- New functions should be added within the established visual language.
- Visual changes require an explicit request or approval.
- Keep a baseline screenshot set and visual regression checks before making substantial UI changes.

The small static interface in `prototype/` is only an exploratory preview. It is not the authoritative application UI and must not replace the original TransducerLab interface.

## Protect existing engineering behavior

- Treat the current simulation and power calculations as protected baseline behavior.
- Do not change equations, defaults, units, labels, or interpretation of existing inputs without an approved engineering change.
- First document current behavior and establish reference cases; then make changes in isolated modules with regression tests.
- A refactor must preserve behavior unless the change request explicitly calls for a different result.

## Modular architecture

Use a modular application with stable boundaries rather than a monolithic rewrite.

1. **Application shell:** navigation, shared layout, theme tokens, notifications, settings, update status.
2. **Simulation engine:** existing calculations and plots, isolated from catalog storage and web research.
3. **Driver catalog:** manufacturer, brand, family, model, and independently selectable configurations.
4. **Documents:** PDF records, immutable versions, page text, source links, rights status, and evidence.
5. **Research and ingestion:** queued jobs and agent workers; never run long research or OCR tasks in the UI thread.
6. **Administration and review:** candidate review, source conflicts, approvals, audit history.
7. **Update manager:** signed application releases, database migrations, backups, rollback, and release channels.

Modules communicate through versioned interfaces and documented data contracts. Keep UI presentation separate from domain logic and persistence.

## Change-friendly development

- Prefer small, reversible changes over large rewrites.
- Use feature flags for unfinished or experimental capabilities.
- Keep configuration and theme values centralized.
- Use additive, backward-compatible database migrations where possible.
- Keep stable interfaces between the existing simulation and the new catalog/API.
- Every change should have a focused test and a regression check for affected existing behavior.
- Use feature branches and pull requests; do not make unreviewed experimental work directly on the release branch.
- Keep development, beta, and stable release channels distinct.

## Acceptance rule

A feature is not complete merely because its screen exists. It must have working behavior, persistence where required, error handling, tests, and a clear indication when a function is still a preview or unavailable.
