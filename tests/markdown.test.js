import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown } from "../src/markdown.js";

function findNodes(nodes, type, output = []) {
  for (const node of nodes) {
    if (node.type === type) output.push(node);
    if (node.children) findNodes(node.children, type, output);
    if (node.items) findNodes(node.items, type, output);
  }
  return output;
}

test("parses headings and paragraphs with Markdown emphasis", () => {
  const blocks = parseMarkdown("# Title\n\nA **bold** and *italic* phrase.");
  assert.equal(blocks[0].type, "heading");
  assert.equal(blocks[0].level, 1);
  assert.equal(findNodes(blocks, "strong").length, 1);
  assert.equal(findNodes(blocks, "em").length, 1);
});

test("parses ordered and unordered lists", () => {
  const blocks = parseMarkdown("- First\n- Second\n\n1. One\n2. Two");
  assert.equal(blocks[0].type, "list");
  assert.equal(blocks[0].ordered, false);
  assert.equal(blocks[0].items.length, 2);
  assert.equal(blocks[1].ordered, true);
  assert.equal(blocks[1].items.length, 2);
});

test("parses GFM-style tables and alignments", () => {
  const blocks = parseMarkdown("| Name | Value |\n|:---|---:|\n| Temp | 21 |");
  assert.equal(blocks[0].type, "table");
  assert.deepEqual(blocks[0].alignments, ["left", "right"]);
  assert.deepEqual(blocks[0].rows, [["Temp", "21"]]);
});

test("preserves fenced code as text", () => {
  const blocks = parseMarkdown("```yaml\nvalue: <script>alert(1)</script>\n```");
  assert.equal(blocks[0].type, "code-block");
  assert.equal(blocks[0].language, "yaml");
  assert.match(blocks[0].value, /<script>/);
});

test("recognizes safe Home Assistant inline elements", () => {
  const blocks = parseMarkdown('<ha-icon icon="mdi:thermometer"></ha-icon> <ha-alert alert-type="warning">Careful **now**</ha-alert>');
  assert.equal(findNodes(blocks, "ha-icon")[0].icon, "mdi:thermometer");
  assert.equal(findNodes(blocks, "ha-alert")[0].alertType, "warning");
  assert.equal(findNodes(blocks, "strong").length, 1);
});

test("does not interpret arbitrary HTML as elements", () => {
  const blocks = parseMarkdown("<script>alert(1)</script>");
  assert.equal(blocks[0].type, "paragraph");
  assert.deepEqual(blocks[0].children, [{ type: "text", value: "<script>alert(1)</script>" }]);
});
