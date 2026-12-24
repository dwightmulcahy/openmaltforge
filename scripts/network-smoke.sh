#!/bin/sh
# Only run after the disposable persistence fixture, never against user data.
set -eu
: "${RUNNER_TEMP:?Requires the isolated CI workspace}"
: "${OMF_PDF_SOCKET_DIR:?Requires the renderer from the PDF smoke test}"
work=$(mktemp -d "$RUNNER_TEMP/omf-network.XXXXXX")
trap 'rm -rf "$work"' EXIT
export OPENMALTFORGE_NETWORK_HOSTS=brew.example
export OPENMALTFORGE_NETWORK_USERNAME=operator
export OMF_NETWORK_PASSWORD_FILE="$work/password"
openssl rand -hex 32 > "$OMF_NETWORK_PASSWORD_FILE"
# Only the temporary directory owner and the container need this secret.
sudo chgrp 100 "$OMF_NETWORK_PASSWORD_FILE"
chmod 0640 "$OMF_NETWORK_PASSWORD_FILE"
printf 'user = "operator:%s"\n' "$(cat "$OMF_NETWORK_PASSWORD_FILE")" > "$work/client"
export COMPOSE_FILE=compose.yaml:compose.pdf.yaml:compose.network.yaml
docker compose -f compose.yaml -f compose.qnap.yaml -f compose.pdf.yaml -f compose.network.yaml config -q
docker compose up -d --force-recreate --wait --wait-timeout 120
base=http://127.0.0.1:8890
request() {
    expected=$1
    host=$2
    endpoint=$3
    shift 3
    status=$(curl --max-time 15 -sS -o "$work/body" -w '%{http_code}' -H "Host: $host" "$@" "$base$endpoint")
    if [ "$status" != "$expected" ]; then
        echo "$endpoint returned $status, expected $expected" >&2
        exit 1
    fi
}
request 403 invalid.example /api/info
request 401 brew.example /admin
request 401 brew.example /api/admin/logs
request 401 brew.example /api/etat -u operator:incorrect
request 403 brew.example /api/bye --config "$work/client"
request 403 brew.example /api/mail --config "$work/client"
request 200 brew.example /api/etat --config "$work/client"
python3 -c 'import json,sys; assert json.load(sys.stdin)["kv"]["recipe"]["name"] == "Persistence smoke IPA"' < "$work/body"
request 200 brew.example /admin --config "$work/client"
grep -q 'OpenMaltForge Diagnostics' "$work/body"
request 200 brew.example /api/admin/logs --config "$work/client"
python3 -c 'import json,sys; data=json.load(sys.stdin); assert data["pdf_renderer_configured"] and data["version"] and isinstance(data["events"], list)' < "$work/body"
if grep -Fq -f "$OMF_NETWORK_PASSWORD_FILE" "$work/body"; then
    echo "Diagnostics leaked a credential" >&2
    exit 1
fi
echo "Authenticated Compose access, diagnostics and persistent data verified"
