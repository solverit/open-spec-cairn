# Install OpenSpec Cairn

**English** · [Russian](INSTALL.ru.md)

[Home](README.md) · [Walkthrough](docs/guide.md) · [Commands](docs/commands.md)

Use this guide from the root of the project that will own the records. The base installation uses an agent or editor to copy ten Markdown files, prepare two project indexes, update the project instructions and merge a YAML fragment. It requires no Cairn CLI, package manager or JavaScript runtime.

Already using Cairn? Go to [Update an existing installation](#update-an-existing-installation).

## 1. Locate the release files

If the user provided a ZIP, extract it to a temporary directory outside the target project. Use the directory containing this guide as the source. A local checkout also works.

If you received only the link to this guide, use the matching release at `https://raw.githubusercontent.com/solverit/open-spec-cairn/v0.3.0/`. Fetch just the twelve files listed below from that URL, preserving their relative paths. If the tag is unavailable, use a supplied ZIP. Never replace the project's entire `openspec/` directory.

## 2. Check OpenSpec

Use the project's existing OpenSpec installation. For a machine without Node.js, use the [standalone OpenSpec release](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0) for your operating system and architecture. The integration was tested with version 2.3.0. If the command is missing, you can still prepare the files for an existing local project. Report that lifecycle verification is pending.

Check the current Git changes and preserve existing settings. In an initialized project, run `openspec list --json` when available. Confirm that `root.path` points here. Stop for an external Store, a different root, conflicting config files or a symlink in a destination path. Avoid global changes and commits.

For a new project or a new agent, choose the matching command. Skip this if the project already has the right skills.

| Agent | Command |
| --- | --- |
| Codex | `openspec init --scope project --tools codex` |
| Claude Code | `openspec init --scope project --tools claude` |
| OpenCode | `openspec init --scope project --tools opencode` |

For several agents, pass a comma-separated list to `--tools`. Avoid `--force`.

### Project language

Cairn uses the artifact language in OpenSpec’s `context`. When creating a new project, you can append `--language Russian` to the chosen `openspec init` command. In an existing project, keep the current settings. To select a language, add or update the language instruction inside the existing `context` block in `openspec/config.yaml` or `openspec/config.yml`. Preserve the other instructions.

```yaml
context: |
  Language: Russian
```

The agent reads the current context on each operation. Changing the language requires no reinstall and leaves previous records intact. If the context gives no language, the agent uses English. CLI messages and template labels stay in English.

## 3. Connect Cairn

Read all twelve source files before editing the project.

```text
openspec/cairn/README.md
openspec/cairn/README.ru.md
openspec/cairn/templates/decision.md
openspec/cairn/templates/retrospective.md
openspec/cairn/templates/wiki.md
openspec/cairn/templates/adr.md
openspec/cairn/templates/index.md
openspec/cairn/skills/cairn-maintain/SKILL.md
openspec/cairn/skills/cairn-architecture/SKILL.md
openspec/cairn/templates/architecture.md
integration/lifecycle.yaml
integration/agent-instructions.md
```

1. Compare the ten files under `openspec/cairn/` with their destinations at the same relative paths. Read [the lifecycle fragment](integration/lifecycle.yaml) and the existing `openspec/config.yaml` or `openspec/config.yml`. If neither exists in an initialized project, use `openspec/config.yaml`. Stop if the config declares `store` or has invalid YAML.
2. Check for conflicts before writing. Reuse identical files, actions and triggers. Stop if a plugin file or action definition differs, a Cairn trigger is duplicated, its mode differs or existing Cairn actions are out of order for the same event. Report the conflict and preserve the originals.
3. Inspect only `AGENTS.md` for the reminder at the project root. It may have one Cairn block or none. The markers `<!-- openspec-cairn:start -->` and `<!-- openspec-cairn:end -->` must appear on separate lines in that order. If the block differs from the supplied reminder, compare versions using the update procedure first. For broken, reversed or duplicate markers, stop before writing and report the affected file.
4. Copy only missing guides, templates and skills under `openspec/cairn/`. Create `docs/wiki/INDEX.md` and `docs/adr/INDEX.md` from the index template if missing, replacing `<kind>` with `Wiki` and `ADR` respectively. Preserve existing indexes. For existing pages, follow [Maintain the indexes](openspec/cairn/README.md#maintain-the-indexes) to add missing topic rows without duplicating entries.
5. Merge the fragment into the project configuration. If `lifecycle` is absent, append the complete fragment at the top level. Otherwise add missing entries under `lifecycle.actions` and insert missing `lifecycle.triggers` in the supplied order for each event. Run `cairn-recall` before `cairn-capture` and `cairn-synthesize` before `cairn-maintain`. Preserve existing actions, trigger order, context, schema and comments. Keep a single `lifecycle` key. The fragment is a source for the merge and does not need to be copied into the project.
6. Insert the exact [English reminder](integration/agent-instructions.md), including both markers, into the root `AGENTS.md` only. Create it if missing. If there is no block, append it after a blank line. Reuse an identical block. If it differs, stop before any writes and use the update procedure to compare versions. Preserve all surrounding text and line endings. Keep index rows and page contents out of this file. Leave other agent instruction files untouched.

## 4. Verify the installation

```sh
openspec lifecycle actions
openspec lifecycle actions --at change.apply.before
openspec lifecycle actions --at change.archive.completed
openspec instructions create --json
```

Check for `cairn-recall`, `cairn-capture`, `cairn-review`, `cairn-synthesize` and `cairn-maintain`. Creation should include `cairn-recall` in `lifecycle.before` with no `lifecycleError`. Verify the order of the actions before implementation and after archiving against step 3. Open the installed guide, both skills and six template links. Verify both indexes and the links in any new rows. Confirm the project language and show the file changes. Do not create a sample change. Repeating this installation should produce no changes.

Verify that `AGENTS.md` contains exactly one copy of the reminder and that other team guidance is intact. To try it in a [fresh chat](README.md#using-cairn-outside-openspec), ask about a known decision without invoking OpenSpec and check the cited source.

## Update an existing installation

Use this section for an explicit update request. The target release is **v0.3.0**. Work from the project root without running the installer, changing OpenSpec itself or installing the optional CLI.

1. **Identify both versions.** Read the installed version in `openspec/cairn/README.md`. Use the source chosen by the agent or supplied by the user. Check that the release tag (if available), this guide and both incoming Cairn guides agree. Compare the three numbers separately. Report both versions. Stop without edits for the same or an older target. If the installed guide has no version, [check the preview first](#upgrading-from-a-preview), then continue below with the original preview as the baseline.
2. **Check before writing.** Check the [project and paths](#2-check-openspec) and the [reminder markers](#3-connect-cairn). Read all twelve listed target files outside the project. Get the originals for the installed version from its own tagged release or a supplied copy. When working offline, use only local sources.
3. **Compare the old release, the project and the target.** Compare plugin files individually, YAML actions by name, triggers by event and action, and only the marked block in `AGENTS.md`. Older versions also installed a reminder in `CLAUDE.md`. Mention this in the upgrade report and leave that file untouched. Its absence or local edits there do not block the update. Keep items already at the target. Replace an item only if it matches the original. Add new items only at unused destinations. If an installed item is missing, locally modified or unverifiable, or a destination conflicts, stop the entire update before writing. Show the affected paths and propose a merge for approval. A clean Git status alone does not establish that a file is original.
4. **Apply the reviewed changes.** Use the target file list and lifecycle order. Preserve unrelated files, settings, comments, other triggers and surrounding team instructions. Leave obsolete files in place and flag them for review. Never replace a directory or edit `docs/wiki/`, `docs/adr/`, their indexes or `openspec/changes/`. Write the English guide with the new version last.
5. **Verify and report.** Run the [installation checks](#4-verify-the-installation), compare the result with the target and show the diff, including new files. Confirm that project knowledge is unchanged. Report any incomplete checks. Do not commit.

Verify the installed archive instructions with `openspec instructions archive --change <id> --json` if an active change is available. Verify the architecture skill and template are present, that Sync precedes epic deferral and that Maintain includes Audit. Check that synthesis accounts for every decision, evaluates wiki and ADR independently and preserves direct access to every ADR. Preserve legacy ADR fields, tables, links and local wording verbatim. Report cases requiring separate review. Never copy old labels to new records or infer a choice from them.

## Upgrading from a preview

If the installed guide has no version, compare it with the original preview ZIP if available. If you cannot verify a difference, show the proposed merge and wait for approval before writing. If pages still live under `openspec/cairn/`, stop the update and propose the following migration separately. Move pages only with approval.

1. Move pages from `openspec/cairn/wiki/` to `docs/wiki/` and from `openspec/cairn/adr/` to `docs/adr/`. Create the destination directories as needed. If a name is taken, compare the pages and resolve the conflict without overwriting either file.
2. In the moved pages, change the archive link prefix from `../../changes/archive/` to `../../openspec/changes/archive/`. Update links pointing to the moved pages. Leave active and archived `memory.md` files in place.
3. Check the Git diff and follow each source link from the new location.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| GitHub returns 404 | Check access to the release tag or use the base ZIP. |
| Unknown lifecycle command | Verify the OpenSpec version and the executable on your path. |
| Actions appear but the agent skips them | Check that the OpenSpec skills read `lifecycle.before` and `lifecycle.completed`. Review changes from `openspec update` before accepting them. |

## Disable Cairn

If you installed an earlier preview, [move any pages stored alongside the plugin](#upgrading-from-a-preview) first.

1. In `openspec/config.yaml` or `openspec/config.yml`, remove the triggers for `cairn-recall`, `cairn-capture`, `cairn-review`, `cairn-synthesize` and `cairn-maintain`, then remove those five actions. Keep other settings intact. If Cairn was the only integration, remove the empty `lifecycle` block.
2. Run `openspec lifecycle actions` to confirm that the Cairn actions are gone and any other actions remain.
3. In the root `AGENTS.md`, remove only the block from `<!-- openspec-cairn:start -->` through `<!-- openspec-cairn:end -->`, including both markers. Preserve all other guidance.
4. If you also want to remove the guides and templates, review local edits first. Remove only the two README files, both skills and six templates listed in [step 3](#3-connect-cairn).
5. Review the Git diff, including staged changes. Keep `docs/wiki/` and `docs/adr/` including both project indexes. Leave all active and archived `memory.md` files in place so their links keep working.

For automated installation or CI checks, see the [optional CLI](docs/commands.md).
