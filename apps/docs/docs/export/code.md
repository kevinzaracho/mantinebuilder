---
sidebar_position: 1
sidebar_label: "Export code"
---

# Export code

Mantine Builder turns a page, a theme or a whole project into React and Mantine code. The output uses Mantine 9.

## Open the export dialog

- In the page editor or the theme editor, press Ctrl+E (⌘E on macOS), or open the menu and select **Export code**.
- In the project menu, select **Export code**.

The dialog has three tabs: **Page**, **Theme** and **Project**. The project is covered in [Export a project](/export/project).

## Page

- Choose **TSX** or **JSX** in the language switch. Mantine Builder remembers the choice for the theme tab too.
- The code is one React component, exported as a function named after the page. It uses Mantine components with the props from the page.
- A page with no components exports a component that renders nothing.
- The **Dependencies** list shows the packages the code needs, with the exact versions. Copy the `pnpm add` command and run it in your app.
- Select **Copy** to copy the code, or **Download** to save it as a file.

## Theme

The theme tab exports the theme as `theme`, created with `createTheme(...)`. Pass it to `MantineProvider` in your app:

```tsx
<MantineProvider theme={theme}>
  {/* your app */}
</MantineProvider>
```

The theme tab uses the same language choice as the page tab.

## Use the code

1. Install the dependencies listed in the dialog.
2. Put the page file in your project, and import the component where you need it.
3. Wrap your app in `MantineProvider` with the exported theme.
