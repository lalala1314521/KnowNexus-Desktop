"""Read-only, scope-bounded galaxy concept inspection for the in-app agent."""
from __future__ import annotations

import sqlite3
from typing import Any

from pydantic import Field, model_validator

from app.config import config
from app.memory.repos import (
    concept_link_repo,
    galaxy_snapshot_repo as galaxy_repo,
    source_scope_repo as scopes,
)
from app.services.agent_tools import Arguments, Term

MAX_CANDIDATES = 10
MAX_RELATIONS = 10
MAX_EVIDENCE_PER_RELATION = 2
MAX_TOTAL_CITATIONS = 20
MAX_RELATION_SCAN = 120
MAX_EVIDENCE_SCAN = 100
MAX_ALIASES = 8
MAX_SUMMARY_CHARS = 240
MAX_QUOTE_CHARS = 320
MAX_TITLE_CHARS = 160


class InspectConcept(Arguments):
    query: Term = Field("", description="按概念名称或别名搜索，与 concept_id 二选一。")
    concept_id: Term = Field("", description="概念编号，重名消歧后传入，与 query 二选一。")

    @model_validator(mode="after")
    def _require_one_selector(self) -> InspectConcept:
        if bool(self.query) == bool(self.concept_id):
            raise ValueError("query 与 concept_id 必须且只能提供一项。")
        return self

    @classmethod
    def parameter_hint(cls, location: tuple[Any, ...]) -> str:
        return "请只传 query 或 concept_id 中的一项。"


def _evidence_versions(conn, evidence, predicate, params):
    # Fetch metadata only for versions in this bounded set, never materialize the whole library.
    ids = sorted({str(item["source_version_id"]) for item in evidence if item.get("source_version_id")})
    if not ids:
        return {}
    placeholders = ",".join("?" for _ in ids)
    rows = conn.execute(
        f"""SELECT v.id AS source_version_id, v.source_id, substr(d.title, 1, ?) title, v.version_number
            FROM source_versions v JOIN source_documents d ON d.id=v.source_id
            WHERE v.id IN ({placeholders}) AND d.deleted_at IS NULL AND ({predicate})""",
        (MAX_TITLE_CHARS, *ids, *params),
    )
    return {row["source_version_id"]: dict(row) for row in rows}


def _in_scope_concept_sql(concept_expr: str, scope_predicate: str) -> str:
    return (
        "EXISTS ("
        "SELECT 1 "
        "FROM graph_nodes gn "
        "JOIN galaxy_current_graphs g ON g.id = gn.graph_id "
        "JOIN source_versions v ON v.id = g.source_version_id AND v.source_id = g.source_id "
        "JOIN source_documents d ON d.id = v.source_id "
        f"WHERE gn.concept_id = {concept_expr} "
        "AND d.deleted_at IS NULL "
        f"AND ({scope_predicate})"
        ")"
    )


def _outside_sql(concept_expr: str, predicate: str) -> str:
    # Global aliases, canonical labels and domains have no per-version provenance.
    return f"""EXISTS (
        SELECT 1 FROM graph_nodes outside WHERE outside.concept_id={concept_expr}
        AND NOT EXISTS (
            SELECT 1 FROM galaxy_current_graphs g
            JOIN source_versions v ON v.id=g.source_version_id AND v.source_id=g.source_id
            JOIN source_documents d ON d.id=v.source_id AND d.deleted_at IS NULL
            WHERE g.id=outside.graph_id AND ({predicate})))"""


def _resolve_merged_concept_id(conn: sqlite3.Connection, requested_id: str) -> str:
    if conn.execute("SELECT 1 FROM concepts WHERE id = ?", (requested_id,)).fetchone():
        return requested_id
    row = conn.execute(
        """WITH RECURSIVE active(old, new) AS (
               SELECT loser_id, winner_id FROM concept_merges m
               WHERE state = 'applied'
                 AND NOT EXISTS (SELECT 1 FROM concepts WHERE id = m.loser_id)
           ), resolved(old, target) AS (
               SELECT old, new FROM active JOIN concepts ON concepts.id = active.new
               UNION
               SELECT active.old, resolved.target
               FROM active JOIN resolved ON active.new = resolved.old
           )
           SELECT min(target) AS target
           FROM resolved
           WHERE old = ?
           GROUP BY old
           HAVING count(*) = 1""",
        (requested_id,),
    ).fetchone()
    return str(row["target"]) if row and row["target"] else requested_id


def _fetch_scoped_concept_row(
    conn: sqlite3.Connection,
    concept_id: str,
    scope_predicate: str,
    scope_params: list[Any],
) -> sqlite3.Row | None:
    in_scope = _in_scope_concept_sql("c.id", scope_predicate)
    return conn.execute(
        f"""SELECT c.id, c.canonical_label, c.summary, c.domain_id,
                   dom.name AS domain_name
            FROM galaxy_current_concepts c
            LEFT JOIN domains dom ON dom.id = c.domain_id
            WHERE c.id = ? AND {in_scope}""",
        (concept_id, *scope_params),
    ).fetchone()


def _search_scoped_concepts(
    conn: sqlite3.Connection,
    query: str,
    scope_predicate: str,
    scope_params: list[Any],
) -> tuple[list[sqlite3.Row], bool, str]:
    in_scope = _in_scope_concept_sql("c.id", scope_predicate)
    outside = _outside_sql("c.id", scope_predicate)

    def _run(match_kind: str) -> list[sqlite3.Row]:
        if match_kind == "exact":
            label_match = "galaxy_casefold(c.canonical_label) = galaxy_casefold(?)"
            alias_match = "galaxy_casefold(qa.alias) = galaxy_casefold(?)"
            node_match = "galaxy_casefold(gn_m.label) = galaxy_casefold(?)"
        else:
            label_match = "instr(galaxy_casefold(c.canonical_label), galaxy_casefold(?)) > 0"
            alias_match = "instr(galaxy_casefold(qa.alias), galaxy_casefold(?)) > 0"
            node_match = "instr(galaxy_casefold(gn_m.label), galaxy_casefold(?)) > 0"
        return conn.execute(
            f"""SELECT c.id, c.canonical_label, c.summary, c.domain_id,
                       dom.name AS domain_name
                FROM galaxy_current_concepts c
                LEFT JOIN domains dom ON dom.id = c.domain_id
                WHERE {in_scope}
                  AND (
                      (NOT {outside} AND (
                          {label_match} OR EXISTS (
                              SELECT 1 FROM concept_aliases qa
                              WHERE qa.concept_id=c.id AND {alias_match})
                      ))
                      OR EXISTS (
                          SELECT 1
                          FROM graph_nodes gn_m
                          JOIN galaxy_current_graphs g_m ON g_m.id = gn_m.graph_id
                          JOIN source_versions v ON v.id = g_m.source_version_id AND v.source_id = g_m.source_id
                          JOIN source_documents d ON d.id = v.source_id
                          WHERE gn_m.concept_id = c.id
                            AND {node_match}
                            AND d.deleted_at IS NULL
                            AND ({scope_predicate})
                      )
                  )
                ORDER BY c.id ASC
                LIMIT ?""",
            (
                *scope_params, *scope_params,
                query, query, query, *scope_params,
                MAX_CANDIDATES + 1,
            ),
        ).fetchall()

    exact_rows = _run("exact")
    if exact_rows:
        return exact_rows[:MAX_CANDIDATES], len(exact_rows) > MAX_CANDIDATES, "exact"
    sub_rows = _run("substring")
    return sub_rows[:MAX_CANDIDATES], len(sub_rows) > MAX_CANDIDATES, "substring"


def _hydrate_scoped_concept(
    conn: sqlite3.Connection,
    row: sqlite3.Row,
    scope_predicate: str,
    scope_params: list[Any],
) -> dict[str, Any]:
    concept_id = str(row["id"])
    canonical_label = str(row["canonical_label"] or "")
    canonical_folded = canonical_label.casefold()

    mention_count = int(conn.execute(
        f"""SELECT COUNT(*)
            FROM graph_nodes gn
            JOIN galaxy_current_graphs g ON g.id = gn.graph_id
            JOIN source_versions v ON v.id = g.source_version_id AND v.source_id = g.source_id
            JOIN source_documents d ON d.id = v.source_id
            WHERE gn.concept_id = ?
              AND d.deleted_at IS NULL
              AND ({scope_predicate})""",
        (concept_id, *scope_params),
    ).fetchone()[0])

    mention_rows = conn.execute(
        f"""SELECT gn.label, gn.note
            FROM graph_nodes gn
            JOIN galaxy_current_graphs g ON g.id = gn.graph_id
            JOIN source_versions v ON v.id = g.source_version_id AND v.source_id = g.source_id
            JOIN source_documents d ON d.id = v.source_id
            WHERE gn.concept_id = ?
              AND d.deleted_at IS NULL
              AND ({scope_predicate})
            ORDER BY g.id ASC, gn.order_index ASC, gn.id ASC
            LIMIT 32""",
        (concept_id, *scope_params),
    ).fetchall()

    shared = conn.execute(f"SELECT {_outside_sql('?', scope_predicate)}",
                          (concept_id, *scope_params)).fetchone()[0]

    in_scope_notes: list[str] = []
    seen_notes: set[str] = set()
    for m_row in mention_rows:
        note = str(m_row["note"] or "").strip()
        if note and note not in seen_notes:
            seen_notes.add(note)
            in_scope_notes.append(note)

    # Never expose global concepts.summary when out-of-scope mentions may have merged into it.
    if shared:
        canonical_label = str(mention_rows[0]["label"] or "") if mention_rows else ""
        canonical_folded = canonical_label.casefold()
        raw_summary = "；".join(in_scope_notes)
    else:
        raw_summary = str(row["summary"] or "").strip() or "；".join(in_scope_notes)
    summary = raw_summary[:MAX_SUMMARY_CHARS]

    alias_rows = [] if shared else conn.execute(
        """SELECT alias FROM concept_aliases WHERE concept_id=?
           ORDER BY galaxy_casefold(alias), id LIMIT ?""", (concept_id, MAX_ALIASES + 4),
    ).fetchall()

    aliases: list[str] = []
    seen_aliases: set[str] = {canonical_folded}
    for candidate_alias in (
        *(str(r["alias"] or "").strip() for r in alias_rows),
        *(str(r["label"] or "").strip() for r in mention_rows),
    ):
        folded = candidate_alias.casefold()
        if not candidate_alias or folded in seen_aliases:
            continue
        seen_aliases.add(folded)
        aliases.append(candidate_alias[:MAX_TITLE_CHARS])
        if len(aliases) >= MAX_ALIASES:
            break

    return {
        "concept_id": concept_id,
        "label": canonical_label[:MAX_TITLE_CHARS],
        "aliases": aliases,
        "summary": summary,
        "domain": str(row["domain_name"])[:MAX_TITLE_CHARS] if not shared and row["domain_name"] else None,
        "mention_count": mention_count,
    }


def _collect_scoped_relations(
    conn: sqlite3.Connection,
    library: Any,
    concept_id: str,
    scope_predicate: str,
    scope_params: list[Any],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    endpoint_a_in_scope = _in_scope_concept_sql("l.from_concept", scope_predicate)
    endpoint_b_in_scope = _in_scope_concept_sql("l.to_concept", scope_predicate)
    min_confidence = float(config.CONCEPT_LINK_MIN_CONFIDENCE)

    raw_rows = conn.execute(
        f"""SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                   l.source, l.status, l.created_at, l.graph_id, l.relation_id,
                   l.directed, l.cluster_weight,
                   a.canonical_label AS from_label, b.canonical_label AS to_label
            FROM galaxy_projected_links l
            JOIN concepts a ON a.id = l.from_concept
            JOIN concepts b ON b.id = l.to_concept
            LEFT JOIN galaxy_current_graphs g ON g.id = l.graph_id
            LEFT JOIN source_versions v ON v.id = g.source_version_id AND v.source_id = g.source_id
            LEFT JOIN source_documents d ON d.id = v.source_id AND d.deleted_at IS NULL
            WHERE (l.from_concept = ? OR l.to_concept = ?)
              AND l.from_concept <> l.to_concept
              AND COALESCE(l.status, 'pending') IN ('pending', 'confirmed')
              AND (l.relation_id IS NOT NULL OR l.confidence >= ?)
              AND (
                  (l.relation_id IS NOT NULL AND v.id IS NOT NULL AND d.id IS NOT NULL AND ({scope_predicate}))
                  OR
                  (l.relation_id IS NULL AND {endpoint_a_in_scope} AND {endpoint_b_in_scope})
              )
            ORDER BY CASE l.status WHEN 'confirmed' THEN 0 ELSE 1 END,
                     l.cluster_weight DESC,
                     CASE WHEN l.relation_id IS NOT NULL THEN 0 ELSE 1 END,
                     COALESCE(l.confidence, -1.0) DESC,
                     l.created_at DESC,
                     l.id ASC
            LIMIT ?""",
        (
            concept_id,
            concept_id,
            min_confidence,
            *scope_params,
            *scope_params,
            *scope_params,
            MAX_RELATION_SCAN + 1,
        ),
    ).fetchall()

    relation_scan_truncated = len(raw_rows) > MAX_RELATION_SCAN
    scan_rows = raw_rows[:MAX_RELATION_SCAN]

    relations: list[dict[str, Any]] = []
    relations_truncated = False
    relations_with_evidence = 0
    relations_missing_evidence = 0
    evidence_truncated_any = False
    citation_budget_hit = False
    citations_map: dict[tuple[str, int, int, str], int] = {}
    citations_used = 0

    labels = {}
    def scoped_label(cid):
        if cid not in labels:
            node = conn.execute(f"""SELECT n.label FROM graph_nodes n
                JOIN galaxy_current_graphs g ON g.id=n.graph_id
                JOIN source_versions v ON v.id=g.source_version_id AND v.source_id=g.source_id
                JOIN source_documents d ON d.id=v.source_id AND d.deleted_at IS NULL
                WHERE n.concept_id=? AND ({scope_predicate})
                ORDER BY g.id, n.order_index, n.id LIMIT 1""", (cid, *scope_params)).fetchone()
            labels[cid] = str(node[0] or "")[:MAX_TITLE_CHARS] if node else ""
        return labels[cid]

    for row in scan_rows:
        link_id = str(row["id"])
        is_graph_relation = row["relation_id"] is not None

        ev_result = concept_link_repo.list_concept_link_source_evidence(
            link_id,
            limit=MAX_EVIDENCE_SCAN,
            conn=conn,
            with_coverage=True,
        )
        if ev_result is None or ev_result[0] is None:
            continue
        ev_items, ev_diag = ev_result
        if (ev_diag or {}).get("candidate_scan_truncated"):
            evidence_truncated_any = True
        allowed_versions = _evidence_versions(conn, ev_items or [], scope_predicate, scope_params)
        in_scope_ev: list[dict[str, Any]] = []
        seen_spans: set[tuple[str, int, int, str]] = set()
        for item in ev_items or []:
            vid = str(item.get("source_version_id") or "")
            ver_meta = allowed_versions.get(vid)
            if not ver_meta or str(item.get("source_id") or "") != ver_meta["source_id"]:
                continue
            quote = str(item.get("quote") or "")
            start, end = item.get("start"), item.get("end")
            if not quote.strip() or type(start) is not int or type(end) is not int or start < 0 or end <= start:
                continue
            span_key = (vid, start, end, quote)
            if span_key in seen_spans:
                continue
            seen_spans.add(span_key)
            in_scope_ev.append(item)

        # Stored concept_links lack graph/version ownership columns; require exact in-scope evidence
        # so out-of-scope or ungrounded links can never leak into a scoped session.
        if not is_graph_relation and not in_scope_ev:
            continue

        if len(relations) >= MAX_RELATIONS:
            relations_truncated = True
            break

        ev_list: list[dict[str, Any]] = []
        ev_truncated = bool((ev_diag or {}).get("candidate_scan_truncated"))

        for item in in_scope_ev:
            if len(ev_list) >= MAX_EVIDENCE_PER_RELATION:
                ev_truncated = True
                break
            vid = str(item["source_version_id"])
            ver_meta = allowed_versions[vid]
            quote = str(item["quote"])
            char_start = int(item["start"])
            char_end = int(item["end"])
            quote_truncated = False
            if len(quote) > MAX_QUOTE_CHARS:
                quote = quote[:MAX_QUOTE_CHARS]
                char_end = char_start + len(quote)
                quote_truncated = True
                ev_truncated = True
            cite_key = (vid, char_start, char_end, quote)
            if cite_key in citations_map:
                citation_num = citations_map[cite_key]
            else:
                if citations_used >= MAX_TOTAL_CITATIONS:
                    citation_budget_hit = True
                    ev_truncated = True
                    break
                citation_num = library._cite(dict(
                    source_id=ver_meta["source_id"],
                    source_version_id=ver_meta["source_version_id"],
                    title=ver_meta["title"],
                    version_number=ver_meta["version_number"],
                    char_start=char_start,
                    char_end=char_end,
                    text=quote,
                ))
                citations_map[cite_key] = citation_num
                citations_used += 1
            entry: dict[str, Any] = {
                "citation": citation_num,
                "source_id": ver_meta["source_id"],
                "source_version_id": ver_meta["source_version_id"],
                "title": ver_meta["title"],
                "version_number": ver_meta["version_number"],
                "char_start": char_start,
                "char_end": char_end,
                "text": quote,
            }
            if quote_truncated:
                entry["text_truncated"] = True
            ev_list.append(entry)

        if not in_scope_ev:
            evidence_status = "no_exact_evidence"
            relations_missing_evidence += 1
        elif ev_list:
            evidence_status = "exact"
            relations_with_evidence += 1
        else:
            evidence_status = "omitted_by_budget"

        if ev_truncated:
            evidence_truncated_any = True

        from_id = str(row["from_concept"])
        to_id = str(row["to_concept"])
        from_label, to_label = scoped_label(from_id), scoped_label(to_id)
        directed = bool(row["directed"])
        if not directed:
            direction = "undirected"
        elif from_id == concept_id:
            direction = "outgoing"
        else:
            direction = "incoming"

        other_id = to_id if from_id == concept_id else from_id
        other_label = to_label if from_id == concept_id else from_label

        rel_item: dict[str, Any] = {
            "link_id": link_id,
            "from_concept_id": from_id,
            "from_label": from_label,
            "to_concept_id": to_id,
            "to_label": to_label,
            "other_concept_id": other_id,
            "other_label": other_label,
            "relation_type": str(row["relation_type"] or "related"),
            "directed": directed,
            "direction": direction,
            "review_status": str(row["status"] or "pending"),
            "origin": "graph_relation" if is_graph_relation else "concept_link",
            "source": str(row["source"] or ("graph_relation" if is_graph_relation else "")),
            "evidence_status": evidence_status,
            "evidence": ev_list,
            "evidence_truncated": ev_truncated,
        }
        if row["confidence"] is not None:
            rel_item["confidence"] = float(row["confidence"])
        relations.append(rel_item)

    if relation_scan_truncated:
        relations_truncated = True

    truncated = relations_truncated or evidence_truncated_any or citation_budget_hit
    notes: list[str] = []
    if relations_truncated:
        notes.append(f"关系数量已达单次上限，仅返回前 {len(relations)} 条范围内关系，未覆盖全部关联。")
    if evidence_truncated_any or citation_budget_hit:
        notes.append("部分关系的原文引文已按上限截断，未列出全部出处。")
    if relations_missing_evidence:
        notes.append(f"有 {relations_missing_evidence} 条关系缺少可核对的精确原文引文，不得当作已证实依据。")
    if any(item["review_status"] != "confirmed" for item in relations):
        notes.append("包含待审核（pending）关系，回答时请区分已确认与待确认。")
    if not notes:
        notes.append(
            "已返回当前资料范围内该概念的全部可见关系与精确引文。"
            if relations
            else "当前资料范围内该概念暂无可见关系。"
        )

    coverage = {
        "relations_returned": len(relations),
        "relations_limit": MAX_RELATIONS,
        "relations_truncated": relations_truncated,
        "relation_scan_truncated": relation_scan_truncated,
        "evidence_truncated": evidence_truncated_any or citation_budget_hit,
        "citations_returned": citations_used,
        "citations_limit": MAX_TOTAL_CITATIONS,
        "relations_with_evidence": relations_with_evidence,
        "relations_missing_evidence": relations_missing_evidence,
        "complete": not truncated,
        "truncated": truncated,
        "note": " ".join(notes),
    }
    return relations, coverage


def inspect_concept(conn: sqlite3.Connection, library: Any, args: InspectConcept | dict[str, Any]) -> dict[str, Any]:
    """Inspect a single galaxy concept within the frozen library scope."""
    if not isinstance(args, InspectConcept):
        args = InspectConcept.model_validate(args)
    if bool(args.query) == bool(args.concept_id):
        return {"error": "query 与 concept_id 必须且只能提供一项。"}

    galaxy_repo.register_casefold(conn)
    predicate, scope_params = scopes.scope_sql(
        conn, source_version_ids=library.ids, source_scope_id=library.scope_id,
        version_expr="v.id", source_expr="d.id", default_latest=True,
    )
    scope_predicate = f"v.parse_status='ready' AND ({predicate})"
    result = _inspect(conn, library, args, scope_predicate, scope_params)
    # P3 only projects active relations. A pinned older source can still be read,
    # but it must not inherit today's graph or be reported as a complete negative.
    historical = conn.execute(f"""SELECT 1 FROM source_versions v JOIN source_documents d ON d.id=v.source_id
        WHERE ({scope_predicate}) AND v.id IS NOT d.current_version_id LIMIT 1""", scope_params).fetchone()
    if historical:
        coverage = result.setdefault("coverage", {})
        coverage.update(complete=False, historical_gap=True,
                        note="范围含历史版本，星图只覆盖仍可见的关系。请回到固定版本原文核查。")
    return result


def _inspect(conn, library, args, scope_predicate, scope_params):
    resolved_from: str | None = None
    if args.concept_id:
        resolved_id = _resolve_merged_concept_id(conn, args.concept_id)
        if resolved_id != args.concept_id:
            resolved_from = args.concept_id
        concept_row = _fetch_scoped_concept_row(conn, resolved_id, scope_predicate, scope_params)
        if concept_row is None:
            return {"error": "当前资料范围内未找到该概念。"}
    else:
        matched_rows, candidates_truncated, match_type = _search_scoped_concepts(
            conn, args.query, scope_predicate, scope_params,
        )
        if not matched_rows:
            return {
                "status": "not_found",
                "query": args.query,
                "candidates": [],
                "coverage": {
                    "candidates_returned": 0,
                    "candidates_limit": MAX_CANDIDATES,
                    "candidates_truncated": False,
                    "complete": True,
                    "truncated": False,
                    "note": "当前资料范围内未找到匹配的概念。",
                },
            }
        if len(matched_rows) > 1:
            candidates = [
                _hydrate_scoped_concept(conn, row, scope_predicate, scope_params)
                for row in matched_rows
            ]
            note = "匹配到多个概念，未自动猜测；请根据候选的 concept_id 再次调用 inspect_concept。"
            if candidates_truncated:
                note += f" 候选数量已达上限，仅展示前 {len(candidates)} 项。"
            return {
                "status": "ambiguous",
                "match_type": match_type,
                "query": args.query,
                "candidates": candidates,
                "coverage": {
                    "candidates_returned": len(candidates),
                    "candidates_limit": MAX_CANDIDATES,
                    "candidates_truncated": candidates_truncated,
                    "complete": not candidates_truncated,
                    "truncated": candidates_truncated,
                    "note": note,
                },
            }
        concept_row = matched_rows[0]

    concept = _hydrate_scoped_concept(conn, concept_row, scope_predicate, scope_params)
    relations, coverage = _collect_scoped_relations(
        conn, library, concept["concept_id"], scope_predicate, scope_params,
    )
    result: dict[str, Any] = {
        "status": "ok",
        "concept_id": concept["concept_id"],
        "concept": concept,
        "relations": relations,
        "coverage": coverage,
    }
    if resolved_from is not None:
        result["resolved_from"] = resolved_from
    return result
