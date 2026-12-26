import { useMemo, useState } from "react";
import { Columns2 } from "lucide-react";
import { CompactSelect, type SelectOption } from "../../components/ui/Select";
import { cleanDisplayTitle, cleanPlainSummary } from "../../lib/format";

export type CitationCompareItem = {
  index: number;
  sourceId: string;
  title: string;
  versionNumber?: number;
  snippet: string;
};

export type CitationComparePickerProps = {
  items: readonly CitationCompareItem[];
  onCompare: (leftIndex: number, rightIndex: number) => void;
};

const COMPARE_BTN_CLASS =
  "v2-pressable inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:pointer-events-none disabled:opacity-45";

function formatCitationLabel(item: CitationCompareItem): string {
  const raw = cleanDisplayTitle(item.title, "未命名资料");
  const title = raw.length > 20 ? `${raw.slice(0, 19).trimEnd()}…` : raw;
  const ver = item.versionNumber && Number.isFinite(item.versionNumber) && item.versionNumber > 0 ? ` v${item.versionNumber}` : "";
  const snippet = cleanPlainSummary(item.snippet, 22);
  return `[${item.index + 1}] ${title}${ver}${snippet ? ` · ${snippet}` : ""}`;
}

export function CitationComparePicker({ items, onCompare }: CitationComparePickerProps) {
  const [leftIndex, setLeftIndex] = useState<number | null>(null);
  const [rightIndex, setRightIndex] = useState<number | null>(null);

  const defaultLeft = items[0];
  const defaultRight = defaultLeft ? items.find((i) => i.sourceId !== defaultLeft.sourceId) : undefined;
  const leftItem = (leftIndex !== null ? items.find((i) => i.index === leftIndex) : undefined) ?? defaultLeft;
  const pickedRight = rightIndex !== null ? items.find((i) => i.index === rightIndex) : undefined;
  const rightItem =
    leftItem && defaultRight
      ? (pickedRight && pickedRight.sourceId !== leftItem.sourceId ? pickedRight : undefined) ??
        (defaultRight.sourceId !== leftItem.sourceId ? defaultRight : items.find((i) => i.sourceId !== leftItem.sourceId))
      : undefined;

  const labeled = useMemo(
    () => items.map((item) => ({ value: String(item.index), label: formatCitationLabel(item), sourceId: item.sourceId })),
    [items],
  );
  const { leftOptions, rightOptions } = useMemo(() => {
    const build = (blocked?: string): readonly SelectOption[] =>
      labeled.map(({ value, label, sourceId }) => ({ value, label, disabled: sourceId === blocked }));
    return { leftOptions: build(rightItem?.sourceId), rightOptions: build(leftItem?.sourceId) };
  }, [labeled, leftItem?.sourceId, rightItem?.sourceId]);

  if (!defaultLeft || !defaultRight || !leftItem || !rightItem) return null;

  if (items.length === 2) {
    return (
      <button
        type="button"
        title={`对照 ${labeled[0]?.label ?? ""} 与 ${labeled[1]?.label ?? ""}`}
        onClick={() => onCompare(defaultLeft.index, defaultRight.index)}
        className={COMPARE_BTN_CLASS}
      >
        <Columns2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>对照原文</span>
      </button>
    );
  }

  const pick = (side: "left" | "right", val: string) => {
    const next = items.find((i) => String(i.index) === val);
    if (side === "left" && next && next.sourceId !== rightItem.sourceId) setLeftIndex(next.index);
    if (side === "right" && next && next.sourceId !== leftItem.sourceId) setRightIndex(next.index);
  };
  const labelOf = (idx: number) => labeled.find((opt) => opt.value === String(idx))?.label;

  return (
    <div
      role="group"
      aria-label="选择两条引用对照原文"
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/75 p-2"
    >
      {([
        ["left", "左", "左侧对照引用", leftItem.index, leftOptions],
        ["right", "右", "右侧对照引用", rightItem.index, rightOptions],
      ] as const).map(([side, tag, ariaLabel, value, options]) => (
        <div key={side} className="flex min-w-0 flex-1 basis-40 items-center gap-1.5" title={labelOf(value)}>
          <span className="shrink-0 select-none text-[11px] font-medium text-[var(--ink-muted)]" aria-hidden="true">{tag}</span>
          <CompactSelect
            value={String(value)}
            onValueChange={(val) => pick(side, val)}
            options={options}
            ariaLabel={ariaLabel}
            className="h-8 min-w-0 flex-1 rounded-lg px-2.5 text-xs"
          />
        </div>
      ))}
      <button
        type="button"
        disabled={leftItem.sourceId === rightItem.sourceId}
        onClick={() => { if (leftItem.sourceId !== rightItem.sourceId) onCompare(leftItem.index, rightItem.index); }}
        className={`${COMPARE_BTN_CLASS} ml-auto`}
      >
        <Columns2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>对照原文</span>
      </button>
    </div>
  );
}
