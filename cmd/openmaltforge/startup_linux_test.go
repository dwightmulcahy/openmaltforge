package main

import (
	"context"
	"errors"
	"flag"
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"openmaltforge/internal/db"
)

func TestStartupDiagnostics(t *testing.T) {
	originalArgs, originalFlags, originalQuiet := os.Args, flag.CommandLine, quiet
	defer func() { os.Args, flag.CommandLine, quiet = originalArgs, originalFlags, originalQuiet }()
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("PATH", home)
	t.Setenv("OPENMALTFORGE_BROWSER", "")
	t.Setenv("OPENMALTFORGE_NETWORK_MODE", "0")
	t.Setenv("OPENMALTFORGE_LOG_LEVEL", "INFO")
	t.Setenv("OPENMALTFORGE_DIR", "")
	file := filepath.Join(home, "not-a-directory")
	if err := os.WriteFile(file, []byte("test-credential-for-local-tests"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE", file)
	t.Setenv("OPENMALTFORGE_NETWORK_USERNAME", "test")
	t.Setenv("OPENMALTFORGE_NETWORK_HOSTS", "localhost")
	for _, tc := range []struct {
		name, env, value, want string
		args                   []string
	}{
		{"version", "", "", "", []string{"--version"}},
		{"database", "", "", "cannot open database:", []string{"--no-browser", "--data-dir", file}},
		{"browser absent", "", "", "no Chromium-based browser found", nil},
		{"browser launch", "OPENMALTFORGE_BROWSER", filepath.Join(home, "missing"), "cannot open the application window:", nil},
		{"invalid mode", "OPENMALTFORGE_NETWORK_MODE", "invalid", "must be 0 or 1", nil},
		{"logging", "OPENMALTFORGE_LOG_LEVEL", "invalid", "OPENMALTFORGE_LOG_LEVEL", nil},
		{"invalid host", "OPENMALTFORGE_NETWORK_HOSTS", "*", "invalid allowed host", []string{"--no-browser"}},
		{"network port", "OPENMALTFORGE_NETWORK_MODE", "1", "cannot bind", []string{"--no-browser", "--port", "99999"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if tc.name == "invalid host" {
				t.Setenv("OPENMALTFORGE_NETWORK_MODE", "1")
			}
			if tc.env != "" {
				t.Setenv(tc.env, tc.value)
			}
			os.Args = append([]string{"openmaltforge", "--port", "0"}, tc.args...)
			flag.CommandLine = flag.NewFlagSet("openmaltforge", flag.ContinueOnError)
			ctx, cancel := context.WithCancel(context.Background())
			cancel()
			err := runCLI(ctx)
			if tc.want == "" && err == nil {
				return
			}
			if err == nil || tc.want == "" || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("startup returned %v, want %q", err, tc.want)
			}
		})
	}
}

func TestListenFailure(t *testing.T) {
	denied := errors.New("bind denied")
	var addresses []string
	_, err := listenCLI("8765", false, func(network, address string) (net.Listener, error) {
		addresses = append(addresses, address)
		return nil, denied
	})
	if !errors.Is(err, denied) || err.Error() != "cannot start server: bind denied" {
		t.Fatalf("missing startup diagnostic: %v", err)
	}
	if strings.Join(addresses, ",") != "127.0.0.1:8765,127.0.0.1:0" {
		t.Fatalf("unexpected bind attempts: %v", addresses)
	}
	ln, err := listenCLI("99999", false, net.Listen)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	if !ln.Addr().(*net.TCPAddr).IP.IsLoopback() {
		t.Fatal("fallback listener must stay on loopback")
	}
}

func TestStartupDatabaseError(t *testing.T) {
	if got := startupDatabaseError(db.ErrTropRecente).Error(); !strings.Contains(got, "created by a newer version") {
		t.Fatal(got)
	}
	err := errors.New("ouverture de la base /data/brew.sqlite : file is not a database")
	if got := startupDatabaseError(err).Error(); got != "cannot open database: /data/brew.sqlite : file is not a database" {
		t.Fatal(got)
	}
}
