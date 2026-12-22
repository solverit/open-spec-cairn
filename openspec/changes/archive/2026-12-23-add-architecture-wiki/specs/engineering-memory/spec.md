## MODIFIED Requirements

### Requirement: Knowledge synthesis
After a feature or epic, the agent SHALL combine relevant findings, link to the original changes and correct outdated guidance.

The agent and CLI MUST store wiki pages in `docs/wiki/` and ADRs in `docs/adr/`. Reserve `openspec/cairn/` for plugin files.

The agent MUST maintain one direct topic row per current wiki page and per ADR with a sibling link, a usage cue and keywords. The installer MUST preserve existing index content.

#### Scenario: Epic boundary
- **WHEN** a feature or epic reaches the agreed boundary
- **THEN** before edits the agent reports an outcome in chat for each source decision and assesses wiki practice and architectural rationale independently
- **AND** before that boundary the agent leaves notes in the archive and defers practice and ADR synthesis while synchronizing current architecture on every archive

#### Scenario: One architectural choice
- **WHEN** active or archived materials establish an architectural choice and why it was made
- **THEN** one ADR records its context, decision, rationale, consequences and precise sources without a status or a second approval of the architecture
- **AND** related sources for the same choice share a record while independently reversible decisions remain separate

#### Scenario: Missing rationale
- **WHEN** options are still open, sources disagree or implementation alone is visible
- **THEN** the agent identifies the missing evidence and leaves the question open outside ADRs

#### Scenario: Partial revision
- **WHEN** the team revisits one constraint of a previous choice
- **THEN** a new ADR links the unchanged original and explains the reason and scope while every decision remains directly searchable
- **AND** a correction to reconstructed history alone belongs in a separate evidenced explanation in the wiki or index

#### Scenario: Testing a handoff
- **WHEN** the agent synthesizes a completed group
- **THEN** it tests the indexes with questions prepared before drafting, including symptoms, alternatives and identifiers, and reports misses separately from fallback results
- **AND** the pages distinguish historical failure reports from what the available tests actually prove

#### Scenario: Keeping indexes current
- **WHEN** the agent creates, changes, renames or deletes a page
- **THEN** it updates the corresponding row in the same change, preserving unrelated entries and removing obsolete links

#### Scenario: Removing the plugin
- **WHEN** a team removes the Cairn lifecycle actions, guides and templates
- **THEN** the wiki, ADRs and change records remain readable and relative source links still resolve

#### Scenario: Combining changes
- **WHEN** a contributor drafts a page from two archived records
- **THEN** the page links to both records and preserves existing pages

## ADDED Requirements

### Requirement: Architecture Bootstrap
On request the agent MUST build a scoped map in docs/wiki/architecture.md or linked detail pages from current entry points, configuration, calls, contracts and data access. It MUST show responsibilities, activation conditions, verified direction, flows, ownership, limitations and relative sources. It MUST support review without writes, protect user text and use the shared topic index.

#### Scenario: V0 and B1 — bootstrap without history
- **WHEN** Orders calls Billing via HTTP and no change archive exists
- **THEN** the wiki documents the verified route, its scope and evidence with one direct index row and exactly one managed region per page
- **AND** a repeat with identical facts leaves every byte unchanged

#### Scenario: B2 — existing documents
- **WHEN** a team maintains its own overview or the destination lacks markers
- **THEN** the agent links a verified existing document where possible and proposes adoption or an alternate path without overwriting team files

#### Scenario: B3 — restricted monorepo
- **WHEN** only one package is accessible
- **THEN** claims identify that package and profile and list unverified boundaries

#### Scenario: B4 — empty project or preview
- **WHEN** there is no implementation evidence or only a preview is requested
- **THEN** no files change or appear and the report distinguishes verified facts from gaps

### Requirement: Incremental architecture synchronization
Review MUST identify actual impact and record changed relationships, evidence and uncertainties for significant changes. After an agent archive the agent MUST locate the actual archive and run the same Sync as a manual request before any synthesis deferral. It MUST trace affected providers and consumers, update only verified claims, diagrams, links and index entries, and report one status with scope, gaps and changed files. Unresolvable change selection MUST be blocked.

#### Scenario: V1 — cosmetic work
- **WHEN** only a button label changes
- **THEN** Sync reports unchanged with the reason and leaves the wiki untouched

#### Scenario: V2 and S2 — intermediate epic change
- **WHEN** a flag enables order.created and HTTP remains available
- **THEN** both conditions and verified endpoints appear immediately and planned removal stays out of the map

#### Scenario: V3 and S1 — replay
- **WHEN** HTTP is removed, the completion action repeats and the earlier archive is synchronized manually
- **THEN** only the event path remains in text, tables and diagrams with no duplicate entries or ADR edits

#### Scenario: S3 — skipped specification sync
- **WHEN** specification sync was skipped or is unknown
- **THEN** the agent reports uncertainty, preserves requirements and qualifies claims about current implementation

#### Scenario: S4 — mixed changes
- **WHEN** a baseline cannot be established and local work overlaps
- **THEN** only attributable evidence informs the edit and incomplete scope yields partial with limitations and an Audit suggestion

#### Scenario: S5 — source move
- **WHEN** a handler moves without behavioral change
- **THEN** Sync repairs affected references without rewriting the flow

#### Scenario: S6 — direct archive
- **WHEN** the terminal archive skips agent actions
- **THEN** manual Sync by unique change ID restores current architecture without another archive

#### Scenario: S7 — absent or unsafe region
- **WHEN** relevant work has no managed overview or markers are ambiguous or repeated
- **THEN** the agent suggests Bootstrap for missing coverage or reports unsafe edits without overwriting text or starting a full scan

#### Scenario: S8 — interrupted write
- **WHEN** a page was written before interruption but its row was not
- **THEN** a repeat recovers the missing row once while preserving unrelated bytes and rechecking concurrent changes

### Requirement: Architecture Audit
Maintain MUST check wiki claims against implementation and independently discover undocumented runtime paths. It MUST report scope, revision, profile, coverage, limitations and prioritized findings with IDs, evidence and proposed wording in chat. Until selection it MUST leave the entire project unchanged. Only fresh approved wiki fixes may be applied, followed by a diff and repeat check.

#### Scenario: V4 — selective repair
- **WHEN** an undocumented reconciliation worker and stale link are found and only the link is approved
- **THEN** the worker remains in the next report until separately approved and verified

#### Scenario: A1 — diagram drift
- **WHEN** text or diagram alone retains an obsolete relationship
- **THEN** the finding identifies the incorrect representation with current implementation evidence

#### Scenario: A2 — disagreement
- **WHEN** requirements, a proposed decision and active wiring disagree
- **THEN** the report distinguishes their scope and authority without changing code, requirements or ADRs

#### Scenario: A3 — stale proposal
- **WHEN** a source or target changes between report and approval
- **THEN** the affected proposal is recomputed for renewed approval and independent selected items can proceed

#### Scenario: A4 — coverage
- **WHEN** the agent audits an affected area, a topic or the full project
- **THEN** it respects topic interfaces, inventories all groups for a full review and exposes gaps outside the index even with an empty wiki

### Requirement: Portable architecture workflow
Both installations MUST expose the same procedures through ordinary chat and lifecycle instructions. An architecture page MUST support local evidence without an archive. Installation MUST NOT initiate discovery.

#### Scenario: I1 — installation and upgrade
- **WHEN** the team installs without Node, uses the optional CLI, repeats, upgrades or disables
- **THEN** existing actions, settings, pages, indexes and ADRs survive, upgraded instructions agree, conflicts stop before writes and hooks never duplicate

#### Scenario: I2 and I3 — language and privacy
- **WHEN** a Russian or English project contains synthetic credentials
- **THEN** prose follows the project language, headings and index fields remain English and secrets appear in neither documents nor reports

#### Scenario: Fresh lookup among similar decisions
- **WHEN** a new reader asks how an order reaches payment among hundreds of similar records
- **THEN** the shared index leads to current wiring and handler evidence within the five-page budget without reviving HTTP from history
- **AND** underspecified questions get clarification or separate supported cases
