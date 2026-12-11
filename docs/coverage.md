# Coverage baseline

The inherited Go coverage previously reported on Linux was 66.9% overall (db 58.7%, server 80.4%, store 84.5%; desktop and command 0%). These are historical measurements, not a fresh baseline for this PR. CI uploads Go statement profiles per OS. Browser CI now collects V8 source-range coverage across the existing Chromium scenarios and uploads `js-coverage.json`. The metric is covered UTF-16 source offsets divided by total source offsets; it is not comparable to Go statement coverage. Generated catalogs, seeds and logos are excluded. The measured browser baseline is recorded below.

Run locally with `OMF_JS_COVERAGE=js-coverage.json node dev/tests/e2e.js`. Pull requests now enforce 90% on measurable changed code.

## Changed-code gate

Measured browser baseline: 76.62% (468933/611998 UTF-16 offsets; 395/395 browser tests passed). Go uses statement-weighted blocks intersecting added or modified lines. JavaScript uses nonblank changed-line source offsets (trimmed at both ends), intersected with merged executed V8 ranges. These are approximations, not branch coverage. Go code outside instrumented blocks and JS files absent from the report are not measured; no measurable changes are reported explicitly. Deletions are not counted. The gate runs on Linux, comparing the PR base SHA to HEAD; existing inherited coverage is not subject to a blanket 90% gate. Run the helper tests with `python3 -m unittest discover -s scripts -p test_changed_coverage.py`.

Routine PR and main CI use Linux. Native macOS and Windows Go validation runs on version tags or manual CI dispatch with `desktop: true`. Docker architecture validation remains independent. Desktop release publishing must wait for native checks in the release workflow.

## Overall coverage target

The minimum overall coverage target is 90% separately for first-party Go statements and first-party JavaScript executable code. The changed-code gate is enforced immediately at 90%. Overall coverage remains measured and reported while tests are expanded to reach the target; hard overall gates will be enabled after the respective metrics reach 90%. JavaScript source-range coverage is transitional and must not be presented as executable statement coverage. Native platform coverage is reported separately where applicable. Do not exclude first-party executable code solely to reach the target.

## Proposed overall coverage gate (90%)

The CI workflow on this branch proposes requiring at least 90% independently for overall Linux Go statements and JavaScript V8 UTF-16 source ranges. These are distinct metrics; JavaScript source-range coverage is not statement or branch coverage. The gate uses exact integer comparisons (no rounding up), rejects missing/malformed data, includes zero-hit files and preserves existing changed-code checks and coverage artifacts. The existing data-only JavaScript exclusions are unchanged. Run `python3 scripts/overall_coverage.py --go coverage.out` and `python3 scripts/overall_coverage.py --js js-coverage.json` from the repository root. Do not merge this gate until the full suites actually satisfy both thresholds. Add genuine behavioral coverage rather than new exclusions or artificial execution.
