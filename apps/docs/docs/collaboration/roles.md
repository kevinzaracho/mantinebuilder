---
sidebar_position: 1
sidebar_label: "Roles and permissions"
---

# Roles and permissions

Every member of a project has one role.

- **Owner.** One per project. The owner can do everything, including the actions reserved for the owner below.
- **Editor.** Edits pages and uses AI. Can invite viewers.
- **Viewer.** Can see the project, its members and its pages.

## What each role can do

| Action | Owner | Editor | Viewer |
|--------|:-----:|:------:|:------:|
| See the project, its pages and themes | Yes | Yes | Yes |
| Export code | Yes | Yes | Yes |
| Create a share preview of a page | Yes | Yes | Yes |
| Create, rename, duplicate, delete and save pages | Yes | Yes | No |
| Set the home page | Yes | Yes | No |
| Set the active theme | Yes | Yes | No |
| Save theme changes | Yes | No | No |
| Create or delete a theme, and restore a theme version | Yes | No | No |
| Use AI | Yes | Yes | No |
| Invite people | Yes, as editors or viewers | Yes, as viewers only | No |
| See pending invitations | Yes | Yes | No |
| Change a member's role, remove a member, transfer ownership | Yes | No | No |
| Rename or delete the project | Yes | No | No |
| Leave the project | No, transfer ownership first | Yes | Yes |

## Viewers

A viewer can open the page editor and the theme editor. A viewer cannot save changes, because the server refuses them. The canvas, the inspector and the theme controls do not yet turn off for viewers.

## Theme changes are owner-only

Only the owner can save changes to a theme. Editors can work on pages, but a theme change made by an editor is refused. Plan your work so the owner saves the theme.

## Ownership

Each project has exactly one owner. Ownership can move to another member. See [Invite people and manage access](/collaboration/invitations).
