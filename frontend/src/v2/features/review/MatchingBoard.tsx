import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Link2, RotateCcw, Unlink, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { cn } from "../../lib/cn";

export type MatchingPairItem = {
  concept_id: string;
  left: string;
  right: string;
};

type CableGeometry = {
  cid: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  status: "active" | "correct" | "wrong";
};

const CABLE_COLORS = [
  "#225952",
  "#b96028",
  "#3a5ba0",
  "#6b4c9a",
  "#8e4351",
  "#2d6a4f",
] as const;

const CABLE_TINTS = [
  "rgba(34, 89, 82, 0.14)",
  "rgba(185, 96, 40, 0.14)",
  "rgba(58, 91, 160, 0.14)",
  "rgba(107, 76, 154, 0.14)",
  "rgba(142, 67, 81, 0.14)",
  "rgba(45, 106, 79, 0.14)",
] as const;

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle(items: string[], seedStr: string): string[] {
  const list = [...items];
  if (list.length <= 1) return list;
  let state = hashString(seedStr) || 1337;
  for (let i = list.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  const unchanged = list.every((val, idx) => val === items[idx]);
  if (unchanged) {
    return [...list.slice(1), list[0]];
  }
  return list;
}

export function MatchingBoard({
  itemKey,
  pairs,
  value,
  onChange,
  disabled = false,
  checkedAnswers = null,
}: {
  itemKey: string;
  pairs: MatchingPairItem[];
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  disabled?: boolean;
  checkedAnswers?: Record<string, string> | null;
}) {
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [selectedRightText, setSelectedRightText] = useState<string | null>(null);
  const [cables, setCables] = useState<CableGeometry[]>([]);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftAnchorRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const rightAnchorRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  useEffect(() => {
    setSelectedLeftId(null);
    setSelectedRightText(null);
  }, [itemKey, disabled]);

  const rightOptions = useMemo(() => {
    const unique = Array.from(new Set(pairs.map((p) => p.right)));
    return deterministicShuffle(unique, `${itemKey}::${unique.join("|")}`);
  }, [itemKey, pairs]);

  const pairIndexByCid = useMemo(
    () => new Map(pairs.map((p, idx) => [p.concept_id, idx])),
    [pairs],
  );

  // Reverse lookup: right definition text -> paired left concept_id
  const leftIdByRight = useMemo(() => {
    const map = new Map<string, string>();
    for (const pair of pairs) {
      const assigned = value[pair.concept_id];
      if (assigned) map.set(assigned, pair.concept_id);
    }
    return map;
  }, [pairs, value]);

  const pairedCount = useMemo(
    () => pairs.filter((p) => Boolean(value[p.concept_id])).length,
    [pairs, value],
  );

  const bindPair = useCallback(
    (cid: string, rightText: string) => {
      const next: Record<string, string> = { ...value };
      // Ensure 1-to-1 binding: release any previous concept linked to this definition
      for (const [existingCid, existingRight] of Object.entries(next)) {
        if (existingRight === rightText && existingCid !== cid) {
          delete next[existingCid];
        }
      }
      next[cid] = rightText;
      onChange(next);
      setSelectedLeftId(null);
      setSelectedRightText(null);
    },
    [onChange, value],
  );

  const unbindPair = useCallback(
    (cid: string) => {
      if (disabled) return;
      const next: Record<string, string> = { ...value };
      delete next[cid];
      onChange(next);
      if (selectedLeftId === cid) setSelectedLeftId(null);
    },
    [disabled, onChange, selectedLeftId, value],
  );

  const handleLeftClick = (cid: string) => {
    if (disabled) return;
    if (selectedRightText) {
      bindPair(cid, selectedRightText);
      return;
    }
    setSelectedLeftId((prev) => (prev === cid ? null : cid));
  };

  const handleRightClick = (rightText: string) => {
    if (disabled) return;
    if (selectedLeftId) {
      bindPair(selectedLeftId, rightText);
      return;
    }
    const existingLeft = leftIdByRight.get(rightText);
    if (existingLeft) {
      unbindPair(existingLeft);
      return;
    }
    setSelectedRightText((prev) => (prev === rightText ? null : rightText));
  };

  const measureCables = useCallback(() => {
    const board = boardRef.current;
    if (!board) {
      setCables([]);
      return;
    }
    const boardRect = board.getBoundingClientRect();
    if (boardRect.width <= 0 || boardRect.height <= 0) {
      setCables([]);
      return;
    }

    const nextCables: CableGeometry[] = [];
    for (let idx = 0; idx < pairs.length; idx += 1) {
      const pair = pairs[idx];
      const assignedRight = value[pair.concept_id];
      if (!assignedRight) continue;
      const leftDot = leftAnchorRefs.current.get(pair.concept_id);
      const rightDot = rightAnchorRefs.current.get(assignedRight);
      if (!leftDot || !rightDot) continue;

      const lRect = leftDot.getBoundingClientRect();
      const rRect = rightDot.getBoundingClientRect();
      const x1 = lRect.left + lRect.width / 2 - boardRect.left;
      const y1 = lRect.top + lRect.height / 2 - boardRect.top;
      const x2 = rRect.left + rRect.width / 2 - boardRect.left;
      const y2 = rRect.top + rRect.height / 2 - boardRect.top;

      if (x2 <= x1 + 8) continue;

      let status: "active" | "correct" | "wrong" = "active";
      let color: string = CABLE_COLORS[idx % CABLE_COLORS.length];
      if (checkedAnswers) {
        const expected = checkedAnswers[pair.concept_id] ?? pair.right;
        if (assignedRight.trim() === expected.trim()) {
          status = "correct";
          color = "var(--ok)";
        } else {
          status = "wrong";
          color = "var(--danger)";
        }
      }

      nextCables.push({
        cid: pair.concept_id,
        x1,
        y1,
        x2,
        y2,
        color,
        status,
      });
    }
    setCables(nextCables);
  }, [checkedAnswers, pairs, value]);

  useLayoutEffect(() => {
    measureCables();
    const raf = window.requestAnimationFrame(measureCables);
    const board = boardRef.current;
    let observer: ResizeObserver | null = null;
    if (board && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => measureCables());
      observer.observe(board);
    }
    const onResize = () => measureCables();
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [measureCables]);

  const selectedLeftLabel = selectedLeftId
    ? pairs.find((p) => p.concept_id === selectedLeftId)?.left ?? ""
    : "";

  return (
    <div className="space-y-4">
      {/* Interactive Status & Instruction Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--bg-app)] border border-[var(--border-default)] text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Link2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span className="text-[var(--ink-secondary)]">
            {disabled ? (
              "已完成本组连线核对"
            ) : selectedLeftLabel ? (
              <>
                已选中左侧概念 <strong className="text-[var(--accent)]">「{selectedLeftLabel}」</strong>，请点击右侧对应定义完成连线
              </>
            ) : selectedRightText ? (
              "已选中右侧定义，请点击左侧对应概念完成连线"
            ) : (
              "先点选左侧概念卡，再点右侧核心定义卡拉出连线（支持 Tab + Enter 键盘操作）"
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-medium text-[var(--ink-primary)] tabular-nums">
            已连线 {pairedCount} / {pairs.length}
          </span>
          {!disabled && pairedCount > 0 ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange({});
                setSelectedLeftId(null);
                setSelectedRightText(null);
              }}
              className="h-7 px-2.5 text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              重连
            </Button>
          ) : null}
        </div>
      </div>

      {/* Interactive Two-Column Tabletop with SVG Bezier Connection Overlay */}
      <div ref={boardRef} className="relative grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-16 lg:gap-24 items-start">
        {/* Desktop SVG Smooth Bezier Cables Layer */}
        <svg
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute inset-0 w-full h-full overflow-visible"
        >
          {cables.map((cable) => {
            const dx = Math.max(36, (cable.x2 - cable.x1) * 0.45);
            const pathD = `M ${cable.x1} ${cable.y1} C ${cable.x1 + dx} ${cable.y1}, ${cable.x2 - dx} ${cable.y2}, ${cable.x2} ${cable.y2}`;
            return (
              <g key={cable.cid}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={cable.color}
                  strokeWidth={7}
                  strokeLinecap="round"
                  opacity={0.14}
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={cable.color}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeDasharray={cable.status === "wrong" ? "6 5" : undefined}
                />
                <circle cx={cable.x1} cy={cable.y1} r={4} fill={cable.color} />
                <circle cx={cable.x2} cy={cable.y2} r={4} fill={cable.color} />
              </g>
            );
          })}
        </svg>

        {/* Left Column: Concepts */}
        <div className="space-y-3 relative z-10">
          <p className="text-xs font-semibold text-[var(--ink-muted)] px-1">
            概念卡片（点击选中）
          </p>
          {pairs.map((pair, idx) => {
            const cid = pair.concept_id;
            const pairedRight = value[cid] ?? "";
            const isPaired = Boolean(pairedRight);
            const isSelected = selectedLeftId === cid;
            const cableColor = CABLE_COLORS[idx % CABLE_COLORS.length];
            const cableTint = CABLE_TINTS[idx % CABLE_TINTS.length];

            const expectedRight = checkedAnswers ? (checkedAnswers[cid] ?? pair.right) : null;
            const isCorrect = expectedRight !== null && pairedRight.trim() === expectedRight.trim();
            const isWrong = expectedRight !== null && !isCorrect;

            return (
              <div key={cid} className="space-y-1.5">
                <div
                  className={cn(
                    "relative rounded-xl border bg-[var(--bg-surface)] transition-all flex items-stretch",
                    isSelected && "ring-2 ring-[var(--accent)] border-[var(--accent)]",
                    !isSelected && !isPaired && !checkedAnswers && "border-[var(--border-default)] hover:border-[var(--border-strong)]",
                    isCorrect && "border-[var(--ok)] bg-[var(--ok-soft)]",
                    isWrong && "border-[var(--danger)] bg-[var(--danger-soft)]",
                  )}
                  style={
                    isPaired && !checkedAnswers && !isSelected
                      ? { borderColor: cableColor }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={isSelected}
                    aria-label={`${pair.left}${isPaired ? "，已配对" : "，未配对"}`}
                    onClick={() => handleLeftClick(cid)}
                    className="flex-1 min-w-0 px-4 py-3.5 text-left flex items-center gap-3 rounded-xl disabled:cursor-default"
                  >
                    <span
                      className="h-6 w-6 rounded-full text-xs font-semibold inline-flex items-center justify-center shrink-0 tabular-nums"
                      style={
                        isCorrect
                          ? { backgroundColor: "var(--ok)", color: "#fff" }
                          : isWrong
                            ? { backgroundColor: "var(--danger)", color: "#fff" }
                            : isPaired || isSelected
                              ? { backgroundColor: cableColor, color: "#fff" }
                              : { backgroundColor: cableTint, color: cableColor }
                      }
                    >
                      {isCorrect ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : isWrong ? (
                        <X className="h-3.5 w-3.5" />
                      ) : (
                        idx + 1
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
                        {pair.left}
                      </p>
                      {isPaired ? (
                        <p className="md:hidden mt-1 text-xs text-[var(--ink-secondary)] line-clamp-1">
                          已连：{pairedRight}
                        </p>
                      ) : isSelected ? (
                        <p className="mt-0.5 text-xs text-[var(--accent)] font-medium">
                          请点选右侧定义卡…
                        </p>
                      ) : null}
                    </div>
                  </button>

                  {isPaired && !disabled ? (
                    <button
                      type="button"
                      onClick={() => unbindPair(cid)}
                      title="取消该配对"
                      aria-label={`取消 ${pair.left} 的配对`}
                      className="px-2.5 inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--danger)] transition-colors shrink-0"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                    </button>
                  ) : null}

                  {/* Desktop Right-Edge Connector Anchor */}
                  <span
                    ref={(el) => {
                      if (el) leftAnchorRefs.current.set(cid, el);
                      else leftAnchorRefs.current.delete(cid);
                    }}
                    aria-hidden="true"
                    className="hidden md:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-[var(--bg-surface)]"
                    style={{
                      backgroundColor: isCorrect
                        ? "var(--ok)"
                        : isWrong
                          ? "var(--danger)"
                          : isPaired || isSelected
                            ? cableColor
                            : "var(--border-strong)",
                    }}
                  />
                </div>

                {isWrong && expectedRight ? (
                  <p className="px-3 py-1.5 rounded-lg bg-[var(--bg-app)] text-xs text-[var(--ink-secondary)] leading-relaxed">
                    <span className="font-medium text-[var(--ok)]">参考定义：</span>
                    {expectedRight}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Right Column: Shuffled Definitions */}
        <div className="space-y-3 relative z-10">
          <p className="text-xs font-semibold text-[var(--ink-muted)] px-1">
            核心定义卡片（点击连线）
          </p>
          {rightOptions.map((rightText, optIdx) => {
            const pairedCid = leftIdByRight.get(rightText) ?? null;
            const pairedLeftIdx = pairedCid !== null ? (pairIndexByCid.get(pairedCid) ?? 0) : -1;
            const pairedLeftPair = pairedLeftIdx >= 0 ? pairs[pairedLeftIdx] : null;
            const isSelected = selectedRightText === rightText;
            const cableColor =
              pairedLeftIdx >= 0 ? CABLE_COLORS[pairedLeftIdx % CABLE_COLORS.length] : "var(--accent)";

            const expectedForPaired =
              checkedAnswers && pairedCid
                ? (checkedAnswers[pairedCid] ?? pairedLeftPair?.right ?? null)
                : null;
            const isCorrect =
              expectedForPaired !== null && rightText.trim() === expectedForPaired.trim();
            const isWrong = expectedForPaired !== null && !isCorrect;

            return (
              <div
                key={`${optIdx}-${rightText.slice(0, 24)}`}
                className={cn(
                  "relative rounded-xl border bg-[var(--bg-surface)] transition-all flex items-stretch",
                  isSelected && "ring-2 ring-[var(--accent)] border-[var(--accent)]",
                  !isSelected && !pairedCid && !checkedAnswers && "border-[var(--border-default)] hover:border-[var(--border-strong)]",
                  selectedLeftId && !disabled && !pairedCid && "hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]",
                  isCorrect && "border-[var(--ok)] bg-[var(--ok-soft)]",
                  isWrong && "border-[var(--danger)] bg-[var(--danger-soft)]",
                )}
                style={
                  pairedCid && !checkedAnswers && !isSelected
                    ? { borderColor: cableColor }
                    : undefined
                }
              >
                {/* Desktop Left-Edge Connector Anchor */}
                <span
                  ref={(el) => {
                    if (el) rightAnchorRefs.current.set(rightText, el);
                    else rightAnchorRefs.current.delete(rightText);
                  }}
                  aria-hidden="true"
                  className="hidden md:block absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-[var(--bg-surface)]"
                  style={{
                    backgroundColor: isCorrect
                      ? "var(--ok)"
                      : isWrong
                        ? "var(--danger)"
                        : pairedCid || isSelected
                          ? cableColor
                          : "var(--border-strong)",
                  }}
                />

                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isSelected || Boolean(pairedCid)}
                  aria-label={`定义：${rightText}${pairedLeftPair ? `，已配对给 ${pairedLeftPair.left}` : "，未配对"}`}
                  onClick={() => handleRightClick(rightText)}
                  className="flex-1 min-w-0 px-4 py-3.5 text-left flex items-start gap-3 rounded-xl disabled:cursor-default"
                >
                  {pairedLeftIdx >= 0 ? (
                    <span
                      className="mt-0.5 h-6 w-6 rounded-full text-xs font-semibold inline-flex items-center justify-center shrink-0 tabular-nums"
                      style={{
                        backgroundColor: isCorrect
                          ? "var(--ok)"
                          : isWrong
                            ? "var(--danger)"
                            : cableColor,
                        color: "#fff",
                      }}
                    >
                      {pairedLeftIdx + 1}
                    </span>
                  ) : (
                    <span className="mt-0.5 h-6 w-6 rounded-full border border-dashed border-[var(--border-strong)] text-xs text-[var(--ink-muted)] inline-flex items-center justify-center shrink-0">
                      {String.fromCharCode(65 + (optIdx % 26))}
                    </span>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
                      {rightText}
                    </p>
                    {pairedLeftPair ? (
                      <p
                        className="text-xs font-medium"
                        style={{
                          color: isCorrect
                            ? "var(--ok)"
                            : isWrong
                              ? "var(--danger)"
                              : cableColor,
                        }}
                      >
                        已配对：{pairedLeftPair.left}
                        {!disabled ? "（再点可取消）" : ""}
                      </p>
                    ) : null}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
