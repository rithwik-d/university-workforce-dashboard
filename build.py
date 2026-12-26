"""Build portable reports. The resulting HTML works offline without a web server."""

import argparse
import csv
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def report(source):
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    try:
        db.executescript(
            """
        CREATE TABLE department(dept TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL);
        CREATE TABLE snapshot(month TEXT, employee TEXT, dept TEXT, fte REAL CHECK(fte>0 AND fte<=1),
                              PRIMARY KEY(month,employee));
        """
        )
        with source.open(encoding="utf-8-sig", newline="") as f:
            rows = csv.reader(f)
            if next(rows, None) != ["month", "employee", "dept", "name", "fte"]:
                raise ValueError("Expected a warehouse snapshot export")
            names = {}
            for month, employee, dept, name, fte in rows:
                if (
                    not all(x.strip() for x in (employee, dept, name))
                    or names.setdefault(dept, name) != name
                ):
                    raise ValueError("Invalid employee or department mapping")
                db.execute(
                    "INSERT INTO snapshot VALUES (?,?,?,?)", (month, employee, dept, float(fte))
                )
        db.executemany("INSERT INTO department VALUES (?,?)", names.items())
        expected = {"2024-12"} | {f"2025-{i:02}" for i in range(1, 13)}
        if {r[0] for r in db.execute("SELECT DISTINCT month FROM snapshot")} != expected:
            raise ValueError("Expected December 2024 baseline and all 12 months of 2025")
        result = [dict(r) for r in db.execute((ROOT / "report.sql").read_text())]
        if any(row["difference"] for row in result):
            raise ValueError("Headcount reconciliation failed")
        return result
    finally:
        db.close()


def build(source, out):
    data = report(source)
    out.mkdir(parents=True, exist_ok=True)
    with (out / "monthly.csv").open("w", newline="", encoding="utf8") as f:
        writer = csv.DictWriter(f, fieldnames=list(data[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(data)
    html = (ROOT / "template.html").read_text(encoding="utf8")
    html = html.replace("/*STYLE*/", (ROOT / "style.css").read_text()).replace(
        "/*APP*/", (ROOT / "app.js").read_text()
    )
    html = html.replace("/*DATA*/", json.dumps(data).replace("<", r"\u003c"))
    (out / "index.html").write_text(html, encoding="utf8")
    print(f"{len(data)} reconciled reports • {out/'index.html'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=ROOT / "demo.csv")
    parser.add_argument("--out", type=Path, default=ROOT / "build")
    args = parser.parse_args()
    build(args.source, args.out)
