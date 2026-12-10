package logging

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestDiagnosticRetentionAndRedaction(t *testing.T) {
	d := &DiagnosticLog{}
	const prefix = `{"time":"2026-12-10T12:00:00Z","level":"INFO","msg":"http_request",`
	for i := 0; i < diagnosticCapacity+3; i++ {
		p := []byte(fmt.Sprintf(prefix+`"request_id":"%d","method":"GET","route":"/api/etat","status":200,"duration_ms":4,"authorization":"secret"}`, i))
		if n, err := d.Write(p); n != len(p) || err != nil {
			t.Fatal("invalid writer result")
		}
	}
	for _, p := range []string{"not json", strings.Repeat("x", 4097), `{"msg":"unknown secret","level":"INFO","time":"2026-12-10T12:00:00Z"}`, `{"msg":"application_start","level":"SECRET","time":"2026-12-10T12:00:00Z"}`, `{"msg":"application_start","level":"INFO"}`} {
		d.Write([]byte(p))
	}
	e, n := d.snapshot("", diagnosticCapacity)
	if n != diagnosticCapacity || len(e) != diagnosticCapacity || e[0].RequestID != "502" || e[len(e)-1].RequestID != "3" {
		t.Fatal("ring ordering or retention failed")
	}
	d.Write([]byte(`{"time":"2026-12-10T12:00:00Z","level":"ERROR","msg":"http_request","request_id":"secret","method":"secret","route":"/api/secret","status":999,"duration_ms":-1}`))
	e, _ = d.snapshot("ERROR", 10)
	if len(e) != 1 || e[0].RequestID != "" || e[0].Method != "OTHER" || e[0].Route != "unknown_api" || e[0].Status != 0 || e[0].DurationMS != 0 {
		t.Fatal("untrusted event metadata retained")
	}
	d.Write([]byte(`{"time":"2026-12-10T12:00:00Z","level":"WARN","msg":"database_open_failed","request_id":"1","route":"secret","method":"GET","status":200}`))
	e, _ = d.snapshot("WARN", 1)
	if len(e) != 1 || e[0].Route != "" || e[0].RequestID != "" || e[0].Status != 0 {
		t.Fatal("lifecycle record retained request metadata")
	}
}

func TestDiagnosticHandler(t *testing.T) {
	d := &DiagnosticLog{}
	d.Write([]byte(`{"time":"2026-12-10T12:00:00Z","level":"INFO","msg":"application_start","password":"secret"}`))
	h := d.Handler("<version>", time.Now(), true)
	for _, tc := range []struct {
		method, path string
		want         int
	}{
		{"GET", "/admin", 200},
		{"HEAD", "/admin", 200},
		{"GET", "/api/admin/logs?limit=1&level=INFO", 200},
		{"HEAD", "/api/admin/logs", 200},
		{"POST", "/admin", 405},
		{"GET", "/unknown", 404},
		{"GET", "/admin?level=secret", 400},
		{"GET", "/admin?limit=0", 400},
		{"GET", "/admin?limit=501", 400},
		{"GET", "/admin?limit=no", 400},
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(tc.method, tc.path, nil))
		if w.Code != tc.want || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s %s: %d", tc.method, tc.path, w.Code)
		}
		if strings.Contains(w.Body.String(), "password") || strings.Contains(w.Body.String(), "secret") && tc.want == 200 {
			t.Fatal("secret exposed")
		}
		if tc.method == http.MethodHead && w.Body.Len() != 0 {
			t.Fatal("HEAD returned a body")
		}
		if tc.path == "/admin" && tc.method == "GET" && (!strings.Contains(w.Body.String(), "Admin diagnostics") || strings.Contains(w.Body.String(), "<version>")) {
			t.Fatal("viewer did not safely render")
		}
		if strings.HasPrefix(tc.path, "/api/admin/logs?") {
			var view diagnosticView
			if err := json.Unmarshal(w.Body.Bytes(), &view); err != nil || len(view.Events) != 1 || !view.RendererConfigured || view.Retained != 1 {
				t.Fatal("invalid diagnostics response")
			}
		}
	}
}
