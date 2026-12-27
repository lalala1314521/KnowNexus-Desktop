import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { GitMerge, History, ListChecks } from "lucide-react";
import { api, ApiHttpError } from "../../../api";
import type {
  Concept, GalaxyMergeRecord, GalaxyReviewLink, GalaxyReviewStatus, GalaxySnapshotConcept,
} from "../../../types";
import { relationTypeLabel } from "../../lib/format";
import { desktopBridge } from "../../lib/desktopBridge";
import { refreshGalaxyViews } from "../../lib/galaxySync";
import { CompactSelect } from "../../components/ui/Select";
import { sourceLocatorHref } from "../search/searchUtils";
import { useDebouncedValue } from "../search/useSearchQuery";
import { GalaxyEvidenceList } from "./GalaxyEvidenceList";
import { actionLabels, canApplyMerge, evidenceLocator, reviewActions, reviewLabels, reviewStatus } from "./curationRules";
import { sharedGalaxySearchClient } from "./galaxySearchApi";
import { isSnapshotConflictError } from "./galaxySearchController";

const button = "inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-50 disabled:cursor-not-allowed";
const primary = "rounded-lg px-3 py-2 bg-[var(--accent)] text-[var(--accent-ink)] font-semibold disabled:opacity-50";
const card = "min-w-0 space-y-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5";
const muted = "text-[var(--ink-muted)] leading-relaxed";
const tools = [
  { id: "reviews", label: "关系审核", icon: ListChecks },
  { id: "merge", label: "合并概念", icon: GitMerge },
  { id: "history", label: "合并记录", icon: History },
] as const;
type Tool = typeof tools[number]["id"];
type Filter = GalaxyReviewStatus | "all";
type Scope = { concept: Concept; snapshot: string };
type Actions = {
  submit: (write: () => Promise<void>, notice: string, showHistory?: boolean) => void;
  reload: () => void;
};
const readOptions = { retry: false, staleTime: Infinity, gcTime: 0 } as const;

function message(error: unknown): string {
  if (isSnapshotConflictError(error)) {
    return "所选概念或星图已变化，请刷新后重新预览。";
  }
  if (!(error instanceof ApiHttpError)) return "无法读取星图，请刷新后重试。";
  switch (error.code) {
    case "merge_after_state_changed":
    case "merge_state_invalid": return "合并后相关内容已变化，已阻止撤销以保护后续修改。";
    case "merge_not_reversible": return "这次合并没有可恢复的记录。";
    case "preview_stale":
    case "concept_not_found": return "所选概念或星图已变化，请刷新后重新预览。";
    case "concept_link_unique_collision": return "两条关系合并后会重复，请先处理冲突。";
    default: return error.message;
  }
}

function Pager({ offset, more, change }: { offset: number; more: boolean; change: (n: number) => void }) {
  return offset || more ? (
    <div className="flex items-center justify-between">
      <button className={button} disabled={!offset} onClick={() => change(offset - 10)}>上一页</button>
      <span className={muted}>第 {offset / 10 + 1} 页</span>
      <button className={button} disabled={!more} onClick={() => change(offset + 10)}>下一页</button>
    </div>
  ) : null;
}

function ReviewItem({ edge, snapshot, concept, submit, reload }: Scope & Actions & { edge: GalaxyReviewLink }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<GalaxyReviewStatus | null>(null);
  const navigate = useNavigate();
  const evidence = useQuery({
    ...readOptions, queryKey: ["galaxyEvidence", snapshot, edge.id], enabled: open,
    queryFn: ({ signal }) => api.galaxyEvidence(edge.id, snapshot, signal),
  });
  const current = reviewStatus(edge.status);
  const rejected = current === "rejected";
  const items = evidence.data?.items ?? [];
  const truncated = evidence.data?.coverage.truncated === true;
  return (
    <article className={card}>
      <p className="font-medium leading-relaxed text-[var(--ink-primary)]">
        {edge.from_label} {edge.directed ? "→" : "↔"} {edge.to_label}
      </p>
      <p className={muted}>
        {relationTypeLabel(edge.relation_type)} · {edge.graph_id ? "单篇关系" : "概念关系"} · {current ? reviewLabels[current] : "历史状态（只读）"}
      </p>
      {!rejected && (
        <button className="text-[var(--accent)] font-medium py-1" aria-expanded={open}
          onClick={() => setOpen(!open)}>{open ? "收起依据" : "查看依据"}</button>
      )}
      {open && (
        <>
          <GalaxyEvidenceList items={items} loading={evidence.isLoading}
            error={evidence.error ? message(evidence.error) : ""}
            onRetry={() => evidence.error instanceof ApiHttpError && evidence.error.status === 409
              ? reload() : void evidence.refetch()}
            onOpen={(item) => {
              const locator = evidenceLocator(item);
              if (locator) navigate(sourceLocatorHref(item.source_id, locator));
            }} />
          {truncated && <p className={muted}>已达到本次查询上限，引文可能不完整。</p>}
        </>
      )}
      {choice ? (
        <div className="space-y-2">
          <p>{choice === "rejected" ? "拒绝后将从星图隐藏，可在「已拒绝」中恢复。"
            : choice === "pending" ? "恢复后，这条关系将重新列为待审核。"
            : items.length ? "请核对关系类型、方向和原文。确认后将提高聚类权重。"
            : edge.graph_id ? "须通过原文校验才能确认。未关联资料的关系按脉络图原文校验。"
            : "没有精确引文，确认将记录为人工判断，并提高聚类权重。"}</p>
          <div className="flex gap-2">
            <button className={primary} disabled={choice === "confirmed" && (evidence.isFetching || evidence.isError)}
              onClick={() => submit(async () => {
                const result = await api.reviewGalaxyLink(edge, concept.id, snapshot, choice);
                if (result.id !== edge.id || result.status !== choice) throw new Error();
              }, choice === "pending" ? "已恢复待审。" : "关系" + reviewLabels[choice] + "。")}>
              {choice === "confirmed" ? "标为已确认" : choice === "pending" ? "确定恢复" : "确定拒绝"}
            </button>
            <button className={button} onClick={() => setChoice(null)}>取消</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {current && reviewActions[current].map((status) => (
            <button key={status} className={button} onClick={() => {
              setChoice(status);
              if (status === "confirmed") setOpen(true);
            }}>{actionLabels[status]}</button>
          ))}
        </div>
      )}
    </article>
  );
}

function Reviews(props: Scope & Actions & { filter: Filter; change: (value: Filter) => void }) {
  const { concept, snapshot, filter, change } = props;
  const [offset, setOffset] = useState(0);
  const { data, error, isLoading } = useQuery({
    ...readOptions, queryKey: ["galaxyReviews", snapshot, concept.id, filter, offset],
    queryFn: ({ signal }) => api.galaxyReviews(concept.id, snapshot, filter, offset, signal),
  });
  return (
    <>
      <div className="flex items-center justify-between">
        <CompactSelect<Filter> ariaLabel="筛选关系状态" value={filter} className="w-28"
          onValueChange={(value) => { change(value); setOffset(0); }}
          options={(Object.keys(reviewLabels) as Filter[]).map((value) => ({ value, label: reviewLabels[value] }))}
        />
        {data && <span className={muted}>共 {data.total} 条</span>}
      </div>
      {error && <p role="alert">{message(error)}</p>}
      {isLoading && <p role="status">正在读取关系…</p>}
      {data && !data.items.length && <p className={muted}>当前筛选下没有关系。</p>}
      {data?.items.map((edge) => <ReviewItem {...props} edge={edge} key={edge.id} />)}
      <Pager offset={offset} more={offset + 10 < (data?.total ?? 0)} change={setOffset} />
    </>
  );
}

function MergePanel({ concept, snapshot, submit }: Scope & Actions) {
  const [text, setText] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [candidate, setCandidate] = useState<GalaxySnapshotConcept | null>(null);
  const query = useDebouncedValue(text.trim(), 250);
  const cursor = cursors.at(-1) ?? null;
  const searching = !candidate && Boolean(query) && query === text.trim();
  const search = useQuery({
    ...readOptions, queryKey: ["mergeSearch", snapshot, query, cursor], enabled: searching,
    queryFn: ({ signal }) =>
      sharedGalaxySearchClient.search(
        { snapshotToken: snapshot, query, limit: 8, cursor },
        signal,
      ),
  });
  const pair = { winner_id: concept.id, loser_id: candidate?.id ?? "", snapshot_token: snapshot };
  const preview = useQuery({
    ...readOptions, queryKey: ["mergePreview", pair], enabled: Boolean(candidate),
    queryFn: ({ signal }) => api.galaxyMergePreview(pair, signal),
  });
  const plan = preview.data;
  const effects = plan?.effects;
  const next = search.data?.next_cursor;
  const choices = search.data?.items.filter((item) => item.id !== concept.id);
  return (
    <>
      <p className={muted}>保留「{concept.canonical_label}」，将另一个概念及其别名并入。原资料正文保持不变。</p>
      {!candidate ? (
        <>
          <input type="search" aria-label="查找要并入的概念" placeholder="按名称或别名查找要并入的概念"
            className="w-full rounded-lg px-2 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)]"
            maxLength={256} value={text} onChange={(e) => { setText(e.target.value); setCursors([]); }} />
          {searching && (
            <>
              {search.isLoading && <p role="status">正在查找…</p>}
              {search.error && <p role="alert">{message(search.error)}</p>}
              {choices?.length === 0 && <p className={muted}>本页没有其他匹配概念。</p>}
              {choices?.map((item) => (
                <button key={item.id} onClick={() => setCandidate(item)}
                  className={card + " w-full text-left hover:bg-[var(--bg-hover)]"}>
                  <span className="block font-semibold">{item.canonical_label} · 预览合并</span>
                  <span className={muted + " block line-clamp-2"}>
                    {item.domain_name || "未分域"} · {item.mention_count ?? 0} 次提及 · {item.id.slice(-8)}
                    {item.summary && " · " + item.summary}
                  </span>
                </button>
              ))}
              <div className="flex justify-between">
                {cursor && <button className={button} onClick={() => setCursors(cursors.slice(0, -1))}>上一页</button>}
                {next && <button className={button} onClick={() => setCursors([...cursors, next])}>下一页</button>}
              </div>
            </>
          )}
        </>
      ) : (
        <div className={card}>
          <strong>将「{candidate.canonical_label}」并入「{concept.canonical_label}」</strong>
          {preview.isLoading && <p role="status">正在核对引用与冲突…</p>}
          {preview.error && <p role="alert">{message(preview.error)}</p>}
          {plan && effects && (
            <>
              {[plan.loser, plan.winner].map((item) => (
                <p key={item.id} className={muted}>
                  {item.id === concept.id ? "保留" : "并入"} · {item.id.slice(-8)} · {item.summary || item.canonical_label}
                  {item.aliases.length > 0 && "（别名 " + item.aliases.join("、") + "）"}
                </p>
              ))}
              <p>迁移 {effects.graph_node_count} 个节点、{effects.mapped_links.length} 条概念关系和 {effects.quiz_question_count} 道题。涉及 {effects.graph_relation_count} 条单篇关系。</p>
              {effects.self_links_to_collapse.length > 0 && (
                <p>折叠 {effects.self_links_to_collapse.length} 条自环，撤销时恢复 {effects.self_link_support_count} 条来源支撑。</p>
              )}
              {effects.alignment_review_count > 0 && <p>{effects.alignment_review_count} 条对齐记录需要重新审核。</p>}
              {canApplyMerge(pair, plan) ? (
                <>
                  <p className={muted}>可在保留概念的「合并记录」中撤销。后续修改相关内容可能阻止撤销。</p>
                  <button className={primary} onClick={() => submit(async () => {
                    const result = await api.galaxyMerge(pair, plan.preview_token);
                    if (result.state !== "applied" || !result.merge_id) throw new Error();
                  }, "已合并，可在下方撤销。", true)}>确认合并</button>
                </>
              ) : <p role="alert">无法合并，存在 {effects.link_collisions.length} 组关系冲突或预览已失效。</p>}
            </>
          )}
          <button className={button + " ml-2"} onClick={() => setCandidate(null)}>重新选择</button>
        </div>
      )}
    </>
  );
}

function MergeHistory({ concept, snapshot, submit }: Scope & Actions) {
  const [offset, setOffset] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const history = useQuery({
    ...readOptions, queryKey: ["galaxyMerges", snapshot, concept.id, offset],
    queryFn: ({ signal }) => api.galaxyMerges(concept.id, snapshot, offset, signal),
  });
  function undo(item: GalaxyMergeRecord) {
    submit(async () => {
      const result = await api.undoGalaxyMerge(item.merge_id);
      if (result.state !== "undone" || result.merge_id !== item.merge_id) throw new Error();
    }, "已撤销，两个概念现已分开。");
  }
  return (
    <>
      {history.error && <p role="alert">{message(history.error)}</p>}
      {history.isLoading && <p role="status">正在读取合并记录…</p>}
      {history.data?.items.length === 0 && <p className={muted}>这个概念暂无可追溯的合并记录。</p>}
      {history.data?.items.map((item) => (
        <div key={item.merge_id} className={card}>
          <strong>{item.loser_label} → {item.winner_label}</strong>
          <p className={muted}>{item.merged_at} UTC</p>
          {item.state === "undone" ? <p>已撤销</p> : confirmId === item.merge_id ? (
            <>
              <p>恢复「{item.loser_label}」以及合并前的引用和关系？如有后续修改，系统会阻止撤销。</p>
              <div className="flex gap-2">
                <button className={primary} onClick={() => undo(item)}>确认撤销</button>
                <button className={button} onClick={() => setConfirmId(null)}>取消</button>
              </div>
            </>
          ) : <button className={button} onClick={() => setConfirmId(item.merge_id)}>撤销合并</button>}
        </div>
      ))}
      <Pager offset={offset} more={Boolean(history.data?.has_more)} change={(n) => { setConfirmId(null); setOffset(n); }} />
    </>
  );
}

export function GalaxyCuration({ concept, snapshot }: Scope) {
  const client = useQueryClient();
  const [active, setActive] = useState<Tool | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [writtenSnapshot, setWrittenSnapshot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function run(write?: () => Promise<void>, success = "", showHistory = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure("");
    setNotice("");
    try {
      if (write) {
        try {
          await write();
          // Query invalidation is asynchronous. Do not mount history (or offer
          // another write) against the token just consumed by the transaction.
          setWrittenSnapshot(snapshot);
          setNotice(success);
          if (showHistory) setActive("history");
        } catch (error) {
          if (error instanceof ApiHttpError && error.status > 0 && error.status < 500) {
            setFailure(message(error));
            return;
          }
          setFailure("提交结果未能确认，请核对刷新后的关系或合并记录，避免重复操作。");
        }
      }
      if (write) desktopBridge.window.emitStateSync("galaxy");
      await refreshGalaxyViews(client);
    } catch {
      setFailure("未能刷新全部资料，请刷新星图后核对当前状态。");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const props = { concept, snapshot, submit: run, reload: () => void run() };
  return (
    <section aria-label="星图整理" aria-busy={busy} className="space-y-2 text-xs text-[var(--ink-secondary)] [overflow-wrap:anywhere]">
      <div className="flex flex-wrap gap-1">
        {tools.map(({ id, label, icon: Icon }) => (
          <button key={id} className={button + " flex-1 whitespace-nowrap aria-expanded:text-[var(--accent)] aria-expanded:border-[var(--accent)]"}
            disabled={busy} aria-expanded={active === id} onClick={() => {
              setActive(active === id ? null : id);
              setFailure("");
              setNotice("");
            }}>
            <Icon size={13} aria-hidden />{label}
          </button>
        ))}
      </div>
      {notice && <p role="status" className={muted}>{notice}</p>}
      {failure && <p role="alert" className="text-[var(--danger)]">{failure}</p>}
      {active && (
        <>
          <div className="flex items-center justify-between">
            <span>{busy ? "正在更新…" : tools.find((tool) => tool.id === active)?.label}</span>
            <button className="text-[var(--accent)] py-1" disabled={busy} onClick={props.reload}>刷新星图</button>
          </div>
          {writtenSnapshot === snapshot ? (
            <p className={muted}>{busy ? "正在读取最新记录…" : "请刷新星图以读取最新记录。"}</p>
          ) : (
            <fieldset className="min-w-0 space-y-2" disabled={busy} key={snapshot}>
              {active === "reviews" && <Reviews {...props} filter={filter} change={setFilter} />}
              {active === "merge" && <MergePanel {...props} />}
              {active === "history" && <MergeHistory {...props} />}
            </fieldset>
          )}
        </>
      )}
    </section>
  );
}
