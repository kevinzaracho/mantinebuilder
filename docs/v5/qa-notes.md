# Browser QA notes (lead, after phase 2 merges)

Verified working in the browser (local Worker + Vite dev, https *.mantinebuilder.test):
- Sign-up with the client-side KDF (strength meter "Fuerte"), code from the dev outbox,
  confirmation, redirect into the app signed in.
- Cloud project creation; Share button + members section; Share dialog (invite chips, role,
  people with access, copy link).
- New page dialog with templates (cloud projects) opens the editor with the layers tree.
- Export dialog (`Mod+E`): real TSX with grouped imports and the dependency list.
- AI tab: Claude panel with usage counter (0/60), composer and suggestion chips.

Problems found (to fix in U2 / U6 unless noted):
1. Canvas stays on the spinner for a page with content (iframe handshake) — realtime client
   workstream is fixing it; verify after merge.
2. Share dialog does not close with `Escape` (focus starts on the close button) — check
   `closeOnEscape`/focus trap.
3. Export dialog is taller than the viewport at 900 px: the install command at the bottom is cut;
   an empty band sits above the file name. Use a full-height modal with internal scroll and put
   copy/download actions in a sticky header.
4. Layers tree is cramped: left panel ~350 px with deep nesting; indentation eats the label.
   Use smaller indent (12 px), truncate labels with tooltips, and allow resizing the panel.
5. AI composer hint says "Ctrl or ⌘ + Enter": show the platform's modifier only.
6. Auth app background gallery still shows the crude "Don Julio" sample (U4 replaces examples).
7. Footer toolbar numbers ("736", "900", "2X") still unlabeled (U1/U2).

After the realtime merge (fixed by the lead in `ac238d0`):
- Rooms never connected from browsers: the CORS middleware rewrote the room's 101 response
  ("invalid HTTP header parsed" in workerd) and the dev allowlist had wrong ports and no `http://`
  origins (the Vite ws proxy forwards `http://`). Fixed; regression test added.
- Verified in two tabs: "Live" chip, canvas renders, remote selection outline + name tag, layer
  dot, header avatar, and a title edited in one tab appears instantly in the other.
New issues for U2/U6:
8. Status chip text "Offline — changes will sync" is long and crowds the header title; use a
   compact dot + short label, details in a tooltip.
9. When the room is offline the page shows as empty with the AI empty-state overlay; it should
   show the REST-loaded content read-only (or editable with the REST fallback) and a banner.
- AI end to end in the browser (after fixing the relative SDK base URL in `features/ai/ai-config.ts`):
  "add a coffee-subscription FAQ before the footer" → Claude inserted a Spanish FAQ section with
  4 relevant questions right before the footer, 6 proxy requests, one undoable step.
10. AI thinking summary can mention "the system instructs me to respond in English" when the UI
    language is English and the user writes in Spanish: the prompt should say "answer in the
    user's language; the UI language is only a default". (AI owner / U6.)

After U1 (start page, palette):
- New start page renders well (prompt box, chips, project cards, templates row); Mod+K palette
  opens, filters with highlight.
11. Project cards show the raw i18n key `thumbnail.empty` (missing translation) for projects
    without a home page; also fall back to the most recently updated page for cloud projects
    created before v5 (they have no `homePageId`).

After U4 (theme editor; lead re-applied realtime room loading + CollabHeader into U4's new
workspace structure during the merge):
- Theme created from the Catppuccin preset, editor opens with Preview/Palette/Presets/Changes,
  side-by-side light/dark, section nav with search, neutral sample copy. Live chip shows.
12. Applying a project theme also recolors the app chrome (buttons, sidebar) — the chrome should
    keep the Mantine Builder chrome theme; only canvas/previews use the user's theme
    (`applyThemeToEditor` default / provider logic).
13. "Theme created" success modal is an extra step; open the editor directly with a toast.
14. Header crowding: "Mantine Builder / Cafe Aroma" truncates to "Over… / Caf…" next to Live chip,
    avatars and Share (U2 compact header).
15. Project page says "This project has no home page yet" while a "Home" page exists (pre-v5
    project without `homePageId`): offer "Set as home page" for existing pages in the empty state.

After U3 and U5:
- Insert panel → Sections tab renders the library with search and category chips.
- New landing (es) renders well: rioplatense copy, editor mock, pricing, FAQ.

After U2 (lead integrated U2's layout with U3's panels: Layers/Insert tabs now mount U3's tree
and insert panel via `PageEditorSidebar only="layers" | "insert"`; palette "Ask AI" uses
`openAiPanel()`; `AiAsideTabs` removed in favor of U2's Design/AI/Code tabs):
- Editor renders with top bar (breadcrumb, saved state, Live, Share, preview, export, AI),
  left Layers/Pages/Insert, canvas at 49 % on a dotted stage with "Desktop · 1440", right
  Design/AI/Code. Selecting shows outline, floating toolbar, breadcrumb, inspector sections.
16. A single click on text selects the outer Container (Figma-like); make sure double-click drills
    down and that the layers tree highlights the same node; document it in the shortcuts sheet.
