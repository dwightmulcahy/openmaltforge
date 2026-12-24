# Authenticated network mode

The default desktop server and container remain loopback-only. Network mode is explicitly opt-in, headless only, and intended for a single trusted operator behind a TLS-terminating reverse proxy. It does not provide multi-user collaboration, per-user permissions, or concurrent edit conflict resolution.

Set the following environment variables before running `openmaltforge --no-browser`:

- `OPENMALTFORGE_NETWORK_MODE=1`
- `OPENMALTFORGE_NETWORK_HOSTS=brew.example.com` (comma-separated exact hostnames or IP literals; no wildcards)
- `OPENMALTFORGE_NETWORK_USERNAME=admin`
- `OPENMALTFORGE_NETWORK_PASSWORD_FILE=/absolute/path/to/password` (single line, at least 16 bytes; generate a unique strong password and restrict file access to the application identity)

In Compose use `compose.network.yaml` in addition to `compose.yaml`, and set `OMF_NETWORK_PASSWORD_FILE` to the protected host secret file. It must be readable by the application's UID/GID 1000:100. Keep the published port on loopback. Use a trusted TLS proxy that preserves the original allowed Host and never logs Authorization headers; never expose the internal HTTP listener to untrusted networks. Apply rate limiting at the TLS proxy. The application does not trust forwarded host headers or accept credentials from URLs. Invalid mode or credentials prevent startup; network mode does not fall back to a different port.

All application routes require valid Basic authentication and an allowed Host. Minimal local health probes are exempt so health checks need not expose credentials. Desktop-only actions (including sending recipes by email, whose button is hidden), database import and database switching are disabled in network mode; use an offline administrator procedure for these operations. Backup export and authenticated recipe editing remain available. Remote PDF rendering requires the isolated Unix-socket renderer (see [Docker](docker.md)); direct browser callbacks are unavailable in network mode.

The server limits request sizes and HTTP read/write/idle timeouts. This is a single-operator deployment, not an internet-facing multi-tenant server. Do not allow multiple clients to edit the same recipe simultaneously.
