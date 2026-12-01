import { useEffect, useState } from "react";
import { AlertCircle, Download, FileText, Loader2 } from "lucide-react";
import { api } from "../../../api";
import { Button } from "../../components/ui/Button";
import { errorMessage } from "../../lib/format";

/**
 * Zero-dependency native PDF original preview powered by existing `api.downloadSource()`
 * converted to an ephemeral `application/pdf` Blob URL (revoked cleanly on unmount).
 */
export function PdfOriginalViewer({
  sourceId,
  versionId,
  filename,
  onSwitchToMarkdown,
}: {
  sourceId: string;
  versionId: string;
  filename?: string;
  onSwitchToMarkdown: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    setLoading(true);
    setError("");
    setBlobUrl(null);

    void api
      .downloadSource(sourceId, versionId)
      .then((raw) => {
        if (!alive) return;
        const pdfBlob =
          raw.type === "application/pdf"
            ? raw
            : new Blob([raw], { type: "application/pdf" });
        objectUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!alive) return;
        setError(errorMessage(err, "无法加载 PDF 原始文件，可能未保留原件。"));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sourceId, versionId]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2.5 text-sm text-[var(--ink-muted)] p-8">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
        <span>正在载入原件 PDF…</span>
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8 max-w-md mx-auto">
        <AlertCircle className="h-6 w-6 text-[var(--warn)]" />
        <p className="text-sm font-medium text-[var(--ink-primary)]">无法预览原件 PDF</p>
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          {error || "当前版本暂无原始 PDF 文件。"}
        </p>
        <Button size="sm" variant="primary" onClick={onSwitchToMarkdown}>
          <FileText className="h-3.5 w-3.5" />
          切回智能排版视图
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="px-4 py-1.5 flex items-center justify-between gap-2 bg-[var(--bg-app)] text-xs text-[var(--ink-muted)] shrink-0">
        <span>原件 PDF 保真视图（需要划词标注或拖入随记连线时，可切回「智能排版」）</span>
        <a
          href={blobUrl}
          download={filename || `${sourceId}.pdf`}
          className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline shrink-0"
        >
          <Download className="h-3 w-3" />
          保存原件
        </a>
      </div>
      <iframe
        src={`${blobUrl}#view=FitH`}
        title={filename || "PDF 原件预览"}
        className="v2-pdf-frame flex-1"
      />
    </div>
  );
}
