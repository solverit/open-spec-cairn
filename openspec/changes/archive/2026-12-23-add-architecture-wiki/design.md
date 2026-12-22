# Design

## Context

The working tree extends v0.1.0 with a 0.2.0 preview. Its engineering-memory spec uses AGENTS.md alone, five actions, two indexes, immutable ADRs without status and an epic boundary for synthesis. The original add-engineering-memory design separates plugin files from project knowledge so removal preserves sources. The current CLI rejects a wiki template without change evidence.

## Goals / Non-Goals

Preserve the local editor workflow and make the wiki independently useful without archive history. Keep execution and semantic judgments with the agent. No schema fork, second catalog, background service, inferred production state or changes to product behavior.

## Decisions

- Route ordinary requests from the reminder and installed guides to one project skill. Reuse Review for attribution, Synthesis for immediate Sync and Maintain for read-only inspection. A separate trigger could change user ordering and still miss direct terminal archives.
- Use explicit per-page boundaries, no generated timestamps or persistent ledger. Scope is stated on each page. Recompute from current sources including both sides of changed contracts. Write pages before their rows and retry from actual state. Whole-file regeneration would destroy annotations.
- Recognize managed wiki regions in the optional checker. Require wiki headings and local evidence, check relative targets and keep ordinary archive validation for other pages. Reserve semantic verification for readers and working tests.
- Test against runnable local transports and hundreds of competing pages. Separate fixture and structure assertions from human or agent observation. Compare whole trees outside the fixture for no-write checks.

## Risks / Trade-offs

- Misattribution in dirty trees or replay of old archives → report unknown scope and recheck current wiring.
- Non-atomic edits across files → compare before writing, stop on conflict and reconcile missing rows on retry.
- Legacy labels can imply unsupported approval → preserve originals, require a recorded choice and reason.

## Migration Plan

Ship 0.3.0 with the existing three-way agent update from the tagged release or a supplied exact preview. Preserve local variants for review. Disable by removing only plugin files, marked reminder and Cairn actions/triggers. The wiki and historical records stay usable.
