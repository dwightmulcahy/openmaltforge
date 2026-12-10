package server

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"openmaltforge/internal/config"
)

type failingRequestBody struct{}

func (failingRequestBody) Read([]byte) (int, error) { return 0, errors.New("read failed") }
func (failingRequestBody) Close() error             { return nil }

func TestHTTPFailurePaths(t *testing.T) {
	s, _ := newServer(t, t.TempDir())
	h := s.Handler()
	for _, tc := range []struct {
		method, path string
		status       int
	}{
		{http.MethodPut, "/api/etat", 400},
		{http.MethodPost, "/api/import", 400},
		{http.MethodPost, "/api/pdf", 400},
		{http.MethodPost, "/api/export", 500},
	} {
		t.Run(tc.path, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, "http://localhost"+tc.path, failingRequestBody{})
			r.Header.Set("X-OpenMaltForge", "1")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.status {
				t.Fatalf("status = %d, want %d", w.Code, tc.status)
			}
		})
	}
	for _, path := range []string{"/api/etat", "/api/import", "/api/pdf", "/api/export", "/api/police", "/api/don"} {
		r := httptest.NewRequest(http.MethodDelete, "http://localhost"+path, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != http.StatusMethodNotAllowed {
			t.Errorf("%s returned %d", path, w.Code)
		}
	}
}

func TestDesktopHeartbeatRoutes(t *testing.T) {
	s, ts := newServer(t, t.TempDir())
	s.lastPing.Store(0)
	s.TouchPing()
	if time.Since(s.LastPing()) > 5*time.Second {
		t.Fatal("heartbeat not refreshed")
	}
	for _, path := range []string{"/api/bye", "/api/ping"} {
		if r, _ := do(t, "GET", ts.URL+path, nil, nil); r.StatusCode != 204 {
			t.Fatalf("%s: %d", path, r.StatusCode)
		}
		if path == "/api/bye" {
			if remaining := PingTimeout - time.Since(s.LastPing()); remaining < time.Second || remaining > 5*time.Second {
				t.Fatalf("unexpected shutdown grace: %v", remaining)
			}
		} else if time.Since(s.LastPing()) > 5*time.Second {
			t.Fatal("ping did not reset shutdown deadline")
		}
	}
}

func TestDonationLauncherFailure(t *testing.T) {
	_, ts := newServer(t, t.TempDir())
	oldOpen, oldURL := OpenURL, config.DonURL
	defer func() { OpenURL, config.DonURL = oldOpen, oldURL }()
	config.DonURL = "https://example.invalid"
	OpenURL = func(string) error { return errors.New("launcher failed") }
	if r, _ := do(t, "POST", ts.URL+"/api/don", nil, w1); r.StatusCode != 500 {
		t.Fatalf("launcher failure returned %d", r.StatusCode)
	}
}

func TestServerFilesystemFailures(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "file")
	if err := os.WriteFile(file, []byte("not a directory"), 0600); err != nil {
		t.Fatal(err)
	}
	if s, err := Open(file, webFS); err == nil {
		s.Close()
		t.Fatal("opened file as data directory")
	}
	if err := copyFile(filepath.Join(dir, "missing"), filepath.Join(dir, "copy")); err == nil {
		t.Fatal("copied missing source")
	}
	if err := copyFile(file, filepath.Join(file, "copy")); err == nil {
		t.Fatal("copied into non-directory")
	}
	if err := exportState(filepath.Join(file, "export.sqlite"), []byte(etat), nil); err == nil {
		t.Fatal("exported into non-directory")
	}
}
