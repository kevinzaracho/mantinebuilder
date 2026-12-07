---
description: 'Guidelines for working with the React frontend client app.'
applyTo: 'apps/client/**'
---

# Mantine Builder Client Guidelines

## Stack

- **Framework**: React 19.3 + Vite 8 through Vite+ (`@vitejs/plugin-react`).
- **UI**: Mantine 9.7 — use Mantine components and hooks over custom solutions.
- **State**: Zustand for editor/local state, TanStack Query 5 for server state. Never mix patterns.
- **Routing**: React Router 8 with lazy-loaded routes.
- **Forms**: `@mantine/form` with Zod schema validation.

## Feature Structure

Each feature lives in `src/features/<name>/` and is self-contained:

```
features/editor/
├── components/     # React components
├── hooks/          # Custom hooks
├── store/          # Zustand stores
├── types/          # Feature-specific types
└── index.ts        # Public API
```

## Component Rules

- PascalCase filenames, one component per file.
- Use function declarations: `export function MyComponent() {}`.
- Props interface named `<Component>Props`.
- Prefer Mantine components (`Stack`, `Group`, `Text`, `Button`) over raw HTML.
- Use `@mantine/hooks` for common UI patterns (debounce, clipboard, media queries).

## State Management Rules

- **Zustand** for: editor state, UI state, local form state, canvas selection.
- **TanStack Query** for: any data from the API. Use `useQuery` for reads, `useMutation` for writes.
- Never call `fetch()` directly — always go through TanStack Query.
- Optimistic mutations: update query cache optimistically, roll back on error (see `docs/optimistic-mutations.md`).

## Import Order

1. React / React DOM
2. Third-party (`@mantine`, `@tanstack`, etc.)
3. Shared package (`@shared/*`)
4. Relative imports (`./`, `../`, `@/`)
5. `import type` statements last
