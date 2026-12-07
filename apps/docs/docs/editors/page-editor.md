---
sidebar_position: 1
sidebar_label: "Page editor"
---

# Page editor

The page editor builds one page. You add Mantine components, arrange them, and edit their props.

## Layout

- **Left panel.** The header shows the page name, the project name, the page menu, the **Share** button and the **Preview** button. Below the header is the component tree. The **Add Component** button sits at the bottom. The footer has the outline toggle, the viewport menu and the color scheme switch.
- **Canvas.** The page, rendered in its own frame, in the center.
- **Right panel.** Two tabs. **Inspector** shows the props of the selected component and the canvas settings. **AI** opens the conversation with Claude. The sparkle button next to the tabs opens the AI tab.

## Select components

- A plain click on the canvas selects one level at a time. The first click selects the top-level component under the pointer. Each further click on the same spot moves one level down.
- Ctrl+click (⌘+click on macOS) selects the exact element under the pointer.
- Click an empty area of the canvas to clear the selection.
- In the component tree, select an item to select that component.

## Edit props

The inspector has a switch between two views:

- **Designer** shows visual controls for each prop.
- **Developer** shows the props as key and value fields.

The inspector groups the props in sections:

- **Component**: the props of the selected component.
- **Responsive**: the props that take a value per breakpoint.
- **Style Props**: layout, spacing, color and typography props. Use the search box to find a prop.
- **Styles API**: the classes and CSS variables of the component.
- **Canvas**: the page background color.

## Work with the component tree

Each item in the tree has a menu with these actions: duplicate, hide or show, move up, move down, move to the start or end, rename, and delete. Containers also have an **Add child** button. Drag an item to move it.

Delete or Backspace removes the selected component together with its children. The keyboard shortcut does not ask for confirmation. Use Ctrl+Z (⌘Z on macOS) to undo the removal. The **Delete** item in the tree menu asks first.

## Add components

- **Add Component** at the bottom of the left panel adds a component at the end of the page.
- **Add child** on a container adds a component inside it.

The catalog is searchable. Each component comes with default props.

## Viewport

The viewport menu in the left panel footer switches the canvas width between **Desktop** (full width), **Tablet** (768 px) and **Mobile** (375 px).

## Save, undo and history

- Press Ctrl+S (⌘S on macOS), or select **Save changes** in the page menu. Changes are not saved automatically.
- Press Ctrl+Z (⌘Z) to undo and Ctrl+Shift+Z (⌘⇧Z) to redo. These undo your recent changes in the editor. A Claude run is one undo step. See [Claude in the editor](/ai/overview).
- The page menu opens the **History** of saved versions. Select **Restore this version** to return to an older version. Your current changes are saved to history first.

## Preview

- **Preview Inline** shows the page full screen, without the editor panels. Select the close button at the top to return.
- The **Preview** button also lists the shareable previews of this page. See [Share links and previews](/collaboration/share-links).

## Claude

Right-click an element on the canvas and select **Ask AI to change this**. The element becomes the selection for the AI tab. You can also press Ctrl+K (⌘K on macOS) to open the AI tab. See [Claude in the editor](/ai/overview).

## Shortcuts

See [Keyboard shortcuts](/editors/keyboard-shortcuts).
