package server

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestDiagnosticsRequiresNetworkAuthentication(t *testing.T) {
	s, err := Open(t.TempDir(), webFS)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	opts := NetworkOptions{
		AllowedHosts: []string{"brew.example"}, Username: "admin", Password: "long-test-password", MaxBodyBytes: 1024,
		Diagnostics: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }),
	}
	h, err := s.NetworkHandler(opts)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		host, path string
		auth       bool
		want       int
	}{
		{"brew.example", "/admin", false, 401},
		{"brew.example", "/api/admin/logs", false, 401},
		{"wrong.example", "/admin", true, 403},
		{"brew.example", "/admin", true, 204},
		{"brew.example", "/api/admin/logs", true, 204},
	} {
		r := httptest.NewRequest(http.MethodGet, "http://"+tc.host+tc.path, nil)
		if tc.auth {
			r.SetBasicAuth(opts.Username, opts.Password)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != tc.want {
			t.Fatalf("%s: %d, want %d", tc.path, w.Code, tc.want)
		}
	}
	opts.Diagnostics = nil
	h, err = s.NetworkHandler(opts)
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest(http.MethodGet, "http://brew.example/admin", nil)
	r.SetBasicAuth(opts.Username, opts.Password)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 404 {
		t.Fatal("disabled diagnostics exposed")
	}
	r = httptest.NewRequest(http.MethodGet, "http://localhost/api/admin/logs", nil)
	w = httptest.NewRecorder()
	s.Handler().ServeHTTP(w, r)
	if w.Code != 404 {
		t.Fatal("desktop route exposed diagnostics")
	}
}
