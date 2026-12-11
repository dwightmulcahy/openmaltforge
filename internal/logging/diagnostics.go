package logging

import (
	"encoding/json"
	"html/template"
	"net/http"
	"runtime"
	"strconv"
	"sync"
	"time"
)

// Event contains only allowlisted structured application metadata. No raw
// request bodies, credentials, URL queries, filesystem paths or stderr.
type Event struct {
	Time       time.Time `json:"time"`
	Level      string    `json:"level"`
	Message    string    `json:"msg"`
	RequestID  string    `json:"request_id,omitempty"`
	Method     string    `json:"method,omitempty"`
	Route      string    `json:"route,omitempty"`
	Status     int       `json:"status,omitempty"`
	DurationMS int64     `json:"duration_ms,omitempty"`
}

const diagnosticCapacity = 500

// DiagnosticLog is a bounded, concurrency-safe, in-memory ring buffer.
type DiagnosticLog struct {
	mu     sync.Mutex
	events [diagnosticCapacity]Event
	next   int
	count  int
}

func knownEvent(s string) bool {
	switch s {
	case "application_start", "application_stop", "database_opened", "database_open_failed", "authenticated_network_mode", "http_request":
		return true
	}
	return false
}

func knownLevel(s string) bool {
	switch s {
	case "DEBUG", "INFO", "WARN", "ERROR":
		return true
	}
	return false
}

// Write implements io.Writer for slog's JSON handler. Unknown event names
// and unrecognized fields are discarded, never displayed to the operator.
func (d *DiagnosticLog) Write(p []byte) (int, error) {
	if len(p) > 4096 {
		return len(p), nil
	}
	var e Event
	if json.Unmarshal(p, &e) != nil || !knownEvent(e.Message) || !knownLevel(e.Level) || e.Time.IsZero() {
		return len(p), nil
	}
	if e.Message == "http_request" {
		if _, err := strconv.ParseUint(e.RequestID, 10, 64); err != nil {
			e.RequestID = ""
		}
		e.Method = methodLabel(e.Method)
		if e.Route != "static" && e.Route != "unknown_api" && e.Route != "/api/pdfsrc/:id" {
			e.Route = routeLabel(e.Route)
		}
		if e.Status < 100 || e.Status > 599 {
			e.Status = 0
		}
		if e.DurationMS < 0 {
			e.DurationMS = 0
		}
	} else {
		e.RequestID, e.Method, e.Route, e.Status, e.DurationMS = "", "", "", 0, 0
	}
	d.mu.Lock()
	d.events[d.next] = e
	d.next = (d.next + 1) % diagnosticCapacity
	if d.count < diagnosticCapacity {
		d.count++
	}
	d.mu.Unlock()
	return len(p), nil
}

func (d *DiagnosticLog) snapshot(level string, limit int) ([]Event, int) {
	d.mu.Lock()
	defer d.mu.Unlock()
	out := make([]Event, 0, limit)
	for i := 0; i < d.count && len(out) < limit; i++ {
		e := d.events[(d.next-1-i+diagnosticCapacity)%diagnosticCapacity]
		if level == "" || e.Level == level {
			out = append(out, e)
		}
	}
	return out, d.count
}

type diagnosticView struct {
	Version            string  `json:"version"`
	UptimeSeconds      int64   `json:"uptime_seconds"`
	Platform           string  `json:"platform"`
	RendererConfigured bool    `json:"pdf_renderer_configured"`
	Retained           int     `json:"retained"`
	Capacity           int     `json:"capacity"`
	Level              string  `json:"level"`
	Limit              int     `json:"limit"`
	Events             []Event `json:"events"`
}

var diagnosticPage = template.Must(template.New("admin").Parse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>OpenMaltForge Diagnostics</title><style>
body{font:16px system-ui,sans-serif;background:#141719;color:#ebeeed;margin:0}
main{max-width:1200px;margin:auto;padding:24px} a{color:#9bd5ae}
.summary{display:flex;gap:18px;flex-wrap:wrap;margin:24px 0}.tile{background:#23282b;padding:16px;border-radius:8px;flex:1;min-width:145px}
.tile small{display:block;color:#b5bfc0} .tile strong{display:block;font-size:20px;margin-top:6px}
form{display:flex;gap:12px;align-items:center;flex-wrap:wrap}select,input,button{font:inherit;padding:8px}
.table{overflow:auto;margin-top:20px}table{border-collapse:collapse;width:100%;text-align:left}
th,td{border-bottom:1px solid #424a4b;padding:10px;white-space:nowrap}
.ERROR{color:#ffb4a9}.WARN{color:#f6cf77}.muted{color:#b5bfc0}
</style></head><body><main><a href="/">Return to OpenMaltForge</a>
<h1>Admin diagnostics</h1><p class="muted">Authenticated application events only. Logs are retained in memory and reset at restart.</p>
<div class="summary"><div class="tile"><small>Version / platform</small><strong>{{.Version}}</strong>{{.Platform}}</div>
<div class="tile"><small>Uptime</small><strong>{{.UptimeSeconds}} s</strong></div>
<div class="tile"><small>Retained events</small><strong>{{.Retained}} / {{.Capacity}}</strong></div>
<div class="tile"><small>Isolated PDF renderer</small><strong>{{if .RendererConfigured}}Configured{{else}}Not configured{{end}}</strong></div></div>
<form action="/admin" method="get"><label>Level <select name="level">
<option value="" {{if eq .Level ""}}selected{{end}}>All</option>
<option {{if eq .Level "DEBUG"}}selected{{end}}>DEBUG</option><option {{if eq .Level "INFO"}}selected{{end}}>INFO</option>
<option {{if eq .Level "WARN"}}selected{{end}}>WARN</option><option {{if eq .Level "ERROR"}}selected{{end}}>ERROR</option>
</select></label><label>Limit <input type="number" name="limit" value="{{.Limit}}" min="1" max="500"></label><button>Refresh</button>
<a href="/api/admin/logs?level={{.Level}}&amp;limit={{.Limit}}">JSON</a></form>
<div class="table"><table><thead><tr><th>Time</th><th>Level</th><th>Event</th><th>Request</th><th>Method</th><th>Route</th><th>Status</th><th>ms</th></tr></thead>
<tbody>{{range .Events}}<tr><td>{{.Time.Format "2006-01-02 15:04:05 MST"}}</td><td class="{{.Level}}">{{.Level}}</td><td>{{.Message}}</td><td>{{.RequestID}}</td><td>{{.Method}}</td><td>{{.Route}}</td><td>{{if .Status}}{{.Status}}{{end}}</td><td>{{if .Status}}{{.DurationMS}}{{end}}</td></tr>{{else}}<tr><td colspan="8">No matching events.</td></tr>{{end}}</tbody></table></div>
<p class="muted">Renderer configuration does not certify runtime availability. Container stdout/stderr and Chromium logs remain available through the deployment's logging system.</p>
</main></body></html>`))

// Handler exposes the viewer and JSON feed. The caller MUST place this
// handler behind authentication; it must not be mounted on public routes.
func (d *DiagnosticLog) Handler(version string, started time.Time, rendererConfigured bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
		if r.URL.Path != "/admin" && r.URL.Path != "/api/admin/logs" {
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		level := r.URL.Query().Get("level")
		if level != "" && !knownLevel(level) {
			http.Error(w, "Invalid level", http.StatusBadRequest)
			return
		}
		limit := 100
		if raw := r.URL.Query().Get("limit"); raw != "" {
			var err error
			limit, err = strconv.Atoi(raw)
			if err != nil || limit < 1 || limit > diagnosticCapacity {
				http.Error(w, "Invalid limit", http.StatusBadRequest)
				return
			}
		}
		events, retained := d.snapshot(level, limit)
		view := diagnosticView{
			Version: version, UptimeSeconds: int64(time.Since(started).Seconds()),
			Platform: runtime.GOOS + "/" + runtime.GOARCH, RendererConfigured: rendererConfigured,
			Retained: retained, Capacity: diagnosticCapacity, Level: level, Limit: limit, Events: events,
		}
		if r.URL.Path == "/api/admin/logs" {
			w.Header().Set("Content-Type", "application/json")
			if r.Method != http.MethodHead {
				_ = json.NewEncoder(w).Encode(view)
			}
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		if r.Method != http.MethodHead {
			_ = diagnosticPage.Execute(w, view)
		}
	})
}
