package server

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestCDPBrowserExitsBeforeStartup(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("POSIX executable fixture")
	}
	profile := t.TempDir()
	browser := filepath.Join(t.TempDir(), "browser")
	if err := os.WriteFile(browser, []byte("#!/bin/sh\nexit 23\n"), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	pdf, pages, err := cdpPrintPDF(ctx, browser, profile, "about:blank")
	if err == nil || !strings.Contains(err.Error(), "headless browser exited before startup: exit status 23") {
		t.Fatalf("expected immediate process exit error, got %v", err)
	}
	if len(pdf) != 0 || pages != 0 {
		t.Fatalf("unexpected output: %d bytes, %d pages", len(pdf), pages)
	}
	if ctx.Err() != nil {
		t.Fatal("process exit was not reported before the startup deadline")
	}
}
