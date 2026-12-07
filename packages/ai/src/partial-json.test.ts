import { describe, expect, it } from "vite-plus/test";
import {
  parsePartialInsert,
  parsePartialNodes,
  parsePartialReplace,
  topLevelScalars,
} from "./partial-json";

const TITLE = { type: "Title", props: { children: "Hello" } };
const BUTTON = {
  type: "Button",
  props: { children: "Go", leftSection: { type: "TablerIcon", props: { icon: "IconStar" } } },
};

describe("parsePartialNodes", () => {
  it("reads a complete insert input", () => {
    const json = JSON.stringify({ parentId: null, nodes: [TITLE, BUTTON] });
    expect(parsePartialNodes(json)).toEqual([TITLE, BUTTON]);
  });

  it("returns only the complete nodes of a streaming insert input", () => {
    const first = JSON.stringify(TITLE);
    const partial = `{"parentId":null,"index":0,"nodes":[${first},{"type":"Button","props":{"children":"G`;
    expect(parsePartialNodes(partial)).toEqual([TITLE]);
  });

  it("returns nothing before the first node has closed", () => {
    expect(parsePartialNodes('{"parentId":null,"nodes":[{"type":"Tit')).toEqual([]);
    expect(parsePartialNodes("")).toEqual([]);
  });

  it("keeps nested children of a node that is complete", () => {
    const stack = { type: "Stack", children: [TITLE, BUTTON] };
    const partial = `{"parentId":null,"nodes":[${JSON.stringify(stack)},{"type":"Text","children":[`;
    expect(parsePartialNodes(partial)).toEqual([stack]);
  });

  it("handles braces, brackets and escaped quotes inside strings", () => {
    const tricky = { type: "Text", props: { children: 'a } ] { "b" \\ } end' } };
    const json = JSON.stringify({ nodes: [tricky, TITLE] });
    const partial = json.slice(0, json.length - 5);
    expect(parsePartialNodes(partial)).toEqual([tricky]);
    expect(parsePartialNodes(json)).toEqual([tricky, TITLE]);
  });

  it("reads a replace_node input once its node object is complete", () => {
    const partial = `{"nodeId":"abc","node":{"type":"Button","props":{"children":"Go"}}`;
    expect(parsePartialNodes(partial)).toEqual([{ type: "Button", props: { children: "Go" } }]);
    expect(parsePartialNodes('{"nodeId":"abc","node":{"type":"Button","props":{"chil')).toEqual([]);
  });

  it("ignores array elements that are not node objects", () => {
    expect(parsePartialNodes('{"nodes":["text", 3, {"type":"Text"}')).toEqual([{ type: "Text" }]);
  });

  it("drops objects without a string type", () => {
    expect(parsePartialNodes('{"nodes":[{"props":{}},{"type":"Text"},')).toEqual([
      { type: "Text" },
    ]);
  });

  it("returns nothing for unrelated input", () => {
    expect(parsePartialNodes('{"nodeId":"abc"')).toEqual([]);
    expect(parsePartialNodes("not json at all")).toEqual([]);
  });
});

describe("topLevelScalars", () => {
  it("reads the complete scalar keys of an object that is still streaming", () => {
    expect(topLevelScalars('{"parentId":"hero","index":2,"nodes":[{"type":"Ti')).toEqual({
      parentId: "hero",
      index: 2,
    });
  });

  it("reads null, booleans and negative numbers", () => {
    expect(topLevelScalars('{"parentId":null,"ok":true,"n":-3,"x":false,')).toEqual({
      parentId: null,
      ok: true,
      n: -3,
      x: false,
    });
  });

  it("leaves out a value that has not finished, a number still growing included", () => {
    expect(topLevelScalars('{"parentId":"ho')).toEqual({});
    expect(topLevelScalars('{"index":1')).toEqual({});
    expect(topLevelScalars('{"index":12')).toEqual({});
    expect(topLevelScalars('{"index":12,')).toEqual({ index: 12 });
    expect(topLevelScalars('{"parentId":tr')).toEqual({});
  });

  it("ignores keys inside nested nodes and strings", () => {
    const json = '{"nodes":[{"type":"Text","props":{"parentId":"nested"}}],"parentId":"top"}';
    expect(topLevelScalars(json)).toEqual({ parentId: "top" });
    expect(topLevelScalars('{"nodes":[{"props":{"children":"\\"parentId\\": \\"x\\""}}],')).toEqual(
      {},
    );
  });
});

describe("parsePartialInsert", () => {
  it("reads the container and the position before the nodes stream", () => {
    const partial = '{"parentId":"hero","index":1,"nodes":[{"type":"Title","props":{"children":"H';
    expect(parsePartialInsert(partial)).toEqual({ parentId: "hero", index: 1, nodes: [] });
  });

  it("reads the root spellings as the page root", () => {
    expect(parsePartialInsert('{"parentId":"root","nodes":[')).toMatchObject({ parentId: null });
    expect(parsePartialInsert('{"parentId":"","nodes":[')).toMatchObject({ parentId: null });
    expect(parsePartialInsert('{"parentId":"NULL","nodes":[')).toMatchObject({ parentId: null });
    expect(parsePartialInsert('{"parentId":null,"nodes":[')).toMatchObject({ parentId: null });
  });

  it("leaves the container and the position undefined until they have streamed", () => {
    expect(parsePartialInsert('{"nodes":[{"type":"Title"}')).toEqual({
      parentId: undefined,
      index: undefined,
      nodes: [{ type: "Title" }],
    });
    expect(parsePartialInsert('{"parentId":"ab')).toMatchObject({
      parentId: undefined,
      nodes: [],
    });
  });

  it("returns the complete nodes along with the placement", () => {
    const partial = `{"parentId":null,"nodes":[${JSON.stringify(TITLE)},{"type":"Butt`;
    expect(parsePartialInsert(partial)).toEqual({
      parentId: null,
      index: undefined,
      nodes: [TITLE],
    });
  });

  it("ignores a negative or fractional index", () => {
    expect(parsePartialInsert('{"parentId":null,"index":-1,"nodes":[')).toMatchObject({
      index: undefined,
    });
    expect(parsePartialInsert('{"parentId":null,"index":1.5,"nodes":[')).toMatchObject({
      index: undefined,
    });
  });
});

describe("parsePartialReplace", () => {
  it("reads the target id and waits for the replacement node to close", () => {
    expect(parsePartialReplace('{"nodeId":"old-1","node":{"type":"Ti')).toEqual({
      nodeId: "old-1",
      node: undefined,
    });
    expect(parsePartialReplace(`{"nodeId":"old-1","node":${JSON.stringify(TITLE)}}`)).toEqual({
      nodeId: "old-1",
      node: TITLE,
    });
  });

  it("gives nothing for an empty or unrelated input", () => {
    expect(parsePartialReplace("")).toEqual({ nodeId: undefined, node: undefined });
    expect(parsePartialReplace('{"nodeId":""')).toEqual({ nodeId: undefined, node: undefined });
  });
});
