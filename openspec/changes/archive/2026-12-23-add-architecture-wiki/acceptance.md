# Architecture acceptance record

## Scope and compatibility

The starting point was main at f723cd5 with an uncommitted 0.2.0 preview, including search changes, status-free ADRs, a single AGENTS.md reminder and removal of CLAUDE.md. The project indexes were empty. The current engineering-memory specification and the original add-engineering-memory design agree on the separation of plugin files and project knowledge. The working specification supersedes the older design's second reminder and ADR conventions. This change leaves legacy ADRs intact. A Proposed label never establishes a decision.

The 0.3.0 working version keeps the existing five actions and their trigger order. The only modified requirement in the delta narrows the epic deferral to ordinary lessons and ADRs. Four new requirements cover the architecture workflow. The archive rehearsal applied the delta in an isolated copy. The source change was still active when v0.3.0 shipped in ab5fd3c. The subsequent archive operation applies the delta on main without changing that release.

## Files by purpose

- Workflow — `openspec/cairn/skills/cairn-architecture/SKILL.md`, `openspec/cairn/templates/architecture.md`, both installed guides and `cairn-maintain/SKILL.md`.
- Integration — `integration/agent-instructions.md`, `AGENTS.md`, `integration/lifecycle.yaml` and `openspec/config.yaml`.
- Distribution — `bin/install.mjs`, `bin/openspec-cairn.mjs`, `package.json`, `package-lock.json`, `scripts/pack-base.sh`.
- English and Russian documentation — README, INSTALL, CONTRIBUTING, docs/guide and docs/commands.
- Verification — `scripts/architecture-fixture.mjs`, `test/fixtures/architecture/`, `test/architecture.test.mjs`, `test/cairn.test.mjs`, `test/docs.test.mjs`, `test/standalone.sh`, `test/upgrade.sh` and the examples here.

## Programmatic checks

Node 22.22.1 and OpenSpec 2.3.0, both npm and standalone. The starting suite passed 47 tests, two strict checks, standalone installation and the tagged upgrade rehearsal.

| Command or operation | Result |
| --- | --- |
| `npm test` | 53 passed. Includes executable local routes, real archive instructions, structural checks, captured page examples and indexed CLI search. |
| `npm run validate` | All three items passed. |
| `openspec archive add-architecture-wiki -y --json` then `openspec validate --all --strict` in a temporary copy | Four added, one modified, both remaining validation items passed. |
| `node bin/openspec-cairn.mjs check`, `init --dry-run` and `git diff --check` | Active record valid, current installation recognized, no whitespace errors. |
| `scripts/pack-base.sh` and `test/standalone.sh open-spec-cairn-0.3.0.zip` | Native OpenSpec with node, npm and npx excluded. Removal preserved documents, map, rows and evidence. |
| `test/upgrade.sh open-spec-cairn-0.3.0.zip` with and without `--base-only` | Rehearsed the documented file operations from v0.1.0, including conflicting local edits. Also passed with the original 0.2.0 preview ZIP supplied after `--base-only`. |
| `npm pack --dry-run --json`, `npm pack` and offline installation of the tarball | Ten plugin files matched the ZIP byte for byte. The reminder matched. Dry run, install, repeat and check passed. |

## Observations in the installed synthetic project

I used the agent instructions in this session and ordinary file tools. The fixture generated 240 wiki pages, 241 decisions, a checkout application and a test credential. Each V1–V3 transition printed actual lifecycle instructions and archived directly with spec sync skipped. I used the resulting archive directories and current implementation for manual Sync. There was no live network or external broker. The fixture uses in-memory lists and a single-process event bus.

| Probe | Observation |
| --- | --- |
| B1, B4 | V0 preview and repeat comparison preserved the project tree. The baseline had 502 files. A separate empty application produced no skeleton. The first map used POST /charge with one index row. |
| B2, B3 | Preserved an unmarked manual page. In a separate restricted workspace only packages/orders was visible. The map limited claims to create and its attempted publish, with subscriber and delivery unknown. |
| V1 | Only label and archive files changed. No wiki edit. |
| V2, S2, S3, S6 | Direct archive recovery retained default HTTP and the event behind --events. Both runs wrote ID 7 once. The plan to remove HTTP did not count as implementation. No spec compliance claim. |
| V3, S1 | Confirmed removal from orders and startup. Both launches returned order.created. Rechecking the earlier design against current wiring left the current route unchanged. The original ADR survived. |
| S4, S5 | On an independent copy without a known base, handler move verified by byte comparison and updated import. Only the source link was changed. Mixed line endings and surrounding notes survived. Unrelated local edit excluded, attribution incomplete. |
| S7, S8 | No map called for Bootstrap. An extra end marker blocked edits. After removing just the row, the page was rediscovered and one row restored. The repeat comparison produced no diff. |
| V4 | See [audit report](examples/audit-v4.md). Project-wide path and byte snapshots matched across the read-only review, including 514 files. A1 alone restored the V3 page. CLI structure then passed while reconcile was still missing. A2 updated only map and index. |
| A1–A3 | In a separate copy, the diagram claimed POST, a spec required POST and a proposed ADR mentioned batch. The implementation and text showed an event. The report basis changed when the diagram was edited to Batch. The stale POST correction was withheld and no source was changed by review. |
| A4 | Payment review followed the checkout path. The full inventory additionally found a separate admin script calling housekeeping outside the index. CLI inventory covered 483 pages in this variant. Compared 480 retry values against configuration in groups of five. Historical motives were not exhaustively audited. |
| I1–I3 | Installation checks above. English and Russian V0 examples passed structural checks. Synthetic token absent in checked wiki and ADR pages, examples and reports. |

For the ambiguous retry question, shop-117-web specifies 10 seconds and shop-117-mobile specifies 30 seconds. File search found both and the values matched src/retry.json. The CLI placed the overview first for three checkout questions including the original Russian question. The handler is consume in src/consumer.mjs, registered in src/main.mjs. Neither a CLI hit nor a structural pass proves agent recall.

## Language and distribution recheck

The example maps, audit and patch are English versions of the observed flow. Both guide editions use English prompts. The full V0–V4 regression uses English, with a separate 481-page Russian search test. The developer fixture defaults to English. Target projects retain their own language setting.

- Scanned 65 working files. Literal Cyrillic was confined to the six Russian guides and `test/fixtures/search/ru.json`. The latter contains only Russian search cases and does not ship.
- Compared 26 indexed searches against the preceding CLI on the same Russian fixture. Results matched. The question-word set and handling of 67 Russian endings were unchanged. The standalone script represents matching rules with Unicode escapes.
- Rebuilt both 0.3.0 archives. All 23 ZIP entries and 26 npm entries matched the source files. Repeated standalone and offline installation, repeat and upgrade checks, including the preview baseline.
- Compared the result of applying the translated V2–V3 patch with the V3 example byte for byte.

## Limits and replay

No independent fresh model session was run. Automatic end-to-end execution by a separate agent, blind paraphrase scoring, real-time interruption and concurrent edits remain unverified. Archive instructions were inspected, interrupted and changed states were staged, and the procedures were exercised in this session. Automated tests replay recorded examples rather than inferring agent behavior. Use `test/fixtures/architecture/README.md` for fresh-chat prompts, independent copies, expected facts and file comparisons. V0 is in `test/fixtures/architecture/bootstrap.md.txt`. The [V2 to V3 patch](examples/v2-v3.patch) has paths relative to the generated project.
