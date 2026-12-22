# From the first decision to the next task

**English** · [Russian](guide.ru.md)

[Home](../README.md) · [Install](../INSTALL.md) · [Commands](commands.md)

Imagine a team running a product catalog. They want product pages to load faster. The service runs on one instance, the database is the source of truth and the team plans to add a second replica later.

## 1. Look up earlier decisions

The prompts below work without the Cairn CLI. You can also follow the steps in your editor. Start by finding earlier caching decisions.

```text
Why does another instance still show an old price? Follow Search in openspec/cairn/README.md using ordinary file search. Check docs/wiki/INDEX.md and docs/adr/INDEX.md. Cite the applicable check and the original reason if documented.
```

Use the two indexes to locate the relevant wiki pages and architecture decision records (ADRs). Check current notes and follow archive links for evidence. If an index is missing or stale, search for short matches in filenames and contents. If nothing matches, go ahead with the task. If you find an old decision, compare it with the current code. The architecture may have changed.

In an ordinary chat, [the installed reminder](../README.md#using-cairn-outside-openspec) already points the agent to both indexes. Use the explicit prompt above if the agent skips the search.

## 2. Record the reason for the choice

Suppose you already have an OpenSpec change called `cache-catalog` with a `design.md` file. The team has just discussed two approaches and chosen a local cache. Record the decision while the trade-offs are still clear.

```text
Use openspec/cairn/templates/decision.md to record the cache choice in openspec/changes/cache-catalog/memory.md. Include the reasons, alternatives and evidence.
```

The agent fills in the [decision template](../openspec/cairn/templates/decision.md) in `openspec/changes/cache-catalog/memory.md`.

> [!NOTE]
> This example assumes an English project. Write decision titles and field values in the [project language](../INSTALL.md#project-language). Keep the fixed headings and field names in English. Check the structure and evidence paths manually or with the [optional CLI](commands.md).

```md
# Decisions — cache-catalog

## Decision — Where to cache product data

- Choice — Cache products in process memory.
- Rationale — We run one instance. After a restart we can rebuild the cache from the database.
- Alternatives — We ruled out Redis because it would add another service to operate. We did not compare performance.
- Revisit — Before adding a second replica, check whether two clients may see different versions of the same product.
- Evidence — `./design.md`.
```

Distinguish a proposal the team declined from an experiment that failed. In this example, nobody measured Redis performance. If the reason is unknown, say so. A plausible guess could mislead the next developer.

## 3. Check the decision against the result

Before archiving, the agent checks whether the implementation matches the plan. Ask the agent for a final section or copy the [retrospective template](../openspec/cairn/templates/retrospective.md) yourself.

```text
Review cache-catalog against the code, tests, OpenSpec and available feedback. Use openspec/cairn/templates/retrospective.md to update its memory.md.
```

Record the OpenSpec requirements, code, tests, review feedback and conclusion. Here is what the team might have found in this example.

```md
## Retrospective

- OpenSpec — design.md specifies a single-process cache. tasks.md includes an invalidation check.
- Code — src/catalog/cache.ts keeps products in memory and removes the entry when the price changes.
- Tests — `vitest run src/catalog/cache.test.ts` passed. The next read in the same process returned the updated price.
- Review — No independent review yet.
- Conclusion — Invalidation works in one process. Consistency between replicas remains an open question.
```

Use only actual results from your project. If you skipped the tests, record that. Now check the fields and evidence paths.

```text
Check every Evidence path in the working tree and Git index before and after the move. Check incoming wiki and ADR links. Report gaps before archiving.
```

Archive the change using your usual OpenSpec workflow. The note moves with the rest of the change, so `./design.md` still points to the right file.

## 4. Combine lessons from several changes

A second change tackles cache invalidation. When the feature is complete, the team decides to document how to check for stale product data. Update the existing wiki page if there is one. To create a page, use the actual directory names under `openspec/changes/archive/`.

```text
Before editing, show a chat table with one outcome per decision. Consider wiki and ADR independently. Use openspec/cairn/templates/wiki.md to draft docs/wiki/catalog-cache.md. Link the archived records for cache-catalog and invalidate-cache. Update the matching row in docs/wiki/INDEX.md.
```

Link both notes. Show the replica check in the wiki. The recorded reason for choosing a process cache can support a separate [ADR](../openspec/cairn/templates/adr.md) in `docs/adr/local-cache.md`. Link them both ways. A proposed switch to Redis belongs in the design. Code using Redis alone cannot explain the switch. Once a choice and its reason are documented, a new ADR can link the first and describe exactly what changed. Keep both in the topic table. A command rename affects the wiki alone.

In `docs/wiki/INDEX.md`, the entry for this page might look like the row below. Use the same format in `docs/adr/INDEX.md` for an ADR. Keep each row next to its page in the same commit.

```md
| Topic | When to read | Keywords |
| --- | --- | --- |
| [Catalog cache](catalog-cache.md) | Adding a second replica | Redis, price, replica |
```

## 5. Try a handoff

Start a fresh chat in the same project and ask the agent a question.

```text
We're adding a second catalog replica. Why did we rule out Redis? Find the evidence in the project and explain what we should check now.
```

A useful answer links to the note and explains the operating cost, the lack of benchmarks and the risk of stale product data. A second replica gives the team a reason to revisit its assumptions. It doesn't establish that Redis is necessary.

## 6. Compact a wiki page

Suppose two wiki pages describe the same test.

> **First note.** Change the price and reload the product. The next read in the same process should return the new price.
>
> **Second note.** After a price update, reload the product. We only tested this in one process. We still need to measure how long a second replica can show an old price.

Ask the agent to run [Maintain](../openspec/cairn/README.md#maintain) for the catalog. A proposal could combine these into one check.

> Update the price on A. The next read on A must show the new price. On B, measure how long the old price remains visible. Only the single-process case has been verified.

The shorter version keeps the distinction between an observed result and an open question. The proposal should include both original source links. Ask for the diff after approving that item. Verify the links and keep both original ADRs if the notes refer to different decisions.

## 7. Trace an order to payment

> Build a current architecture overview from code for the local profile. Show the draft and wiki row first without writing.

On a project with no previous changes, [Bootstrap](../openspec/cairn/skills/cairn-architecture/SKILL.md) can trace Orders through the HTTP client to Billing. Check the client, receiver and startup configuration. Ask to save the verified map. Start at `docs/wiki/INDEX.md` and follow the row to `architecture.md`. A page made from the [template](../openspec/cairn/templates/architecture.md) opts its stated scope into Sync through its two markers. Existing hand-written pages need approval before adoption.

Suppose `extract-billing` adds an event path. An agent archive runs Sync before ordinary epic synthesis can pause. Verify both the HTTP fallback and the flag that enables `order.created`. Once the fallback is removed, only the event should remain in the table and diagram. A button label change needs no map edit.

A direct terminal archive skips agent actions. Completion can also repeat or follow skipped spec sync. Use the actual ID and check reported gaps. No second archive is needed.

> Sync architecture from the archived change extract-billing. Check the current handler and show the diff.

Expect one of `updated`, `unchanged`, `bootstrap-needed`, `partial` or `blocked`. For unknown scope request a targeted review.

> Audit the payment architecture against code. Report only.

If A1 is a stale link and A2 an undocumented worker, ask **“Apply A1 only and repeat the audit.”** Check that A2 remains open. A changed source requires a fresh proposal. In a new chat ask **“How does an order reach payment and where can I verify the handler?”** Look for current registration and routing evidence.

## What to record

Keep concise conclusions that everyone with repository access may read. Include links to evidence they can access and commands they can use to verify the result.

> [!WARNING]
> Keep chat transcripts, credentials, personal data and confidential material out of Git. The optional CLI detects only some secret formats and pasted chat fragments. Review changes before committing.
