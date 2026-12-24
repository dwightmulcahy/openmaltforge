package store

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
)

// Inject SQLite failures after a real change to the malt list. Both the
// persisted state and the Store's incremental-save cache must survive.
func TestSaveStatementRollbackAndRetry(t *testing.T) {
	for _, operation := range []string{
		"DELETE ON style", "INSERT ON style",
		"DELETE ON parametres", "INSERT ON parametres",
		"DELETE ON logos", "INSERT ON logos",
		"DELETE ON polices", "INSERT ON polices",
		"DELETE ON traductions", "INSERT ON traductions",
		"DELETE ON licence", "INSERT ON licence",
		"UPDATE ON html", "DELETE ON recettes WHEN OLD.en_cours=0",
		"DELETE ON recettes WHEN OLD.en_cours=1",
		"INSERT ON recettes WHEN NEW.en_cours=0",
		"INSERT ON recettes WHEN NEW.en_cours=1",
		"INSERT ON recette_malts",
	} {
		t.Run(operation, func(t *testing.T) {
			d := newDB(t)
			if err := Save(d, []byte(sample)); err != nil {
				t.Fatal(err)
			}
			before, err := Load(d)
			if err != nil {
				t.Fatal(err)
			}
			if _, err := d.Exec("CREATE TRIGGER reject_write BEFORE " + operation + " BEGIN SELECT RAISE(ABORT, 'injected failure'); END"); err != nil {
				t.Fatal(err)
			}
			s := New(d)
			next := []byte(strings.ReplaceAll(sample, "Pilsen", "Munich"))
			if err := s.Save(next); err == nil || !strings.Contains(err.Error(), "injected failure") {
				t.Fatalf("trigger did not reject save: %v", err)
			}
			if got, err := Load(d); err != nil || !bytes.Equal(got, before) {
				t.Fatalf("rollback failed: %v", err)
			}
			if _, err := d.Exec("DROP TRIGGER reject_write"); err != nil {
				t.Fatal(err)
			}
			if err := s.Save(next); err != nil {
				t.Fatal(err)
			}
			got, err := Load(d)
			if err != nil || !bytes.Equal(got, bytes.ReplaceAll(before, []byte("Pilsen"), []byte("Munich"))) {
				t.Fatalf("retry did not persist all sections: %v", err)
			}
		})
	}
}

func TestBrokenStorageCannotReturnPartialState(t *testing.T) {
	for _, statement := range []string{
		"DROP TABLE style", "DROP TABLE parametres", "DROP TABLE logos",
		"DROP TABLE polices", "DROP TABLE traductions", "DROP TABLE licence",
		"DROP TABLE recette_malts", "UPDATE recette_malts SET extra='[]'",
		"UPDATE recettes SET extra='[]' WHERE en_cours=0",
		"UPDATE bibliotheque SET extra='[]'",
		"UPDATE polices SET integree='invalid'",
		"CREATE TABLE a_remplir (unexpected TEXT)",
		"CREATE TABLE a_remplir (nom TEXT); INSERT INTO a_remplir VALUES(NULL)",
		"CREATE TABLE a_remplir (nom TEXT); INSERT INTO a_remplir VALUES('missing_table')",
	} {
		t.Run(statement, func(t *testing.T) {
			d := newDB(t)
			if err := Save(d, []byte(sample)); err != nil {
				t.Fatal(err)
			}
			if _, err := d.Exec(statement); err != nil {
				t.Fatal(err)
			}
			if got, err := Load(d); err == nil || len(got) != 0 {
				t.Fatalf("expected failure without partial data, got %d bytes, %v", len(got), err)
			}
		})
	}
}

func TestIncompatibleSaveSchemas(t *testing.T) {
	for _, statement := range []string{
		"ALTER TABLE parametres ADD COLUMN unexpected TEXT",
		"ALTER TABLE polices ADD COLUMN unexpected TEXT",
		"ALTER TABLE traductions ADD COLUMN unexpected TEXT",
		"DROP TABLE polices",
	} {
		t.Run(statement, func(t *testing.T) {
			d := newDB(t)
			if _, err := d.Exec(statement); err != nil {
				t.Fatal(err)
			}
			if err := Save(d, []byte(sample)); err == nil {
				t.Fatal("accepted incompatible schema")
			}
			var count int
			if err := d.QueryRow("SELECT count(*) FROM malt").Scan(&count); err != nil || count != 0 {
				t.Fatalf("partial save: rows=%d err=%v", count, err)
			}
		})
	}
}

func TestFontFallbackAndNames(t *testing.T) {
	d, source := newDB(t), newDB(t)
	if err := source.Close(); err != nil {
		t.Fatal(err)
	}
	if err := SaveFrom(d, []byte(sample), source); err == nil {
		t.Fatal("closed font source accepted")
	}
	for _, tc := range []struct {
		value any
		want  string
	}{{true, "true"}, {false, ""}, {float64(0), ""}, {float64(3), "3"}} {
		if got := nameOf(tc.value); got != tc.want {
			t.Errorf("nameOf(%v) = %q", tc.value, got)
		}
	}
	if err := Save(d, []byte(`{"kv":{"equip":{"fonts":[42]}}}`)); err == nil {
		t.Fatal("unreadable font entry accepted")
	}
	state := []byte(`{"styles":[{"name":"Light"},{"name":"Dark"}],"kv":{"equip":{"fonts":[{"n":"Valid","d":"data:font/ttf;base64,AAAA"}]}}}`)
	if err := Save(d, state); err != nil {
		t.Fatal(err)
	}
	got, err := Load(d)
	if err != nil || !json.Valid(got) || !bytes.Contains(got, []byte("Dark")) || !bytes.Contains(got, []byte("Valid")) {
		t.Fatalf("invalid style or font round trip: %s, %v", got, err)
	}
}
