# Mantine Builder · Overview

Mantine Builder es un monorepo orientado a la construcción de experiencias UI avanzadas sobre Mantine 9. El repositorio concentra frontends, APIs y utilitarios compartidos para facilitar el trabajo en equipo, los despliegues y la gobernanza de dependencias.

## Capas del monorepo

| Carpeta | Descripción | Stack principal |
| --- | --- | --- |
| `apps/client` | Aplicación React + Vite que provee el editor de proyectos y el panel de administración. | React 19.3, Vite 8 (Vite+), Mantine 9.7, React Query 5, Monaco Editor, Three.js |
| `apps/server` | Backend HTTP stateless que expone rutas REST/JSON y utilitarios de autenticación. | Node 24, TSX runtime, Prisma 5/7 (adapter-pg), Zod |
| `packages/shared` | Tipos, esquemas Zod, utilidades y constantes compartidas entre client y server. | TypeScript, Zod |

## Dependencias y servicios externos

- **Base de datos**: PostgreSQL accesible vía `DATABASE_URL`. Soporta SSL y certificados autofirmados (configurables con `DATABASE_SSL` y `DATABASE_ALLOW_SELF_SIGNED_CERT`).
- **Almacenamiento de archivos**: MinIO/S3-compatible, inicializado automáticamente (requiere `MINIO_*`).
- **Entrega de correo**: SMTP configurable mediante `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`.
- **Infra básica**: Vite+ (`vp`) para orquestar scripts, pnpm 12 workspaces, TypeScript 7 centralizado.

## Flujo de trabajo

1. Los paquetes compartidos exportan esquemas y helpers versionados que el client y el server consumen mediante el alias `@shared/*`.
2. La app cliente se sirve con Vite (modo dev en `app.mantinebuilder.test:5200` o el host definido por `VITE_DEV_HOST`) y Cloudflare Workers la publica como static assets desde `dist/` (`pnpm --filter @mantinebuilder/client run deploy`).
3. El server corre como proceso Node/TSX (su despliegue está en curso; ver `docs/deployment.md`), inicializando Prisma y MinIO antes de levantar el router basado en archivos (`apps/server/server/router.ts`).
4. Vite+ (`vp run`) respeta la topología de dependencias: `pnpm run build` ejecuta `vp run -r build`, `pnpm run dev` corre los dev servers en paralelo y `pnpm run check` aplica Oxlint + Oxfmt + TypeScript 7 (`vp check`).

## Documentos relacionados

- `docs/development.md`: guía de entorno local, scripts y troubleshooting.
- `docs/environment.md`: referencia completa de variables de entorno por workspace.
- `docs/deployment.md`: pasos detallados para deployments con Coolify manejado desde la UI.
