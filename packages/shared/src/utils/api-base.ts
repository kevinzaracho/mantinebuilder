/**
 * Base URL for every API request made by a frontend.
 *
 * `viteApiUrl` is `import.meta.env.VITE_API_URL`. In development it is empty, so requests stay
 * same-origin under `/api` and the Vite dev server proxies them to the local Worker. In production
 * it is the Worker origin, for example `https://api.example.com`, and requests go to
 * `https://api.example.com/api/...`. An unset value behaves like an empty one.
 */
export function apiBaseUrl(viteApiUrl: string | undefined): string {
  const origin = (viteApiUrl ?? "").trim().replace(/\/+$/, "");
  return `${origin}/api`;
}
