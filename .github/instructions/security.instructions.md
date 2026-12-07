---
description: 'Security rules for handling credentials and secrets.'
applyTo: '**'
---

# Security Instructions for AI Assistants

## Credentials Handling Policy

### ✅ ALLOWED
- User can share any credentials, passwords, API keys, tokens, secrets in the chat
- These are for context and configuration purposes only
- Chat is ephemeral and private

### ❌ NEVER DO
- **Never write credentials in files that will be committed to git**
- This includes:
  - Source code files
  - Documentation files
  - Configuration files (unless in `.gitignore`)
  - README, CONTRIBUTING, or any markdown files
  - Any file that is tracked by git

### ✅ SAFE LOCATIONS (only if in .gitignore)
- `.env`
- `.env.local`
- `.env.development`
- `.env.production`
- Any other file explicitly listed in `.gitignore`

### When Writing Documentation
- Use placeholder values like:
  - `your-api-key`
  - `your-password`
  - `postgres://user:password@host:5432/dbname`
  - `your-secret-key`
  - `smtp-password-here`

### Remember
> The chat is ephemeral and private. Git history is forever and potentially public.
