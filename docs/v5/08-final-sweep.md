# Phase 4 · Final sweep

Read `docs/v5/README.md`, `docs/v5/07-ux.md` (principles), `docs/v5/qa-notes.md` and
`docs/v5/followups.md`. Everything from phases 1–3 is merged. Two workstreams run in parallel.

## F1 · Accessibility, i18n and polish (client, auth, admin, landing, preview)

Owns all frontend code **except** `apps/client/src/features/ai/**` and the canvas live-preview
work of F2.

1. **QA items** (`docs/v5/qa-notes.md`): 2 (Share dialog Escape), 11 (`thumbnail.empty` key +
   fallback to latest page), 12 (app chrome must keep the Mantine Builder chrome theme; only canvas and
   previews use the user's theme), 13 (open the theme editor directly after creating a theme, toast
   instead of the success modal), 15 (empty project state offers "Set as home page" for existing
   pages), plus 3/4/7/8/9/14 if U2 left any of them open (check first).
2. **Agent-reported gaps:** theme editor menu (save/rename/delete/set-active) gated by role for
   viewers; `ConfigurationModal` shortcut list must come from the shortcuts registry (no
   unimplemented shortcuts listed); legacy `SidebarTop` account button labelled; `Mod+K` must not
   hijack Monaco's chords while Monaco has focus; landing copy: live co-editing now exists —
   update the claims (both languages) and the FAQ.
3. **Accessibility:** add `axe-core` (or `vitest-axe`) checks to component tests for the start
   page, page editor shell, theme editor, share dialog, export dialog, AI panel shell, auth
   sign-in/sign-up, admin dashboard and landing; fix every violation. Every icon-only button has an
   accessible name (sweep with a test that renders the main screens and asserts no unnamed
   buttons). Landmarks, focus visibility, dialog titles, `prefers-reduced-motion`.
4. **i18n completeness:** a test that every namespace has identical key sets in `en` and `es` for
   every app; translate missing keys (rioplatense "vos"); translate the page builder prop labels
   and descriptions (`mantine-props.ts`) through an `es` label map keyed by component + prop, used
   by the inspector; localized dates everywhere (no `Just now` in Spanish).
5. **Spanish review:** read every `es` JSON and fix tone/typos to natural rioplatense.

## F2 · AI and server finishing (AI UI, packages/ai, server)

Owns `apps/client/src/features/ai/**`, `packages/ai/**`, `apps/server/**`, the canvas bridge
additions needed for the ghost preview (additive), `README.md`, `ARCHITECTURE.md`,
`PRODUCT.md`, version bumps.

1. **Live ghost preview** while Claude streams `insert_nodes`/`replace_node` input:
   `parsePartialNodes` on each input delta, render the partial nodes on the canvas in a
   translucent "ghost" state at the insertion point (through a new canvas-bridge message, not the
   store, so nothing syncs until the tool input is final), then commit the real ops. Respect
   reduced motion.
2. **Presence:** while a run is active, set presence `activity: "generating"`; peers see a
   "✨ + Claude" badge on that user's avatar and a subtle "Claude is editing…" tag near their
   cursor/selection.
3. **Quota UX:** on `AI_QUOTA_EXCEEDED` open the plan limit dialog (`openPlanLimitDialog` from
   `features/plans`); show remaining requests in the composer; disable send at 0.
4. **Prompt fixes:** answer in the user's language (the UI language is only a default) — the
   thinking summary must never talk about "the system instructs me"; composer hint shows only the
   platform's modifier (⌘ on macOS, Ctrl elsewhere).
5. **Server gaps:** enforce `collaboratorsPerProject` on invitations (`PLAN_LIMIT_COLLABORATORS`,
   403 with details, tests); editors may create/edit themes and set the current theme through REST
   (owner-only today in `routes/projects/themes.ts`), owners delete (tests); make the project-limit
   check race-safe enough (conditional insert or a post-insert recount with rollback).
6. **Docs + version:** rewrite the root `README.md` for v5 (what it is, features, stack, local
   dev in 5 commands, Cloudflare deploy pointer), update `ARCHITECTURE.md` and `PRODUCT.md`, bump
   every package version to `5.0.0`.

## Verification (both)

`pnpm exec vp check` → 0 errors repo-wide; `pnpm exec vp test run` → all green (report counts);
builds of client, auth, admin, landing, preview, docs OK; server `wrangler deploy --dry-run` OK.
Do not use the in-app browser pane.
