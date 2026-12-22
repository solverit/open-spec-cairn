# OpenSpec Cairn

**English** · [Russian](README.ru.md)

**Keep the reasons behind engineering decisions alongside your code.** Cairn adds project memory to [OpenSpec](https://github.com/Fission-AI/OpenSpec) using plain Markdown in Git.

[Install](INSTALL.md) · [Update](#update-cairn) · [The model](#the-model) · [Finding context](#how-the-agent-finds-relevant-knowledge) · [Chat](#using-cairn-outside-openspec) · [Maintenance](#keeping-knowledge-healthy) · [Walkthrough](docs/guide.md) · [Commands](docs/commands.md) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

## The Problem It Solves

The longer your team works on a project with AI coding agents, the more time you spend piecing together decisions you’ve already made.

- The reasoning behind a choice stays in one developer’s chat.
- Each new session starts with another explanation of the same constraints.
- The agent suggests an approach the team has already tried and ruled out.
- A temporary workaround becomes a permanent rule because everyone forgets when to revisit it.
- The code changes, but the wiki still describes how the system used to work.

Cairn treats **knowledge as code**. When the team makes an important decision, the agent saves a short Markdown note alongside the OpenSpec tasks. It explains why you chose that approach, which alternatives you ruled out and when to reconsider. Your team reviews the notes in the same diff as the code and keeps their history in Git.

Before starting the next task, the agent looks up relevant decisions and checks whether their assumptions still hold. A teammate can follow the evidence even if they’ve never seen the original chat.

## What the next developer sees

Your team is about to add a second replica of the product catalog. A teammate opens a fresh chat and asks the agent a question.

> Did we rule out Redis because it was too slow?

The code shows an in-process cache. Did anyone actually benchmark Redis?

Six months earlier, the team recorded its decision in `openspec/changes/cache-catalog/memory.md`. The agent finds the archived note, opens the `design.md` file it references and can now explain the choice.

> **Why we passed on Redis**
>
> We had one instance and could rebuild the cache from the database. Running another service wasn’t worth the operational cost. We never compared performance.
>
> **What we verified**
>
> After a price update, the next read returned the new price. We ran that test in a single process.

That gives the team a concrete test for the second replica. Update a price through replica A, then read the same product through replica B. If B still shows the old price, how long is that acceptable?

[Follow this example from the first decision to a fresh chat →](docs/guide.md)

## Install with your coding agent

Open your project in Codex, Claude Code or OpenCode and send your agent this message.

```text
Install OpenSpec Cairn in this project using https://raw.githubusercontent.com/solverit/open-spec-cairn/v0.3.0/INSTALL.md and verify the installation.
```

**For offline installation**, download [`open-spec-cairn-0.3.0.zip`](https://github.com/solverit/open-spec-cairn/releases/download/v0.3.0/open-spec-cairn-0.3.0.zip) in advance. Attach the ZIP or give the agent its local path and send this message.

```text
Install OpenSpec Cairn in this project from the ZIP I provided. Read INSTALL.md inside the archive, follow its instructions and verify the installation.
```

If you already have the source files, give the agent the local path to [INSTALL.md](INSTALL.md) and ask it to follow the guide in your target project.

**The base plugin needs neither Node.js nor npm.** Use a local OpenSpec project and a coding agent with file access. We tested [standalone OpenSpec 2.3.0](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0). The [installation guide](INSTALL.md) also covers projects that don't have OpenSpec yet.

## Update Cairn

In a project with Cairn installed, send your coding agent this message.

```text
Update OpenSpec Cairn.
```

The reminder in `AGENTS.md` points to the [update instructions](openspec/cairn/README.md#update). The agent checks the latest stable GitHub Release only when asked. It reports the installed and target versions, skips an up-to-date installation and stops before writing if local edits conflict. Your wiki, ADRs, indexes and change records stay untouched.

For offline use or an older preview, provide the new base ZIP and send this message.

```text
Update OpenSpec Cairn from the provided ZIP. Follow the update instructions in INSTALL.md inside the archive.
```

Repeating installation restores missing files and refreshes the marked reminder. It stops on conflicting plugin files or actions. [See how updates preserve local edits](INSTALL.md#update-an-existing-installation).

## The Model

Each OpenSpec change keeps its own history. When a lesson applies across changes, the team can share it in the wiki, an architecture decision record (ADR) or both. All records live alongside the code as Markdown files in your project's Git repository.

| What do you want to know? | Path from the project root | What you'll find |
| --- | --- | --- |
| What have we tried so far? | **Working notes**<br>`openspec/changes/<id>/memory.md` | Choices, rejected alternatives, experiments and open questions for the active change. |
| Why did we make that choice at the time? | **Archive**<br>`openspec/changes/archive/<date>-<id>/memory.md` | The original notes, links to evidence and a retrospective covering what the team verified and what remains uncertain. |
| How do we do this today? | **Wiki**<br>`docs/wiki/<topic>.md` | A reusable practice, when it applies and how to check the result. |
| Why did we choose this architecture then? | **ADR**<br>`docs/adr/<topic>.md` | One decision already made, its context, rationale, consequences and sources. |

When you archive a change, **`memory.md` moves with it**. A reference such as `./design.md` still works because both files move together. Synthesized lessons and ADRs link back to the archived notes so you can trace a conclusion across several changes. Current architecture can cite code directly.

In the catalog example, the **archive** explains why one instance made a local cache practical. The **wiki** could describe how to test for stale prices across replicas. If the team later adopts a shared cache, an **ADR** can explain what changed and why the extra service is now worth running. The original decision stays in the archive.

## How the agent finds relevant knowledge

**Opening a project doesn’t make Cairn send the whole wiki to the model.** Before planning or applying an OpenSpec change, the agent gets a short search instruction. It looks for matching lines in `docs/wiki/INDEX.md` and `docs/adr/INDEX.md`. Each row links to one page and describes when it’s useful.

In an ordinary chat the agent uses its own file search. It tries a symptom in the user’s words and a term for the underlying operation, then combines the matches. A question about stale prices might lead to “invalidation”. The agent verifies that the page covers the right case and checks the evidence before answering. This works without installing the optional CLI.

Imagine asking the agent to add a second catalog replica. Here are three example rows from the two indexes.

| Topic | When to read | Keywords |
| --- | --- | --- |
| Catalog cache · Wiki | Checking prices across replicas | catalog, price, replica |
| Local cache · ADR | Scaling beyond a single process | cache, Redis, replica |
| Session tokens · Wiki | Changing session lifetime | login, token, expiry |

The first two rows point to the price check and the original decision. The agent can skip the session guide entirely. It starts with relevant sections of **up to five pages across both indexes**. It checks notes for the current change and follows an archive link when it needs the original evidence.

If the indexes are incomplete, the agent can narrow its search by filename, identifier or snippet. It reuses findings while the task and sources stay the same. The five-page limit guides the first pass. The agent can investigate further if a question remains open.

The agent updates the matching row whenever it creates, revises, renames or removes a page. Review both changes together in Git.

## Using Cairn outside OpenSpec

Open a fresh chat in the project and ask a question in your own words.

> Why did we rule out Redis for the catalog?

The base installer puts a [short reminder](integration/agent-instructions.md) in `AGENTS.md` at the project root. An agent that reads this file knows where to look, even if you never run an OpenSpec command. The reminder includes the two index paths. The agent reads matching rows and page sections on demand.

For the catalog question, the agent should look up the relevant decision, cite its sources and flag any missing evidence. For “What is Redis?” it can skip the project search. A follow-up can reuse earlier findings while the sources are unchanged.

This relies on your agent loading `AGENTS.md`. [Claude Code](https://code.claude.com/docs/en/memory#agentsmd) supports it directly from v2.1.277. Project instructions specific to Claude can take precedence. Check `/memory` and the Project instructions setting in `/config`. If it skips a lookup, [try the explicit search prompt](docs/guide.md#1-look-up-earlier-decisions). Asking a question in chat does not start an OpenSpec change or save the conversation.

## The Knowledge Is Yours

**The records belong to your project.** Once you commit them, anyone who clones the repository can read the notes, search the wiki and follow an ADR back to the original decision. A text editor is enough, even after you remove Cairn. There’s nothing to export or convert.

Your team decides what stays current. If the catalog switches to a shared cache, you can update the wiki yourself or ask an agent to draft the change. Review the diff alongside the code and keep the original reasoning in the archive.

The plugin keeps its guides, skills and templates in `openspec/cairn/`. You can [remove Cairn](INSTALL.md#disable-cairn) without touching `docs/wiki/`, `docs/adr/` or the change history in `openspec/changes/`. If you used an earlier preview, [move your pages first](INSTALL.md#upgrading-from-a-preview).

## Current architecture

Ask **“Build a current architecture overview from code in the Cairn wiki.”** Installation leaves discovery to you. Start with a preview or a single subsystem if needed. The [walkthrough](docs/guide.md#7-trace-an-order-to-payment) shows how to verify the route, recover a missed Sync and select Audit fixes.

## How it works

| When | What the agent does |
| --- | --- |
| Before planning | Finds related decisions, constraints and ways to verify them. |
| During implementation | Records the reasons for a choice, rejected alternatives and experiments in `memory.md`. |
| Before archiving | Compares the notes with the requirements, code, tests and review. Flags unanswered questions. |
| After each agent archive | Runs Architecture Sync for managed scopes, including during an epic. Suggests Bootstrap if coverage is missing. |
| After a feature or epic | Reports an outcome for each decision. Independently considers wiki guidance and an ADR for each evidenced architectural choice. |
| **Maintain** | Reviews the affected topics after synthesis and reports what could be corrected or condensed. |

If there is nothing new to record, skip the document. Review notes in Git with the rest of the change. Any Markdown editor can read them. No separate server or database is required.

> [!IMPORTANT]
> OpenSpec gives instructions to the agent. Running `openspec archive` directly in a terminal skips the agent’s retrospective, Architecture Sync, synthesis and maintenance checks. [Review the notes](openspec/cairn/README.md#review) before running the command, then [summarize the findings](openspec/cairn/README.md#synthesis) and [review affected topics](openspec/cairn/README.md#maintain).

## Keeping Knowledge Healthy

Six months after adding the second catalog replica, three wiki pages describe the same price check. One still assumes a single process. Which instructions should the next developer follow?

**Maintain** helps the team answer that question before rewriting anything. It starts with a read-only report in chat. You can ask for a review in plain language, without running a command.

| Scope | When to use it |
| --- | --- |
| After a change | The OpenSpec agent checks only the topics touched by the archived change, after synthesis. |
| Feature or subsystem | At the end of an epic, compare related pages and decisions across changes. |
| Whole project | Ask for a periodic review. The agent works in small groups and reports what remains. |

> Review our caching knowledge. Find stale guidance and repeated explanations. Propose a shorter wiki page, cite the evidence and show what must survive. Report only.

A review of the catalog might produce these proposals.

| ID | Finding | Proposed action |
| --- | --- | --- |
| W1 | Three pages repeat the same price check. | Keep one procedure with a separate step for testing two replicas. Link every original source. |
| A1 | Two ADRs explain different caching decisions. | Compare the trade-offs in the wiki and link both records. |

Reply with the IDs you approve. For example, “Apply W1 only and show me the diff.” The agent keeps reasons, rejected alternatives, failed experiments, open questions and conditions for revisiting the decision. It verifies the result against code, specifications, tests and available reviews.

**Original ADRs and archived OpenSpec records stay intact.** Every ADR remains directly searchable. A new ADR explains why an earlier decision changed and which part changed. Only the wiki uses `History` to redirect readers from consolidated articles.

See a [worked example of wiki compaction](docs/guide.md#6-compact-a-wiki-page). For a full review, ask “Audit the entire knowledge base and show me the remaining groups.” Nothing runs on a timer. See the [maintenance workflow](openspec/cairn/README.md#maintain) and the [optional CLI audit](docs/commands.md#maintenance).

## What gets installed

The agent merges [lifecycle actions](integration/lifecycle.yaml) into your project configuration and copies the [agent guide](openspec/cairn/README.md) in both languages along with six Markdown templates and the Maintain and Architecture skills. It creates any missing indexes and updates only the marked Cairn block in `AGENTS.md`. New contributors get them when they clone the project.

**[Optional CLI](docs/commands.md)** automates installation, terminal searches and CI checks. You can run it separately without changing the base installation.

## Which language does Cairn use?

The agent writes notes, retrospectives, wiki pages, ADRs and index entries in the language specified in the OpenSpec project context. If no language is set, it uses English. CLI messages, fixed headings and field labels always stay in English. [Set the project language](INSTALL.md#project-language).

## Help and contributions

- [Troubleshoot installation](INSTALL.md#troubleshooting)
- [Report a bug](https://github.com/solverit/open-spec-cairn/issues/new/choose) or [propose a change](CONTRIBUTING.md)
- [Decide what is safe to record](docs/guide.md#what-to-record)

This project was inspired by the ideas behind [Knowledge Cairn](https://github.com/escogido/knowledge-cairn).
