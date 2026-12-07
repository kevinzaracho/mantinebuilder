# UX audit (v4.3, observed in the browser on 2026-10-28)

Findings from using the app as a guest (local projects) at 1440×900. Feed for the UX phase.

## Bugs

1. **Canvas never loads (infinite spinner)** on a page: handshake race between
   `IframeCanvas` (parent sends `CANVAS_INIT` on iframe load) and `CanvasRenderer` (registers its
   message listener in a React effect, which can run after `load`). Fix: the iframe announces
   `CANVAS_HELLO` once its listener is registered and the parent replies with `CANVAS_INIT`
   (idempotent, also on iframe reloads/HMR); add a timeout + retry + error state.
2. No error boundary: any render error blanks the whole app (seen with
   `crypto.randomUUID is not a function` over plain HTTP on a non-localhost host).
3. Sign-in / sign-up links point to production (`https://auth.example.com`) in development.
4. Start page header reads "inicio de No iniciaste sesión" (string concatenation of a label
   with the user name placeholder).
5. Relative dates are not localized ("Actualizado Just now" in Spanish UI).

## Information architecture

6. Start page center column is a big component gallery ("Componentes de ejemplo") — the home
   screen should be about the user's work: recent projects (with thumbnails), invitations,
   templates, "create with AI".
7. A new project starts empty (no theme, no page). It should start with a default theme and a
   first page (or a template picker), and open it.
8. Creating a page doesn't open it; you have to find "Abrir".
9. The same "your data is only local" warning appears three times (sidebar card, banner, create
   dialog). One calm, dismissible notice is enough.
10. Footer toolbar shows unlabeled numbers ("736", "7453.7", "2X") — meaningless to users; label
    them (canvas width, zoom) or move them into the canvas toolbar.
11. Empty page has no empty state: should offer "Describe your page (AI)", templates, and "Add
    component".

## Visual consistency

12. Primary buttons are orange in some dialogs (create project) and blue in others (create
    page). Pick one brand primary and apply it everywhere in the app chrome (the user's theme
    only applies to the canvas/preview).
13. Example content includes crude jokes/profanity (the "Don Julio" typography sample). Replace
    with neutral, professional sample copy (bilingual).

## Accessibility

14. Most icon buttons have no accessible name (the accessibility tree lists dozens of
    `button` with no label: sidebar "+" buttons, header buttons, theme/color toggles…).
15. Some clickable items are `div`s (e.g. "Crear Proyecto" exposed as `generic`), not buttons —
    not reachable/operable by keyboard as buttons.
16. Check focus visibility, dialog titles/descriptions, landmark regions (nav/main/aside), and
    color contrast of dimmed text on dark backgrounds.
