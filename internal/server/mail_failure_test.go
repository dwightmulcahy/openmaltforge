package server

import (
	"database/sql"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"openmaltforge/internal/db"
	"openmaltforge/internal/desktop"
)

func TestMailFailurePaths(t *testing.T) {
	MailTo = func(string, []string) error { return errors.New("no client") }
	t.Cleanup(func() { MailTo = desktop.MailTo })
	valid := `{"fichiers":[{"nom":"a.xml","b64":"e30="}]}`
	for _, tc := range []struct {
		name, method, body, message string
		blocked                     bool
		status                      int
	}{
		{"method", http.MethodGet, "", "méthode non autorisée", false, 405},
		{"malformed", http.MethodPost, "{", "demande d'envoi invalide", false, 400},
		{"no files", http.MethodPost, "{}", "demande d'envoi invalide", false, 400},
		{"bad base64", http.MethodPost, `{"fichiers":[{"nom":"a.xml","b64":"%"}]}`, "fichier invalide : a.xml", false, 400},
		{"unwritable name", http.MethodPost, `{"fichiers":[{"nom":"` + strings.Repeat("a", 300) + `","b64":"e30="}]}`, "", false, 500},
		{"unusable directory", http.MethodPost, valid, "", true, 500},
		{"no mail client", http.MethodPost, valid, "ouverture du logiciel de mail impossible : no client", false, 500},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			_, ts := newServer(t, dir)
			if tc.blocked {
				if err := os.WriteFile(filepath.Join(dir, "envois"), nil, 0o600); err != nil {
					t.Fatal(err)
				}
			}
			r, b := do(t, tc.method, ts.URL+"/api/mail", []byte(tc.body), w1)
			if r.StatusCode != tc.status || !strings.Contains(string(b), tc.message) {
				t.Fatalf("got %d %s, want %d %q", r.StatusCode, b, tc.status, tc.message)
			}
		})
	}
}

func TestMailRemovesOldAttachments(t *testing.T) {
	dir := t.TempDir()
	_, ts := newServer(t, dir)
	t.Setenv("OPENMALTFORGE_MAIL_DRY", "1")
	old, recent := filepath.Join(dir, "envois", "old"), filepath.Join(dir, "envois", "recent")
	for _, p := range []string{old, recent} {
		if err := os.MkdirAll(p, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	past := time.Now().Add(-8 * 24 * time.Hour)
	if err := os.Chtimes(old, past, past); err != nil {
		t.Fatal(err)
	}
	if r, b := do(t, "POST", ts.URL+"/api/mail", []byte(`{"fichiers":[{"nom":"a.xml","b64":"e30="}]}`), w1); r.StatusCode != 200 {
		t.Fatalf("got %d %s", r.StatusCode, b)
	}
	if _, err := os.Stat(old); !os.IsNotExist(err) {
		t.Errorf("old attachments kept: %v", err)
	}
	if _, err := os.Stat(recent); err != nil {
		t.Errorf("recent attachments removed: %v", err)
	}
}

func TestImportReportsBackupWhenNothingReopens(t *testing.T) {
	_, ts := newServer(t, t.TempDir())
	openDB = func(string) (*sql.DB, error) { return nil, errors.New("unreadable disk") }
	t.Cleanup(func() { openDB = db.Open })
	file := sqliteFile(t, `create table malt(id integer primary key,nom text,donnees text)`,
		`insert into malt(nom,donnees) values('A','{"name":"A"}')`)
	r, b := do(t, "POST", ts.URL+"/api/import", file, w1)
	if r.StatusCode != 500 || !strings.Contains(string(b), "avant_import") || !strings.Contains(string(b), "unreadable disk") {
		t.Fatalf("got %d %s", r.StatusCode, b)
	}
}
