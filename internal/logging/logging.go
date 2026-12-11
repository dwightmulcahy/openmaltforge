// Package logging provides structured diagnostics without logging request secrets.
package logging

import (
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

// New constructs a JSON logger. Empty level defaults to INFO.
func New(out io.Writer, level string) (*slog.Logger, error) {
	var minimum slog.Level
	switch strings.ToUpper(strings.TrimSpace(level)) {
	case "", "INFO":
		minimum = slog.LevelInfo
	case "DEBUG":
		minimum = slog.LevelDebug
	case "WARN":
		minimum = slog.LevelWarn
	case "ERROR":
		minimum = slog.LevelError
	default:
		return nil, fmt.Errorf("invalid OPENMALTFORGE_LOG_LEVEL: expected DEBUG, INFO, WARN or ERROR")
	}
	return slog.New(slog.NewJSONHandler(out, &slog.HandlerOptions{Level: minimum})), nil
}

var requestSequence atomic.Uint64

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	if w.status != 0 {
		return
	}
	w.ResponseWriter.WriteHeader(code)
	if code >= 200 || code == http.StatusSwitchingProtocols {
		w.status = code
	}
}

func (w *statusWriter) Write(p []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(p)
}

func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// routeLabel returns only fixed labels, never user-supplied path segments.
func routeLabel(path string) string {
	switch path {
	case "/api/etat", "/api/info", "/api/export", "/api/import", "/api/bases",
		"/api/pdf", "/api/don", "/api/police", "/api/ping", "/api/bye", "/api/admin/logs", "/admin", "/":
		return path
	}
	if strings.HasPrefix(path, "/api/pdfsrc/") {
		return "/api/pdfsrc/:id"
	}
	if strings.HasPrefix(path, "/api/") {
		return "unknown_api"
	}
	return "static"
}

func methodLabel(method string) string {
	switch method {
	case "GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS":
		return method
	default:
		return "OTHER"
	}
}

// Requests records request outcomes using only allowlisted metadata.
func Requests(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := fmt.Sprintf("%d", requestSequence.Add(1))
		w.Header().Set("X-Request-ID", id)
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w}
		next.ServeHTTP(sw, r)
		status := sw.status
		if status == 0 {
			status = http.StatusOK
		}
		level := slog.LevelInfo
		switch {
		case status >= 500:
			level = slog.LevelError
		case status >= 400:
			level = slog.LevelWarn
		case r.URL.Path == "/api/ping" || routeLabel(r.URL.Path) == "static":
			level = slog.LevelDebug
		}
		logger.Log(r.Context(), level, "http_request", "request_id", id,
			"method", methodLabel(r.Method), "route", routeLabel(r.URL.Path),
			"status", status, "duration_ms", time.Since(start).Milliseconds())
	})
}
