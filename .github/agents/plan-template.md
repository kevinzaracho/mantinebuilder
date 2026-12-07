---
title: "[Short descriptive title of the feature]"
version: 1
date_created: YYYY-MM-DD
last_updated: YYYY-MM-DD
---

# Implementation Plan: <feature>

[Brief description of the requirements and goals of the feature]

## Architecture and Design

Describe the high-level architecture and design considerations.

- Which apps are affected? (`client`, `server`, `shared`)
- Are there database schema changes needed?
- What existing patterns should be followed?

## Tasks

Break down the implementation into smaller, manageable tasks:

- [ ] **Task 1: Schema changes** — Add/modify Zod schemas in `packages/shared/src/schemas/`
- [ ] **Task 2: Database migration** — Add Prisma migration (if needed)
- [ ] **Task 3: API routes** — Implement server endpoints in `apps/server/api/`
- [ ] **Task 4: Client hooks** — Add TanStack Query hooks for the new endpoints
- [ ] **Task 5: Components** — Build React components with Mantine
- [ ] **Task 6: Integration** — Wire everything together and verify end-to-end

## Acceptance Criteria

- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `packages/shared/src/schemas/...` | Create/Modify | New Zod schemas |
| `apps/server/api/...` | Create | New API routes |
| `apps/client/src/features/...` | Create | New components/hooks |

## Open Questions

1. [Question that needs clarification before implementation]
2. [Another uncertainty or decision point]
3. [Risk or dependency to investigate]
