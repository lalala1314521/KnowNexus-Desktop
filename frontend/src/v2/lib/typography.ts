export type ReaderFont = "sans" | "serif" | "kai" | "fangsong" | "humanist" | "mono";

export type FontOptionMeta = {
  id: ReaderFont;
  label: string;
  shortLabel: string;
  sample: string;
  desc: string;
  className: string;
};

export const READER_FONT_OPTIONS: readonly FontOptionMeta[] = [
  {
    id: "sans",
    label: "现代黑体",
    shortLabel: "黑体",
    sample: "脉",
    desc: "清朗利落 · 论文与技术文档",
    className: "reader-font-sans",
  },
  {
    id: "serif",
    label: "典雅宋体",
    shortLabel: "宋体",
    sample: "书",
    desc: "刊物书卷 · 长文深度精读",
    className: "reader-font-serif",
  },
  {
    id: "kai",
    label: "书卷楷体",
    shortLabel: "楷体",
    sample: "墨",
    desc: "温润笔意 · 读书随笔与摘记",
    className: "reader-font-kai",
  },
  {
    id: "fangsong",
    label: "典藏仿宋",
    shortLabel: "仿宋",
    sample: "笺",
    desc: "清隽疏朗 · 经典典籍与法规",
    className: "reader-font-fangsong",
  },
  {
    id: "humanist",
    label: "人文等线",
    shortLabel: "人文",
    sample: "文",
    desc: "柔舒护眼 · 长时间轻盈研读",
    className: "reader-font-humanist",
  },
  {
    id: "mono",
    label: "科技等宽",
    shortLabel: "等宽",
    sample: "Ag",
    desc: "严谨对齐 · 源码分析与公式",
    className: "reader-font-mono",
  },
] as const;

const VALID_FONT_SET = new Set<string>(READER_FONT_OPTIONS.map((item) => item.id));

export function normalizeReaderFont(raw: unknown, fallback: ReaderFont = "sans"): ReaderFont {
  if (typeof raw === "string" && VALID_FONT_SET.has(raw)) {
    return raw as ReaderFont;
  }
  return fallback;
}

export function readerFontClass(font: ReaderFont | string | undefined): string {
  const normalized = normalizeReaderFont(font, "sans");
  if (normalized === "serif") return "reader-serif reader-font-serif";
  return `reader-font-${normalized}`;
}

export function getReaderFontMeta(font: ReaderFont | string | undefined): FontOptionMeta {
  const normalized = normalizeReaderFont(font, "sans");
  return READER_FONT_OPTIONS.find((item) => item.id === normalized) ?? READER_FONT_OPTIONS[0];
}
