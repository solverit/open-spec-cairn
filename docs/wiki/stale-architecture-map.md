# Diagnose a stale architecture map

## When to use this

The map still shows a removed route after an archive, or a worker is missing even though the page passes validation.

## Check the archive path

1. Check how the change was archived. A direct `openspec archive` skips agent actions. When the agent handles completion, [cairn-synthesize](../../integration/lifecycle.yaml) runs Sync even during an unfinished epic. See [why Sync runs first](../adr/sync-before-epic-deferral.md).
2. Locate the exact dated archive and the affected page. If the project has no map, request Bootstrap. For a hand-written page, agree on the [managed boundaries](../adr/architecture-page-boundaries.md) before allowing updates.
3. Ask the agent to sync the named change against current code. Verify startup conditions, the caller and the handler. Replaying a change that introduced a temporary fallback must leave it out if it has since been removed. There is no need to archive again.

## Limitations and verification

Run `node bin/openspec-cairn.mjs check --pages` from the plugin checkout to check local page structure and links. To find a missing component, start separately from the application's entry point and trace active registrations back to the map. Request a scoped Audit and select only verified corrections.

In the V4 fixture, repairing the consumer link makes the check pass while the map still omits reconciliation. Run `node --test test/architecture.test.mjs` to reproduce the gap. This replays example pages. Use the [agent probes](../../test/fixtures/architecture/README.md) to check actual agent behavior.

## Sources

- Verification after selection, ab5fd3c — [V4 audit](../../openspec/changes/archive/2026-12-23-add-architecture-wiki/examples/audit-v4.md)
- V0–V4 executable routes, ab5fd3c — [regression test](../../test/architecture.test.mjs)
- Sync and Audit, ab5fd3c — [agent procedure](../../openspec/cairn/skills/cairn-architecture/SKILL.md)
