import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { CheckCircle2, FileUp, FolderOpen, Globe, Loader2, Sparkles, Type, Video, X } from "lucide-react";
import { api } from "../../../api";
import { readerIndexState } from "../../lib/sourceRevision";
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
import { prefersReducedMotion } from "../../lib/motion";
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

type BatchFileReport = {
  total: number;
  imported: number;
  failed: number;
  errors: string[];
};

type BatchProgress = {
  current: number;
  total: number;
  fileName: string;
};

const SUPPORTED_FILE_ACCEPT =
  ".pdf,.docx,.md,.markdown,.txt,.rst,.ipynb,.html,.htm,.srt,.vtt,.py,.js,.ts,.tsx,.jsx,.java,.cpp,.c,.h,.css,.xml,.json,.yaml,.yml,.sql,.sh";

function fileKey(f: File): string {
  return `${f.name}::${f.size}::${f.lastModified}`;
}

function mergeFileList(prev: File[], incoming: File[]): File[] {
  const seen = new Set(prev.map(fileKey));
  const next = [...prev];
  for (const item of incoming) {
    const key = fileKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      next.push(item);
    }
  }
  return next;
}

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
const IMPORT_PREFS_KEY = "nexus-v2:import-prefs";

type ImportPrefs = {
  autoGenerate: boolean;
  learningGoal: string;
  depth: GenDepth;
};

function readImportPrefs(): ImportPrefs {
  try {
    const raw = window.localStorage.getItem(IMPORT_PREFS_KEY);
    if (!raw) {
      return { autoGenerate: true, learningGoal: "理解核心主线与关键概念", depth: "standard" };
    }
    const parsed = JSON.parse(raw) as Partial<ImportPrefs>;
    const depth: GenDepth =
      parsed.depth === "overview" || parsed.depth === "deep" ? parsed.depth : "standard";
    return {
      autoGenerate: typeof parsed.autoGenerate === "boolean" ? parsed.autoGenerate : true,
      learningGoal:
        typeof parsed.learningGoal === "string" && parsed.learningGoal.trim()
          ? parsed.learningGoal
          : "理解核心主线与关键概念",
      depth,
    };
  } catch {
    return { autoGenerate: true, learningGoal: "理解核心主线与关键概念", depth: "standard" };
  }
}

function writeImportPrefs(prefs: ImportPrefs): void {
  try {
    window.localStorage.setItem(IMPORT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Restricted storage is non-fatal.
  }
}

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
  const droppedFiles = useUiStore((s) => s.droppedFiles);
  const setDroppedFiles = useUiStore((s) => s.setDroppedFiles);
  const pushToast = useUiStore((s) => s.pushToast);
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const invalidateWorkspace = useInvalidateWorkspace();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bodyMeasureEl, setBodyMeasureEl] = useState<HTMLDivElement | null>(null);
  const [bodyHeight, setBodyHeight] = useState<number | null>(null);
  const [heightAnimated, setHeightAnimated] = useState(false);
  const [tab, setTab] = useState<ImportTab>("file");
  const [files, setFiles] = useState<File[]>([]);
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null);
  const [batchResult, setBatchResult] = useState<BatchFileReport | null>(null);
  const [pasteTitle, setPasteTitle] = useState("");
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

  const initialPrefs = useMemo(() => readImportPrefs(), []);
  const [autoGenerate, setAutoGenerate] = useState(initialPrefs.autoGenerate);
  const [learningGoal, setLearningGoal] = useState(initialPrefs.learningGoal);
  const [depth, setDepth] = useState<GenDepth>(initialPrefs.depth);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    writeImportPrefs({ autoGenerate, learningGoal, depth });
  }, [autoGenerate, learningGoal, depth]);

  useEffect(() => {
    if (droppedFiles.length === 0) return;
    setTab("file");
    setFiles((prev) => mergeFileList(prev, droppedFiles));
    setBatchResult(null);
    setError("");
    setDroppedFiles([]);
  }, [droppedFiles, setDroppedFiles]);

  useLayoutEffect(() => {
    if (!open || !bodyMeasureEl) {
      if (!open) {
        setBodyHeight(null);
        setHeightAnimated(false);
      }
      return;
    }
    const measure = () => {
      const next = Math.ceil(Math.max(bodyMeasureEl.scrollHeight, bodyMeasureEl.getBoundingClientRect().height));
      if (next > 0) setBodyHeight(next);
    };
    measure();
    const raf = window.requestAnimationFrame(() => {
      measure();
      setHeightAnimated(true);
    });
    if (typeof ResizeObserver === "undefined") {
      return () => window.cancelAnimationFrame(raf);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(bodyMeasureEl);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [open, bodyMeasureEl]);

  const reset = () => {
    setFiles([]);
    setBatchProgress(null);
    setBatchResult(null);
    setPasteTitle("");
    setPasteText("");
    setUrlText("");
    setVideoUrl("");
    setVideoPreview(null);
    setVaultResult(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const isMultiFileBatch = tab === "file" && files.length > 1;
  const singleFile = files.length === 1 ? files[0] : null;

  const canSubmit =
    !submitting &&
    !fetchingVideo &&
    ((tab === "file" && files.length > 0) ||
      (tab === "paste" && pasteText.trim().length > 0) ||
      (tab === "url" && isHttpUrl(urlText)) ||
      (tab === "video" && Boolean(videoPreview?.content.trim())) ||
      (tab === "vault" && vaultPath.trim().length > 0));

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.currentTarget.files ?? []);
    if (picked.length > 0) {
      setFiles((prev) => (prev.length > 0 ? mergeFileList(prev, picked) : picked));
      setBatchResult(null);
      setError("");
    }
    event.currentTarget.value = "";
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
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      setFiles((prev) => mergeFileList(prev, dropped));
      setBatchResult(null);
      setError("");
    }
  };

  const removeQueuedFile = (target: File) => {
    const targetKey = fileKey(target);
    setFiles((prev) => prev.filter((item) => fileKey(item) !== targetKey));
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
        desktopBridge.window.emitStateSync("sources");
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

    if (tab === "file" && files.length > 1) {
      setBatchResult(null);
      const queue = [...files];
      let importedCount = 0;
      let unindexedCount = 0;
      const errors: string[] = [];

      for (let idx = 0; idx < queue.length; idx += 1) {
        const current = queue[idx];
        setBatchProgress({ current: idx + 1, total: queue.length, fileName: current.name });
        try {
          const parsed = await api.parseSource({ file: current });
          if (parsed.parse_status === "failed" || parsed.parse_error) {
            const msg = parsed.parse_error || "解析失败";
            errors.push(`${current.name}: ${msg}`);
            setRecentImports(recordRecentImport({ title: current.name, kind: "file", ok: false, error: msg }));
          } else {
            importedCount += 1;
            if (!parsed.index_state?.active_matches_current) unindexedCount += 1;
            const title = parsed.source_name || current.name;
            setRecentImports(recordRecentImport({ title, kind: "file", ok: true }));
          }
        } catch (err) {
          const msg = errorMessage(err, "上传失败");
          errors.push(`${current.name}: ${msg}`);
          setRecentImports(recordRecentImport({ title: current.name, kind: "file", ok: false, error: msg }));
        }
      }

      setBatchProgress(null);
      setBatchResult({
        total: queue.length,
        imported: importedCount,
        failed: errors.length,
        errors,
      });
      setFiles([]);
      invalidateWorkspace();
      if (importedCount) desktopBridge.window.emitStateSync("sources");
      pushToast({
        kind: importedCount === 0 ? "error" : unindexedCount ? "info" : "success",
        title: `批量导入完成：成功 ${importedCount} / ${queue.length} 份`,
        description: [
          errors.length ? `${errors.length} 份未能导入，可在弹窗中查看详情。` : "",
          unindexedCount ? `${unindexedCount} 份已保存，全文索引待完成，可在阅读器重建。` : "",
        ].join("") || undefined,
      });
      setSubmitting(false);
      return;
    }

    const payload =
      tab === "file" && singleFile
        ? { file: singleFile }
        : tab === "paste"
          ? {
              text: pasteText.trim(),
              ...(pasteTitle.trim() ? { title: pasteTitle.trim() } : {}),
            }
          : tab === "video" && videoPreview
            ? {
                text: `# ${videoPreview.title}\n\n来源：${videoUrl.trim()}\n\n${videoPreview.content}`,
                title: videoPreview.title,
              }
            : { url: urlText.trim() };

    const draftTitle =
      tab === "file" && singleFile
        ? singleFile.name
        : tab === "url"
          ? urlText.trim().replace(/^https?:\/\//, "").slice(0, 48)
          : tab === "video" && videoPreview
            ? videoPreview.title
            : pasteTitle.trim() ||
              pasteText.trim().split(/\r?\n/)[0].replace(/^#+\s*/, "").slice(0, 42) ||
              "粘贴文本";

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
      desktopBridge.window.emitStateSync("sources", sourceId);
      const indexInfo = parsed.index_state ? readerIndexState(parsed.index_state) : null;

      if (autoGenerate && parsed.content?.trim()) {
        if (indexInfo && !parsed.index_state?.active_matches_current) {
          pushToast({ kind: "info", title: "资料已保存", description: indexInfo.description });
        }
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
          stage: indexInfo ? `资料已入库，${indexInfo.label}` : "资料已入库，索引状态待核对",
          progress: 100,
          sourceId,
          versionId,
        });
        pushToast({
          kind: parsed.index_state?.active_matches_current ? "success" : "info",
          title: `已导入「${title}」`,
          description: indexInfo?.description ?? "可在阅读器核对索引状态。",
        });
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
            setBatchResult(null);
          }
        }
      }}
    >
      <DialogContent
        title="放入新资料"
        description="支持单份或多份文件上传、正文粘贴、网页抓取、视频字幕提取，或扫描本地文件夹批量导入 PDF / DOCX / Markdown / TXT / HTML / 代码等资料。"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="overflow-x-auto">
            <AnimatedTabs<ImportTab>
              value={tab}
              onValueChange={(nextTab) => {
                setTab(nextTab);
                setError("");
                setVaultResult(null);
                setBatchResult(null);
              }}
              items={tabItems}
              ariaLabel="导入方式"
              className="max-w-full"
            />
          </div>

          <div
            className="overflow-hidden -mx-1 px-1"
            style={{
              height: bodyHeight !== null ? `${bodyHeight}px` : undefined,
              transition:
                heightAnimated && !prefersReducedMotion()
                  ? "height 240ms cubic-bezier(0.22, 1, 0.36, 1)"
                  : "none",
            }}
          >
            <div ref={setBodyMeasureEl} className="space-y-4 py-0.5">
              <div key={tab} className="v2-tab-panel-enter">
          {tab === "file" ? (
            <div className="space-y-3">
              <label
                onDragOver={onDragOver}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-5 py-7 text-center cursor-pointer transition-colors",
                  dragging
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={SUPPORTED_FILE_ACCEPT}
                  onChange={onFileChange}
                  className="sr-only"
                />
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--ink-secondary)]">
                  <FileUp className="h-5 w-5" />
                </div>
                {singleFile ? (
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-primary)]">{singleFile.name}</p>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                      {formatBytes(singleFile.size)} · 点击可追加更多文件或拖拽替换
                    </p>
                  </div>
                ) : files.length > 1 ? (
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-primary)] tabular-nums">
                      已选择 {files.length} 份文件
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      点击可继续添加更多文件，支持混合多种格式批量解析入库
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      点击选择单份或多份文件，或拖拽到此处
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      支持 PDF（智能排版 + 原件双模）、DOCX、Markdown（含本地 LaTeX 公式）、TXT、HTML、Notebook、代码与字幕（单文件最大 50 MB）
                    </p>
                  </div>
                )}
              </label>

              {files.length > 0 ? (
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-xs text-[var(--ink-muted)]">
                    <span className="tabular-nums">待导入队列（{files.length}）</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setFiles([])}
                      className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors disabled:opacity-50"
                    >
                      清空列表
                    </button>
                  </div>
                  <ul className="max-h-32 overflow-y-auto space-y-1">
                    {files.map((item) => (
                      <li
                        key={fileKey(item)}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs border border-[var(--border-default)]"
                      >
                        <span className="truncate text-[var(--ink-primary)] font-medium">{item.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[var(--ink-muted)] tabular-nums">{formatBytes(item.size)}</span>
                          <button
                            type="button"
                            disabled={submitting}
                            aria-label={`移除 ${item.name}`}
                            onClick={() => removeQueuedFile(item)}
                            className="h-5 w-5 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {isMultiFileBatch ? (
                    <p className="px-1 text-xs text-[var(--ink-muted)]">
                      批量上传将直接解析入库并建立全文索引，避免一次触发大量模型生成。
                    </p>
                  ) : null}
                </div>
              ) : null}

              {batchProgress ? (
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-[var(--ink-primary)] font-medium">
                      正在导入：{batchProgress.fileName}
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--accent)] font-medium">
                      {batchProgress.current} / {batchProgress.total}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${Math.round((batchProgress.current / batchProgress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {batchResult ? (
                <div className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3.5 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-medium text-[var(--ok)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>批量上传完成</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                      <p className="text-xs text-[var(--ink-muted)]">总文件数</p>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">{batchResult.total}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                      <p className="text-xs text-[var(--ink-muted)]">成功入库</p>
                      <p className="text-sm font-semibold text-[var(--ok)]">{batchResult.imported}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                      <p className="text-xs text-[var(--ink-muted)]">未能导入</p>
                      <p className="text-sm font-semibold text-[var(--danger)]">{batchResult.failed}</p>
                    </div>
                  </div>
                  {batchResult.errors.length > 0 ? (
                    <details className="text-xs text-[var(--danger)]">
                      <summary className="cursor-pointer tabular-nums">
                        {batchResult.errors.length} 个文件未能导入（点击查看）
                      </summary>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5 max-h-24 overflow-y-auto">
                        {batchResult.errors.map((e, i) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : tab === "paste" ? (
            <div className="space-y-3">
              <div>
                <FieldLabel htmlFor="import-paste-title" hint="可选">
                  资料标题
                </FieldLabel>
                <Input
                  id="import-paste-title"
                  placeholder="留空将自动从正文首行提炼标题"
                  value={pasteTitle}
                  onChange={(e) => {
                    setPasteTitle(e.target.value);
                    setError("");
                  }}
                />
              </div>
              <div>
                <FieldLabel htmlFor="import-paste" hint={`${pasteText.length} 字`}>
                  粘贴文章、笔记或摘录
                </FieldLabel>
                <Textarea
                  id="import-paste"
                  rows={6}
                  placeholder="在此粘贴正文内容，支持 Markdown 标题结构…"
                  value={pasteText}
                  onChange={(e) => {
                    setPasteText(e.target.value);
                    setError("");
                  }}
                  autoFocus
                />
              </div>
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
                <FieldLabel htmlFor="import-vault-path" hint="自动识别 PDF / DOCX / Markdown / TXT / HTML / 代码等">
                  本地资料文件夹路径
                </FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="import-vault-path"
                    placeholder="例如：D:\Documents\Papers"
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
                <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                  递归扫描目录内受支持的文档（PDF、DOCX、Markdown、TXT、HTML、Notebook、字幕与常见代码），自动跳过隐藏目录与重复内容。
                </p>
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
              </div>

          {tab !== "vault" && !isMultiFileBatch ? (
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

            </div>
          </div>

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
              {vaultResult || batchResult ? "完成" : "取消"}
            </Button>
            <Button variant="primary" type="submit" disabled={!canSubmit}>
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {submitting
                ? tab === "vault"
                  ? "正在扫描导入…"
                  : batchProgress
                    ? `正在导入 (${batchProgress.current}/${batchProgress.total})…`
                    : "正在解析入库…"
                : tab === "vault"
                  ? "开始批量导入"
                  : isMultiFileBatch
                    ? `批量导入 ${files.length} 份文件`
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
