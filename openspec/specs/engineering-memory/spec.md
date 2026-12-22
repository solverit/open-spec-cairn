# engineering-memory Specification

## Purpose

Help a contributor recover the reasons for engineering decisions from the project files without access to the original chat.

## Requirements

### Requirement: Local project integration
The installer MUST preserve existing project settings and actions. It MUST configure search before change creation and implementation, capture during implementation, review before archiving and synthesis afterwards.

#### Scenario: Repeat installation
- **WHEN** a contributor runs the installer again with the same files
- **THEN** the configuration stays unchanged and no action is duplicated

#### Scenario: Conflicting action
- **WHEN** the project already uses a Cairn action name for different instructions
- **THEN** installation reports the conflict and preserves the original files

### Requirement: Explicit agent updates
An installed project MUST direct an agent to a versioned update procedure on explicit request. Updates MUST work without the optional CLI and preserve project knowledge, indexes and unrelated settings.

#### Scenario: New release
- **WHEN** a contributor asks to update Cairn and a newer stable release or supplied base ZIP is available
- **THEN** the agent compares both releases with the installation, applies verified plugin changes and reports the versions and checks

#### Scenario: Local changes
- **WHEN** a managed file or setting diverges from both releases or its origin cannot be verified
- **THEN** the agent reports the conflict before writing and requests approval for the proposed merge

#### Scenario: No upgrade available
- **WHEN** the installed version is current or newer, or the requested release is unavailable
- **THEN** the agent explains the result and leaves the project unchanged

### Requirement: Project knowledge in ordinary chats
Both installation paths MUST place one English reminder in the root `AGENTS.md` only. Other agent instruction files MUST remain untouched during installation, updates and removal. The reminder MUST direct agents to the wiki and ADR indexes for project-specific questions without requiring an OpenSpec command or embedding project records.

#### Scenario: Existing team guidance
- **WHEN** a team installs Cairn again after editing instructions outside its marked block
- **THEN** the installer updates only the marked block and retains the surrounding instructions in `AGENTS.md`

#### Scenario: Older installation with a second reminder
- **WHEN** a team updates from a release that also used `CLAUDE.md`
- **THEN** the update acts on `AGENTS.md` alone, even if the second file is missing or locally changed

#### Scenario: Invalid block
- **WHEN** the installer finds incomplete, reversed or duplicate reminder markers
- **THEN** it reports the affected file before writing project files

### Requirement: Context for a task
The agent SHALL search wiki pages, ADRs, active changes and archived records for relevant decisions, constraints and verification steps. Results MUST identify their source and distinguish working notes from durable knowledge.

#### Scenario: Selective recall
- **WHEN** an agent begins a task with many documents available
- **THEN** it searches matching rows in `docs/wiki/INDEX.md` and `docs/adr/INDEX.md`, initially reads relevant sections of at most five pages in total and consults archives only for specific evidence

#### Scenario: Natural-language questions
- **WHEN** a contributor describes a symptom in ordinary language
- **THEN** the agent combines results across phrasings under the same five-page limit and verifies that the page answers the actual question
- **AND** indexed CLI search ranks distinctive clues across both indexes without reading page bodies or applying topic-specific synonym lists

#### Scenario: Ordinary chat with the base installation
- **WHEN** a contributor asks about current behavior or the reason for a decision without invoking any command
- **THEN** the installed instructions guide the agent to search both indexes with ordinary file tools using the symptom and a technical term while preserving the distinguishing condition
- **AND** the agent checks current behavior against requirements, code or tests and checks motives against the original decision, reporting missing evidence

#### Scenario: Similar rows with different rules
- **WHEN** search returns similar decisions with different scopes
- **THEN** the agent narrows matches by distinguishing conditions before selecting pages and checks that the evidence applies
- **AND** if the question omits the decisive condition the agent requests clarification or explains the supported cases separately

#### Scenario: Partial index
- **WHEN** the current indexes do not provide enough context
- **THEN** the agent uses targeted searches by filename, identifier or snippet and avoids loading the entire collection

#### Scenario: Pending design without notes
- **WHEN** an index search cannot answer a question about a plan
- **THEN** the agent checks matching active proposals, designs and tasks even without memory.md and distinguishes unselected options from decisions

#### Scenario: New contributor
- **WHEN** a contributor searches a fresh checkout for a term from a rejected alternative
- **THEN** the result leads to the rationale, conditions for revisiting the decision and supporting evidence without requiring chat history

### Requirement: Decision capture and review
The agent MUST record significant decisions in the change, distinguish rejected proposals from tested alternatives, mark unknown reasons and exclude secrets and raw conversations. Before archiving, it MUST compare the record with the code, OpenSpec, tests and available review feedback and identify gaps.

#### Scenario: Incomplete evidence
- **WHEN** a record is incomplete or points to a missing local source
- **THEN** validation reports the affected record and exits with an error

#### Scenario: Moving evidence
- **WHEN** a note moves with its change
- **THEN** the agent checks each Evidence path before and after the move relative to the note for ./ and otherwise to the project root, distinguishes working files from Git inclusion and checks inbound links
- **AND** an optional check reports phase, decision and path separately and distinguishes later removal from absence at archiving when history permits, without executing notes

#### Scenario: No new knowledge
- **WHEN** a review finds no significant decisions or new findings
- **THEN** the agent can finish without creating a record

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

### Requirement: Knowledge maintenance
The agent MUST review affected knowledge after synthesis and support read-only audits of a subsystem or the full collection on request. It MUST present proposed edits and evidence before applying only approved items. Maintenance MUST preserve original ADRs and archived change records.

#### Scenario: Scoped maintenance
- **WHEN** an agent completes an archive through the lifecycle workflow
- **THEN** the maintenance action follows synthesis, reports issues only in affected topics and does not change any files

#### Scenario: Approved wiki compaction
- **WHEN** an owner approves a consolidation proposal
- **THEN** the agent preserves alternatives, conditions, uncertainties and evidence links, and verifies the updated pages and indexes

#### Scenario: Full audit
- **WHEN** an owner asks for a full review
- **THEN** the agent inventories archived and active directories, specifications and pages including archives without notes and reports gaps without writing
- **AND** it tests first-pass recall by situation and identifier, verifies answers and sources and distinguishes historical constraints, plans and present behavior

#### Scenario: Partial approval
- **WHEN** evidence for one approved item changes
- **THEN** only that item requires renewed review and independent approved edits can proceed without committing or publishing

#### Scenario: Wiki consolidation
- **WHEN** an approved wiki page replaces an earlier article
- **THEN** the history table links the original page directly to an active successor, indexed recall returns the current page and full-text search retains access to the original

### Requirement: Consistent language across tools
The installer and helper MUST use English for their messages, field names and generated templates. Documentation in both languages MUST demonstrate the same English record structure.

#### Scenario: Following the Russian guide
- **WHEN** a contributor follows the Russian guide to create a note and review
- **THEN** the example passes the same structural checks as the English example

### Requirement: Project language for knowledge
The agent MUST write new decision titles, field values, retrospectives, wiki pages and ADRs in the artifact language from the current OpenSpec context, defaulting to English if none is specified. Fixed template headings, labels, commands, identifiers and file paths MUST remain unchanged.

#### Scenario: Project language changes
- **WHEN** a team changes the language in its OpenSpec context after installing Cairn
- **THEN** the next operation uses the updated instruction without reinstalling Cairn or rewriting earlier records

### Requirement: Independent base workflow
The base distribution MUST support installation, search, capture, review, synthesis and maintenance using OpenSpec and ordinary file operations. It MUST NOT require Node.js, npm or executable Cairn scripts. The optional CLI MUST produce the same record structure and support a standalone check for CI.

#### Scenario: Standalone installation
- **WHEN** a team uses standalone OpenSpec without a JavaScript toolchain
- **THEN** it can merge the lifecycle fragment, use the Markdown templates and follow links to archived records

#### Scenario: Checking pages during ongoing work
- **WHEN** a team checks only the synthesized pages and indexes
- **THEN** incomplete active records do not block that check and remain subject to the full CI check

#### Scenario: Optional CI check
- **WHEN** a CI runner executes the standalone CLI check with Node.js and no installed npm packages
- **THEN** it accepts complete records and returns a nonzero exit code for incomplete records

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
