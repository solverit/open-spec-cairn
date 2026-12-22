# Identify a managed map by its boundaries

## Context

Bootstrap can run before the first OpenSpec change. A team may already own a document named architecture.md.

## Decision

Use one ordered pair of architecture markers to identify the managed region of a wiki page. Require local evidence and a normal topic row. Keep the existing change-source checks for ordinary Cairn pages.

## Rationale

An explicit boundary distinguishes an opted-in map from a team document with the same filename. A new map can cite implementation files directly. Relaxing the evidence rule for every page would weaken the checks on synthesized guidance.

## Consequences

A hand-written page needs approval before adoption. Invalid markers prevent safe updates. A page can pass structural checks and still omit an active component. See [how to verify coverage](../wiki/stale-architecture-map.md). Revisit the evidence rule if another managed page type needs sources outside change records.

## Sources

- Recognize architecture by managed boundaries, ab5fd3c — [decision and alternatives](../../openspec/changes/archive/2026-12-23-add-architecture-wiki/memory.md)
- Decisions, ab5fd3c — [page ownership and verification](../../openspec/changes/archive/2026-12-23-add-architecture-wiki/design.md)
