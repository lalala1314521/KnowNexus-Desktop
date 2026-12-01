import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Monitor,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { api, ModelMutationOutcomeUnknownError } from "../../../api";
import type { ModelProfile, ModelProvider } from "../../../types";
import { queryKeys, useModelsQuery } from "../../api/queries";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { FieldLabel, Input } from "../../components/ui/Input";
import { Switch } from "../../components/ui/Switch";
import { cn } from "../../lib/cn";
import { desktopRuntimeLabel, isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { errorMessage } from "../../lib/format";
import { exportWorkspaceBundleJson, importWorkspaceBundleJson } from "../../lib/workspaceHydrator";
import { useUiStore, type ReaderPaper, type ThemePreference } from "../../stores/uiStore";

const PROVIDERS: Array<{ value: ModelProvider; label: string; defaultModel: string; hint: string }> = [
  { value: "deepseek", label: "DeepSeek", defaultModel: "deepseek-chat", hint: "DeepSeek 官方接口" },
  { value: "moonshot", label: "Moonshot / Kimi", defaultModel: "kimi-k3", hint: "月之暗面原生接口" },
  { value: "openai_compatible", label: "OpenAI 兼容接口", defaultModel: "gpt-4o-mini", hint: "需填写自定义 Base URL" },
];

function providerLabel(provider: ModelProvider): string {
  return PROVIDERS.find((p) => p.value === provider)?.label ?? provider;
}

type Draft = {
  label: string;
  provider: ModelProvider;
  model: string;
  endpointUrl: string;
  apiKey: string;
};

function emptyDraft(): Draft {
  return {
    label: "",
    provider: "deepseek",
    model: "deepseek-chat",
    endpointUrl: "",
    apiKey: "",
  };
}

export default function SettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch, isFetching } = useModelsQuery();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const readerPaper = useUiStore((s) => s.readerPaper);
  const setReaderPaper = useUiStore((s) => s.setReaderPaper);
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const setReducedMotion = useUiStore((s) => s.setReducedMotion);
  const pushToast = useUiStore((s) => s.pushToast);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ModelProfile | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [showKey, setShowKey] = useState(false);

  const [keyTarget, setKeyTarget] = useState<ModelProfile | null>(null);
  const [newApiKey, setNewApiKey] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<ModelProfile | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [formError, setFormError] = useState("");
  const [unknownWarning, setUnknownWarning] = useState("");
  const importBundleRef = useRef<HTMLInputElement | null>(null);

  const handleExportWorkspaceBundle = async () => {
    setMigrating(true);
    try {
      const json = await exportWorkspaceBundleJson();
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `knownexus-workspace-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      pushToast({ kind: "success", title: "已导出本地工作台状态包" });
    } catch (err) {
      pushToast({ kind: "error", title: "导出失败", description: errorMessage(err) });
    } finally {
      setMigrating(false);
    }
  };

  const handleImportWorkspaceBundle = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMigrating(true);
    try {
      const text = await file.text();
      const stats = await importWorkspaceBundleJson(text);
      const importedTotal = Object.values(stats).reduce((sum, v) => sum + (Number(v) || 0), 0);
      pushToast({
        kind: "success",
        title: "工作台状态已导入至本地数据库",
        description: `共导入 ${importedTotal} 条新增记录（已有记录自动去重）。`,
      });
    } catch (err) {
      pushToast({ kind: "error", title: "导入失败", description: errorMessage(err) });
    } finally {
      setMigrating(false);
    }
  };

  const profiles = data?.profiles ?? [];
  const activeId = data?.active_id ?? "";

  const refreshModels = async () => {
    setUnknownWarning("");
    await qc.invalidateQueries({ queryKey: queryKeys.models() });
    await refetch();
  };

  const openCreate = () => {
    setEditing(null);
    setDraft(emptyDraft());
    setShowKey(false);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (profile: ModelProfile) => {
    setEditing(profile);
    setDraft({
      label: profile.label,
      provider: profile.provider,
      model: profile.model,
      endpointUrl: profile.endpoint_url ?? "",
      apiKey: "",
    });
    setShowKey(false);
    setFormError("");
    setFormOpen(true);
  };

  const handleProviderChange = (provider: ModelProvider) => {
    const preset = PROVIDERS.find((p) => p.value === provider);
    const prevPreset = PROVIDERS.find((p) => p.value === draft.provider);
    setDraft((cur) => ({
      ...cur,
      provider,
      model: !cur.model.trim() || cur.model === prevPreset?.defaultModel ? (preset?.defaultModel ?? cur.model) : cur.model,
    }));
  };

  const handleSubmitForm = async (event: FormEvent) => {
    event.preventDefault();
    setFormError("");
    const label = draft.label.trim();
    const model = draft.model.trim();
    const endpoint = draft.endpointUrl.trim();
    const key = draft.apiKey.trim();

    if (!label) {
      setFormError("请填写配置名称。");
      return;
    }
    if (!model) {
      setFormError("请填写模型标识（例如 deepseek-chat）。");
      return;
    }
    if (draft.provider === "openai_compatible" && !endpoint) {
      setFormError("OpenAI 兼容接口需要填写服务地址（Endpoint URL）。");
      return;
    }
    if (!editing && !key) {
      setFormError("新增配置需要填写 API Key。");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.updateModelProfile(editing.id, {
          label,
          provider: draft.provider,
          model,
          endpoint_url: endpoint || null,
        });
        if (key) {
          await api.replaceModelKey(editing.id, key);
        }
        pushToast({ kind: "success", title: `已更新「${label}」` });
      } else {
        await api.addModelProfile({
          label,
          provider: draft.provider,
          model,
          endpoint_url: endpoint || null,
          api_key: key,
        });
        pushToast({ kind: "success", title: `已添加模型「${label}」` });
      }
      setFormOpen(false);
      await refreshModels();
    } catch (err) {
      if (err instanceof ModelMutationOutcomeUnknownError) {
        setUnknownWarning(err.message);
        setFormOpen(false);
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSelect = async (profile: ModelProfile) => {
    setBusyId(profile.id);
    setUnknownWarning("");
    try {
      await api.selectModelProfile(profile.id);
      await refreshModels();
      pushToast({ kind: "success", title: `已切换默认模型为「${profile.label}」` });
    } catch (err) {
      if (err instanceof ModelMutationOutcomeUnknownError) {
        setUnknownWarning(err.message);
      } else {
        pushToast({ kind: "error", title: "切换模型失败", description: errorMessage(err) });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReplaceKey = async (event: FormEvent) => {
    event.preventDefault();
    if (!keyTarget) return;
    const key = newApiKey.trim();
    if (!key) {
      setFormError("请输入新的 API Key。");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.replaceModelKey(keyTarget.id, key);
      setKeyTarget(null);
      setNewApiKey("");
      await refreshModels();
      pushToast({ kind: "success", title: `已更新「${keyTarget.label}」的密钥` });
    } catch (err) {
      if (err instanceof ModelMutationOutcomeUnknownError) {
        setUnknownWarning(err.message);
        setKeyTarget(null);
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.deleteModelProfile(deleteTarget.id);
      const removedLabel = deleteTarget.label;
      setDeleteTarget(null);
      await refreshModels();
      pushToast({ kind: "success", title: `已删除「${removedLabel}」` });
    } catch (err) {
      if (err instanceof ModelMutationOutcomeUnknownError) {
        setUnknownWarning(err.message);
        setDeleteTarget(null);
      } else {
        pushToast({ kind: "error", title: "删除失败", description: errorMessage(err) });
      }
    } finally {
      setSaving(false);
    }
  };

  const themeOptions: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
    { value: "light", label: "纯净白日", icon: Sun },
    { value: "dark", label: "极简深炭", icon: Moon },
    { value: "system", label: "跟随系统", icon: Monitor },
  ];

  const paperOptions: Array<{ value: ReaderPaper; label: string; swatch: string }> = [
    { value: "default", label: "纯净晴日", swatch: "#ffffff" },
    { value: "sepia", label: "柔润象牙", swatch: "#f8f4ec" },
    { value: "bamboo", label: "静谧微雾", swatch: "#eff5f0" },
  ];

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Header */}
      <header
        data-tauri-drag-region=""
        className="h-12 px-5 flex items-center justify-between border-b border-[var(--border-default)] shrink-0"
        style={{ paddingRight: isTauriDesktop() && !isMacPlatform() ? 132 : undefined }}
      >
        <h1 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">工作台设置</h1>
        <Button size="sm" variant="ghost" onClick={() => void refreshModels()} disabled={isFetching}>
          <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
          刷新状态
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Unknown Mutation Warning */}
          {unknownWarning ? (
            <div
              role="alert"
              className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--warn-soft)] border border-[var(--warn)] text-sm"
            >
              <AlertTriangle className="h-4 w-4 text-[var(--warn)] mt-0.5 shrink-0" />
              <div className="flex-1 text-[var(--ink-primary)]">
                <p className="font-medium">操作结果尚未确认</p>
                <p className="mt-0.5 text-[var(--ink-secondary)]">{unknownWarning}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void refreshModels()}>
                刷新核对
              </Button>
            </div>
          ) : null}

          {/* Section 1: AI Models */}
          <section aria-labelledby="settings-models-heading">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 id="settings-models-heading" className="reader-serif text-base font-semibold text-[var(--ink-primary)]">
                  AI 模型配置
                </h2>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  配置用于伴读问答、脉络提取与理解评估的模型，API Key 仅加密保存在本地服务端。
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                新增模型
              </Button>
            </div>

            <div className="v2-paper-card rounded-2xl overflow-hidden">
              {isLoading ? (
                <div className="p-8 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在读取模型配置…
                </div>
              ) : isError ? (
                <EmptyState
                  icon={<AlertTriangle className="h-5 w-5 text-[var(--danger)]" />}
                  title="无法读取模型配置"
                  description={errorMessage(error, "请检查本地后端服务是否已启动。")}
                  action={
                    <Button size="sm" onClick={() => void refreshModels()}>
                      重试
                    </Button>
                  }
                />
              ) : profiles.length === 0 ? (
                <EmptyState
                  icon={<KeyRound className="h-5 w-5" />}
                  title="尚未配置 AI 模型"
                  description="添加 DeepSeek、Kimi 或任意 OpenAI 兼容接口后，即可使用问答与脉络生成。"
                  action={
                    <Button variant="primary" size="sm" onClick={openCreate}>
                      <Plus className="h-3.5 w-3.5" />
                      添加第一个模型
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-[var(--border-default)]">
                  {profiles.map((profile) => {
                    const isActive = profile.id === activeId;
                    const isEnv = profile.source === "environment";
                    const isBusy = busyId === profile.id;
                    return (
                      <li
                        key={profile.id}
                        className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-[var(--ink-primary)]">
                              {profile.label}
                            </span>
                            {isActive ? <Badge variant="brand">当前默认</Badge> : null}
                            {profile.configured ? (
                              <Badge variant="success">密钥就绪</Badge>
                            ) : (
                              <Badge variant="warning">未配置密钥</Badge>
                            )}
                            <Badge variant="neutral">{isEnv ? "环境变量" : "本地加密"}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-[var(--ink-secondary)] truncate">
                            {providerLabel(profile.provider)} · <code>{profile.model}</code>
                            {profile.endpoint_url ? ` · ${profile.endpoint_url}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isActive ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!profile.configured || isBusy}
                              onClick={() => void handleSelect(profile)}
                            >
                              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                              设为默认
                            </Button>
                          ) : null}

                          {!isEnv ? (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                title="更换 API Key"
                                aria-label={`更换 ${profile.label} 的密钥`}
                                onClick={() => {
                                  setKeyTarget(profile);
                                  setNewApiKey("");
                                  setShowKey(false);
                                  setFormError("");
                                }}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                title="编辑配置"
                                aria-label={`编辑 ${profile.label}`}
                                onClick={() => openEdit(profile)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                title="删除配置"
                                aria-label={`删除 ${profile.label}`}
                                className="hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                onClick={() => setDeleteTarget(profile)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Section 2: Appearance & Desktop Runtime */}
          <section aria-labelledby="settings-appearance-heading">
            <h2 id="settings-appearance-heading" className="reader-serif text-base font-semibold text-[var(--ink-primary)] mb-3">
              外观与桌面环境
            </h2>
            <div className="v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden">
              <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">界面主题</p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">切换纯净白日、极简深炭或跟随操作系统主题。</p>
                </div>
                <div
                  role="group"
                  aria-label="主题模式"
                  className="inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)]"
                >
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(opt.value)}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 h-7 rounded-full text-xs font-medium transition-colors",
                          active
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">默认阅读底色</p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">同步应用于所有文档阅读器（可随时在浮窗「Aa」中切换）。</p>
                </div>
                <div
                  role="group"
                  aria-label="默认阅读底色"
                  className="inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)]"
                >
                  {paperOptions.map((opt) => {
                    const active = readerPaper === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setReaderPaper(opt.value)}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 h-7 rounded-full text-xs font-medium transition-colors",
                          active
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)]"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <label htmlFor="v2-reduced-motion" className="text-sm font-medium text-[var(--ink-primary)]">
                    减少动态效果
                  </label>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    关闭星环漂浮、弹性搜索与平滑滚动动画，立即生效。
                  </p>
                </div>
                <Switch
                  id="v2-reduced-motion"
                  checked={reducedMotion}
                  onCheckedChange={setReducedMotion}
                />
              </div>

              <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">桌面端运行环境</p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    笔记、白板、专题与窗口布局已自动持久化至本地 SQLite，并支持 Tauri v2 原生桌面端与浏览器 PWA 互通。
                  </p>
                </div>
                <Badge variant="brand" className="self-start sm:self-center shrink-0">
                  {desktopRuntimeLabel()}
                </Badge>
              </div>

              <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">工作台状态迁移（Web ↔ 桌面端）</p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    导出或导入本地专题、独立笔记、白板叠加层、窗口布局与问答会话，便于浏览器与桌面应用平滑切换。
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={importBundleRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => void handleImportWorkspaceBundle(e)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={migrating}
                    onClick={() => void handleExportWorkspaceBundle()}
                  >
                    <Download className="h-3.5 w-3.5" />
                    导出状态包
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={migrating}
                    onClick={() => importBundleRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    导入状态包
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Add / Edit Model Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "编辑模型配置" : "新增模型配置"}
          description="密钥仅发送到本地后端并加密存储，页面不会回显明文。"
        >
          <form onSubmit={(e) => void handleSubmitForm(e)} className="space-y-4">
            <div>
              <FieldLabel htmlFor="model-label">配置名称</FieldLabel>
              <Input
                id="model-label"
                placeholder="例如：DeepSeek 主力"
                value={draft.label}
                onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                autoFocus
              />
            </div>

            <div>
              <FieldLabel>服务提供商</FieldLabel>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PROVIDERS.map((p) => {
                  const active = draft.provider === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => handleProviderChange(p.value)}
                      className={cn(
                        "text-left p-2.5 rounded-lg border transition-colors",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-default)] hover:bg-[var(--bg-subtle)]",
                      )}
                    >
                      <p className="text-sm font-medium text-[var(--ink-primary)]">{p.label}</p>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">{p.hint}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="model-id">模型标识</FieldLabel>
              <Input
                id="model-id"
                placeholder="deepseek-chat"
                value={draft.model}
                onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
              />
            </div>

            <div>
              <FieldLabel
                htmlFor="model-endpoint"
                hint={draft.provider === "openai_compatible" ? "必填" : "可选，留空使用官方地址"}
              >
                服务地址 (Base URL)
              </FieldLabel>
              <Input
                id="model-endpoint"
                type="url"
                placeholder="https://api.example.com/v1"
                value={draft.endpointUrl}
                onChange={(e) => setDraft((d) => ({ ...d, endpointUrl: e.target.value }))}
              />
            </div>

            <div>
              <FieldLabel
                htmlFor="model-key"
                hint={editing ? "留空则保留原密钥" : "必填"}
              >
                API Key
              </FieldLabel>
              <div className="relative">
                <Input
                  id="model-key"
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  placeholder={editing ? "如需更换请粘贴新密钥" : "sk-..."}
                  value={draft.apiKey}
                  onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
                  className="pr-9"
                />
                <button
                  type="button"
                  aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {formError ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {formError}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                取消
              </Button>
              <Button variant="primary" type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {editing ? "保存修改" : "添加配置"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Replace Key Dialog */}
      <Dialog open={Boolean(keyTarget)} onOpenChange={(open) => !open && setKeyTarget(null)}>
        <DialogContent
          title={`更换密钥 · ${keyTarget?.label ?? ""}`}
          description="输入新 API Key 后将直接替换旧密钥。"
        >
          <form onSubmit={(e) => void handleReplaceKey(e)} className="space-y-4">
            <div>
              <FieldLabel htmlFor="replace-key-input">新的 API Key</FieldLabel>
              <Input
                id="replace-key-input"
                type={showKey ? "text" : "password"}
                autoComplete="off"
                placeholder="sk-..."
                value={newApiKey}
                onChange={(e) => setNewApiKey(e.target.value)}
                autoFocus
              />
            </div>
            {formError ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {formError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button variant="ghost" onClick={() => setKeyTarget(null)} disabled={saving}>
                取消
              </Button>
              <Button variant="primary" type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                更新密钥
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent
          title="删除模型配置"
          description={`确定删除「${deleteTarget?.label ?? ""}」吗？此操作无法撤销。`}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)} disabled={saving}>
              取消
            </Button>
            <Button variant="danger" onClick={() => void handleDelete()} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              确认删除
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
