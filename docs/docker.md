# Experimental single-user Docker deployment

Build and start with `docker compose up -d --build`. Open http://localhost:8890 on the Docker host.

For QNAP, create /share/Data/config/openmaltforge and grant UID 1000/GID 100 write access, then run `docker compose -f compose.yaml -f compose.qnap.yaml up -d --build`. Use an SSH tunnel from your workstation: `ssh -L 8890:127.0.0.1:8890 user@nas` and open http://localhost:8890 locally.

The upstream Go server remains loopback-only; a TCP relay inside the container permits Docker port mapping while retaining the upstream Host guard. The host port is loopback-only. Do not expose this service publicly or change the binding to all interfaces: there is no authentication or multi-user concurrency protection. Do not attach untrusted containers to its network. Chromium PDF functionality needs separate runtime validation. Back up the data volume before upgrades.

The image runs as UID 1000/GID 100, with a read-only root filesystem and writable data volume and tmpfs. No image is published by this initial PR. 

## Runtime validation

Docker CI exercises Chromium PDF generation inside the container, writes a disposable recipe fixture through the state API, recreates the container without deleting its volume, and compares the resulting state. The smoke script is destructive to existing state: never run it against a production brewery volume. The PDF test uses the internal loopback address because Chromium resolves the callback inside the container. This does not certify PDF generation through an external reverse proxy or actual QNAP hardware. Those require separate validation. Back up the QNAP data directory before upgrades.

Chromium requires a working browser sandbox. The runtime smoke test reports namespace availability, seccomp mode, effective capabilities and the presence of the sandbox helper before PDF generation. Do not use privileged containers or disable the browser sandbox to work around a failed probe. The default container security settings remain unchanged while diagnosing host/runtime compatibility.

## Sandboxed PDF renderer on restricted Docker hosts

Docker's default namespace restrictions can prevent Chromium's sandbox from starting even with a non-root UID, zero capabilities and no-new-privileges. Do not relax these settings. On Linux hosts with a working native Chromium user-namespace sandbox, the optional Unix-socket worker keeps the application container's security configuration unchanged. The worker has no database access, no public TCP listener and no Docker socket. The container receives only a read-only mount of the dedicated socket directory. This is a separate renderer, not a claim that Chromium runs within the default Docker seccomp policy.

Build the worker on a supported Linux renderer host with `go build -o omf-pdf-renderer ./cmd/omf-pdf-renderer`. Run it as a dedicated, unprivileged account, with a private network namespace (loopback only), no-new-privileges, a protected filesystem, and a private temporary directory. Use a dedicated socket directory owned by that account with mode 0750 and a group matching the container's GID 100; the worker creates its socket with mode 0660. Do not share the brewery data directory with the worker. For systemd, use `PrivateNetwork=yes`, `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`, and `ReadWritePaths=/run/omf-pdf`; provide a writable temporary HOME, the browser path, and an absolute socket path to the worker. The browser must have a functioning sandbox under that service's restrictions. Never run the renderer as root.

Set `OMF_PDF_SOCKET_DIR` to that dedicated socket directory and start the application with `docker compose -f compose.yaml -f compose.pdf.yaml up -d`. The QNAP override can be added separately only if the host supports the worker and can securely provide the socket. The configured worker is exclusive: an unavailable worker or invalid response fails the PDF request instead of falling back to another browser. Without the override, the existing direct browser path is retained for compatible runtimes and fails if no usable sandbox is available.

The worker accepts complete HTML documents; relative references to application API resources are not available in its isolated network. Test actual recipe layouts before deployment. Docker CI exercises the isolated worker, real PDF output through the application container, and the original container restrictions. QNAP hardware remains unverified.
