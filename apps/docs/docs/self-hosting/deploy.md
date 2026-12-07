---
sidebar_position: 2
sidebar_label: "Deploy"
---

# Deploy your own copy

These steps deploy the API and the frontends to your Cloudflare account. Replace the example domains, such as `api.example.com`, with your own.

Run every command from the root of the repository, after `pnpm install`.

## 1. Log in to Cloudflare

```sh
pnpm exec wrangler login
```

You can also set the `CLOUDFLARE_API_TOKEN` environment variable with an API token that can manage Workers, D1 and R2.

## 2. Create the database and the file bucket

```sh
pnpm exec wrangler d1 create mantinebuilder-api
pnpm exec wrangler r2 bucket create mantinebuilder-files
```

Copy the `database_id` that `d1 create` prints.

## 3. Fill in the production configuration

Open `apps/server/wrangler.jsonc`. Work in the `env.production` block:

- Set `d1_databases[0].database_id` to the database ID from step 2.
- Replace every value that starts with `REPLACE_WITH_` in `env.production.vars`. The variables are listed in the [configuration reference](/self-hosting/configuration).
- Check the rate-limit `namespace_id` values. They must be unique in your account. If another Worker already uses one, change it.

The deploy step refuses to run while a `REPLACE_WITH_` value is left.

## 4. Set the secrets

Secrets never go into `wrangler.jsonc` or any other file in the repository. Set each one with Wrangler:

```sh
openssl rand -base64 32    # a value for PASSWORD_PEPPER
pnpm --filter @mantinebuilder/server exec wrangler secret put PASSWORD_PEPPER --env production
pnpm --filter @mantinebuilder/server exec wrangler secret put MAILGUN_API_KEY --env production
pnpm --filter @mantinebuilder/server exec wrangler secret put ANTHROPIC_API_KEY --env production
```

Check the names without showing the values:

```sh
pnpm --filter @mantinebuilder/server exec wrangler secret list --env production
```

Store `PASSWORD_PEPPER` in a password manager before you deploy. Every stored password hash depends on it. Changing it makes every existing password invalid.

## 5. Apply the database migrations

```sh
pnpm --filter @mantinebuilder/server db:migrate:remote
```

## 6. Deploy the API

```sh
pnpm --filter @mantinebuilder/server run deploy
```

The deploy script first checks the configuration. It stops when a placeholder is left or when one of the three required secrets is missing. Then it runs `wrangler deploy --env production`.

Attach the API to its domain under **Workers & Pages**, then **mantinebuilder-api**, then **Settings**, then **Domains & Routes**. You can also add a `routes` entry to `wrangler.jsonc`.

Check the API:

```sh
curl https://api.example.com/api/health
```

The response is `{"status":"ok"}`.

## 7. Deploy the frontends

The frontends call the API directly in production, so each one needs the API origin at build time. Set these variables when you build:

| Variable | Example | Purpose |
|----------|---------|---------|
| `VITE_API_URL` | `https://api.example.com` | The API the frontends call. |
| `VITE_APP_URL` | `https://app.example.com` | The client app, for links between apps. |
| `VITE_AUTH_URL` | `https://auth.example.com` | The auth app. |
| `VITE_LANDING_URL` | `https://example.com` | The landing page. |
| `VITE_PREVIEW_URL` | `https://preview.example.com` | The preview app. |
| `DOCS_APP_URL`, `DOCS_LANDING_URL` | `https://app.example.com`, `https://example.com` | Links in the docs site. Read at build time. |

For example, to deploy the client app:

```sh
VITE_API_URL=https://api.example.com VITE_APP_URL=https://app.example.com \
VITE_AUTH_URL=https://auth.example.com VITE_PREVIEW_URL=https://preview.example.com \
pnpm --filter @mantinebuilder/client build
pnpm --filter @mantinebuilder/client run deploy
```

Build and deploy each frontend the same way, with its own `deploy` script. Give each one a custom domain that matches its origin in `CORS_ALLOWED_ORIGINS`. Each frontend's `wrangler.jsonc` serves the output folder of its build, such as `dist/` or `build/`.

## 8. Check the result

1. Open the app domain and create an account with a test address.
2. Check that the verification email arrives. Wrangler logs and the Mailgun dashboard help if it does not.
3. Create a project and a page, and save them.

For ongoing checks, use the Worker logs:

```sh
pnpm exec wrangler tail mantinebuilder-api --env production
```
