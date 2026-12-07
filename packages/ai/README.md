# @mantinebuilder/ai

The AI core of Mantine Builder: Claude builds and edits pages and themes through the same operations a
person uses. This package is pure TypeScript (no React, no DOM beyond `fetch`), so the browser agent
and the tests run the same code. The editor UI lives in `apps/client/src/features/ai/**`; the Claude
proxy lives in `apps/server/src/routes/ai/**`.

## Model and defaults

- **Model:** `claude-opus-5-5`. The proxy forces it: the request's `model` field is ignored, and the
  Worker's `AI_MODEL` var (default `claude-opus-5-5`) decides. Change the model there, not here.
- **Thinking:** adaptive, with the summary streamed to the UI (`display: "summarized"`).
- **Effort:** `medium` by default. The client asks for `high` when building a page or theme from
  scratch. Allowed values: `low`, `medium`, `high`, `xhigh`, `max`.
- **Output cap:** 32 000 tokens per turn (the proxy clamps anything larger).
- **Turn cap:** 25 model turns per run.
- **Refusal fallback:** the proxy always sends `fallbacks: "default"` with beta
  `server-side-fallback-2026-07-01`, so a refusal is retried on the API's default fallback model.

## Architecture

```
browser: runAgent() loop                       Worker: POST /api/ai/v1/messages
  @anthropic-ai/sdk, baseURL = <api>/api/ai     auth, editor role on the project,
  credentials: "include"                        burst limit, daily quota, request policy
  streams text, thinking, tool input   ───►     forces model, clamps max_tokens,
  runs tools locally on the editor              passes the SSE stream through unparsed
  stores; ops go through the normal             (the API key stays in the Worker)
  edit path (sync, undo, presence)     ◄───     Anthropic Messages API
```

- The browser owns the loop: `runAgent` streams one turn, runs the requested tools in order, sends
  every `tool_result` back in one user message, and stops on `end_turn`, a refusal, `max_tokens`
  with a cut-off tool input, `pause_turn` (continued), or the turn cap.
- Each run is one undo step and its changes are ordinary collab ops, so collaborators see them live.
- Failures are reported as `error` events and in the result, never thrown into the UI.

## Modules

| File | What it does |
|---|---|
| `index.ts` | The public API. Everything the client imports comes from here. |
| `catalog.ts` | `buildCatalog(source)`: the component index for the prompt, prop docs, icon and font search. |
| `prompt.ts` | `buildSystemPrompt({ catalog, mode, locale, theme? })`: the stable system prompt. |
| `tools/schemas.ts` | `TOOL_DEFINITIONS`, `toolsForMode(mode)`: JSON Schema for Claude, zod validators for us. |
| `tools/execute.ts` | `runTool(name, input, state, env)`: pure executors. Returns `{ ok, ops, result }` or an error. |
| `tools/runner.ts` | `createToolRunner(env, mode)`: mode guard, validation, applies the ops, selects nodes. |
| `nodes.ts` | `NodeSpec` (what Claude writes for a node) and `compileNodes`, which turns it into node ops. |
| `run-agent.ts` | `runAgent(options)`: the streaming loop, retries for unparseable tool JSON, caching. |
| `partial-json.ts` | `parsePartialNodes(json)`: the nodes complete so far in a streaming tool input (live preview). |
| `color.ts` | `generateColorScale(baseColor)`: a deterministic 10-shade scale (base at shade 6). |
| `plan.ts` | `PLAN_PAGES_TOOL`, `buildPlanPrompt`, `parsePagePlan`: the one-run plan of a new project's pages (home first, at most three). |

## Tools

| Tool | Scope | What it does |
|---|---|---|
| `get_page` | page | Compact outline of the page (or one subtree): ids, types, key props, text, children. |
| `insert_nodes` | page | Inserts nodes into a container. `parentId` is an id or `null` for the page root. Eager input streaming. |
| `update_node` | page | Sets or unsets props, or replaces the text of one node. |
| `remove_nodes` | page | Removes nodes and everything inside them. |
| `move_node` | page | Moves a node to a new parent and index. `parentId` may be `null`. |
| `replace_node` | page | Replaces one node and its subtree with a new node (new ids). Eager input streaming. |
| `set_page_settings` | page | Sets or resets the page background color. |
| `select_nodes` | page | Selects and scrolls to nodes in the editor. UI only, changes nothing. |
| `get_component_docs` | page | Props, allowed values, defaults and slot props for named component types. |
| `search_icons` | page | Fuzzy search over Tabler icon names. |
| `get_theme` | theme (also read in page runs) | The project's Mantine theme JSON. |
| `update_theme` | theme | Sets or unsets theme paths. Arrays are replaced whole. Eager input streaming. |
| `generate_color_scale` | theme | Creates a 10-shade scale at `colors.<name>`. |
| `list_fonts` | theme | Finds font families the app can load. |

A **page** run gets the page tools plus `get_theme` (read-only). A **theme** run gets the theme
tools only. `createToolRunner` refuses a tool outside its mode with an error the model can read.

Every input is validated with zod before anything runs. The model's JSON Schema and the validator
are kept in step by hand: a `parentId` the model writes as `""`, `"root"` or `"null"` is read as the
page root, and unknown component types, icons and invalid props are reported back, never applied.
Eager input streaming means the API does not validate tool input, so the validator is the check.

## Executors and collab ops

Executors are pure functions of the current `PageDoc` / `ThemeDoc` and the validated input. They
return `{ ok: true, ops, result }`, where `ops` are `@mantinebuilder/collab` operations and `result` is
the short JSON that goes back to Claude (with the new ids). `createToolRunner` applies the ops
through the editor's normal edit path, so realtime sync, undo and presence work without special
cases. `getState()` is read fresh for every call, so a later tool in the same turn sees the earlier
edits.

## Catalog input

The prompt and the prop docs come from the page builder's own definitions. The client passes a
`CatalogSource` to `buildCatalog`:

- `components`: component type to its prop definitions (the `componentPropsMap` in
  `apps/client/src/features/pages/mantine-props.ts`).
- `defaultProps(type)`: defaults for a new node of a type.
- `categories`: category name to component types, for the index in the prompt.
- `icons`: Tabler icon names (`IconStar`, ...). Without them, `search_icons` returns nothing.
- `fonts`: font families the app can load (`@mantinebuilder/fonts`). Without them, `list_fonts` returns
  nothing.

The catalog is built once per editor session, so the same bytes go to the model every turn.

## Prompt caching

The request is built so most of each turn is read from the cache:

1. **System breakpoint.** `cache_control: { type: "ephemeral" }` on the system prompt caches the
   tools and the system prompt together (tools render first). Both are byte-stable across turns:
   the tool list is static, the system prompt depends only on the catalog, mode, locale and theme
   summary.
2. **History breakpoint, moved each turn.** `withHistoryBreakpoint` puts `cache_control` on the last
   cacheable block of the last message. Turn N reads everything before it from the cache and writes
   only what turn N added (the assistant output and the tool results). Earlier messages carry no
   marker, and every string message is sent as a one-block text array on every turn, so each
   message keeps the same bytes as the conversation grows.

The caller's history is never changed: markers only land on the copy sent for that turn. The
transcript returned from `runAgent` has no markers. The proxy counts the markers and refuses a
request with more than four, which is the API limit. Thinking blocks never carry a marker.

To check that caching works, read `usage.cache_read_input_tokens` on turns after the first: it
should cover the whole earlier conversation, and `input_tokens` should be only the new tail. The
`usage` event carries these numbers to the UI.

## Quotas and limits

- **Daily quota** per user, counted per UTC day in `AiUsage`: `AI_DAILY_REQUESTS_FREE` (default
  60) and `AI_DAILY_REQUESTS_PRO` (default 1 000). Over quota: 429 `AI_QUOTA_EXCEEDED` with
  `resetAt`. `GET /api/ai/usage` returns `{ used, limit, resetAt, plan, model }`.
- **Burst limit** per user: the `AI_RATE_LIMITER` binding (30 requests per 60 seconds). Over it: 429
  `AI_RATE_LIMITED`.
- **Request policy:** only the allowlisted fields pass (`messages`, `system`, `tools` with custom
  tools only, `tool_choice` `auto`/`none`, `thinking` adaptive, `output_config.effort`,
  `cache_control`, `metadata`); `max_tokens` is clamped to 32 000; `stream` must be `true`; the body
  is at most 8 MB; images only as base64 `image/png|jpeg|webp|gif`; at most four cache breakpoints.
- **Errors** the client shows: `AI_NOT_CONFIGURED` (503), `AI_PROJECT_REQUIRED` (400),
  `AI_QUOTA_EXCEEDED` (429), `AI_RATE_LIMITED` (429), `AI_REQUEST_REJECTED` (400), `AI_UNAVAILABLE`
  (503), `AI_CANCELLED` (499).

## Tests

```sh
pnpm --filter @mantinebuilder/ai exec vp test run      # unit tests (no network)
pnpm --filter @mantinebuilder/ai exec tsc --noEmit     # types
```

The run-agent tests use a scripted fake of the SDK stream. The tool tests call the executors
directly. The prompt snapshot guards the stable bytes that caching depends on.

## Live smoke tests (real API, costs money)

Both are opt-in and skipped unless `AI_LIVE_TEST=1`. They read `ANTHROPIC_API_KEY` from the
environment or from `apps/server/.dev.vars`, and never print it.

```sh
# Through the Worker proxy: one tiny request, checks the proxy end to end.
AI_LIVE_TEST=1 pnpm --filter @mantinebuilder/server exec vp test run test/ai-live.test.ts

# Direct to the API through runAgent: a short three-turn tool run at low effort. Prints the
# usage of each turn and checks that the history breakpoint reads the cache on turns 2 and 3.
AI_LIVE_TEST=1 pnpm --filter @mantinebuilder/ai exec vp test run src/run-agent.live.test.ts
```

Each run costs a few cents at most. Run them when you change the request shape, the caching, or the
proxy policy; do not run them in CI.
