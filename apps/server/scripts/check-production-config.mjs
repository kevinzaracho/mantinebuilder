// Refuses to deploy the API unless production is ready:
//   1. wrangler.jsonc has no REPLACE_WITH_ placeholders left;
//   2. the production Worker has every required secret (names only, values are never read).
// Run by `pnpm --filter @mantinebuilder/server run deploy` before `wrangler deploy --env production`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Secrets the API cannot run without in production. Set with `wrangler secret put`. */
const REQUIRED_SECRETS = ["ANTHROPIC_API_KEY", "PASSWORD_PEPPER", "MAILGUN_API_KEY"];

function fail(lines) {
  for (const line of lines) console.error(line);
  process.exit(1);
}

function checkPlaceholders() {
  const placeholders = readFileSync(resolve(serverRoot, "wrangler.jsonc"), "utf8")
    .split("\n")
    .filter((line) => line.includes("REPLACE_WITH_"))
    .map((line) => line.trim());
  if (placeholders.length > 0) {
    fail([
      "wrangler.jsonc still has placeholder values. Fill them before deploying:",
      ...placeholders.map((line) => `  ${line}`),
    ]);
  }
}

/** Names of the secrets on the production Worker, from `wrangler secret list --format json`. */
function listProductionSecrets() {
  let output;
  try {
    output = execFileSync(
      "pnpm",
      ["exec", "wrangler", "secret", "list", "--env", "production", "--format", "json"],
      { cwd: serverRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
    fail([
      "Could not list the production secrets with wrangler (log in with `wrangler login` first).",
      `  ${reason}`,
    ]);
  }
  // wrangler may print a banner before the JSON array, so take the array itself.
  const start = output.indexOf("[");
  const end = output.lastIndexOf("]");
  let entries = [];
  try {
    entries = start === -1 || end < start ? [] : JSON.parse(output.slice(start, end + 1));
  } catch {
    fail(["wrangler did not return a secret list that can be read."]);
  }
  return new Set(entries.map((entry) => entry?.name).filter((name) => typeof name === "string"));
}

checkPlaceholders();

const present = listProductionSecrets();
const missing = REQUIRED_SECRETS.filter((name) => !present.has(name));
if (missing.length > 0) {
  fail([
    "The production Worker is missing required secrets. Set each one with:",
    ...missing.map(
      (name) =>
        `  pnpm --filter @mantinebuilder/server exec wrangler secret put ${name} --env production`,
    ),
  ]);
}

console.info("Production configuration is complete: no placeholders, all required secrets set.");
