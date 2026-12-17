# Decisions — add-engineering-memory

## Decision — How to integrate memory with OpenSpec

- Choice — Use OpenSpec 2.3.0 lifecycle actions and preserve the project's current schema.
- Rationale — Search should run before the proposal is written. The retrospective needs the implementation results. A routine change may have nothing new to record.
- Alternatives — We considered a required memory artifact in a separate schema. It would change planning for every project. We did not implement or test that schema.
- Revisit — If a project needs to block archiving without a review, evaluate a CI check or a required schema step. Agent instructions alone cannot block a direct CLI call.
- Evidence — `./design.md`, `openspec/config.yaml`, [OpenSpec 2.3.0 lifecycle handling](https://github.com/Fission-AI/OpenSpec/blob/v2.3.0/src/core/lifecycle.ts).

## Decision — How to install the extension from an agent chat

- Choice — Include INSTALL.md in the release archive with the project guides and templates. Use a version-specific instruction URL on GitHub.
- Rationale — The agent needs matching installer and guide versions. Local review should follow the same procedure without requiring a public repository.
- Alternatives — A link to main always returns the current instructions. They may describe behavior that an earlier archive does not support.
- Revisit — Once a stable distribution channel is available, check whether a single command can install the extension while preserving the version pin.
- Evidence — `INSTALL.md`, `package.json`, `test/docs.test.mjs`.

## Decision — Which language to use for generated files

- Choice — Keep CLI messages and fixed template labels in English. Write new decision titles, field values, retrospectives, wiki pages and ADRs in the current OpenSpec project language. Fall back to English if unspecified.
- Rationale — The validator reads fixed field names. OpenSpec already passes the project’s artifact language to the agent in the operation context, so prose can follow that setting without a separate Cairn configuration.
- Alternatives — The initial prototype used Russian labels. Making all prose English also ignored the language selected by the project. Both guides now use a single format with project-specific content.
- Revisit — Revisit how to resolve the language if OpenSpec replaces its context instruction with a structured language setting.
- Evidence — `./specs/engineering-memory/spec.md`, `bin/openspec-cairn.mjs`, `openspec/cairn/README.md`, `test/cairn.test.mjs`.

## Decision — Which parts require a runtime

- Choice — Distribute the Markdown guides, templates and lifecycle fragment as a base ZIP. Offer the Node.js CLI separately for automation and CI.
- Rationale — An agent can use ordinary file tools and OpenSpec actions for the entire workflow. Requiring a JavaScript toolchain would add a prerequisite even for teams using standalone OpenSpec.
- Alternatives — The prototype copied a helper into every project and relied on npm for installation. Keep automated YAML merging as an optional convenience and test both workflows against the same templates.
- Revisit — Reconsider the manual merge if OpenSpec provides a native way to import a lifecycle fragment safely.
- Evidence — `integration/lifecycle.yaml`, `scripts/pack-base.sh`, `test/standalone.sh`, `test/cairn.test.mjs`.

## Decision — Where project documentation lives

- Choice — Store wiki pages in `docs/wiki/` and ADRs in `docs/adr/`. Keep change records with OpenSpec and only plugin files in `openspec/cairn/`.
- Rationale — Contributors can find the documentation alongside other project guides. Removing the plugin directory leaves project knowledge and source links intact.
- Alternatives — The preview kept pages next to the plugin templates. Deleting that directory could also delete project pages.
- Revisit — If teams need different documentation roots, evaluate configurable paths and check how existing links would migrate.
- Evidence — `openspec/cairn/templates/wiki.md`, `openspec/cairn/templates/adr.md`, `bin/openspec-cairn.mjs`, `test/standalone.sh`.

## Decision — How much history to read for a new task

- Choice — Search the wiki and ADR indexes first. Read the relevant sections of up to five pages initially and expand only to answer an outstanding question.
- Rationale — A broad full-text query can match unrelated pages and archived notes. Short descriptions of when to read each page help the agent select useful material before opening it.
- Alternatives — Keep full-text search for missing or stale rows and explicit history searches. Loading all documents for every task would consume context even when only one decision matters.
- Revisit — Review the five-page starting point if handoffs repeatedly miss important constraints or require many follow-up searches.
- Evidence — `openspec/cairn/README.md`, `integration/lifecycle.yaml`, `test/cairn.test.mjs`, `test/standalone.sh`.

## Decision — How a fresh chat discovers the indexes

- Choice — Include the same short reminder in marked blocks in `AGENTS.md` and `CLAUDE.md` at the project root.
- Rationale — An ordinary question can depend on previous decisions even when the user has not started an OpenSpec operation. Agents that load project instructions can discover both indexes from those paths.
- Alternatives — Relying on lifecycle actions alone leaves ordinary chats dependent on an explicit search request. Copying all index rows into the instructions would increase the standing context as the project grows.
- Revisit — Check agent instruction discovery if a team reports missed lookups or uses different project instruction files.
- Evidence — `integration/agent-instructions.md`, `INSTALL.md`, `bin/install.mjs`, `test/cairn.test.mjs`.

## Decision — Preserve evidence during compaction

- Choice — Review affected topics after synthesis. Run wider audits on request. Apply approved wiki edits and use a History table in the index for confirmed replacements.
- Rationale — Moving or rewriting earlier ADRs can break source links or erase the circumstances of a decision. A short current explanation can coexist with the original evidence.
- Alternatives — Moving historical ADRs to a subdirectory would require updating incoming links. Combining independent decisions into a new ADR would imply a decision the team may never have made.
- Revisit — Reconsider the history layout if the indexes themselves become expensive to search or maintain.
- Evidence — `openspec/cairn/skills/cairn-maintain/SKILL.md`, `integration/lifecycle.yaml`, `test/cairn.test.mjs`.

## Decision — Update the plugin on request

- Choice — Route an explicit chat request to the installed guide. Use a stable GitHub Release or a supplied ZIP and compare the project with both releases before changing managed files.
- Rationale — An agent can follow the same procedure after a fresh checkout without a separate runtime. Local customizations can be committed, so Git status alone cannot identify original plugin files.
- Alternatives — Repeating installation stops on changed files. Replacing the whole directory could discard team edits. Following the development branch would mix unreleased changes into projects.
- Revisit — Consider automating the comparison if release files become difficult to retrieve or frequent migrations require coordinated changes.
- Evidence — `integration/agent-instructions.md`, `openspec/cairn/README.md`, `INSTALL.md`, `test/docs.test.mjs`.

## Retrospective

- OpenSpec — Checked the [requirements](specs/engineering-memory/spec.md) against the [tasks](tasks.md). Verified create, apply and archive instructions and record movement with OpenSpec 2.3.0.
- Code — `integration/lifecycle.yaml` declares actions. `bin/install.mjs` optionally merges them. `bin/openspec-cairn.mjs` handles CLI operations and standalone checks. OpenSpec owns archiving.
- Tests — `npm test` covered two real archives, shared documentation directories, both documentation examples and internal links. With 100 pages the index search returned two matches for Redis and capped a broader query at five without reading page bodies or archived records. `npm run validate` passed. Maintenance tests checked read-only topic selection, duplicate findings, source preservation and historical successor links. Installer tests covered repeat installation, updates to marked blocks, preservation of surrounding guidance, symlink rejection and conflicting markers. A standalone OpenSpec 2.3.0 smoke test exercised the base ZIP without Node.js, npm or npx on PATH. The wiki and ADR links still resolved to the archived record after removal of the plugin files. An offline update rehearsal identified a locally edited template before writing. On a clean preview, project records and configuration retained their checksums.
- Review — No independent review yet. Self-review caught and fixed loss of the previous conclusion, a failure on fresh checkouts without a changes directory, and reversed action order in partial installations.
- Conclusion — The OpenSpec integration and portable Markdown work in a local project. Live sessions with different agents remain unverified. A lifecycle instruction does not enforce a CLI gate.
