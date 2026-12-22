import json
import tempfile
import unittest
from pathlib import Path

from .billing import FLASH, report


class BillingTests(unittest.TestCase):
    def test_includes_prior_charges_and_unsettled_reserves(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)
            ledger = out / "spend.jsonl"
            entries = [("reserve", 500), ("settle", -420), ("reserve", 200), ("settle", -164), ("reserve", 100)]
            ledger.write_text("\n".join(json.dumps(dict(event=k, micro_yuan=v)) for k, v in entries), "utf8")
            page = out / "blind" / "doc"
            page.mkdir(parents=True)
            call = dict(prompt=10, completion=2, cap=50, model=FLASH, seconds=1, cached=3)
            (page / "item.json").write_text(json.dumps({"calls": [call]}), "utf8")
            r = report(out)
            self.assertEqual(r["tasks"]["blind"]["peak_micro_yuan"], 36)
            self.assertEqual(r["outside_completed_micro_yuan"], 180)
            self.assertEqual((r["reservations"], r["settlements"]), (3, 2))
            self.assertEqual(r["high_water_micro_yuan"], 500)
            ledger.write_text(json.dumps(dict(event="reserve", micro_yuan=10_000_001)), "utf8")
            with self.assertRaises(ValueError):
                report(out)
