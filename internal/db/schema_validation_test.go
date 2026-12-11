package db

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"math"
	"reflect"
	"testing"
)

func TestOrderedJSONValidation(t *testing.T) {
	for _, raw := range []string{"", "  ", "null", " null\n"} {
		got, err := Ordered(json.RawMessage(raw))
		if err != nil || got != nil {
			t.Errorf("empty input %q = %v, %v", raw, got, err)
		}
	}
	for _, raw := range []string{
		"{", `{"a":1`, `{"a":`, `{"a":}`, `{a:1}`,
		`{"a":1,}`, `{} {}`, `{} null`, `{} garbage`,
		`[]`, `42`, `?`,
	} {
		if got, err := Ordered(json.RawMessage(raw)); err == nil {
			t.Errorf("accepted malformed input %q as %v", raw, got)
		}
	}
	got, err := Ordered(json.RawMessage("  {\"z\":1.00,\"a\":null,\"z\":\"x\"} \n"))
	want := []KV{
		{"z", json.RawMessage("1.00")},
		{"a", json.RawMessage("null")},
		{"z", json.RawMessage(`"x"`)},
	}
	if err != nil || !reflect.DeepEqual(got, want) {
		t.Fatalf("ordered data = %v, %v; want %v", got, err, want)
	}
}

func TestColumnValuePreservesJSONTypes(t *testing.T) {
	for _, tc := range []struct {
		name, raw string
		real      bool
		want      any
		ok        bool
	}{
		{"empty", "", true, nil, false},
		{"number", " -1.25 ", true, -1.25, true},
		{"precision", "1.00", true, nil, false},
		{"overflow", "1e999", true, nil, false},
		{"bad number", "1oops", true, nil, false},
		{"bad string", `"unterminated`, false, nil, false},
		{"string", `"<&>"`, false, "<&>", true},
		{"number in text", "12", false, nil, false},
		{"string in real", `"12"`, true, nil, false},
		{"null", "null", true, nil, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			v, ok := columnValue(Col{Real: tc.real}, json.RawMessage(tc.raw))
			if ok != tc.ok || !reflect.DeepEqual(v, tc.want) {
				t.Fatalf("column value = %v, %v; want %v, %v", v, ok, tc.want, tc.ok)
			}
		})
	}
}

func TestObjectWriterSQLValues(t *testing.T) {
	var b bytes.Buffer
	w := ObjWriter{B: &b}
	w.Begin()
	cols := []Col{{Key: "name"}, {Key: "missing"}, {Key: "gravity", Real: true}}
	if err := w.Cols(cols, []any{[]byte("<&>"), nil, 1.05}); err != nil {
		t.Fatal(err)
	}
	if err := w.Extra(sql.NullString{}); err != nil {
		t.Fatal(err)
	}
	if err := w.Extra(sql.NullString{Valid: true, String: `{"custom":1.00}`}); err != nil {
		t.Fatal(err)
	}
	w.End()
	if got, want := b.String(), `{"name":"<&>","gravity":1.05,"custom":1.00}`; got != want {
		t.Fatalf("serialized SQL fields = %s; want %s", got, want)
	}
	b.Reset()
	w.Begin()
	if err := w.Cols([]Col{{Key: "bad"}}, []any{math.Inf(1)}); err == nil {
		t.Fatal("accepted non-JSON SQL value")
	}
	if err := w.Extra(sql.NullString{Valid: true, String: `{"bad":1`}); err == nil {
		t.Fatal("accepted truncated persisted extra")
	}
	if _, err := Marshal(make(chan int)); err == nil {
		t.Fatal("accepted unsupported JSON value")
	}
}
