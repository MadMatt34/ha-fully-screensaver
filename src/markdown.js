const INLINE_PATTERNS = [
  { type: "image", regex: /^!\[([^\]]*)\]\((\S+?)(?:\s+["']([^"']*)["'])?\)/ },
  { type: "link", regex: /^\[([^\]]+)\]\((\S+?)(?:\s+["']([^"']*)["'])?\)/ },
  { type: "code", regex: /^`([^`]+)`/ },
  { type: "strong", regex: /^\*\*(.+?)\*\*|^__(.+?)__/ },
  { type: "del", regex: /^~~(.+?)~~/ },
  { type: "em", regex: /^\*([^*]+)\*|^_([^_]+)_/ },
  { type: "autolink", regex: /^(https?:\/\/[^\s<>]+)/i },
];

const BLOCK_START = /^\s{0,3}(?:#{1,6}\s|```|~~~|>|(?:[-*_]\s*){3,}$|(?:[-+*]|\d+[.)])\s+)/;
const LIST_ITEM = /^(\s*)([-+*]|\d+[.)])\s+(.*)$/;
const FENCE = /^\s{0,3}(```+|~~~+)(.*)$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*)$/;
const HORIZONTAL_RULE = /^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})\s*$/;

function decodeCommonEntities(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, "\u00a0");
}

function parseAttributes(source) {
  const attributes = {};
  const pattern = /([a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  for (const match of source.matchAll(pattern)) {
    attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? "";
  }
  return attributes;
}

function parseInline(source) {
  const nodes = [];
  let index = 0;
  let plain = "";

  const flushPlain = () => {
    if (plain) {
      nodes.push({ type: "text", value: decodeCommonEntities(plain) });
      plain = "";
    }
  };

  while (index < source.length) {
    if (source[index] === "\\" && index + 1 < source.length) {
      plain += source[index + 1];
      index += 2;
      continue;
    }

    const rest = source.slice(index);
    const iconMatch = /^<ha-icon\b([^>]*)\/?>(?:\s*<\/ha-icon>)?/i.exec(rest);
    if (iconMatch) {
      flushPlain();
      const attributes = parseAttributes(iconMatch[1]);
      nodes.push({ type: "ha-icon", icon: attributes.icon ?? "" });
      index += iconMatch[0].length;
      continue;
    }

    const alertOpen = /^<ha-alert\b([^>]*)>/i.exec(rest);
    if (alertOpen) {
      const closeIndex = rest.toLowerCase().indexOf("</ha-alert>", alertOpen[0].length);
      if (closeIndex >= 0) {
        flushPlain();
        const attributes = parseAttributes(alertOpen[1]);
        const inner = rest.slice(alertOpen[0].length, closeIndex);
        nodes.push({
          type: "ha-alert",
          alertType: attributes["alert-type"] ?? "info",
          children: parseInline(inner),
        });
        index += closeIndex + "</ha-alert>".length;
        continue;
      }
    }

    const breakMatch = /^<br\s*\/?\s*>/i.exec(rest);
    if (breakMatch) {
      flushPlain();
      nodes.push({ type: "br" });
      index += breakMatch[0].length;
      continue;
    }

    let matched = false;
    for (const pattern of INLINE_PATTERNS) {
      const match = pattern.regex.exec(rest);
      if (!match) {
        continue;
      }

      flushPlain();
      const value = match[1] ?? match[2] ?? "";
      if (pattern.type === "image" || pattern.type === "link") {
        const url = match[2];
        const title = match[3] ?? "";
        nodes.push({
          type: pattern.type,
          value,
          url,
          title,
          children: pattern.type === "link" ? parseInline(value) : undefined,
        });
      } else if (pattern.type === "autolink") {
        const url = match[0].replace(/[.,!?;:]$/, "");
        nodes.push({ type: "link", value: url, url, title: "", children: [{ type: "text", value: url }] });
        if (url.length < match[0].length) {
          plain += match[0].slice(url.length);
        }
      } else {
        nodes.push({ type: pattern.type, children: parseInline(value) });
      }
      index += match[0].length;
      matched = true;
      break;
    }

    if (!matched) {
      plain += source[index];
      index += 1;
    }
  }

  flushPlain();
  return nodes;
}

function splitTableRow(line) {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);
  return value.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line) {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function parseBlocks(lines, start = 0, end = lines.length) {
  const blocks = [];
  let index = start;

  while (index < end) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1][0];
      const minimumLength = fence[1].length;
      const language = fence[2].trim().split(/\s+/, 1)[0] || "";
      index += 1;
      const codeLines = [];
      while (index < end) {
        const closing = FENCE.exec(lines[index]);
        if (closing && closing[1][0] === marker && closing[1].length >= minimumLength) {
          index += 1;
          break;
        }
        codeLines.push(lines[index]);
        index += 1;
      }
      blocks.push({ type: "code-block", language, value: codeLines.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, children: parseInline(heading[2].replace(/\s+#+\s*$/, "")) });
      index += 1;
      continue;
    }

    if (HORIZONTAL_RULE.test(line)) {
      blocks.push({ type: "hr" });
      index += 1;
      continue;
    }

    if (/^\s{0,3}>/.test(line)) {
      const quoteLines = [];
      while (index < end && /^\s{0,3}>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s{0,3}>\s?/, ""));
        index += 1;
      }
      blocks.push({ type: "blockquote", children: parseBlocks(quoteLines) });
      continue;
    }

    if (index + 1 < end && line.includes("|") && isTableSeparator(lines[index + 1])) {
      const headers = splitTableRow(line);
      const separators = splitTableRow(lines[index + 1]);
      const alignments = separators.map((cell) => cell.startsWith(":") ? (cell.endsWith(":") ? "center" : "left") : (cell.endsWith(":") ? "right" : "left"));
      const rows = [];
      index += 2;
      while (index < end && lines[index].trim() && lines[index].includes("|")) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      blocks.push({ type: "table", headers, alignments, rows });
      continue;
    }

    const listMatch = LIST_ITEM.exec(line);
    if (listMatch) {
      const baseIndent = listMatch[1].length;
      const ordered = /^\d/.test(listMatch[2]);
      const items = [];
      while (index < end) {
        const item = LIST_ITEM.exec(lines[index]);
        if (!item || item[1].length !== baseIndent || /^\d/.test(item[2]) !== ordered) {
          break;
        }
        items.push({ type: "list-item", children: parseInline(item[3]) });
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paragraphLines = [line.trim()];
    index += 1;
    while (index < end && lines[index].trim() && !BLOCK_START.test(lines[index])) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }
    const paragraphNodes = [];
    paragraphLines.forEach((paragraphLine, lineIndex) => {
      if (lineIndex > 0) paragraphNodes.push({ type: "br" });
      paragraphNodes.push(...parseInline(paragraphLine));
    });
    blocks.push({ type: "paragraph", children: paragraphNodes });
  }

  return blocks;
}

/** Parse the common Markdown subset used by Home Assistant's Markdown card. */
export function parseMarkdown(markdown) {
  return parseBlocks(String(markdown ?? "").replace(/\r\n?/g, "\n").split("\n"));
}

function safeUrl(value, baseUrl, allowMailto = true) {
  try {
    const url = new URL(value, baseUrl);
    const allowedProtocols = allowMailto ? ["http:", "https:", "mailto:"] : ["http:", "https:"];
    return allowedProtocols.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function appendInline(parent, nodes, doc) {
  for (const node of nodes) {
    if (node.type === "text") {
      parent.append(doc.createTextNode(node.value));
      continue;
    }
    if (node.type === "br") {
      parent.append(doc.createElement("br"));
      continue;
    }
    if (node.type === "ha-icon") {
      const icon = doc.createElement("span");
      icon.className = "ha-icon-fallback";
      icon.textContent = "◆";
      icon.title = node.icon;
      icon.setAttribute("aria-label", node.icon || "Home Assistant icon");
      parent.append(icon);
      continue;
    }
    if (node.type === "ha-alert") {
      const alert = doc.createElement("div");
      const type = /^(info|success|warning|error)$/i.test(node.alertType) ? node.alertType.toLowerCase() : "info";
      alert.className = `ha-alert ha-alert--${type}`;
      appendInline(alert, node.children, doc);
      parent.append(alert);
      continue;
    }
    if (node.type === "image") {
      const url = safeUrl(node.url, doc.baseURI, false);
      if (!url) {
        parent.append(doc.createTextNode(node.value));
        continue;
      }
      const image = doc.createElement("img");
      image.src = url;
      image.alt = node.value;
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      if (node.title) image.title = node.title;
      parent.append(image);
      continue;
    }
    const tag = ({ strong: "strong", em: "em", del: "del", code: "code", link: "a" })[node.type];
    if (!tag) {
      continue;
    }
    const element = doc.createElement(tag);
    if (node.type === "link") {
      const url = safeUrl(node.url, doc.baseURI);
      if (!url) {
        appendInline(parent, node.children, doc);
        continue;
      }
      element.href = url;
      element.rel = "noopener noreferrer";
      if (node.title) element.title = node.title;
      appendInline(element, node.children, doc);
    } else if (node.type === "code") {
      element.textContent = node.value;
    } else {
      appendInline(element, node.children, doc);
    }
    parent.append(element);
  }
}

function renderBlock(parent, block, doc) {
  if (block.type === "hr") {
    parent.append(doc.createElement("hr"));
    return;
  }
  if (block.type === "heading") {
    const element = doc.createElement(`h${block.level}`);
    appendInline(element, block.children, doc);
    parent.append(element);
    return;
  }
  if (block.type === "paragraph") {
    const element = doc.createElement("p");
    appendInline(element, block.children, doc);
    parent.append(element);
    return;
  }
  if (block.type === "code-block") {
    const pre = doc.createElement("pre");
    const code = doc.createElement("code");
    if (block.language) code.className = `language-${block.language.replace(/[^a-z0-9_-]/gi, "")}`;
    code.textContent = block.value;
    pre.append(code);
    parent.append(pre);
    return;
  }
  if (block.type === "blockquote") {
    const quote = doc.createElement("blockquote");
    renderBlocks(quote, block.children, doc);
    parent.append(quote);
    return;
  }
  if (block.type === "list") {
    const list = doc.createElement(block.ordered ? "ol" : "ul");
    for (const item of block.items) {
      const li = doc.createElement("li");
      appendInline(li, item.children, doc);
      list.append(li);
    }
    parent.append(list);
    return;
  }
  if (block.type === "table") {
    const table = doc.createElement("table");
    const thead = doc.createElement("thead");
    const headerRow = doc.createElement("tr");
    block.headers.forEach((value, index) => {
      const th = doc.createElement("th");
      th.style.textAlign = block.alignments[index] || "left";
      appendInline(th, parseInline(value), doc);
      headerRow.append(th);
    });
    thead.append(headerRow);
    table.append(thead);
    const tbody = doc.createElement("tbody");
    for (const row of block.rows) {
      const tr = doc.createElement("tr");
      block.headers.forEach((_, index) => {
        const td = doc.createElement("td");
        td.style.textAlign = block.alignments[index] || "left";
        appendInline(td, parseInline(row[index] ?? ""), doc);
        tr.append(td);
      });
      tbody.append(tr);
    }
    table.append(tbody);
    parent.append(table);
  }
}

function renderBlocks(parent, blocks, doc) {
  for (const block of blocks) renderBlock(parent, block, doc);
}

/** Render Markdown into DOM nodes without using innerHTML or external scripts. */
export function renderMarkdownFragment(markdown, doc = document) {
  const fragment = doc.createDocumentFragment();
  renderBlocks(fragment, parseMarkdown(markdown), doc);
  return fragment;
}
