# Experimental single-user Docker deployment

Build and start with `docker compose up -d --build`. Open http://localhost:8890 on the Docker host.

For QNAP, create /share/Data/config/openmaltforge and grant UID 1000/GID 100 write access, then run `docker compose -f compose.yaml -f compose.qnap.yaml up -d --build`. Use an SSH tunnel from your workstation: `ssh -L 8890:127.0.0.1:8890 user@nas` and open http://localhost:8890 locally.

The upstream Go server remains loopback-only; a TCP relay inside the container permits Docker port mapping while retaining the upstream Host guard. The host port is loopback-only. Do not expose this service publicly or change the binding to all interfaces: there is no authentication or multi-user concurrency protection. Do not attach untrusted containers to its network. Chromium PDF functionality needs separate runtime validation. Back up the data volume before upgrades.

The image runs as UID 1000/GID 100, with a read-only root filesystem and writable data volume and tmpfs. No image is published by this initial PR. 
