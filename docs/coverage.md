# Coverage baseline

The inherited Go coverage previously reported on Linux was 66.9% overall (db 58.7%, server 80.4%, store 84.5%; desktop and command 0%). These are historical measurements, not a fresh baseline for this PR. CI uploads Go statement profiles per OS. Browser CI now collects V8 source-range coverage across the existing Chromium scenarios and uploads `js-coverage.json`. The metric is covered UTF-16 source offsets divided by total source offsets; it is not comparable to Go statement coverage. Generated catalogs, seeds and logos are excluded. The measured browser baseline is recorded below.

Run locally with `OMF_JS_COVERAGE=js-coverage.json node dev/tests/e2e.js`. Pull requests now enforce 90% on measurable changed code.

## Changed-code gate

Measured browser baseline: 76.62% (468933/611998 UTF-16 offsets; 395/395 browser tests passed). Go uses statement-weighted blocks intersecting added or modified lines. JavaScript uses nonblank changed-line source offsets (trimmed at both ends), intersected with merged executed V8 ranges. These are approximations, not branch coverage. Go code outside instrumented blocks and JS files absent from the report are not measured; no measurable changes are reported explicitly. Deletions are not counted. The gate runs on Linux, comparing the PR base SHA to HEAD; a separate overall check includes inherited code. Run the helper tests with `python3 -m unittest discover -s scripts -p test_changed_coverage.py`.

Routine PR and main CI use Linux. Native macOS and Windows Go validation runs on version tags or manual CI dispatch with `desktop: true`. Docker architecture validation remains independent. Desktop release publishing must wait for native checks in the release workflow.

## Overall coverage gates

Linux CI requires at least 90% for each metric independently. Go counts covered statements. Browser JavaScript counts UTF-16 source offsets from merged V8 execution ranges. This JavaScript metric is a proxy for execution, not statement or branch coverage. Each explicit reload snapshots the outgoing page before the next document loads. Overlapping ranges are counted only once. Unvisited files remain in the denominator. Generated data exclusions are unchanged.

After generating the profiles, run these checks from the repository root.

```sh
python3 scripts/overall_coverage.py --go coverage.out
python3 scripts/overall_coverage.py --js js-coverage.json
python3 -m unittest discover -s scripts -p 'test_*coverage.py'
node --test dev/tests/coverage.test.js
```

Thresholds use exact counts before rounding. Reports must include measurable code. Native platform coverage is reported separately.
