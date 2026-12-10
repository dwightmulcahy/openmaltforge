package main

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"

	"openmaltforge/internal/server"
)

// networkOptions is opt-in, headless only, and reads credentials from a file.
// Invalid settings never silently fall back to an unauthenticated server.
func networkOptions(headless bool) (*server.NetworkOptions, error) {
	switch os.Getenv("OPENMALTFORGE_NETWORK_MODE") {
	case "", "0":
		return nil, nil
	case "1":
	default:
		return nil, errors.New("OPENMALTFORGE_NETWORK_MODE must be 0 or 1")
	}
	if !headless {
		return nil, errors.New("network mode requires --no-browser")
	}
	path := os.Getenv("OPENMALTFORGE_NETWORK_PASSWORD_FILE")
	if !filepath.IsAbs(path) {
		return nil, errors.New("network mode requires an absolute password file path")
	}
	file, err := os.Open(path)
	if err != nil {
		return nil, errors.New("cannot open network password file")
	}
	defer file.Close()
	b, err := io.ReadAll(io.LimitReader(file, 4097))
	if err != nil || len(b) > 4096 {
		return nil, errors.New("cannot read bounded network password file")
	}
	password := strings.TrimSuffix(strings.TrimSuffix(string(b), "\n"), "\r")
	if len(password) < 16 || strings.ContainsAny(password, "\r\n\x00") {
		return nil, errors.New("network password must be one line of at least 16 bytes")
	}
	hosts := strings.Split(os.Getenv("OPENMALTFORGE_NETWORK_HOSTS"), ",")
	user := strings.TrimSpace(os.Getenv("OPENMALTFORGE_NETWORK_USERNAME"))
	return &server.NetworkOptions{
		AllowedHosts: hosts,
		Username:     user,
		Password:     password,
		MaxBodyBytes: 32 << 20,
	}, nil
}
