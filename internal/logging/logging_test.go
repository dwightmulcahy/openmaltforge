package logging

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLevels(t *testing.T) {
	for _, level := range []string{"", "DEBUG", "info", " WARN ", "ERROR"} {
		if _, err := New(&bytes.Buffer{}, level); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := New(&bytes.Buffer{}, "secret-invalid"); err == nil || strings.Contains(err.Error(), "secret-invalid") {
		t.Fatal("invalid level must fail without echoing value")
	}
}

func TestRequestLogging(t *testing.T) {
	for _, tc := range []struct {
		path, method, route, level string
		status                     int
	}{
		{"/api/etat?token=secret", "PUT", "/api/etat", "INFO", 204},
		{"/api/pdfsrc/secret", "GET", "/api/pdfsrc/:id", "ERROR", 500},
		{"/api/secret", "GET", "unknown_api", "WARN", 403},
		{"/secret", "SECRET", "static", "DEBUG", 200},
		{"/api/ping", "GET", "/api/ping", "DEBUG", 200},
		{"/", "GET", "/", "INFO", 0},
	} {
		var out bytes.Buffer
		l, _ := New(&out, "DEBUG")
		h := Requests(l, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if tc.status != 0 {
				w.WriteHeader(tc.status)
				w.WriteHeader(404)
			} else {
				w.Write([]byte("secret"))
			}
		}))
		req := httptest.NewRequest(tc.method, tc.path, strings.NewReader("secret"))
		req.Header.Set("Authorization", "secret")
		req.Header.Set("Cookie", "secret")
		req.Header.Set("X-Request-ID", "secret")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		var entry map[string]any
		if err := json.Unmarshal(out.Bytes(), &entry); err != nil {
			t.Fatal(err)
		}
		if strings.Contains(strings.ToLower(out.String()), "secret") {
			t.Fatal("leaked request data")
		}
		want := tc.status
		if want == 0 {
			want = 200
		}
		if entry["route"] != tc.route || entry["level"] != tc.level || entry["status"] != float64(want) || entry["request_id"] != w.Header().Get("X-Request-ID") {
			t.Fatalf("unexpected entry: %v", entry)
		}
	}
}

func TestImplicitStatusAndUnwrap(t *testing.T) {
	var out bytes.Buffer
	l, _ := New(&out, "")
	rec := httptest.NewRecorder()
	h := Requests(l, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if w.(*statusWriter).Unwrap() != rec {
			t.Fatal("wrong underlying writer")
		}
	}))
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	if !strings.Contains(out.String(), `"status":200`) {
		t.Fatal(out.String())
	}
}
