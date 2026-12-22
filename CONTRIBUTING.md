# Contributing to OpenSpec Cairn

**English** · [Russian](CONTRIBUTING.ru.md)

[Home](README.md) · [Walkthrough](docs/guide.md) · [Commands](docs/commands.md)

A small documentation fix or an example of a decision that got lost during a handoff is a useful first contribution. Share ideas and bug reports in [GitHub Issues](https://github.com/solverit/open-spec-cairn/issues).

## Report a problem

Include your operating system, agent and versions of OpenSpec and Cairn. Include the Node.js version for CLI issues. Give a short example, the result you expected and what actually happened. For integration issues, mention whether you used an agent skill or an OpenSpec command in a terminal.

Use fictional names and a minimal example. Leave private conversations, credentials, internal URLs and raw output from private projects out of public reports.

## Test a change

Run the checks from a source checkout. The release ZIP and CLI package omit the build scripts and tests.

Build the base ZIP with `sh` and `zip`. For the standalone smoke test, put the standalone OpenSpec 2.3.0 executable and `unzip` on your PATH. The test runs in a temporary directory with Node.js and npm excluded from PATH.

```sh
scripts/pack-base.sh
test/standalone.sh open-spec-cairn-0.3.0.zip
test/upgrade.sh open-spec-cairn-0.3.0.zip --base-only
```

The offline upgrade rehearsal also needs Git with tag `v0.1.0` and tar. It exercises only synthetic projects. Omit `--base-only` to include optional CLI checks with Node.js. For changes to search guidance, also run the blind file search described in the [maintenance skill](openspec/cairn/skills/cairn-maintain/SKILL.md).

For CLI development and the full test suite, use Node.js 22.20 or later and npm. Run these checks from the root of your checkout.

```sh
npm ci
npm test
npm run validate
node bin/openspec-cairn.mjs check
git diff --check
```

Tests run in temporary directories. They exercise installation, conflict handling and handoffs between project directories using the real OpenSpec CLI. The development dependencies include the CLI.

| Area | What to verify |
| --- | --- |
| Installer in `bin/` | Preserve project settings. Test repeat runs and conflicts with existing actions. |
| Base files in `openspec/cairn/` | Keep all steps usable with an editor. Preserve existing records. |
| Templates and commands | Update help, examples and the installed agent guide together. Try the example in a clean directory. |
| Record format | Show how the change affects search, handoffs and archiving. |

Run `npm pack` and try the [optional CLI](docs/commands.md) in a separate test directory. Inspect `npm pack --dry-run` before submitting. Keep development records out of the package.

For a local 0.2.0 preview, pass its original ZIP as a third argument after `--base-only`. For architecture checks, follow `test/fixtures/architecture/README.md` in the source checkout. The generator creates an isolated project with 481 pages. Compare the running example with agent answers and check for writes separately.

## Update the documentation

Use `.md` for English pages and `.ru.md` for Russian. Update both versions together. Keep the link to the other language directly below the title. Link to the current language when a translation exists. Templates, agent prompts and CLI messages stay in English. When headings change, check section links in both versions.

Keep code, comments, instructions, prompts, change artifacts and examples in English. Use Russian prose only in paired `.ru.md` guides. Keep copyable prompts in English in both editions. Store Russian search queries and matching sample data in `test/fixtures/search/ru.json`. This convention applies to the plugin repository. Generated knowledge follows the target project’s language.

## Prepare a release

Keep the version in `package.json`, both installed guides, both installation guides and package examples in sync. Test the base ZIP against the previous release, including a locally edited template. Use a new `vMAJOR.MINOR.PATCH` tag for each stable GitHub Release. The agent checks GitHub’s latest release, so a tag alone will not trigger discovery. Retain older tags so agents can compare the original files.

## Open a pull request

Describe the reader's or developer's problem, explain your approach and list the checks you ran. Call out limitations and behavior changes. For bug fixes, add a regression test when possible. If commands or output changed, include a short before-and-after example.
