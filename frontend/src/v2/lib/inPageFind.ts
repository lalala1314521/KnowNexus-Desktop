export type FindMatchRange = { start: number; end: number };

function prefersReducedScroll(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.getAttribute("data-reduced-motion") === "true") return true;
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

const MAX_FIND_MATCHES = 500;

/** Case-insensitive plain-text match finder (safe against regex special characters). */
export function findTextRanges(text: string, query: string): FindMatchRange[] {
  const needle = query.trim().toLowerCase();
  if (!needle || !text) return [];
  const haystack = text.toLowerCase();
  const out: FindMatchRange[] = [];
  let cursor = 0;
  while (cursor <= haystack.length - needle.length && out.length < MAX_FIND_MATCHES) {
    const hit = haystack.indexOf(needle, cursor);
    if (hit < 0) break;
    out.push({ start: hit, end: hit + needle.length });
    cursor = hit + needle.length;
  }
  return out;
}

/** Remove all temporary in-page find highlight marks inside `root`. */
export function clearDomFindMarks(root: HTMLElement | null): void {
  if (!root) return;
  const marks = root.querySelectorAll<HTMLElement>('mark[data-v2-find="true"]');
  for (const mark of marks) {
    const parent = mark.parentNode;
    if (!parent) continue;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parent.normalize();
  }
}

/**
 * Highlight all plain-text matches of `query` inside `root` without clobbering existing
 * annotation marks, returning the total match count and scrolling `activeIndex` into view.
 */
export function applyDomFindMarks(
  root: HTMLElement | null,
  query: string,
  activeIndex: number,
): number {
  if (!root) return 0;
  clearDomFindMarks(root);
  const needle = query.trim().toLowerCase();
  if (!needle) return 0;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest("script, style, .katex-mathml, [data-v2-widget]")) {
        return NodeFilter.FILTER_REJECT;
      }
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });

  const textNodes: Text[] = [];
  let cur: Node | null = walker.nextNode();
  while (cur) {
    textNodes.push(cur as Text);
    cur = walker.nextNode();
  }

  const createdMarks: HTMLElement[] = [];
  for (const textNode of textNodes) {
    if (createdMarks.length >= MAX_FIND_MATCHES) break;
    const raw = textNode.nodeValue ?? "";
    const lower = raw.toLowerCase();
    if (!lower.includes(needle)) continue;

    const frag = document.createDocumentFragment();
    let offset = 0;
    while (offset <= lower.length - needle.length && createdMarks.length < MAX_FIND_MATCHES) {
      const hit = lower.indexOf(needle, offset);
      if (hit < 0) break;
      if (hit > offset) {
        frag.appendChild(document.createTextNode(raw.slice(offset, hit)));
      }
      const mark = document.createElement("mark");
      mark.setAttribute("data-v2-find", "true");
      mark.style.borderRadius = "3px";
      mark.style.padding = "0 1px";
      mark.style.backgroundColor = "rgba(250, 204, 21, 0.38)";
      mark.style.color = "inherit";
      mark.textContent = raw.slice(hit, hit + needle.length);
      frag.appendChild(mark);
      createdMarks.push(mark);
      offset = hit + needle.length;
    }
    if (offset < raw.length) {
      frag.appendChild(document.createTextNode(raw.slice(offset)));
    }
    textNode.parentNode?.replaceChild(frag, textNode);
  }

  if (createdMarks.length > 0) {
    const safeIdx = ((activeIndex % createdMarks.length) + createdMarks.length) % createdMarks.length;
    const activeMark = createdMarks[safeIdx];
    activeMark.setAttribute("data-active", "true");
    activeMark.style.backgroundColor = "var(--accent)";
    activeMark.style.color = "var(--accent-ink)";
    activeMark.scrollIntoView({
      block: "center",
      behavior: prefersReducedScroll() ? "auto" : "smooth",
    });
  }

  return createdMarks.length;
}
