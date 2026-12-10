package server

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

const maxPDFHTML = 32 << 20
const maxPDFResponse = 128 << 20

type pdfRenderFunc func(context.Context, []byte) ([]byte, int, error)

func validPDF(b []byte) bool {
	return len(b) >= 5 && string(b[:5]) == "%PDF-"
}

// requestWorkerPDF only communicates with the explicitly configured Unix
// socket. It never falls back to a local browser on failure.
func requestWorkerPDF(ctx context.Context, socket string, page []byte) ([]byte, int, error) {
	if !filepath.IsAbs(socket) {
		return nil, 0, errors.New("PDF renderer socket must be an absolute path")
	}
	if len(page) > maxPDFHTML {
		return nil, 0, errors.New("PDF HTML exceeds size limit")
	}
	ctx, cancel := context.WithTimeout(ctx, 70*time.Second)
	defer cancel()
	transport := &http.Transport{
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "unix", socket)
		},
		DisableKeepAlives: true,
	}
	defer transport.CloseIdleConnections()
	client := &http.Client{Transport: transport, CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://pdf-worker/render", bytes.NewReader(page))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "text/html")
	resp, err := client.Do(req)
	if err != nil {
		return nil, 0, fmt.Errorf("PDF renderer unavailable: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK || resp.Header.Get("Content-Type") != "application/pdf" {
		return nil, 0, fmt.Errorf("PDF renderer returned HTTP %d", resp.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, maxPDFResponse+1))
	if err != nil {
		return nil, 0, err
	}
	if len(b) > maxPDFResponse || !validPDF(b) {
		return nil, 0, errors.New("invalid PDF renderer response")
	}
	pages, err := strconv.Atoi(resp.Header.Get("X-OpenMaltForge-Pages"))
	if err != nil || pages < 0 {
		return nil, 0, errors.New("invalid PDF renderer page count")
	}
	return b, pages, nil
}

func pdfWorkerHandler(render pdfRenderFunc) http.Handler {
	var mu sync.Mutex
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.URL.Path != "/render" {
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		if r.Header.Get("Content-Type") != "text/html" {
			http.Error(w, "Expected text/html", http.StatusUnsupportedMediaType)
			return
		}
		if !mu.TryLock() {
			http.Error(w, "PDF renderer busy", http.StatusServiceUnavailable)
			return
		}
		defer mu.Unlock()
		page, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxPDFHTML))
		if err != nil {
			http.Error(w, "Invalid PDF request body", http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
		defer cancel()
		b, pages, err := render(ctx, page)
		if err != nil || pages < 0 || len(b) > maxPDFResponse || !validPDF(b) {
			http.Error(w, "PDF rendering failed", http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "application/pdf")
		w.Header().Set("X-OpenMaltForge-Pages", strconv.Itoa(pages))
		w.Write(b)
	})
}

// renderWorkerPDF uses a private ephemeral browser profile and a temporary
// loopback server which exposes only this document, not the brewery API.
func renderWorkerPDF(ctx context.Context, browser string, page []byte) ([]byte, int, error) {
	prof, err := os.MkdirTemp("", "omf-pdf-")
	if err != nil {
		return nil, 0, err
	}
	defer os.RemoveAll(prof)
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, 0, err
	}
	hs := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" || r.Method != http.MethodGet {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(page)
	})}
	go hs.Serve(ln)
	defer hs.Close()
	return cdpPrintPDF(ctx, browser, prof, "http://"+ln.Addr().String()+"/")
}

// ServePDFWorker serves a narrowly scoped PDF protocol on a Unix socket.
// Deploy it under a dedicated non-root identity with an isolated network and
// no brewery data mounts. The directory must be provisioned by the operator.
func ServePDFWorker(ctx context.Context, socket, browser string) error {
	if !filepath.IsAbs(socket) || browser == "" {
		return errors.New("PDF worker requires an absolute socket path and a Chromium browser")
	}
	ln, err := net.Listen("unix", socket)
	if err != nil {
		return err
	}
	defer ln.Close()
	if err := os.Chmod(socket, 0660); err != nil {
		return err
	}
	hs := &http.Server{
		Handler: pdfWorkerHandler(func(ctx context.Context, page []byte) ([]byte, int, error) {
			return renderWorkerPDF(ctx, browser, page)
		}),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      75 * time.Second,
		IdleTimeout:       5 * time.Second,
	}
	return ServeUntilCanceled(ctx, hs, ln, 65*time.Second)
}
