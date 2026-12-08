package server

import (
	"context"
	"errors"
	"net"
	"net/http"
	"time"
)

func healthMethod(w http.ResponseWriter, r *http.Request) bool {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method == http.MethodGet || r.Method == http.MethodHead {
		return true
	}
	w.Header().Set("Allow", "GET, HEAD")
	w.WriteHeader(http.StatusMethodNotAllowed)
	return false
}

func (s *Server) liveness(w http.ResponseWriter, r *http.Request) {
	if healthMethod(w, r) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (s *Server) readiness(w http.ResponseWriter, r *http.Request) {
	if !healthMethod(w, r) {
		return
	}
	// Avoid queuing a health probe behind a long database operation.
	if !s.mu.TryLock() {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	defer s.mu.Unlock()
	ctx, cancel := context.WithTimeout(r.Context(), time.Second)
	defer cancel()
	if s.db == nil || s.db.PingContext(ctx) != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ServeUntilCanceled drains active HTTP requests before returning to the caller,
// which owns the database. The timeout bounds the graceful shutdown attempt.
func ServeUntilCanceled(ctx context.Context, hs *http.Server, ln net.Listener, timeout time.Duration) error {
	done := make(chan error, 1)
	go func() { done <- hs.Serve(ln) }()
	select {
	case err := <-done:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), timeout)
		defer cancel()
		err := hs.Shutdown(shutdown)
		if err != nil {
			_ = hs.Close()
		}
		serveErr := <-done
		if err != nil {
			return err
		}
		if errors.Is(serveErr, http.ErrServerClosed) {
			return nil
		}
		return serveErr
	}
}
