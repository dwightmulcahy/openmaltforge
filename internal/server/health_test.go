package server

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestHealthEndpoints(t *testing.T) {
	s, err := Open(t.TempDir(), webFS)
	if err != nil {
		t.Fatal(err)
	}
	h := s.Handler()
	probe := func(method, path string, want int) {
		t.Helper()
		r := httptest.NewRequest(method, "http://localhost"+path, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != want || w.Body.Len() != 0 || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s %s: %d, body=%q", method, path, w.Code, w.Body.String())
		}
	}
	probe("GET", "/healthz", 204)
	probe("HEAD", "/readyz", 204)
	probe("POST", "/healthz", 405)
	probe("POST", "/readyz", 405)
	s.mu.Lock()
	probe("GET", "/readyz", 503)
	s.mu.Unlock()
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	probe("GET", "/readyz", 503)
	probe("GET", "/healthz", 204)
}

func TestGracefulDrain(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	started, release := make(chan struct{}), make(chan struct{})
	hs := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		close(started)
		<-release
		w.WriteHeader(204)
	})}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- ServeUntilCanceled(ctx, hs, ln, 5*time.Second) }()
	client := &http.Client{Timeout: 6 * time.Second}
	response := make(chan int, 1)
	go func() {
		r, err := client.Get("http://" + ln.Addr().String())
		if err != nil {
			response <- 0
			return
		}
		defer r.Body.Close()
		response <- r.StatusCode
	}()
	select {
	case <-started:
	case <-time.After(3 * time.Second):
		close(release)
		t.Fatal("request not started")
	}
	cancel()
	close(release)
	if code := <-response; code != 204 {
		t.Fatalf("request lost: %d", code)
	}
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(6 * time.Second):
		t.Fatal("shutdown timed out")
	}
}

func TestServeListenerFailure(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ln.Close()
	if err := ServeUntilCanceled(context.Background(), &http.Server{}, ln, time.Second); err == nil {
		t.Fatal("expected listener error")
	}
}

func TestGracefulShutdownTimeout(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	started, release := make(chan struct{}), make(chan struct{})
	defer close(release)
	hs := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		close(started)
		<-release
	})}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- ServeUntilCanceled(ctx, hs, ln, 20*time.Millisecond) }()
	go func() {
		client := &http.Client{Timeout: time.Second}
		resp, err := client.Get("http://" + ln.Addr().String())
		if err == nil {
			resp.Body.Close()
		}
	}()
	select {
	case <-started:
	case <-time.After(time.Second):
		t.Fatal("request not started")
	}
	cancel()
	select {
	case err := <-done:
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("expected shutdown deadline, got %v", err)
		}
	case <-time.After(time.Second):
		t.Fatal("shutdown did not finish")
	}
}

func TestServeAlreadyClosed(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	hs := &http.Server{}
	if err := hs.Close(); err != nil {
		t.Fatal(err)
	}
	if err := ServeUntilCanceled(context.Background(), hs, ln, time.Second); err != nil {
		t.Fatal(err)
	}
}
