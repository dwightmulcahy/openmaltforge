// omf-pdf-renderer runs the sandboxed Chromium PDF worker without database access.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"openmaltforge/internal/desktop"
	"openmaltforge/internal/server"
)

func main() {
	socket := flag.String("socket", "", "absolute Unix socket path")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := server.ServePDFWorker(ctx, *socket, desktop.FindBrowser()); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
