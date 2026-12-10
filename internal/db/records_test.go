package db

import (
	"bytes"
	"encoding/json"
	"reflect"
	"testing"
)

func assertRecordJSON(t *testing.T, got []byte, want string) {
	t.Helper()
	var a, b any
	for _, item := range []struct {
		raw  []byte
		dest *any
	}{{got, &a}, {[]byte(want), &b}} {
		dec := json.NewDecoder(bytes.NewReader(item.raw))
		dec.UseNumber()
		if err := dec.Decode(item.dest); err != nil {
			t.Fatalf("invalid JSON %q: %v", item.raw, err)
		}
	}
	if !reflect.DeepEqual(a, b) {
		t.Fatalf("record mismatch: got %s, want %s", got, want)
	}
}

func TestRecordListRoundTrip(t *testing.T) {
	d, _ := open(t)
	if _, err := Migrate(d, ""); err != nil {
		t.Fatal(err)
	}
	spec := Lists[0]
	first := `{"name":"Pilsen","ebc":3.5,"stock":2.00,"future":{"notes":"<&>"},"maltier":null}`
	second := `{"name":"Munich","ebc":"unknown","stock":12}`
	for i, raw := range []string{first, second} {
		if err := UpsertList(d, spec, i+1, json.RawMessage(raw)); err != nil {
			t.Fatal(err)
		}
	}
	var b bytes.Buffer
	if err := WriteList(d, spec, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), "["+first+","+second+"]")
	replacement := `{"name":"Pale","ebc":5}`
	if err := UpsertList(d, spec, 1, json.RawMessage(replacement)); err != nil {
		t.Fatal(err)
	}
	b.Reset()
	if err := WriteList(d, spec, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), "["+replacement+","+second+"]")
	if err := UpsertList(d, spec, 3, json.RawMessage("[]")); err == nil {
		t.Fatal("accepted non-object list entry")
	}
}

func TestRecipeRecordRoundTrip(t *testing.T) {
	d, _ := open(t)
	if _, err := Migrate(d, ""); err != nil {
		t.Fatal(err)
	}
	if id, err := CurrentRecipe(d); err != nil || id != 0 {
		t.Fatalf("empty current recipe = %d, %v", id, err)
	}
	raw := `{"name":"IPA","malts":[{"n":"Pilsen","g":1250,"extraField":true},{"n":"Munich","g":500}],"hops":[],"water":[1,2],"notes":"test","future":false}`
	id, err := InsertRecipe(d, json.RawMessage(raw), true)
	if err != nil {
		t.Fatal(err)
	}
	if got, err := CurrentRecipe(d); err != nil || got != id {
		t.Fatalf("current recipe = %d, %v; want %d", got, err, id)
	}
	var b bytes.Buffer
	if err := WriteRecipe(d, id, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), raw)
	if _, err := InsertRecipe(d, json.RawMessage("[]"), false); err == nil {
		t.Fatal("accepted non-object recipe")
	}
	if _, err := InsertRecipe(d, json.RawMessage(raw), true); err == nil {
		t.Fatal("accepted duplicate current recipe")
	}
	b.Reset()
	if err := WriteRecipe(d, id+100, &b); err == nil {
		t.Fatal("missing recipe was accepted")
	}
	exec(t, d, "UPDATE recettes SET listes='unknown' WHERE en_cours=1")
	if err := WriteRecipe(d, id, &b); err == nil {
		t.Fatal("unknown persisted list was accepted")
	}
}

func TestLibraryAndHTMLRecords(t *testing.T) {
	d, _ := open(t)
	if _, err := Migrate(d, ""); err != nil {
		t.Fatal(err)
	}
	entry := `{"id":"ipa-1","name":"IPA","recipe":{"name":"IPA","hops":[{"n":"Citra","g":50}]},"future":true}`
	render := `{"id":"ipa-1","name":"IPA","code":"<h1>IPA</h1>"}`
	if err := UpsertHtml(d, 1, json.RawMessage(render)); err != nil {
		t.Fatal(err)
	}
	if err := UpsertBiblio(d, 1, json.RawMessage(entry)); err != nil {
		t.Fatal(err)
	}
	if err := LinkHtml(d); err != nil {
		t.Fatal(err)
	}
	var linked int
	if err := d.QueryRow("SELECT bibliotheque_id FROM html WHERE id=1").Scan(&linked); err != nil || linked != 1 {
		t.Fatalf("HTML link = %d, %v", linked, err)
	}
	var b bytes.Buffer
	if err := WriteBiblio(d, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), "["+entry+"]")
	b.Reset()
	if err := WriteHtml(d, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), "["+render+"]")
	replacement := `{"id":"ipa-1","name":"Updated","recipe":null}`
	if err := UpsertBiblio(d, 1, json.RawMessage(replacement)); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := d.QueryRow("SELECT count(*) FROM recettes").Scan(&count); err != nil || count != 0 {
		t.Fatalf("old recipe still present: %d, %v", count, err)
	}
	b.Reset()
	if err := WriteBiblio(d, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), "["+replacement+"]")
	if err := DeleteBiblioFrom(d, 1); err != nil {
		t.Fatal(err)
	}
	b.Reset()
	if err := WriteBiblio(d, &b); err != nil {
		t.Fatal(err)
	}
	assertRecordJSON(t, b.Bytes(), "[]")
	if err := d.QueryRow("SELECT count(*) FROM html WHERE bibliotheque_id IS NULL").Scan(&count); err != nil || count != 1 {
		t.Fatalf("deleted library link was not cleared: %d, %v", count, err)
	}
}
