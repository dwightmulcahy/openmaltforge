package main

import (
	"path/filepath"
	"reflect"
	"runtime"
	"testing"
)

func TestDataDirectoryConfiguration(t *testing.T) {
	h := t.TempDir()
	t.Setenv("HOME", h)
	t.Setenv("USERPROFILE", h)
	t.Setenv("OPENMALTFORGE_DIR", "")
	if got := dataDir(); got != filepath.Join(h, "OpenMaltForge") {
		t.Fatalf("default directory = %q", got)
	}
	override := filepath.Join(h, "custom")
	t.Setenv("OPENMALTFORGE_DIR", override)
	if got := dataDir(); got != override {
		t.Fatalf("override directory = %q, want %q", got, override)
	}
}

func TestLegacyDirectoryConfiguration(t *testing.T) {
	h := t.TempDir()
	t.Setenv("HOME", h)
	t.Setenv("USERPROFILE", h)
	t.Setenv("OPENBREW_DIR", "")
	t.Setenv("BREWCRAFT_DIR", "")
	want := []string{filepath.Join(h, "OpenBrew"), filepath.Join(h, "BrewCraft")}
	if got := legacyDirs(); !reflect.DeepEqual(got, want) {
		t.Fatalf("default legacy directories = %q, want %q", got, want)
	}
	want[0] = filepath.Join(h, "old-openbrew")
	t.Setenv("OPENBREW_DIR", want[0])
	if got := legacyDirs(); !reflect.DeepEqual(got, want) {
		t.Fatalf("partial override = %q, want %q", got, want)
	}
	want[1] = filepath.Join(h, "old-brewcraft")
	t.Setenv("BREWCRAFT_DIR", want[1])
	if got := legacyDirs(); !reflect.DeepEqual(got, want) {
		t.Fatalf("full override = %q, want %q", got, want)
	}
}

func TestHomeFallback(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux missing HOME behavior")
	}
	t.Setenv("HOME", "")
	if got := home(); got != "." {
		t.Fatalf("missing HOME fallback = %q", got)
	}
}
