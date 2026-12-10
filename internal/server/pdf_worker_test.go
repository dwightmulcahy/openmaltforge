package server

import (
	"bytes"
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestPDFWorkerHandler(t *testing.T) {
	h := pdfWorkerHandler(func(_ context.Context, page []byte) ([]byte, int, error) {
		switch string(page) {
		case "error":
			return nil, 0, errors.New("private renderer error")
		case "invalid":
			return []byte("not PDF"), 0, nil
		case "negative":
			return []byte("%PDF-test"), -1, nil
		default:
			return []byte("%PDF-test"), 2, nil
		}
	})
	for _, tc := range []struct {
		name, method, path, contentType, body string
		want                                  int
	}{
		{"valid", "POST", "/render", "text/html", "recipe", 200},
		{"unknown", "POST", "/other", "text/html", "", 404},
		{"method", "GET", "/render", "text/html", "", 405},
		{"type", "POST", "/render", "application/json", "", 415},
		{"error", "POST", "/render", "text/html", "error", 502},
		{"invalid", "POST", "/render", "text/html", "invalid", 502},
		{"negative", "POST", "/render", "text/html", "negative", 502},
		{"too large", "POST", "/render", "text/html", strings.Repeat("x", maxPDFHTML+1), 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
			r.Header.Set("Content-Type", tc.contentType)
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.want {
				t.Fatalf("status %d want %d", w.Code, tc.want)
			}
			if strings.Contains(w.Body.String(), "private renderer error") {
				t.Fatal("internal error disclosed")
			}
			if tc.want == 200 && (w.Body.String() != "%PDF-test" || w.Header().Get("X-OpenMaltForge-Pages") != "2") {
				t.Fatal("invalid PDF response")
			}
		})
	}
}

func TestPDFWorkerBusy(t *testing.T) {
	started, release := make(chan struct{}), make(chan struct{})
	h := pdfWorkerHandler(func(context.Context, []byte) ([]byte, int, error) {
		close(started)
		<-release
		return []byte("%PDF-test"), 1, nil
	})
	req := func() *http.Request {
		r := httptest.NewRequest("POST", "/render", strings.NewReader("test"))
		r.Header.Set("Content-Type", "text/html")
		return r
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		h.ServeHTTP(httptest.NewRecorder(), req())
	}()
	<-started
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req())
	close(release)
	<-done
	if w.Code != 503 {
		t.Fatalf("expected busy response, got %d", w.Code)
	}
}

func TestRequestWorkerPDF(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Unix socket fixture")
	}
	// Keep the Unix socket path short on macOS.
	dir, err := os.MkdirTemp("", "omf-sock-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	socket := filepath.Join(dir, "p.sock")
	ln, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	hs := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := ioReadBodyForPDFTest(r)
		switch string(b) {
		case "bad status":
			w.WriteHeader(503)
			return
		case "redirect":
			http.Redirect(w, r, "http://other/render", 307)
			return
		case "bad type":
			w.Write([]byte("not a PDF"))
			return
		}
		w.Header().Set("Content-Type", "application/pdf")
		w.Header().Set("X-OpenMaltForge-Pages", "3")
		switch string(b) {
		case "bad PDF":
			w.Write([]byte("invalid"))
		case "bad pages":
			w.Header().Set("X-OpenMaltForge-Pages", "-1")
			w.Write([]byte("%PDF-test"))
		default:
			w.Write([]byte("%PDF-test"))
		}
	})}
	go hs.Serve(ln)
	defer hs.Close()
	ctx := context.Background()
	b, n, err := requestWorkerPDF(ctx, socket, []byte("good"))
	if err != nil || string(b) != "%PDF-test" || n != 3 {
		t.Fatalf("unexpected worker response: %q %d %v", b, n, err)
	}
	for _, body := range []string{"bad status", "redirect", "bad type", "bad PDF", "bad pages"} {
		if _, _, err := requestWorkerPDF(ctx, socket, []byte(body)); err == nil {
			t.Fatalf("accepted invalid response %q", body)
		}
	}
	if _, _, err := requestWorkerPDF(ctx, "relative.sock", nil); err == nil {
		t.Fatal("accepted relative socket")
	}
	if _, _, err := requestWorkerPDF(ctx, socket, make([]byte, maxPDFHTML+1)); err == nil {
		t.Fatal("accepted oversized request")
	}
	if _, _, err := requestWorkerPDF(ctx, filepath.Join(dir, "missing.sock"), nil); err == nil {
		t.Fatal("accepted missing worker")
	}
	t.Setenv("OPENMALTFORGE_PDF_SOCKET", socket)
	s := &Server{}
	b, n, err = s.PDF(ctx, "http://untrusted.example", []byte("good"))
	if err != nil || !validPDF(b) || n != 3 {
		t.Fatalf("configured worker not used: %d %v", n, err)
	}
	t.Setenv("OPENMALTFORGE_PDF_SOCKET", filepath.Join(dir, "missing.sock"))
	if _, _, err := s.PDF(ctx, "", nil); err == nil || !strings.Contains(err.Error(), "unavailable") {
		t.Fatalf("worker failure must not fall back: %v", err)
	}
}

func ioReadBodyForPDFTest(r *http.Request) ([]byte, error) {
	var b bytes.Buffer
	_, err := b.ReadFrom(r.Body)
	return b.Bytes(), err
}

func TestServePDFWorkerConfiguration(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if err := ServePDFWorker(ctx, "relative.sock", "browser"); err == nil {
		t.Fatal("accepted relative socket")
	}
	if err := ServePDFWorker(ctx, filepath.Join(t.TempDir(), "p.sock"), ""); err == nil {
		t.Fatal("accepted missing browser")
	}
	if runtime.GOOS == "windows" {
		t.Skip("Unix socket fixture")
	}
	dir, err := os.MkdirTemp("", "omf-sock-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	socket := filepath.Join(dir, "p.sock")
	done := make(chan error, 1)
	go func() { done <- ServePDFWorker(ctx, socket, filepath.Join(dir, "missing-browser")) }()
	deadline := time.Now().Add(3 * time.Second)
	for {
		if st, err := os.Stat(socket); err == nil && st.Mode().Perm() == 0660 {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("worker socket did not become ready")
		}
		time.Sleep(10 * time.Millisecond)
	}
	if _, _, err := requestWorkerPDF(ctx, socket, []byte("<p>test</p>")); err == nil {
		t.Fatal("missing browser unexpectedly rendered")
	}
	if err := ServePDFWorker(ctx, socket, "browser"); err == nil {
		t.Fatal("accepted occupied socket")
	}
	cancel()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

func TestRenderWorkerPDFWithChromium(t *testing.T) {
	browser := PdfBrowser()
	if browser == "" {
		t.Skip("Chromium not installed")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	b, _, err := renderWorkerPDF(ctx, browser, []byte("<!doctype html><h1>Worker recipe</h1>"))
	if err != nil || !validPDF(b) {
		t.Fatalf("sandboxed renderer failed: %v", err)
	}
}
