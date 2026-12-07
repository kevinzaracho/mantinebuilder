/**
 * Exact npm versions written into generated code (package.json, import dependencies).
 * Checked with `npm view <pkg> version` on the day the package was last updated.
 */
export const GENERATED_VERSIONS = {
  "@mantine/core": "9.7.4",
  "@mantine/hooks": "9.7.4",
  "@tabler/icons-react": "3.50.0",
  "@types/react": "19.3.0",
  "@types/react-dom": "19.3.0",
  "@vitejs/plugin-react": "6.1.2",
  postcss: "8.5.32",
  "postcss-preset-mantine": "1.18.0",
  "postcss-simple-vars": "7.0.1",
  react: "19.3.1",
  "react-dom": "19.3.1",
  typescript: "7.0.2",
  vite: "8.3.5",
} as const;

export type GeneratedPackageName = keyof typeof GENERATED_VERSIONS;

export function versionOf(name: GeneratedPackageName): string {
  return GENERATED_VERSIONS[name];
}
