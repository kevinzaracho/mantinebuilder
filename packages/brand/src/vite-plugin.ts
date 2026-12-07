// Vite types are not imported here (the plugin is consumed by several Vite versions), so the
// plugin return value and the dev-server middleware parameters are typed `any` on purpose.

export interface BrandPluginOptions {
  /**
   * Default color for the static favicon.svg served/emitted by the plugin.
   * Default: "#228be6" (Mantine blue)
   */
  color?: string;
}

/**
 * Inline SVG generator — avoids cross-file imports that break
 * when Vite's config loader externalises workspace packages.
 */
function buildSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M19.875 6.27a2.225 2.225 0 0 1 1.125 1.948v7.284c0 .809 -.443 1.555 -1.158 1.948l-6.75 4.27a2.269 2.269 0 0 1 -2.184 0l-6.75 -4.27a2.225 2.225 0 0 1 -1.158 -1.948v-7.285c0 -.809 .443 -1.554 1.158 -1.947l6.75 -3.98a2.33 2.33 0 0 1 2.25 0l6.75 3.98h-.033"/><path d="M12 8a2 2 0 0 1 2 2v4a2 2 0 1 1 -4 0v-4a2 2 0 0 1 2 -2"/></svg>`;
}

/**
 * Vite plugin that serves and emits `favicon.svg` automatically.
 * This removes the need for `public/favicon.svg` in each app.
 *
 * - In dev: serves `/favicon.svg` via middleware
 * - In build: emits `favicon.svg` into the output directory
 *
 * Return type is `any` to avoid duplicate-type conflicts when the
 * consumer's `vite` installation resolves to a different pnpm store
 * path than this package's copy.
 */
export function viteBrandPlugin(options?: BrandPluginOptions): any {
  const color = options?.color ?? "#228be6";
  const svg = buildSvg(color);

  return {
    name: "mantinebuilder-brand",

    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        if (req.url === "/favicon.svg") {
          res.setHeader("Content-Type", "image/svg+xml");
          res.setHeader("Cache-Control", "no-cache");
          res.end(svg);
          return;
        }
        next();
      });
    },

    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "favicon.svg",
        source: svg,
      });
    },
  };
}
