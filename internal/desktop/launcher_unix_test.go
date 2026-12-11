//go:build !windows

package desktop

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func fakeDesktopCommand(t *testing.T, dir, name string) {
	t.Helper()
	script := "#!/bin/sh\nprintf '%s\\n' \"$0\" \"$@\" > \"$OMF_TEST_COMMAND_LOG.tmp\"\n/bin/mv \"$OMF_TEST_COMMAND_LOG.tmp\" \"$OMF_TEST_COMMAND_LOG\"\n"
	if err := os.WriteFile(filepath.Join(dir, name), []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
}

func readDesktopCommand(t *testing.T, path string) string {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		if b, err := os.ReadFile(path); err == nil {
			return string(b)
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("desktop command did not record its arguments")
	return ""
}

func TestOpenURLDispatchesLiteralArgument(t *testing.T) {
	dir := t.TempDir()
	log := filepath.Join(dir, "command.log")
	t.Setenv("PATH", dir)
	t.Setenv("OMF_TEST_COMMAND_LOG", log)
	name := "xdg-open"
	if runtime.GOOS == "darwin" {
		name = "open"
	}
	fakeDesktopCommand(t, dir, name)
	url := "https://example.invalid/?a=one&b=two;literal"
	if err := OpenURL(url); err != nil {
		t.Fatal(err)
	}
	if got, want := readDesktopCommand(t, log), filepath.Join(dir, name)+"\n"+url+"\n"; got != want {
		t.Fatalf("launcher arguments = %q, want %q", got, want)
	}
}

func TestAlertUsesAvailableLauncher(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux graphical launchers")
	}
	for _, tc := range []struct {
		name string
		args string
	}{
		{"zenity", "--error\n--title=OpenMaltForge\n--text=example message\n"},
		{"kdialog", "--title\nOpenMaltForge\n--error\nexample message\n"},
		{"notify-send", "-a\nOpenMaltForge\nOpenMaltForge\nexample message\n"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			log := filepath.Join(dir, "alert.log")
			t.Setenv("PATH", dir)
			t.Setenv("OMF_TEST_COMMAND_LOG", log)
			fakeDesktopCommand(t, dir, tc.name)
			Alert("example message")
			if got, want := readDesktopCommand(t, log), filepath.Join(dir, tc.name)+"\n"+tc.args; got != want {
				t.Fatalf("alert arguments = %q, want %q", got, want)
			}
		})
	}
}

func TestMacBrowserCandidatesAndAlert(t *testing.T) {
	if runtime.GOOS != "darwin" {
		t.Skip("macOS browser discovery")
	}
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("OPENMALTFORGE_BROWSER", "")
	path := filepath.Join(home, "Applications", "Google Chrome.app", "Contents", "MacOS", "Google Chrome")
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("browser"), 0700); err != nil {
		t.Fatal(err)
	}
	found := false
	for _, candidate := range candidates() {
		found = found || candidate == path
	}
	if !found {
		t.Fatal("user-installed browser absent from candidates")
	}
	dir := t.TempDir()
	log := filepath.Join(dir, "alert.log")
	t.Setenv("PATH", dir)
	t.Setenv("OMF_TEST_COMMAND_LOG", log)
	fakeDesktopCommand(t, dir, "osascript")
	Alert("quote \" and slash \\")
	if got := readDesktopCommand(t, log); !strings.Contains(got, `message "quote \" and slash \\" as critical`) {
		t.Fatalf("AppleScript message was not escaped: %q", got)
	}
}
