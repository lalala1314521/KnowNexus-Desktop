import type { GraphNode } from "../../types";

// A literal mention is a navigation aid only. Never persist, export as a
// semantic relation, or offer a review action on these canvas-only edges.
export function boardMentions(
  nodes: GraphNode[],
  existing: ReadonlyArray<{ from: string; to: string }>,
) {
  const key = (a: string, b: string) => a < b ? a + "\0" + b : b + "\0" + a;
  const seen = new Set(existing.map((e) => key(e.from, e.to)));
  const unique = new Map<string, string | null>();
  for (const node of nodes) {
    const label = node.label.trim();
    // Before short concept titles, a card could start with a Markdown definition.
    const term = label.match(/^(?:[-*+]\s+)?\*\*([^*]+)\*\*\s*[:：]/u)?.[1] ?? label;
    if (term.length < 2 || term.length > 32 || !node.evidence?.includes(term)) continue;
    unique.set(term, unique.has(term) ? null : node.id);
  }
  const terms = new Map<string, string[]>();
  for (const [term, id] of unique) {
    if (!id) continue;
    const prefix = term.slice(0, 2);
    const bucket = terms.get(prefix) ?? [];
    bucket.push(term);
    terms.set(prefix, bucket);
  }
  const result: Array<{ id: string; from: string; to: string; quote: string }> = [];
  if (!terms.size) return result;
  const word = (ch: string) => /[a-zA-Z0-9_]/.test(ch);
  for (const { id: from, evidence: quote } of nodes) {
    if (!quote) continue;
    let added = 0;
    for (let i = 0; i < quote.length - 1 && added < 2; i++) {
      const bucket = terms.get(quote.slice(i, i + 2));
      if (!bucket) continue;
      for (const term of bucket) {
        const to = unique.get(term);
        if (!to || to === from || seen.has(key(from, to)) || !quote.startsWith(term, i)) continue;
        if (word(term[0]) && word(quote[i - 1] ?? "")) continue;
        if (word(term[term.length - 1]) && word(quote[i + term.length] ?? "")) continue;
        seen.add(key(from, to));
        result.push({ id: "mention:" + JSON.stringify([from, to]), from, to, quote });
        added++;
        break;
      }
    }
  }
  return result;
}
