package server

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestNetworkRuntimeRestrictions(t *testing.T) {
	s, err := Open(t.TempDir(), webFS)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	opts := NetworkOptions{AllowedHosts: []string{"brew.example"}, Username: "admin", Password: "long-test-password", MaxBodyBytes: 1024}
	h, err := s.NetworkHandler(opts)
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("OPENMALTFORGE_PDF_SOCKET", "")
	for _, tc := range []struct {
		name, method, host, path string
		auth                     bool
		want                     int
	}{
		{"local health", "GET", "localhost", "/readyz", false, 204},
		{"local health method", "POST", "localhost", "/healthz", false, 405},
		{"external health", "GET", "brew.example", "/healthz", false, 401},
		{"local data", "GET", "localhost", "/api/etat", false, 403},
		{"token route", "GET", "brew.example", "/api/pdfsrc/anything", true, 403},
		{"base mutation", "POST", "brew.example", "/api/bases", true, 403},
		{"base listing", "GET", "brew.example", "/api/bases", true, 200},
		{"import", "POST", "brew.example", "/api/import", true, 403},
		{"PDF not configured", "POST", "brew.example", "/api/pdf", true, 503},
		{"PDF missing auth", "POST", "brew.example", "/api/pdf", false, 401},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, "http://"+tc.host+tc.path, strings.NewReader(""))
			if tc.auth {
				r.SetBasicAuth(opts.Username, opts.Password)
			}
			r.Header.Set("X-OpenMaltForge", "1")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.want {
				t.Fatalf("status %d want %d", w.Code, tc.want)
			}
		})
	}
	// A configured but unreachable worker must never fall back to a local
	// browser or use the network request's Host as a browser callback.
	t.Setenv("OPENMALTFORGE_PDF_SOCKET", filepath.Join(t.TempDir(), "missing.sock"))
	r := httptest.NewRequest(http.MethodPost, "http://brew.example/api/pdf", strings.NewReader("<p>test</p>"))
	r.SetBasicAuth(opts.Username, opts.Password)
	r.Header.Set("X-OpenMaltForge", "1")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 500 {
		t.Fatalf("expected failed isolated renderer, got %d", w.Code)
	}
}
