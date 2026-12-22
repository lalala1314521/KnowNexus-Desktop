"""Isolated cross-document recall stress case with deterministic distractors."""
import argparse
import json
import os
from pathlib import Path
import sys
import tempfile
import time


LABELS = (
    ("公共图书馆", "公共图书馆服务网络", "公共交通"),
    ("教育机构", "学校及其他教育机构", "教育新闻"),
    ("气象探测", "气象探测设施", "气象随笔"),
    ("旅游经营者", "旅游经营者监管", "旅游照片"),
    ("车站送别", "车站送别场景", "车站设计"),
)


def measure(populated=False):
    from app.config import config
    from app.memory.database import get_connection, init_db
    from app.memory.repos import concept_repo, graph_repo
    from app.services import concept_alignment as ca

    init_db()
    config.MAX_CONCEPT_LINKS_PER_GRAPH = len(LABELS)
    graphs = {name: graph_repo.create_graph(name) for name in ("source", "older", "recent")}
    bindings = []
    for index, triple in enumerate(LABELS):
        for name, label in zip(graphs, triple, strict=True):
            node = graph_repo.add_node(graphs[name], label)
            concept = concept_repo.create_concept(label, concept_id=f"{name}-{index}")
            bindings.append((concept, node))
    conn = get_connection()
    try:
        conn.executemany("UPDATE graph_nodes SET concept_id=? WHERE id=?", bindings)
        conn.executemany("INSERT INTO knowledge_graphs(id,title,graph_type,updated_at) VALUES (?,?,'markdown',?)",
                         [(f"gap-{i}", f"中间图{i}", "2020-01-01") for i in range(501)])
        if populated:
            rows = [(f"noise-{i}", f"无关材料项目{i}") for i in range(501)]
            conn.executemany("INSERT INTO concepts(id,canonical_label,summary,mention_count) VALUES (?,?,'',1)",
                             rows)
            conn.executemany("INSERT INTO graph_nodes(id,graph_id,label,concept_id) VALUES (?,?,?,?)",
                             [(cid, f"gap-{i}", label, cid) for i, (cid, label) in enumerate(rows)])
        conn.execute("UPDATE knowledge_graphs SET updated_at='2000-01-01' WHERE id=?", (graphs["older"],))
        conn.commit()
    finally:
        conn.close()
    aligned = graph_repo.get_nodes(graphs["source"])
    start = time.monotonic()
    batch = ca.prepare_concept_link_candidates(graphs["source"], aligned)
    elapsed = time.monotonic() - start
    expected = {(a, b) for a, b, _ in LABELS}
    selected = [(x["from_label"], x["to_label"]) for x in batch["candidates"]]
    result = ca.apply_concept_link_candidates(batch)
    assert result["created_count"] == len(selected)
    assert ca.apply_concept_link_candidates(batch)["created_count"] == 0

    def count_visible():
        conn = get_connection()
        try:
            return conn.execute("SELECT count(*) FROM galaxy_current_links WHERE status='pending'").fetchone()[0]
        finally:
            conn.close()

    visible = count_visible()
    graph_repo.archive_graph(graphs["older"])
    return dict(selected=selected, hits=len(expected.intersection(selected)), total=len(expected),
                seconds=round(elapsed, 4), visible_pending=visible, after_archive=count_visible())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--populated", action="store_true")
    args = parser.parse_args()
    sys.path.insert(0, str(args.app_root.resolve()))
    with tempfile.TemporaryDirectory(prefix="kn-galaxy-holdout-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")
        print(json.dumps(measure(args.populated), ensure_ascii=False))
