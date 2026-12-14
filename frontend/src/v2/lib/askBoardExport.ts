export type AnswerBoardCard = {
  title: string;
  body: string;
};

export type AnswerBoardCardGroup = {
  center: AnswerBoardCard;
  points: AnswerBoardCard[];
};

export type BoardCardGroupSlot = {
  x: number;
  y: number;
  width: number;
};

export type BoardCardGroupLayout = {
  center: BoardCardGroupSlot;
  points: BoardCardGroupSlot[];
};

const MAX_CARD_BODY_CHARS = 180;
const MAX_CARD_TITLE_CHARS = 36;
const MIN_POINTS = 3;
const MAX_POINTS = 6;

/**
 * Strip inline citations (`[1]`, `[1, 2]`, `【1】`) and Markdown formatting noise
 * so whiteboard sticky cards stay crisp and immediately scannable.
 */
export function cleanAnswerMarkdownNoise(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/```[\s\S]*?```/g, (block) => {
      const inner = block.replace(/^```[^\n]*\n?/, "").replace(/```$/, "").trim();
      const firstLine = inner.split(/\r?\n/)[0]?.trim() ?? "";
      return firstLine ? ` ${firstLine.slice(0, 60)} ` : " ";
    })
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[\s*\d+(?:\s*[,，、\-–]\s*\d+)*\s*\]/g, "")
    .replace(/【\s*\d+(?:\s*[,，、\-–]\s*\d+)*\s*】/g, "")
    .replace(/^[\t ]{0,3}#{1,6}[\t ]+/gm, "")
    .replace(/^[\t ]{0,3}>[\t ]?/gm, "")
    .replace(/^\|?[\t :|-]+\|?$/gm, "")
    .replace(/\|/g, " ")
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/(^|[\s(（【「『“])\*+|\*+($|[\s.,;:!?。，；：！？)）】」』”])/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateClean(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  const slice = clean.slice(0, maxChars - 1);
  // Prefer stopping at a natural sentence boundary when reasonably close to maxChars.
  const minBoundary = Math.floor(maxChars * 0.65);
  let cut = -1;
  for (let i = slice.length - 1; i >= minBoundary; i -= 1) {
    if ("。！？；.!?;".includes(slice[i])) {
      cut = i + 1;
      break;
    }
  }
  if (cut > 0) return slice.slice(0, cut).trim();
  return `${slice.trimEnd()}…`;
}

function deriveCardTitle(text: string, fallback: string): string {
  const clean = cleanAnswerMarkdownNoise(text);
  if (!clean) return fallback;
  const firstClause = clean.split(/[。！？；.!?\n]/)[0]?.trim() || clean;
  return truncateClean(firstClause, MAX_CARD_TITLE_CHARS);
}

function splitLeadTitleAndBody(rawItem: string, fallbackTitle: string): AnswerBoardCard {
  const stripped = rawItem.replace(/^[\t ]*(?:[-*+•]|\d+[.)、])\s+/, "").trim();
  // Pattern 1: Bold lead-in like `**核心结论**：...` or `**核心结论** - ...`
  const boldMatch = stripped.match(/^\*\*([^*]{2,48})\*\*\s*(?:[:：\-—–·]\s*)?([\s\S]*)$/);
  if (boldMatch) {
    const title = truncateClean(cleanAnswerMarkdownNoise(boldMatch[1]), MAX_CARD_TITLE_CHARS);
    const rest = cleanAnswerMarkdownNoise(boldMatch[2]);
    return {
      title: title || fallbackTitle,
      body: truncateClean(rest || title, MAX_CARD_BODY_CHARS),
    };
  }

  const cleaned = cleanAnswerMarkdownNoise(stripped);
  // Pattern 2: Colon / dash lead-in like `优势分析：...`
  const colonMatch = cleaned.match(/^([^：:。！？!?]{2,26})[：:]\s*(.+)$/);
  if (colonMatch) {
    const title = truncateClean(colonMatch[1].trim(), MAX_CARD_TITLE_CHARS);
    const body = truncateClean(colonMatch[2].trim(), MAX_CARD_BODY_CHARS);
    if (title && body) {
      return { title, body };
    }
  }

  return {
    title: deriveCardTitle(cleaned, fallbackTitle),
    body: truncateClean(cleaned, MAX_CARD_BODY_CHARS),
  };
}

function extractHeadingSections(answer: string): AnswerBoardCard[] {
  const lines = answer.split(/\r?\n/);
  const cards: AnswerBoardCard[] = [];
  let inFence = false;
  let currentTitle = "";
  let currentLines: string[] = [];

  const flush = () => {
    const title = truncateClean(cleanAnswerMarkdownNoise(currentTitle), MAX_CARD_TITLE_CHARS);
    const body = truncateClean(cleanAnswerMarkdownNoise(currentLines.join("\n")), MAX_CARD_BODY_CHARS);
    if (title && (body.length >= 6 || title.length >= 4)) {
      cards.push({ title, body: body || title });
    }
    currentTitle = "";
    currentLines = [];
  };

  for (const line of lines) {
    if (/^[ \t]{0,3}(?:`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      if (currentTitle) currentLines.push(line);
      continue;
    }
    if (!inFence) {
      const heading = line.match(/^[ \t]{0,3}#{1,6}[ \t]+(.+)$/);
      if (heading) {
        if (currentTitle) flush();
        currentTitle = heading[1];
        continue;
      }
    }
    if (currentTitle) {
      currentLines.push(line);
    }
  }
  if (currentTitle) flush();
  return cards;
}

function extractListPoints(answer: string): AnswerBoardCard[] {
  const lines = answer.split(/\r?\n/);
  const rawItems: string[] = [];
  let inFence = false;
  let buffer = "";

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed) rawItems.push(trimmed);
    buffer = "";
  };

  for (const line of lines) {
    if (/^[ \t]{0,3}(?:`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      if (buffer) buffer += `\n${line}`;
      continue;
    }
    if (!inFence && /^[ \t]{0,2}(?:[-*+•]|\d+[.)、])[ \t]+/.test(line)) {
      flush();
      buffer = line.trim();
      continue;
    }
    if (buffer) {
      if (!line.trim() || (!inFence && /^[ \t]{0,3}#{1,6}[ \t]+/.test(line))) {
        flush();
      } else {
        buffer += ` ${line.trim()}`;
      }
    }
  }
  flush();

  const cards: AnswerBoardCard[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const card = splitLeadTitleAndBody(rawItems[i], `要点 ${i + 1}`);
    if (card.body.length >= 4) {
      cards.push(card);
    }
  }
  return cards;
}

function extractParagraphPoints(answer: string): AnswerBoardCard[] {
  const rawParas = answer
    .split(/\r?\n[ \t]*\r?\n+/)
    .map((p) => cleanAnswerMarkdownNoise(p))
    .filter((p) => p.length >= 10);

  // Drop short conversational filler openings when enough substantive paragraphs exist.
  const filtered =
    rawParas.length > MIN_POINTS && rawParas[0].length <= 36 && /如下|以下|总结|概括|可以|回答/.test(rawParas[0])
      ? rawParas.slice(1)
      : rawParas;

  if (filtered.length >= 2) {
    return filtered.slice(0, MAX_POINTS).map((p, idx) => splitLeadTitleAndBody(p, `要点 ${idx + 1}`));
  }

  // Single dense block: split by sentences into balanced 3~6 cards.
  const fullClean = cleanAnswerMarkdownNoise(answer);
  if (!fullClean) return [];
  const sentences = fullClean
    .split(/(?<=[。！？!?；;])\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  if (sentences.length <= 1) {
    return [{ title: deriveCardTitle(fullClean, "核心要点"), body: truncateClean(fullClean, MAX_CARD_BODY_CHARS) }];
  }

  const targetBuckets = Math.min(MAX_POINTS, Math.max(MIN_POINTS, Math.ceil(sentences.length / 2)));
  const perBucket = Math.max(1, Math.ceil(sentences.length / targetBuckets));
  const cards: AnswerBoardCard[] = [];
  for (let i = 0; i < sentences.length && cards.length < MAX_POINTS; i += perBucket) {
    const chunk = sentences.slice(i, i + perBucket).join(" ");
    if (!chunk.trim()) continue;
    cards.push(splitLeadTitleAndBody(chunk, `要点 ${cards.length + 1}`));
  }
  return cards;
}

function deduplicatePoints(cards: AnswerBoardCard[]): AnswerBoardCard[] {
  const seen = new Set<string>();
  const out: AnswerBoardCard[] = [];
  for (const card of cards) {
    const key = `${card.title.toLowerCase()}::${card.body.slice(0, 32).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: truncateClean(card.title, MAX_CARD_TITLE_CHARS),
      body: truncateClean(card.body, MAX_CARD_BODY_CHARS),
    });
    if (out.length >= MAX_POINTS) break;
  }
  return out;
}

/**
 * Parse an AI companion answer into 1 center theme card + 3~6 concise key-point cards
 * suitable for batch-creating a linked card cluster on the spatial whiteboard.
 */
export function extractAnswerKeyPoints(answer: string, question?: string): AnswerBoardCardGroup {
  const cleanAnswer = (answer || "").trim();
  const headingCards = extractHeadingSections(cleanAnswer);
  const listCards = extractListPoints(cleanAnswer);
  const paragraphCards = extractParagraphPoints(cleanAnswer);

  let chosen: AnswerBoardCard[];
  if (headingCards.length >= MIN_POINTS) {
    chosen = headingCards;
  } else if (listCards.length >= MIN_POINTS) {
    chosen = listCards;
  } else if (headingCards.length > 0 && listCards.length > headingCards.length) {
    chosen = listCards;
  } else if (headingCards.length > 0 && headingCards.length + listCards.length >= MIN_POINTS) {
    chosen = [...headingCards, ...listCards];
  } else if (paragraphCards.length >= MIN_POINTS) {
    chosen = paragraphCards;
  } else if (headingCards.length > 0) {
    chosen = headingCards;
  } else if (listCards.length > 0) {
    chosen = listCards;
  } else {
    chosen = paragraphCards;
  }

  const points = deduplicatePoints(chosen);
  const cleanQuestion = cleanAnswerMarkdownNoise(question || "");
  const centerTitle = cleanQuestion
    ? truncateClean(cleanQuestion, MAX_CARD_TITLE_CHARS)
    : points[0]?.title || "AI 伴读主题拆解";

  const leadParagraph = cleanAnswer
    .split(/\r?\n[ \t]*\r?\n+/)[0]
    ?.trim();
  const cleanLead = leadParagraph ? cleanAnswerMarkdownNoise(leadParagraph) : "";
  const summaryFallback =
    points.length > 0
      ? `共提炼 ${points.length} 项要点：${points.map((p) => p.title).join(" / ")}`
      : cleanAnswerMarkdownNoise(cleanAnswer) || "来自 AI 伴读回答拆解";

  const centerBody = truncateClean(
    cleanLead && cleanLead.length >= 16 && !/^#/.test(leadParagraph ?? "")
      ? cleanLead
      : summaryFallback,
    MAX_CARD_BODY_CHARS,
  );

  return {
    center: {
      title: centerTitle,
      body: centerBody,
    },
    points:
      points.length > 0
        ? points
        : [
            {
              title: "核心内容",
              body: truncateClean(cleanAnswerMarkdownNoise(cleanAnswer) || "暂无正文内容", MAX_CARD_BODY_CHARS),
            },
          ],
  };
}

/**
 * Compute clean, non-overlapping fan/grid coordinates for 1 center card + N point cards.
 */
export function computeBoardCardGroupLayout(
  pointCount: number,
  origin: { x: number; y: number } = { x: 80, y: 80 },
): BoardCardGroupLayout {
  const snap = (v: number) => Math.round(v / 8) * 8;
  const count = Math.max(0, pointCount);
  const centerWidth = 280;
  const pointWidth = 256;
  const colGap = 288;
  const rowGap = 208;

  const topRowCount = count <= 3 ? count : count === 4 ? 2 : 3;
  const totalSpan = Math.max(1, topRowCount) * colGap - (colGap - pointWidth);
  const centerX = snap(origin.x + Math.max(0, (totalSpan - centerWidth) / 2));
  const centerY = snap(origin.y);

  const points: BoardCardGroupSlot[] = [];
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / Math.max(1, topRowCount));
    const col = i % Math.max(1, topRowCount);
    const itemsInRow =
      row === 0 ? topRowCount : Math.min(topRowCount, count - row * topRowCount);
    const rowSpan = itemsInRow * colGap - (colGap - pointWidth);
    const rowOffsetX = Math.max(0, (totalSpan - rowSpan) / 2);
    // Subtle fan arc lift on outer columns of row 0 for a natural mind-board feel.
    const fanLift =
      row === 0 && itemsInRow >= 3 && (col === 0 || col === itemsInRow - 1) ? -16 : 0;
    points.push({
      x: snap(origin.x + rowOffsetX + col * colGap),
      y: snap(origin.y + 216 + row * rowGap + fanLift),
      width: pointWidth,
    });
  }

  return {
    center: { x: centerX, y: centerY, width: centerWidth },
    points,
  };
}
