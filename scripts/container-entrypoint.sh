#!/bin/sh
set -eu
# Chromium needs writable runtime and cache directories under a read-only root.
export XDG_RUNTIME_DIR=/tmp/omf-runtime XDG_CACHE_HOME=/tmp/omf-cache XDG_CONFIG_HOME=/tmp/omf-config
mkdir -p "$XDG_RUNTIME_DIR" "$XDG_CACHE_HOME" "$XDG_CONFIG_HOME"
chmod 700 "$XDG_RUNTIME_DIR"
# Keep the upstream local-only Host guard intact. Only expose via host loopback.
openmaltforge --no-browser --port 8765 --dossier /data &
app=$!
proxy=""
cleanup() {
    if [ -n "$proxy" ]; then kill "$proxy" 2>/dev/null || true; fi
    kill "$app" 2>/dev/null || true
    wait "$app" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 0' TERM INT
i=0
until curl -fsS http://127.0.0.1:8765/api/ping >/dev/null; do
    kill -0 "$app" || exit 1
    i=$((i+1))
    [ "$i" -lt 30 ] || exit 1
    sleep 1
done
socat TCP-LISTEN:8080,reuseaddr,fork TCP:127.0.0.1:8765 &
proxy=$!
while kill -0 "$app" 2>/dev/null && kill -0 "$proxy" 2>/dev/null; do sleep 1; done
exit 1
