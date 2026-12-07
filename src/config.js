/**
 * Pure helpers for selecting a Lovelace Markdown card from a dashboard config.
 * These deliberately understand the common Lovelace card containers without
 * walking arbitrary card data (entity lists, service data, etc.).
 */

const NESTED_CARD_KEYS = ["cards", "sections", "card", "elements"];

/** Normalize a dashboard URL path to the Lovelace `url_path` value. */
export function normalizeDashboardPath(value) {
  const normalized = String(value ?? "").trim().replace(/^\/+|\/+$/g, "");
  return normalized;
}

/** Normalize a view path. An empty path means the first view. */
export function normalizeViewPath(value) {
  return String(value ?? "").trim().replace(/^\/+|\/+$/g, "");
}

/**
 * Select a view by its Lovelace path. When no path is specified, use the
 * first configured view to make first-run setup straightforward.
 */
export function selectView(dashboardConfig, requestedPath = "") {
  const views = Array.isArray(dashboardConfig?.views)
    ? dashboardConfig.views
    : [];

  if (views.length === 0) {
    throw new Error("The selected dashboard does not contain any views.");
  }

  const path = normalizeViewPath(requestedPath);
  if (!path) {
    return views[0];
  }

  const view = views.find(
    (candidate) => normalizeViewPath(candidate?.path) === path
  );

  if (!view) {
    const available = views
      .map((candidate) => candidate?.path || "(first view)")
      .join(", ");
    throw new Error(
      `View path “${path}” was not found. Available paths: ${available}.`
    );
  }

  return view;
}

/**
 * Collect Markdown cards in display order, including cards nested in stacks,
 * conditional cards, sections, and picture-elements containers.
 */
export function collectMarkdownCards(view) {
  const found = [];
  const visited = new WeakSet();

  const visit = (value) => {
    if (!value || typeof value !== "object") {
      return;
    }

    if (visited.has(value)) {
      return;
    }
    visited.add(value);

    if (
      !Array.isArray(value) &&
      value.type === "markdown" &&
      typeof value.content === "string"
    ) {
      found.push(value);
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }

    for (const key of NESTED_CARD_KEYS) {
      if (key in value) {
        visit(value[key]);
      }
    }
  };

  visit(view?.cards);
  visit(view?.sections);
  visit(view?.badges);
  return found;
}

/** Select the zero-based Markdown card index from a view. */
export function selectMarkdownCard(view, cardIndex = 0) {
  const index = Number(cardIndex);
  if (!Number.isInteger(index) || index < 0) {
    throw new Error("Markdown card index must be a non-negative integer.");
  }

  const cards = collectMarkdownCards(view);
  if (cards.length === 0) {
    throw new Error("No Markdown card with a content field was found in this view.");
  }

  if (index >= cards.length) {
    throw new Error(
      `Markdown card index ${index} is out of range. This view contains ${cards.length} Markdown card(s), indexed from 0 to ${cards.length - 1}.`
    );
  }

  return { card: cards[index], count: cards.length };
}
