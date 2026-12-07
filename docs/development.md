# Guía de desarrollo local

## Prerrequisitos

- Node.js **24.11+** y pnpm **12** (fijado por `packageManager`).
- [mkcert](https://github.com/FiloSottile/mkcert) para HTTPS local (las cookies de sesión son
  `Secure` y se comparten entre `*.mantinebuilder.test`).
- Estas líneas en `/etc/hosts`:

  ```
  127.0.0.1 app.mantinebuilder.test auth.mantinebuilder.test admin.mantinebuilder.test landing.mantinebuilder.test preview.mantinebuilder.test docs.mantinebuilder.test
  ```

No hace falta Postgres, Redis, MinIO ni Docker: el Worker corre local con `wrangler dev`
(D1, R2 y Durable Objects simulados en `apps/server/.wrangler/`).

## Configuración inicial

1. Dependencias: `pnpm install` (también activa el hook de pre-commit de Vite+).
2. Certificados (una vez):

   ```bash
   mkdir -p apps/client/certs && cd apps/client/certs && mkcert -cert-file _wildcard.mantinebuilder.test.pem -key-file _wildcard.mantinebuilder.test-key.pem "*.mantinebuilder.test" mantinebuilder.test localhost 127.0.0.1
   ```

   Las demás apps los toman por symlink.
3. Frontends: copiá las líneas `VITE_` de `.env.example` a un `.env` en la raíz. En desarrollo
   `VITE_API_URL` queda vacío: cada app llama a `/api` en su propio origen y Vite lo reenvía al
   Worker (`http://127.0.0.1:8787`, incluido WebSocket).
4. Worker: copiá `apps/server/.dev.vars.example` a `apps/server/.dev.vars` y completá
   `PASSWORD_PEPPER` (`openssl rand -base64 32`) y, si querés IA, `ANTHROPIC_API_KEY`. Sin
   `MAILGUN_API_KEY` los mails no salen: se guardan y se ven en
   `http://127.0.0.1:8787/api/dev/emails?to=<email>` (ahí están los códigos de registro).

## Levantar todo

```bash
pnpm --filter @mantinebuilder/server dev   # Worker en :8787 (aplica las migraciones locales)
pnpm --filter @mantinebuilder/auth dev     # https://auth.mantinebuilder.test:5500
pnpm --filter @mantinebuilder/client dev   # https://app.mantinebuilder.test:5200
```

Opcionales: `@mantinebuilder/admin` (:5600), `@mantinebuilder/landing` (:5400), `@mantinebuilder/preview` (:5300),
`@mantinebuilder/docs` (:5700). `pnpm dev` levanta todo en paralelo.

## Calidad

```bash
pnpm exec vp check        # formato (Oxfmt) + lint (Oxlint) + tipos (TypeScript 7)
pnpm exec vp check --fix  # lo mismo, arreglando lo que se pueda
pnpm exec vp test run     # todos los tests (cada paquete con su config)
pnpm build                # builds de todas las apps
```

Pruebas reales contra Claude (gastan, opcionales): `AI_LIVE_TEST=1 pnpm --filter @mantinebuilder/server
exec vp test run test/ai-live.test.ts`.

## Base de datos

- Esquema: `apps/server/src/db/schema.ts` (Drizzle). Después de cambiarlo:
  `pnpm --filter @mantinebuilder/server run db:generate` y `db:migrate:local`.
- Reiniciar la base local: borrá `apps/server/.wrangler/state`.
