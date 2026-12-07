import { createApp } from "./app";
import type { Env } from "./env";
import { runScheduledCleanup } from "./scheduled";

export { ProjectRoom } from "./realtime/project-room";

const app = createApp();

export default {
  fetch: app.fetch,
  scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): void {
    ctx.waitUntil(runScheduledCleanup(env));
  },
} satisfies {
  fetch: typeof app.fetch;
  scheduled: (c: ScheduledController, e: Env, x: ExecutionContext) => void;
};
