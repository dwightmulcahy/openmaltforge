// omf-pdf-renderer runs the sandboxed Chromium PDF worker without database access.
package main

import (
	"context"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"syscall"

	"openmaltforge/internal/desktop"
	"openmaltforge/internal/server"
)

func run(ctx context.Context, args []string, stderr io.Writer, serve func(context.Context, string, string) error) int {
	flags := flag.NewFlagSet("omf-pdf-renderer", flag.ContinueOnError)
	flags.SetOutput(stderr)
	socket := flags.String("socket", "", "absolute Unix socket path")
	if err := flags.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return 0
		}
		return 2
	}
	if flags.NArg() != 0 {
		fmt.Fprintln(stderr, "unexpected positional arguments")
		return 2
	}
	if err := serve(ctx, *socket, desktop.FindBrowser()); err != nil {
		fmt.Fprintln(stderr, err)
		return 1
	}
	return 0
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	code := run(ctx, os.Args[1:], os.Stderr, server.ServePDFWorker)
	stop()
	os.Exit(code)
}
