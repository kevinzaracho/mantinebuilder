---
description: Scaffold a new API route following server conventions.
---

Create a new API route in `apps/server/api/` following Mantine Builder conventions:
- File-based routing (file path = URL path)
- Zod validation for request body using schemas from `@shared`
- Auth middleware for protected routes
- Standardized JSON responses via `lib/response.ts`
- Proper error handling with HTTP status codes
- Add the corresponding Zod schema to `packages/shared` if it doesn't exist

Route path and behavior will be specified in the prompt.
