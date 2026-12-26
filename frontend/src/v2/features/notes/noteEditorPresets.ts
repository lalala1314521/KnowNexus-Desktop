export type NotePaperFont = "sans" | "serif" | "kai" | "fangsong" | "humanist" | "mono";

const VALID_NOTE_PAPER_FONTS = new Set<string>([
  "sans",
  "serif",
  "kai",
  "fangsong",
  "humanist",
  "mono",
]);

function normalizeNotePaperFont(raw: unknown): NotePaperFont {
  if (typeof raw === "string" && VALID_NOTE_PAPER_FONTS.has(raw)) {
    return raw as NotePaperFont;
  }
  return "sans";
}
export type NotePaperTint = "default" | "sepia" | "bamboo";
export type NoteEditorModePref = "edit" | "split" | "preview";
export type NoteStudioViewPref = "studio" | "wall";

export type NotePaperPrefs = {
  font: NotePaperFont;
  fontSize: 14 | 15 | 17;
  lineHeight: 1.65 | 1.85 | 2.05;
  paper: NotePaperTint;
  showFormatBar: boolean;
  editorMode: NoteEditorModePref;
  studioView: NoteStudioViewPref;
  lastSelectedId: string | null;
};

export const DEFAULT_NOTE_PAPER_PREFS: NotePaperPrefs = {
  font: "sans",
  fontSize: 15,
  lineHeight: 1.85,
  paper: "default",
  showFormatBar: false,
  editorMode: "edit",
  studioView: "studio",
  lastSelectedId: null,
};

const NOTE_PAPER_PREFS_KEY = "nexus-v2-note-paper-prefs";

export function readNotePaperPrefs(): NotePaperPrefs {
  try {
    const raw = window.localStorage.getItem(NOTE_PAPER_PREFS_KEY);
    if (!raw) return DEFAULT_NOTE_PAPER_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotePaperPrefs>;
    return {
      font: normalizeNotePaperFont(parsed.font),
      fontSize: parsed.fontSize === 14 || parsed.fontSize === 17 ? parsed.fontSize : 15,
      lineHeight: parsed.lineHeight === 1.65 || parsed.lineHeight === 2.05 ? parsed.lineHeight : 1.85,
      paper: parsed.paper === "sepia" || parsed.paper === "bamboo" ? parsed.paper : "default",
      showFormatBar: Boolean(parsed.showFormatBar),
      editorMode:
        parsed.editorMode === "split" || parsed.editorMode === "preview"
          ? parsed.editorMode
          : "edit",
      studioView: parsed.studioView === "wall" ? "wall" : "studio",
      lastSelectedId:
        typeof parsed.lastSelectedId === "string" && parsed.lastSelectedId.trim()
          ? parsed.lastSelectedId.trim()
          : null,
    };
  } catch {
    return DEFAULT_NOTE_PAPER_PREFS;
  }
}

export function writeNotePaperPrefs(prefs: NotePaperPrefs): void {
  try {
    window.localStorage.setItem(NOTE_PAPER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function resolveNotePaperBackground(paper: NotePaperTint): string {
  if (paper === "sepia") return "color-mix(in srgb, #f5ebd6 68%, var(--bg-paper))";
  if (paper === "bamboo") return "color-mix(in srgb, #e3efe5 60%, var(--bg-paper))";
  return "var(--bg-paper)";
}

export type NoteTemplatePreset = {
  id: string;
  label: string;
  desc: string;
  suggestedTitle: string;
  body: string;
};

export const NOTE_TEMPLATE_PRESETS: readonly NoteTemplatePreset[] = [
  {
    id: "reading",
    label: "精读笔记",
    desc: "论点 · 概念 · 疑问 · 启发",
    suggestedTitle: "精读笔记",
    body: [
      "## 核心论点",
      "- ",
      "",
      "## 关键概念与证据",
      "- ",
      "",
      "## 疑问与批注",
      "- [ ] ",
      "",
      "## 行动与启发",
      "- ",
    ].join("\n"),
  },
  {
    id: "paper",
    label: "论文速读",
    desc: "问题 · 方法 · 结论 · 局限",
    suggestedTitle: "论文速读卡",
    body: [
      "## 研究问题",
      "- 本文试图解决什么核心问题？",
      "",
      "## 方法与框架",
      "- ",
      "",
      "## 实验与关键结论",
      "- ",
      "",
      "## 局限与关联文献",
      "- 关联资料：[[",
    ].join("\n"),
  },
  {
    id: "cornell",
    label: "康奈尔笔记",
    desc: "线索关键词 · 记录 · 总结",
    suggestedTitle: "康奈尔笔记",
    body: [
      "## 线索与关键词",
      "- ",
      "",
      "## 主体记录",
      "- ",
      "",
      "---",
      "",
      "## 底部总结（用 3 句话概括）",
      "1. ",
    ].join("\n"),
  },
  {
    id: "decision",
    label: "方案与决策",
    desc: "背景 · 对比表 · 结论",
    suggestedTitle: "方案决策备忘",
    body: [
      "## 背景与目标",
      "- ",
      "",
      "## 方案对比",
      "| 方案 | 优势 | 代价与风险 |",
      "| --- | --- | --- |",
      "| 方案 A |  |  |",
      "| 方案 B |  |  |",
      "",
      "## 最终结论",
      "- [ ] ",
    ].join("\n"),
  },
];

export function applyNoteTemplate(
  currentTitle: string,
  currentBody: string,
  template: NoteTemplatePreset,
): { title: string; body: string } {
  const trimmedTitle = currentTitle.trim();
  const nextTitle =
    !trimmedTitle || trimmedTitle === "未命名笔记" ? template.suggestedTitle : currentTitle;
  const trimmedBody = currentBody.trim();
  const nextBody = trimmedBody
    ? `${currentBody.replace(/\s+$/, "")}\n\n---\n\n${template.body}`
    : template.body;
  return { title: nextTitle, body: nextBody };
}

export function formatCurrentTimestamp(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export type SlashCommandTrigger = {
  start: number;
  end: number;
  query: string;
};

/**
 * Detect an open `/command` trigger at the cursor when `/` is at line start
 * or immediately preceded by whitespace (ignoring URLs like `https://` and HTML closing tags `</`).
 */
export function detectSlashCommandTrigger(
  text: string,
  caret: number,
): SlashCommandTrigger | null {
  if (caret <= 0 || caret > text.length) return null;
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const beforeCaret = text.slice(lineStart, caret);
  const match = /(?:^|\s)\/([^\s/]{0,24})$/.exec(beforeCaret);
  if (!match) return null;
  const slashOffset = beforeCaret.lastIndexOf("/");
  if (slashOffset < 0) return null;
  return {
    start: lineStart + slashOffset,
    end: caret,
    query: match[1] ?? "",
  };
}

export type SlashCommandEntry = {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  category: "format" | "block" | "template" | "link";
};

export const SLASH_COMMAND_ITEMS: readonly SlashCommandEntry[] = [
  { id: "h1", label: "一级标题", hint: "# 标题", keywords: "h1 title heading 标题 一级", category: "format" },
  { id: "h2", label: "二级标题", hint: "## 小节", keywords: "h2 heading 标题 二级 小节", category: "format" },
  { id: "h3", label: "三级标题", hint: "### 子节", keywords: "h3 heading 标题 三级 子节", category: "format" },
  { id: "todo", label: "待办事项", hint: "- [ ] 任务", keywords: "todo task check 待办 任务 勾选", category: "format" },
  { id: "bullet", label: "无序列表", hint: "- 列表项", keywords: "list bullet ul 列表 无序", category: "format" },
  { id: "quote", label: "引用块", hint: "> 摘录", keywords: "quote blockquote 引用 摘录", category: "format" },
  { id: "codeblock", label: "代码块", hint: "``` code ```", keywords: "code block snippet 代码 代码块", category: "block" },
  { id: "math", label: "公式块", hint: "$$ LaTeX $$", keywords: "math latex formula 公式 数学", category: "block" },
  { id: "table", label: "Markdown 表格", hint: "3 列表格", keywords: "table grid 表格", category: "block" },
  { id: "hr", label: "分割线", hint: "---", keywords: "hr divider line 分割线 横线", category: "block" },
  { id: "timestamp", label: "当前时间", hint: "YYYY-MM-DD HH:mm", keywords: "time date now 时间 日期", category: "block" },
  { id: "wikilink", label: "插入双链", hint: "[[ 关联资料/概念", keywords: "link wiki embed 双链 引用 关联", category: "link" },
  ...NOTE_TEMPLATE_PRESETS.map((tpl) => ({
    id: `template:${tpl.id}`,
    label: `模板：${tpl.label}`,
    hint: tpl.desc,
    keywords: `template 模板 ${tpl.label} ${tpl.desc}`,
    category: "template" as const,
  })),
];

export function filterSlashCommands(query: string): SlashCommandEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...SLASH_COMMAND_ITEMS];
  return SLASH_COMMAND_ITEMS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.keywords.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q),
  );
}
