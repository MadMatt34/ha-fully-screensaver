import test from "node:test";
import assert from "node:assert/strict";

import {
  collectMarkdownCards,
  normalizeDashboardPath,
  normalizeViewPath,
  selectMarkdownCard,
  selectView,
} from "../src/config.js";

test("normalizes dashboard and view paths", () => {
  assert.equal(normalizeDashboardPath(" /dashboard-screensaver/ "), "dashboard-screensaver");
  assert.equal(normalizeViewPath("//overview/"), "overview");
  assert.equal(normalizeViewPath(undefined), "");
});

test("selects first view when no view path is configured", () => {
  const config = { views: [{ path: "home" }, { path: "details" }] };
  assert.equal(selectView(config).path, "home");
});

test("selects a view by path and reports missing paths", () => {
  const config = { views: [{ path: "home" }, { path: "screensaver" }] };
  assert.equal(selectView(config, "screensaver").path, "screensaver");
  assert.throws(() => selectView(config, "missing"), /was not found/);
});

test("collects Markdown cards from direct, nested and section containers", () => {
  const view = {
    cards: [
      { type: "markdown", content: "first" },
      { type: "vertical-stack", cards: [{ type: "markdown", content: "second" }] },
    ],
    sections: [
      { cards: [{ type: "markdown", content: "third" }] },
    ],
  };

  assert.deepEqual(
    collectMarkdownCards(view).map((card) => card.content),
    ["first", "second", "third"]
  );
});

test("selects a Markdown card by its zero-based index", () => {
  const view = {
    cards: [
      { type: "markdown", content: "one" },
      { type: "markdown", content: "two" },
    ],
  };

  const selected = selectMarkdownCard(view, 1);
  assert.equal(selected.card.content, "two");
  assert.equal(selected.count, 2);
});

test("rejects an invalid or out-of-range Markdown card index", () => {
  const view = { cards: [{ type: "markdown", content: "one" }] };
  assert.throws(() => selectMarkdownCard(view, -1), /non-negative integer/);
  assert.throws(() => selectMarkdownCard(view, 2), /out of range/);
  assert.throws(() => selectMarkdownCard({ cards: [] }, 0), /No Markdown card/);
});
