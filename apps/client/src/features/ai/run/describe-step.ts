/**
 * Turns a tool call that changed the document into a short, readable step ("Added heading
 * "Fresh coffee, every morning""). Read-only tools return null: they are not steps.
 */

export interface StepText {
  /** i18n key in the `ai` namespace. */
  key: string;
  values: Record<string, string | number>;
}

/** Tools that change the page or theme. Anything else is read-only. */
const MUTATING_TOOLS = new Set([
  "insert_nodes",
  "update_node",
  "remove_nodes",
  "move_node",
  "replace_node",
  "set_page_settings",
  "update_theme",
  "generate_color_scale",
]);

export function isMutatingTool(name: string): boolean {
  return MUTATING_TOOLS.has(name);
}

const TEXT_TYPES = new Set(["Title", "Text", "Button", "Badge", "Anchor"]);

/** "Title "Fresh coffee"" or just "Stack" for a node without a text. */
function describeNode(spec: unknown): string {
  if (typeof spec !== "object" || spec === null) return "element";
  const record = spec as { type?: unknown; props?: unknown };
  const type = typeof record.type === "string" ? record.type : "element";
  const props = typeof record.props === "object" && record.props !== null ? record.props : {};
  const text = (props as { children?: unknown }).children;
  if (TEXT_TYPES.has(type) && typeof text === "string" && text.trim().length > 0) {
    const short = text.trim().length > 40 ? `${text.trim().slice(0, 39)}…` : text.trim();
    return `${type} "${short}"`;
  }
  return type;
}

export function describeToolStep(name: string, input: unknown): StepText | null {
  const record =
    typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  switch (name) {
    case "insert_nodes": {
      const nodes = Array.isArray(record["nodes"]) ? record["nodes"] : [];
      const first = describeNode(nodes[0]);
      if (nodes.length <= 1) return { key: "step.insert", values: { what: first } };
      return { key: "step.insertMany", values: { count: nodes.length, what: first } };
    }
    case "replace_node":
      return { key: "step.replace", values: { what: describeNode(record["node"]) } };
    case "update_node": {
      const props =
        typeof record["props"] === "object" && record["props"] !== null
          ? Object.keys(record["props"])
          : [];
      const unset = Array.isArray(record["unsetProps"]) ? record["unsetProps"].length : 0;
      const text = record["text"] !== undefined ? 1 : 0;
      return { key: "step.update", values: { count: props.length + unset + text } };
    }
    case "remove_nodes": {
      const ids = Array.isArray(record["nodeIds"]) ? record["nodeIds"].length : 0;
      return { key: "step.remove", values: { count: ids } };
    }
    case "move_node":
      return { key: "step.move", values: {} };
    case "set_page_settings":
      return { key: "step.pageBackground", values: {} };
    case "update_theme": {
      const set = Array.isArray(record["set"]) ? record["set"].length : 0;
      const unset = Array.isArray(record["unset"]) ? record["unset"].length : 0;
      return { key: "step.theme", values: { count: set + unset } };
    }
    case "generate_color_scale":
      const name = typeof record["name"] === "string" ? record["name"] : "";
      return { key: "step.palette", values: { name } };
    default:
      return null;
  }
}
