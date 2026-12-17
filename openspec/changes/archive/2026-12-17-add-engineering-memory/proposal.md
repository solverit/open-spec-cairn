## Why

Code and specifications describe what changed. When a chat ends, the next contributor can lose the reasons behind a decision and the conditions for reconsidering alternatives. They need access to that context regardless of their coding agent.

## What Changes

- Integrate search, decision capture and pre-archive review into the OpenSpec workflow.
- Let contributors combine verified findings across changes in wiki pages and architecture decision records (ADRs) that link back to the evidence.
- Add a Maintain stage for scoped audits, approved wiki compaction and links from historical pages to their current successors.
- Keep the records in Git without a dedicated server, access to chat history or automatic commits.

## Capabilities

### New Capabilities
- `engineering-memory` — record, verify and reuse engineering decisions across changes.

### Modified Capabilities

None.

## Impact

The extension adds actions to a local OpenSpec configuration and stores records in Markdown. The base distribution contains Markdown and a YAML fragment. The optional Node.js CLI supports automation and CI. Only automated installation needs a YAML parser.
