---
sidebar_position: 2
sidebar_label: "Theme editor"
---

# Theme editor

The theme editor changes the Mantine theme of one theme in a project.

## Layout

- **Left panel.** The header shows the theme name, the project name, the theme menu and the **Share** button. Below it are seven collapsible sections, listed below.
- **Center.** A gallery of Mantine components. The gallery uses the theme you are editing, so each change shows at once.
- **Right panel.** A table of contents for the gallery.

## Sections

### Colors

- **White** and **Black**: the base colors.
- **Palette**: each color has 10 shades. Select a swatch to edit its shades. **Edit as JSON** opens the theme JSON instead.
- **Primary Color** and **Primary Shade**: the color and shade that Mantine uses for primary elements. You can set a different shade for light and dark mode.
- **Auto Contrast** and **Luminance Threshold**: how Mantine picks text colors on colored backgrounds.
- **Default Gradient**: the gradient used by gradient variants.

### Typography

- **Font Family** and **Monospace**: the body font and the code font. The font list is searchable and grouped by style.
- **Headings Font**: a separate font for headings. Leave it empty to use the body font.
- **Headings Weight** and **Headings Text Wrap**.
- **Heading Sizes**: font size, line height and weight for h1 to h6.

### Spacing & Sizing

- **Scale**: the base factor for spacing and sizing.
- **Spacing**, **Font Sizes** and **Line Heights**: the named scales.

### Borders & Shadows

- **Radius** and **Default Radius**.
- **Shadows**: the named shadow values.
- **Corner Shape**: the shape of rounded corners. The experimental shapes work only in recent Chromium-based browsers. The control says so.

### Breakpoints & Responsiveness

- **Breakpoints**: the widths, in em, used by responsive props.
- **Respect Reduced Motion**: turn off animations for users who ask for less motion.

### Interaction

- **Focus Ring**: show the focus ring always, never, or only for keyboard navigation.
- **Cursor Type**: the cursor on interactive elements.

### Other Settings

- **Font Smoothing**: anti-aliasing of text.

## Edit as JSON

The **Edit as JSON** link in the Colors section opens the theme as JSON. The editor checks the JSON as you type. **Save Changes** applies it.

Mantine Builder does not support these theme properties in JSON: `activeClassName`, `focusClassName`, `other` and `components`.

## Save, undo and history

- Press Ctrl+S (⌘S on macOS), or select **Save Changes** in the theme menu. Changes are not saved automatically.
- Press Ctrl+Z (⌘Z) to undo and Ctrl+Shift+Z (⌘⇧Z) to redo.
- The theme menu opens the **History** of saved versions and can restore one. Only the project owner can restore a version.

## Owner-only actions

Only the project owner can save changes to a theme, create a theme, delete a theme and restore a theme version. Editors can set the active theme. See [Roles and permissions](/collaboration/roles).

## Set the active theme

Open the theme menu and select **Set as active**. The active theme is used by the canvas, the previews and the exported code.

## Generate a theme with Claude

Select **Generate with AI** in the theme editor. Describe the look, and optionally add a brand color or up to 5 images, such as a logo. Compare the result with **Before** and **After**, then select **Apply theme**. See [Claude in the editor](/ai/overview).

## Export

Press Ctrl+E (⌘E on macOS), or open the theme menu and select **Export code**. The **Theme** tab shows the theme as `createTheme(...)`. See [Export code](/export/code).
