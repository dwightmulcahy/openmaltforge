package main

import (
	"bytes"
	"context"
	"errors"
	"testing"
)

func TestRun(t *testing.T) {
	t.Setenv("OPENMALTFORGE_BROWSER", "test-browser")
	for _, tc := range []struct {
		name string
		args []string
		err  error
		code int
		call bool
	}{
		{"valid", []string{"--socket", "/tmp/test.sock"}, nil, 0, true},
		{"worker failure", []string{"--socket", "/tmp/test.sock"}, errors.New("worker failed"), 1, true},
		{"help", []string{"--help"}, nil, 0, false},
		{"bad flag", []string{"--bad"}, nil, 2, false},
		{"extra argument", []string{"extra"}, nil, 2, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			called := false
			var out bytes.Buffer
			ctx := context.Background()
			got := run(ctx, tc.args, &out, func(c context.Context, socket, browser string) error {
				called = true
				if c != ctx || socket != "/tmp/test.sock" || browser != "test-browser" {
					t.Fatalf("unexpected worker config: %s %s", socket, browser)
				}
				return tc.err
			})
			if got != tc.code || called != tc.call {
				t.Fatalf("exit %d call %t, want %d %t", got, called, tc.code, tc.call)
			}
		})
	}
}
