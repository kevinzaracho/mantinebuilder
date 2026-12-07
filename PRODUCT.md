# Mantine Builder · Product

## What is Mantine Builder?

Mantine Builder is a **visual builder for [Mantine](https://mantine.dev) themes and pages**, made for teams.
Designers and developers shape a design system token by token and compose pages on a live canvas,
together, in the browser. Claude can draft a theme or a page from a sentence or a screenshot, and
the result is an ordinary part of the project: live for everyone, undoable, and exportable as
Mantine code.

## Core product goals

1. **Theme editor.** A complete visual control for every Mantine theme token (colors, typography,
   spacing, radius, shadows, breakpoints, focus and motion), with a light and dark preview across
   the Mantine components, and a history to go back to earlier states.
2. **Page builder.** Compose pages on a canvas that renders real Mantine components. Layers,
   insert panel, inspector, inline text editing, keyboard shortcuts and a command palette, so that
   the common work does not need the mouse.
3. **Collaboration.** Projects are shared by email invitation, with viewer, editor and owner roles.
   People see each other's presence, cursor and selection, can follow someone, and see the changes
   as they happen. Shared work does not wait for a save.
4. **Claude as a collaborator.** Claude builds and edits pages and themes through the same
   operations a person uses: it previews what it is writing on the canvas, its changes are one
   undo step, and collaborators see when Claude is editing for someone.
5. **Export.** Pages become clean React and Mantine TSX, themes become `createTheme(...)`, and a
   project can leave Mantine Builder as a runnable Vite app.
6. **Accounts.** Sign-up with email confirmation, password recovery, a magic sign-in link, and
   multi-device sessions.

## Target users

- **Frontend developers** who build with Mantine and want to define and iterate on a theme faster.
- **Designers who work in code**, who would rather use a visual tool than edit a theme object by hand.
- **Small product teams** that need one shared source of truth for their tokens and page layouts.

## Plans

Mantine Builder has a free plan and a Pro plan. Free covers a small team: three owned projects, three
collaborators per project and 60 Claude requests a day. Pro lifts the project limit, allows 25
collaborators per project and 1 000 Claude requests a day. The limits are shown where they apply,
and a limit is explained with the way out (the Pro waitlist) rather than a silent failure.

## Non-goals

- Mantine Builder is **not** a generic website builder. It is about the Mantine component set.
- It does **not** replace Figma or other design tools. It bridges design tokens and production code.
- It does **not** let Claude act on its own. Claude works in the editor, where the person can see,
  stop and undo what it does.

## Key metrics

- Time from an empty project to a production-ready Mantine theme (target: under 10 minutes).
- Share of Mantine's `MantineThemeOverride` that the theme editor exposes (target: all of it).
- Editing sessions with two or more people that finish without a conflict.
- Claude runs that finish with the change the person asked for, without a second request.

## Current state (v5.0.0)

- Theme editor with every Mantine section, live preview, history and theme generation with Claude.
- Page builder on an isolated canvas: layers, insert panel, inspector, zoom and pan, device widths,
  undo and redo, a command palette and one shortcut sheet.
- Realtime projects: live edits and presence per project, invitations by email, roles, follow mode.
- Claude in the editor: prompts and screenshots, streaming ghost preview, one undo step per run,
  the `+ Claude` presence badge, a daily quota per plan, and replies in the user's language.
- Projects can be exported as TSX, `createTheme(...)` and a runnable Vite app.
- English and Spanish interface.
- Runs on Cloudflare: Workers, D1, R2 and Durable Objects.

Known gaps are listed in `docs/v5/followups.md` and `docs/v5/qa-notes.md`.
