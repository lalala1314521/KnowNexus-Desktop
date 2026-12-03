import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { CheckCircle2, FileUp, FolderOpen, Globe, Loader2, Sparkles, Type, Video } from "lucide-react";
import { api } from "../../../api";
import { useInvalidateWorkspace } from "../../api/queries";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { FieldLabel, Input, Textarea } from "../../components/ui/Input";
import { CompactSelect, type SelectOption } from "../../components/ui/Select";
import { Switch } from "../../components/ui/Switch";
import { AnimatedTabs, type AnimatedTabItem } from "../../components/ui/Tabs";
import { cn } from "../../lib/cn";
import { desktopBridge, isTauriDesktop } from "../../lib/desktopBridge";
import { errorMessage, formatBytes } from "../../lib/format";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore } from "../../stores/uiStore";

type ImportTab = "file" | "paste" | "url" | "video" | "vault";
type GenDepth = "overview" | "standard" | "deep";

type VaultReport = {
  imported: number;
  duplicate_skipped: number;
  files_found: number;
  errors: string[];
};

type VideoPreview = {
  title: string;
  content: string;
  charCount: number;
  excerpt: string;
};

type RecentImportItem = {
  title: string;
  kind: ImportTab;
  time: string;
  ok: boolean;
  error?: string;
};

const RECENT_IMPORTS_KEY = "nexus-v2:recent-imports";

const DEPTH_OPTIONS: ReadonlyArray<SelectOption<GenDepth>> = [
  { value: "overview", label: "精简（快且省 Token）" },
  { value: "standard", label: "标准（均衡）" },
  { value: "deep", label: "深入（深度推理）" },
];

function readRecentImports(): RecentImportItem[] {
  try {
    const raw = window.localStorage.getItem(RECENT_IMPORTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentImportItem[]).slice(0, 10) : [];
  } catch {
    return [];
  }
}

function recordRecentImport(entry: Omit<RecentImportItem, "time">): RecentImportItem[] {
  const next: RecentImportItem[] = [
    {
      ...entry,
      time: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }),
    },
    ...readRecentImports(),
  ].slice(0, 10);
  try {
    window.localStorage.setItem(RECENT_IMPORTS_KEY, JSON.stringify(next));
  } catch {
    // Restricted storage is non-fatal.
  }
  return next;
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function ImportDialog() {
  const open = useUiStore((s) => s.importOpen);
  const setOpen = useUiStore((s) => s.setImportOpen);
  const droppedFile = useUiStore((s) => s.droppedFile);
  const setDroppedFile = useUiStore((s) => s.setDroppedFile);
  const pushToast = useUiStore((s) => s.pushToast);
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const invalidateWorkspace = useInvalidateWorkspace();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<ImportTab>("file");
  const [file, setFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [urlText, setUrlText] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoPreview, setVideoPreview] = useState<VideoPreview | null>(null);
  const [fetchingVideo, setFetchingVideo] = useState(false);
  const [vaultPath, setVaultPath] = useState("");
  const [vaultLimit, setVaultLimit] = useState("50");
  const [vaultResult, setVaultResult] = useState<VaultReport | null>(null);
  const [dragging, setDragging] = useState(false);
  const [recentImports, setRecentImports] = useState<RecentImportItem[]>(() => readRecentImports());

  const [autoGenerate, setAutoGenerate] = useState(true);
  const [learningGoal, setLearningGoal] = useState("理解核心主线与关键概念");
  const [depth, setDepth] = useState<GenDepth>("standard");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!droppedFile) return;
    setTab("file");
    setFile(droppedFile);
    setError("");
    setDroppedFile(null);
  }, [droppedFile, setDroppedFile]);

  const reset = () => {
    setFile(null);
    setPasteText("");
    setUrlText("");
    setVideoUrl("");
    setVideoPreview(null);
    setVaultResult(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const canSubmit =
    !submitting &&
    !fetchingVideo &&
    ((tab === "file" && Boolean(file)) ||
      (tab === "paste" && pasteText.trim().length > 0) ||
      (tab === "url" && isHttpUrl(urlText)) ||
      (tab === "video" && Boolean(videoPreview?.content.trim())) ||
      (tab === "vault" && vaultPath.trim().length > 0));

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.currentTarget.files?.[0] ?? null;
    setFile(next);
    setError("");
  };

  const onDragOver = (event: DragEvent<HTMLLabelElement>) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      setFile(dropped);
      setError("");
    }
  };

  const handlePickDirectory = async () => {
    try {
      const picked = await desktopBridge.fs.pickDirectory();
      if (picked) {
        setVaultPath(picked);
        setError("");
      }
    } catch (err) {
      setError(errorMessage(err, "无法打开系统目录选择器，请手动粘贴路径。"));
    }
  };

  const handleFetchVideoSubtitle = async () => {
    if (!isHttpUrl(videoUrl) || fetchingVideo) return;
    setFetchingVideo(true);
    setError("");
    setVideoPreview(null);
    try {
      const res = await api.videoSubtitle(videoUrl.trim());
      const content = (res.content || "").trim();
      if (!content) {
        throw new Error("未提取到可用字幕文本，请确认该视频包含公开字幕。");
      }
      const previewTitle =
        (typeof res.preview?.title === "string" && res.preview.title.trim()) ||
        (res.source_name || "").trim() ||
        videoUrl.trim().replace(/^https?:\/\//, "").slice(0, 48);
      setVideoPreview({
        title: previewTitle,
        content,
        charCount: content.length,
        excerpt: content.slice(0, 200),
      });
    } catch (err) {
      const msg = errorMessage(err, "获取视频字幕失败，请检查链接或网络环境。");
      setError(msg);
      setRecentImports(recordRecentImport({ title: videoUrl.trim().slice(0, 40), kind: "video", ok: false, error: msg }));
    } finally {
      setFetchingVideo(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setError("");
    setSubmitting(true);

    if (tab === "vault") {
      setVaultResult(null);
      try {
        const parsedLimit = Number.parseInt(vaultLimit, 10);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(500, parsedLimit) : undefined;
        const result = await api.importVault(vaultPath.trim(), limit);
        setVaultResult(result);
        setRecentImports(
          recordRecentImport({
            title: `${vaultPath.trim()} (+${result.imported})`,
            kind: "vault",
            ok: true,
          }),
        );
        invalidateWorkspace();
        pushToast({
          kind: "success",
          title: `目录导入完成：新增 ${result.imported} 份资料`,
          description: result.duplicate_skipped > 0 ? `已跳过 ${result.duplicate_skipped} 份重复文档` : undefined,
        });
      } catch (err) {
        const msg = errorMessage(err, "本地目录导入失败，请核对路径是否存在且可读");
        setError(msg);
        setRecentImports(recordRecentImport({ title: vaultPath.trim(), kind: "vault", ok: false, error: msg }));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const payload =
      tab === "file" && file
        ? { file }
        : tab === "paste"
          ? { text: pasteText.trim() }
          : tab === "video" && videoPreview
            ? { text: `# ${videoPreview.title}\n\n来源：${videoUrl.trim()}\n\n${videoPreview.content}` }
            : { url: urlText.trim() };

    const draftTitle =
      tab === "file" && file
        ? file.name
        : tab === "url"
          ? urlText.trim().replace(/^https?:\/\//, "").slice(0, 48)
          : tab === "video" && videoPreview
            ? videoPreview.title
            : pasteText.trim().split(/\r?\n/)[0].slice(0, 42) || "粘贴文本";

    const taskId = `import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    try {
      const parsed = await api.parseSource(payload);
      if (parsed.parse_status === "failed" || parsed.parse_error) {
        const msg = parsed.parse_error || "资料解析失败，请检查文件或链接内容。";
        setError(msg);
        setRecentImports(recordRecentImport({ title: draftTitle, kind: tab, ok: false, error: msg }));
        setSubmitting(false);
        return;
      }

      const title = parsed.source_name || draftTitle;
      const sourceId = parsed.source_id;
      const versionId = parsed.version_id;
      setRecentImports(recordRecentImport({ title, kind: tab, ok: true }));
      invalidateWorkspace();

      if (autoGenerate && parsed.content?.trim()) {
        addTask({
          id: taskId,
          title,
          status: "generating",
          stage: "已解析入库，正在启动脉络生成…",
          progress: 12,
          sourceId,
          versionId,
        });
        reset();
        setOpen(false);
        setSubmitting(false);

        try {
          const job = await api.generateAsync(parsed.content, {
            learningGoal: learningGoal.trim() || "理解主线",
            generationDepth: depth,
            sourceId,
            sourceVersionId: versionId,
          });
          updateTask(taskId, {
            jobId: job.id,
            status: "generating",
            stage: "正在提取概念与关系…",
            progress: 20,
          });
        } catch (genErr) {
          updateTask(taskId, {
            status: "error",
            stage: "资料已入库，脉络生成失败",
            error: errorMessage(genErr, "生成脉络失败，请检查模型配置"),
          });
        }
      } else {
        addTask({
          id: taskId,
          title,
          status: "done",
          stage: "资料已入库并建立索引",
          progress: 100,
          sourceId,
          versionId,
        });
        pushToast({ kind: "success", title: `已导入「${title}」` });
        reset();
        setOpen(false);
        setSubmitting(false);
      }
    } catch (err) {
      const msg = errorMessage(err, "导入失败，请稍后重试");
      setError(msg);
      setRecentImports(recordRecentImport({ title: draftTitle, kind: tab, ok: false, error: msg }));
      setSubmitting(false);
    }
  };

  const tabItems = useMemo<ReadonlyArray<AnimatedTabItem<ImportTab>>>(
    () => [
      { value: "file", label: "上传文件", icon: <FileUp className="h-3.5 w-3.5" /> },
      { value: "paste", label: "粘贴正文", icon: <Type className="h-3.5 w-3.5" /> },
      { value: "url", label: "网页链接", icon: <Globe className="h-3.5 w-3.5" /> },
      { value: "video", label: "视频字幕", icon: <Video className="h-3.5 w-3.5" /> },
      { value: "vault", label: "本地目录", icon: <FolderOpen className="h-3.5 w-3.5" /> },
    ],
    [],
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting && !fetchingVideo) {
          setOpen(next);
          if (!next) {
            setError("");
            setVaultResult(null);
          }
        }
      }}
    >
      <DialogContent
        title="放入新资料"
        description="支持单份文件、正文粘贴、网页抓取、视频字幕提取，或批量导入本地 Markdown 文件夹。"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="overflow-x-auto">
            <AnimatedTabs<ImportTab>
              value={tab}
              onValueChange={(nextTab) => {
                setTab(nextTab);
                setError("");
                setVaultResult(null);
              }}
              items={tabItems}
              ariaLabel="导入方式"
              className="max-w-full"
            />
          </div>

          {tab === "file" ? (
            <label
              onDragOver={onDragOver}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-5 py-8 text-center cursor-pointer transition-colors",
                dragging
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]",
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.md,.markdown,.txt,.ipynb,.html,.htm,.srt,.vtt,.py,.js,.ts,.tsx,.jsx,.json,.yaml,.yml"
                onChange={onFileChange}
                className="sr-only"
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--ink-secondary)]">
                <FileUp className="h-5 w-5" />
              </div>
              {file ? (
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">{file.name}</p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                    {formatBytes(file.size)} · 点击可重新选择
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    点击选择文件，或拖拽到此处
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    支持 PDF（智能排版 + 原件双模）、DOCX、Markdown（含本地 LaTeX 公式）、HTML、Notebook、代码与字幕（最大 50 MB）
                  </p>
                </div>
              )}
            </label>
          ) : tab === "paste" ? (
            <div>
              <FieldLabel htmlFor="import-paste" hint={`${pasteText.length} 字`}>
                粘贴文章、笔记或摘录
              </FieldLabel>
              <Textarea
                id="import-paste"
                rows={7}
                placeholder="在此粘贴正文内容，支持 Markdown 标题结构…"
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setError("");
                }}
                autoFocus
              />
            </div>
          ) : tab === "url" ? (
            <div>
              <FieldLabel htmlFor="import-url" hint="支持公开 HTTP/HTTPS 网页">
                网页链接
              </FieldLabel>
              <Input
                id="import-url"
                type="url"
                placeholder="https://example.com/article"
                value={urlText}
                onChange={(e) => {
                  setUrlText(e.target.value);
                  setError("");
                }}
                autoFocus
              />
              {urlText.trim() && !isHttpUrl(urlText) ? (
                <p className="mt-1.5 text-xs text-[var(--warn)]">请输入以 http:// 或 https:// 开头的有效地址。</p>
              ) : null}
            </div>
          ) : tab === "video" ? (
            <div className="space-y-3">
              <div>
                <FieldLabel htmlFor="import-video-url" hint="先预览字幕再入库">
                  视频链接（YouTube / B 站 / 字幕直链）
                </FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="import-video-url"
                    type="url"
                    placeholder="https://www.bilibili.com/video/BV..."
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setVideoPreview(null);
                      setError("");
                    }}
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!isHttpUrl(videoUrl) || fetchingVideo}
                    onClick={() => void handleFetchVideoSubtitle()}
                  >
                    {fetchingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Video className="h-3.5 w-3.5" />}
                    {fetchingVideo ? "提取中…" : "预览字幕"}
                  </Button>
                </div>
              </div>
              {videoPreview ? (
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[var(--ink-primary)] truncate">{videoPreview.title}</p>
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                      共 {videoPreview.charCount} 字
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {videoPreview.excerpt}
                    {videoPreview.charCount > 200 ? "…" : ""}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <FieldLabel htmlFor="import-vault-path" hint="由本机服务端扫描并去重导入">
                  Obsidian Vault 或 Markdown 文件夹路径
                </FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="import-vault-path"
                    placeholder="例如：D:\Notes\MyVault"
                    value={vaultPath}
                    onChange={(e) => {
                      setVaultPath(e.target.value);
                      setError("");
                    }}
                    autoFocus
                  />
                  {isTauriDesktop() ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => void handlePickDirectory()}>
                      <FolderOpen className="h-3.5 w-3.5" />
                      选择文件夹…
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <FieldLabel htmlFor="import-vault-limit" hint="单次上限 500">
                    最多导入文档数
                  </FieldLabel>
                  <Input
                    id="import-vault-limit"
                    type="number"
                    min={1}
                    max={500}
                    value={vaultLimit}
                    onChange={(e) => setVaultLimit(e.target.value)}
                  />
                </div>
                <p className="text-xs text-[var(--ink-muted)] pb-2">
                  批量导入仅解析入库与建索引，不自动触发大量模型生成。
                </p>
              </div>

              {vaultResult ? (
                <div className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3.5 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-medium text-[var(--ok)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>目录扫描完成</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                      <p className="text-xs text-[var(--ink-muted)]">发现文件</p>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">{vaultResult.files_found}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                      <p className="text-xs text-[var(--ink-muted)]">成功导入</p>
                      <p className="text-sm font-semibold text-[var(--ok)]">{vaultResult.imported}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                      <p className="text-xs text-[var(--ink-muted)]">重复跳过</p>
                      <p className="text-sm font-semibold text-[var(--ink-secondary)]">
                        {vaultResult.duplicate_skipped}
                      </p>
                    </div>
                  </div>
                  {vaultResult.errors.length > 0 ? (
                    <details className="text-xs text-[var(--danger)]">
                      <summary className="cursor-pointer tabular-nums">
                        {vaultResult.errors.length} 个文件未能导入（点击查看）
                      </summary>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5 max-h-24 overflow-y-auto">
                        {vaultResult.errors.map((e, i) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}

          {tab !== "vault" ? (
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <label htmlFor="import-autogen" className="text-sm font-medium text-[var(--ink-primary)]">
                      导入后自动生成知识脉络
                    </label>
                    <p className="text-xs text-[var(--ink-muted)]">
                      关闭时仅入库并建立全文索引，可立即开始阅读与问答。
                    </p>
                  </div>
                </div>
                <Switch id="import-autogen" checked={autoGenerate} onCheckedChange={setAutoGenerate} />
              </div>

              {autoGenerate ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--border-default)]">
                  <div className="sm:col-span-2">
                    <FieldLabel htmlFor="import-goal" className="mb-1">
                      学习目标
                    </FieldLabel>
                    <Input
                      id="import-goal"
                      value={learningGoal}
                      onChange={(e) => setLearningGoal(e.target.value)}
                      placeholder="理解主线与关键机制"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <FieldLabel className="mb-1">提取深度</FieldLabel>
                    <CompactSelect<GenDepth>
                      value={depth}
                      onValueChange={setDepth}
                      options={DEPTH_OPTIONS}
                      ariaLabel="提取深度"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {recentImports.length > 0 ? (
            <details className="text-xs text-[var(--ink-muted)]">
              <summary className="cursor-pointer select-none hover:text-[var(--ink-primary)] tabular-nums">
                最近导入记录 ({recentImports.length})
              </summary>
              <ul className="mt-1.5 space-y-1 max-h-24 overflow-y-auto">
                {recentImports.map((rec, idx) => (
                  <li key={`${rec.time}-${idx}`} className="flex items-center justify-between gap-2">
                    <span className={cn("truncate", rec.ok ? "text-[var(--ink-secondary)]" : "text-[var(--danger)]")}>
                      {rec.ok ? "✓" : "✕"} {rec.title}
                      {rec.error ? `（${rec.error}）` : ""}
                    </span>
                    <span className="shrink-0 tabular-nums">{rec.time}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={submitting}>
              {vaultResult ? "完成" : "取消"}
            </Button>
            <Button variant="primary" type="submit" disabled={!canSubmit}>
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {submitting
                ? tab === "vault"
                  ? "正在扫描导入…"
                  : "正在解析入库…"
                : tab === "vault"
                  ? "开始批量导入"
                  : tab === "video"
                    ? "导入字幕为资料"
                    : autoGenerate
                      ? "导入并生成脉络"
                      : "立即导入"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
