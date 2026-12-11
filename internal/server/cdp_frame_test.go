package server

import (
	"bufio"
	"bytes"
	"encoding/binary"
	"io"
	"net"
	"testing"
)

type frameRecorder struct {
	net.Conn
	output bytes.Buffer
	err    error
}

func (c *frameRecorder) Write(p []byte) (int, error) {
	if c.err != nil {
		return 0, c.err
	}
	return c.output.Write(p)
}

func TestDevToolsMessageLimit(t *testing.T) {
	for _, tc := range []struct {
		name string
		wire []byte
		want string
	}{
		{"exact", []byte{1, 2, 'a', 'b', 128, 1, 'c'}, "abc"},
		{"pong between fragments", []byte{1, 2, 'a', 'b', 138, 1, 'x', 128, 1, 'c'}, "abc"},
		{"combined overflow", []byte{1, 2, 'a', 'b', 128, 2, 'c', 'd'}, ""},
		{"oversize", []byte{129, 4, 'a', 'b', 'c', 'd'}, ""},
		{"truncated header", []byte{129}, ""},
		{"truncated payload", []byte{129, 2, 'x'}, ""},
		{"short length", []byte{129, 126, 0}, ""},
		{"long length", []byte{129, 127, 0}, ""},
		{"overflow length", binary.BigEndian.AppendUint64([]byte{129, 127}, ^uint64(0)), ""},
		{"close", []byte{136, 0}, ""},
		{"unsupported", []byte{143, 0}, ""},
		{"fragmented ping", []byte{9, 0}, ""},
		{"oversized pong", []byte{138, 126, 0, 126}, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			w := wsConn{c: &frameRecorder{}, br: bufio.NewReader(bytes.NewReader(tc.wire))}
			got, err := w.readLimited(3)
			if (tc.name == "combined overflow" || tc.name == "oversize") && (err == nil || err.Error() != "message DevTools trop long") {
				t.Fatalf("expected message limit error, got %v", err)
			}
			if (err != nil) != (tc.want == "") || string(got) != tc.want {
				t.Fatalf("read = %q, %v", got, err)
			}
		})
	}
}

func TestDevToolsPingDuringFragment(t *testing.T) {
	for _, failure := range []error{nil, io.ErrClosedPipe} {
		conn := &frameRecorder{err: failure}
		wire := []byte{1, 1, 'a', 137, 1, 'x', 128, 1, 'b'}
		w := wsConn{c: conn, br: bufio.NewReader(bytes.NewReader(wire))}
		got, err := w.readLimited(2)
		if err != failure {
			t.Fatalf("ping error = %v, want %v", err, failure)
		}
		if failure == nil {
			p := conn.output.Bytes()
			if string(got) != "ab" || len(p) != 7 || p[0] != 138 || p[1] != 129 || p[6]^p[2] != 'x' {
				t.Fatalf("message %q, pong %x", got, p)
			}
		}
	}
}

func TestDevToolsExtendedLengths(t *testing.T) {
	for _, n := range []int{126, 65535, 65536} {
		header := binary.BigEndian.AppendUint16([]byte{129, 126}, uint16(n))
		if n >= 65536 {
			header = binary.BigEndian.AppendUint64([]byte{129, 127}, uint64(n))
		}
		data := bytes.Repeat([]byte{'x'}, n)
		w := wsConn{br: bufio.NewReader(bytes.NewReader(append(header, data...)))}
		got, err := w.read()
		if err != nil || !bytes.Equal(got, data) {
			t.Fatalf("length %d: received %d, %v", n, len(got), err)
		}
	}
}
