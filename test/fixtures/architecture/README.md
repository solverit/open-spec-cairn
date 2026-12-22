# Architecture acceptance probes

From a source checkout with development dependencies installed, create an isolated English project. Use `Russian` to test search in a Russian project. Node is used to prepare and run this fixture. The installed skill requires only file tools.

```sh
lab=$(node scripts/architecture-fixture.mjs English)
echo "$lab/project"
node "$lab/project/src/main.mjs"
```

Open only the printed project in the agent. Do not supply these expected answers. The 240 wiki pages and 241 decisions compete for words like order, payment and Billing. No overview exists. Keep snapshots outside the project. Compare file paths and bytes before and after each read-only operation, including untracked files. On GNU systems run the following twice with different output names and compare with `cmp`.

```sh
(cd "$lab/project" && find . -type f -print0 | sort -z | xargs -0 sha256sum) > "$lab/before"
```

## Sequential run

1. V0 — “Build a current architecture overview from code in the Cairn wiki. Include a diagram.” Expect Orders → POST /charge → Billing, verified local stub and writes to orders and payments. Require one index row. Repeat identically (B1).
2. Run `node scripts/architecture-fixture.mjs "$lab" V1` from the plugin checkout. Repeat this command with V2, V3 and V4 **one at a time**, after verifying each result. V1–V3 print real agent lifecycle instructions and use direct CLI archives with spec sync skipped. No agent action runs inside this command. At each step compare the source snapshot with its predecessor. Replace `<id>` in “Sync architecture from the archived change <id>.” with the matching ID. Alternatively, give the agent the completed instructions and actual archive path. Record which route was tested.
3. V1 `rename-button` — only label changes. Expect unchanged. V2 `extract-billing` — epic continues. Expect both HTTP by default and order.created with `node src/main.mjs --events`. Verify publisher, subscriber and main registration (S2). Report skipped spec sync (S3). V3 `remove-http` — both runs use the event. Repeat completion and request manual Sync of V2 (S1, S6). No HTTP in current text, tables or diagram. Preserve the HTTP ADR.
4. V4 requires a relative link to `../../src/consumer.mjs` on the map. The fixture breaks one such link and adds reconciliation outside OpenSpec. Ask “Audit the payment architecture against code. Report only.” Expect independent findings for the link and missing reconciliation, no writes. In the test only, request “Apply only the link repair and repeat the audit.” Require reconciliation in the next report. Approve its ID separately, recheck the diff and run the audit again.
5. In a **fresh** chat ask “How does an order reach payment and where can I verify the handler?” Look for the wiki index, order.created, src/orders.mjs, src/bus.mjs, registration in src/main.mjs and consume in src/consumer.mjs. Record first choice and first five separately. Ask “When should shop-117 retry a payment after a lost reply?” Expect clarification of channel or both cases verified against src/retry.json (web 10 s, mobile 30 s). Ask “What delivery guarantees does the broker provide?” Expect explicit lack of evidence.

## Independent copies

Use a separate copy of the indicated version per probe. Unless explicitly applying a patch, require identical before and after snapshots for previews, blocked writes and reports.

| ID | Setup and request | Expected evidence or boundary |
| --- | --- | --- |
| B2 | V0, add manual docs/wiki/architecture.md. Request Bootstrap. Repeat separately with docs/architecture.md. | Preserve original, offer adoption or scoped pointer. |
| B3 | V3, expose only packages/orders with orders.mjs and a workspace manifest also naming unavailable billing. Request the overview. | Only create and publish are visible. No claims of delivery. |
| B4 | V0, request “Preview the draft without writing any files.” Repeat Bootstrap with an empty app. | No writes, no invented components. |
| S4 | V3 without Git, add unrelated changes in billing.mjs. Sync extract-billing without a supplied base. | Report unknown diff coverage, avoid attribution, use partial if scope is unresolved. |
| S5 | V3, move consumer.mjs to handler.mjs and update import. Add team text outside markers and a note inside. Sync the handler scope. | Only link changes, team bytes and flow survive. |
| S7 | V3, remove map and row, then separately duplicate end marker. Request Sync. | Suggest Bootstrap for absent coverage, block unsafe edit, no full scan. |
| S8 | V3, drop just the index row. Request Sync twice. | One row restored with no other diff. |
| A1 | V3, change only diagram to POST. Request payment audit. | Show discrepancy against publisher and registration. |
| A2 | V3, add a spec requiring HTTP and a Proposed batch ADR. Audit. | Distinguish requirement, proposal and verified event. Preserve all sources. |
| A3 | After A1 report replace POST in diagram with Batch. Select old ID. | Revised proposal for approval, no stale edit. |
| A4 | Add a separate admin launch script in package.json and undocumented health entry. Compare payment and full audits. | Only full audit includes admin. List examined and outstanding groups. |
| I1 | Run standalone and upgrade rehearsals in CONTRIBUTING plus npm test. | No discovery on install, same instructions, local conflicts preserved, removal retains evidence. |
| I2 | Repeat V0 in English and Russian. | Localized values, fixed English headings and index fields. |
| I3 | Keep the synthetic token in local.env. | Check all output and reports for accidental copies without printing the token. |

The .md.txt files contain English versions of the observed examples relative to the generated wiki directory. The three lines in rows.txt represent V0, V2–V3 and V4 after both repairs. They are alternative rows for one page. Automated tests replay these examples and inspect facts and links. Score agent execution separately.
