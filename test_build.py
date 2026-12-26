import csv
import sqlite3
import tempfile
import unittest
from pathlib import Path
from build import ROOT, build, report


class WorkforceTests(unittest.TestCase):
    def setUp(self):
        self.source = ROOT / "demo.csv"
        self.rows = report(self.source)

    def test_grid_and_headcount_bridge(self):
        self.assertEqual(len({(r["month"], r["department"]) for r in self.rows}), 72)
        for r in self.rows:
            self.assertEqual(r["difference"], 0)
            self.assertEqual(
                r["closing"],
                r["opening"] + r["hires"] - r["separations"] + r["inbound"] - r["outbound"],
            )
        self.assertEqual(sum(r["closing"] for r in self.rows), 2496)

    def test_internal_mobility_is_not_attrition(self):
        for month in {r["month"] for r in self.rows}:
            group = [r for r in self.rows if r["month"] == month]
            self.assertEqual(sum(r["inbound"] for r in group), sum(r["outbound"] for r in group))
        self.assertEqual(
            [sum(r[k] for r in self.rows) for k in ("hires", "separations", "inbound")],
            [48, 24, 24],
        )

    def test_december_and_turnover(self):
        dec = [r for r in self.rows if r["month"] == "2025-12"]
        self.assertEqual(sum(r["closing"] for r in dec), 216)
        self.assertEqual(sum(r["fte"] for r in dec), 191.75)
        finance = next(r for r in dec if r["department"] == "Finance")
        self.assertAlmostEqual(finance["turnover_pct"], round(100 / 32.5, 2))

    def test_portable_export_and_bad_grain(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)
            build(self.source, out)
            with (out / "monthly.csv").open() as f:
                self.assertEqual(len(list(csv.DictReader(f))), 72)
            self.assertNotIn("/*DATA*/", (out / "index.html").read_text())
            lines = self.source.read_text().splitlines()
            bad = out / "invalid.csv"
            bad.write_text("\n".join(lines + [lines[-1]]))
            with self.assertRaises(sqlite3.IntegrityError):
                report(bad)
            bad.write_text("\n".join(line for line in lines if not line.startswith("2024-12")))
            with self.assertRaises(ValueError):
                report(bad)
