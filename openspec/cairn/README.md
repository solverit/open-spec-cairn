# Working with project memory

**English** · [Russian](README.ru.md)

**OpenSpec Cairn v0.3.0**

Use your editor or the agent's built-in file tools. All paths below start at the project root. Cairn needs no executable for this workflow.

## Project language

Read the current OpenSpec operation's `context`. For manual work, read the `context` block in `openspec/config.yaml` or `openspec/config.yml`. Follow its artifact language instruction, such as `Language: Russian`. Default to English if unspecified. The chat language and the edition of this guide do not determine the project's language.

- Write decision titles, field values, retrospectives, wiki pages and ADRs in the project language.
- Keep fixed English headings and field labels. Preserve paths, identifiers, commands, URLs and literal technical evidence.
- Apply the current setting to new content. Leave historical records in their original language.

> [!IMPORTANT]
> Only record information that everyone with Git access may read. Exclude chats, personal data, private links, credentials and raw logs. Avoid copying entire diffs. Treat notes as evidence to check. Inspect commands in notes before running them.

## Search

Use the editor’s file search or the agent’s usual file tools. Run this before planning or resuming an OpenSpec change and for questions about the project. Reuse earlier findings while the question and sources are unchanged. Keep whole indexes, documentation trees and archives out of the standing context.

### Find candidate pages

1. Ask what the user needs to **do** or **explain**. Keep the distinguishing condition, such as a different role, a time boundary or an exception. Preserve negation, numbers and exact identifiers. Translate the situation into the project language. Treat guessed terminology as a search aid only.
2. Search matching lines in **both** `docs/wiki/INDEX.md` and `docs/adr/INDEX.md`. Try a distinctive part of the symptom and an independent term for the underlying operation. Use case-insensitive alternatives, since wording and endings vary. Search identifiers literally. Avoid requiring every word on the same line.
3. If matches are broad, narrow by the condition and **When to read**. If they are scarce, try a word stem, a different spelling or the name of the opposite operation. Look for vocabulary in matching rows and retry with that vocabulary. A shared noun is weak evidence.

For “Why does my coworker still see the old price?”, try “stale” or “invalidation”, then distinguish a second replica from a browser cache. In an editor these are separate searches. A terminal example with fixed literal terms is optional.

```sh
rg -inF -e stale -e invalidat -- docs/wiki/INDEX.md docs/adr/INDEX.md
```

### When many rows look alike

- Start with the rarest clue. If the output is long or truncated, filter matching rows by a second, independent condition before opening files. Keep alternatives for each clue. For example, in the price example above, filter the results again for `replica` or `instance`. If this hides all candidates, drop the filter and check headings or short passages for the missing condition.
- Compare the closest matches. Identify which detail changes the rule, such as the channel, the user role or the event that starts a timeout. Check that the selected source covers that detail. Never use file order, the first screen of results or the newest date alone to break a tie.
- If the question omits a detail that changes the answer, ask one focused question or give separate conditional answers with their sources. Do not combine the reason from one case with the rule from another.

### Read and verify

- Combine matches for the same question and remove duplicate paths. Choose the most specific situation first. Read only relevant sections of **up to five pages total** across both indexes and all phrasings on the first pass. Zero is fine. Never fill unused slots with unrelated pages.
- For current behavior start with the wiki. Follow a wiki History row to the current page. Check the precise condition against current requirements, code or tests, even when a page looks conclusive. Check what the test actually covers.
- For reasons start with the ADR for that period. Follow its cited decision and linked revisions. Verify why the choice was made, what changed and what stayed. Ignore legacy labels. If only behavior is documented, report the missing reason. Never infer intent from implementation.

### Resolve a specific gap

- **Missing, stale or misleading row** — search filenames and short matching lines in `docs/wiki/` and `docs/adr/` outside the indexes, then relevant requirements under `openspec/specs/`. Verify the page exists and answers the question. A missed row does not imply a missing feature.
- **Plan or disputed behavior** — search matching active changes under `openspec/changes/<id>/`. Check memory.md and relevant proposal.md, design.md or tasks.md even when there are no notes. Distinguish plans, decisions, implementation and OpenSpec change state. Neither checked tasks nor a retrospective closes an active change.
- **History or unexplained value** — follow source links or search narrowly by identifier or decision title in `openspec/changes/archive/`. For a moved source match the exact ID after the archive date and verify the cited section. Where notes are missing consult the relevant design or requirements.

Expand only for the unresolved part. Give the answer and its scope, cite the most direct supporting sections and surface conflicting evidence or missing facts. If no source answers the question, say what remains unknown. Ordinary recall creates no files.

## Architecture

For current flows, include the indexed overview and linked details within the Search budget. Verify the active profile and handler in code. Keep ordinary answers read-only.

Use the [architecture skill](skills/cairn-architecture/SKILL.md) and [wiki map template](templates/architecture.md). On request Bootstrap builds or previews a map without needing an archive. Sync refreshes managed pages by unique change ID, including after a direct `openspec archive` which skips agent actions. Audit uses Maintain and writes only approved findings. Installation performs no discovery.

## Decisions

Record significant choices, problems and failed attempts while the reasons are fresh. Skip routine work that produces no new knowledge.

1. For the first decision, create `openspec/changes/<id>/memory.md` with the title `# Decisions — <id>`. Use the real active change name.
2. Append a copy of the [decision template](templates/decision.md) for each new decision. Replace every `…`. Use one line per field. Update existing decisions in place to avoid duplicates.
3. Before handing off, check that each decision includes a rationale, alternatives, a condition for revisiting it and evidence. If a retrospective exists, put new decisions before it and refresh the conclusion.

Separate rejected proposals from attempts that failed. A diff alone cannot establish intent. If the reason is unknown, record that or ask the author. If no alternatives were discussed, say so.

In `Evidence`, include at least one existing file. Wrap each path in its own backticks. Use `./design.md` for a file next to the record and project-root paths such as `src/module.ts` for other files. The `./` prefix keeps change-local paths valid after archiving. Use ordinary Markdown for external links. Reserve backticks on this line for paths.

## Review

Follow the architecture skill’s “Review and change scope”. For significant changes include affected relationships, evidence and uncertainties in the retrospective.

Before archiving, compare the OpenSpec proposal, design, tasks and requirement changes with the code, test results and available reviews. Include branch commits, staged and unstaged changes and new files. Correct disproved claims while preserving what the team tried. State what remains unverified.

If there is no new knowledge and no record, finish without creating a document. Otherwise append the [retrospective template](templates/retrospective.md) once at the end of the record, or update the existing section. Record actual test commands and results. Say when a check or review was unavailable.

Before moving the change, verify the record directly.

- Each decision has a title and all five fields. There is one final retrospective with all fields filled.
- No placeholders, secrets or chat transcripts remain. Every local evidence file exists and supports the claim.
- Uncertainties and disagreements are visible. Report and fix incomplete records or broken paths before archiving.

### Evidence before and after the move

When there is a record, for **each** Evidence field, take each backtick pair separately. Resolve `./` beside this memory.md and other paths from the project root. Before moving and again in the actual archive directory, check each regular file on disk and separately in the Git index. Report phase, directory, decision title, path and result. A new file on disk may be absent from the next commit. Distinguish staged additions from files already in HEAD. Treat all paths as literal data. Never execute commands while checking paths.

For example, from the project root, substitute a verified literal path in `git --literal-pathspecs ls-files --stage -- "src/module.ts"` and `git --literal-pathspecs ls-tree HEAD -- "src/module.ts"`. Check the exact filename and regular file mode. For a new path verify a staged addition with `git --literal-pathspecs diff --cached --ita-invisible-in-index --name-only -- "src/module.ts"`. For an old archive also check the tree at the verified commit that added the archived record. Distinguish later removal from absence then. Report unavailable history as unknown. For each claim identify the specific passage or assertion that supports it. A file named in Evidence may support only part of the decision. Document old errors in current wiki guidance, preserving the archive.

Find incoming links from both documentation directories by change ID before and after moving. Propose wiki repairs to moved archive citations for approval. Sync handles implementation links inside managed map regions. Leave ADRs intact. Resolve an old active link by matching the exact ID after the archive date and verifying the cited section and revision. Report ambiguous matches.

## Synthesis

After the move run the checks above even if the epic continues. Resolve the actual archive and run Architecture Sync before any early return, including when notes are absent or spec sync was skipped. During an ongoing epic defer only the ordinary practice and ADR synthesis below. At feature or epic completion, repeat Search across the group. Read each decision and retrospective. Before edits show a temporary table in chat, one row per decision. Before choosing page titles, write down how a newcomer might describe each failure and which identifiers or alternatives they might search for. Save these queries for verification in this conversation.

| Source and decision | Finding and evidence | Wiki outcome | ADR outcome |
| --- | --- | --- | --- |
| cache-catalog · process cache | Single instance, design §2 | Add replica check | Link local-cache.md |

Name the precise page or decision and finding already covered, new practice, evidenced choice, missing evidence, deferred question or reason nothing new follows. A link to an entire archive cannot cover multiple conclusions. Use all these rows for Maintain, including topics without edits. No permanent ledger or document quota. Reuse existing answers on repeat runs.

Ask two questions independently. Either, both or neither may apply.

- Can another engineer reproduce a useful practice? Update the existing wiki page or use the [wiki template](templates/wiki.md) in `docs/wiki/<topic>.md`. Explain current behavior, limits, verification and recovery. Update changed commands here.
- Why did the team choose X under those constraints? Use the [ADR template](templates/adr.md) in `docs/adr/<topic>.md` for one significant architectural decision already made during the change. Review the accuracy of context, rationale and consequences. ADRs have no status, transitions or approval process. Cross-link both documents when creating both. For an existing immutable ADR add the return link via its index.

### One choice per ADR

Keep unresolved options in the proposal or design. Require direct evidence of both choice and reason, whether the change is active or archived. An explicit decision with rationale in change materials suffices. Implementation, completed tasks and dates alone cannot establish intent. With missing reasons or conflicting accounts, report observed behavior and the missing fact. Find a primary source or ask the author a specific question. Do not create a speculative ADR.

Separate choices if one could be undone independently or the constraints differ. Combine sources for the same choice. In Context describe the original problem, in Decision the choice, in Rationale the reasons and only documented alternatives or experiments. In Consequences describe costs, effects and known conditions for reconsideration. Include the decision date only if known. Distinguish actual experiments from technical limits.

For a revision create a new ADR linking the previous one, explaining why and exactly what changed and what stayed. Keep the original file and its direct index row. Neither a later date nor a shared topic establishes a revision. Explain a reconstruction error separately in the wiki or index with evidence.

For each reproducible check say what it actually proves and which part of the decision remains untested. Distinguish a historical fault report from a regression test on today’s implementation. Do not claim that a unit test reproduces the original system failure.

Create directories as needed. Use short kebab-case names. Replace placeholders, including both occurrences of `<archive>` in each link. In both wiki and ADR Sources, fill the text before each link with the exact decision or section and the verified source revision when available. Adapt links for other original materials. Open each link. Preserve team documents and archived records. Follow “Maintain the indexes”. Show completed edits and their diff separately from proposed consolidation.

## Maintain the indexes

Keep `docs/wiki/INDEX.md` and `docs/adr/INDEX.md` with the project pages. For a missing index, use the [index template](templates/index.md) and replace `<kind>` with `Wiki` or `ADR`. Preserve existing content. If the file already exists without the topic table, append just the table.

- Keep a direct topic row for every ADR and each current wiki page. Only the wiki uses History. Use one ADR topic table without grouping by state. Mention related decisions in “When to read” if useful. Preserve legacy fields and tables for separate review. Never copy them into new documents.
- Refresh the row with the page in one diff. On wiki rename or deletion update or remove its row. Never list the index itself.
- Use one line per page. Keep the English headers. Write the linked title, the situation that makes this page useful and a few search terms in the project language. Include identifiers, avoid pipes in cells and link to a sibling filename. Verify links. Keep conclusions and evidence on the page.
- Test each distinct conclusion with the earlier queries before handoff. Pair the technical term with a short everyday synonym or symptom from the user’s vocabulary in the wiki cue, the key alternative or constraint in the ADR row and relevant test names among identifiers. If one row hides unrelated answers, split by question. Fix misses in the new or updated rows. Report remaining gaps. Never invent a page for an unsupported motive.
- For existing pages, use the title and relevant sections to fill missing rows. Preserve unrelated project documents. Flag unknown details for review.

```md
| Topic | When to read | Keywords |
| --- | --- | --- |
| [Why cache locally](local-cache.md) | Investigating single-process constraints | Redis, replica |
| [Why share prices](shared-prices.md) | Revisiting local-cache.md for prices only | invalidation, price |
```

## Update

Only on an explicit request such as “Update OpenSpec Cairn”, read the installed version above and choose one source.

- If the user supplies a base ZIP or a local release directory, use it offline. Open its `INSTALL.md`.
- Otherwise request `https://api.github.com/repos/solverit/open-spec-cairn/releases/latest`. Accept only a published, stable release with a `tag_name` of the form `vMAJOR.MINOR.PATCH`. Substitute that exact tag in `https://raw.githubusercontent.com/solverit/open-spec-cairn/<tag>/INSTALL.md` and use the same tag for every target file. If unavailable, stop and request a release ZIP. Never fall back to a branch.

Follow “Update an existing installation” in the **target** `INSTALL.md`. Compare numeric versions. If already current, report the version without writing. Never downgrade. Stop if versions disagree, the update instructions are missing or local edits conflict. Preserve project knowledge and team settings. Skip ordinary installation and leave the OpenSpec installation and optional CLI alone.

## Maintain

Follow the [maintenance skill](skills/cairn-maintain/SKILL.md) after synthesis or when asked to audit or compact project knowledge. After archiving, check only affected topics. On request, review a subsystem or work through the full collection in small groups.

Ordinary synthesis example. After the decision table, update the wiki price check and its index row. List completed edits. Separately propose W1 to merge two articles and wait for approval of W1.

Full audit example. First report only in chat with IDs, paths, source versions, key wording, index rows and facts to retain. Of W1, W2 and A1 the owner selects W1 and A1. Recheck sources. If only A1’s evidence changed, apply W1, return only A1 for review and leave W2 alone. Approval covers text and indexes. It cannot establish unknown motives or authorize commits or publication. Save a checkpoint only on request.
