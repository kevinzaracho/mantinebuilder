# Preview Feature Documentation

## Overview

The Preview feature allows users to share page snapshots with anyone, even without authentication. It consists of:

1. **Preview API** - Backend endpoints for creating, viewing, and managing previews
2. **Preview App** - Standalone app at `preview.example.com` for viewing shared previews
3. **Editor Integration** - Affix button and sidebar panel in the page editor

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              Client (Editor)                              │
│  ┌─────────────────────┐     ┌─────────────────────┐                     │
│  │ EditorPreviewAffix  │     │    PreviewPanel     │                     │
│  │ - Preview Inline    │     │ - List previews     │                     │
│  │ - Open in New Tab   │     │ - Create new        │                     │
│  │ - Copy Share Link   │     │ - Delete existing   │                     │
│  └──────────┬──────────┘     └──────────┬──────────┘                     │
│             │                           │                                 │
│             └───────────┬───────────────┘                                 │
│                         ▼                                                 │
│                  ┌──────────────┐                                         │
│                  │ Preview API  │                                         │
│                  │ Hooks        │                                         │
│                  └──────┬───────┘                                         │
└─────────────────────────┼───────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              Server (API)                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐ │
│  │                        /api/preview/*                                │ │
│  │  POST /create    - Create preview from pageId or nodesJson          │ │
│  │  GET  /get/:id   - Get preview (public, increments viewCount)       │ │
│  │  GET  /list      - List by pageId or mine=true                      │ │
│  │  DELETE /delete  - Delete preview (creator only)                    │ │
│  │  PATCH /update   - Update expiresAt/isPublic (creator only)         │ │
│  └─────────────────────────────────────────────────────────────────────┘ │
│                                    │                                      │
│                                    ▼                                      │
│                            ┌──────────────┐                               │
│                            │   Prisma DB  │                               │
│                            │ PagePreview  │                               │
│                            └──────────────┘                               │
└─────────────────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          Preview App (Standalone)                         │
│  ┌─────────────────────────────────────────────────────────────────────┐ │
│  │  preview.example.com/:id                                           │ │
│  │  - Fetches preview from API (public, no auth required)              │ │
│  │  - Applies theme if present                                         │ │
│  │  - Renders page using @renderer                                     │ │
│  └─────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

## Database Schema

```prisma
model PagePreview {
  id              String    @id @default(cuid())
  nodesJson       Json      // Page structure snapshot
  settings        Json?     // Canvas settings (background, etc.)
  themeJson       Json?     // Theme snapshot for styling
  pageName        String?   // Name of the page at creation time
  sourcePage      Page?     @relation(fields: [sourcePageId], references: [id], onDelete: SetNull)
  sourcePageId    String?
  sourceProject   Project?  @relation(fields: [sourceProjectId], references: [id], onDelete: SetNull)
  sourceProjectId String?
  createdBy       User      @relation(fields: [createdById], references: [id], onDelete: Cascade)
  createdById     String
  createdAt       DateTime  @default(now())
  expiresAt       DateTime? // Optional expiration
  isPublic        Boolean   @default(true)
  viewCount       Int       @default(0)
}
```

## API Endpoints

### POST `/api/preview/create`

Create a new preview. Supports two modes:

**From existing page (requires auth):**
```json
{
  "pageId": "clxyz..."
}
```

**From nodes JSON (requires auth):**
```json
{
  "nodesJson": {...},
  "settings": { "canvas": {...} },
  "themeJson": {...},
  "pageName": "My Page",
  "sourcePageId": "clxyz...",
  "sourceProjectId": "clabc..."
}
```

### GET `/api/preview/get/:id`

Get preview by ID. **Public endpoint** - no authentication required.

Returns 404 if expired or not found. Increments `viewCount` on each request.

### GET `/api/preview/list`

List previews. Requires authentication.

Query params:
- `pageId` - Filter by source page
- `mine=true` - Get all previews created by current user

### DELETE `/api/preview/delete/:id`

Delete a preview. Only the creator can delete.

### PATCH `/api/preview/update/:id`

Update preview settings. Only the creator can update.

```json
{
  "expiresAt": "2025-12-31T23:59:59Z",
  "isPublic": false
}
```

## Environment Variables

### Client App
```env
VITE_API_URL=https://api.example.com
VITE_PREVIEW_URL=https://preview.example.com
```

### Preview App
```env
VITE_API_URL=https://api.example.com
```

## Deployment

### Docker

Build the preview app:
```bash
docker build -t mantinebuilder-preview -f apps/preview/Dockerfile .
```

Run locally:
```bash
docker run -p 5300:80 mantinebuilder-preview
```

### Coolify Configuration

| Setting | Value |
|---------|-------|
| Build Pack | Dockerfile |
| Dockerfile Location | `apps/preview/Dockerfile` |
| Docker Build Context | `.` (repository root) |
| Port | 80 |
| Domain | `preview.example.com` |

### Environment Variables (Coolify)

Add to Build Args or Runtime Env:
```
VITE_API_URL=https://api.example.com
```

## Usage

### Editor - Preview Button (Affix)

The floating eye button in the bottom-right corner offers:

1. **Preview Inline** - View the page in fullscreen preview mode (hides sidebar/inspector)
2. **Open in New Tab** - Creates a preview and opens it in the preview app
3. **Preview Current Changes** - Creates preview with unsaved changes (shown when dirty)
4. **Copy Share Link** - Creates preview and copies URL to clipboard

### Editor - Sidebar Panel

Collapsible "Previews" section in the sidebar shows:

- List of existing previews for the current page
- Create new preview button
- For each preview:
  - Name and creation date
  - View count
  - Badges (expired, private)
  - Actions: Open, Copy Link, Delete

## Security

- Preview creation requires authentication
- Viewing previews is public (by design)
- Only creators can delete or update their previews
- Expired previews return 404
- Private previews can only be viewed by creator (TODO: implement)

## Troubleshooting

### Preview not loading

1. Check if preview exists in database
2. Check if preview has expired (`expiresAt` < now)
3. Verify `VITE_API_URL` is correct in preview app

### Fonts not loading in preview

The preview app uses the `@renderer` package which injects fonts dynamically.
Ensure the font API is accessible from the preview domain.

### CORS issues

Ensure the server allows requests from `preview.example.com`:
```typescript
cors({
  origin: [
    'https://app.example.com',
    'https://preview.example.com'
  ]
})
```
