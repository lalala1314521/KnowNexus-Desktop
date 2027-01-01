"""Project source-backed reading facts onto reviewable document-local concept cards."""

from collections import defaultdict
import re

from app.services import jobs
from app.services.concept_alignment import compare_mentions
from app.services.knowledge_contract import grounded_subjects, mention_pattern


def _evidence(members):
    spans = {(s["start"], s["end"]): s for n in members for s in n["evidence"]}
    return [spans[key] for key in sorted(spans)]


def _note(members):
    if len(members) == 1:
        return members[0]["note"]
    return "\n".join(f"• {n['note']}" for n in members)


def phrase_flags(name):
    """Fold title/sentence case in prose, preserving acronyms and code identifiers."""
    if (isinstance(name, str) and len(name) >= 4
            and re.fullmatch(r"[A-Za-z]+(?:[ -][A-Za-z]+)*", name)
            and all(w.islower() or w.istitle() for w in re.split(r"[ -]", name))):
        return re.IGNORECASE
    return 0


def grounded_focus(point, spans):
    """A discriminator within one named subject, never an alias or a global concept."""
    ref = point.get("focus")
    if not isinstance(ref, dict) or len(grounded_subjects(point, spans)) != 1:
        return ""
    a, b, value = ref.get("start"), ref.get("end"), ref.get("text")
    name = point["label"]
    note = point.get("note") or point.get("text") or ""
    if (type(a) is not int or type(b) is not int or not isinstance(value, str)
            or not 2 <= len(value) <= 32 or not re.search(r"[^\W\d_]", value)
            or value.casefold() in name.casefold() or name.casefold() in value.casefold()):
        return ""
    in_note = bool(re.search(mention_pattern(value), note, phrase_flags(value)))
    owner = point["subjects"][0]
    for s in spans:
        if (s.get("valid", True) and not s.get("context_only")
                and s["start"] <= owner["start"] < owner["end"] <= s["end"]
                and s["start"] <= a < b <= s["end"]
                and (b <= owner["start"] or a >= owner["end"])
                and b - a == len(value)
                and re.compile(mention_pattern(value)).match(s["quote"], a-s["start"])):
            # A translated sentence may mention multiple metrics. The exact
            # discriminator must survive in the claim as well as the quote.
            return value if in_note else ""
    return ""


def distinct_focus(x, y):
    """Require separately locatable statements, not two names for a single span."""
    if x["label"] != y["label"] or x["note"].strip() == y["note"].strip():
        return False
    left, right = (grounded_focus(n, n["evidence"]).casefold() for n in (x, y))
    return (left not in right and right not in left
            and all(a["end"] <= b["start"] or b["end"] <= a["start"]
                    for a in x["evidence"] if not a.get("context_only")
                    for b in y["evidence"] if not b.get("context_only")))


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
    return _cards(groups, set()), facts


def _cards(groups, separated):
    cards = []
    for i, members in enumerate(groups.values()):
        anchor = members[0]
        card = dict(anchor, fact_ids=[n["fact_id"] for n in members],
                    order_index=i, note=_note(members), evidence=_evidence(members))
        card.pop("fact_id")
        card.pop("card_ref", None)
        card.pop("focus", None)
        if anchor["id"] in separated:
            card["label"] += " · " + grounded_focus(anchor, anchor["evidence"])
            card["fact_detail"] = True
        cards.append(card)
    return cards


def separate_proven(cards, facts, generated):
    """Only a proven internal relation may split a card. Rebind every incident fact."""
    by_id = {n["id"]: n for n in facts}
    separated = set()
    for e in generated["relations"]:
        if e.get("relation_level") == "concept":
            continue
        x, y = by_id[e["from"]], by_id[e["to"]]
        if (x["card_ref"] == y["card_ref"] and e.get("joint_quotes")
                and distinct_focus(x, y)):
            separated.update((x["id"], y["id"]))
    if not separated:
        return cards, facts
    groups = defaultdict(list)
    for n in facts:
        groups[(n["card_ref"], n["id"] if n["id"] in separated else None)].append(n)
    owners = {n["id"]: members[0]["id"] for members in groups.values() for n in members}
    return _cards(groups, separated), [dict(n, card_ref=owners[n["id"]]) for n in facts]


def project(facts, generated):
    """Remap only proven fact pairs. Collapse repeated support and withhold opposing directions."""
    from app.services.relation_claim_pipeline import _stable_relation_id

    by_id = {n["id"]: n for n in facts}
    groups = defaultdict(list)
    dropped = {}
    for edge in generated["relations"]:
        if edge.get("relation_level") == "concept":
            # A split owner can no longer be represented by its former card id.
            if any({by_id[i]["card_ref"] for i in members} != {edge[side]}
                   for members, side in zip(edge["members"], ("from", "to"), strict=True)):
                dropped[edge["id"]] = "split_owner"
                continue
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
        specific = [row for row in rows if row[0].get("relation_level") != "concept"]
        if not specific:
            # A direct source assertion between owners does not certify a
            # statement about any of their individual facts.
            first, x, y = rows[0]
            if kind == "contrast":
                x, y = lo, hi
            key = _stable_relation_id(x, y, kind, first["claim"])
            mapped.update((e["id"], key) for e, _, _ in rows)
            relations.append({"id": key, "from": x, "to": y, "relation_type": kind,
                              "directed": kind != "contrast", "review_status": "pending",
                              "claim": first["claim"], "relation_level": "concept",
                              "fact_pairs": [], "fact_proofs": [],
                              "witnesses": [e["witness"] for e, _, _ in rows],
                              "evidence": _evidence([e for e, _, _ in rows])})
            continue
        dropped.update((e["id"], "covered_by_fact") for e, _, _ in rows
                       if e.get("relation_level") == "concept")
        rows = specific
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
            if edge.get("joint_quotes"):
                quotes = edge["joint_quotes"]
                binding["joint_quotes"] = quotes if a == x else quotes[::-1]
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
        merged.pop("joint_quotes", None)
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
    if edge.get("relation_level") == "concept":
        return [dict(span, relation_level="concept") for span in evidence]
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
            if "focus" in p and not grounded_focus(p, p["evidence"]):
                return False
            if n.get("fact_detail"):
                focus = grounded_focus(p, p["evidence"])
                if len(ids) != 1 or not focus or n["label"] != p["label"] + " · " + focus:
                    return False
            elif p.get("subjects") and n["label"] != p.get("label"):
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

    grouped = {n["id"] for n in nodes if len(n["fact_ids"]) > 1}
    by_node = {n["id"]: n for n in nodes}
    details = {n["id"] for n in nodes if n.get("fact_detail")}
    labels = {n["id"]: lookup[n["fact_ids"][0]]["label"] if n["id"] in details else n["label"]
              for n in nodes}
    proven_details = set()
    for edge in contract.get("relations", []):
        pairs = edge.get("fact_pairs")
        if not isinstance(pairs, list) or edge["from"] == edge["to"]:
            return False
        if edge.get("relation_level") == "concept":
            endpoints = (edge["from"], edge["to"])
            if (pairs or edge.get("fact_proofs") != [] or not edge.get("witnesses")
                    or not grouped.intersection(endpoints)
                    or any(side in details or side not in labels for side in endpoints)
                    or labels[endpoints[0]] == labels[endpoints[1]]):
                return False
            evidence = edge.get("evidence", [])
            witnesses = edge["witnesses"]
            if (not isinstance(witnesses, list) or not isinstance(evidence, list)
                    or any(not isinstance(w, dict) or not isinstance(w.get("quote"), str)
                           or not w.get("valid", True) or w.get("fact_refs")
                           or type(w.get("start")) is not int or type(w.get("end")) is not int
                           for w in [*witnesses, *evidence])):
                return False
            if (coordinates(witnesses) != coordinates(s for s in evidence if not s.get("context_only"))
                    or edge.get("claim") not in {w["quote"] for w in witnesses}):
                return False
            for w in witnesses:
                if any(w["start"] < s["end"] and s["start"] < w["end"]
                       for side in endpoints for s in by_node[side]["evidence"] if not s.get("context_only")):
                    return False
                if w.get("context_only") or not all(
                    re.search(mention_pattern(labels[edge[side]]), w["quote"], phrase_flags(labels[edge[side]]))
                    for side in ("from", "to")
                ):
                    return False
            continue
        if not pairs:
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
            same_owner = labels[edge["from"]] == labels[edge["to"]]
            if same_owner and "joint_quotes" not in proof:
                return False
            if "joint_quotes" in proof:
                quotes = proof["joint_quotes"]
                if not isinstance(quotes, list) or len(quotes) != 2:
                    return False
                for fid, q in zip(pair, quotes):
                    p = lookup[fid]
                    if (not isinstance(q, str) or not q or not re.search(mention_pattern(p.get("label")), q)
                            or not any(q in s["quote"] for s in p["evidence"] if not s.get("context_only"))):
                        return False
                if same_owner:
                    ends = [dict(lookup[fid], note=lookup[fid]["text"]) for fid in pair]
                    if (not distinct_focus(*ends)
                            or any(p["card_id"] not in details or not re.search(mention_pattern(p["focus"]["text"]), q)
                                   for p, q in zip(ends, quotes))):
                        return False
                    proven_details.update(p["card_id"] for p in ends)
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
                    or not all(
                        (lbl := labels.get(edge[k]))
                        and re.search(
                            mention_pattern(lbl),
                            w["quote"],
                            phrase_flags(lbl),
                        )
                        for k in ("from", "to")
                    )):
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
    return proven_details == details
