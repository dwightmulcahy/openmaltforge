#!/usr/bin/env bash
# Wait until every named check run has succeeded on a commit.
# Usage: wait_for_checks.sh COMMIT CHECK...
# A pending or not-yet-registered check is polled; a check whose runs all
# finished without success fails immediately.
set -euo pipefail
commit="$1"
shift
deadline=$((SECONDS + ${CHECK_TIMEOUT:-2400}))
while :; do
  runs="$(gh api --paginate "repos/$GITHUB_REPOSITORY/commits/$commit/check-runs?per_page=100&filter=latest" --jq '.check_runs[] | [.name,.status,.conclusion] | @tsv')"
  pending=()
  for check in "$@"; do
    state="$(awk -F '\t' -v name="$check" '
      $1==name && $2!="completed" {wait=1}
      $1==name && $2=="completed" && $3=="success" {ok=1}
      $1==name {seen=1}
      END {print ok ? "ok" : (wait || !seen) ? "pending" : "failed"}' <<< "$runs")"
    case "$state" in
      failed) echo "::error::Check did not succeed: $check"; exit 1 ;;
      pending) pending+=("$check") ;;
    esac
  done
  if [ "${#pending[@]}" -eq 0 ]; then echo "All required checks succeeded"; exit 0; fi
  if [ "$SECONDS" -ge "$deadline" ]; then
    printf '::error::Timed out waiting for check: %s\n' "${pending[@]}"
    exit 1
  fi
  printf 'Waiting for check: %s\n' "${pending[@]}"
  sleep "${CHECK_INTERVAL:-20}"
done
