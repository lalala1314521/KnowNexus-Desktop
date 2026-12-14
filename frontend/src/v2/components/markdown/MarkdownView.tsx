import {
  Children,
  Fragment,
  Suspense,
  cloneElement,
  isValidElement,
  lazy,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  AlertTriangle,
  BookOpenText,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  ImageOff,
  Info,
  Lightbulb,
  Pin,
  RotateCcw,
  Sparkles,
  StickyNote,
} from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "../../../api";
import { NEXUS_IMAGE_MIME } from "../../lib/boardOverlayUtils";
import { cn } from "../../lib/cn";
import { copyPlainText } from "../../lib/desktopBridge";
import { cleanCitationPreview } from "../../lib/citationPreview";
import { cleanHeadingText } from "../../lib/documentToc";
import { cleanDisplayTitle } from "../../lib/format";
import { normalizeDisplayMarkdown } from "../../lib/markdownNormalize";
import { hasMathSyntax, parseNoteTokens, type NoteObjectEmbed } from "../../lib/noteSyntax";
import { splitCitationTokens } from "../../lib/studioLogic";
import type { ReaderHeadingStyle } from "../../stores/uiStore";
import "../../styles/markdown.css";

const LazyMathMarkdown = lazy(() => import("./MathMarkdownPlugin"));

export type MarkdownCitation = {
  id: string;
  title: string;
  locator: string;
  snippet?: string;
  external?: boolean;
};

export type MarkdownImageSourceContext = {
  sourceId?: string;
  versionId?: string;
  sourceTitle?: string;
};

export type MarkdownViewProps = {
  content: string;
  sourceUrl?: string | null;
  className?: string;
  headingStyle?: ReaderHeadingStyle;
  citations?: MarkdownCitation[];
  imageSourceContext?: MarkdownImageSourceContext;
  onPinImageToBoard?: (payload: { imageUrl: string; alt: string }) => void;
  onCitationClick?: (index: number) => void;
  onObjectClick?: (embed: NoteObjectEmbed) => void;
  onTagClick?: (tag: string) => void;
  onRendered?: (info: { phase: "plain" | "math" }) => void;
};

const SKIP_DECORATE_TAGS = new Set([
  "code",
  "pre",
  "a",
  "p",
  "ul",
  "ol",
  "li",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tr",
  "td",
  "th",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "math",
  "semantics",
  "annotation",
  "mtext",
  "mrow",
  "mi",
  "mn",
  "mo",
  "msup",
  "msub",
  "mfrac",
  "msqrt",
  "svg",
  "path",
  "g",
]);

function MarkdownLink({ href, children, ...props }: ComponentPropsWithoutRef<"a">) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" {...props}>
      {children}
    </a>
  );
}

const ATTACHMENT_URL_RE = /^\/api\/v1\/workspace\/attachments\/([0-9a-f]{64}\.(?:png|jpg|jpeg|webp|gif))$/;
const attachmentBlobCache = new Map<string, string>();
const remoteImageBlobCache = new Map<string, string>();
const MAX_ATTACHMENT_BLOB_CACHE = 64;
const MAX_REMOTE_IMAGE_CACHE = 80;

function getLruBlobUrl(cache: Map<string, string>, key: string): string | undefined {
  const hit = cache.get(key);
  if (hit !== undefined) {
    // Refresh recency for true LRU eviction order.
    cache.delete(key);
    cache.set(key, hit);
  }
  return hit;
}

function setLruBlobUrl(
  cache: Map<string, string>,
  key: string,
  objectUrl: string,
  maxEntries: number,
): void {
  const existing = cache.get(key);
  if (existing) {
    if (existing !== objectUrl) URL.revokeObjectURL(existing);
    cache.delete(key);
  } else if (cache.size >= maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = cache.get(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      cache.delete(oldestKey);
    }
  }
  cache.set(key, objectUrl);
}

function cacheAttachmentBlob(key: string, objectUrl: string): void {
  setLruBlobUrl(attachmentBlobCache, key, objectUrl, MAX_ATTACHMENT_BLOB_CACHE);
}

function cacheRemoteImageBlob(key: string, objectUrl: string): void {
  setLruBlobUrl(remoteImageBlobCache, key, objectUrl, MAX_REMOTE_IMAGE_CACHE);
}

function normalizeImageSource(
  rawSrc?: string,
  sourceUrl?: string | null,
): {
  kind: "attachment" | "inline" | "remote" | "unresolved-relative" | "invalid";
  resolved: string | null;
  attachmentId: string | null;
} {
  const cleaned = (rawSrc || "")
    .trim()
    .replace(/&amp;/g, "&")
    .replace(/\\&/g, "&");
  if (!cleaned || /^javascript:/i.test(cleaned)) {
    return { kind: "invalid", resolved: null, attachmentId: null };
  }
  const attachmentMatch = ATTACHMENT_URL_RE.exec(cleaned);
  if (attachmentMatch?.[1]) {
    return { kind: "attachment", resolved: cleaned, attachmentId: attachmentMatch[1] };
  }
  if (/^(?:data:|blob:)/i.test(cleaned)) {
    return { kind: "inline", resolved: cleaned, attachmentId: null };
  }
  if (/^https?:\/\//i.test(cleaned)) {
    return { kind: "remote", resolved: cleaned, attachmentId: null };
  }
  if (cleaned.startsWith("//")) {
    return { kind: "remote", resolved: `https:${cleaned}`, attachmentId: null };
  }
  if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
    try {
      const abs = new URL(cleaned, sourceUrl).toString();
      if (/^https?:\/\//i.test(abs)) {
        return { kind: "remote", resolved: abs, attachmentId: null };
      }
    } catch {
      // Fall through to unresolved-relative
    }
  }
  return { kind: "unresolved-relative", resolved: cleaned, attachmentId: null };
}

export function MarkdownImage({
  src,
  alt,
  className,
  sourceUrl,
  imageSourceContext,
  onPinImageToBoard,
  ...props
}: ComponentPropsWithoutRef<"img"> & {
  sourceUrl?: string | null;
  imageSourceContext?: MarkdownImageSourceContext;
  onPinImageToBoard?: (payload: { imageUrl: string; alt: string }) => void;
}) {
  const normalized = useMemo(() => normalizeImageSource(src, sourceUrl), [src, sourceUrl]);
  const [phase, setPhase] = useState<"direct" | "proxying" | "proxied" | "failed">(() => {
    if (normalized.kind === "attachment") {
      return normalized.attachmentId && attachmentBlobCache.has(normalized.attachmentId)
        ? "proxied"
        : "proxying";
    }
    if (normalized.kind === "remote" && normalized.resolved && remoteImageBlobCache.has(normalized.resolved)) {
      return "proxied";
    }
    if (normalized.kind === "unresolved-relative" || normalized.kind === "invalid") {
      return "failed";
    }
    return "direct";
  });
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (normalized.kind === "attachment" && normalized.attachmentId) {
      return attachmentBlobCache.get(normalized.attachmentId) ?? null;
    }
    if (normalized.kind === "remote" && normalized.resolved) {
      return remoteImageBlobCache.get(normalized.resolved) ?? normalized.resolved;
    }
    return normalized.resolved;
  });
  const [retrySeq, setRetrySeq] = useState(0);
  const proxyAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    proxyAbortRef.current?.abort();
    proxyAbortRef.current = null;

    if (normalized.kind === "unresolved-relative" || normalized.kind === "invalid") {
      setResolvedSrc(null);
      setPhase("failed");
      return;
    }
    if (normalized.kind === "inline") {
      setResolvedSrc(normalized.resolved);
      setPhase("direct");
      return;
    }
    if (normalized.kind === "attachment" && normalized.attachmentId) {
      const cached = getLruBlobUrl(attachmentBlobCache, normalized.attachmentId);
      if (cached) {
        setResolvedSrc(cached);
        setPhase("proxied");
        return;
      }
      const controller = new AbortController();
      setPhase("proxying");
      void api
        .fetchWorkspaceAttachmentBlob(normalized.attachmentId, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          const objectUrl = URL.createObjectURL(blob);
          cacheAttachmentBlob(normalized.attachmentId!, objectUrl);
          setResolvedSrc(objectUrl);
          setPhase("proxied");
        })
        .catch(() => {
          if (!controller.signal.aborted) setPhase("failed");
        });
      return () => {
        controller.abort();
      };
    }
    if (normalized.kind === "remote" && normalized.resolved) {
      const cached = getLruBlobUrl(remoteImageBlobCache, normalized.resolved);
      if (cached) {
        setResolvedSrc(cached);
        setPhase("proxied");
        return;
      }
      setResolvedSrc(normalized.resolved);
      setPhase("direct");
    }
    return () => {
      proxyAbortRef.current?.abort();
      proxyAbortRef.current = null;
    };
  }, [normalized, retrySeq]);

  const handleImgError = useCallback(() => {
    if (normalized.kind === "remote" && normalized.resolved && phase === "direct") {
      const remoteUrl = normalized.resolved;
      const cached = getLruBlobUrl(remoteImageBlobCache, remoteUrl);
      if (cached) {
        setResolvedSrc(cached);
        setPhase("proxied");
        return;
      }
      proxyAbortRef.current?.abort();
      const controller = new AbortController();
      proxyAbortRef.current = controller;
      setPhase("proxying");
      void api
        .fetchProxiedImageBlob(remoteUrl, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          const objectUrl = URL.createObjectURL(blob);
          cacheRemoteImageBlob(remoteUrl, objectUrl);
          setResolvedSrc(objectUrl);
          setPhase("proxied");
        })
        .catch(() => {
          if (!controller.signal.aborted) setPhase("failed");
        })
        .finally(() => {
          if (proxyAbortRef.current === controller) {
            proxyAbortRef.current = null;
          }
        });
      return;
    }
    setPhase("failed");
  }, [normalized, phase]);

  if (phase === "proxying" && !resolvedSrc) {
    return (
      <span className="inline-block my-3 h-28 w-44 rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
    );
  }

  if (phase === "failed") {
    const label = (alt || "").trim() || "图片";
    const isRelative = normalized.kind === "unresolved-relative";
    const remoteHref = normalized.kind === "remote" ? normalized.resolved : null;
    return (
      <span className="v2-md-img-fallback" data-v2-widget="img-fallback">
        <ImageOff className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-[var(--ink-primary)] truncate">
            {label}
          </span>
          <span className="block text-[11px] text-[var(--ink-muted)] truncate">
            {isRelative
              ? `相对路径图片缺少原网页域名（${normalized.resolved || ""}），建议改用「网页链接」导入`
              : normalized.kind === "attachment"
                ? "本地图片附件暂时无法读取"
                : "远程图片受网络或防盗链限制未能加载"}
          </span>
        </span>
        {remoteHref ? (
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setRetrySeq((n) => n + 1)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              重试
            </button>
            <a
              href={remoteHref}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              <ExternalLink className="h-3 w-3" />
              原图
            </a>
          </span>
        ) : null}
      </span>
    );
  }

  const canonicalImageUrl = normalized.resolved || resolvedSrc || "";
  const handleImageDragStart = (e: React.DragEvent<HTMLImageElement>) => {
    if (!canonicalImageUrl) return;
    e.dataTransfer.setData(
      NEXUS_IMAGE_MIME,
      JSON.stringify({
        imageUrl: canonicalImageUrl,
        alt: alt ?? "",
        sourceId: imageSourceContext?.sourceId,
        versionId: imageSourceContext?.versionId,
        sourceTitle: imageSourceContext?.sourceTitle,
      }),
    );
    e.dataTransfer.setData("text/uri-list", canonicalImageUrl);
    e.dataTransfer.effectAllowed = "copy";
  };

  const imgEl = (
    <img
      src={resolvedSrc ?? undefined}
      alt={alt ?? ""}
      loading="lazy"
      draggable={Boolean(canonicalImageUrl)}
      onDragStart={handleImageDragStart}
      referrerPolicy="no-referrer"
      onError={handleImgError}
      className={cn(
        "my-3 max-w-full max-h-[480px] rounded-xl border border-[var(--border-default)] object-contain bg-[var(--bg-subtle)]",
        canonicalImageUrl && "cursor-grab active:cursor-grabbing",
        className,
      )}
      {...props}
    />
  );

  if (!onPinImageToBoard || !canonicalImageUrl) {
    return imgEl;
  }

  return (
    <span className="group/mdimg relative inline-block max-w-full align-top">
      {imgEl}
      <button
        type="button"
        data-v2-widget="img-pin"
        title="点击或直接拖动图片到右侧空间白板"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onPinImageToBoard({ imageUrl: canonicalImageUrl, alt: alt ?? "" });
        }}
        className="opacity-0 group-hover/mdimg:opacity-100 focus:opacity-100 transition-opacity absolute top-5 right-2.5 z-10 inline-flex items-center gap-1 h-7 px-2.5 rounded-full v2-glass-bar text-xs font-medium text-[var(--ink-primary)] hover:text-[var(--accent)] shadow-sm"
      >
        <Pin className="h-3 w-3 shrink-0" />
        <span>钉入白板</span>
      </button>
    </span>
  );
}

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return extractText(props?.children);
  }
  return "";
}

function isAnchorOnlyHeadingChild(node: ReactNode): boolean {
  if (!isValidElement<{ href?: string; children?: ReactNode }>(node)) return false;
  if (typeof node.props?.href !== "string") return false;
  const label = extractText(node.props.children).trim();
  return label === "" || /^[#¶§🔗]+$/u.test(label);
}

/** Remove scraped doc-site header anchor links (`[#](https://...)`) from rendered headings. */
function stripHeadingAnchorLinks(children: ReactNode): ReactNode {
  const arr = Children.toArray(children);
  if (arr.length === 0) return children;
  let start = 0;
  let end = arr.length;
  let strippedLead = false;
  while (start < end && isAnchorOnlyHeadingChild(arr[start])) {
    start += 1;
    strippedLead = true;
  }
  while (end > start && isAnchorOnlyHeadingChild(arr[end - 1])) {
    end -= 1;
  }
  if (start === 0 && end === arr.length) return children;
  const sliced = arr.slice(start, end);
  if (strippedLead && sliced.length > 0 && typeof sliced[0] === "string") {
    sliced[0] = sliced[0].replace(/^\s+/, "");
  }
  return sliced.length === 1 ? sliced[0] : sliced;
}

function CodeBlockFrame({ children, ...props }: ComponentPropsWithoutRef<"pre">) {
  const [copied, setCopied] = useState(false);

  const { lang, rawCode } = useMemo(() => {
    let detectedLang = "";
    let text = "";
    if (isValidElement<{ className?: string; children?: ReactNode }>(children)) {
      const cls = children.props.className || "";
      const m = cls.match(/language-([\w#+.-]+)/i);
      if (m) detectedLang = m[1];
      text = extractText(children.props.children);
    } else {
      text = extractText(children);
    }
    return { lang: detectedLang, rawCode: text.replace(/\n$/, "") };
  }, [children]);

  const handleCopy = async () => {
    const ok = await copyPlainText(rawCode);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="v2-code-frame" data-v2-widget="code-block">
      <div className="v2-code-header">
        <span className="font-mono uppercase tracking-wide">{lang || "code"}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--ok)]" />
              已复制
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              复制
            </>
          )}
        </button>
      </div>
      <pre {...props}>{children}</pre>
    </div>
  );
}

const CALLOUT_META: Record<
  string,
  { kind: string; label: string; icon: typeof Info }
> = {
  NOTE: { kind: "note", label: "说明", icon: Info },
  TIP: { kind: "tip", label: "提示", icon: Lightbulb },
  IMPORTANT: { kind: "important", label: "要点", icon: Sparkles },
  WARNING: { kind: "warning", label: "注意", icon: AlertTriangle },
  CAUTION: { kind: "caution", label: "警示", icon: Flame },
};

function stripCalloutMarker(children: ReactNode): {
  calloutKey: string | null;
  cleaned: ReactNode;
} {
  const arr = Array.isArray(children) ? children : [children];
  const firstIdx = arr.findIndex(
    (c) => !(typeof c === "string" && c.trim() === ""),
  );
  if (firstIdx < 0) return { calloutKey: null, cleaned: children };
  const first = arr[firstIdx];
  const plain = extractText(first).trimStart();
  const match = plain.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
  if (!match) return { calloutKey: null, cleaned: children };
  const key = match[1].toUpperCase();
  const markerText = match[0];

  const stripFirstText = (node: ReactNode): { node: ReactNode; done: boolean } => {
    if (typeof node === "string") {
      const idx = node.toUpperCase().indexOf(markerText.trim().toUpperCase());
      if (idx >= 0) {
        const after = node.slice(idx + markerText.trim().length).replace(/^\s*/, "");
        return { node: after, done: true };
      }
      return { node, done: false };
    }
    if (Array.isArray(node)) {
      let done = false;
      const mapped = node.map((item) => {
        if (done) return item;
        const res = stripFirstText(item);
        if (res.done) done = true;
        return res.node;
      });
      return { node: mapped, done };
    }
    if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined) {
      const res = stripFirstText(node.props.children);
      if (res.done) {
        return { node: cloneElement(node, undefined, res.node), done: true };
      }
    }
    return { node, done: false };
  };

  const nextArr = [...arr];
  nextArr[firstIdx] = stripFirstText(first).node;
  return { calloutKey: key, cleaned: nextArr };
}

function InlineCitationBadge({
  index,
  citation,
  onClick,
}: {
  index: number;
  citation: MarkdownCitation;
  onClick?: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openNow = () => {
    clearTimer();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, 120);
  };

  useEffect(() => clearTimer, []);

  const displayNum = index + 1;
  const displayTitle = cleanDisplayTitle(citation.title, citation.title);

  const handleActivate = () => {
    clearTimer();
    setOpen(false);
    onClick?.(index);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          data-v2-widget="citation"
          aria-label={`引用 ${displayNum}：${displayTitle}`}
          onMouseEnter={openNow}
          onMouseLeave={scheduleClose}
          onFocus={openNow}
          onBlur={scheduleClose}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleActivate();
          }}
          className="inline-flex items-center justify-center align-super mx-0.5 px-1 h-4 min-w-4 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] text-[11px] font-semibold leading-none tabular-nums transition-colors"
        >
          {displayNum}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onMouseEnter={openNow}
          onMouseLeave={scheduleClose}
          className="z-50 w-72 v2-glass-island rounded-xl p-3 space-y-2 v2-spotlight-enter"
        >
          <div className="flex items-start gap-2">
            <span className="inline-flex h-5 min-w-5 px-1 mt-0.5 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold tabular-nums shrink-0">
              {displayNum}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-[var(--ink-primary)] leading-snug line-clamp-2">
                {displayTitle}
              </p>
              <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] text-[var(--ink-muted)]">
                {citation.locator}
                {citation.external ? <ExternalLink className="h-3 w-3 shrink-0" /> : null}
              </span>
            </div>
          </div>

          {(() => {
            const preview = cleanCitationPreview(citation.snippet);
            return preview ? (
              <p className="text-[12px] text-[var(--ink-secondary)] leading-relaxed line-clamp-3 pl-2.5 border-l-2 border-[var(--accent)]">
                {preview}
              </p>
            ) : null;
          })()}

          {onClick ? (
            <button
              type="button"
              onClick={handleActivate}
              className="w-full h-7 px-2.5 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--bg-hover)] text-[var(--accent)] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {citation.external ? (
                <>
                  <ExternalLink className="h-3 w-3" />
                  打开外部来源
                </>
              ) : (
                <>
                  <BookOpenText className="h-3 w-3" />
                  点击定位原文高亮
                </>
              )}
            </button>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function InlineObjectPill({
  embed,
  onClick,
}: {
  embed: NoteObjectEmbed;
  onClick?: (embed: NoteObjectEmbed) => void;
}) {
  const Icon =
    embed.kind === "source"
      ? FileText
      : embed.kind === "concept"
        ? Compass
        : StickyNote;
  return (
    <button
      type="button"
      data-v2-widget="object-pill"
      data-embed-kind={embed.kind}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick?.(embed);
      }}
      className="v2-object-pill"
      title={`打开关联${embed.kind === "source" ? "资料" : embed.kind === "concept" ? "概念" : "随记"}：${embed.label}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{embed.label}</span>
    </button>
  );
}

function decoratePlainString(
  text: string,
  citations: MarkdownCitation[] | undefined,
  onCitationClick?: (index: number) => void,
  onObjectClick?: (embed: NoteObjectEmbed) => void,
  onTagClick?: (tag: string) => void,
): ReactNode {
  // Step 1: split Capacities [[kind:id|label]] & Bear #tag# tokens if present
  const tokens = parseNoteTokens(text);
  const hasEmbedOrTag = !(tokens.length === 1 && tokens[0].type === "text");
  const hasCites = Boolean(citations && citations.length > 0 && text.includes("["));

  if (!hasEmbedOrTag && !hasCites) return text;

  const out: ReactNode[] = [];
  tokens.forEach((tok, tokIdx) => {
    if (tok.type === "embed") {
      out.push(
        <InlineObjectPill
          key={`obj-${tokIdx}-${tok.embed.kind}-${tok.embed.id}`}
          embed={tok.embed}
          onClick={onObjectClick}
        />,
      );
      return;
    }
    if (tok.type === "tag") {
      out.push(
        <button
          key={`tag-${tokIdx}-${tok.tag}`}
          type="button"
          data-v2-widget="inline-tag"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onTagClick?.(tok.tag);
          }}
          className="v2-inline-tag hover:text-[var(--accent)] transition-colors"
        >
          #{tok.tag}
        </button>,
      );
      return;
    }

    if (!citations || citations.length === 0) {
      out.push(tok.value);
      return;
    }
    const segments = splitCitationTokens(tok.value, citations.length);
    if (segments.length === 1 && segments[0].kind === "text") {
      out.push(tok.value);
      return;
    }
    segments.forEach((seg, segIdx) => {
      if (seg.kind === "text") {
        out.push(seg.value);
        return;
      }
      seg.indices.forEach((idx, subIdx) => {
        out.push(
          <InlineCitationBadge
            key={`cite-${tokIdx}-${seg.offset}-${segIdx}-${idx}-${subIdx}`}
            index={idx}
            citation={citations[idx]}
            onClick={onCitationClick}
          />,
        );
      });
    });
  });

  return out;
}

function decorateChildren(
  node: ReactNode,
  citations: MarkdownCitation[] | undefined,
  onCitationClick?: (index: number) => void,
  onObjectClick?: (embed: NoteObjectEmbed) => void,
  onTagClick?: (tag: string) => void,
): ReactNode {
  if (typeof node === "string") {
    return decoratePlainString(node, citations, onCitationClick, onObjectClick, onTagClick);
  }
  if (Array.isArray(node)) {
    return node.map((child, idx) => {
      const decorated = decorateChildren(child, citations, onCitationClick, onObjectClick, onTagClick);
      if (Array.isArray(decorated)) {
        return <Fragment key={`cfrag-${idx}`}>{decorated}</Fragment>;
      }
      return decorated;
    });
  }
  if (
    isValidElement<{
      children?: ReactNode;
      className?: unknown;
      "data-v2-widget"?: unknown;
    }>(node)
  ) {
    if (typeof node.type === "string" && SKIP_DECORATE_TAGS.has(node.type)) {
      return node;
    }
    if (
      node.type === InlineCitationBadge ||
      node.type === InlineObjectPill ||
      node.type === MarkdownLink
    ) {
      return node;
    }
    if (node.props["data-v2-widget"] !== undefined) {
      return node;
    }
    if (typeof node.props.className === "string" && /\bkatex(?:-[\w-]+)?\b/.test(node.props.className)) {
      return node;
    }
    if (node.props.children === undefined) {
      return node;
    }
    return cloneElement(
      node,
      undefined,
      decorateChildren(node.props.children, citations, onCitationClick, onObjectClick, onTagClick),
    );
  }
  return node;
}

export const MarkdownView = memo(function MarkdownView({
  content,
  sourceUrl,
  className,
  headingStyle = "modern",
  citations,
  imageSourceContext,
  onPinImageToBoard,
  onCitationClick,
  onObjectClick,
  onTagClick,
  onRendered,
}: MarkdownViewProps) {
  const displayContent = useMemo(() => normalizeDisplayMarkdown(content), [content]);
  const needsMath = useMemo(() => hasMathSyntax(displayContent), [displayContent]);

  useLayoutEffect(() => {
    if (!needsMath) {
      onRendered?.({ phase: "plain" });
    }
  }, [needsMath, displayContent, onRendered]);

  const handleMathRendered = useCallback(() => {
    onRendered?.({ phase: "math" });
  }, [onRendered]);

  const renderChildren = useMemo(() => {
    const needsInlineDecoration =
      Boolean(citations && citations.length > 0) ||
      displayContent.includes("[[") ||
      displayContent.includes("#");
    if (!needsInlineDecoration) {
      return (children: ReactNode) => children;
    }
    return (children: ReactNode) =>
      decorateChildren(children, citations, onCitationClick, onObjectClick, onTagClick);
  }, [citations, displayContent, onCitationClick, onObjectClick, onTagClick]);

  const components = useMemo<Components>(
    () => ({
      a: MarkdownLink,
      img: (imgProps) => (
        <MarkdownImage
          {...imgProps}
          sourceUrl={sourceUrl}
          imageSourceContext={imageSourceContext}
          onPinImageToBoard={onPinImageToBoard}
        />
      ),
      pre: CodeBlockFrame,
      p: ({ children, ...props }) => <p {...props}>{renderChildren(children)}</p>,
      li: ({ children, ...props }) => <li {...props}>{renderChildren(children)}</li>,
      blockquote: ({ children, ...props }) => {
        const { calloutKey, cleaned } = stripCalloutMarker(children);
        if (calloutKey && CALLOUT_META[calloutKey]) {
          const meta = CALLOUT_META[calloutKey];
          const Icon = meta.icon;
          return (
            <div className="v2-callout" data-callout={meta.kind}>
              <div className="v2-callout-title" data-v2-widget="callout-title">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{meta.label}</span>
              </div>
              <div className="v2-callout-body">{renderChildren(cleaned)}</div>
            </div>
          );
        }
        return <blockquote {...props}>{renderChildren(children)}</blockquote>;
      },
      td: ({ children, ...props }) => <td {...props}>{renderChildren(children)}</td>,
      th: ({ children, ...props }) => <th {...props}>{renderChildren(children)}</th>,
      h1: ({ children, ...props }) => {
        const cleaned = stripHeadingAnchorLinks(children);
        return (
          <h1 data-heading-label={cleanHeadingText(extractText(cleaned))} {...props}>
            {renderChildren(cleaned)}
          </h1>
        );
      },
      h2: ({ children, ...props }) => {
        const cleaned = stripHeadingAnchorLinks(children);
        return (
          <h2 data-heading-label={cleanHeadingText(extractText(cleaned))} {...props}>
            {renderChildren(cleaned)}
          </h2>
        );
      },
      h3: ({ children, ...props }) => {
        const cleaned = stripHeadingAnchorLinks(children);
        return (
          <h3 data-heading-label={cleanHeadingText(extractText(cleaned))} {...props}>
            {renderChildren(cleaned)}
          </h3>
        );
      },
      h4: ({ children, ...props }) => {
        const cleaned = stripHeadingAnchorLinks(children);
        return (
          <h4 data-heading-label={cleanHeadingText(extractText(cleaned))} {...props}>
            {renderChildren(cleaned)}
          </h4>
        );
      },
      h5: ({ children, ...props }) => {
        const cleaned = stripHeadingAnchorLinks(children);
        return (
          <h5 data-heading-label={cleanHeadingText(extractText(cleaned))} {...props}>
            {renderChildren(cleaned)}
          </h5>
        );
      },
      h6: ({ children, ...props }) => {
        const cleaned = stripHeadingAnchorLinks(children);
        return (
          <h6 data-heading-label={cleanHeadingText(extractText(cleaned))} {...props}>
            {renderChildren(cleaned)}
          </h6>
        );
      },
      table: ({ children, ...props }) => (
        <div className="my-3 overflow-x-auto rounded-xl border border-[var(--border-default)]">
          <table className="!my-0" {...props}>
            {children}
          </table>
        </div>
      ),
    }),
    [renderChildren, sourceUrl, imageSourceContext, onPinImageToBoard],
  );

  const headingClass =
    headingStyle === "editorial"
      ? "heading-style-editorial"
      : headingStyle === "minimal"
        ? "heading-style-minimal"
        : "";

  const plainMarkdown = (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {displayContent}
    </ReactMarkdown>
  );

  return (
    <div className={cn("prose-doc", headingClass, className)}>
      {needsMath ? (
        <Suspense fallback={plainMarkdown}>
          <LazyMathMarkdown
            content={displayContent}
            components={components}
            onRendered={handleMathRendered}
          />
        </Suspense>
      ) : (
        plainMarkdown
      )}
    </div>
  );
});
