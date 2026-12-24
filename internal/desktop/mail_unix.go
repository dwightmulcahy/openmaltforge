//go:build !windows

package desktop

import (
	"os/exec"
	"runtime"
)

// MailTo (6.16.3) ouvre la fenêtre de rédaction du logiciel de mail par défaut avec les fichiers joints : xdg-email sous
// Linux (pièces jointes prises en charge par Thunderbird, Evolution, KMail… selon le logiciel), Mail sous macOS.
func MailTo(subject string, files []string) error {
	var c *exec.Cmd
	if runtime.GOOS == "darwin" {
		c = exec.Command("open", append([]string{"-a", "Mail"}, files...)...)
	} else {
		args := []string{"--utf8"}
		if subject != "" {
			args = append(args, "--subject", subject)
		}
		for _, f := range files {
			args = append(args, "--attach", f)
		}
		c = exec.Command("xdg-email", args...)
	}
	if err := c.Start(); err != nil {
		return err
	}
	go c.Wait()
	return nil
}
