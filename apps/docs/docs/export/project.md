---
sidebar_position: 2
sidebar_label: "Export a project"
---

# Export a project

The **Project** tab of the export dialog exports the whole project as a ready-to-run Vite app. The app contains the active theme and every page of the project.

## Download a zip

Select **Download .zip**. Unzip the archive, then run the app:

```bash
npm install
npm run dev
```

The scripts are:

- `npm run dev` starts the Vite development server.
- `npm run build` type-checks the project and builds it into `dist/`.
- `npm run preview` serves the built files.

## Open in StackBlitz

Select **Open in StackBlitz**. The app opens in a new tab and runs in your browser. Nothing is saved on StackBlitz.

## Files in the app

| File | Contents |
|------|----------|
| `package.json` | Scripts and pinned versions: Mantine 9.7.4, React 19.3.1, Vite 8.3.5 and TypeScript 7.0.2 |
| `index.html`, `vite.config.ts`, `tsconfig.json` | Vite and TypeScript setup |
| `src/main.tsx` | Renders the app inside `MantineProvider` with the theme |
| `src/theme.ts` | The theme, created with `createTheme(...)` |
| `src/App.tsx` | Shows the pages. With more than one page, a segmented control switches between them. |
| `src/pages/*.tsx` | One file per page |
| `README.md` | Short instructions for the app |
