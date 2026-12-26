# University Workforce Analytics Dashboard

A self-contained HR report built with Python, SQL and JavaScript. The question behind the report is whether growth reflects hiring or movement between departments. In this synthetic 2025 cohort, 48 hires and 24 separations took university headcount from 192 to 216. Another 24 employees changed departments without changing campus headcount.

![Workforce dashboard showing the December reconciliation](preview.png)

## Run

Use Python 3.9+ with SQLite. The included `demo.csv` is the unmodified export from the [HR warehouse](https://github.com/rithwik-d/hr-data-warehouse).

```sh
python3 build.py
python3 -m unittest -v
```

Open **build/index.html** in a modern browser. No server, CDN or external runtime is required. For a new run from sibling checkouts:

```sh
python3 ../hr-data-warehouse/pipeline.py
python3 build.py --source ../hr-data-warehouse/build/snapshots.csv --out build
```

## Read the report

Select a department and an ending month. The cards and reconciliation show that month. The trend, balance count and CSV export cover January through that month. The trend selector switches between headcount, FTE and turnover. The full set of 72 department-months is also written to **build/monthly.csv**.

[SQL](report.sql) compares consecutive month-ends using employee IDs, then joins two department-level aggregates. The December 2024 baseline prevents January hires from including existing staff. Missing periods and duplicate employee-months fail the build.

| Measure | Definition |
|---|---|
| Headcount / FTE | Employees present at month-end / sum of their appointment fractions |
| Hires / separations | Present only at current / previous month-end |
| Transfers in / out | Present at both month-ends in different departments |
| Turnover | Separations divided by average opening and closing headcount, expressed as a percentage. Undefined for zero exposure. |
| Gap | Closing minus (opening + hires − separations + transfers in − transfers out) |

The campus rate is recomputed from totals. In August, four separations exceeded two hires, reducing headcount from 213 to 211. The month-end method misses short appointments between snapshots and treats re-entry after a gap as a hire. All data is fictional.

The Python suite checks the reporting grain, movements, reconciliation, turnover and exports. GitHub Actions also exercises the filters, download and mobile layout in Chromium using [browser.cjs](browser.cjs).
