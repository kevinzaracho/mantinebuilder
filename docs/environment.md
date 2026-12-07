# Variables de entorno

## Frontends (`.env` en la raíz, todas las apps de Vite lo leen)

| Variable | Para qué |
|---|---|
| `VITE_API_URL` | Origen del Worker (`https://api.tudominio.com`). Vacío en desarrollo: `/api` del mismo origen, reenviado por Vite. |
| `VITE_APP_URL`, `VITE_AUTH_URL`, `VITE_PREVIEW_URL`, `VITE_LANDING_URL`, `VITE_ADMIN_URL` | URLs públicas de cada app (links entre apps). |
| `VITE_DEV_HOST`, `VITE_DEV_PORT`, `VITE_*_DEV_HOST`, `VITE_*_DEV_PORT` | Host y puerto de cada servidor de desarrollo. |
| `VITE_DEV_HTTPS_CERT`, `VITE_DEV_HTTPS_KEY` (y `VITE_*_DEV_HTTPS_*`) | Certificados locales. |
| `VITE_API_DEV_TARGET` | A dónde reenvía `/api` el servidor de desarrollo (default `http://127.0.0.1:8787`). |

## Worker (`apps/server`)

Variables públicas en `apps/server/wrangler.jsonc` (bloque `vars`, con `env.production` para
producción); en local se pueden sobreescribir en `apps/server/.dev.vars`.

| Variable | Para qué |
|---|---|
| `ENVIRONMENT` | `development` o `production` (en producción no existe `/api/dev/emails`). |
| `CORS_ALLOWED_ORIGINS` | Orígenes permitidos, separados por comas (también se validan en el WebSocket de las salas). |
| `COOKIE_DOMAIN`, `SESSION_COOKIE_DOMAIN`, `EASY_SIGNIN_COOKIE_DOMAIN`, `COOKIE_SECURE`, `COOKIE_SAMESITE` | Cookies de sesión compartidas entre subdominios. |
| `PUBLIC_API_URL`, `APP_URL`, `AUTH_URL`, `PREVIEW_URL` | URLs usadas en mails y en las URLs de avatares. |
| `MAILGUN_DOMAIN`, `MAILGUN_FROM`, `MAILGUN_API_URL` | Envío de mails. |
| `AI_MODEL` | Modelo de Claude (default `claude-opus-5-5`). |
| `AI_DAILY_REQUESTS_FREE`, `AI_DAILY_REQUESTS_PRO` | Cuota diaria de pedidos de IA por plan. |
| `PLAN_FREE_PROJECTS`, `PLAN_FREE_COLLABORATORS`, `PLAN_PRO_PROJECTS`, `PLAN_PRO_COLLABORATORS` | Límites de los planes. |

Secretos (`wrangler secret put` en producción, `.dev.vars` en local):

| Secreto | Para qué |
|---|---|
| `PASSWORD_PEPPER` | Clave del HMAC con el que se guardan las claves derivadas. No la cambies con usuarios cargados. |
| `ANTHROPIC_API_KEY` | Clave de Claude para el proxy de IA. Sin ella, la IA responde `AI_NOT_CONFIGURED`. |
| `MAILGUN_API_KEY` | Envío real de mails. Sin ella, los mails quedan en `/api/dev/emails` (solo fuera de producción). |

Bindings (en `wrangler.jsonc`): `DB` (D1), `FILES` (R2), `ROOMS` (Durable Object `ProjectRoom`),
`RATE_LIMITER`, `RATE_LIMITER_STANDARD`, `AI_RATE_LIMITER` (rate limit). Ver
`docs/deployment.md` para crearlos en Cloudflare.
