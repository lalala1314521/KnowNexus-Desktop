"""本地候选依据、只读对照、增量失效与事务回滚。"""
import json
from contextlib import closing
from unittest.mock import patch

from app.memory.database import get_connection, init_db
from app.memory.repos import workspace_repo
from app.services import organization, organization_candidates as engine
from app.services.action_history import ActionConflict
from tests.test_action_proposals import ProposalFixture


class OrganizationTests(ProposalFixture):
    def sql(self, query, params=()):
        with closing(get_connection()) as conn, conn:
            return [tuple(row) for row in conn.execute(query, params)]

    def docs(self, count, body):
        with closing(get_connection()) as conn, conn:
            for i in range(count):
                key = f"extra-{i}"
                conn.execute("""INSERT INTO source_documents(id,canonical_key,current_version_id,title,source_type)
                    VALUES(?,?,?,?, 'text')""", (key, key, key, "补充材料"))
                conn.execute("""INSERT INTO source_versions(id,source_id,version_number,content_hash,parsed_content)
                    VALUES(?,?,1,?,?)""", (key, key, key, body))

    def editable(self):
        self.sql("""UPDATE source_documents SET title='星图研究 - example.org',source_type='url',
            source_name='https://example.org/a' WHERE id='doc'""")
        workspace_repo.create_space("星图研究", space_id="s")
        return {item["kind"]: item["id"] for item in organization.scan()["items"]}

    def test_incremental_resume_and_reparse(self):
        self.docs(34, "共同正文")
        result = organization.scan()
        self.assertEqual((result["processed"], result["more"], result["items"]), (32, True, []))
        init_db()
        result = organization.scan()
        self.assertEqual((result["processed"], result["more"]), (3, False))
        self.assertEqual(len(result["items"]), 33)
        with patch.object(engine, "_source_features", side_effect=AssertionError("重算未变化内容")):
            self.assertEqual(organization.scan()["items"], result["items"])
        self.sql("UPDATE source_versions SET parsed_content='正文变化' WHERE id='extra-1'")
        self.assertEqual(organization.scan()["processed"], 1)
        self.assertEqual(organization.scan()["processed"], 0)

    def test_examples_escapes_and_ambiguous_titles_are_not_links(self):
        example = "[[source:doc|文档]]"
        for text in [f"`{example}`", "\\" + example, f"示例\n~~~js\n{example}\n~~~",
                     f"> ~~~\n> {example}\n> ~~~", f"> > ~~~md\n> > {example}\n> > ~~~",
                     f"- ~~~\n  {example}\n  ~~~",
                     f"```\n{example}\n```", example + "[[source:unknown|其他]]", "《补充材料》"]:
            workspace_repo.create_standalone_note(text)
        self.docs(2, "不同文件")
        self.assertFalse([item for item in organization.scan()["items"] if item["kind"] == "link"])
        nid = workspace_repo.create_standalone_note("见 " + example)["id"]
        link = next(item for item in organization.scan()["items"] if item["kind"] == "link")
        workspace_repo.update_standalone_note(nid, content="用户已删除引用")
        with self.assertRaises(ActionConflict):
            organization.apply([link["id"]], confirmed=True)
        self.assertEqual(organization.scan()["processed"], 1)

    def test_title_reference_requires_remaining_unique_and_undo_keeps_user_text(self):
        self.docs(1, "测试")
        nid = workspace_repo.create_standalone_note("读过《补充材料》")["id"]
        key = organization.scan()["items"][0]["id"]
        self.sql("UPDATE source_documents SET title='补充材料' WHERE id='doc'")
        with self.assertRaises(ActionConflict):
            organization.apply([key], confirmed=True)
        self.sql("UPDATE source_documents SET title='文档' WHERE id='doc'")
        batch = organization.apply([key], confirmed=True)
        workspace_repo.update_standalone_note(nid, content="用户手写新内容")
        organization.undo(batch["id"], confirmed=True)
        self.assertEqual(self.sql("SELECT source_id,content FROM standalone_notes WHERE id=?", (nid,)),
                         [(None, "用户手写新内容")])

    def test_active_mentions_and_graph_tags_only(self):
        workspace_repo.create_space("数据结构", space_id="s")
        self.sql("UPDATE knowledge_graphs SET tags=? WHERE id='g'", (json.dumps(["数据结构"]),))
        for i, name in enumerate(["图遍历", "遍历算法"]):
            self.sql("INSERT INTO concepts(id,canonical_label) VALUES(?,?)", (str(i), name))
            self.sql("INSERT INTO graph_nodes(id,graph_id,concept_id,label) VALUES(?,'g',?,?)",
                     (str(i), str(i), name))
        self.sql("INSERT INTO concept_aliases(id,concept_id,alias) VALUES('a','1','图遍历')")
        self.assertEqual(organization.scan()["items"], [])
        self.sql("UPDATE knowledge_graphs SET source_version_id='v2'")
        items = {item["kind"]: item for item in organization.scan()["items"]}
        self.assertEqual(set(items), {"space", "concept"})
        self.assertEqual(items["concept"]["concept_id"], "0")
        self.assertFalse(items["concept"]["actionable"])
        with self.assertRaises(ActionConflict):
            organization.apply([item["id"] for item in items.values()], confirmed=True)
        self.assertEqual(self.sql("SELECT * FROM space_items"), [])
        self.sql("UPDATE knowledge_graphs SET archived_at='now'")
        self.assertEqual(organization.scan()["items"], [])

    def test_duplicate_review_uses_real_versions_and_cannot_mutate(self):
        self.docs(1, "新版本")
        item = organization.scan()["items"][0]
        self.assertEqual((item["kind"], item["label"], item["actionable"]), ("duplicate", "正文相同", False))
        self.assertEqual({item["version_id"], item["other_version_id"]}, {"v2", "extra-0"})
        with self.assertRaises(ActionConflict):
            organization.apply([item["id"]], confirmed=True)
        self.sql("UPDATE source_documents SET archived_at='yesterday' WHERE id='doc'")
        self.assertEqual(organization.scan()["items"], [])

    def test_full_posting_buckets_do_not_hide_a_match_in_the_overlap_prefilter(self):
        def doc(index, sample):
            return dict(id=str(index), version=str(index), title="同一标题", revision=1,
                        features={"hash": str(index), "sample": sample})

        # Saturate the 36 shared header buckets. Only 59 of 95 matching
        # shingles on the final pair can then be counted via postings.
        header = list(range(36))
        docs = [doc(i, header + list(range(1000 + i * 60, 1060 + i * 60))) for i in range(32)]
        docs.extend((doc(32, list(range(96))), doc(33, list(range(95)) + [96])))
        for reuse in (False, True):
            pairs = [(r.view["source_id"], r.view["other_id"]) for r in engine._duplicates(docs, reuse=reuse)]
            self.assertEqual(pairs, [("32", "33")])

    def test_similarity_is_advisory_and_common_buckets_are_bounded(self):
        body = " ".join(f"章节{i}描述材料的来源和判断依据" for i in range(250))
        features = [engine._source_features(body + str(i)) for i in range(45)]
        docs = [dict(id=str(i), version=str(i), title="同名文章" if i < 2 else "别名",
                     features=f, revision=1) for i, f in enumerate(features)]
        results = list(engine._duplicates(docs))
        self.assertEqual(list(engine._duplicates([docs[0], {"features": None}, *docs[1:]])), results)
        self.assertEqual(results[0].view["label"], "疑似修订版本")
        self.assertEqual(results[1].view["label"], "正文相似")
        self.assertTrue(all(not r.view["actionable"] for r in results))

    def test_commit_only_checks_selected_evidence_and_rejects_repeated_ids(self):
        ids = self.editable()
        with self.assertRaises(ActionConflict):
            organization.apply([ids["title"]] * 2, confirmed=True)
        with patch.object(engine, "_duplicates", side_effect=AssertionError("查重")), \
                patch.object(engine, "_concepts", side_effect=AssertionError("星图")):
            organization.apply([ids["title"]], confirmed=True)
        self.assertEqual(self.sql("SELECT * FROM space_items"), [])

    def test_failure_after_first_mutation_rolls_back_batch_and_all_receipts(self):
        keys = self.editable()
        original = organization._execute
        def fail(conn, proposal):
            effect = original(conn, proposal)
            if proposal.view["kind"] == "space":
                raise RuntimeError("interrupt")
            return effect
        with patch.object(organization, "_execute", side_effect=fail), self.assertRaises(RuntimeError):
            organization.apply([keys["title"], keys["space"]], confirmed=True)
        self.assertEqual(self.sql("SELECT title FROM source_documents"), [("星图研究 - example.org",)])
        self.assertEqual(self.sql("SELECT * FROM space_items"), [])
        self.assertEqual(organization.scan()["history"], [])
        batch = organization.apply(list(keys.values()), confirmed=True)
        self.sql("DELETE FROM space_items")
        with self.assertRaises(ActionConflict):
            organization.undo(batch["id"], confirmed=True)
        self.assertEqual(self.sql("SELECT title FROM source_documents"), [("星图研究",)])
        self.assertIsNone(organization.scan()["history"][0]["undone_at"])

    def test_later_assistant_receipt_blocks_removing_shared_membership(self):
        from tests.test_action_history import BUNDLE
        keys = self.editable()
        batch = organization.apply([keys["space"]], confirmed=True)
        intent = dict(BUNDLE, source_version_id="v2", graph_id="source-board:doc")
        path, ticket, _ = self.preview(intent)
        saved = self.post(path + "/confirm", dict(ticket, confirmed=True))
        with self.assertRaises(ActionConflict):
            organization.undo(batch["id"], confirmed=True)
        self.post("/" + saved["operation"]["id"] + "/undo",
                  {"confirmed": True, "thread_id": intent["thread_id"]})
        organization.undo(batch["id"], confirmed=True)
        self.assertEqual(self.sql("SELECT * FROM space_items"), [])
