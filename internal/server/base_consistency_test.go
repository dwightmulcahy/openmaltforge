package server

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"
)

func TestBaseSwitchKeepsLiveDatabaseOnMarkerFailure(t *testing.T) {
	dir := t.TempDir()
	s, ts := newServer(t, dir)
	original := s.Path()
	if r, b := do(t, "PUT", ts.URL+"/api/etat", []byte(etat), w1); r.StatusCode != 204 {
		t.Fatalf("write original state: %d %s", r.StatusCode, b)
	}
	marker := filepath.Join(dir, ActiveFile)
	if err := os.RemoveAll(marker); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(marker, 0700); err != nil {
		t.Fatal(err)
	}
	if err := s.CreateBase("Candidate", []byte(`{"malts":[],"kv":{"equip":{},"recipe":{}}}`)); err == nil {
		t.Fatal("expected active marker write failure")
	}
	if got := s.Path(); got != original {
		t.Fatalf("failed switch changed live database: %s", got)
	}
	if r, b := do(t, "GET", ts.URL+"/api/etat", nil, nil); r.StatusCode != 200 || !bytes.Contains(b, []byte("Pilsen")) {
		t.Fatalf("original database not usable: %d %s", r.StatusCode, b)
	}
	if err := os.Remove(marker); err != nil {
		t.Fatal(err)
	}
	if err := s.OpenBase("Candidate"); err != nil {
		t.Fatal(err)
	}
	if got := filepath.Base(s.Path()); got != "Candidate.sqlite" {
		t.Fatalf("retry did not activate candidate: %s", got)
	}
	if got, err := os.ReadFile(marker); err != nil || string(got) != "Candidate.sqlite" {
		t.Fatalf("retry marker = %q, %v", got, err)
	}
}

func TestConcurrentBaseCreationDoesNotOverwrite(t *testing.T) {
	s, _ := newServer(t, t.TempDir())
	state := []byte(`{"malts":[],"kv":{"equip":{},"recipe":{}}}`)
	var wg sync.WaitGroup
	errs := make(chan error, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			errs <- s.CreateBase("Concurrent", state)
		}()
	}
	wg.Wait()
	close(errs)
	successes, duplicates := 0, 0
	for err := range errs {
		switch {
		case err == nil:
			successes++
		case errors.Is(err, errExiste):
			duplicates++
		default:
			t.Fatalf("unexpected creation error: %v", err)
		}
	}
	if successes != 1 || duplicates != 1 {
		t.Fatalf("successes = %d, duplicates = %d", successes, duplicates)
	}
	if filepath.Base(s.Path()) != "Concurrent.sqlite" {
		t.Fatalf("wrong active database: %s", s.Path())
	}
}
