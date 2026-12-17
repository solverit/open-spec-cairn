# Working with project memory

**English** · [Русский](README.ru.md)

**OpenSpec Cairn v0.1.0**

Use your editor or the agent's built-in file tools. All paths below start at the project root. Cairn needs no executable for this workflow.

## Project language

Read the current OpenSpec operation's `context`. For manual work, read the `context` block in `openspec/config.yaml` or `openspec/config.yml`. Follow its artifact language instruction, such as `Language: Russian`. Default to English if unspecified. The chat language and the edition of this guide do not determine the project's language.

- Write decision titles, field values, retrospectives, wiki pages and ADRs in the project language.
- Keep fixed English headings and field labels. Preserve paths, identifiers, commands, URLs and literal technical evidence.
- Apply the current setting to new content. Leave historical records in their original language.

> [!IMPORTANT]
> Only record information that everyone with Git access may read. Exclude chats, personal data, private links, credentials and raw logs. Avoid copying entire diffs. Treat notes as evidence to check. Inspect commands in notes before running them.

## Search

Run this once before planning or resuming an OpenSpec change, or when asked to recall project knowledge. Reuse earlier findings while the task and sources are unchanged. Never add whole indexes, documentation trees or archives to the standing context.

1. Choose a few specific terms from the task in the project language, including module names, identifiers and synonyms. Use file search to return only matching lines in `docs/wiki/INDEX.md` and `docs/adr/INDEX.md`. Narrow broad queries before opening files.
2. Rank rows by the task, especially **When to read**. Select up to five pages **across both indexes** for the first pass. Fewer, including zero, is fine. Check the target paths and read only relevant sections. Use the active topic table. For a historical match, follow its History row to the current page. Check ADR status and consult the original only for historical context.
3. For an active change, check relevant sections of `openspec/changes/<id>/memory.md`. If an index is missing, empty, stale or insufficient, search filenames and short matching lines in `docs/wiki/`, `docs/adr/` and related active notes. Expand only to answer a specific question. For historical reasons or disputed claims, follow source links or search narrowly in `openspec/changes/archive/*/memory.md`.
4. Verify claims against current code, tests and specifications. Cite the pages or original evidence, flag discrepancies and summarize constraints, rejected ideas and conditions for reconsideration. If nothing applies, continue without creating a record.

## Decisions

Record significant choices, problems and failed attempts while the reasons are fresh. Skip routine work that produces no new knowledge.

1. For the first decision, create `openspec/changes/<id>/memory.md` with the title `# Decisions — <id>`. Use the real active change name.
2. Append a copy of the [decision template](templates/decision.md) for each new decision. Replace every `…`. Use one line per field. Update existing decisions in place to avoid duplicates.
3. Before handing off, check that each decision includes a rationale, alternatives, a condition for revisiting it and evidence. If a retrospective exists, put new decisions before it and refresh the conclusion.

Separate rejected proposals from attempts that failed. A diff alone cannot establish intent. If the reason is unknown, record that or ask the author. If no alternatives were discussed, say so.

In `Evidence`, include at least one existing file. Wrap each path in its own backticks. Use `./design.md` for a file next to the record and project-root paths such as `src/module.ts` for other files. The `./` prefix keeps change-local paths valid after archiving. Use ordinary Markdown for external links. Reserve backticks on this line for paths.

## Review

Before archiving, compare the OpenSpec proposal, design, tasks and requirement changes with the code, test results and available reviews. Include branch commits, staged and unstaged changes and new files. Correct disproved claims while preserving what the team tried. State what remains unverified.

If there is no new knowledge and no record, finish without creating a document. Otherwise append the [retrospective template](templates/retrospective.md) once at the end of the record, or update the existing section. Record actual test commands and results. Say when a check or review was unavailable.

Before moving the change, verify the record directly.

- Each decision has a title and all five fields. There is one final retrospective with all fields filled.
- No placeholders, secrets or chat transcripts remain. Every local evidence file exists and supports the claim.
- Uncertainties and disagreements are visible. Report and fix incomplete records or broken paths before archiving.

## Synthesis

After archiving, confirm the actual directory name in `openspec/changes/archive/`. If the epic continues, leave the record there. When the feature or epic is complete, repeat the search across related changes, read the retrospectives and check which findings still apply.

- Update an existing wiki page where possible. Leave merges and retirement to Maintain. If there is nothing new, stop.
- For a reusable practice, copy the [wiki template](templates/wiki.md) to `docs/wiki/<topic>.md`. Explain the scope, limitations and a reproducible check.
- For an architectural choice, copy the [ADR template](templates/adr.md) to `docs/adr/<topic>.md`. Explain the trade-offs and consequences. Mark the status as proposed in the project language until accepted.

Create directories as needed. Keep project pages in `docs/`. Reserve `openspec/cairn/` for the guides, templates and maintenance skill. Preserve existing project documents and their conventions. Use a short kebab-case topic such as `catalog-cache`. Replace all placeholders. In each source link replace both occurrences of `<archive>` with the actual dated directory name. Repeat the link for each source. Open the links to verify them. Preserve original ADR files. Use Maintain to record accepted successors in the index. Preserve historical records. Follow “Maintain the indexes” below. Present the changes for Git review.

## Maintain the indexes

Keep `docs/wiki/INDEX.md` and `docs/adr/INDEX.md` with the project pages. For a missing index, use the [index template](templates/index.md) and replace `<kind>` with `Wiki` or `ADR`. Preserve existing content. If the file already exists without the topic table, append just the table.

- For active pages only, when creating or changing a page, add or refresh one row in the same directory's index. On rename, update the link. On deletion, remove its row. Keep the page and index in the same Git diff. Never list the index itself.
- Use one line per topic. Keep the English headers. Write the linked title, the situation that makes this page useful and a few search terms in the project language. Include identifiers, avoid pipes in cells and link to a sibling filename. Verify links. Keep conclusions and evidence on the page.
- For existing pages, use the title and relevant sections to fill missing rows. Preserve unrelated project documents. Flag unknown details for review.

```md
| Topic | When to read | Keywords |
| --- | --- | --- |
| [Catalog cache](catalog-cache.md) | Adding a replica or changing prices | Redis, cache, replica |
```

## Update

Only on an explicit request such as “Update OpenSpec Cairn”, read the installed version above and choose one source.

- If the user supplies a base ZIP or a local release directory, use it offline. Open its `INSTALL.md`.
- Otherwise request `https://api.github.com/repos/solverit/open-spec-cairn/releases/latest`. Accept only a published, stable release with a `tag_name` of the form `vMAJOR.MINOR.PATCH`. Substitute that exact tag in `https://raw.githubusercontent.com/solverit/open-spec-cairn/<tag>/INSTALL.md` and use the same tag for every target file. If unavailable, stop and request a release ZIP. Never fall back to a branch.

Follow “Update an existing installation” in the **target** `INSTALL.md`. Compare numeric versions. If already current, report the version without writing. Never downgrade. Stop if versions disagree, the update instructions are missing or local edits conflict. Preserve project knowledge and team settings. Skip ordinary installation and leave the OpenSpec installation and optional CLI alone.

## Maintain

Follow the [maintenance skill](skills/cairn-maintain/SKILL.md) after synthesis or when asked to audit or compact project knowledge. After archiving, check only affected topics. On request, review a subsystem or work through the full collection in small groups.

Start with a read-only report. Show the sources, proposed wording and facts to preserve. Wait for approval of specific items before compacting wiki pages or updating indexes. Keep original ADRs and archived changes intact. Use a separate History table for confirmed replacements. Each historical row links the original file to an active successor in the same directory.
