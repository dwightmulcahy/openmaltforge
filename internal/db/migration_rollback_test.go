package db

import (
	"database/sql"
	"os"
	"strings"
	"testing"
)

func TestMigrationRejectsMalformedLegacyRecords(t *testing.T) {
	for _, tc := range []struct {
		name, setup, insert, expected string
	}{
		{"ingredient", "CREATE TABLE malt(id INTEGER PRIMARY KEY, nom TEXT, donnees TEXT)", "INSERT INTO malt VALUES(1,'Bad','not-json')", "table malt"},
		{"recipe", "CREATE TABLE recette(cle TEXT PRIMARY KEY, valeur TEXT)", "INSERT INTO recette VALUES('name','not-json')", "recette en cours"},
		{"library", "CREATE TABLE bibliotheque(id INTEGER PRIMARY KEY, nom TEXT, donnees TEXT)", "INSERT INTO bibliotheque VALUES(1,'Bad','not-json')", "table bibliotheque"},
		{"html", "CREATE TABLE html(id INTEGER PRIMARY KEY, nom TEXT, donnees TEXT)", "INSERT INTO html VALUES(1,'Bad','not-json')", "table html"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d, _ := open(t)
			exec(t, d, tc.setup, tc.insert)
			backup, err := Migrate(d, t.TempDir())
			if err == nil || !strings.Contains(err.Error(), tc.expected) {
				t.Fatalf("expected migration error containing %q, got %v", tc.expected, err)
			}
			if v, err := SchemaVersion(d); err != nil || v != 1 {
				t.Fatalf("failed migration advanced schema: %d, %v", v, err)
			}
			names, err := tableNames(d)
			if err != nil {
				t.Fatal(err)
			}
			for name := range names {
				if strings.HasSuffix(name, "_v1") {
					t.Fatalf("failed transaction left renamed table %q", name)
				}
			}
			if !names["recette"] || !names["malt"] || names["recettes"] {
				t.Fatalf("legacy schema not restored: %v", names)
			}
			raw, err := os.ReadFile(backup)
			if err != nil || !IsSQLite(raw) {
				t.Fatalf("original backup unavailable: %v", err)
			}
		})
	}
}

func TestUnknownStyleMigrationRollsBack(t *testing.T) {
	d, _ := open(t)
	exec(t, d, "CREATE TABLE style(id INTEGER PRIMARY KEY, unexpected TEXT)", "INSERT INTO style VALUES(1,'preserve')")
	if _, err := Migrate(d, t.TempDir()); err == nil || !strings.Contains(err.Error(), "table style") {
		t.Fatalf("unexpected migration result: %v", err)
	}
	if v, err := SchemaVersion(d); err != nil || v != 0 {
		t.Fatalf("schema advanced: %d, %v", v, err)
	}
	var value string
	if err := d.QueryRow("SELECT unexpected FROM style WHERE id=1").Scan(&value); err != nil || value != "preserve" {
		t.Fatalf("legacy data changed: %q, %v", value, err)
	}
	names, err := tableNames(d)
	if err != nil || len(names) != 1 || !names["style"] {
		t.Fatalf("partial schema persisted: %v, %v", names, err)
	}
}

func TestWaterMigrationPreservesUnconvertibleValues(t *testing.T) {
	d, _ := open(t)
	exec(t, d, "CREATE TABLE eaux(id INTEGER PRIMARY KEY,nom TEXT,extra TEXT)",
		"INSERT INTO eaux VALUES(1,'Unknown','{\"prix_l\":\"unknown\",\"stock\":null,\"note\":\"keep\"}')",
		"PRAGMA user_version=2")
	if _, err := Migrate(d, ""); err != nil {
		t.Fatal(err)
	}
	var price, stock sql.NullFloat64
	var extra string
	if err := d.QueryRow("SELECT prix_l,stock,extra FROM eaux").Scan(&price, &stock, &extra); err != nil {
		t.Fatal(err)
	}
	if price.Valid || stock.Valid || extra != "{\"prix_l\":\"unknown\",\"stock\":null,\"note\":\"keep\"}" {
		t.Fatalf("unconvertible data changed: %v %v %s", price, stock, extra)
	}
}
