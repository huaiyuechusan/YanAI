"use client";

import React, { Fragment, type ReactNode } from "react";

import { cn } from "@/lib/utils";

type Alignment = "left" | "center" | "right" | null;

type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "code"; language: string; code: string }
  | { type: "blockquote"; content: string }
  | { type: "hr" }
  | { type: "list"; ordered: boolean; start: number; items: ListItem[] }
  | { type: "table"; headers: string[]; alignments: Alignment[]; rows: string[][] };

type ListItem = {
  text: string;
  checked?: boolean;
  children: MarkdownBlock[];
};

const MAX_INLINE_DEPTH = 6;

export function sanitizeMarkdownUrl(rawUrl: string, options: { allowMailto?: boolean } = {}): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  // Reject control characters and whitespace-obfuscated protocols.
  const normalized = trimmed.replace(/[\u0000-\u001f\u007f\s]+/g, "");
  if (!normalized) {
    return null;
  }

  // Allow safe site-relative paths and anchor links (disallow protocol-relative //evil.com).
  if (normalized.startsWith("/") && !normalized.startsWith("//")) {
    return trimmed;
  }
  if (normalized.startsWith("#")) {
    return trimmed;
  }

  const lower = normalized.toLowerCase();
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }
  if (options.allowMailto && lower.startsWith("mailto:")) {
    return trimmed;
  }
  return null;
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  let escaping = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === "\\") {
      escaping = true;
      continue;
    }
    if (ch === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(line: string): Alignment[] | null {
  if (!line.includes("|") && !line.includes("-")) {
    return null;
  }
  const cells = splitTableRow(line);
  if (cells.length === 0) {
    return null;
  }
  const alignments: Alignment[] = [];
  for (const cell of cells) {
    const trimmed = cell.trim();
    if (!/^:?-{3,}:?$/.test(trimmed)) {
      return null;
    }
    const startsColon = trimmed.startsWith(":");
    const endsColon = trimmed.endsWith(":");
    if (startsColon && endsColon) {
      alignments.push("center");
    } else if (endsColon) {
      alignments.push("right");
    } else if (startsColon) {
      alignments.push("left");
    } else {
      alignments.push(null);
    }
  }
  return alignments;
}

function isHorizontalRule(line: string): boolean {
  return /^\s{0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line);
}

function matchFenceStart(line: string): { marker: string; length: number; language: string } | null {
  const match = line.match(/^\s{0,3}(`{3,}|~{3,})([^\n]*)$/);
  if (!match) {
    return null;
  }
  const fence = match[1];
  const info = match[2].trim();
  if (fence[0] === "`" && info.includes("`")) {
    return null;
  }
  return {
    marker: fence[0],
    length: fence.length,
    language: info.split(/\s+/)[0] || "",
  };
}

function matchListLine(
  line: string,
): { indent: number; ordered: boolean; start: number; content: string } | null {
  const expanded = line.replace(/^\t+/, (tabs) => "  ".repeat(tabs.length));
  const unordered = expanded.match(/^(\s*)([-*+])\s+(.*)$/);
  if (unordered) {
    return {
      indent: unordered[1].length,
      ordered: false,
      start: 1,
      content: unordered[3],
    };
  }
  const ordered = expanded.match(/^(\s*)(\d{1,9})[.)]\s+(.*)$/);
  if (ordered) {
    return {
      indent: ordered[1].length,
      ordered: true,
      start: Number(ordered[2]) || 1,
      content: ordered[3],
    };
  }
  return null;
}

function isBlockBoundary(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line.trim()) {
    return true;
  }
  if (/^\s{0,3}#{1,6}(?:\s+|$)/.test(line)) {
    return true;
  }
  if (matchFenceStart(line)) {
    return true;
  }
  if (/^\s{0,3}>\s?/.test(line)) {
    return true;
  }
  if (isHorizontalRule(line)) {
    return true;
  }
  if (matchListLine(line)) {
    return true;
  }
  if (line.includes("|") && index + 1 < lines.length && parseTableAlignments(lines[index + 1])) {
    return true;
  }
  return false;
}

function parseBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fence = matchFenceStart(line);
    if (fence) {
      const codeLines: string[] = [];
      i += 1;
      const closePattern = new RegExp(`^\\s{0,3}${fence.marker}{${fence.length},}\\s*$`);
      while (i < lines.length && !closePattern.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        i += 1;
      }
      blocks.push({
        type: "code",
        language: fence.language,
        code: codeLines.join("\n"),
      });
      continue;
    }

    // Heading (# .. ######)
    const headingMatch = line.match(/^\s{0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: (headingMatch[2] || "").trim(),
      });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (isHorizontalRule(line)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s{0,3}>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const quoteMatch = current.match(/^\s{0,3}>\s?(.*)$/);
        if (quoteMatch) {
          quoteLines.push(quoteMatch[1]);
          i += 1;
          continue;
        }
        if (current.trim() && quoteLines.length > 0 && quoteLines[quoteLines.length - 1].trim() && !isBlockBoundary(lines, i)) {
          quoteLines.push(current);
          i += 1;
          continue;
        }
        break;
      }
      blocks.push({
        type: "blockquote",
        content: quoteLines.join("\n"),
      });
      continue;
    }

    // GFM Table
    if (line.includes("|") && i + 1 < lines.length) {
      const alignments = parseTableAlignments(lines[i + 1]);
      if (alignments) {
        const headers = splitTableRow(line);
        if (headers.length === alignments.length) {
          const rows: string[][] = [];
          i += 2;
          while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
            const cells = splitTableRow(lines[i]);
            rows.push(
              Array.from({ length: headers.length }, (_, colIndex) => cells[colIndex] ?? ""),
            );
            i += 1;
          }
          blocks.push({
            type: "table",
            headers,
            alignments,
            rows,
          });
          continue;
        }
      }
    }

    // Ordered / Unordered list (supports nested sub-lists & task checkboxes)
    const firstList = matchListLine(line);
    if (firstList) {
      const baseIndent = firstList.indent;
      const ordered = firstList.ordered;
      const start = firstList.start;
      const items: ListItem[] = [];

      while (i < lines.length) {
        const current = lines[i];
        if (!current.trim()) {
          // Allow single blank line between list items of same list
          if (i + 1 < lines.length) {
            const nextList = matchListLine(lines[i + 1]);
            if (nextList && nextList.indent === baseIndent && nextList.ordered === ordered) {
              i += 1;
              continue;
            }
          }
          break;
        }

        const matched = matchListLine(current);
        if (!matched || matched.indent !== baseIndent || matched.ordered !== ordered) {
          break;
        }

        let itemText = matched.content;
        let checked: boolean | undefined;
        if (!ordered) {
          const taskMatch = itemText.match(/^\[([ xX])\]\s+(.*)$/);
          if (taskMatch) {
            checked = taskMatch[1].toLowerCase() === "x";
            itemText = taskMatch[2];
          }
        }

        i += 1;
        const childLines: string[] = [];
        const continuationLines: string[] = [];

        while (i < lines.length) {
          const lookahead = lines[i];
          if (!lookahead.trim()) {
            // Check if indented content continues after blank line
            if (i + 1 < lines.length) {
              const afterBlank = lines[i + 1];
              const expandedAfter = afterBlank.replace(/^\t+/, (tabs) => "  ".repeat(tabs.length));
              const leadingSpaces = expandedAfter.match(/^(\s*)/)?.[1].length ?? 0;
              if (leadingSpaces > baseIndent) {
                childLines.push("");
                i += 1;
                continue;
              }
            }
            break;
          }

          const nested = matchListLine(lookahead);
          if (nested && nested.indent === baseIndent) {
            break;
          }

          const expandedLook = lookahead.replace(/^\t+/, (tabs) => "  ".repeat(tabs.length));
          const leadingSpaces = expandedLook.match(/^(\s*)/)?.[1].length ?? 0;

          if (leadingSpaces > baseIndent) {
            const stripped = expandedLook.slice(Math.min(leadingSpaces, baseIndent + 2));
            if (nested && nested.indent > baseIndent) {
              childLines.push(stripped);
            } else if (childLines.length > 0) {
              childLines.push(stripped);
            } else if (/^\s{0,3}(?:>|#{1,6}\s|```|~~~)/.test(stripped)) {
              childLines.push(stripped);
            } else {
              continuationLines.push(stripped.trim());
            }
            i += 1;
            continue;
          }

          break;
        }

        const fullText = [itemText, ...continuationLines].join("\n");
        const children = childLines.length > 0 ? parseBlocks(childLines.join("\n")) : [];
        items.push({ text: fullText, checked, children });
      }

      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    // Paragraph
    const paragraphLines: string[] = [];
    while (i < lines.length) {
      if (paragraphLines.length > 0 && isBlockBoundary(lines, i)) {
        break;
      }
      paragraphLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: "paragraph", lines: paragraphLines });
  }

  return blocks;
}

function findMatchingBracket(text: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\") {
      i += 1;
      continue;
    }
    if (ch === "[") {
      depth += 1;
    } else if (ch === "]") {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function findClosingParen(text: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\") {
      i += 1;
      continue;
    }
    if (ch === "(") {
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function parseLinkDestination(raw: string): { url: string; title: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { url: "", title: "" };
  }
  if (trimmed.startsWith("<")) {
    const end = trimmed.indexOf(">");
    if (end !== -1) {
      const url = trimmed.slice(1, end).trim();
      const rest = trimmed.slice(end + 1).trim();
      const titleMatch = rest.match(/^["']([\s\S]*)["']$/);
      return { url, title: titleMatch ? titleMatch[1] : "" };
    }
  }
  const spaceIndex = trimmed.search(/\s+/);
  if (spaceIndex === -1) {
    return { url: trimmed, title: "" };
  }
  const url = trimmed.slice(0, spaceIndex);
  const rest = trimmed.slice(spaceIndex).trim();
  const titleMatch = rest.match(/^["']([\s\S]*)["']$/);
  return { url, title: titleMatch ? titleMatch[1] : "" };
}

function isWordChar(ch: string | undefined): boolean {
  return Boolean(ch && /[a-zA-Z0-9_]/.test(ch));
}

function renderInline(text: string, keyPrefix: string, depth = 0): ReactNode[] {
  if (!text) {
    return [];
  }
  if (depth >= MAX_INLINE_DEPTH) {
    return [text];
  }

  const nodes: ReactNode[] = [];
  let buffer = "";
  let i = 0;
  let keyIndex = 0;

  const flushBuffer = () => {
    if (buffer) {
      nodes.push(buffer);
      buffer = "";
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // Escaped punctuation
    if (ch === "\\" && i + 1 < text.length && /[\\`*_{}[\]()#+\-.!~|<>]/.test(text[i + 1])) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    // Inline code span (`code` or ``code``)
    if (ch === "`") {
      let tickCount = 0;
      while (i + tickCount < text.length && text[i + tickCount] === "`") {
        tickCount += 1;
      }
      const closer = "`".repeat(tickCount);
      const closeIndex = text.indexOf(closer, i + tickCount);
      if (closeIndex !== -1) {
        flushBuffer();
        const rawCode = text.slice(i + tickCount, closeIndex);
        const codeText =
          rawCode.length >= 2 && rawCode.startsWith(" ") && rawCode.endsWith(" ") && rawCode.trim().length > 0
            ? rawCode.slice(1, -1)
            : rawCode;
        nodes.push(
          <code
            key={`${keyPrefix}-code-${keyIndex++}`}
            className="rounded-md border border-border/80 bg-secondary/90 px-1.5 py-0.5 font-mono text-[12.5px] text-foreground"
          >
            {codeText}
          </code>,
        );
        i = closeIndex + tickCount;
        continue;
      }
    }

    // Image ![alt](url)
    if (ch === "!" && text[i + 1] === "[") {
      const altEnd = findMatchingBracket(text, i + 1);
      if (altEnd !== -1 && text[altEnd + 1] === "(") {
        const parenEnd = findClosingParen(text, altEnd + 1);
        if (parenEnd !== -1) {
          const altText = text.slice(i + 2, altEnd);
          const { url, title } = parseLinkDestination(text.slice(altEnd + 2, parenEnd));
          const safeUrl = sanitizeMarkdownUrl(url);
          if (safeUrl) {
            flushBuffer();
            nodes.push(
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${keyPrefix}-img-${keyIndex++}`}
                src={safeUrl}
                alt={altText}
                title={title || undefined}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="my-2 block max-h-72 max-w-full rounded-lg border border-border bg-secondary/40 object-contain"
              />,
            );
            i = parenEnd + 1;
            continue;
          }
        }
      }
    }

    // Link [label](url)
    if (ch === "[") {
      const labelEnd = findMatchingBracket(text, i);
      if (labelEnd !== -1 && text[labelEnd + 1] === "(") {
        const parenEnd = findClosingParen(text, labelEnd + 1);
        if (parenEnd !== -1) {
          const label = text.slice(i + 1, labelEnd);
          const { url, title } = parseLinkDestination(text.slice(labelEnd + 2, parenEnd));
          const safeUrl = sanitizeMarkdownUrl(url, { allowMailto: true });
          flushBuffer();
          if (safeUrl) {
            const external = isExternalUrl(safeUrl);
            nodes.push(
              <a
                key={`${keyPrefix}-link-${keyIndex++}`}
                href={safeUrl}
                title={title || undefined}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="font-medium text-foreground underline decoration-foreground/35 underline-offset-4 transition-colors hover:decoration-foreground"
              >
                {renderInline(label || safeUrl, `${keyPrefix}-lt-${keyIndex}`, depth + 1)}
              </a>,
            );
          } else {
            nodes.push(...renderInline(label, `${keyPrefix}-plain-${keyIndex++}`, depth + 1));
          }
          i = parenEnd + 1;
          continue;
        }
      }
    }

    // Autolink <https://...> or <mailto:...>
    if (ch === "<") {
      const closeAngle = text.indexOf(">", i + 1);
      if (closeAngle !== -1) {
        const candidate = text.slice(i + 1, closeAngle).trim();
        if (/^(?:https?:\/\/|mailto:)/i.test(candidate)) {
          const safeUrl = sanitizeMarkdownUrl(candidate, { allowMailto: true });
          if (safeUrl) {
            flushBuffer();
            const external = isExternalUrl(safeUrl);
            const displayText = safeUrl.replace(/^mailto:/i, "");
            nodes.push(
              <a
                key={`${keyPrefix}-auto-${keyIndex++}`}
                href={safeUrl}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="break-all font-medium text-foreground underline decoration-foreground/35 underline-offset-4 transition-colors hover:decoration-foreground"
              >
                {displayText}
              </a>,
            );
            i = closeAngle + 1;
            continue;
          }
        }
      }
    }

    // Bare HTTP(S) URL
    if ((ch === "h" || ch === "H") && /^https?:\/\//i.test(text.slice(i))) {
      const match = text.slice(i).match(/^https?:\/\/[^\s<>()]+/i);
      if (match) {
        let raw = match[0];
        while (raw.length > 0 && /[.,!?;:'"\]）】，。！？；：]$/.test(raw)) {
          raw = raw.slice(0, -1);
        }
        const safeUrl = sanitizeMarkdownUrl(raw);
        if (safeUrl) {
          flushBuffer();
          nodes.push(
            <a
              key={`${keyPrefix}-url-${keyIndex++}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-medium text-foreground underline decoration-foreground/35 underline-offset-4 transition-colors hover:decoration-foreground"
            >
              {raw}
            </a>,
          );
          i += raw.length;
          continue;
        }
      }
    }

    // Bold + Italic (***text***)
    if (text.startsWith("***", i)) {
      const closeIndex = text.indexOf("***", i + 3);
      if (closeIndex !== -1 && closeIndex > i + 3) {
        flushBuffer();
        nodes.push(
          <strong key={`${keyPrefix}-bi-${keyIndex++}`} className="font-semibold text-foreground">
            <em className="italic">{renderInline(text.slice(i + 3, closeIndex), `${keyPrefix}-bic-${keyIndex}`, depth + 1)}</em>
          </strong>,
        );
        i = closeIndex + 3;
        continue;
      }
    }

    // Bold (**text** or __text__)
    if (text.startsWith("**", i) || (text.startsWith("__", i) && !isWordChar(text[i - 1]))) {
      const delimiter = text.slice(i, i + 2);
      const closeIndex = text.indexOf(delimiter, i + 2);
      if (
        closeIndex !== -1 &&
        closeIndex > i + 2 &&
        (delimiter === "**" || !isWordChar(text[closeIndex + 2]))
      ) {
        flushBuffer();
        nodes.push(
          <strong key={`${keyPrefix}-b-${keyIndex++}`} className="font-semibold text-foreground">
            {renderInline(text.slice(i + 2, closeIndex), `${keyPrefix}-bc-${keyIndex}`, depth + 1)}
          </strong>,
        );
        i = closeIndex + 2;
        continue;
      }
    }

    // Strikethrough (~~text~~)
    if (text.startsWith("~~", i)) {
      const closeIndex = text.indexOf("~~", i + 2);
      if (closeIndex !== -1 && closeIndex > i + 2) {
        flushBuffer();
        nodes.push(
          <del key={`${keyPrefix}-del-${keyIndex++}`} className="text-muted-foreground line-through">
            {renderInline(text.slice(i + 2, closeIndex), `${keyPrefix}-delc-${keyIndex}`, depth + 1)}
          </del>,
        );
        i = closeIndex + 2;
        continue;
      }
    }

    // Italic (*text* or _text_)
    if (
      (ch === "*" && text[i + 1] !== "*" && text[i + 1] !== " ") ||
      (ch === "_" && text[i + 1] !== "_" && text[i + 1] !== " " && !isWordChar(text[i - 1]))
    ) {
      const delimiter = ch;
      let closeIndex = text.indexOf(delimiter, i + 1);
      while (
        closeIndex !== -1 &&
        (text[closeIndex - 1] === "\\" ||
          text[closeIndex - 1] === " " ||
          (delimiter === "_" && isWordChar(text[closeIndex + 1])))
      ) {
        closeIndex = text.indexOf(delimiter, closeIndex + 1);
      }
      if (closeIndex !== -1 && closeIndex > i + 1) {
        flushBuffer();
        nodes.push(
          <em key={`${keyPrefix}-em-${keyIndex++}`} className="italic">
            {renderInline(text.slice(i + 1, closeIndex), `${keyPrefix}-emc-${keyIndex}`, depth + 1)}
          </em>,
        );
        i = closeIndex + 1;
        continue;
      }
    }

    buffer += ch;
    i += 1;
  }

  flushBuffer();
  return nodes;
}

function renderMultilineInline(text: string, keyPrefix: string): ReactNode {
  const lines = text.split("\n");
  return lines.map((line, idx) => (
    <Fragment key={`${keyPrefix}-line-${idx}`}>
      {idx > 0 ? <br /> : null}
      {renderInline(line.replace(/  $/, ""), `${keyPrefix}-l-${idx}`)}
    </Fragment>
  ));
}

function alignClass(alignment: Alignment): string {
  if (alignment === "center") return "text-center";
  if (alignment === "right") return "text-right";
  return "text-left";
}

function renderBlocks(blocks: MarkdownBlock[], keyPrefix: string): ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-blk-${index}`;

    switch (block.type) {
      case "heading": {
        const content = renderInline(block.text, `${key}-h`);
        if (block.level === 1) {
          return (
            <h1 key={key} className="mt-4 first:mt-0 text-lg font-semibold tracking-tight text-foreground">
              {content}
            </h1>
          );
        }
        if (block.level === 2) {
          return (
            <h2 key={key} className="mt-4 first:mt-0 border-b border-border/70 pb-1.5 text-base font-semibold tracking-tight text-foreground">
              {content}
            </h2>
          );
        }
        if (block.level === 3) {
          return (
            <h3 key={key} className="mt-3.5 first:mt-0 text-[15px] font-semibold tracking-tight text-foreground">
              {content}
            </h3>
          );
        }
        return (
          <h4 key={key} className="mt-3 first:mt-0 text-sm font-semibold text-foreground">
            {content}
          </h4>
        );
      }

      case "paragraph":
        return (
          <p key={key} className="text-[14px] leading-7 text-foreground/90 break-words">
            {renderMultilineInline(block.lines.join("\n"), `${key}-p`)}
          </p>
        );

      case "hr":
        return <hr key={key} className="my-4 border-border" />;

      case "blockquote":
        return (
          <blockquote
            key={key}
            className="space-y-2 rounded-r-lg border-l-2 border-foreground/25 bg-secondary/55 px-3.5 py-2.5 text-sm text-muted-foreground"
          >
            {renderBlocks(parseBlocks(block.content), `${key}-bq`)}
          </blockquote>
        );

      case "code":
        return (
          <div key={key} className="overflow-hidden rounded-lg border border-border bg-secondary/70">
            {block.language ? (
              <div className="border-b border-border/80 bg-secondary px-3 py-1 font-mono text-[11px] text-muted-foreground">
                {block.language}
              </div>
            ) : null}
            <pre className="overflow-x-auto p-3 font-mono text-[12.5px] leading-6 text-foreground">
              <code>{block.code}</code>
            </pre>
          </div>
        );

      case "list": {
        const ListTag = block.ordered ? "ol" : "ul";
        const hasTasks = !block.ordered && block.items.some((item) => typeof item.checked === "boolean");
        return (
          <ListTag
            key={key}
            start={block.ordered && block.start !== 1 ? block.start : undefined}
            className={cn(
              "space-y-1.5 text-[14px] leading-7 text-foreground/90",
              block.ordered ? "list-decimal pl-5" : hasTasks ? "list-none pl-0" : "list-disc pl-5",
            )}
          >
            {block.items.map((item, itemIndex) => (
              <li key={`${key}-li-${itemIndex}`} className="break-words">
                {typeof item.checked === "boolean" ? (
                  <div className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 inline-flex size-4 shrink-0 items-center justify-center rounded border text-[10px] font-semibold",
                        item.checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-card text-transparent",
                      )}
                    >
                      ✓
                    </span>
                    <span className={cn(item.checked && "text-muted-foreground line-through")}>
                      {renderMultilineInline(item.text, `${key}-li-${itemIndex}`)}
                    </span>
                  </div>
                ) : (
                  <span>{renderMultilineInline(item.text, `${key}-li-${itemIndex}`)}</span>
                )}
                {item.children.length > 0 ? (
                  <div className="mt-1.5 space-y-2 pl-3">{renderBlocks(item.children, `${key}-sub-${itemIndex}`)}</div>
                ) : null}
              </li>
            ))}
          </ListTag>
        );
      }

      case "table":
        return (
          <div key={key} className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-secondary/75">
                  {block.headers.map((header, colIndex) => (
                    <th
                      key={`${key}-th-${colIndex}`}
                      className={cn(
                        "px-3 py-2 font-semibold text-foreground",
                        alignClass(block.alignments[colIndex] ?? null),
                      )}
                    >
                      {renderInline(header, `${key}-th-${colIndex}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={`${key}-tr-${rowIndex}`} className="border-b border-border/70 last:border-b-0">
                    {row.map((cell, colIndex) => (
                      <td
                        key={`${key}-td-${rowIndex}-${colIndex}`}
                        className={cn(
                          "px-3 py-2 text-foreground/90",
                          alignClass(block.alignments[colIndex] ?? null),
                        )}
                      >
                        {renderInline(cell, `${key}-td-${rowIndex}-${colIndex}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

export function MarkdownContent({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const blocks = parseBlocks(content || "");

  if (blocks.length === 0) {
    return null;
  }

  return <div className={cn("space-y-3", className)}>{renderBlocks(blocks, "md")}</div>;
}
