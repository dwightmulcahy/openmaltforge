//go:build !windows

package main

import (
	"bufio"
	"bytes"
	"context"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"openmaltforge/internal/config"
)

func TestCLIProcessHelper(t *testing.T) {
	if os.Getenv("OMF_CLI_TEST_PROCESS") != "1" {
		return
	}
	for i, arg := range os.Args {
		if arg == "--" {
			os.Args = append([]string{"openmaltforge"}, os.Args[i+1:]...)
			flag.CommandLine = flag.NewFlagSet("openmaltforge", flag.ExitOnError)
			main()
			os.Exit(0)
		}
	}
	t.Fatal("missing CLI arguments")
}

func cliProcess(ctx context.Context, t *testing.T, args ...string) *exec.Cmd {
	t.Helper()
	cmd := exec.CommandContext(ctx, os.Args[0], append([]string{"-test.run=^TestCLIProcessHelper$", "--"}, args...)...)
	cmd.Env = append(os.Environ(), "OMF_CLI_TEST_PROCESS=1", "OPENMALTFORGE_LOG_LEVEL=INFO", "GOCOVERDIR="+t.TempDir())
	return cmd
}

func TestCLIVersionAndStartupFailures(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	help, err := cliProcess(ctx, t, "--help").CombinedOutput()
	if err != nil || !strings.Contains(string(help), "alias for --data-dir") || !strings.Contains(string(help), "without opening a browser") {
		t.Fatalf("help output = %s, %v", help, err)
	}
	cmd := cliProcess(ctx, t, "--version")
	out, err := cmd.CombinedOutput()
	if err != nil || !strings.Contains(string(out), "OpenMaltForge "+config.Version) {
		t.Fatalf("version output = %s, %v", out, err)
	}
	file := filepath.Join(t.TempDir(), "not-directory")
	if err := os.WriteFile(file, []byte("test"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, dir, level, expected string
	}{
		{"logging", t.TempDir(), "invalid", "OpenMaltForge"},
		{"database", file, "INFO", "database_open_failed"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			cmd := cliProcess(ctx, t, "--no-browser", "--dossier", tc.dir, "--port", "0")
			cmd.Env = append(cmd.Env, "OPENMALTFORGE_LOG_LEVEL="+tc.level)
			out, err := cmd.CombinedOutput()
			exit, ok := err.(*exec.ExitError)
			if !ok || exit.ExitCode() != 1 || !strings.Contains(string(out), tc.expected) {
				t.Fatalf("startup failure = %s, %v", out, err)
			}
		})
	}
}

func TestCLIHeadlessPortFallbackAndShutdown(t *testing.T) {
	occupied, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer occupied.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	cmd := cliProcess(ctx, t, "--no-browser", "--dossier", t.TempDir(), "--port", fmt.Sprint(occupied.Addr().(*net.TCPAddr).Port))
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	var logs bytes.Buffer
	cmd.Stderr = &logs
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if cmd.ProcessState == nil {
			_ = cmd.Process.Kill()
			_ = cmd.Wait()
		}
	}()
	urls := make(chan string, 1)
	go func() {
		defer close(urls)
		scan := bufio.NewScanner(stdout)
		for scan.Scan() {
			if _, u, ok := strings.Cut(scan.Text(), " - http://localhost:"); ok {
				urls <- "http://localhost:" + u
			}
		}
	}()
	var base string
	select {
	case base = <-urls:
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	if base == "" || strings.Contains(base, fmt.Sprintf(":%d/", occupied.Addr().(*net.TCPAddr).Port)) {
		t.Fatalf("invalid fallback URL: %q", base)
	}
	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Get(base + "healthz")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("health status: %d", resp.StatusCode)
	}
	if err := cmd.Process.Signal(syscall.SIGTERM); err != nil {
		t.Fatal(err)
	}
	if err := cmd.Wait(); err != nil {
		t.Fatalf("graceful shutdown: %v; logs: %s", err, logs.String())
	}
	if !strings.Contains(logs.String(), "application_stop") {
		t.Fatal("missing shutdown lifecycle event")
	}
}

func TestAuthenticatedNetworkStartup(t *testing.T) {
	password := "test-network-secret-123"
	secret := filepath.Join(t.TempDir(), "password")
	if err := os.WriteFile(secret, []byte(password), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("OPENMALTFORGE_NETWORK_MODE", "1")
	t.Setenv("OPENMALTFORGE_NETWORK_USERNAME", "admin")
	t.Setenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE", secret)
	t.Setenv("OPENMALTFORGE_NETWORK_HOSTS", "localhost")
	t.Setenv("OPENMALTFORGE_LOG_LEVEL", "INFO")

	origArgs, origFlags, origQuiet := os.Args, flag.CommandLine, quiet
	origOut := os.Stdout
	reader, writer, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	defer reader.Close()
	defer writer.Close()
	defer func() {
		os.Args, flag.CommandLine, quiet, os.Stdout = origArgs, origFlags, origQuiet, origOut
	}()
	os.Args = []string{"openmaltforge", "--no-browser", "--port", "0", "--dossier", t.TempDir()}
	flag.CommandLine = flag.NewFlagSet("openmaltforge", flag.ExitOnError)
	os.Stdout = writer
	urls := make(chan string, 1)
	go func() {
		scan := bufio.NewScanner(reader)
		for scan.Scan() {
			if _, u, ok := strings.Cut(scan.Text(), " - http://localhost:"); ok {
				urls <- "http://localhost:" + u
			}
		}
	}()
	exited := make(chan struct{})
	go func() {
		main()
		close(exited)
	}()
	var base string
	select {
	case base = <-urls:
	case <-exited:
		t.Fatal("network server exited before startup")
	case <-time.After(30 * time.Second):
		t.Fatal("network server did not publish URL")
	}
	// Wait until the signal context is registered and the HTTP listener is serving.
	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Get(base + "healthz")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	defer func() {
		if err := syscall.Kill(os.Getpid(), syscall.SIGTERM); err != nil {
			t.Error(err)
		}
		select {
		case <-exited:
		case <-time.After(25 * time.Second):
			t.Error("network server failed to shut down")
		}
	}()
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("health returned %d", resp.StatusCode)
	}
	for _, tc := range []struct {
		user, pass string
		status     int
	}{
		{"", "", http.StatusUnauthorized},
		{"admin", "wrong", http.StatusUnauthorized},
		{"admin", password, http.StatusOK},
	} {
		req, err := http.NewRequest(http.MethodGet, base+"api/info", nil)
		if err != nil {
			t.Fatal(err)
		}
		if tc.user != "" {
			req.SetBasicAuth(tc.user, tc.pass)
		}
		resp, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != tc.status {
			t.Errorf("GET /api/info = %d, want %d", resp.StatusCode, tc.status)
		}
	}
}
