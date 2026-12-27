import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Compass,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderCog,
  FolderOpen,
  FolderSync,
  Info,
  KeyRound,
  Keyboard,
  ListFilter,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Pencil,
  PlugZap,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { api, configureApiConnection, ModelMutationOutcomeUnknownError } from "../../../api";
import type {
  AppUpdateCheckResult,
  BackupRecord,
  BackupVerifyResult,
  ModelProbeResult,
  ModelProfile,
  ModelProvider,
  SystemRuntimeInfo,
} from "../../../types";
import { queryKeys, useModelsQuery } from "../../api/queries";
import { COMMAND_GROUPS, commandsInGroup, formatShortcutKeys } from "../../app/commands";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import {
  getOpticalTuning,
  LiquidOpticalSlider,
  setOpticalTuning,
  type OpticalTuning,
} from "../../components/tactile";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { FieldLabel, Input } from "../../components/ui/Input";
import { Switch } from "../../components/ui/Switch";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { WatercolorSpotArt } from "../../components/ui/WatercolorArt";
import { cn } from "../../lib/cn";
import {
  copyPlainText,
  desktopBridge,
  desktopRuntimeLabel,
  isMacPlatform,
  isTauriDesktop,
  openExternalUrl,
  type AppPreferences,
  type AppRuntimeInfo,
  type BackupProgressEvent,
  type GlobalShortcutStatus,
} from "../../lib/desktopBridge";
import { errorMessage, formatBytes } from "../../lib/format";
import { scrollIntoViewSafe } from "../../lib/motion";
import { ALLOWED_RETENTION_DAYS, formatRetentionLabel } from "../../lib/trashUtils";
import { exportWorkspaceBundleJson, importWorkspaceBundleJson } from "../../lib/workspaceHydrator";
import { useUiStore, type ReaderPaper, type ThemePreference } from "../../stores/uiStore";
import { READER_FONT_OPTIONS } from "../../lib/typography";
import {
  isLocalEndpointUrl,
  MODEL_PRESETS,
  PROTOCOL_OPTIONS,
  protocolShortLabel,
  type ModelPreset,
} from "./modelPresets";
import "../../styles/settings.css";

type SettingsTabId = "models" | "appearance" | "data" | "keyboard" | "about";

const SETTINGS_TABS: Array<{ id: SettingsTabId; label: string; icon: typeof KeyRound }> = [
  { id: "models", label: "AI 模型", icon: KeyRound },
  { id: "appearance", label: "外观与阅读", icon: Palette },
  { id: "data", label: "数据与备份", icon: Database },
  { id: "keyboard", label: "键盘", icon: Keyboard },
  { id: "about", label: "关于", icon: Info },
];

const QUICK_CAPTURE_SHORTCUT_PRESETS: ReadonlyArray<{
  id: string;
  macLabel: string;
  winLabel: string;
}> = [
  { id: "CmdOrCtrl+Shift+N", macLabel: "⌘⇧N", winLabel: "Ctrl+Shift+N" },
  { id: "Alt+Space", macLabel: "⌥Space", winLabel: "Alt+Space" },
  { id: "CmdOrCtrl+Alt+N", macLabel: "⌘⌥N", winLabel: "Ctrl+Alt+N" },
];

function formatAcceleratorLabel(accelerator: string, isMac: boolean): string {
  const trimmed = accelerator.trim();
  if (!trimmed) return "—";
  const preset = QUICK_CAPTURE_SHORTCUT_PRESETS.find(
    (item) => item.id.toLowerCase() === trimmed.toLowerCase(),
  );
  if (preset) return isMac ? preset.macLabel : preset.winLabel;

  const tokens = trimmed
    .split("+")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => {
      const lower = part.toLowerCase();
      if (
        lower === "cmdorctrl" ||
        lower === "cmdorcontrol" ||
        lower === "commandorcontrol"
      ) {
        return isMac ? "⌘" : "Ctrl";
      }
      if (lower === "cmd" || lower === "command" || lower === "meta" || lower === "super") {
        return isMac ? "⌘" : "Ctrl";
      }
      if (lower === "ctrl" || lower === "control") return isMac ? "⌃" : "Ctrl";
      if (lower === "alt" || lower === "option") return isMac ? "⌥" : "Alt";
      if (lower === "shift") return isMac ? "⇧" : "Shift";
      if (lower === "escape") return "Esc";
      if (lower === "space") return "Space";
      return part.length === 1 ? part.toUpperCase() : part;
    });

  if (tokens.length === 0) return trimmed;
  return isMac ? tokens.join("") : tokens.join("+");
}

function resolveSettingsTab(rawTab: string | null, hash: string): SettingsTabId {
  if (rawTab === "models" || rawTab === "appearance" || rawTab === "data" || rawTab === "keyboard" || rawTab === "about") {
    return rawTab;
  }
  if (hash === "#guide") return "about";
  return "models";
}

function providerLabel(provider: ModelProvider): string {
  return protocolShortLabel(provider);
}

type StorageDirKind = "data" | "logs" | "backup";

const STORAGE_DIR_META: Record<
  StorageDirKind,
  { title: string; placeholder: string; note: string }
> = {
  data: {
    title: "数据目录",
    placeholder: "例如：D:\\KnowNexus\\Data",
    note: "存放 SQLite 数据库、导入的资料原件、笔记图片附件与本地加密密钥；切换时本地服务会短暂重启。",
  },
  logs: {
    title: "日志目录",
    placeholder: "例如：D:\\KnowNexus\\Logs",
    note: "存放本地服务滚动运行日志（backend.log），便于排查问题。",
  },
  backup: {
    title: "备份目录",
    placeholder: "例如：D:\\KnowNexus\\Backups",
    note: "存放 SHA-256 联合备份，必须位于数据目录之外以免恢复时覆盖备份历史。",
  },
};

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
    provider: "openai_compatible",
    model: "",
    endpointUrl: "",
    apiKey: "",
  };
}

function readBackupDir(info: SystemRuntimeInfo | undefined): string | null {
  if (!info) return null;
  return typeof info.backup_dir === "string" && info.backup_dir.trim() ? info.backup_dir.trim() : null;
}

function formatBackupTime(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export default function SettingsPage() {
  const qc = useQueryClient();
  const isMac = isMacPlatform();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const activeTab = resolveSettingsTab(params.get("tab"), location.hash);

  const setActiveTab = (tab: SettingsTabId) => {
    const next = new URLSearchParams(params);
    next.set("tab", tab);
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch, isFetching } = useModelsQuery();
  const systemQuery = useQuery({
    queryKey: ["systemInfo"] as const,
    queryFn: () => api.systemInfo(),
    staleTime: 30_000,
    retry: 1,
  });
  const backupsQuery = useQuery({
    queryKey: ["systemBackups"] as const,
    queryFn: ({ signal }) => api.listBackups(signal),
    staleTime: 10_000,
    retry: 1,
  });
  const trashSettingsQuery = useQuery({
    queryKey: ["trashSettings"] as const,
    queryFn: () => api.trashSettings(),
    staleTime: 30_000,
    retry: 1,
  });
  const watchedVaultsQuery = useQuery({
    queryKey: ["watchedVaults"] as const,
    queryFn: () => api.workspaceWatchedVaults(),
    staleTime: 15_000,
    retry: 1,
  });

  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const readerPaper = useUiStore((s) => s.readerPaper);
  const setReaderPaper = useUiStore((s) => s.setReaderPaper);
  const readerFont = useUiStore((s) => s.readerFont);
  const setReaderFont = useUiStore((s) => s.setReaderFont);
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const setReducedMotion = useUiStore((s) => s.setReducedMotion);
  const closeAction = useUiStore((s) => s.closeAction);
  const setCloseAction = useUiStore((s) => s.setCloseAction);
  const setOnboardingOpen = useUiStore((s) => s.setOnboardingOpen);
  const pushToast = useUiStore((s) => s.pushToast);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ModelProfile | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("opencode-go");
  const [showKey, setShowKey] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState("");
  const [testingConnection, setTestingConnection] = useState(false);
  const [probeFeedback, setProbeFeedback] = useState<ModelProbeResult | null>(null);

  const [keyTarget, setKeyTarget] = useState<ModelProfile | null>(null);
  const [newApiKey, setNewApiKey] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ModelProfile | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [formError, setFormError] = useState("");
  const [unknownWarning, setUnknownWarning] = useState("");
  const importBundleRef = useRef<HTMLInputElement | null>(null);

  const [backupLabel, setBackupLabel] = useState("");
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [verifyingBackupId, setVerifyingBackupId] = useState<string | null>(null);
  const [verifyResults, setVerifyResults] = useState<Record<string, BackupVerifyResult>>({});
  const [revealingDir, setRevealingDir] = useState<"backup" | "logs" | "data" | null>(null);
  const [savingRetention, setSavingRetention] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState<BackupProgressEvent | null>(null);

  // Custom Storage Directories (data / logs / backup)
  const [appPrefs, setAppPrefs] = useState<AppPreferences | null>(null);
  const [dirDialogKind, setDirDialogKind] = useState<StorageDirKind | null>(null);
  const [dirDraftPath, setDirDraftPath] = useState("");
  const [dirMigrateExisting, setDirMigrateExisting] = useState(true);
  const [savingDir, setSavingDir] = useState(false);
  const [dirError, setDirError] = useState("");

  // Watched Vaults (WP-12)
  const [vaultPathInput, setVaultPathInput] = useState("");
  const [addingVault, setAddingVault] = useState(false);
  const [scanningVaultId, setScanningVaultId] = useState<string | null>(null);
  const [deletingVaultId, setDeletingVaultId] = useState<string | null>(null);

  // Desktop App Info & Global Shortcuts (WP-19)
  const [appInfo, setAppInfo] = useState<AppRuntimeInfo | null>(null);
  const [shortcutStatuses, setShortcutStatuses] = useState<GlobalShortcutStatus[]>([]);
  const [copyingDiagnostics, setCopyingDiagnostics] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateCheckResult | null>(null);
  const [opticalTuning, setOpticalTuningState] = useState<OpticalTuning>(() => getOpticalTuning());
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setScrolled(false);
  }, [activeTab]);

  const updateOpticalParam = (patch: Partial<OpticalTuning>) => {
    const next = setOpticalTuning(patch);
    setOpticalTuningState(next);
  };

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const currentVer = appInfo?.appVersion || systemQuery.data?.app_version || "0.2.0";
      const res = await api.checkAppUpdate(currentVer);
      setUpdateInfo(res);
      if (res.error) {
        pushToast({ kind: "info", title: "暂时无法获取更新信息", description: res.error });
      } else if (res.has_update && res.latest_version) {
        pushToast({
          kind: "success",
          title: `发现新版本 v${res.latest_version}`,
          description: "可在下方一键打开下载链接。",
        });
      } else {
        pushToast({ kind: "success", title: `当前已是最新版本 (v${res.current_version})` });
      }
    } catch (err) {
      pushToast({ kind: "error", title: "检查更新失败", description: errorMessage(err) });
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    let alive = true;
    void desktopBridge.app.getAppInfo().then((info) => {
      if (alive) setAppInfo(info);
    });
    void desktopBridge.app.getPreferences().then((prefs) => {
      if (alive) setAppPrefs(prefs);
    });
    void desktopBridge.app.getShortcutStatuses().then((list) => {
      if (alive) setShortcutStatuses(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (location.hash === "#guide" && activeTab === "about") {
      const el = document.getElementById("guide");
      scrollIntoViewSafe(el, { block: "start" });
    }
  }, [location.hash, activeTab]);

  useEffect(() => {
    const offProgress = desktopBridge.app.onBackupProgress((ev) => {
      setRestoreProgress(ev);
    });
    const offFinished = desktopBridge.app.onRestoreFinished((ev) => {
      setRestoring(false);
      setRestoreTarget(null);
      setRestoreConfirmText("");
      if (ev.ok) {
        void desktopBridge.init().then((conn) => {
          if (conn.apiBaseUrl || conn.authToken) {
            configureApiConnection({ apiBaseUrl: conn.apiBaseUrl, authToken: conn.authToken });
          }
          void qc.invalidateQueries();
        });
        pushToast({
          kind: "success",
          title: "联合备份恢复完成",
          description: ev.preRestorePath
            ? `原数据目录已保留副本至 ${ev.preRestorePath}`
            : "本地服务已重启并加载恢复后的数据。",
        });
      } else {
        pushToast({
          kind: "error",
          title: "备份恢复未完成",
          description: ev.error || "已保留原数据目录，请查看日志排查原因。",
        });
      }
    });
    return () => {
      offProgress();
      offFinished();
    };
  }, [qc, pushToast]);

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
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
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
  const systemInfo = systemQuery.data;
  const dataDir = systemInfo?.data_dir?.trim() || appInfo?.dataDir || null;
  const logDir = systemInfo?.log_dir?.trim() || appInfo?.logDir || null;
  const backupDir = readBackupDir(systemInfo) || appInfo?.backupDir || null;
  const backups = backupsQuery.data ?? [];
  const watchedVaults = watchedVaultsQuery.data?.vaults ?? [];
  const canRevealDirs = isTauriDesktop();

  const activePreset = useMemo(
    () => MODEL_PRESETS.find((p) => p.id === selectedPresetId) ?? null,
    [selectedPresetId],
  );
  const localEndpointOptionalKey = useMemo(
    () => isLocalEndpointUrl(draft.endpointUrl),
    [draft.endpointUrl],
  );
  const visibleFetchedModels = useMemo(() => {
    const q = modelFilter.trim().toLowerCase();
    const list = q ? fetchedModels.filter((m) => m.toLowerCase().includes(q)) : fetchedModels;
    return list.slice(0, 60);
  }, [fetchedModels, modelFilter]);

  const groupedCommands = useMemo(
    () =>
      COMMAND_GROUPS.map((group) => ({
        group,
        items: commandsInGroup(group),
      })).filter((g) => g.items.length > 0),
    [],
  );

  const refreshModels = async () => {
    setUnknownWarning("");
    await qc.invalidateQueries({ queryKey: queryKeys.models() });
    await refetch();
  };

  const applyPreset = (preset: ModelPreset) => {
    setSelectedPresetId(preset.id);
    setFetchedModels([]);
    setModelFilter("");
    setProbeFeedback(null);
    setFormError("");
    setDraft((cur) => ({
      ...cur,
      label: !editing ? (preset.id === "custom" ? cur.label : preset.name) : cur.label,
      provider: preset.provider,
      endpointUrl: preset.endpointUrl,
      model: preset.defaultModel || cur.model,
    }));
  };

  const openCreate = () => {
    const defaultPreset = MODEL_PRESETS[0];
    setEditing(null);
    setSelectedPresetId(defaultPreset.id);
    setDraft({
      label: defaultPreset.name,
      provider: defaultPreset.provider,
      model: defaultPreset.defaultModel,
      endpointUrl: defaultPreset.endpointUrl,
      apiKey: "",
    });
    setFetchedModels([]);
    setModelFilter("");
    setProbeFeedback(null);
    setShowKey(false);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (profile: ModelProfile) => {
    setEditing(profile);
    const matched = MODEL_PRESETS.find(
      (p) =>
        p.endpointUrl &&
        profile.endpoint_url &&
        profile.endpoint_url.toLowerCase().startsWith(p.endpointUrl.toLowerCase()),
    );
    setSelectedPresetId(matched?.id ?? (profile.provider === "deepseek" ? "deepseek" : "custom"));
    setDraft({
      label: profile.label,
      provider: profile.provider,
      model: profile.model,
      endpointUrl: profile.endpoint_url ?? "",
      apiKey: "",
    });
    setFetchedModels([]);
    setModelFilter("");
    setProbeFeedback(null);
    setShowKey(false);
    setFormError("");
    setFormOpen(true);
  };

  const handleProviderChange = (provider: ModelProvider) => {
    const proto = PROTOCOL_OPTIONS.find((p) => p.value === provider);
    const prevProto = PROTOCOL_OPTIONS.find((p) => p.value === draft.provider);
    setProbeFeedback(null);
    setDraft((cur) => ({
      ...cur,
      provider,
      endpointUrl:
        provider === "anthropic_compatible" && !cur.endpointUrl.trim()
          ? "https://api.anthropic.com/v1"
          : cur.endpointUrl,
      model:
        !cur.model.trim() || cur.model === prevProto?.defaultModel
          ? (proto?.defaultModel ?? cur.model)
          : cur.model,
    }));
  };

  const handleFetchModels = async () => {
    setFormError("");
    setProbeFeedback(null);
    const endpoint = draft.endpointUrl.trim();
    const key = draft.apiKey.trim();
    if ((draft.provider === "openai_compatible" || draft.provider === "anthropic_compatible") && !endpoint) {
      setFormError("请先填写服务地址 (Base URL) 再拉取模型列表。");
      return;
    }
    if (!key && !editing && !localEndpointOptionalKey) {
      setFormError("请先填写 API Key 再拉取模型列表（本机/局域网 HTTP 服务可留空）。");
      return;
    }
    setFetchingModels(true);
    try {
      const res = await api.probeModelEndpoint({
        action: "models",
        provider: draft.provider,
        endpoint_url: endpoint || null,
        api_key: key || undefined,
        profile_id: editing?.id ?? null,
      });
      if (res.ok && res.models && res.models.length > 0) {
        setFetchedModels(res.models);
        setModelFilter("");
        if (!draft.model.trim()) {
          setDraft((cur) => ({ ...cur, model: res.models![0] }));
        }
        pushToast({ kind: "success", title: `已拉取 ${res.models.length} 个可用模型` });
      } else {
        setFetchedModels([]);
        setProbeFeedback(res);
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestConnection = async (overrideProvider?: ModelProvider) => {
    setFormError("");
    setProbeFeedback(null);
    const provider = overrideProvider ?? draft.provider;
    const model = draft.model.trim();
    const endpoint = draft.endpointUrl.trim();
    const key = draft.apiKey.trim();
    if (!model) {
      setFormError("请先填写模型标识再测试连通性。");
      return;
    }
    if ((provider === "openai_compatible" || provider === "anthropic_compatible") && !endpoint) {
      setFormError("兼容协议需要先填写服务地址 (Base URL)。");
      return;
    }
    if (!key && !editing && !isLocalEndpointUrl(endpoint)) {
      setFormError("请先填写 API Key 再测试连通性。");
      return;
    }
    if (overrideProvider && overrideProvider !== draft.provider) {
      setDraft((cur) => ({ ...cur, provider: overrideProvider }));
    }
    setTestingConnection(true);
    try {
      const res = await api.probeModelEndpoint({
        action: "test",
        provider,
        model,
        endpoint_url: endpoint || null,
        api_key: key || undefined,
        profile_id: editing?.id ?? null,
      });
      setProbeFeedback(res);
    } catch (err) {
      setProbeFeedback({ ok: false, error: errorMessage(err) });
    } finally {
      setTestingConnection(false);
    }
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
      setFormError("请填写模型标识（例如 glm-5 或 deepseek-chat）。");
      return;
    }
    if ((draft.provider === "openai_compatible" || draft.provider === "anthropic_compatible") && !endpoint) {
      setFormError("兼容协议需要填写服务地址（Base URL）。");
      return;
    }
    if (!editing && !key && !localEndpointOptionalKey) {
      setFormError("新增云端配置需要填写 API Key（本机/局域网模型如 Ollama 可留空）。");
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

  const handleCreateBackup = async () => {
    if (creatingBackup) return;
    setCreatingBackup(true);
    try {
      const label = backupLabel.trim();
      const created = await api.createBackup(label || undefined);
      setBackupLabel("");
      await qc.invalidateQueries({ queryKey: ["systemBackups"] });
      pushToast({
        kind: "success",
        title: "联合备份已创建",
        description: `备份 ${created.id}，数据库 ${formatBytes(created.database_bytes)}，原件 ${created.object_count} 个。`,
      });
    } catch (err) {
      pushToast({ kind: "error", title: "创建备份失败", description: errorMessage(err) });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleVerifyBackup = async (backup: BackupRecord) => {
    if (verifyingBackupId) return;
    setVerifyingBackupId(backup.id);
    setVerifyResults((current) => {
      if (!(backup.id in current)) return current;
      const next = { ...current };
      delete next[backup.id];
      return next;
    });
    try {
      const result = await api.verifyBackup(backup.id);
      setVerifyResults((current) => ({ ...current, [backup.id]: result }));
      if (result.ok) {
        void qc.invalidateQueries({ queryKey: ["systemBackups"] });
      }
      pushToast({
        kind: result.ok ? "success" : "error",
        title: result.ok ? "备份校验通过" : "备份校验未通过",
        description: result.ok
          ? `已检查 ${result.checked_files} 个文件，清单与散列一致。`
          : `已检查 ${result.checked_files} 个文件，发现 ${result.errors.length} 条错误，详见备份列表。`,
      });
    } catch (err) {
      pushToast({ kind: "error", title: "无法校验该备份", description: errorMessage(err) });
    } finally {
      setVerifyingBackupId(null);
    }
  };

  const handleRetentionChange = async (days: number) => {
    if (savingRetention) return;
    setSavingRetention(true);
    try {
      await api.updateTrashSettings(days);
      await qc.invalidateQueries({ queryKey: ["trashSettings"] });
      await qc.invalidateQueries({ queryKey: queryKeys.trash() });
      pushToast({ kind: "success", title: `回收站保留期已设为${formatRetentionLabel(days)}` });
    } catch (err) {
      pushToast({ kind: "error", title: "更新保留期失败", description: errorMessage(err) });
    } finally {
      setSavingRetention(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget || restoring || restoreConfirmText.trim() !== "恢复") return;
    setRestoring(true);
    setRestoreProgress({
      phase: "preparing",
      bytesDone: 0,
      bytesTotal: 0,
      message: "正在发起备份恢复流程…",
    });
    try {
      await desktopBridge.app.restoreBackup(restoreTarget.id);
    } catch (err) {
      setRestoring(false);
      setRestoreProgress(null);
      pushToast({ kind: "error", title: "无法启动恢复", description: errorMessage(err) });
    }
  };

  const openStorageDirDialog = (kind: StorageDirKind) => {
    const current = kind === "data" ? dataDir : kind === "logs" ? logDir : backupDir;
    setDirDialogKind(kind);
    setDirDraftPath(current ?? "");
    setDirMigrateExisting(true);
    setDirError("");
  };

  const handlePickStorageDir = async () => {
    const picked = await desktopBridge.fs.pickDirectory();
    if (picked) {
      setDirDraftPath(picked);
      setDirError("");
    }
  };

  const handleSaveStorageDir = async (resetToDefault = false) => {
    if (!dirDialogKind || savingDir) return;
    const nextPath = resetToDefault ? "" : dirDraftPath.trim();
    if (!resetToDefault && !nextPath) {
      setDirError("请输入或选择一个本地绝对文件夹路径。");
      return;
    }
    setSavingDir(true);
    setDirError("");
    try {
      const label = STORAGE_DIR_META[dirDialogKind].title;
      if (isTauriDesktop()) {
        const res = await desktopBridge.app.setStorageDirectories({
          ...(dirDialogKind === "data" ? { dataDir: nextPath } : {}),
          ...(dirDialogKind === "backup" ? { backupDir: nextPath } : {}),
          ...(dirDialogKind === "logs" ? { logDir: nextPath } : {}),
          migrateExisting: dirDialogKind === "data" ? dirMigrateExisting : false,
        });
        if (res.connection.apiBaseUrl || res.connection.authToken) {
          configureApiConnection({
            apiBaseUrl: res.connection.apiBaseUrl,
            authToken: res.connection.authToken,
          });
        }
        setAppPrefs(res.preferences);
        const freshInfo = await desktopBridge.app.getAppInfo();
        if (freshInfo) setAppInfo(freshInfo);
        await qc.invalidateQueries();
        pushToast({
          kind: "success",
          title: resetToDefault ? `${label}已恢复默认位置` : `${label}已更新`,
          description: res.migrated
            ? "已将原有数据安全复制至新目录并重启本地服务。"
            : "本地服务已重启并切换至目标目录。",
        });
      } else {
        const res = await api.updateStoragePaths({
          ...(dirDialogKind === "data" ? { data_dir: nextPath } : {}),
          ...(dirDialogKind === "backup" ? { backup_dir: nextPath } : {}),
          ...(dirDialogKind === "logs" ? { log_dir: nextPath } : {}),
          migrate_existing: dirDialogKind === "data" ? dirMigrateExisting : false,
        });
        await qc.invalidateQueries({ queryKey: ["systemInfo"] });
        await qc.invalidateQueries({ queryKey: ["systemBackups"] });
        if (dirDialogKind === "data") {
          await qc.invalidateQueries();
        }
        pushToast({
          kind: "success",
          title: resetToDefault ? `${label}已恢复默认位置` : `${label}已更新`,
          description: res.migrated
            ? "已将原有数据安全复制至新目录并立即生效。"
            : "新目录已立即生效并保存。",
        });
      }
      setDirDialogKind(null);
    } catch (err) {
      setDirError(errorMessage(err));
    } finally {
      setSavingDir(false);
    }
  };

  const handleRevealDirectory = async (target: "backup" | "logs" | "data") => {
    const path = target === "backup" ? backupDir : target === "logs" ? logDir : dataDir;
    const label = target === "backup" ? "备份目录" : target === "logs" ? "日志目录" : "数据目录";
    if (!path) {
      pushToast({
        kind: "error",
        title: `${label}尚未就绪`,
        description: "请先确认本地后端服务已启动，或稍后重试。",
      });
      return;
    }
    setRevealingDir(target);
    try {
      const opened = await desktopBridge.fs.revealInFileManager(path);
      if (!opened) {
        throw new Error(
          isTauriDesktop()
            ? "系统未能在文件管理器中打开该目录。"
            : "仅桌面端支持在文件管理器中打开本地目录。",
        );
      }
    } catch (err) {
      pushToast({ kind: "error", title: `无法打开${label}`, description: errorMessage(err) });
    } finally {
      setRevealingDir(null);
    }
  };

  const handleAddWatchedVault = async (folder?: string) => {
    const target = (folder ?? vaultPathInput).trim();
    if (!target || addingVault) return;
    setAddingVault(true);
    try {
      await api.workspaceAddWatchedVault(target, true);
      setVaultPathInput("");
      await qc.invalidateQueries({ queryKey: ["watchedVaults"] });
      pushToast({ kind: "success", title: "已登记本地资料目录" });
    } catch (err) {
      pushToast({ kind: "error", title: "登记目录失败", description: errorMessage(err) });
    } finally {
      setAddingVault(false);
    }
  };

  const handlePickWatchedVault = async () => {
    const picked = await desktopBridge.fs.pickDirectory();
    if (picked) {
      setVaultPathInput(picked);
      await handleAddWatchedVault(picked);
    }
  };

  const handleScanWatchedVault = async (vaultId: string, folderPath: string) => {
    if (scanningVaultId) return;
    setScanningVaultId(vaultId);
    try {
      const res = await api.importVault(folderPath);
      await qc.invalidateQueries({ queryKey: queryKeys.sources() });
      await qc.invalidateQueries({ queryKey: ["library"] });
      await qc.invalidateQueries({ queryKey: ["libraryOverview"] });
      pushToast({
        kind: "success",
        title: `目录扫描完成：新增 ${res.imported} 份，跳过 ${res.duplicate_skipped} 份`,
        description: res.errors.length > 0 ? `另有 ${res.errors.length} 个文件未能解析。` : undefined,
      });
    } catch (err) {
      pushToast({ kind: "error", title: "目录扫描失败", description: errorMessage(err) });
    } finally {
      setScanningVaultId(null);
    }
  };

  const handleDeleteWatchedVault = async (vaultId: string) => {
    if (deletingVaultId) return;
    setDeletingVaultId(vaultId);
    try {
      await api.workspaceDeleteWatchedVault(vaultId);
      await qc.invalidateQueries({ queryKey: ["watchedVaults"] });
      pushToast({ kind: "info", title: "已移除目录登记（本地文件不受影响）" });
    } catch (err) {
      pushToast({ kind: "error", title: "移除目录失败", description: errorMessage(err) });
    } finally {
      setDeletingVaultId(null);
    }
  };

  const handleCopyDiagnostics = async () => {
    if (copyingDiagnostics) return;
    setCopyingDiagnostics(true);
    try {
      const diag = await api.systemDiagnostics();
      const lines = [
        "=== KnowNexus 脱敏诊断信息 ===",
        `应用版本: ${appInfo?.appVersion || diag.app_version || "0.1.0"}`,
        `运行环境: ${desktopRuntimeLabel()}${appInfo ? ` (Tauri ${appInfo.tauriVersion}, ${appInfo.os}/${appInfo.arch})` : ""}`,
        `Python: ${diag.python_version} (${diag.platform})`,
        `Sidecar PID: ${diag.sidecar_pid}`,
        `数据目录: ${diag.data_dir ?? "未启用"}`,
        `备份目录: ${diag.backup_dir || "未启用"}`,
        `日志目录: ${diag.log_dir ?? "未启用"}`,
        `数据库大小: ${formatBytes(diag.database_bytes)} · 原件对象: ${diag.object_count}`,
        "",
        "--- 最近日志（已脱敏，最多 50 行）---",
        ...(diag.recent_logs.length > 0 ? diag.recent_logs : ["(暂无日志输出)"]),
      ];
      await copyPlainText(lines.join("\n"));
      pushToast({
        kind: "success",
        title: "已复制脱敏诊断信息",
        description: "已自动过滤 API Key、Token 等敏感凭据。",
      });
    } catch (err) {
      pushToast({ kind: "error", title: "获取诊断信息失败", description: errorMessage(err) });
    } finally {
      setCopyingDiagnostics(false);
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
    <TooltipProvider>
      <div className="flex flex-col h-full min-h-0 bg-[var(--bg-surface)]">
        {/* Unified Desktop Page Header */}
        <DesktopPageHeader
          title="工作台设置"
          backTo="/"
          scrolled={scrolled}
          actions={
            <Button size="sm" variant="ghost" onClick={() => void refreshModels()} disabled={isFetching}>
              <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
              刷新状态
            </Button>
          }
        />

      <div className="v2-settings-shell">
        {/* Left Vertical Segmented Navigation (Horizontal on Mobile) */}
        <nav aria-label="设置分节" className="v2-settings-nav">
          <div role="tablist" aria-orientation="vertical" className="v2-settings-tablist">
            {SETTINGS_TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`settings-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`settings-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                      e.preventDefault();
                      setActiveTab(SETTINGS_TABS[(idx + 1) % SETTINGS_TABS.length].id);
                    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      setActiveTab(
                        SETTINGS_TABS[(idx - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length].id,
                      );
                    }
                  }}
                  className="v2-pressable v2-settings-tab"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Active Tab Content Panel */}
        <div
          key={activeTab}
          id={`settings-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${activeTab}`}
          onScroll={(e) => {
            const next = e.currentTarget.scrollTop > 8;
            setScrolled((prev) => (prev === next ? prev : next));
          }}
          className="v2-tab-panel flex-1 overflow-y-auto px-5 sm:px-8 py-6 sm:py-7"
        >
          <div className="v2-settings-content mx-auto space-y-6">
            {/* Unknown Mutation Warning */}
            {unknownWarning ? (
              <div
                role="alert"
                className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[var(--warn-soft)] text-sm"
              >
                <AlertTriangle className="h-4 w-4 text-[var(--warn)] mt-0.5 shrink-0" />
                <div className="flex-1 text-[var(--ink-primary)]">
                  <p className="font-medium">操作结果尚未确认</p>
                  <p className="mt-0.5 text-[var(--ink-secondary)]">{unknownWarning}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => void refreshModels()}>
                  刷新核对
                </Button>
              </div>
            ) : null}

            {/* TAB 1: AI MODELS */}
            {activeTab === "models" ? (
              <section aria-labelledby="settings-models-heading" className="space-y-3.5">
                <div className="flex items-center justify-between gap-3 px-0.5">
                  <div>
                    <h2
                      id="settings-models-heading"
                      className="reader-serif text-base font-semibold tracking-tight text-[var(--ink-primary)]"
                    >
                      AI 模型配置
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      配置用于伴读问答、脉络提取与理解评估的模型，API Key 仅加密保存在本地服务端。
                    </p>
                  </div>
                  <Button variant="primary" size="sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" />
                    新增模型
                  </Button>
                </div>

                <div className="v2-settings-card overflow-visible">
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
                      illustration={<WatercolorSpotArt kind="model" />}
                      title="尚未配置 AI 模型"
                      description="添加 DeepSeek、OpenCode Go、Kimi、本地 Ollama 或任意 OpenAI / Anthropic 兼容接口后，即可使用伴读问答与脉络生成。"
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
                            className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-hover)] transition-colors"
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
                                  {isBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
                                  )}
                                  设为默认
                                </Button>
                              ) : null}

                              {!isEnv ? (
                                <>
                                  <SimpleTooltip label="更换 API Key" side="top">
                                    <Button
                                      size="icon"
                                      variant="ghost"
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
                                  </SimpleTooltip>
                                  <SimpleTooltip label="编辑配置" side="top">
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      aria-label={`编辑 ${profile.label}`}
                                      onClick={() => openEdit(profile)}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                  </SimpleTooltip>
                                  <SimpleTooltip label="删除配置" side="top">
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      aria-label={`删除 ${profile.label}`}
                                      className="hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                      onClick={() => setDeleteTarget(profile)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </SimpleTooltip>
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
            ) : null}

            {/* TAB 2: APPEARANCE & READING & LIFECYCLE */}
            {activeTab === "appearance" ? (
              <>
                <section aria-labelledby="settings-appearance-heading" className="space-y-3">
                  <div className="px-0.5">
                    <h2
                      id="settings-appearance-heading"
                      className="reader-serif text-base font-semibold tracking-tight text-[var(--ink-primary)]"
                    >
                      外观与阅读体验
                    </h2>
                  </div>
                  <div className="v2-settings-card divide-y divide-[var(--border-default)] overflow-visible">
                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">界面主题</p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          切换纯净白日、极简深炭或跟随操作系统主题。
                        </p>
                      </div>
                      <AnimatedTabs
                        nested
                        value={theme}
                        onValueChange={setTheme}
                        ariaLabel="主题模式"
                        items={themeOptions.map((opt) => {
                          const Icon = opt.icon;
                          return {
                            value: opt.value,
                            label: opt.label,
                            icon: <Icon className="h-3.5 w-3.5" />,
                          };
                        })}
                      />
                    </div>

                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">默认阅读字体</p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          提供 6 款本地高清排版字体（黑体 / 宋体 / 楷体 / 仿宋 / 人文 / 等宽），可随时在阅读器排版坞切换。
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                        {READER_FONT_OPTIONS.map((opt) => {
                          const active = readerFont === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              title={`${opt.label} · ${opt.desc}`}
                              onClick={() => setReaderFont(opt.id)}
                              className={cn(
                                "h-8 px-2.5 rounded-xl text-xs transition-colors inline-flex items-center gap-1.5",
                                opt.className,
                                active
                                  ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium ring-1 ring-[var(--accent)]/25"
                                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                              )}
                            >
                              <span aria-hidden="true" className="text-sm leading-none">
                                {opt.sample}
                              </span>
                              <span>{opt.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">默认阅读底色</p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          同步应用于所有文档阅读器（可随时在浮窗「Aa」中切换）。
                        </p>
                      </div>
                      <AnimatedTabs
                        nested
                        value={readerPaper}
                        onValueChange={setReaderPaper}
                        ariaLabel="默认阅读底色"
                        items={paperOptions.map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                          icon: (
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)]"
                              style={{ backgroundColor: opt.swatch }}
                            />
                          ),
                        }))}
                      />
                    </div>

                    <div className="px-5 py-4 flex items-center justify-between gap-4">
                      <div>
                        <label
                          htmlFor="v2-reduced-motion"
                          className="text-sm font-medium text-[var(--ink-primary)]"
                        >
                          减少动态效果
                        </label>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          关闭星环漂浮、弹性搜索与平滑滚动动画，立即生效。
                        </p>
                      </div>
                      <Switch
                        id="v2-reduced-motion"
                        checked={reducedMotion}
                        onCheckedChange={setReducedMotion}
                      />
                    </div>

                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--ink-primary)]">
                          液态玻璃折射强度
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          调节导航栏、悬浮坞与弹出菜单的光学边缘折射深度（{Math.round(opticalTuning.refractionStrength * 100)}%）。
                        </p>
                      </div>
                      <div className="w-full sm:w-48 shrink-0 overflow-visible">
                        <LiquidOpticalSlider
                          ariaLabel="液态玻璃折射强度"
                          value={opticalTuning.refractionStrength}
                          min={0.5}
                          max={1.6}
                          step={0.05}
                          ticks={7}
                          onChange={(v) => updateOpticalParam({ refractionStrength: v })}
                        />
                      </div>
                    </div>

                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--ink-primary)]">
                          棱镜色散高光
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          控制分段器按压绽放与双文档融合核的光学色散强度（{Math.round(opticalTuning.dispersionStrength * 100)}%）。
                        </p>
                      </div>
                      <div className="w-full sm:w-48 shrink-0 overflow-visible">
                        <LiquidOpticalSlider
                          ariaLabel="棱镜色散高光"
                          value={opticalTuning.dispersionStrength}
                          min={0}
                          max={1.5}
                          step={0.05}
                          ticks={7}
                          onChange={(v) => updateOpticalParam({ dispersionStrength: v })}
                        />
                      </div>
                    </div>
                  </div>
                </section>

                <section aria-labelledby="settings-lifecycle-heading" className="space-y-3">
                  <div className="px-0.5">
                    <h2
                      id="settings-lifecycle-heading"
                      className="reader-serif text-base font-semibold tracking-tight text-[var(--ink-primary)]"
                    >
                      桌面窗口与关闭行为
                    </h2>
                  </div>
                  <div className="v2-settings-card divide-y divide-[var(--border-default)] overflow-visible">
                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">关闭窗口时</p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          退出会同时停止本地服务；驻留托盘可继续使用 {formatAcceleratorLabel("CmdOrCtrl+Shift+N", isMac)} 快速捕获。
                        </p>
                      </div>
                      <AnimatedTabs
                        nested
                        value={closeAction}
                        onValueChange={(next) => void setCloseAction(next)}
                        ariaLabel="关闭窗口行为"
                        className="shrink-0"
                        items={[
                          { value: "quit", label: "退出应用", disabled: !isTauriDesktop() },
                          { value: "tray", label: "驻留托盘", disabled: !isTauriDesktop() },
                        ]}
                      />
                    </div>

                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">立即退出</p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          先安全关闭本地服务，再结束应用。请确认当前笔记已保存。
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!isTauriDesktop()}
                        onClick={() => void desktopBridge.app.quit()}
                      >
                        <Power className="h-3.5 w-3.5" />
                        退出 KnowNexus
                      </Button>
                    </div>

                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--ink-primary)]">
                          工作台状态迁移（Web ↔ 桌面端）
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          导出或导入本地专题、独立笔记、白板叠加层、窗口布局与问答会话。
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
                          variant="secondary"
                          disabled={migrating}
                          onClick={() => void handleExportWorkspaceBundle()}
                        >
                          <Download className="h-3.5 w-3.5" />
                          导出状态包
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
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
              </>
            ) : null}

            {/* TAB 3: DATA, WATCHED VAULTS & BACKUPS */}
            {activeTab === "data" ? (
              <section aria-labelledby="settings-data-heading" className="space-y-4">
                <div className="px-0.5">
                  <h2
                    id="settings-data-heading"
                    className="reader-serif text-base font-semibold tracking-tight text-[var(--ink-primary)]"
                  >
                    数据与备份
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    管理本地数据库、回收站保留期、已登记本地目录与 SHA-256 联合备份。
                  </p>
                </div>

                {/* Local Storage Summary */}
                <div className="v2-settings-card overflow-visible">
                  {systemQuery.isPending ? (
                    <div className="px-4 py-5 flex items-center gap-2 text-sm text-[var(--ink-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      正在读取本地数据目录…
                    </div>
                  ) : systemQuery.isError ? (
                    <div
                      role="alert"
                      className="px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertTriangle className="h-4 w-4 text-[var(--danger)] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--ink-primary)]">
                            无法读取本地数据目录
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--ink-secondary)] break-words">
                            {errorMessage(systemQuery.error, "请检查本地后端服务是否已启动。")}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        disabled={systemQuery.isFetching}
                        onClick={() => void systemQuery.refetch()}
                      >
                        重试
                      </Button>
                    </div>
                  ) : (
                    <dl className="divide-y divide-[var(--border-default)]">
                      <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                        <dt className="text-sm text-[var(--ink-secondary)] shrink-0 flex items-center gap-1.5">
                          <span>数据目录</span>
                          {appPrefs?.customDataDir ? <Badge variant="brand">自定义</Badge> : null}
                        </dt>
                        <dd className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 sm:justify-end">
                          {dataDir ? (
                            <code className="text-xs text-[var(--ink-primary)] break-all" title={dataDir}>
                              {dataDir}
                            </code>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">默认目录</span>
                          )}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openStorageDirDialog("data")}
                            >
                              <FolderCog className="h-3.5 w-3.5" />
                              更改位置
                            </Button>
                            {canRevealDirs && dataDir ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={revealingDir !== null}
                                onClick={() => void handleRevealDirectory("data")}
                              >
                                <FolderOpen className="h-3.5 w-3.5" />
                                打开
                              </Button>
                            ) : null}
                          </div>
                        </dd>
                      </div>

                      <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                        <dt className="text-sm text-[var(--ink-secondary)]">数据库与原件</dt>
                        <dd className="text-sm text-[var(--ink-primary)] tabular-nums">
                          {formatBytes(systemInfo?.database_bytes)}
                          {typeof systemInfo?.object_count === "number"
                            ? ` · 原件 ${systemInfo.object_count} 个`
                            : ""}
                        </dd>
                      </div>

                      <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                        <dt className="text-sm text-[var(--ink-secondary)] shrink-0">回收站保留期</dt>
                        <dd className="flex items-center gap-1.5 flex-wrap sm:justify-end">
                          <AnimatedTabs
                            nested
                            value={String(trashSettingsQuery.data?.retention_days ?? 30)}
                            onValueChange={(next) => void handleRetentionChange(Number(next))}
                            ariaLabel="回收站保留期"
                            items={ALLOWED_RETENTION_DAYS.map((days) => ({
                              value: String(days),
                              label: (
                                <span className="tabular-nums">
                                  {days === 0 ? "永不" : `${days} 天`}
                                </span>
                              ),
                              disabled: savingRetention,
                            }))}
                          />
                        </dd>
                      </div>

                      <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                        <dt className="text-sm text-[var(--ink-secondary)] shrink-0 flex items-center gap-1.5">
                          <span>日志目录</span>
                          {appPrefs?.customLogDir ? <Badge variant="brand">自定义</Badge> : null}
                        </dt>
                        <dd className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 sm:justify-end">
                          {logDir ? (
                            <code className="text-xs text-[var(--ink-primary)] break-all" title={logDir}>
                              {logDir}
                            </code>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">未启用</span>
                          )}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openStorageDirDialog("logs")}
                            >
                              <FolderCog className="h-3.5 w-3.5" />
                              更改位置
                            </Button>
                            {canRevealDirs ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={!logDir || revealingDir !== null}
                                onClick={() => void handleRevealDirectory("logs")}
                              >
                                <ScrollText className="h-3.5 w-3.5" />
                                打开
                              </Button>
                            ) : null}
                          </div>
                        </dd>
                      </div>

                      <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                        <dt className="text-sm text-[var(--ink-secondary)] shrink-0 flex items-center gap-1.5">
                          <span>备份目录</span>
                          {appPrefs?.customBackupDir ? <Badge variant="brand">自定义</Badge> : null}
                        </dt>
                        <dd className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 sm:justify-end">
                          {backupDir ? (
                            <code className="text-xs text-[var(--ink-primary)] break-all" title={backupDir}>
                              {backupDir}
                            </code>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">未启用</span>
                          )}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openStorageDirDialog("backup")}
                            >
                              <FolderCog className="h-3.5 w-3.5" />
                              更改位置
                            </Button>
                            {canRevealDirs ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={!backupDir || revealingDir !== null}
                                onClick={() => void handleRevealDirectory("backup")}
                              >
                                <FolderOpen className="h-3.5 w-3.5" />
                                打开
                              </Button>
                            ) : null}
                          </div>
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>

                {/* Watched Vaults (WP-12) */}
                <div className="v2-settings-card overflow-visible">
                  <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium text-[var(--ink-primary)]">
                        已登记本地资料目录
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        登记常用笔记/文献目录，随时一键增量扫描导入（自动去重，不修改原文件）。
                      </p>
                    </div>
                  </div>
                  <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex flex-col sm:flex-row gap-2">
                    <Input
                      value={vaultPathInput}
                      onChange={(e) => setVaultPathInput(e.target.value)}
                      placeholder="输入本地文件夹绝对路径（例如 D:\Notes）…"
                      className="flex-1 h-8 text-xs"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      {isTauriDesktop() ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={addingVault}
                          onClick={() => void handlePickWatchedVault()}
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          选择文件夹…
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={!vaultPathInput.trim() || addingVault}
                        onClick={() => void handleAddWatchedVault()}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        登记目录
                      </Button>
                    </div>
                  </div>
                  {watchedVaults.length === 0 ? (
                    <p className="px-5 py-6 text-center text-xs text-[var(--ink-muted)]">
                      暂未登记本地资料目录。
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border-default)]">
                      {watchedVaults.map((vault) => (
                        <li
                          key={vault.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[var(--bg-hover)] transition-colors"
                        >
                          <div className="min-w-0">
                            <code className="text-xs text-[var(--ink-primary)] break-all">
                              {vault.folder_path}
                            </code>
                            <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                              {vault.last_scanned_at
                                ? `上次扫描：${formatBackupTime(vault.last_scanned_at)}`
                                : "尚未扫描"}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={scanningVaultId !== null}
                              onClick={() => void handleScanWatchedVault(vault.id, vault.folder_path)}
                            >
                              {scanningVaultId === vault.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FolderSync className="h-3.5 w-3.5" />
                              )}
                              立即扫描一次
                            </Button>
                            <SimpleTooltip label="移除目录登记" side="top">
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="移除目录登记"
                                disabled={deletingVaultId === vault.id}
                                onClick={() => void handleDeleteWatchedVault(vault.id)}
                                className="hover:text-[var(--danger)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </SimpleTooltip>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Backups List */}
                <div className="v2-settings-card overflow-visible">
                  <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium text-[var(--ink-primary)]">联合备份列表</h3>
                      {backupsQuery.isFetching ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ink-muted)]" />
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <Input
                        id="settings-backup-label"
                        value={backupLabel}
                        onChange={(event) => setBackupLabel(event.target.value)}
                        placeholder="备份标签（可选）"
                        maxLength={120}
                        disabled={creatingBackup}
                        className="h-8 w-full text-xs sm:w-44"
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        className="shrink-0"
                        disabled={creatingBackup}
                        onClick={() => void handleCreateBackup()}
                      >
                        {creatingBackup ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Database className="h-3.5 w-3.5" />
                        )}
                        {creatingBackup ? "正在创建…" : "创建备份"}
                      </Button>
                    </div>
                  </div>

                  {backupsQuery.isPending ? (
                    <div className="p-8 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      正在读取备份列表…
                    </div>
                  ) : backupsQuery.isError ? (
                    <EmptyState
                      icon={<AlertTriangle className="h-5 w-5 text-[var(--danger)]" />}
                      title="无法读取备份列表"
                      description={errorMessage(backupsQuery.error, "请检查本地后端服务是否已启动。")}
                      action={
                        <Button size="sm" onClick={() => void backupsQuery.refetch()}>
                          重试
                        </Button>
                      }
                    />
                  ) : backups.length === 0 ? (
                    <EmptyState
                      icon={<Database className="h-5 w-5" />}
                      title="还没有联合备份"
                      description="创建后会同时保存 SQLite 快照、原件对象与 SHA-256 清单，可随时校验完整性。"
                      action={
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={creatingBackup}
                          onClick={() => void handleCreateBackup()}
                        >
                          创建第一份备份
                        </Button>
                      }
                    />
                  ) : (
                    <ul aria-label="联合备份列表" className="divide-y divide-[var(--border-default)]">
                      {backups.map((backup) => {
                        const result = verifyResults[backup.id];
                        const isVerifying = verifyingBackupId === backup.id;
                        return (
                          <li
                            key={backup.id}
                            className="px-5 py-4 flex flex-col gap-2 hover:bg-[var(--bg-hover)] transition-colors"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-[var(--ink-primary)]">
                                    {backup.label || "未命名备份"}
                                  </span>
                                  <Badge variant="neutral" className="tabular-nums">
                                    {formatBytes(backup.size_bytes)}
                                  </Badge>
                                  {typeof backup.object_count === "number" ? (
                                    <Badge variant="neutral" className="tabular-nums">
                                      原件 {backup.object_count}
                                    </Badge>
                                  ) : null}
                                  {result ? (
                                    <Badge variant={result.ok ? "success" : "danger"}>
                                      {result.ok ? "校验通过" : "校验未通过"}
                                    </Badge>
                                  ) : backup.verified_at ? (
                                    <Badge variant="success">已校验</Badge>
                                  ) : null}
                                </div>
                                <p className="mt-1 text-xs text-[var(--ink-secondary)] break-all tabular-nums">
                                  <time dateTime={backup.created_at}>
                                    {formatBackupTime(backup.created_at)}
                                  </time>
                                  {" · "}
                                  <code>{backup.id}</code>
                                  {backup.verified_at
                                    ? ` · 上次校验 ${formatBackupTime(backup.verified_at)}`
                                    : ""}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={verifyingBackupId !== null || restoring}
                                  onClick={() => void handleVerifyBackup(backup)}
                                >
                                  {isVerifying ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                  )}
                                  {isVerifying ? "校验中…" : "校验"}
                                </Button>
                                <SimpleTooltip
                                  label={
                                    !isTauriDesktop()
                                      ? "仅桌面原生端支持在线编排恢复"
                                      : !(result?.ok || Boolean(backup.verified_at))
                                        ? "请先通过校验再恢复此备份"
                                        : "恢复此联合备份（会保留当前数据副本）"
                                  }
                                  side="top"
                                >
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={
                                      !isTauriDesktop() ||
                                      restoring ||
                                      verifyingBackupId !== null ||
                                      !(result?.ok || Boolean(backup.verified_at))
                                    }
                                    onClick={() => {
                                      setRestoreConfirmText("");
                                      setRestoreProgress(null);
                                      setRestoreTarget(backup);
                                    }}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    恢复
                                  </Button>
                                </SimpleTooltip>
                              </div>
                            </div>

                            {result ? (
                              <div
                                role={result.ok ? "status" : "alert"}
                                className={cn(
                                  "rounded-xl px-3 py-2 text-xs",
                                  result.ok ? "bg-[var(--ok-soft)]" : "bg-[var(--danger-soft)]",
                                )}
                              >
                                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--ink-primary)]">
                                  <span className="font-medium">
                                    {result.ok ? "校验通过" : "校验未通过"}
                                  </span>
                                  <span className="text-[var(--ink-secondary)] tabular-nums">
                                    已检查 {result.checked_files} 个文件 · 对象 {result.object_count} 个 ·
                                    数据库 {formatBytes(result.database_bytes)}
                                  </span>
                                </p>
                                {result.errors.length > 0 ? (
                                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--ink-secondary)]">
                                    {result.errors.map((message, index) => (
                                      <li key={`${backup.id}-error-${index}`} className="break-words">
                                        {message}
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <p className="px-5 py-3 border-t border-[var(--border-default)] text-xs text-[var(--ink-muted)]">
                    恢复前必须先通过校验；桌面端会自动停止本地服务、保留当前数据目录副本（data.pre-restore-*），替换失败时自动回滚。
                  </p>
                </div>
              </section>
            ) : null}

            {/* TAB 4: KEYBOARD SHORTCUTS */}
            {activeTab === "keyboard" ? (
              <section aria-labelledby="settings-keyboard-heading" className="space-y-4">
                <div className="px-0.5">
                  <h2
                    id="settings-keyboard-heading"
                    className="reader-serif text-base font-semibold tracking-tight text-[var(--ink-primary)]"
                  >
                    键盘与快捷键
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    展示全部内置命令快捷键（只读）；若全局快捷键被系统或其他软件占用，会在此标红提示。
                  </p>
                </div>

                {/* Global OS Shortcuts Status & Quick-Capture Preset Switcher */}
                <div className="v2-settings-card overflow-visible">
                  <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium text-[var(--ink-primary)]">系统级全局快捷键</h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        在任意软件上方秒唤水彩灵感胶囊；若与输入法或启动器冲突可随时切换预设。
                      </p>
                    </div>
                    {isTauriDesktop() ? (
                      <div className="v2-settings-inline-pills">
                        {QUICK_CAPTURE_SHORTCUT_PRESETS.map((preset) => {
                          const displayLabel = isMac ? preset.macLabel : preset.winLabel;
                          const active = shortcutStatuses.some(
                            (s) => s.id === "global.quickCapture" && s.accelerator === preset.id,
                          );
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-active={active ? "true" : "false"}
                              onClick={async () => {
                                try {
                                  const status = await desktopBridge.app.setQuickCaptureShortcut(preset.id);
                                  setShortcutStatuses([status]);
                                  pushToast(
                                    status.registered
                                      ? { kind: "success", title: `已将全局灵感胶囊快捷键设为 ${displayLabel}` }
                                      : {
                                          kind: "error",
                                          title: `${displayLabel} 注册失败`,
                                          description: status.error ?? "可能已被其他程序占用",
                                        },
                                  );
                                } catch (err) {
                                  pushToast({
                                    kind: "error",
                                    title: "切换全局快捷键失败",
                                    description: errorMessage(err),
                                  });
                                }
                              }}
                              className="v2-settings-inline-pill"
                            >
                              {displayLabel}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                  {shortcutStatuses.length === 0 ? (
                    <p className="px-5 py-4 text-xs text-[var(--ink-muted)]">
                      {isTauriDesktop()
                        ? "未检测到已声明的系统级全局快捷键。"
                        : `浏览器模式不注册系统级全局快捷键（桌面端支持 ${formatAcceleratorLabel("CmdOrCtrl+Shift+N", isMac)} 或 ${formatAcceleratorLabel("Alt+Space", isMac)} 随时唤起全局灵感胶囊）。`}
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border-default)]">
                      {shortcutStatuses.map((item) => (
                        <li
                          key={item.id}
                          className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--ink-primary)]">{item.label}</p>
                            {!item.registered && item.error ? (
                              <p className="mt-0.5 text-[var(--danger)]">{item.error}</p>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <kbd className="v2-settings-kbd">
                              {formatAcceleratorLabel(item.accelerator, isMac)}
                            </kbd>
                            <Badge variant={item.registered ? "success" : "danger"}>
                              {item.registered ? "已注册" : "被系统占用"}
                            </Badge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* App Commands grouped from COMMANDS */}
                <div className="space-y-4">
                  {groupedCommands.map(({ group, items }) => (
                    <div key={group} className="space-y-2">
                      <h3 className="px-1 text-xs font-semibold text-[var(--ink-muted)] tracking-wide">{group}</h3>
                      <div className="v2-settings-card overflow-visible">
                        <ul className="divide-y divide-[var(--border-default)]">
                          {items.map((cmd) => {
                            const keys = formatShortcutKeys(cmd, isMac);
                            const displayShortcut =
                              keys.length === 0
                                ? null
                                : cmd.chord
                                  ? keys.join(" ")
                                  : isMac
                                    ? keys.join("")
                                    : keys.join("+");
                            return (
                              <li
                                key={cmd.id}
                                className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                              >
                                <span className="text-[var(--ink-primary)]">{cmd.label}</span>
                                {displayShortcut ? (
                                  <kbd className="v2-settings-kbd tabular-nums">{displayShortcut}</kbd>
                                ) : (
                                  <span className="text-[var(--ink-muted)]">—</span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* TAB 5: ABOUT, DIAGNOSTICS & TRI-VIEW GUIDE */}
            {activeTab === "about" ? (
              <section aria-labelledby="settings-about-heading" className="space-y-4">
                <div className="px-0.5">
                  <h2
                    id="settings-about-heading"
                    className="reader-serif text-base font-semibold tracking-tight text-[var(--ink-primary)]"
                  >
                    关于脉络 KnowNexus
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    面向资料、论文与零散笔记的本地优先个人资料库、随记库与深度阅读工作台。
                  </p>
                </div>

                <div className="v2-settings-card overflow-visible">
                  <dl className="divide-y divide-[var(--border-default)] text-sm">
                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-[var(--ink-secondary)]">应用版本</dt>
                      <dd className="text-[var(--ink-primary)] font-mono text-xs tabular-nums">
                        v{appInfo?.appVersion || systemInfo?.app_version || "0.2.0"}
                      </dd>
                    </div>
                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-[var(--ink-secondary)]">桌面壳与平台</dt>
                      <dd className="text-[var(--ink-primary)] text-xs tabular-nums">
                        {desktopRuntimeLabel()}
                        {appInfo ? ` · Tauri ${appInfo.tauriVersion} (${appInfo.os}/${appInfo.arch})` : ""}
                      </dd>
                    </div>
                    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-[var(--ink-secondary)]">本地服务运行时</dt>
                      <dd className="text-[var(--ink-primary)] text-xs tabular-nums">
                        {systemInfo?.python_version
                          ? `Python ${systemInfo.python_version} · ${systemInfo.platform || ""}`
                          : "—"}
                      </dd>
                    </div>
                    <div className="px-5 py-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <dt className="text-[var(--ink-primary)] font-medium flex items-center gap-2">
                            <span>版本更新检查</span>
                            {updateInfo ? (
                              updateInfo.error ? (
                                <Badge variant="warning">检查未完成</Badge>
                              ) : updateInfo.has_update && updateInfo.latest_version ? (
                                <Badge variant="brand">发现新版本 v{updateInfo.latest_version}</Badge>
                              ) : (
                                <Badge variant="success">已是最新版本</Badge>
                              )
                            ) : null}
                          </dt>
                          <dd className="text-xs text-[var(--ink-muted)] mt-0.5">
                            {updateInfo?.error
                              ? updateInfo.error
                              : updateInfo?.has_update && updateInfo.latest_version
                                ? `检测到 GitHub Releases 新版本 v${updateInfo.latest_version}（当前 v${updateInfo.current_version}），支持直接下载覆盖安装且保留本地数据。`
                                : "连接 GitHub Releases 检查 KnowNexus Desktop 最新安装包。"}
                          </dd>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant={updateInfo?.has_update ? "outline" : "secondary"}
                            disabled={checkingUpdate}
                            onClick={() => void handleCheckUpdate()}
                          >
                            {checkingUpdate ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            {checkingUpdate ? "检查中…" : "检查更新"}
                          </Button>
                          {updateInfo?.has_update && updateInfo.download_url ? (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => void openExternalUrl(updateInfo.download_url!)}
                            >
                              <Download className="h-3.5 w-3.5" />
                              下载新版安装包
                            </Button>
                          ) : null}
                          {updateInfo?.release_url ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void openExternalUrl(updateInfo.release_url)}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              查看 Releases
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      {updateInfo?.has_update && updateInfo.release_notes ? (
                        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] p-3.5 text-xs text-[var(--ink-secondary)] whitespace-pre-wrap max-h-40 overflow-y-auto leading-relaxed">
                          {updateInfo.release_notes.slice(0, 900)}
                        </div>
                      ) : null}
                    </div>
                    <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <dt className="text-[var(--ink-primary)] font-medium">诊断信息与上手引导</dt>
                        <dd className="text-xs text-[var(--ink-muted)] mt-0.5">
                          复制脱敏后的运行状态与近 50 行日志用于排查，绝不包含 API Key 或鉴权令牌。
                        </dd>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={copyingDiagnostics}
                          onClick={() => void handleCopyDiagnostics()}
                        >
                          {copyingDiagnostics ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          复制脱敏诊断信息
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setOnboardingOpen(true)}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          重播上手引导
                        </Button>
                      </div>
                    </div>
                    <div className="px-5 py-3.5 space-y-1">
                      <dt className="text-xs font-medium text-[var(--ink-secondary)]">开源组件许可</dt>
                      <dd className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        本软件基于 Tauri v2 (MIT/Apache-2.0)、React (MIT)、FastAPI (MIT)、PDF.js
                        (Apache-2.0)、React Flow (MIT)、Sigma.js (MIT) 与 KaTeX (MIT) 构建。
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* #guide Tri-View Narrative Quick Guide (WP-16 / WP-19) */}
                <div id="guide" className="v2-settings-card p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Compass className="h-4 w-4 text-[var(--accent)]" />
                    <h3 className="reader-serif text-sm font-semibold text-[var(--ink-primary)]">
                      三个空间如何配合？
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    脉络 KnowNexus 将知识整理拆为三个互补视图，数据互通且支持从任意卡片互相跳转：
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <Link
                      to="/notes?view=wall"
                      className="v2-pressable v2-settings-guide-tile space-y-1"
                    >
                      <p className="font-semibold text-[var(--ink-primary)]">1. 笔记与随记 · 看素材</p>
                      <p className="text-[var(--ink-secondary)] leading-relaxed">
                        汇集原文划线、PDF 框选标注与独立随记，适合快速收集、筛选标签与随机重温。
                      </p>
                    </Link>
                    <Link
                      to="/knowledge"
                      className="v2-pressable v2-settings-guide-tile space-y-1"
                    >
                      <p className="font-semibold text-[var(--ink-primary)]">2. 线索白板 · 做编排</p>
                      <p className="text-[var(--ink-secondary)] leading-relaxed">
                        单篇或专题的二维画布：框选编组、对齐、拉线索线、锁定位置，并对照右侧原文。
                      </p>
                    </Link>
                    <Link
                      to="/galaxy"
                      className="v2-pressable v2-settings-guide-tile space-y-1"
                    >
                      <p className="font-semibold text-[var(--ink-primary)]">3. 概念星图 · 看全局</p>
                      <p className="text-[var(--ink-secondary)] leading-relaxed">
                        跨文档的概念网络、领域聚类与路径发现，点击概念可直达对应白板节点。
                      </p>
                    </Link>
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>

      {/* Add / Edit Model Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "编辑模型配置" : "新增模型配置"}
          description="支持 OpenCode Go/Zen、DeepSeek、Claude、Gemini、Ollama 及任意 OpenAI/Anthropic 兼容接口；密钥仅加密保存在本地。"
          className="max-w-2xl"
        >
          <form onSubmit={(e) => void handleSubmitForm(e)} className="space-y-4">
            {/* Quick Provider Presets */}
            <div>
              <FieldLabel hint="点击一键填入地址与推荐模型">快速预设</FieldLabel>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                {MODEL_PRESETS.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={cn(
                        "v2-pressable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <span>{preset.name}</span>
                      {preset.badge ? (
                        <span className="text-[10px] px-1 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
                          {preset.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {activePreset ? (
                <p className="mt-1.5 text-xs text-[var(--ink-muted)] leading-relaxed">
                  {activePreset.hint}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="model-label">配置名称</FieldLabel>
                <Input
                  id="model-label"
                  placeholder="例如：OpenCode Go · GLM-5"
                  value={draft.label}
                  onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                  autoFocus
                />
              </div>

              <div>
                <FieldLabel htmlFor="model-key" hint={editing ? "留空则保留原密钥" : localEndpointOptionalKey ? "本机可留空" : "必填"}>
                  API Key
                </FieldLabel>
                <div className="relative">
                  <Input
                    id="model-key"
                    type={showKey ? "text" : "password"}
                    autoComplete="off"
                    placeholder={
                      editing
                        ? "如需更换请粘贴新密钥"
                        : localEndpointOptionalKey
                          ? "本机/局域网模型可留空"
                          : "sk-..."
                    }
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
            </div>

            {/* Interface Protocol */}
            <div>
              <FieldLabel hint="部分网关（如 OpenCode Go）按模型区分 OpenAI / Anthropic 协议">
                接口协议
              </FieldLabel>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PROTOCOL_OPTIONS.map((p) => {
                  const active = draft.provider === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => handleProviderChange(p.value)}
                      title={p.hint}
                      className={cn(
                        "text-left px-2.5 py-2 rounded-lg border transition-colors",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-default)] hover:bg-[var(--bg-subtle)]",
                      )}
                    >
                      <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                        {p.shortLabel}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">
                        {p.value === "openai_compatible"
                          ? "/chat/completions"
                          : p.value === "anthropic_compatible"
                            ? "/messages"
                            : p.value === "deepseek"
                              ? "官方原生"
                              : "Responses / 兼容"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel
                htmlFor="model-endpoint"
                hint={
                  draft.provider === "openai_compatible" || draft.provider === "anthropic_compatible"
                    ? "必填（自动剥离多余的 /chat/completions 或 /messages 后缀）"
                    : "可选，留空使用官方地址"
                }
              >
                服务地址 (Base URL)
              </FieldLabel>
              <Input
                id="model-endpoint"
                type="url"
                placeholder={
                  draft.provider === "anthropic_compatible"
                    ? "https://api.anthropic.com/v1"
                    : "https://opencode.ai/zen/go/v1"
                }
                value={draft.endpointUrl}
                onChange={(e) => setDraft((d) => ({ ...d, endpointUrl: e.target.value }))}
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <FieldLabel htmlFor="model-id" className="mb-0">
                  模型标识 (Model ID)
                </FieldLabel>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs"
                  disabled={fetchingModels || saving}
                  onClick={() => void handleFetchModels()}
                >
                  {fetchingModels ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ListFilter className="h-3 w-3" />
                  )}
                  拉取模型列表
                </Button>
              </div>
              <Input
                id="model-id"
                placeholder="例如：glm-5、kimi-k2.5、claude-sonnet-4-5"
                value={draft.model}
                onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
              />

              {/* Recommended Model Chips */}
              {activePreset && activePreset.recommendedModels.length > 0 && fetchedModels.length === 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--ink-muted)]">常用：</span>
                  {activePreset.recommendedModels.map((mid) => (
                    <button
                      key={mid}
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, model: mid }))}
                      className={cn(
                        "px-2 py-0.5 rounded-md border text-[11px] font-mono transition-colors",
                        draft.model === mid
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                      )}
                    >
                      {mid}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Live Fetched Model Chips */}
              {fetchedModels.length > 0 ? (
                <div className="mt-2 rounded-xl bg-[var(--bg-subtle)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                      服务端返回 {fetchedModels.length} 个可用模型（点击选中）
                    </span>
                    {fetchedModels.length > 8 ? (
                      <Input
                        value={modelFilter}
                        onChange={(e) => setModelFilter(e.target.value)}
                        placeholder="筛选模型…"
                        className="h-6 w-36 text-xs"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {visibleFetchedModels.map((mid) => (
                      <button
                        key={mid}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, model: mid }))}
                        className={cn(
                          "px-2 py-0.5 rounded-md border text-[11px] font-mono transition-colors",
                          draft.model === mid
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)]",
                        )}
                      >
                        {mid}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Probe / Connection Test Feedback */}
            {probeFeedback ? (
              <div
                role={probeFeedback.ok ? "status" : "alert"}
                className={cn(
                  "rounded-xl px-3 py-2 text-xs space-y-1.5",
                  probeFeedback.ok ? "bg-[var(--ok-soft)] text-[var(--ink-primary)]" : "bg-[var(--danger-soft)] text-[var(--ink-primary)]",
                )}
              >
                <p className="font-medium">
                  {probeFeedback.ok
                    ? `连通成功${probeFeedback.latency_ms ? ` · ${probeFeedback.latency_ms} ms` : ""}${probeFeedback.reply_preview ? `（回复：${probeFeedback.reply_preview}）` : ""}`
                    : probeFeedback.error || "探测失败，请检查地址、协议或密钥。"}
                </p>
                {!probeFeedback.ok && probeFeedback.suggested_provider ? (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[var(--ink-secondary)]">
                      该模型可能要求使用 {protocolShortLabel(probeFeedback.suggested_provider)} 协议：
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-xs"
                      disabled={testingConnection}
                      onClick={() => void handleTestConnection(probeFeedback.suggested_provider!)}
                    >
                      切换为「{protocolShortLabel(probeFeedback.suggested_provider)}」并重试
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {formError ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {formError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={testingConnection || saving}
                onClick={() => void handleTestConnection()}
              >
                {testingConnection ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlugZap className="h-3.5 w-3.5" />
                )}
                {testingConnection ? "正在测试…" : "测试连接"}
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                  取消
                </Button>
                <Button variant="primary" type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {editing ? "保存修改" : "添加配置"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Custom Storage Directory Dialog */}
      <Dialog
        open={Boolean(dirDialogKind)}
        onOpenChange={(open) => {
          if (!open && !savingDir) {
            setDirDialogKind(null);
            setDirError("");
          }
        }}
      >
        <DialogContent
          title={dirDialogKind ? `自定义${STORAGE_DIR_META[dirDialogKind].title}` : "自定义目录"}
          description={dirDialogKind ? STORAGE_DIR_META[dirDialogKind].note : ""}
        >
          <div className="space-y-4">
            <div>
              <FieldLabel htmlFor="custom-storage-dir-input">保存路径（本地绝对文件夹）</FieldLabel>
              <div className="flex items-center gap-2">
                <Input
                  id="custom-storage-dir-input"
                  value={dirDraftPath}
                  onChange={(e) => {
                    setDirDraftPath(e.target.value);
                    setDirError("");
                  }}
                  placeholder={dirDialogKind ? STORAGE_DIR_META[dirDialogKind].placeholder : ""}
                  disabled={savingDir}
                  className="flex-1 font-mono text-xs"
                  autoFocus
                />
                {isTauriDesktop() ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={savingDir}
                    onClick={() => void handlePickStorageDir()}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    选择文件夹…
                  </Button>
                ) : null}
              </div>
            </div>

            {dirDialogKind === "data" ? (
              <label className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={dirMigrateExisting}
                  onChange={(e) => setDirMigrateExisting(e.target.checked)}
                  disabled={savingDir}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span className="text-[var(--ink-secondary)] leading-relaxed">
                  <strong className="text-[var(--ink-primary)] font-medium">
                    自动迁移现有数据库与资料原件到新目录
                  </strong>
                  （仅复制不删除原目录；若目标目录已存在 KnowNexus 数据库则直接切换而不覆盖）。
                </span>
              </label>
            ) : null}

            {dirError ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {dirError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={savingDir}
                onClick={() => void handleSaveStorageDir(true)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                恢复默认位置
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={savingDir}
                  onClick={() => setDirDialogKind(null)}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={savingDir || !dirDraftPath.trim()}
                  onClick={() => void handleSaveStorageDir(false)}
                >
                  {savingDir ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {savingDir ? "正在应用…" : "保存并应用"}
                </Button>
              </div>
            </div>
          </div>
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

      {/* Restore Backup Confirm Dialog */}
      <Dialog
        open={Boolean(restoreTarget)}
        onOpenChange={(open) => {
          if (!open && !restoring) {
            setRestoreTarget(null);
            setRestoreConfirmText("");
          }
        }}
      >
        <DialogContent
          title="恢复联合备份"
          description={`将从「${restoreTarget?.label || restoreTarget?.id || ""}」恢复数据库与原件。当前数据目录会被保留为 data.pre-restore-* 副本，期间本地服务会短暂重启。`}
        >
          <div className="space-y-3">
            <div>
              <FieldLabel htmlFor="restore-confirm-input">输入「恢复」以确认继续</FieldLabel>
              <Input
                id="restore-confirm-input"
                value={restoreConfirmText}
                onChange={(e) => setRestoreConfirmText(e.target.value)}
                placeholder="恢复"
                disabled={restoring}
              />
            </div>
            {restoreProgress ? (
              <div
                role="status"
                className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
              >
                <div className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                  <span>{restoreProgress.message}</span>
                </div>
                {restoreProgress.bytesTotal > 0 ? (
                  <p className="mt-1 tabular-nums text-[var(--ink-muted)]">
                    {formatBytes(restoreProgress.bytesDone)} / {formatBytes(restoreProgress.bytesTotal)}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                disabled={restoring}
                onClick={() => {
                  setRestoreTarget(null);
                  setRestoreConfirmText("");
                }}
              >
                取消
              </Button>
              <Button
                variant="danger"
                disabled={restoring || restoreConfirmText.trim() !== "恢复"}
                onClick={() => void handleConfirmRestore()}
              >
                {restoring ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                {restoring ? "正在恢复…" : "确认恢复"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </TooltipProvider>
  );
}
