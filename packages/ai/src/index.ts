/**
 * @mantinebuilder/ai: the AI core. Pure TypeScript (no React, no DOM beyond fetch and crypto), so the
 * browser agent and the tests use the same code. The page and theme edits are plain
 * `@mantinebuilder/collab` ops; the client applies them through its editor stores.
 */

export {
  buildCatalog,
  rankNames,
  type Catalog,
  type CatalogNumberOption,
  type CatalogOption,
  type CatalogPropDefinition,
  type CatalogSource,
  type ComponentDocs,
  type ComponentPropDocs,
} from "./catalog";
export {
  compileNodes,
  compileProps,
  NodeSpecSchema,
  type CompileResult,
  type NodeSpec,
} from "./nodes";
export { buildSystemPrompt, type AgentLocale, type SystemPromptOptions } from "./prompt";
export { generateColorScale, isHexColor } from "./color";
export {
  buildPlanPrompt,
  fallbackPagePlan,
  MAX_PLANNED_PAGES,
  PLAN_PAGES_TOOL,
  parsePagePlan,
  type PagePlanResult,
  type PlannedPage,
} from "./plan";
export {
  parsePartialInsert,
  parsePartialNodes,
  parsePartialReplace,
  type PartialInsert,
  type PartialReplace,
} from "./partial-json";
export {
  TOOL_DEFINITIONS,
  toolsForMode,
  findToolDefinition,
  type AgentMode,
  type JsonSchema,
  type ToolDefinition,
  type ToolScope,
} from "./tools/schemas";
export { runTool, type ToolEnvironment, type ToolOutcome, type ToolState } from "./tools/execute";
export { createToolRunner, type ToolRunEnvironment, type ToolRunResult } from "./tools/runner";
export {
  runAgent,
  type AgentEffort,
  type AgentError,
  type AgentErrorCode,
  type AgentEvent,
  type RunAgentOptions,
  type RunAgentResult,
  type ToolCall,
} from "./run-agent";
