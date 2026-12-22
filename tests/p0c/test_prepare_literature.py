import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tests.p0c import prepare_literature as subject


class PrepareLiteratureTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.out = self.root / "out"
        self.manifest = self.root / "manifest.json"
        self.chapter = "合成章节".encode("utf-8")
        self.rows = [
            {
                "id": doc_id,
                "url": f"https://raw.githubusercontent.com/owner/repo/{'0' * 40}/{doc_id}.json",
                "chars": len(self.chapter.decode("utf-8")),
                "sha256": hashlib.sha256(self.chapter).hexdigest(),
            }
            for prefix in ("A", "N")
            for index in range(1, 7)
            for doc_id in [f"{prefix}{index:02d}"]
        ]
        self.enterContext(patch.object(subject, "MANIFEST", self.manifest))
        self.enterContext(patch.object(subject, "USER_DATA", self.root / "data"))
        self.download = self.enterContext(
            patch.object(subject, "download", return_value=self.chapter)
        )
        self.enterContext(patch("sys.stdout", new_callable=io.StringIO))

    def prepare(self, out=None):
        self.manifest.write_text(json.dumps(self.rows), encoding="utf-8")
        subject.prepare(self.out if out is None else out)

    def test_writes_missing_chapters_and_reuses_them_offline(self):
        self.prepare()
        self.assertEqual(self.download.call_count, 12)
        self.assertEqual(
            {path.name: path.read_bytes() for path in self.out.iterdir()},
            {f"{row['id']}.txt": self.chapter for row in self.rows},
        )

        self.download.reset_mock()
        self.prepare()
        self.download.assert_not_called()

    def test_preserves_invalid_existing_chapter(self):
        self.out.mkdir()
        chapter = self.out / "A01.txt"
        chapter.write_bytes(b"other text")

        with self.assertRaisesRegex(ValueError, "differs from the frozen chapter"):
            self.prepare()

        self.download.assert_not_called()
        self.assertEqual(chapter.read_bytes(), b"other text")

    def test_rejects_duplicate_or_missing_ids_before_download(self):
        self.rows[-1] = self.rows[0]

        with self.assertRaisesRegex(ValueError, "Expected one entry each"):
            self.prepare()

        self.download.assert_not_called()
        self.assertFalse(self.out.exists())

    def test_rejects_unpinned_url_before_download(self):
        self.rows[-1]["url"] = "https://raw.githubusercontent.com/owner/repo/main/chapter.json"

        with self.assertRaisesRegex(ValueError, "expected a pinned"):
            self.prepare()

        self.download.assert_not_called()
        self.assertFalse(self.out.exists())

    def test_rejects_output_under_user_data(self):
        out = self.root / "data" / "sources"

        with self.assertRaisesRegex(ValueError, "outside the user data tree"):
            self.prepare(out)

        self.download.assert_not_called()
        self.assertFalse(out.exists())

    def test_concurrent_writer_cannot_be_overwritten(self):
        publish = subject.os.link

        def competing_publish(staged, target):
            self.assertEqual(staged.read_bytes(), self.chapter)
            self.assertFalse(target.exists())
            target.write_bytes(b"other writer")
            return publish(staged, target)

        with patch.object(subject.os, "link", side_effect=competing_publish):
            with self.assertRaises(FileExistsError):
                self.prepare()

        self.assertEqual(
            {path.name: path.read_bytes() for path in self.out.iterdir()},
            {"A01.txt": b"other writer"},
        )


if __name__ == "__main__":
    unittest.main()
