# Contributing to Mantine Builder

Thank you for your interest in contributing to Mantine Builder! This document provides guidelines and workflows for contributing to the project.

## Table of Contents

- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Development Workflow](#development-workflow)
- [Code Style](#code-style)
- [Testing](#testing)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)

---

## Development Setup

### Prerequisites

- **Node.js**: v24.x or higher
- **pnpm**: 12.x (pinned by `packageManager`; Corepack or the pnpm binary is fetched automatically)
- **Docker** (optional): For local database and MinIO

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/mantinebuilder.git
cd mantinebuilder

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env

# Generate Prisma client
pnpm exec vp run --filter @mantinebuilder/server generate

# Start development servers
pnpm run dev
```

### Environment Configuration

See [docs/environment.md](docs/environment.md) for detailed environment variable documentation.

---

## Project Structure

This is a **Vite+ monorepo** (pnpm 12 workspaces, tasks run through `vp`) with the following packages:

```
mantinebuilder/
├── apps/
│   ├── admin/           # Admin frontend
│   ├── auth/            # Standalone auth UI
│   ├── client/          # React + Vite frontend
│   ├── docs/            # Docusaurus documentation site
│   ├── landing/         # Marketing landing page
│   ├── preview/         # Embeddable theme preview
│   └── server/          # Node.js HTTP/HTTPS API server
├── packages/
│   ├── brand/           # Brand assets and logos
│   ├── examples/        # Example themes and pages
│   ├── fonts/           # Font loading utilities
│   ├── renderer/        # Page node renderer
│   ├── shared/          # Shared types, schemas, and utilities
│   └── templates/       # Project/page templates
├── docs/                # Project documentation
└── scripts/             # Build and utility scripts
```

### Key Technologies

| Layer | Stack |
|-------|-------|
| Frontend | React 19.3, Vite 8 (through Vite+), Mantine 9.7, TanStack Query 5, Zustand |
| Backend | Node.js 24, Prisma 7, MinIO |
| Build | Vite+ (`vp`), pnpm 12, TypeScript 7 |
| Testing | Vitest 5 (through Vite+), Testing Library |

---

## Development Workflow

### Running the Development Server

```bash
# Run every app's dev script in parallel
pnpm run dev

# Run only the client
pnpm run dev:client

# Run only the server
pnpm run dev:server
```

### Building

```bash
# Build all packages
pnpm run build

# Build only the client
pnpm run build:client
```

### Linting

```bash
# Run Oxlint + Oxfmt + TypeScript 7 (vp check)
pnpm run check

# Apply auto-fixes and formatting (vp check --fix)
pnpm run fix
```

Lint and format currently skip `apps/server` and `packages/codegen`. The pre-commit hook, set up by `pnpm install`, runs `vp staged`, which applies `vp check --fix` to staged files. Opt out with `VP_GIT_HOOKS=0`, or manage the hook with `pnpm exec vp hooks enable|disable|status`.

---

## Code Style

### TypeScript Guidelines

1. **Strict Mode**: All code must pass TypeScript strict mode checks
2. **Explicit Types**: Prefer explicit return types for public functions
3. **Avoid `any`**: Use `unknown` or proper generics. Document unavoidable `any` usage with JSDoc explaining why

```typescript
// ✅ Good
function processData(data: unknown): ProcessedResult {
  // ...
}

// ❌ Avoid
function processData(data: any): any {
  // ...
}
```

### JSDoc Documentation

Document all public exports with JSDoc:

```typescript
/**
 * Creates a new page node with default properties
 * @param type - The component type (e.g., 'Button', 'Text')
 * @param props - Initial component props
 * @returns A new PageNode with a unique ID
 * @example
 * ```ts
 * const node = createNode('Button', { children: 'Click me' });
 * ```
 */
export function createNode(type: string, props: Record<string, unknown>): PageNode {
  // ...
}
```

### React Guidelines

1. **Functional Components**: Use function declarations with explicit return types
2. **Hooks**: Custom hooks should start with `use` and return typed values
3. **State Management**: Use Zustand for global state, React Query for server state

```typescript
// ✅ Good - Function declaration with explicit return
export function MyComponent({ title }: MyComponentProps): React.ReactElement {
  return <div>{title}</div>;
}

// ✅ Also acceptable - Arrow function for simple components
export const MyComponent = ({ title }: MyComponentProps) => (
  <div>{title}</div>
);
```

### Import Organization

Organize imports in the following order:

1. React and framework imports
2. Third-party libraries
3. Internal packages (`@mantinebuilder/shared`)
4. Relative imports (features, components)
5. Type-only imports (using `import type`)

```typescript
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@mantine/core';

import { UserRole } from '@mantinebuilder/shared';

import { usePageEditor } from '@/features/pages';
import { PageNode } from './types';

import type { PageEditorState } from './pageEditorStore';
```

---

## Testing

### Running Tests

```bash
# Run every package's tests
pnpm run test

# Client watch mode
pnpm exec vp run --filter @mantinebuilder/client test:watch

# Client coverage report
pnpm exec vp run --filter @mantinebuilder/client test:coverage
```

### Writing Tests

Use Vitest with Testing Library:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MyComponent } from './MyComponent';

describe('MyComponent', () => {
  it('renders correctly', () => {
    render(<MyComponent title="Hello" />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('handles user interaction', async () => {
    const user = userEvent.setup();
    render(<MyComponent title="Hello" />);
    
    await user.click(screen.getByRole('button'));
    
    expect(screen.getByText('Clicked')).toBeInTheDocument();
  });
});
```

### Test File Location

- Place test files next to the code they test
- Use `.test.ts` or `.test.tsx` extension

```
features/
  pages/
    store/
      pageEditorStore.ts
      pageEditorStore.test.ts    ← Test file
```

---

## Commit Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org/):

### Format

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

| Type | Description |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation changes |
| `style` | Code style changes (formatting, etc.) |
| `refactor` | Code refactoring |
| `test` | Adding or updating tests |
| `chore` | Build, CI, or tooling changes |

### Examples

```bash
feat(editor): add node duplication feature
fix(auth): handle expired session gracefully
docs: update contribution guidelines
refactor(pages): extract node utilities to separate module
test(store): add pageEditorStore unit tests
```

---

## Pull Request Process

### Before Submitting

1. **Ensure tests pass**: `pnpm run test`
2. **Ensure checks pass**: `pnpm run check`
3. **Ensure build succeeds**: `pnpm run build`
4. **Update documentation** if needed

### PR Checklist

- [ ] Code follows the project's style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex logic
- [ ] Tests added for new functionality
- [ ] Documentation updated if needed
- [ ] No console.log or debugging code left
- [ ] Commit messages follow conventions

### Review Process

1. Submit PR with a clear description of changes
2. Wait for automated checks to pass
3. Address reviewer feedback
4. Once approved, the PR will be merged

---

## Questions?

If you have questions about contributing, please:

1. Check the [documentation](docs/)
2. Search existing issues
3. Open a new issue with your question

Thank you for contributing! 🎉
