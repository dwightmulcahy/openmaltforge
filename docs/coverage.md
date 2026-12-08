# Coverage baseline

The inherited Go coverage previously reported on Linux was 66.9% overall (db 58.7%, server 80.4%, store 84.5%; desktop and command 0%). These are historical measurements, not a fresh baseline for this PR. CI uploads Go statement profiles per OS. Browser CI now collects V8 source-range coverage across the existing Chromium scenarios and uploads `js-coverage.json`. The metric is covered UTF-16 source offsets divided by total source offsets; it is not comparable to Go statement coverage. Generated catalogs, seeds and logos are excluded. No JavaScript percentage is claimed until CI runs successfully.

Run locally with `OMF_JS_COVERAGE=js-coverage.json node dev/tests/e2e.js`. The next coverage step is a changed-code gate with tests and a documented denominator; this PR intentionally does not enforce an unvalidated threshold.
