package server

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"openmaltforge/internal/desktop"
)

// MailTo ouvre la fenêtre de rédaction du logiciel de mail avec les fichiers joints (remplacée par les tests).
var MailTo = desktop.MailTo

// mailFile : nom de fichier sûr (sans dossier ni caractère interdit), "" s'il ne reste rien.
func mailFile(n string) string {
	n = filepath.Base(strings.ReplaceAll(n, `\`, "/"))
	n = strings.Map(func(r rune) rune {
		if r < 32 || strings.ContainsRune(`/\:*?"<>|`, r) {
			return '_'
		}
		return r
	}, n)
	n = strings.TrimSpace(n)
	if n == "." || n == ".." || strings.Trim(n, "._") == "" {
		return ""
	}
	return n
}

// mail (6.16.3) : POST {sujet, fichiers: [{nom, b64}]} → fichiers écrits dans <dossier>/envois/<date>/ (dossier visible :
// les logiciels de mail en bac à sable — snap, flatpak — ne lisent pas les dossiers cachés), puis fenêtre de rédaction du
// logiciel de mail avec ces pièces jointes. Les envois de plus de 7 jours sont effacés.
func (s *Server) mail(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "méthode non autorisée", http.StatusMethodNotAllowed)
		return
	}
	if !writeAllowed(w, r) {
		return
	}
	var in struct {
		Sujet    string `json:"sujet"`
		Fichiers []struct {
			Nom string `json:"nom"`
			B64 string `json:"b64"`
		} `json:"fichiers"`
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<20))
	if err == nil {
		err = json.Unmarshal(b, &in)
	}
	if err != nil || len(in.Fichiers) == 0 {
		http.Error(w, "demande d'envoi invalide", http.StatusBadRequest)
		return
	}
	root := filepath.Join(s.dir, "envois")
	if l, err := os.ReadDir(root); err == nil {
		for _, e := range l {
			if i, err := e.Info(); err == nil && e.IsDir() && time.Since(i.ModTime()) > 7*24*time.Hour {
				os.RemoveAll(filepath.Join(root, e.Name()))
			}
		}
	}
	dir := filepath.Join(root, time.Now().Format("20060102-150405.000"))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	var paths []string
	for _, f := range in.Fichiers {
		n := mailFile(f.Nom)
		data, err := base64.StdEncoding.DecodeString(f.B64)
		if n == "" || err != nil {
			http.Error(w, "fichier invalide : "+f.Nom, http.StatusBadRequest)
			return
		}
		p := filepath.Join(dir, n)
		if err := os.WriteFile(p, data, 0o644); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		paths = append(paths, p)
	}
	if os.Getenv("OPENMALTFORGE_MAIL_DRY") == "" {
		if err := MailTo(in.Sujet, paths); err != nil {
			http.Error(w, "ouverture du logiciel de mail impossible : "+err.Error(), http.StatusInternalServerError)
			return
		}
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	json.NewEncoder(w).Encode(map[string]any{"dossier": dir, "fichiers": paths})
}
