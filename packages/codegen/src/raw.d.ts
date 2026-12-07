// Test-only: `import text from "file?raw"` returns the file contents (Vite feature).
declare module "*?raw" {
  const content: string;
  export default content;
}
