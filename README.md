# OpenMaltForge v6.15.12

[Documentation française](README.fr.md)

Desktop beer recipe design application. A single Go executable embeds the framework-free JavaScript interface and manages a SQLite database, displayed in a Chromium application window (Edge, Chrome, Chromium or Brave).

## Getting started

- **Linux:** install `openmaltforge_<version>_amd64.deb` (OpenMaltForge menu), or run `openmaltforge_<version>_linux_amd64`.
- **Windows:** run `OpenMaltForge_<version>.exe`.
- **macOS:** extract `OpenMaltForge_<version>_macos.zip` (universal Apple Silicon and Intel app), move OpenMaltForge.app to Applications, and right-click > Open on first launch (unsigned application).

The database is stored in `~/OpenMaltForge/openmaltforge.sqlite`. On first launch, an existing OpenBrew 5.x database (`~/OpenBrew/openbrew.sqlite`), BrewCraft 4.x database (`~/BrewCraft/brewcraft.sqlite`), or newest BrewCraft 3.x database (`brewcraft_<version>.sqlite`) is migrated without modifying the original. A backup is written to `~/OpenMaltForge/sauvegardes/` before schema upgrades.

Save changes using the Save button or automatic saving (Settings). English is the default for new installations; language preferences can be changed in Settings.

Options: `--no-browser` (server only, prints its address), `--port <n>`, `--data-dir <path>` (also accepts `--dossier` or the `OPENMALTFORGE_DIR` environment variable), `--version`. Set `OPENMALTFORGE_BROWSER` to select a browser.

## Repository layout

- `cmd/openmaltforge/`: desktop or headless entry point.
- `internal/db/`: pure-Go SQLite and versioned migrations.
- `internal/store/`: SQLite and application JSON conversion.
- `internal/server/`: local HTTP server and application API.
- `internal/desktop/`: Chromium window, Linux menu entry and icons.
- `web/`: embedded interface, styles, scripts and libraries.
- `packaging/deb/`, `scripts/build.sh`: release packaging.
- `dev/`: end-to-end tests, icons, BJCP data and generators.

## Useful features

- **Batch number:** year and chronological rank of the brewing date among library recipes brewed that year, excluding imported recipes (for example, 2026#12).
- **Export:** Settings > Export database downloads a SQLite copy named YYYYMMDD_openmaltforge.sqlite, including unsaved changes.
- **Change database:** Settings > Change database validates and upgrades another SQLite file and backs up the previous database in sauvegardes/.

## Fonts

Only freely licensed Google Fonts are stored in the database. Interface fonts cannot be deleted. Other fonts can be replaced when removed (Inter by default). Covered By Your Grace is the default slanted-banner font; the non-free Superscratchy font was removed.

## Development

```bash
go test ./...
npm install --prefix dev/tests --no-audit --no-fund
node dev/tests/e2e.js
scripts/build.sh
```

Go 1.24 is required. End-to-end tests use playwright-core and a system Chromium browser. See dev/README.md for additional development details.
