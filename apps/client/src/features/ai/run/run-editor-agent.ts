/**
 * One agent run against an environment: the system prompt, the tools for the mode, the runner that
 * applies ops, and the undo group that makes the whole run one undo step. Used by the page panel,
 * the theme drawer, new-project runs and the headless end-to-end script, so they all behave alike.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { AiRunnerClient } from "../ai-sdk";
import {
  buildSystemPrompt,
  createToolRunner,
  runAgent,
  type AgentEffort,
  type AgentEvent,
  type AgentLocale,
  type AgentMode,
  type Catalog,
  type RunAgentResult,
  toolsForMode,
} from "@mantinebuilder/ai";
import type { EditorEnvironment } from "./environment";
import { describeToolStep, isMutatingTool, type StepText } from "./describe-step";

/** The proxy forces its configured model. The field is required by the SDK types, so it is sent. */
export const AI_MODEL_HINT = "claude-opus-5-5";

/**
 * One change the agent made, for the conversation panel. `undo` is the document before the step,
 * `after` is the document right after it. "Undo this step" is offered only while the document is
 * still `after`, so it never reverts edits the user made since.
 */
export interface AiStep {
  id: string;
  name: string;
  text: StepText;
  undo: unknown;
  after: unknown;
}

export interface EditorRunOptions {
  client: AiRunnerClient;
  mode: AgentMode;
  catalog: Catalog;
  env: EditorEnvironment;
  locale: AgentLocale;
  /** The conversation so far, as returned by an earlier run. Empty for a new conversation. */
  history: Anthropic.Beta.Messages.BetaMessageParam[];
  /** The new user message (text, and images when attached). */
  userMessage: Anthropic.Beta.Messages.BetaMessageParam;
  effort: AgentEffort;
  signal?: AbortSignal | undefined;
  onEvent?: ((event: AgentEvent) => void) | undefined;
  onStep?: ((step: AiStep) => void) | undefined;
}

export async function runEditorAgent(options: EditorRunOptions): Promise<RunAgentResult> {
  const { env, mode } = options;
  const runner = createToolRunner(env, mode);
  const system = buildSystemPrompt({
    catalog: options.catalog,
    mode,
    locale: options.locale,
    theme: env.getState().theme,
  });
  const group = env.openUndoGroup();
  const startSnapshot = env.snapshot();
  try {
    return await runAgent({
      client: options.client,
      model: AI_MODEL_HINT,
      system,
      tools: toolsForMode(mode),
      messages: [...options.history, options.userMessage],
      effort: options.effort,
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.onEvent ? { onEvent: options.onEvent } : {}),
      executeTool: (call) => {
        const before = env.snapshot();
        const outcome = runner(call.name, call.input);
        if (!outcome.isError && isMutatingTool(call.name) && env.changedSince(before)) {
          const text = describeToolStep(call.name, call.input);
          if (text) {
            options.onStep?.({
              id: call.id,
              name: call.name,
              text,
              undo: before,
              after: env.snapshot(),
            });
          }
        }
        return outcome;
      },
    });
  } finally {
    group.close(env.changedSince(startSnapshot));
  }
}
