FROM golang:1.24-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/openmaltforge ./cmd/openmaltforge

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl tzdata socat chromium fonts-liberation && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data && chown 1000:100 /data
COPY --from=build /out/openmaltforge /usr/local/bin/openmaltforge
COPY scripts/container-entrypoint.sh /usr/local/bin/container-entrypoint
RUN chmod 755 /usr/local/bin/container-entrypoint
USER 1000:100
ENV OPENMALTFORGE_DIR=/data HOME=/data OPENMALTFORGE_BROWSER=/usr/bin/chromium
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD curl -fsS http://127.0.0.1:8765/api/ping || exit 1
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
