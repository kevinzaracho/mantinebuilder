import type { PageNode } from "@mantinebuilder/shared/schemas";
import { NameAllocator, isBindableIdentifier, toCamelCase, toPascalCase } from "./identifiers";
import { JsxElement, inlineElement, renderElement, type JsxAttribute, type JsxChild } from "./jsx";
import {
  DEFAULT_ICON_NAME,
  EVENT_PROPS,
  TABLER_ICON_TYPE,
  fillRequiredProps,
  isCompoundChild,
  mantineExportFor,
  requiresRefChild,
  slotPropsFor,
  validParentsFor,
} from "./mantine-meta";
import {
  PRINT_WIDTH,
  RawCode,
  isJsxAttributeName,
  isPrintable,
  jsxTextContent,
  plainJsxAttributeString,
  toLiteral,
} from "./literals";
import { normalizeNodes } from "./normalize";
import { GENERATED_VERSIONS } from "./versions";
import type { GeneratedPage, PageCodeOptions } from "./types";

type Props = Record<string, unknown>;

const MANTINE_MODULE = "@mantine/core";
const ICON_MODULE = "@tabler/icons-react";
const MODULE_VERSIONS: Readonly<Record<string, string>> = {
  [MANTINE_MODULE]: GENERATED_VERSIONS["@mantine/core"],
  [ICON_MODULE]: GENERATED_VERSIONS["@tabler/icons-react"],
};

/** Icon names the renderer can show. Existence in the Tabler catalog is not checked here. */
const ICON_NAME = /^Icon[A-Za-z0-9]+$/;

/** Node-shaped slot value (a PageNode when it also has a string `id`). */
interface SlotLike {
  type: string;
  id?: unknown;
  props?: Props;
  meta?: PageNode["meta"];
  children?: PageNode[];
}

function isSlotLike(value: unknown): value is SlotLike {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as SlotLike).type === "string"
  );
}

function isPageNodeLike(value: SlotLike): value is SlotLike & PageNode {
  return typeof value.id === "string";
}

/** Named imports collected while rendering, grouped by module. */
class ImportRegistry {
  private readonly byModule = new Map<string, Set<string>>();

  add(module: string, name: string): void {
    let names = this.byModule.get(module);
    if (names === undefined) {
      names = new Set<string>();
      this.byModule.set(module, names);
    }
    names.add(name);
  }

  modules(): string[] {
    return [...this.byModule.keys()].sort();
  }

  namesFor(module: string): string[] {
    return [...(this.byModule.get(module) ?? [])].sort();
  }

  localNames(): Set<string> {
    const all = new Set<string>();
    for (const names of this.byModule.values()) {
      for (const name of names) all.add(name);
    }
    return all;
  }
}

interface RenderContext {
  readonly includeHandlers: boolean;
  readonly resolveFontFamily: ((fontId: string) => string | undefined) | undefined;
  readonly imports: ImportRegistry;
  /** Event handler name → stub identifier, in first-use order. */
  readonly handlers: Map<string, string>;
  readonly handlerNames: NameAllocator;
}

function registerMantine(
  exportPath: readonly [root: string, member?: string],
  ctx: RenderContext,
): string {
  const [root, member] = exportPath;
  ctx.imports.add(MANTINE_MODULE, root);
  return member === undefined ? root : `${root}.${member}`;
}

function handlerIdentifier(name: string, ctx: RenderContext): string {
  const existing = ctx.handlers.get(name);
  if (existing !== undefined) return existing;
  let base = toCamelCase(name, "handler");
  if (!isBindableIdentifier(base)) base = `${base}Handler`;
  const identifier = ctx.handlerNames.allocate(base);
  ctx.handlers.set(name, identifier);
  return identifier;
}

/** Attributes sorted by name, so the same props always print the same way. */
function attributesFrom(props: Props, skip: ReadonlySet<string> = new Set()): JsxAttribute[] {
  const names = Object.keys(props)
    .filter((name) => !skip.has(name) && !name.startsWith("data-node-") && isPrintable(props[name]))
    .sort();
  const attributes: JsxAttribute[] = [];
  for (const name of names) {
    attributes.push(attributeFor(name, props[name]));
  }
  return attributes;
}

function attributeFor(name: string, value: unknown): JsxAttribute {
  if (!isJsxAttributeName(name)) {
    return { kind: "spread", value: { [name]: value } };
  }
  if (value instanceof JsxElement) return { kind: "element", name, element: value };
  if (value === true) return { kind: "flag", name };
  if (typeof value === "string") {
    const quoted = plainJsxAttributeString(value);
    if (quoted !== undefined) return { kind: "string", name, quoted };
  }
  return { kind: "literal", name, value };
}

/** Children from a `children` prop (no child nodes): text, a slot element or a literal. */
function childrenFromProp(value: unknown): JsxChild[] {
  if (value === undefined || value === null || !isPrintable(value)) return [];
  if (value instanceof JsxElement) return [value];
  if (typeof value === "string") {
    const content = jsxTextContent(value);
    return content === undefined ? [] : [content];
  }
  return [{ kind: "expression", code: toLiteral(value) }];
}

function iconElement(props: Props, ctx: RenderContext): JsxElement {
  const rawName = props.icon;
  const name = typeof rawName === "string" && ICON_NAME.test(rawName) ? rawName : DEFAULT_ICON_NAME;
  ctx.imports.add(ICON_MODULE, name);
  // Same defaults as the renderer's TablerIcon: currentColor, 1em, stroke 2.
  const { icon: _icon, children: _children, color, size, strokeWidth, ...rest } = props;
  const merged: Props = {
    ...rest,
    color: color || "currentColor",
    size: size || "1em",
    stroke: strokeWidth || 2,
  };
  return new JsxElement(name, attributesFrom(merged), []);
}

function unknownComponent(type: string, ctx: RenderContext): JsxElement {
  ctx.imports.add(MANTINE_MODULE, "Alert");
  ctx.imports.add(ICON_MODULE, "IconAlertCircle");
  // Renderer: createElement(IconAlertCircle, { size: 16 }), with no TablerIcon defaults.
  const icon = new JsxElement(
    "IconAlertCircle",
    [{ kind: "literal", name: "size", value: 16 }],
    [],
  );
  const text = jsxTextContent(`Component type "${type}" is not recognized`);
  return new JsxElement(
    registerMantine(["Alert"], ctx),
    attributesFrom({ color: "red", icon, title: "Unknown Component" }),
    text === undefined ? [] : [text],
  );
}

/** Mirrors renderer `renderSlotValue`: returns undefined where the renderer returns null. */
function renderSlotValue(value: SlotLike, ctx: RenderContext): JsxElement | undefined {
  if (isPageNodeLike(value)) {
    return renderNode(value, ctx, undefined);
  }
  if (value.type === TABLER_ICON_TYPE) {
    return iconElement(value.props ?? {}, ctx);
  }
  const exportPath = mantineExportFor(value.type);
  if (exportPath === undefined) return undefined;
  const props = value.props ?? {};
  return new JsxElement(
    registerMantine(exportPath, ctx),
    attributesFrom(props, new Set(["children"])),
    childrenFromProp(props.children),
  );
}

/** Fills required props, renders slots, resolves font ids and handler names. */
function prepareProps(type: string, raw: Props, nodeId: string, ctx: RenderContext): Props {
  const props = fillRequiredProps(type, raw, nodeId);

  for (const slot of slotPropsFor(type)) {
    const value = props[slot];
    if (isSlotLike(value)) {
      props[slot] = renderSlotValue(value, ctx);
    }
  }

  if (typeof props.ff === "string" && ctx.resolveFontFamily !== undefined) {
    const resolved = ctx.resolveFontFamily(props.ff);
    if (resolved !== undefined) props.ff = resolved;
  }

  for (const event of EVENT_PROPS) {
    const value = props[event];
    if (typeof value !== "string") continue;
    if (value === "") {
      delete props[event];
    } else {
      props[event] = ctx.includeHandlers ? new RawCode(handlerIdentifier(value, ctx)) : undefined;
    }
  }
  return props;
}

function renderChildNodes(node: PageNode, ctx: RenderContext): JsxChild[] {
  const nodes = node.children ?? [];
  if (requiresRefChild(node.type)) {
    // Ref-child components only receive their first child (renderer behavior).
    const first = renderNode(nodes[0] as PageNode, ctx, node.type);
    return first === undefined ? [] : [first];
  }
  const rendered: JsxChild[] = [];
  for (const child of nodes) {
    const element = renderNode(child, ctx, node.type);
    if (element !== undefined) rendered.push(element);
  }
  return rendered;
}

/**
 * Mirrors renderer `renderPageNode` (non-editor mode). Returns undefined where the renderer
 * renders nothing: hidden nodes, orphaned compound children, ref-child components without a child.
 */
function renderNode(
  node: PageNode,
  ctx: RenderContext,
  parentType: string | undefined,
): JsxElement | undefined {
  if (node.meta?._hidden) return undefined;

  const type = node.type;
  const isIcon = type === TABLER_ICON_TYPE;
  const exportPath = isIcon ? undefined : mantineExportFor(type);
  if (!isIcon && exportPath === undefined) {
    return unknownComponent(type, ctx);
  }

  if (isCompoundChild(type)) {
    const validParents = validParentsFor(type);
    if (parentType !== undefined && !validParents.includes(parentType)) return undefined;
    if (parentType === undefined && validParents.length > 0) return undefined;
  }

  const childNodes = node.children ?? [];
  if (requiresRefChild(type) && childNodes.length === 0) return undefined;

  const props = prepareProps(type, node.props ?? {}, node.id, ctx);

  if (isIcon) {
    return iconElement(props, ctx);
  }

  // Child nodes replace the `children` prop, but only when there are any (renderer behavior).
  const children: JsxChild[] =
    childNodes.length > 0 ? renderChildNodes(node, ctx) : childrenFromProp(props.children);

  return new JsxElement(
    registerMantine(exportPath as readonly [string, string?], ctx),
    attributesFrom(props, new Set(["children"])),
    children,
  );
}

function importLines(imports: ImportRegistry): string[] {
  const lines: string[] = [];
  for (const module of imports.modules()) {
    const names = imports.namesFor(module);
    const single = `import { ${names.join(", ")} } from "${module}";`;
    if (single.length <= PRINT_WIDTH) {
      lines.push(single);
    } else {
      lines.push("import {", ...names.map((name) => `  ${name},`), `} from "${module}";`);
    }
  }
  return lines;
}

function dependenciesFor(imports: ImportRegistry): Record<string, string> {
  const dependencies: Record<string, string> = {};
  for (const module of imports.modules()) {
    dependencies[module] = MODULE_VERSIONS[module] ?? "";
  }
  return dependencies;
}

/**
 * Generates a React page component from a PageNode tree.
 *
 * The output reproduces what the renderer shows: hidden nodes are skipped, Mantine 8 prop names
 * are migrated to Mantine 9, required props are filled, icons become `@tabler/icons-react`
 * components and event names become stub functions. Output is deterministic.
 */
export function generatePageCode(
  nodes: readonly PageNode[],
  options: PageCodeOptions,
): GeneratedPage {
  const language = options.language ?? "tsx";
  const ctx: RenderContext = {
    includeHandlers: options.includeHandlers ?? true,
    resolveFontFamily: options.resolveFontFamily,
    imports: new ImportRegistry(),
    handlers: new Map<string, string>(),
    handlerNames: new NameAllocator(),
  };

  const roots = normalizeNodes(nodes)
    .map((node) => renderNode(node, ctx, undefined))
    .filter((element): element is JsxElement => element !== undefined);

  const background = options.canvasBackground?.trim();
  let root: JsxElement;
  if (background !== undefined && background !== "") {
    const boxTag = registerMantine(["Box"], ctx);
    root = new JsxElement(boxTag, attributesFrom({ bg: background, mih: "100vh" }), roots);
  } else if (roots.length === 1 && roots[0] !== undefined) {
    root = roots[0];
  } else {
    root = new JsxElement("", [], roots);
  }

  const taken = new NameAllocator(ctx.imports.localNames());
  const componentName = toPascalCase(options.componentName);
  const finalName = taken.has(componentName)
    ? taken.allocate(`${componentName}Page`)
    : componentName;

  const body: string[] = [];
  for (const identifier of ctx.handlers.values()) {
    body.push(`  const ${identifier} = () => {};`);
  }
  if (ctx.handlers.size > 0) body.push("");

  const inline = inlineElement(root);
  const returnLine = inline === undefined ? undefined : `  return ${inline};`;
  if (returnLine !== undefined && returnLine.length <= PRINT_WIDTH) {
    body.push(returnLine);
  } else {
    body.push("  return (", renderElement(root, 4), "  );");
  }

  const imports = importLines(ctx.imports);
  const lines = [
    ...imports,
    ...(imports.length > 0 ? [""] : []),
    `export function ${finalName}() {`,
    ...body,
    "}",
    "",
  ];

  return {
    path: `src/pages/${finalName}.${language}`,
    code: lines.join("\n"),
    dependencies: dependenciesFor(ctx.imports),
    componentName: finalName,
  };
}
