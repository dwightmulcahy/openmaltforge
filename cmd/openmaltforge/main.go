// OpenMaltForge — application de bureau : serveur local (127.0.0.1) qui sert l'interface embarquée et
// gère la base SQLite, affichée dans une fenêtre Chromium en mode application.
//
//	openmaltforge                     ouvre la fenêtre
//	openmaltforge --no-browser        serveur seul (affiche l'adresse) — utilisé par les tests
//	openmaltforge --port 8765         port d'écoute (sinon 8765, ou un port libre)
//	openmaltforge --dossier <chemin>  dossier de données (défaut ~/OpenMaltForge ; variable OPENMALTFORGE_DIR ;
//	                              au 1er lancement, reprise de ~/OpenBrew/openbrew.sqlite
//	                              ou ~/BrewCraft/brewcraft.sqlite)
//	openmaltforge --version
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"openmaltforge/internal/config"
	"openmaltforge/internal/db"
	"openmaltforge/internal/desktop"
	"openmaltforge/internal/logging"
	"openmaltforge/internal/server"
	"openmaltforge/web"
)

func home() string {
	h, err := os.UserHomeDir()
	if err != nil {
		h = "."
	}
	return h
}

func dataDir() string {
	if d := os.Getenv("OPENMALTFORGE_DIR"); d != "" {
		return d
	}
	return filepath.Join(home(), "OpenMaltForge")
}

// legacyDirs : dossiers de données des anciens noms (OpenBrew 5.x, puis BrewCraft), dont la base est reprise au
// premier lancement, dans cet ordre.
func legacyDirs() []string {
	ob, bc := os.Getenv("OPENBREW_DIR"), os.Getenv("BREWCRAFT_DIR")
	if ob == "" {
		ob = filepath.Join(home(), "OpenBrew")
	}
	if bc == "" {
		bc = filepath.Join(home(), "BrewCraft")
	}
	return []string{ob, bc}
}

// quiet : mode serveur seul (tests) — pas de boîte de dialogue graphique, message sur la sortie d'erreur.
var quiet bool

func fail(msg string) {
	if quiet {
		fmt.Fprintln(os.Stderr, "OpenMaltForge : "+msg)
	} else {
		desktop.Alert(msg)
	}
	os.Exit(1)
}

func main() {
	if err := runCLI(context.Background()); err != nil {
		fail(err.Error())
	}
}

func runCLI(parent context.Context) error {
	noBrowser := flag.Bool("no-browser", false, "run the server without opening a browser")
	port := flag.String("port", "8765", "listening port (0 selects a free port)")
	dir := flag.String("data-dir", dataDir(), "data directory")
	flag.StringVar(dir, "dossier", *dir, "alias for --data-dir")
	showVersion := flag.Bool("version", false, "print the application version")
	flag.Parse()
	quiet = *noBrowser
	if *showVersion {
		fmt.Println("OpenMaltForge", config.Version)
		return nil
	}
	network, err := networkOptions(*noBrowser)
	if err != nil {
		// Invalid network configuration is a headless startup error.
		quiet = true
		return err
	}
	var logOutput io.Writer = os.Stderr
	if network != nil {
		events := &logging.DiagnosticLog{}
		logOutput = io.MultiWriter(os.Stderr, events)
		network.Diagnostics = events.Handler(config.Version, time.Now(), filepath.IsAbs(os.Getenv("OPENMALTFORGE_PDF_SOCKET")))
	}
	logger, err := logging.New(logOutput, os.Getenv("OPENMALTFORGE_LOG_LEVEL"))
	if err != nil {
		return err
	}
	logger.Info("application_start", "version", config.Version, "headless", *noBrowser)
	defer logger.Info("application_stop")
	/* reprise de la base d’OpenBrew / BrewCraft seulement pour le dossier par défaut (pas avec --dossier, ni dans les tests) */
	var legacy []string
	dirSet := false
	flag.Visit(func(f *flag.Flag) { dirSet = dirSet || f.Name == "dossier" || f.Name == "data-dir" })
	if !dirSet && os.Getenv("OPENMALTFORGE_DIR") == "" {
		legacy = legacyDirs()
	}
	srv, err := server.Open(*dir, web.FS, legacy...)
	if err != nil {
		logger.Error("database_open_failed")
		return startupDatabaseError(err)
	}
	defer srv.Close()
	logger.Info("database_opened", "legacy_imported", srv.Imported != "", "migration_backup_created", srv.Backup != "")
	reportMigration(os.Stdout, srv.Imported, srv.Backup)
	handler := srv.Handler()
	if network != nil {
		handler, err = srv.NetworkHandler(*network)
		if err != nil {
			return err
		}
		logger.Info("authenticated_network_mode")
	}
	ln, err := listenCLI(*port, network != nil, net.Listen)
	if err != nil {
		return err
	}
	appURL := fmt.Sprintf("http://localhost:%d/", ln.Addr().(*net.TCPAddr).Port)
	hs := &http.Server{Handler: logging.Requests(logger, handler), ReadHeaderTimeout: 10 * time.Second}
	if network != nil {
		hs.ReadTimeout = 30 * time.Second
		hs.WriteTimeout = 90 * time.Second
		hs.IdleTimeout = 30 * time.Second
		hs.MaxHeaderBytes = 32 << 10
	}
	fmt.Println("OpenMaltForge", config.Version, "-", appURL)
	fmt.Println("Database:", srv.Path())
	if *noBrowser {
		ctx, stop := signal.NotifyContext(parent, os.Interrupt, syscall.SIGTERM)
		defer stop()
		return server.ServeUntilCanceled(ctx, hs, ln, 20*time.Second)
	}
	defer hs.Close()
	go hs.Serve(ln)
	if desktop.InstallDesktop() {
		time.Sleep(1500 * time.Millisecond) // laisse le bureau repérer la nouvelle entrée de menu
	}
	b := desktop.FindBrowser()
	if b == "" {
		return errors.New("no Chromium-based browser found. Install Microsoft Edge, Google Chrome, Chromium or Brave and restart OpenMaltForge")
	}
	t0 := time.Now()
	srv.TouchPing()
	cmd := desktop.AppCommand(b, appURL, filepath.Join(*dir, ".profil"))
	if err := cmd.Start(); err != nil {
		return fmt.Errorf("cannot open the application window: %w", err)
	}
	_ = cmd.Wait()
	// Navigateur terminé : fenêtre fermée → arrêt. S'il a rendu la main tout de suite (Brave, Edge,
	// snap…), la fenêtre vit dans un autre processus : on reste actif tant qu'elle envoie des battements.
	if time.Since(t0) > 8*time.Second {
		return nil
	}
	for time.Since(srv.LastPing()) < server.PingTimeout {
		time.Sleep(time.Second)
	}
	return nil
}

func reportMigration(w io.Writer, imported, backup string) {
	if imported != "" {
		fmt.Fprintln(w, "Imported database:", imported)
	}
	if backup != "" {
		fmt.Fprintln(w, "Pre-migration backup:", backup)
	}
}

func listenCLI(port string, network bool, listen func(string, string) (net.Listener, error)) (net.Listener, error) {
	ln, err := listen("tcp", "127.0.0.1:"+port)
	if err == nil {
		return ln, nil
	}
	if network {
		return nil, errors.New("cannot bind the configured network-mode port")
	}
	ln, err = listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, fmt.Errorf("cannot start server: %w", err)
	}
	return ln, nil
}

// Translate at the CLI boundary. The browser uses the original messages as
// dictionary keys for the selected UI language.
func startupDatabaseError(err error) error {
	if errors.Is(err, db.ErrTropRecente) {
		return fmt.Errorf("cannot open database: created by a newer version of OpenMaltForge. Update OpenMaltForge (maximum supported schema: %d)", db.Latest())
	}
	detail := strings.TrimPrefix(err.Error(), "ouverture de la base ")
	return errors.New("cannot open database: " + detail)
}
