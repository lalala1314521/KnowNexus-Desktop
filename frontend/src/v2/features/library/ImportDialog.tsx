import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { CheckCircle2, FileUp, FolderOpen, Globe, Loader2, Sparkles, Type } from "lucide-react";
import { api } from "../../../api";
import { useInvalidateWorkspace } from "../../api/queries";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { FieldLabel, Input, Textarea } from "../../components/ui/Input";
import { Switch } from "../../components/ui/Switch";
import { cn } from "../../lib/cn";
import { errorMessage, formatBytes } from "../../lib/format";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore } from "../../stores/uiStore";

type ImportTab = "file" | "paste" | "url" | "vault";
type GenDepth = "overview" | "standard" | "deep";

type VaultReport = {
  imported: number;
  duplicate_skipped: number;
  files_found: number;
  errors: string[];
};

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
  const [vaultPath, setVaultPath] = useState("");
  const [vaultLimit, setVaultLimit] = useState("50");
  const [vaultResult, setVaultResult] = useState<VaultReport | null>(null);
  const [dragging, setDragging] = useState(false);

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
    setVaultResult(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const canSubmit =
    !submitting &&
    ((tab === "file" && Boolean(file)) ||
      (tab === "paste" && pasteText.trim().length > 0) ||
      (tab === "url" && isHttpUrl(urlText)) ||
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

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setError("");
    setSubmitting(true);

    // Local Obsidian Vault / Markdown Folder batch import
    if (tab === "vault") {
      setVaultResult(null);
      try {
        const parsedLimit = Number.parseInt(vaultLimit, 10);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(500, parsedLimit) : undefined;
        const result = await api.importVault(vaultPath.trim(), limit);
        setVaultResult(result);
        invalidateWorkspace();
        pushToast({
          kind: "success",
          title: `目录导入完成：新增 ${result.imported} 份资料`,
          description: result.duplicate_skipped > 0 ? `已跳过 ${result.duplicate_skipped} 份重复文档` : undefined,
        });
      } catch (err) {
        setError(errorMessage(err, "本地目录导入失败，请核对路径是否存在且可读"));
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
          : { url: urlText.trim() };

    const draftTitle =
      tab === "file" && file
        ? file.name
        : tab === "url"
          ? urlText.trim().replace(/^https?:\/\//, "").slice(0, 48)
          : pasteText.trim().split(/\r?\n/)[0].slice(0, 42) || "粘贴文本";

    const taskId = `import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    try {
      const parsed = await api.parseSource(payload);
      if (parsed.parse_status === "failed" || parsed.parse_error) {
        setError(parsed.parse_error || "资料解析失败，请检查文件或链接内容。");
        setSubmitting(false);
        return;
      }

      const title = parsed.source_name || draftTitle;
      const sourceId = parsed.source_id;
      const versionId = parsed.version_id;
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
      setError(errorMessage(err, "导入失败，请稍后重试"));
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: ImportTab; label: string; icon: typeof FileUp }> = [
    { id: "file", label: "上传文件", icon: FileUp },
    { id: "paste", label: "粘贴正文", icon: Type },
    { id: "url", label: "网页链接", icon: Globe },
    { id: "vault", label: "本地目录", icon: FolderOpen },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) {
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
        description="支持单份文件、正文粘贴、网页抓取，或批量导入本地 Obsidian / Markdown 笔记目录。"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="导入方式"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)]"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(item.id);
                    setError("");
                    setVaultResult(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 h-8 rounded-md text-xs font-medium transition-colors",
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panel */}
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
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {formatBytes(file.size)} · 点击可重新选择
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    点击选择文件，或拖拽到此处
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    支持 PDF（智能排版 + 原件双模）、DOCX（保留粗斜体/链接/表格）、Markdown（含本地 LaTeX 公式）、HTML、Notebook、代码与字幕（最大 50 MB）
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
          ) : (
            <div className="space-y-3">
              <div>
                <FieldLabel htmlFor="import-vault-path" hint="由本机服务端扫描并去重导入">
                  Obsidian Vault 或 Markdown 文件夹路径
                </FieldLabel>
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
                      <summary className="cursor-pointer">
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

          {/* Generation Options (Single-document modes only) */}
          {tab !== "vault" ? (
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 space-y-3">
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
                    <FieldLabel htmlFor="import-depth" className="mb-1">
                      提取深度
                    </FieldLabel>
                    <select
                      id="import-depth"
                      value={depth}
                      onChange={(e) => setDepth(e.target.value as GenDepth)}
                      className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] text-xs focus:border-[var(--accent)] focus:outline-none"
                    >
                      <option value="overview">精简（快且省 Token）</option>
                      <option value="standard">标准（均衡）</option>
                      <option value="deep">深入（深度推理）</option>
                    </select>
                  </div>
                </div>
              ) : null}
            </div>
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
