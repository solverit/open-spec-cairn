# Optional CLI and CI

**English** · [Russian](commands.ru.md)

[Home](../README.md) · [Install](../INSTALL.md) · [Walkthrough](guide.md)

The [base installation](../INSTALL.md) uses files alone. Add this tool only when you want automation. It works with the same records and templates.

## Automated installation

For CLI installation, use Node.js 22.20+ and npm. Download [`open-spec-cairn-0.3.0.tgz`](https://github.com/solverit/open-spec-cairn/releases/download/v0.3.0/open-spec-cairn-0.3.0.tgz). Run both commands from the root of your OpenSpec project. Replace `./open-spec-cairn-0.3.0.tgz` with the path to the separate CLI package. The installer uses the `yaml` library and installs the ten plugin files and OpenSpec actions. It creates missing indexes and adds the [project knowledge reminder](../integration/agent-instructions.md) to `AGENTS.md`. Reinstalling preserves the reminder and stops on local changes inside its markers. Check the dry run for conflicts. Ask the agent to [index existing pages](../openspec/cairn/README.md#maintain-the-indexes) after installation.

```sh
npm exec --yes --ignore-scripts --package="./open-spec-cairn-0.3.0.tgz" -- openspec-cairn init --dry-run
npm exec --yes --ignore-scripts --package="./open-spec-cairn-0.3.0.tgz" -- openspec-cairn init
```

Below, `openspec-cairn` refers to the package executable. For a one-time run, replace `init` in the second command with the desired subcommand. Most operations can also run from a single script.

`init` restores missing files and adds a missing reminder. It stops if plugin files or actions conflict. To switch releases, [ask the agent to update Cairn](../README.md#update-cairn). The optional CLI is distributed separately.

## Architecture pages

Use the agent for Bootstrap, Sync and Audit. For a marked architecture region, `check --pages` verifies the marker pair, required wiki sections, relative file links including local Sources and the index entry. No archived change is required. The check cannot verify anchors, active routes, ownership or diagram accuracy.

## CI check

Copy `bin/openspec-cairn.mjs` from the source checkout or `package/bin/openspec-cairn.mjs` from the CLI package to `tools/openspec-cairn.mjs` in your project. After checkout, run this step from the project root on a runner with Node.js 22.20+.

```sh
node tools/openspec-cairn.mjs check
```

The check requires no npm installation. A failure exits with status `1`. It checks active records and Cairn pages, including their links to the archive. Missing records are allowed, so a passing check cannot establish that a retrospective happened. Every command except `init` works from the single script. For example, run `node tools/openspec-cairn.mjs find redis` to search.

## Check each Evidence path

```sh
node tools/openspec-cairn.mjs evidence cache-catalog
node tools/openspec-cairn.mjs evidence --archive 2026-03-01-cache-catalog
```

Use the actual directory name after the move. This optional single-file check reads Git and reports working tree, index (next commit) and HEAD presence per path. For archives it also checks the unique commit adding the archived note. Shallow, missing or ambiguous history gives `unknown`. Compare that tree with HEAD for later removal. A missing working file, absent or unavailable index entry or malformed path fails the check. A staged addition can pass before commit. Content, intent and the choice of revision still require review. No note commands run.

## Search

```sh
openspec-cairn find --index Redis replica
```

Use a complete question or a single fragment. Only `docs/wiki/INDEX.md` and `docs/adr/INDEX.md` are read. Together they return up to five candidate paths with excerpts. Distinctive terms carry more weight than common words. Exact matches outrank comparable approximate ones. Search ignores case and treats the Russian letters io and ie alike.

In questions the CLI discounts common function words, compares simple Russian and English word forms and tolerates a single typing error in longer words. For three or more distinct content terms, results require at least one exact match or a row matching two clues. A single fragment still searches by substring. For a synonym or a different description of the same symptom, try another query. Check the actual answer, especially if only one clue matched. Keep the first pass to five pages total across all attempts.

```sh
openspec-cairn find --active Redis
openspec-cairn find
openspec-cairn find Redis cache
```

For open questions use `find --active` with search terms. It reads only `memory.md`, `proposal.md`, `design.md` and `tasks.md` of active changes, including those without notes. Compare plans with recorded choices and implementation.

Search includes active and archived notes and Markdown pages directly inside `docs/wiki/` and `docs/adr/`, excluding the indexes. Without arguments, `find` lists them all. With search terms, it looks for case-insensitive substrings in file paths and contents. A single term is enough to match. Documents matching more distinct terms appear first.

Each line includes the record type, file path, line number and an excerpt. If only the path matches, the excerpt shows the first line. Read the relevant section and verify its sources before relying on a match.

## Record a decision

```sh
openspec-cairn note cache-catalog
```

Replace `cache-catalog` with an active change name from `openspec list`. Each call adds a block to `memory.md`, creating the file on the first call. To clarify an existing decision, edit its block directly.

The `Evidence` field requires at least one file path in backticks. A path starting with `./` is relative to the record's directory. Other paths start at the project root. Reserve backticks in this field for file paths. Write external links in ordinary Markdown and leave commands and hashes unquoted.

## Before archiving

```sh
openspec-cairn review cache-catalog
```

Fill in the [review section](guide.md#3-check-the-decision-against-the-result). Running the command again keeps the existing section. If you add another decision after the review, Cairn preserves the old conclusion as a reminder and asks for an updated one.

```sh
openspec-cairn check cache-catalog
```

Exit code `0` means the check passed. Code `1` indicates an error. A change with no new knowledge can have no record, so a passing check alone cannot establish that a review took place. The command neither archives the change nor blocks a direct call to `openspec archive`.

## Wiki pages and ADRs

```sh
openspec-cairn draft wiki cache-checks 2026-03-01-cache-catalog
openspec-cairn draft adr shared-cache 2026-03-01-cache-catalog 2026-03-04-invalidate-cache
```

After `wiki` or `adr`, supply a topic using lowercase Latin letters, digits and hyphens. Follow it with one or more archive directory names, including dates. Each archive needs a complete record with a review and accessible evidence.

These commands create `docs/wiki/cache-checks.md` and `docs/adr/shared-cache.md` with links to the archive. The CLI creates missing directories and never overwrites an existing file. Fill in the drafts, verify evidence for one choice already made and its reason and [add one row per page](../openspec/cairn/README.md#maintain-the-indexes) to the corresponding index. The CLI leaves this wording to the author.

```sh
openspec-cairn check
openspec-cairn check --pages
```

After synthesis use `check --pages` to validate pages and indexes independently, even when active changes have unfinished notes.

Without a name, `check` checks active records and recognizes Cairn pages by change links or template structure. It checks placeholders, required ADR sections, change sources and index rows. For an immutable ADR it also tries a unique dated directory matching the original change ID. Other project pages may keep their format. This does not revalidate the whole archive.

## Maintenance

```sh
openspec-cairn maintain
openspec-cairn maintain Redis replica
```

Both commands are read-only. The first reviews both indexes and the current Markdown pages in their directories. The second checks the indexes and limits page reads to matching paths or index descriptions. It lists up to five of the longest pages in scope by word count. Matching titles, repeated wiki text, missing entries and broken local links are leads for review. The CLI cannot decide whether a claim is still true. Use `check` for CI and the [Maintain workflow](../openspec/cairn/README.md#maintain) for proposed edits and review.

Without terms, `maintain` also inventories change, archive and specification directories and page names. Missing notes need separate review. Only for approved wiki consolidation use the following table in `docs/wiki/INDEX.md`. Keep originals and link directly to the current article.

```md
## History

| Historical page | Current page |
| --- | --- |
| [Local cache](local-cache.md) | [Shared cache](shared-cache.md) |
```

`find --index` searches current wiki topics and every indexed ADR, including titles from older History rows. Full-text `find` labels historical wiki matches with their successor. `check` verifies wiki successor links. Review legacy ADR metadata separately with `maintain`.

## Where files live

| Path from the project root | Contents |
| --- | --- |
| `openspec/config.yaml` or `config.yml` | OpenSpec actions and their order |
| `openspec/cairn/README.md` and `README.ru.md` | Agent guide in English and Russian |
| `openspec/cairn/skills/cairn-maintain/SKILL.md` | Maintenance and compaction workflow |
| `openspec/cairn/templates/*.md` | Decision, retrospective, index, wiki and ADR templates |
| `openspec/changes/<id>/memory.md` | Decisions and review for an active change |
| `openspec/changes/archive/<date>-<id>/memory.md` | Historical record of a change |
| `docs/wiki/INDEX.md`, `docs/adr/INDEX.md` | Topic links, when to read and keywords |
| `docs/wiki/<topic>.md` | Current practices and verification steps |
| `docs/adr/<topic>.md` | One choice, context, rationale, consequences and sources |

## How OpenSpec passes instructions to agents

| Event | Actions in order |
| --- | --- |
| `change.create.before` | `cairn-recall` |
| `change.apply.before` | `cairn-recall`, `cairn-capture` |
| `change.apply.completed` | `cairn-capture` |
| `change.archive.before` | `cairn-review` |
| `change.archive.completed` | `cairn-synthesize`, `cairn-maintain` |

For a custom agent, get instructions with `openspec instructions create --json`, `openspec instructions apply --change <id> --json` or `openspec instructions archive --change <id> --json`. Handle any `lifecycleError`, then follow `lifecycle.handling` to run `before` and `completed` actions at the right time. The `auto` mode directs the agent. The `openspec lifecycle actions` command only displays settings.
