import type { TrashItem, TrashItemType } from "../../types";

export const ALLOWED_RETENTION_DAYS = [7, 30, 90, 0] as const;

export function normalizeRetentionDays(raw: unknown, fallback = 30): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (Number.isInteger(num) && (ALLOWED_RETENTION_DAYS as readonly number[]).includes(num)) {
    return num;
  }
  return fallback;
}

export function formatRetentionLabel(days: number): string {
  if (days === 0) return "永不自动清理";
  return `${days} 天`;
}

export function sortTrashItems<T extends Pick<TrashItem, "id" | "deleted_at">>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = (a.deleted_at ?? "").replace("T", " ");
    const tb = (b.deleted_at ?? "").replace("T", " ");
    if (ta !== tb) return tb.localeCompare(ta);
    return b.id.localeCompare(a.id);
  });
}

export function filterTrashByType<T extends Pick<TrashItem, "type">>(
  items: readonly T[],
  filter: TrashItemType | "all",
): T[] {
  if (filter === "all") return [...items];
  return items.filter((item) => item.type === filter);
}

export function countTrashByType<T extends Pick<TrashItem, "type">>(
  items: readonly T[],
): Record<TrashItemType, number> {
  const counts: Record<TrashItemType, number> = {
    note: 0,
    annotation: 0,
    space: 0,
    source: 0,
    graph: 0,
  };
  for (const item of items) {
    if (item.type in counts) {
      counts[item.type] += 1;
    }
  }
  return counts;
}
