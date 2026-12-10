package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNetworkOptions(t *testing.T) {
	file := filepath.Join(t.TempDir(), "password")
	const password = "long-secret-password"
	if err := os.WriteFile(file, []byte(password+"\r\n"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("OPENMALTFORGE_NETWORK_HOSTS", "brew.example,localhost")
	t.Setenv("OPENMALTFORGE_NETWORK_USERNAME", "admin")
	t.Setenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE", file)
	t.Setenv("OPENMALTFORGE_NETWORK_MODE", "")
	if opt, err := networkOptions(true); err != nil || opt != nil {
		t.Fatal("desktop default changed")
	}
	t.Setenv("OPENMALTFORGE_NETWORK_MODE", "bad")
	if _, err := networkOptions(true); err == nil {
		t.Fatal("accepted invalid network mode")
	}
	t.Setenv("OPENMALTFORGE_NETWORK_MODE", "1")
	if _, err := networkOptions(false); err == nil {
		t.Fatal("accepted desktop network mode")
	}
	opt, err := networkOptions(true)
	if err != nil || opt.Username != "admin" || opt.Password != password || len(opt.AllowedHosts) != 2 || opt.MaxBodyBytes != 32<<20 {
		t.Fatal("failed to read network options")
	}
	t.Setenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE", "relative")
	if _, err := networkOptions(true); err == nil {
		t.Fatal("accepted relative credential path")
	}
	t.Setenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE", file+".missing")
	if _, err := networkOptions(true); err == nil {
		t.Fatal("accepted missing credentials")
	}
	t.Setenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE", file)
	for _, bad := range []string{"short", "long-password\nsecond-line", strings.Repeat("x", 4097)} {
		if err := os.WriteFile(file, []byte(bad), 0600); err != nil {
			t.Fatal(err)
		}
		if _, err := networkOptions(true); err == nil || strings.Contains(err.Error(), bad) {
			t.Fatal("accepted or disclosed invalid credentials")
		}
	}
}
