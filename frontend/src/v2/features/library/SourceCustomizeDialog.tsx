import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Check, ImagePlus, Loader2, RotateCcw, Trash2 } from "lucide-react";
import type { SourceSummary } from "../../../types";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { FieldLabel, Input } from "../../components/ui/Input";
import { cn } from "../../lib/cn";
import { cleanDisplayTitle, sourceTypeLabel } from "../../lib/format";
import type { SourceCoverOverride } from "../../stores/uiStore";
import { BOOK_COVER_PRESETS, getBookCoverStyle } from "./BookCoverCard";

async function compressCoverImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("无法读取图片文件"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("图片格式不受支持"));
    el.src = dataUrl;
  });

  const maxW = 640;
  const maxH = 640;
  const scale = Math.min(1, maxW / Math.max(1, img.width), maxH / Math.max(1, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.78);
}

export function SourceCustomizeDialog({
  source,
  initialCover,
  onClose,
  onSave,
}: {
  source: SourceSummary | null;
  initialCover?: SourceCoverOverride;
  onClose: () => void;
  onSave: (
    source: SourceSummary,
    nextTitle: string,
    nextCover: SourceCoverOverride | null,
  ) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [presetId, setPresetId] = useState<string | undefined>(undefined);
  const [customBg, setCustomBg] = useState<string | undefined>(undefined);
  const [customImage, setCustomImage] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!source) return;
    setTitle(cleanDisplayTitle(source.title || source.source_name));
    setSubtitle(initialCover?.subtitle ?? "");
    setPresetId(initialCover?.presetId);
    setCustomBg(initialCover?.customBg);
    setCustomImage(initialCover?.customImage);
    setError("");
  }, [source, initialCover]);

  const draftCover: SourceCoverOverride | undefined =
    presetId || customBg || customImage || subtitle.trim()
      ? {
          ...(presetId ? { presetId } : {}),
          ...(customBg ? { customBg } : {}),
          ...(customImage ? { customImage } : {}),
          ...(subtitle.trim() ? { subtitle: subtitle.trim() } : {}),
        }
      : undefined;

  const previewAppearance = source
    ? getBookCoverStyle(source.id, source.type, draftCover)
    : null;

  const handleImagePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setError("请选择 PNG / JPG / WebP 等常见图片格式");
      return;
    }
    try {
      const compressed = await compressCoverImage(picked);
      setCustomImage(compressed);
      setPresetId(undefined);
      setCustomBg(undefined);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "图片处理失败");
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!source || saving) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("文档标题不能为空");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(source, cleanTitle, draftCover ?? null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存自定义设置失败");
    } finally {
      setSaving(false);
    }
  };

  const originalName = source ? cleanDisplayTitle(source.source_name || source.title) : "";

  return (
    <Dialog open={Boolean(source)} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent
        title="自定义文档标题与封面"
        description="修改后的标题会同步更新至资料库、阅读器、搜索与伴读范围；封面背景支持低饱和色板、自定义纯色或本地图片。"
      >
        {source && previewAppearance ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-4 items-start">
              {/* Live WYSIWYG Cover Preview */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--ink-secondary)]">实时封面预览</p>
                <div
                  className="v2-literal-cover w-full overflow-hidden select-none"
                  style={{ ...previewAppearance.coverStyle, minHeight: 196 }}
                >
                  <span
                    className="v2-cover-kicker"
                    style={{ color: previewAppearance.palette.muted }}
                  >
                    {sourceTypeLabel(source.type)}
                  </span>
                  <h3 className="text-sm font-semibold leading-snug line-clamp-4 tracking-tight">
                    {title.trim() || "未命名资料"}
                  </h3>
                  <p
                    className="text-[11px] line-clamp-2 leading-relaxed"
                    style={{ color: previewAppearance.palette.muted }}
                  >
                    {subtitle.trim() || source.summary || "个人资料库"}
                  </p>
                </div>
              </div>

              {/* Title & Cover Controls */}
              <div className="space-y-3.5 min-w-0">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <FieldLabel htmlFor="source-custom-title" className="mb-0">
                      显示标题
                    </FieldLabel>
                    {originalName && title.trim() !== originalName ? (
                      <button
                        type="button"
                        onClick={() => setTitle(originalName)}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline"
                      >
                        <RotateCcw className="h-3 w-3" />
                        恢复原名
                      </button>
                    ) : null}
                  </div>
                  <Input
                    id="source-custom-title"
                    value={title}
                    maxLength={240}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setError("");
                    }}
                    placeholder="输入自定义文档标题…"
                    autoFocus
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="source-custom-subtitle" hint="可选，留空显示摘要">
                    封面副注 / 作者
                  </FieldLabel>
                  <Input
                    id="source-custom-subtitle"
                    value={subtitle}
                    maxLength={80}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="例如：Python 官方文档 · 核心参考"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      封面配色预设
                    </span>
                    {presetId || customBg || customImage ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPresetId(undefined);
                          setCustomBg(undefined);
                          setCustomImage(undefined);
                        }}
                        className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        恢复自动配色
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {BOOK_COVER_PRESETS.map((preset) => {
                      const active = !customImage && !customBg && presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          aria-label={`选择封面色板：${preset.label}`}
                          onClick={() => {
                            setPresetId(preset.id);
                            setCustomBg(undefined);
                            setCustomImage(undefined);
                          }}
                          className={cn(
                            "h-8 rounded-lg border inline-flex items-center justify-center transition-all",
                            active
                              ? "ring-2 ring-offset-1 ring-[var(--accent)] border-transparent"
                              : "border-[var(--border-strong)] hover:scale-[1.03]",
                          )}
                          style={{ backgroundColor: preset.bg, color: preset.fg }}
                        >
                          {active ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Solid Color + Local Cover Image */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs text-[var(--ink-primary)] cursor-pointer transition-colors">
                    <input
                      type="color"
                      value={customBg || previewAppearance.palette.bg}
                      onChange={(e) => {
                        setCustomBg(e.target.value);
                        setPresetId(undefined);
                        setCustomImage(undefined);
                      }}
                      className="h-4 w-4 rounded border-0 bg-transparent cursor-pointer p-0"
                    />
                    <span>自定义背景色</span>
                  </label>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleImagePick(e)}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => fileRef.current?.click()}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {customImage ? "更换背景图" : "上传背景图"}
                  </Button>

                  {customImage ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs text-[var(--danger)] hover:text-[var(--danger)]"
                      onClick={() => setCustomImage(undefined)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      移除图片
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            {error ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {error}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button variant="ghost" onClick={onClose} disabled={saving}>
                取消
              </Button>
              <Button variant="primary" type="submit" disabled={saving || !title.trim()}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {saving ? "保存中…" : "保存设置"}
              </Button>
            </div>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
