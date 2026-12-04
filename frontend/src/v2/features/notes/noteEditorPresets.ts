export type NotePaperFont = "sans" | "serif";
export type NotePaperTint = "default" | "sepia" | "bamboo";

export type NotePaperPrefs = {
  font: NotePaperFont;
  fontSize: 14 | 15 | 17;
  lineHeight: 1.65 | 1.85 | 2.05;
  paper: NotePaperTint;
  showFormatBar: boolean;
};

export const DEFAULT_NOTE_PAPER_PREFS: NotePaperPrefs = {
  font: "sans",
  fontSize: 15,
  lineHeight: 1.85,
  paper: "default",
  showFormatBar: false,
};

const NOTE_PAPER_PREFS_KEY = "nexus-v2-note-paper-prefs";

export function readNotePaperPrefs(): NotePaperPrefs {
  try {
    const raw = window.localStorage.getItem(NOTE_PAPER_PREFS_KEY);
    if (!raw) return DEFAULT_NOTE_PAPER_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotePaperPrefs>;
    return {
      font: parsed.font === "serif" ? "serif" : "sans",
      fontSize: parsed.fontSize === 14 || parsed.fontSize === 17 ? parsed.fontSize : 15,
      lineHeight: parsed.lineHeight === 1.65 || parsed.lineHeight === 2.05 ? parsed.lineHeight : 1.85,
      paper: parsed.paper === "sepia" || parsed.paper === "bamboo" ? parsed.paper : "default",
      showFormatBar: Boolean(parsed.showFormatBar),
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
