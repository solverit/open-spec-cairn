# Run architecture Sync before deferring epic synthesis

## Context

An intermediate change can put a new route into service while the epic is still open. Waiting for the final retrospective would leave readers with the old route.

## Decision

Run Sync inside `cairn-synthesize` on each agent archive before deciding whether to defer practice and ADR synthesis. Follow it with the scoped, read-only Maintain check.

## Rationale

The existing completion action already precedes Maintain. A separate trigger would add an ordering constraint and still depend on the agent. One procedure also supports manual recovery after a direct terminal archive.

## Consequences

Each archive needs a scoped impact check. Replays must verify current wiring to avoid restoring an obsolete route. Revisit the trigger choice if OpenSpec provides reliable callbacks for direct CLI archives. See [how to diagnose a missed Sync](../wiki/stale-architecture-map.md).

## Sources

- Refresh the map before epic deferral, ab5fd3c — [decision and alternatives](../../openspec/changes/archive/2026-12-23-add-architecture-wiki/memory.md)
- Decisions, ab5fd3c — [lifecycle ordering](../../openspec/changes/archive/2026-12-23-add-architecture-wiki/design.md)
