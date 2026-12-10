#!/bin/sh
# Destructive fixture: use ONLY with a disposable CI Compose volume.
set -eu
base=http://127.0.0.1:8765
inside() { docker compose exec -T openmaltforge "$@"; }
# Check sandbox availability using the same unprivileged container identity.
inside sh -c 'printf "User namespace limit: "; cat /proc/sys/user/max_user_namespaces; printf "Process restrictions:\n"; grep -E "^(NoNewPrivs|Seccomp|CapEff):" /proc/self/status; printf "Sandbox helper:\n"; ls -l /usr/lib/chromium/chrome-sandbox 2>/dev/null || true; printf "User namespace probe:\n"; if command -v unshare >/dev/null; then unshare -Ur true || true; else echo "unshare unavailable"; fi'
# Assert that the application container retains its mandatory restrictions.
inside sh -ec 'test "$(id -u)" = 1000; grep -Eq "^NoNewPrivs:[[:space:]]+1$" /proc/self/status; grep -Eq "^CapEff:[[:space:]]+0+$" /proc/self/status; grep -Eq "^Seccomp:[[:space:]]+2$" /proc/self/status'
test "$(docker inspect --format '{{.HostConfig.ReadonlyRootfs}}' "$(docker compose ps -q openmaltforge)")" = true
# Store an identifiable fixture through the production API, then recreate the container.
inside curl -fsS -X PUT -H 'X-OpenMaltForge: 1' -H 'Content-Type: application/json' --data-binary '{"malts":[{"name":"Pilsen","ebc":3.5}],"kv":{"equip":{"vol":31},"recipe":{"name":"Persistence smoke IPA"}}}' "$base/api/etat"
inside curl -fsS "$base/api/etat" > /tmp/omf-before.json
docker compose up -d --force-recreate --wait --wait-timeout 120
inside curl -fsS "$base/api/etat" > /tmp/omf-after.json
python3 - <<'PY'
import json
with open('/tmp/omf-before.json') as f:
    before = json.load(f)
with open('/tmp/omf-after.json') as f:
    after = json.load(f)
assert before == after, 'State changed after container recreation'
assert after['kv']['recipe']['name'] == 'Persistence smoke IPA'
assert after['kv']['equip']['vol'] == 31
print('Persistent recipe state verified')
PY

# The hardened application container calls the isolated worker over its read-only socket mount.
inside curl -sS --fail-with-body --max-time 90 -H 'X-OpenMaltForge: 1' -H 'Content-Type: text/html' --data-binary '<!doctype html><meta charset="utf-8"><h1>OpenMaltForge smoke recipe</h1>' "$base/api/pdf" > /tmp/omf-smoke.pdf || { cat /tmp/omf-smoke.pdf >&2; exit 1; }
test "$(head -c 5 /tmp/omf-smoke.pdf)" = '%PDF-'
test "$(wc -c < /tmp/omf-smoke.pdf)" -gt 100
echo 'PDF signature verified'
# Verify the published host port as well, without exposing Chromium's debug endpoint.
curl -fsS --max-time 90 -H 'X-OpenMaltForge: 1' -H 'Content-Type: text/html' --data-binary '<!doctype html><h1>External port smoke</h1>' http://127.0.0.1:8890/api/pdf > /tmp/omf-host.pdf
test "$(head -c 5 /tmp/omf-host.pdf)" = '%PDF-'
