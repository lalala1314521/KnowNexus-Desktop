import type { AgentTarget } from "../../types";

export type AssistantEntry = {
  label: string;
  target?: AgentTarget;
  selection?: { sourceIds: string[]; sourceVersionIds: string[] };
  draft?: string;
};

// Keep object text and user instructions out of URLs. Navigation only prepares a draft.
export function assistantEntry(entry: AssistantEntry) {
  return { assistantEntry: entry };
}

// A folder preview only contains the loaded library pages. Resolve missing
// members by space, never by an unfiltered list or a "whole library" fallback.
export async function spaceSelection<T extends { id: string }>(
  expected: readonly string[], visible: T[], load: () => Promise<T[]>,
): Promise<T[] | null> {
  const ids = new Set(expected);
  const matches = (items: T[]) =>
    items.length === ids.size && new Set(items.map((s) => s.id)).size === ids.size &&
    items.every((s) => ids.has(s.id));
  if (matches(visible)) return visible;
  const complete = await load();
  return matches(complete) ? complete : null;
}

type NoteTarget =
  | { kind: "standalone"; id: string; raw: { title: string } }
  | { kind: "annotation"; id: string; raw: { sourceId: string; versionId: string } };

export function noteEntry(
  item: NoteTarget,
  byDoc: Record<string, { id: string; clientKey?: string; synced?: boolean }[]>,
  notes: { id: string; title: string }[],
) {
  if (item.kind === "standalone") {
    const saved = notes.find(note => note.id === item.id);
    if (!saved) return null;
    return assistantEntry({ target: { kind: "note", id: saved.id }, label: "笔记 · " + (saved.title.trim() || "无标题") });
  }
  // Saving an optimistic annotation can promote its ID while the click handler awaits the flush.
  const { sourceId, versionId } = item.raw;
  const saved = byDoc[sourceId + ":" + versionId]?.find(a => a.id === item.id || a.clientKey === item.id);
  if (!versionId || !saved || saved.synced === false || saved.id.startsWith("hl-")) return null;
  return assistantEntry({
    target: { kind: "annotation", id: saved.id }, label: "当前批注与所属版本",
    selection: { sourceIds: [sourceId], sourceVersionIds: [versionId] },
  });
}
