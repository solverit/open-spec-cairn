# Decisions — add-architecture-wiki

## Decision — Refresh the map before epic deferral

- Choice — Run a shared project-local Sync from Synthesis after each agent archive and reuse Maintain for a scoped read-only check.
- Rationale — An implemented route can change while the larger feature is unfinished. The same procedure can repair a missed completion after a direct archive.
- Alternatives — A separate completion action would add another ordering constraint and still depend on the agent.
- Revisit — Reconsider the trigger if OpenSpec offers reliable direct terminal callbacks.
- Evidence — `./design.md` `integration/lifecycle.yaml` `openspec/cairn/skills/cairn-architecture/SKILL.md`

## Decision — Recognize architecture by managed boundaries

- Choice — Require one region with local evidence and a normal wiki row. Keep existing change-source checks for ordinary Cairn pages.
- Rationale — A verified map can exist before the first change. A filename by itself cannot establish ownership.
- Alternatives — Relaxing evidence requirements on every wiki page would also weaken validation of synthesized guidance.
- Revisit — Revisit when another managed page type needs sources outside change records.
- Evidence — `bin/openspec-cairn.mjs` `openspec/cairn/templates/architecture.md` `test/architecture.test.mjs`

## Retrospective

- OpenSpec — Active engineering-memory delta for Bootstrap, Sync and Audit. The main specification is unchanged by this work.
- Code — The reminder and four existing actions route architecture work through the guides and shared skill. The installer ships ten files and detects local reminder conflicts. The CLI validates managed structure and local paths. English examples and prompts share a separate Russian search fixture for regression testing.
- Tests — npm test passed 53 tests. npm run validate passed all three items. Standalone, offline update and packaged installation passed. See acceptance.md for scenario coverage.
- Review — Checked the working tree against the preview, archive design, existing actions and CLI. No independent new-chat agent trial or external code review.
- Conclusion — The V4 link repair alone passes structural validation. Discovery from the entry point is still required to identify the missing reconciliation step.
