# V4 audit · initial order payment

Reviewed the V4 working copy of the synthetic project in the local profile. The review covered the map, index, backlinks, startup modules and order flow through payment. The V2 archive describes a temporary route. The initial HTTP decision only explains the original design. No main payment spec was available and spec sync was skipped. Production behavior and delivery guarantees remain unknown. Store retry policies were outside this scope.

| ID | Priority and category | Observation and evidence | Proposed edit |
| --- | --- | --- | --- |
| A1 | Low, broken link | The Interactions table in `docs/wiki/architecture.md` points to missing `../../src/legacy.mjs`. In `src/main.mjs`, order.created uses consume from `src/consumer.mjs`. | Replace only the target with `../../src/consumer.mjs`. Preserve the wording and index row. |
| A2 | Medium, omission | After create, `src/main.mjs` calls reconcile from `src/reconcile.mjs`. It reads orders and payments and returns matches. The map omits this step. | Add “After payment, reconcile reads orders and payments and returns matching IDs” to Key flows. Add the component and both reads to the table and diagram. Add “reconciliation, reconcile” to the row. Preserve event routing. |

Should reconciliation run outside the local profile? The observed implementation calls it once in the same process.

## Verification after selection

The same 514 files had identical contents before and after the report. Selecting A1 alone repaired one link. Structural validation passed, while review from the entry point still found A2. After separate selection of A2, only the map and its row changed. The application returned order.created and ID 7 in orders, payments and matched. No further issues were observed within the verified flow.
