package server

import (
	"crypto/sha256"
	"crypto/subtle"
	"errors"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

// NetworkOptions enables an explicit authenticated server behind a TLS proxy.
// It is deliberately separate from the default desktop handler.
type NetworkOptions struct {
	AllowedHosts []string
	Username     string
	Password     string
	MaxBodyBytes int64
	Diagnostics  http.Handler
}

// networkHeader marks authenticated network-mode responses for the interface.
const networkHeader = "X-OpenMaltForge-Network"

func normalizeHost(host string) string {
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	return strings.ToLower(strings.Trim(host, "[]"))
}

// NetworkHandler validates configuration before accepting requests.
// The reverse proxy must terminate TLS; forwarded headers are not trusted.
func (s *Server) NetworkHandler(options NetworkOptions) (http.Handler, error) {
	if options.Username == "" || strings.Contains(options.Username, ":") || len(options.Password) < 16 {
		return nil, errors.New("network mode requires a username and password of at least 16 bytes")
	}
	if options.MaxBodyBytes <= 0 || options.MaxBodyBytes > maxBody {
		return nil, errors.New("network mode requires a positive bounded request size")
	}
	hosts := make(map[string]bool)
	for _, raw := range options.AllowedHosts {
		h := strings.ToLower(strings.TrimSpace(raw))
		// Configured hosts are hostnames or IP literals, never host:port pairs.
		if strings.HasPrefix(h, "[") && strings.HasSuffix(h, "]") {
			h = h[1 : len(h)-1]
			if net.ParseIP(h) == nil {
				return nil, errors.New("invalid allowed host")
			}
		}
		if h == "" || strings.ContainsAny(h, "*/\\?#@[] \t\r\n") || (strings.Contains(h, ":") && net.ParseIP(h) == nil) {
			return nil, errors.New("invalid allowed host")
		}
		hosts[h] = true
	}
	if len(hosts) == 0 {
		return nil, errors.New("network mode requires an explicit allowed host")
	}
	userHash := sha256.Sum256([]byte(options.Username))
	passHash := sha256.Sum256([]byte(options.Password))
	next := s.routes()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		host := normalizeHost(r.Host)
		// Minimal local health probes do not disclose application data or
		// require placing credentials into container health-check commands.
		if (host == "localhost" || host == "127.0.0.1" || host == "::1") &&
			(r.URL.Path == "/healthz" || r.URL.Path == "/readyz") {
			next.ServeHTTP(w, r)
			return
		}
		if !hosts[host] {
			http.Error(w, "Forbidden host", http.StatusForbidden)
			return
		}
		user, pass, ok := r.BasicAuth()
		u := sha256.Sum256([]byte(user))
		p := sha256.Sum256([]byte(pass))
		valid := subtle.ConstantTimeCompare(u[:], userHash[:]) & subtle.ConstantTimeCompare(p[:], passHash[:])
		if !ok || valid != 1 {
			w.Header().Set("WWW-Authenticate", `Basic realm="OpenMaltForge", charset="UTF-8"`)
			http.Error(w, "Authentication required", http.StatusUnauthorized)
			return
		}
		// Lets the interface hide desktop-only actions such as email.
		w.Header().Set(networkHeader, "1")
		if r.URL.Path == "/admin" || r.URL.Path == "/api/admin/logs" {
			if options.Diagnostics == nil {
				http.NotFound(w, r)
				return
			}
			options.Diagnostics.ServeHTTP(w, r)
			return
		}
		// Server-side desktop actions and lifecycle controls are not remote APIs.
		switch r.URL.Path {
		case "/api/don", "/api/bye", "/api/import", "/api/mail":
			http.Error(w, "Unavailable in network mode", http.StatusForbidden)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/pdfsrc/") ||
			(r.URL.Path == "/api/bases" && r.Method != http.MethodGet && r.Method != http.MethodHead) {
			http.Error(w, "Unavailable in network mode", http.StatusForbidden)
			return
		}
		if r.URL.Path == "/api/pdf" && !filepath.IsAbs(os.Getenv("OPENMALTFORGE_PDF_SOCKET")) {
			http.Error(w, "Network PDF requires an isolated renderer", http.StatusServiceUnavailable)
			return
		}
		if r.ContentLength > options.MaxBodyBytes {
			http.Error(w, "Request too large", http.StatusRequestEntityTooLarge)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, options.MaxBodyBytes)
		next.ServeHTTP(w, r)
	}), nil
}
