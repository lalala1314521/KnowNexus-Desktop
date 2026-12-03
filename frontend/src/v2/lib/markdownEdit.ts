/**
 * Pure Markdown editing primitives for the Notes Studio textarea (WP-11).
 * Zero DOM dependencies so every transform is directly unit-tested.
 */

export type EditResult = {
  text: string;
  selectionStart: number;
  selectionEnd: number;
};

function normalizeRange(text: string, start: number, end: number): [number, number] {
  const len = text.length;
  const a = Math.max(0, Math.min(len, Math.floor(start)));
  const b = Math.max(0, Math.min(len, Math.floor(end)));
  return a <= b ? [a, b] : [b, a];
}

export function wrapSelection(
  text: string,
  start: number,
  end: number,
  before: string,
  after: string = before,
): EditResult {
  const [s, e] = normalizeRange(text, start, end);
  const selected = text.slice(s, e);

  // Toggle off if already wrapped immediately outside the selection.
  if (
    s >= before.length &&
    e + after.length <= text.length &&
    text.slice(s - before.length, s) === before &&
    text.slice(e, e + after.length) === after
  ) {
    const nextText =
      text.slice(0, s - before.length) + selected + text.slice(e + after.length);
    return {
      text: nextText,
      selectionStart: s - before.length,
      selectionEnd: e - before.length,
    };
  }

  // Toggle off if the selection itself includes the wrapper markers.
  if (
    selected.length >= before.length + after.length &&
    selected.startsWith(before) &&
    selected.endsWith(after)
  ) {
    const inner = selected.slice(before.length, selected.length - after.length);
    const nextText = text.slice(0, s) + inner + text.slice(e);
    return {
      text: nextText,
      selectionStart: s,
      selectionEnd: s + inner.length,
    };
  }

  const nextText = text.slice(0, s) + before + selected + after + text.slice(e);
  return {
    text: nextText,
    selectionStart: s + before.length,
    selectionEnd: s + before.length + selected.length,
  };
}

function findLineBlock(text: string, start: number, end: number): { blockStart: number; blockEnd: number } {
  const [s, e] = normalizeRange(text, start, end);
  const prevNl = text.lastIndexOf("\n", Math.max(0, s - 1));
  const blockStart = s === 0 ? 0 : prevNl === -1 ? 0 : prevNl + 1;
  // If selection ends right at the start of a new line (after `\n`) and is non-empty, keep previous line as last.
  const effectiveEnd = e > s && text[e - 1] === "\n" ? e - 1 : e;
  const nextNl = text.indexOf("\n", effectiveEnd);
  const blockEnd = nextNl === -1 ? text.length : nextNl;
  return { blockStart, blockEnd };
}

export function toggleLinePrefix(
  text: string,
  start: number,
  end: number,
  prefix: string,
): EditResult {
  const [s, e] = normalizeRange(text, start, end);
  const { blockStart, blockEnd } = findLineBlock(text, s, e);
  const block = text.slice(blockStart, blockEnd);
  const lines = block.split("\n");

  const isHeading = /^#{1,6}\s$/.test(prefix);
  const isOrdered = prefix === "1. ";

  const allMatch = lines.every((rawLine) => {
    const line = rawLine.replace(/\r$/, "");
    if (isOrdered) return /^\s*\d+\.\s/.test(line);
    return line.startsWith(prefix);
  });

  const nextLines = lines.map((rawLine, index) => {
    const hasCr = rawLine.endsWith("\r");
    const line = hasCr ? rawLine.slice(0, -1) : rawLine;
    let updated: string;

    if (allMatch) {
      if (isOrdered) {
        updated = line.replace(/^(\s*)\d+\.\s/, "$1");
      } else {
        updated = line.startsWith(prefix) ? line.slice(prefix.length) : line;
      }
    } else if (isHeading) {
      updated = `${prefix}${line.replace(/^#{1,6}\s+/, "")}`;
    } else if (isOrdered) {
      updated = `${index + 1}. ${line.replace(/^\s*(?:\d+\.\s|[-*+]\s)/, "")}`;
    } else {
      updated = `${prefix}${line}`;
    }

    return hasCr ? `${updated}\r` : updated;
  });

  const replaced = nextLines.join("\n");
  const nextText = text.slice(0, blockStart) + replaced + text.slice(blockEnd);
  const firstLineDelta = nextLines[0].length - lines[0].length;
  const totalDelta = replaced.length - block.length;
  const nextStart = Math.max(blockStart, s + firstLineDelta);
  const nextEnd = Math.max(nextStart, e + totalDelta);
  return { text: nextText, selectionStart: nextStart, selectionEnd: nextEnd };
}

export function continueList(text: string, caret: number): EditResult | null {
  const pos = Math.max(0, Math.min(text.length, Math.floor(caret)));
  const prevNl = text.lastIndexOf("\n", Math.max(0, pos - 1));
  const lineStart = pos === 0 ? 0 : prevNl === -1 ? 0 : prevNl + 1;
  const nextNl = text.indexOf("\n", pos);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  const rawLineBeforeCaret = text.slice(lineStart, pos);
  const crlf = text.slice(Math.max(0, lineEnd - 1), lineEnd) === "\r" || text.includes("\r\n");
  const eol = crlf ? "\r\n" : "\n";

  // Task list: `- [ ] item` or `- [x] item`
  const taskMatch = rawLineBeforeCaret.match(/^(\s*[-*+]\s+\[[ xX]\]\s+)(.*)$/);
  if (taskMatch) {
    const [, marker, rest] = taskMatch;
    if (rest.trim() === "" && text.slice(pos, lineEnd).replace(/\r$/, "").trim() === "") {
      const nextText = text.slice(0, lineStart) + text.slice(pos);
      return { text: nextText, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const nextMarker = marker.replace(/\[[xX]\]/, "[ ]");
    const insert = `${eol}${nextMarker}`;
    const nextText = text.slice(0, pos) + insert + text.slice(pos);
    const nextCaret = pos + insert.length;
    return { text: nextText, selectionStart: nextCaret, selectionEnd: nextCaret };
  }

  // Ordered list: `1. item`
  const orderedMatch = rawLineBeforeCaret.match(/^(\s*)(\d+)(\.\s+)(.*)$/);
  if (orderedMatch) {
    const [, indent, numStr, sep, rest] = orderedMatch;
    if (rest.trim() === "" && text.slice(pos, lineEnd).replace(/\r$/, "").trim() === "") {
      const nextText = text.slice(0, lineStart) + text.slice(pos);
      return { text: nextText, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const nextNum = Number.parseInt(numStr, 10) + 1;
    const insert = `${eol}${indent}${nextNum}${sep}`;
    const nextText = text.slice(0, pos) + insert + text.slice(pos);
    const nextCaret = pos + insert.length;
    return { text: nextText, selectionStart: nextCaret, selectionEnd: nextCaret };
  }

  // Unordered list: `- item`, `* item`, `+ item`
  const bulletMatch = rawLineBeforeCaret.match(/^(\s*[-*+]\s+)(.*)$/);
  if (bulletMatch) {
    const [, marker, rest] = bulletMatch;
    if (rest.trim() === "" && text.slice(pos, lineEnd).replace(/\r$/, "").trim() === "") {
      const nextText = text.slice(0, lineStart) + text.slice(pos);
      return { text: nextText, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insert = `${eol}${marker}`;
    const nextText = text.slice(0, pos) + insert + text.slice(pos);
    const nextCaret = pos + insert.length;
    return { text: nextText, selectionStart: nextCaret, selectionEnd: nextCaret };
  }

  // Blockquote: `> text`
  const quoteMatch = rawLineBeforeCaret.match(/^(\s*>\s+)(.*)$/);
  if (quoteMatch) {
    const [, marker, rest] = quoteMatch;
    if (rest.trim() === "" && text.slice(pos, lineEnd).replace(/\r$/, "").trim() === "") {
      const nextText = text.slice(0, lineStart) + text.slice(pos);
      return { text: nextText, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insert = `${eol}${marker}`;
    const nextText = text.slice(0, pos) + insert + text.slice(pos);
    const nextCaret = pos + insert.length;
    return { text: nextText, selectionStart: nextCaret, selectionEnd: nextCaret };
  }

  return null;
}

export function indentLines(
  text: string,
  start: number,
  end: number,
  delta: 1 | -1,
): EditResult {
  const [s, e] = normalizeRange(text, start, end);
  // Single caret Tab without multi-line selection inserts 2 spaces directly when indenting.
  if (delta === 1 && s === e) {
    const nextText = text.slice(0, s) + "  " + text.slice(e);
    return { text: nextText, selectionStart: s + 2, selectionEnd: s + 2 };
  }

  const { blockStart, blockEnd } = findLineBlock(text, s, e);
  const block = text.slice(blockStart, blockEnd);
  const lines = block.split("\n");

  let firstDelta = 0;
  let totalDelta = 0;
  const nextLines = lines.map((rawLine, idx) => {
    const hasCr = rawLine.endsWith("\r");
    const line = hasCr ? rawLine.slice(0, -1) : rawLine;
    let updated = line;
    if (delta === 1) {
      updated = `  ${line}`;
    } else if (line.startsWith("  ")) {
      updated = line.slice(2);
    } else if (line.startsWith("\t") || line.startsWith(" ")) {
      updated = line.slice(1);
    }
    const diff = updated.length - line.length;
    if (idx === 0) firstDelta = diff;
    totalDelta += diff;
    return hasCr ? `${updated}\r` : updated;
  });

  const replaced = nextLines.join("\n");
  const nextText = text.slice(0, blockStart) + replaced + text.slice(blockEnd);
  const nextStart = Math.max(blockStart, s + firstDelta);
  const nextEnd = Math.max(nextStart, e + totalDelta);
  return { text: nextText, selectionStart: nextStart, selectionEnd: nextEnd };
}

export function autoLinkPaste(selectedText: string, clipboardText: string): string | null {
  if (!selectedText || !selectedText.trim()) return null;
  const cleanUrl = (clipboardText || "").trim();
  if (!cleanUrl || /\s/.test(cleanUrl)) return null;
  try {
    const parsed = new URL(cleanUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }
  return `[${selectedText}](${cleanUrl})`;
}
