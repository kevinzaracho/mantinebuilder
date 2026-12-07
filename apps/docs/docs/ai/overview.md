---
sidebar_position: 1
sidebar_label: "Claude in the editor"
---

# Claude in the editor

Claude is the AI model in Mantine Builder. Claude works inside the editor. It changes the page or the theme through the same operations you use, so its changes can be undone and saved like your own.

## Who can use it

- You need an account, and the project must be in the cloud. Local projects, including guest projects, cannot use AI. Upload the project first.
- You need edit access: you must be the owner or an editor of the project. Viewers cannot use AI.

## Where to find it

- **Page editor, AI tab.** Open it from the right panel, from the sparkle button, or with Ctrl+K (⌘K on macOS).
- **Page editor, canvas.** Right-click an element and select **Ask AI to change this**.
- **Empty page.** A prompt box sits over the empty canvas.
- **Theme editor.** Select **Generate with AI**.
- **Start page.** Select **Create with AI** to create a project.

## What Claude can do

- **Build a page** from a description. For example, a landing page for a coffee subscription. Claude adds the components and sets their props.
- **Change a page.** When you select a component, the message applies to that component. Otherwise it applies to the whole page. The panel tells you which one applies. Claude can change props, add, move, replace and remove components, and change the page background.
- **Recreate a screenshot.** Attach an image of a UI and ask Claude to build it with Mantine. You can attach up to 5 images per message, in PNG, JPEG, WebP or GIF. Large images are resized to a longest edge of 1568 px.
- **Create a theme** from a description, a brand color, a logo or a screenshot. Claude proposes a full theme. Compare it with the current theme using **Before** and **After**, then select **Apply theme**.
- **Create a project.** One prompt on the start page creates a project, a theme and a page named **Home**. See [Create your first project](/getting-started/first-project).

Send a message with Ctrl+Enter (⌘+Enter on macOS). The **Ideas** chips offer example requests.

## Steps and undo

The AI panel lists each change as a step, for example "Added 3 elements" or "Updated 2 properties".

- **One run is one undo step.** Press Ctrl+Z (⌘Z) once to undo everything the run changed.
- **Undo this step** in the panel reverts the latest run. It works only while the page has not changed since that run.
- **Stop** ends a run. The changes made so far stay on the page.

AI changes are not saved automatically. Save them with Ctrl+S (⌘S on macOS), the same as your own changes.

## Limits

Each account has a daily limit of AI requests. The AI panel shows how many you have used today. See [AI requests, limits and errors](/ai/limits-and-errors) and [Plans and limits](/plans/limits).
