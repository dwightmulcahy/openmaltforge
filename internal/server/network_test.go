package server

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNetworkHandler(t *testing.T) {
	s, err := Open(t.TempDir(), webFS)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	opts := NetworkOptions{AllowedHosts: []string{"brew.example", "[::1]"}, Username: "admin", Password: "long-test-password", MaxBodyBytes: 128}
	h, err := s.NetworkHandler(opts)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, host, path, user, pass, body string
		want                               int
	}{
		{"allowed", "BREW.EXAMPLE:443", "/", "admin", opts.Password, "", 200},
		{"ipv6", "[::1]:443", "/", "admin", opts.Password, "", 200},
		{"bad host", "evil.example", "/", "admin", opts.Password, "", 403},
		{"missing auth", "brew.example", "/api/info", "", "", "", 401},
		{"wrong password", "brew.example", "/api/info", "admin", "wrong", "", 401},
		{"wrong user", "brew.example", "/api/info", "other", opts.Password, "", 401},
		{"desktop donation", "brew.example", "/api/don", "admin", opts.Password, "", 403},
		{"desktop email", "brew.example", "/api/mail", "admin", opts.Password, "", 403},
		{"desktop lifecycle", "brew.example", "/api/bye", "admin", opts.Password, "", 403},
		{"oversize", "brew.example", "/api/etat", "admin", opts.Password, strings.Repeat("x", 129), 413},
	} {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "http://"+tc.host+tc.path, strings.NewReader(tc.body))
			if tc.user != "" {
				req.SetBasicAuth(tc.user, tc.pass)
			}
			req.Header.Set("X-Forwarded-Host", "brew.example")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != tc.want {
				t.Fatalf("status %d want %d", w.Code, tc.want)
			}
			marked := w.Header().Get("X-OpenMaltForge-Network") == "1"
			if authenticated := tc.name != "bad host" && tc.want != 401; marked != authenticated {
				t.Fatalf("network marker = %v, want %v", marked, authenticated)
			}
			if tc.want == 401 && w.Header().Get("WWW-Authenticate") == "" {
				t.Fatal("missing challenge")
			}
		})
	}
}

func TestNetworkConfiguration(t *testing.T) {
	s := &Server{}
	good := NetworkOptions{AllowedHosts: []string{"brew.example"}, Username: "admin", Password: "long-test-password", MaxBodyBytes: 128}
	for _, change := range []func(*NetworkOptions){
		func(o *NetworkOptions) { o.Username = "" },
		func(o *NetworkOptions) { o.Username = "bad:user" },
		func(o *NetworkOptions) { o.Password = "short" },
		func(o *NetworkOptions) { o.MaxBodyBytes = 0 },
		func(o *NetworkOptions) { o.MaxBodyBytes = maxBody + 1 },
		func(o *NetworkOptions) { o.AllowedHosts = nil },
		func(o *NetworkOptions) { o.AllowedHosts = []string{"*"} },
		func(o *NetworkOptions) { o.AllowedHosts = []string{"bad:host"} },
		func(o *NetworkOptions) { o.AllowedHosts = []string{"brew.example:443"} },
		func(o *NetworkOptions) { o.AllowedHosts = []string{"[brew.example]"} },
	} {
		o := good
		change(&o)
		if _, err := s.NetworkHandler(o); err == nil {
			t.Fatal("accepted invalid configuration")
		}
	}
}
