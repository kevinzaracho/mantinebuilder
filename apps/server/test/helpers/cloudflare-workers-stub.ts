/**
 * Node stand-in for the `cloudflare:workers` module. Unit tests import src/index.ts, which
 * exports the Durable Object class, and that module only exists inside workerd. vite.config.ts
 * aliases the import to this file for the Node test runs. The realtime integration tests run the
 * real Worker in workerd and never load this stub.
 */
export abstract class DurableObject<Env = unknown> {
  protected ctx: unknown;
  protected env: Env;

  constructor(ctx: unknown, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }
}
