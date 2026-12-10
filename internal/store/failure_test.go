package store

import (
	"bytes"
	"strings"
	"testing"
)

func TestStoreSaveRollback(t *testing.T) {
	d := newDB(t)
	s := New(d)
	if err := s.Save([]byte(sample)); err != nil {
		t.Fatal(err)
	}
	before, err := s.Load()
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, state string
	}{
		{"invalid recipe", `{"kv":{"recipe":[]}}`},
		{"invalid ingredient", `{"malts":[{"name":"Changed"},42],"kv":{}}`},
		{"invalid style", `{"malts":[{"name":"Changed"}],"styles":[42],"kv":{}}`},
		{"invalid translations", `{"malts":[{"name":"Changed"}],"i18n":[],"kv":{}}`},
		{"invalid licence", `{"malts":[{"name":"Changed"}],"licence":[],"kv":{}}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := s.Save([]byte(tc.state)); err == nil {
				t.Fatal("invalid state was accepted")
			}
			after, err := s.Load()
			if err != nil || !bytes.Equal(before, after) {
				t.Fatalf("failed save changed persisted state: %v", err)
			}
		})
	}
	valid := `{"malts":[{"name":"Changed"}],"kv":{}}`
	if err := s.Save([]byte(valid)); err != nil {
		t.Fatal(err)
	}
	after, err := s.Load()
	if err != nil || !strings.Contains(string(after), `"name":"Changed"`) {
		t.Fatalf("valid save after rollback failed: %s, %v", after, err)
	}
}

func TestStoreRejectsCorruptPersistedState(t *testing.T) {
	for _, tc := range []struct {
		name, statement, expected string
	}{
		{"equipment", "UPDATE parametres SET valeur='not-json' WHERE cle='vol'", "parametres.vol"},
		{"ingredient", "UPDATE malt SET extra='[]' WHERE id=1", "malts"},
		{"recipe", "UPDATE recettes SET listes='unknown' WHERE en_cours=1", "recette en cours"},
		{"missing table", "DROP TABLE malt", "malt"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := newDB(t)
			if err := Save(d, []byte(sample)); err != nil {
				t.Fatal(err)
			}
			if _, err := d.Exec(tc.statement); err != nil {
				t.Fatal(err)
			}
			if _, err := Load(d); err == nil || !strings.Contains(err.Error(), tc.expected) {
				t.Fatalf("expected error containing %q, got %v", tc.expected, err)
			}
		})
	}
}

func TestStoreClosedDatabase(t *testing.T) {
	d := newDB(t)
	if err := d.Close(); err != nil {
		t.Fatal(err)
	}
	if empty, err := IsEmpty(d); err == nil || empty {
		t.Fatalf("closed database reported empty: %v, %v", empty, err)
	}
	if _, err := Load(d); err == nil {
		t.Fatal("load accepted closed database")
	}
	if err := Save(d, []byte(sample)); err == nil {
		t.Fatal("save accepted closed database")
	}
	if _, err := FontData(d, "Inter"); err == nil {
		t.Fatal("font lookup accepted closed database")
	}
}
