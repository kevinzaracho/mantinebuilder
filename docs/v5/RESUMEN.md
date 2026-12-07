# Mantine Builder v5 — resumen de la noche (29/10/2026)

Todo está en la rama **`v5-overhaul`** (local, sin push). `main` quedó intacta.

## Qué hay

- **Toolchain:** Vite+ 1.4 (`vp`: dev, build, test con Vitest 5, Oxlint y Oxfmt), sin ESLint,
  Prettier ni Turbo. TypeScript 7, pnpm 12, React 19.3, React Router 8, Mantine 9.7. Todo en 5.0.0.
- **Backend en Cloudflare:** Worker con Hono, D1 (SQLite) con Drizzle, R2 para avatares,
  Durable Objects para tiempo real. Login con clave derivada en el navegador (entra en los 10 ms
  de CPU del plan gratis). Postgres, Redis, MinIO y Docker, afuera.
- **Proyectos compartidos:** invitaciones por mail, roles dueño/editor/lector, transferencia de
  dueño, página de invitación, avatares de miembros.
- **Tiempo real tipo Figma:** sala por proyecto, edición en vivo, avatares, cursores y
  selecciones de los demás, modo seguir, chip "En vivo", deshacer que solo deshace lo tuyo.
- **IA (Claude Opus 5.5):** panel en el editor, armar páginas desde texto o captura, editar lo
  seleccionado, temas desde descripción, color o logo, "crear proyecto con IA" (tema + hasta 3
  páginas), vista previa en vivo mientras escribe, "+ Claude" en el avatar, cuota diaria por plan.
  La clave nunca llega al navegador (proxy en el Worker con caché entre turnos).
- **Exportar código:** página a TSX/JSX, tema a `createTheme`, proyecto Vite completo en zip o
  StackBlitz.
- **UX nueva:** inicio con "¿Qué querés construir?", tarjetas con miniatura en vivo, paleta `⌘K`,
  atajos con `?`; editor con capas/páginas/insertar, lienzo con zoom y paneo, marcos de
  dispositivo, barra flotante, copiar/pegar nodos, edición de texto en el lienzo; inspector con
  búsqueda, "solo modificados", reset y breakpoints; biblioteca de 20 secciones; editor de temas
  con vista previa clara/oscura, paleta con chequeo WCAG, presets, cambios e import/export.
- **Planes:** gratis (3 proyectos, 3 colaboradores, 60 pedidos de IA por día) y lista de espera Pro;
  diálogo de mejora al llegar al límite; panel de uso de IA en admin.
- **Landing nueva** (inglés y castellano) y **docs** al día, incluido cómo publicarlo gratis en
  Cloudflare (`docs/deployment.md`).

## Verificado

- `pnpm exec vp check`: 0 errores (73 avisos).
- `pnpm exec vp test run`: 2161 tests pasan (3 omitidos: pruebas reales contra Claude, opcionales).
- Builds de client, auth, admin, landing, preview y docs: OK. `wrangler deploy --dry-run`: OK
  (405 KB gzip).
- En el navegador: registro e inicio de sesión, proyecto en la nube, Compartir, exportar,
  edición en vivo entre dos pestañas, la IA agregando una sección de preguntas frecuentes y un
  banner, inicio nuevo con miniaturas, editor nuevo, editor de temas, landing.

## Cómo levantarlo

```bash
pnpm install
pnpm --filter @mantinebuilder/server dev
pnpm --filter @mantinebuilder/auth dev
pnpm --filter @mantinebuilder/client dev
```

Abrí `https://app.mantinebuilder.test:5200`. Hace falta un `.env` en la raíz (copiá las líneas `VITE_`
de `.env.example`) y `apps/server/.dev.vars` (ya está creado en esta máquina; tiene la clave de
Anthropic y una cuenta de prueba comentada al final). Los certificados locales se generan con
`mkcert` (ver `docs/development.md`).

## Para decidir vos

1. Se borró el modo "Diseñador/Desarrollador" del inspector viejo (no permitía reset por prop
   ni breakpoints). Si lo querés de vuelta, está en el historial.
2. Modelo de IA: `claude-opus-5-5` por defecto (variable `AI_MODEL`). Con `claude-haiku-5-5` sale
   unas 40 veces más barato; podría usarse para el plan gratis.
3. Límites del plan gratis (3 / 3 / 60): son variables en `apps/server/wrangler.jsonc`.
4. El hook de pre-commit viejo (que subía la versión en cada commit) se reemplazó por el de Vite+
   (`vp check --fix` sobre lo que commiteás).

## Pendiente (detalle en `docs/v5/followups.md` y `docs/v5/qa-notes.md`)

- Producción: crear la D1 y el bucket R2, cargar secretos, poner dominios reales en
  `wrangler.jsonc` (hay valores `REPLACE_WITH_`), ids de rate limit únicos.
- Unos 50 botones de controles del inspector/tema sin nombre accesible (escaneo estático).
- Admin solo en inglés. Multi-selección en capas. Soltar desde "Insertar" directo al lienzo.
- Cambios pendientes sin conexión viven en memoria (se pierden si cerrás la pestaña offline).
- El bundle del Worker incluye el SDK entero de Anthropic (405 KB gzip, bien debajo del límite).

## Gasto de IA

Aproximadamente US$ 7 de la clave en total (pruebas de los subagentes y mías). La clave apareció
en una captura del chat: conviene revocarla cuando termines de probar (vence el 4/11 igual).
