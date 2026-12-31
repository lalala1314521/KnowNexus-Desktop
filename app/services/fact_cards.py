"""Project source-backed reading facts onto reviewable document-local concept cards."""

from collections import defaultdict

from app.services import jobs
from app.services.concept_alignment import compare_mentions
from app.services.knowledge_contract import grounded_subjects


def _evidence(members):
    spans = {(s["start"], s["end"]): s for n in members for s in n["evidence"]}
    return [spans[key] for key in sorted(spans)]


def _note(members):
    if len(members) == 1:
        return members[0]["note"]
    return "\n".join(f"• {n['note']}" for n in members)


def organize(nodes, llm):
    """Only a verified single subject can join its anchor. Others keep a private card."""
    anchors, pairs = {}, []
    for n in nodes:
        if len(grounded_subjects(n, n["evidence"])) != 1:
            continue
        name = n["label"]
        witness = dict(n, note=n["note"] + "\n" + " ".join(s["quote"] for s in n["evidence"]))
        anchor = anchors.setdefault(name, witness)
        if witness is not anchor:
            pairs.append((anchor, witness))
    if pairs:
        jobs.report_job_progress(trace_text="核对同篇概念与事实", trace_detail=f"{len(pairs)} 组同名提及")
    votes = compare_mentions(pairs, llm, jobs.current_job())
    jobs.ensure_job_active()
    groups, facts = {}, []
    for n in nodes:
        anchor, same = votes.get(n["id"], (None, False))
        owner = n["id"]
        if same is True and anchor in groups and groups[anchor][0]["label"] == n["label"]:
            members = [*groups[anchor], n]
            # Do not let the existing note/evidence storage limits clip the
            # last statement. Overflow remains a separate, complete card.
            if (len(_note(members)) <= 4000
                    and len("；".join(s["quote"] for s in _evidence(members))) <= 2000):
                owner = anchor
        groups.setdefault(owner, []).append(n)
        facts.append(dict(n, card_ref=owner))
    cards = []
    for i, members in enumerate(groups.values()):
        anchor = members[0]
        card = dict(anchor, fact_ids=[n["fact_id"] for n in members],
                    order_index=i, note=_note(members), evidence=_evidence(members))
        card.pop("fact_id")
        cards.append(card)
    return cards, facts


def project(facts, generated):
    """Remap only proven fact pairs. Collapse repeated support and withhold opposing directions."""
    from app.services.relation_claim_pipeline import _stable_relation_id

    by_id = {n["id"]: n for n in facts}
    groups = defaultdict(list)
    dropped = {}
    for edge in generated["relations"]:
        a, b = by_id[edge["from"]], by_id[edge["to"]]
        x, y = a["card_ref"], b["card_ref"]
        if x == y:
            dropped[edge["id"]] = "same_concept"
            continue
        groups[(*sorted((x, y)), edge["relation_type"])].append((edge, x, y))

    relations, mapped = [], {}
    for (lo, hi, kind), rows in groups.items():
        if kind != "contrast" and len({x for _, x, _ in rows}) > 1:
            dropped.update((e["id"], "direction_conflict") for e, _, _ in rows)
            continue
        first, x, y = rows[0]
        if kind == "contrast":
            x, y = lo, hi
        key = _stable_relation_id(x, y, kind, first["claim"])
        proofs, bindings = [], []
        for edge, a, _ in rows:
            mapped[edge["id"]] = key
            pair = [by_id[edge[k]]["fact_id"] for k in ("from", "to")]
            proofs.append(pair if a == x else pair[::-1])
            endpoints = [by_id[edge[k]] for k in ("from", "to")]
            if a != x:
                endpoints.reverse()
            binding = {"facts": proofs[-1], "claim": edge["claim"],
                       "spans": [[[s["start"], s["end"]] for s in n["evidence"]] for n in endpoints]}
            if edge.get("witness"):
                w = edge["witness"]
                binding["witness"] = [w["start"], w["end"]]
                binding["context"] = [[s["start"], s["end"]] for s in edge["evidence"]
                                      if s.get("context_only") and s not in (*endpoints[0]["evidence"],
                                                                           *endpoints[1]["evidence"])]
            bindings.append(binding)
        merged = {**first, "id": key, "from": x, "to": y, "fact_pairs": proofs,
                  "fact_proofs": bindings,
                  "evidence": _evidence([e for e, _, _ in rows])}
        merged.pop("witness", None)
        merged["witnesses"] = [e["witness"] for e, _, _ in rows if e.get("witness")]
        relations.append(merged)

    audit = []
    for record in generated.get("claim_audit", []):
        old = record.get("relation_id")
        if old in dropped:
            record = dict(record, relation_id=None, status="skipped", stage=dropped[old])
        elif old in mapped:
            record = dict(record, relation_id=mapped[old])
        audit.append(record)
    return dict(generated, strategy="concept_facts_v1", relations=relations, claim_audit=audit,
                claims_mapped=len(mapped), claims_skipped=generated["claims_extracted"] - len(mapped))


def bind_points(points, cards):
    """Record membership in the existing fact JSON. Appendix quotes have no card."""
    owners = {fid: card["id"] for card in cards for fid in card["fact_ids"]}
    return [dict(p, card_id=owners[p["id"]]) if p["id"] in owners else p for p in points]


def relation_evidence(edge):
    """Keep each fact pair and its evidence roles in the existing relation JSON."""
    evidence = edge.get("evidence") or []
    if not edge.get("fact_proofs"):
        return evidence
    by_position = {(s["start"], s["end"]): dict(s) for s in evidence}
    for proof in edge["fact_proofs"]:
        left, right = proof["spans"]
        witness = [proof["witness"]] if "witness" in proof else []
        for role, ranges in (("from", left), ("to", right), ("witness", witness), ("context", proof.get("context", []))):
            for pair in ranges:
                span = by_position[tuple(pair)]
                span.setdefault("fact_refs", []).append(dict(facts=proof["facts"], role=role))
    return list(by_position.values())


def valid_projection(contract):
    """Check both directions of the association before reusing a cached projection."""
    nodes = contract.get("nodes", [])
    points = contract.get("key_points", [])
    if not any("fact_ids" in n for n in nodes):
        return not any("card_id" in p for p in points)
    lookup = {p["id"]: p for p in points}
    if len(lookup) != len(points) or len({n["id"] for n in nodes}) != len(nodes):
        return False
    seen = set()
    for n in nodes:
        ids = n.get("fact_ids")
        if not isinstance(ids, list) or not ids:
            return False
        members = []
        for fid in ids:
            if not isinstance(fid, str) or fid in seen or fid not in lookup:
                return False
            p = lookup[fid]
            if (p.get("card_id") != n["id"] or not p.get("evidence")
                    or any(not s.get("valid", True) for s in p["evidence"])):
                return False
            if len(ids) > 1 and grounded_subjects(p, p["evidence"]) != (n["label"],):
                return False
            seen.add(fid)
            members.append(dict(p, note=p["text"]))
        if n["note"] != _note(members) or n["evidence"] != _evidence(members):
            return False
    if seen != {p["id"] for p in points if "card_id" in p or "reading_pass" in p}:
        return False

    # A valid source offset alone cannot justify attaching the quote to an
    # unrelated concept. Check original fact pairs, not just the projected IDs.
    def coordinates(rows):
        return {(s["start"], s["end"], s["quote"]) for s in rows}

    labels = {n["id"]: n["label"] for n in nodes}
    for edge in contract.get("relations", []):
        pairs = edge.get("fact_pairs")
        if not isinstance(pairs, list) or not pairs or edge["from"] == edge["to"]:
            return False
        backed = []
        proofs = edge.get("fact_proofs")
        if not isinstance(proofs, list) or len(proofs) != len(pairs):
            return False
        extra, bound_witnesses = set(), set()
        for pair, proof in zip(pairs, proofs):
            if not isinstance(pair, list) or len(pair) != 2:
                return False
            if not isinstance(proof, dict) or proof.get("facts") != pair:
                return False
            for fid, side in zip(pair, ("from", "to")):
                if not isinstance(fid, str) or fid not in seen or lookup[fid]["card_id"] != edge[side]:
                    return False
                backed.append(lookup[fid])
            if proof.get("spans") != [[[s["start"], s["end"]] for s in lookup[fid]["evidence"]] for fid in pair]:
                return False
            if "witness" in proof:
                witness = proof["witness"]
                context = proof.get("context")
                if not isinstance(context, list) or not all(
                        isinstance(r, list) and len(r) == 2 and all(type(n) is int for n in r)
                        for r in [witness, *context]):
                    return False
                bound_witnesses.add(tuple(witness))
                extra.update(tuple(r) for r in context)
        witnesses = edge.get("witnesses", [])
        if not isinstance(witnesses, list):
            return False
        required = coordinates(_evidence(backed))
        for w in witnesses:
            if (not isinstance(w, dict) or not isinstance(w.get("quote"), str)
                    or type(w.get("start")) is not int or type(w.get("end")) is not int
                    or not all(labels.get(edge[k]) and labels[edge[k]] in w["quote"] for k in ("from", "to"))):
                return False
            required.update(coordinates([w]))
        if bound_witnesses != {(w["start"], w["end"]) for w in witnesses}:
            return False
        contexts = {(s["start"], s["end"], s["quote"]) for s in edge["evidence"]
                    if s.get("context_only") and (s["start"], s["end"]) in extra}
        if {(a, b) for a, b, _ in contexts} != extra:
            return False
        if coordinates(edge["evidence"]) != required | contexts or any(not s.get("valid", True) for s in edge["evidence"]):
            return False
    return True
