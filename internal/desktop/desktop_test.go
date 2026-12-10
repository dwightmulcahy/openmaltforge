package desktop

import (
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"testing"
)

func TestAppCommand(t *testing.T) {
	browser := filepath.Join(t.TempDir(), "browser")
	profile := filepath.Join(t.TempDir(), "profile with spaces")
	url := "http://127.0.0.1:8765/"
	want := []string{browser, "--app=" + url, "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--window-size=1440,900", "--disable-features=Translate"}
	if runtime.GOOS != "windows" {
		want = append(want, "--class=openmaltforge")
	}
	if got := AppCommand(browser, url, profile).Args; !reflect.DeepEqual(got, want) {
		t.Fatalf("arguments = %q, want %q", got, want)
	}
}

func TestFindBrowserOverride(t *testing.T) {
	path := filepath.Join(t.TempDir(), "missing-browser")
	t.Setenv("OPENMALTFORGE_BROWSER", path)
	if got := FindBrowser(); got != path {
		t.Fatalf("override = %q, want %q", got, path)
	}
}

func TestFindBrowserOnLinux(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux browser discovery")
	}
	dir := t.TempDir()
	t.Setenv("PATH", dir)
	t.Setenv("OPENMALTFORGE_BROWSER", "")
	if got := FindBrowser(); got != "" {
		t.Fatalf("empty PATH directory returned %q", got)
	}
	path := filepath.Join(dir, "chromium")
	if err := os.WriteFile(path, []byte("#!/bin/sh\nexit 0\n"), 0700); err != nil {
		t.Fatal(err)
	}
	if got := FindBrowser(); got != path {
		t.Fatalf("discovered %q, want %q", got, path)
	}
	t.Setenv("OPENMALTFORGE_BROWSER", "chromium")
	if got := FindBrowser(); got != path {
		t.Fatalf("resolved override %q, want %q", got, path)
	}
}

func TestInstallDesktopLinux(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux desktop registration")
	}
	if _, err := os.Stat("/usr/share/applications/openmaltforge.desktop"); err == nil {
		t.Skip("system desktop entry already installed")
	}
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("PATH", t.TempDir())
	apps := filepath.Join(home, ".local", "share", "applications")
	if err := os.MkdirAll(apps, 0755); err != nil {
		t.Fatal(err)
	}
	auto := filepath.Join(apps, "brewcraft.desktop")
	manual := filepath.Join(apps, "openbrew.desktop")
	if err := os.WriteFile(auto, []byte("X-BrewCraft-Auto=true"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(manual, []byte("custom entry"), 0600); err != nil {
		t.Fatal(err)
	}
	if !InstallDesktop() {
		t.Fatal("first registration did not create entry")
	}
	if _, err := os.Stat(auto); !os.IsNotExist(err) {
		t.Fatalf("obsolete automatic entry remains: %v", err)
	}
	if b, err := os.ReadFile(manual); err != nil || string(b) != "custom entry" {
		t.Fatalf("manual legacy entry changed: %q, %v", b, err)
	}
	entry := filepath.Join(apps, "openmaltforge.desktop")
	if _, err := os.Stat(entry); err != nil {
		t.Fatal(err)
	}
	icon := filepath.Join(home, ".local", "share", "icons", "hicolor", "256x256", "apps", "openmaltforge.png")
	if b, err := os.ReadFile(icon); err != nil || len(b) < 8 || string(b[:8]) != "\x89PNG\r\n\x1a\n" {
		t.Fatalf("invalid installed icon: %v", err)
	}
	if InstallDesktop() {
		t.Fatal("second registration should be idempotent")
	}
	if err := os.WriteFile(entry, []byte("user entry"), 0600); err != nil {
		t.Fatal(err)
	}
	if InstallDesktop() {
		t.Fatal("custom registration should not be replaced")
	}
	if b, err := os.ReadFile(entry); err != nil || string(b) != "user entry" {
		t.Fatalf("user entry changed: %q, %v", b, err)
	}
}

func TestOpenURLMissingLauncher(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Unix launcher lookup")
	}
	t.Setenv("PATH", t.TempDir())
	if err := OpenURL("https://example.invalid"); err == nil {
		t.Fatal("expected missing launcher error")
	}
	Alert("test error without graphical launcher")
}
