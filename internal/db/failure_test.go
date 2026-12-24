package db

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBackupFailureAndRecovery(t *testing.T) {
	d, _ := open(t)
	exec(t, d, "CREATE TABLE malt(id INTEGER PRIMARY KEY, nom TEXT, donnees TEXT)")
	dir := t.TempDir()
	blocked := filepath.Join(dir, "not-a-directory")
	if err := os.WriteFile(blocked, []byte("blocked"), 0600); err != nil {
		t.Fatal(err)
	}
	if backup, err := Migrate(d, blocked); err == nil || backup != "" {
		t.Fatalf("expected backup failure, got %q, %v", backup, err)
	}
	if version, err := SchemaVersion(d); err != nil || version != 0 {
		t.Fatalf("failed migration changed schema: %d, %v", version, err)
	}
	first, err := Backup(d, dir, "before")
	if err != nil {
		t.Fatal(err)
	}
	second, err := Backup(d, dir, "before")
	if err != nil {
		t.Fatal(err)
	}
	if first == second {
		t.Fatal("backup overwrote previous copy")
	}
	for _, path := range []string{first, second} {
		raw, err := os.ReadFile(path)
		if err != nil || !IsSQLite(raw) {
			t.Fatalf("invalid backup %q: %v", path, err)
		}
		copy, err := Open(path)
		if err != nil {
			t.Fatal(err)
		}
		version, err := SchemaVersion(copy)
		copy.Close()
		if err != nil || version != 0 {
			t.Fatalf("backup schema: %d, %v", version, err)
		}
	}
}

func TestDatabaseClosedErrors(t *testing.T) {
	d, _ := open(t)
	if err := d.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err := Migrate(d, ""); err == nil {
		t.Error("migration accepted closed database")
	}
	if _, err := tableNames(d); err == nil {
		t.Error("table query accepted closed database")
	}
	if _, err := Backup(d, t.TempDir(), "closed"); err == nil {
		t.Error("backup accepted closed database")
	}
	if _, err := CurrentRecipe(d); err == nil {
		t.Error("recipe lookup accepted closed database")
	}
	if err := WriteRecipe(d, 1, &bytes.Buffer{}); err == nil {
		t.Error("recipe read accepted closed database")
	}
	if err := WriteBiblio(d, &bytes.Buffer{}); err == nil {
		t.Error("library read accepted closed database")
	}
	if err := WriteBrassins(d, &bytes.Buffer{}); err == nil {
		t.Error("brew read accepted closed database")
	}
	if err := UpsertBrassin(d, 1, json.RawMessage(`{"name":"x"}`)); err == nil {
		t.Error("brew write accepted closed database")
	}
	if err := UpsertBrassin(d, 1, json.RawMessage(`{`)); err == nil || !strings.Contains(err.Error(), "brassins ligne 1") {
		t.Errorf("invalid brew: %v", err)
	}
	if err := WriteHtml(d, &bytes.Buffer{}); err == nil {
		t.Error("HTML read accepted closed database")
	}
	if err := DeleteBiblioFrom(d, 1); err == nil {
		t.Error("library delete accepted closed database")
	}
	if err := LinkHtml(d); err == nil {
		t.Error("HTML link accepted closed database")
	}
}

func TestOpenRejectsInvalidDatabase(t *testing.T) {
	path := filepath.Join(t.TempDir(), "invalid.sqlite")
	if err := os.WriteFile(path, bytes.Repeat([]byte("not sqlite "), 100), 0600); err != nil {
		t.Fatal(err)
	}
	if d, err := Open(path); err == nil {
		d.Close()
		t.Fatal("opened invalid SQLite file")
	}
}
