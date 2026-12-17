# Design

## Context

OpenSpec already tracks proposals, specifications, design decisions and tasks. Implementation can reveal constraints that were unknown during planning. Contributors may switch agents or work on separate changes in parallel.

## Goals / Non-Goals

A fresh checkout should contain enough context to review a decision. The first release works locally. It does not read chats, publish notes or transfer records between projects.

## Decisions

- Add lifecycle actions to the project's existing schema. A required artifact in a separate schema would change the team's workflow and require a document even for routine changes.
- Keep a separate `memory.md` in each change directory. The record moves with the change when archived. Use project-root paths for source files and record-relative paths for artifacts in the same change. Store wiki pages in `docs/wiki/` and ADRs in `docs/adr/`. Both link back to the final archive locations. Removing `openspec/cairn/` leaves those links intact.
- Install the bilingual guide, five Markdown templates and the project-local Maintain skill. Seed missing project indexes from the index template and preserve existing entries. Merge the shared lifecycle fragment into the local configuration. The agent uses ordinary file tools for search, writing, review and synthesis. The optional CLI uses the same structure and loads its YAML parser only for automated installation.
- Keep CLI messages and template structure in English. For new content, the agent follows the current artifact language in the OpenSpec context and defaults to English. Both documentation languages demonstrate the same record structure.
- Use one active topic table in each documentation directory and an optional History table for confirmed replacements. Search matching rows first. Start with up to five relevant pages across both indexes and only the sections needed for the task. Reuse findings and expand a search to resolve a specific gap.
- Use one shared English reminder in both root instruction files for ordinary chats. Keep the indexes in the project documentation and load matching rows on demand. A fresh chat depends on the agent reading at least one of the files.

- Run a read-only maintenance pass after synthesis. Larger audits are requested in chat. The agent proposes concise wording with an evidence checklist. Apply approved wiki and index changes only. Leave original ADRs and archived records in place so source paths stay stable.

## Risks / Trade-offs

- Team members may edit pages outside the workflow. A targeted filename or snippet search can recover missing topics. CI checks the structure and links of the indexes. Authors still need to choose accurate keywords.
- The agent follows lifecycle instructions. Calling `openspec archive` directly can skip the retrospective. Contributors can use `check` before a manual archive.
- A structural check can verify required fields and file paths. Contributors and reviewers still need to verify the claims.
- An external OpenSpec Store may have different access controls from the project repository. The first release supports a local `openspec/` directory.
