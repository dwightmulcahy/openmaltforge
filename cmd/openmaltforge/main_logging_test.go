package main

import (
	"bufio"
	"context"
	"encoding/json"
	"flag"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

// TestHeadlessStructuredLogging exercises actual startup and the HTTP logger.
// Stop the server before restoring process-wide streams and flags.
func TestHeadlessStructuredLogging(t *testing.T) {
	origArgs, origFlags, origOut, origErr, origQuiet := os.Args, flag.CommandLine, os.Stdout, os.Stderr, quiet
	outputReader, outputWriter, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	errorReader, errorWriter, err := os.Pipe()
	if err != nil {
		outputReader.Close()
		outputWriter.Close()
		t.Fatal(err)
	}
	defer func() {
		os.Args, flag.CommandLine, os.Stdout, os.Stderr, quiet = origArgs, origFlags, origOut, origErr, origQuiet
		outputWriter.Close()
		outputReader.Close()
		errorWriter.Close()
		errorReader.Close()
	}()

	t.Setenv("OPENMALTFORGE_LOG_LEVEL", "DEBUG")
	os.Args = []string{"openmaltforge", "--no-browser", "--port", "0", "--data-dir", t.TempDir()}
	flag.CommandLine = flag.NewFlagSet("openmaltforge", flag.ContinueOnError)
	os.Stdout, os.Stderr = outputWriter, errorWriter

	outputLines := make(chan string, 16)
	logLines := make(chan string, 16)
	readLines := func(r *os.File, dest chan<- string) {
		scanner := bufio.NewScanner(r)
		for scanner.Scan() {
			select {
			case dest <- scanner.Text():
			default:
			}
		}
	}
	go readLines(outputReader, outputLines)
	go readLines(errorReader, logLines)

	exited := make(chan struct{})
	ctx, cancel := context.WithCancel(context.Background())
	go func() { runCLI(ctx); close(exited) }()
	defer func() {
		cancel()
		select {
		case <-exited:
		case <-time.After(25 * time.Second):
			t.Error("headless server did not stop")
		}
	}()

	var baseURL string
	timeout := time.NewTimer(30 * time.Second)
	defer timeout.Stop()
	for baseURL == "" {
		select {
		case line := <-outputLines:
			if strings.HasPrefix(line, "OpenMaltForge ") {
				_, url, found := strings.Cut(line, " - ")
				if found {
					baseURL = url
				}
			}
		case <-exited:
			t.Fatal("headless server exited during startup")
		case <-timeout.C:
			t.Fatal("headless server did not publish its listening address")
		}
	}

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Get(baseURL + "api/info")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/info returned %d", resp.StatusCode)
	}
	requestID := resp.Header.Get("X-Request-ID")
	if requestID == "" {
		t.Fatal("missing generated request ID")
	}

	seenStart, seenDatabase, seenRequest := false, false, false
	until := time.NewTimer(10 * time.Second)
	defer until.Stop()
	for !seenStart || !seenDatabase || !seenRequest {
		select {
		case line := <-logLines:
			var entry map[string]any
			if err := json.Unmarshal([]byte(line), &entry); err != nil {
				t.Fatalf("non-JSON log: %q: %v", line, err)
			}
			switch entry["msg"] {
			case "application_start":
				seenStart = entry["headless"] == true
			case "database_opened":
				seenDatabase = true
			case "http_request":
				if entry["route"] == "/api/info" {
					seenRequest = entry["status"] == float64(200) && entry["request_id"] == requestID
				}
			}
		case <-until.C:
			t.Fatalf("missing lifecycle/request events: start=%v db=%v request=%v", seenStart, seenDatabase, seenRequest)
		}
	}
	cancel()
	select {
	case <-exited:
	case <-time.After(25 * time.Second):
		t.Fatal("headless shutdown timed out")
	}
	select {
	case line := <-logLines:
		var entry map[string]any
		if json.Unmarshal([]byte(line), &entry) != nil || entry["msg"] != "application_stop" {
			t.Fatalf("unexpected shutdown log: %s", line)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("missing application_stop event")
	}
}

func TestMigrationMessages(t *testing.T) {
	var out strings.Builder
	reportMigration(&out, "", "")
	if out.Len() != 0 {
		t.Fatal("unexpected migration message on ordinary startup")
	}
	reportMigration(&out, "legacy.sqlite", "copy.sqlite")
	if got := out.String(); got != "Imported database: legacy.sqlite\nPre-migration backup: copy.sqlite\n" {
		t.Fatalf("migration messages = %q", got)
	}
}
