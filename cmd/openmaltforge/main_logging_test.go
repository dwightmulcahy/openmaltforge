package main

import (
	"bufio"
	"encoding/json"
	"flag"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

// TestHeadlessStructuredLogging exercises actual startup and the HTTP logger.
// The server lives only for this test process, matching the headless executable's lifetime.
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
	os.Args = []string{"openmaltforge", "--no-browser", "--port", "0", "--dossier", t.TempDir()}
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
	go func() { main(); close(exited) }()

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
}
