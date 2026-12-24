//go:build !windows

package desktop

import (
	"path/filepath"
	"runtime"
	"testing"
)

func TestMailToPassesAttachments(t *testing.T) {
	dir := t.TempDir()
	log := filepath.Join(dir, "mail.log")
	t.Setenv("PATH", dir)
	t.Setenv("OMF_TEST_COMMAND_LOG", log)
	files := []string{"/tmp/a b.xml", "/tmp/c.json"}
	if err := MailTo("Subject", files); err == nil {
		t.Fatal("missing mail command accepted")
	}
	name, args := "xdg-email", "--utf8\n--subject\nSubject\n--attach\n/tmp/a b.xml\n--attach\n/tmp/c.json\n"
	if runtime.GOOS == "darwin" {
		name, args = "open", "-a\nMail\n/tmp/a b.xml\n/tmp/c.json\n"
	}
	fakeDesktopCommand(t, dir, name)
	if err := MailTo("Subject", files); err != nil {
		t.Fatal(err)
	}
	if got, want := readDesktopCommand(t, log), filepath.Join(dir, name)+"\n"+args; got != want {
		t.Fatalf("mail arguments = %q, want %q", got, want)
	}
}
