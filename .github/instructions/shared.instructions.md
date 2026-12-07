---
description: 'Guidelines for working with shared Zod schemas, types, and utilities.'
applyTo: 'packages/shared/**'
---

# Mantine Builder Shared Package Guidelines

## Purpose

`packages/shared` is the single source of truth for types, validation schemas, constants, and utility functions shared between client and server.

## Structure

```
packages/shared/src/
├── schemas/     # Zod validation schemas (request/response shapes)
├── types/       # TypeScript type definitions
├── constants/   # Shared constants
├── hooks/       # Shared React hooks (client-safe only)
├── utils/       # Pure utility functions
├── components/  # Shared React components (if any)
├── roles.ts     # Role-based permission system
└── index.ts     # Barrel exports
```

## Rules

- Every Zod schema must have a corresponding inferred TypeScript type: `type Foo = z.infer<typeof FooSchema>`.
- When modifying a schema, search for all consumers in both `apps/client` and `apps/server` and update them.
- No side effects — all exports must be pure functions, types, or constants.
- No Node.js-specific APIs — this package must work in both browser and server environments.
- Export everything through the barrel `index.ts` file.
- Imported as `@shared/*` via the workspace alias.
