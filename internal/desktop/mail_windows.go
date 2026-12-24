//go:build windows

package desktop

import (
	"fmt"
	"path/filepath"
	"runtime"
	"syscall"
	"time"
	"unsafe"
)

// Structures MAPI « W » (UTF-16), mêmes champs et même alignement que MapiMessageW / MapiFileDescW.
type mapiFileDescW struct {
	reserved uint32
	flags    uint32
	position uint32
	pathName *uint16
	fileName *uint16
	fileType uintptr
}

type mapiMessageW struct {
	reserved       uint32
	subject        *uint16
	noteText       *uint16
	messageType    *uint16
	dateReceived   *uint16
	conversationID *uint16
	flags          uint32
	originator     uintptr
	recipCount     uint32
	recips         uintptr
	fileCount      uint32
	files          *mapiFileDescW
}

// MailTo (6.16.3) ouvre la fenêtre de rédaction du logiciel de mail par défaut (Outlook, Thunderbird…) avec les
// fichiers joints, par Simple MAPI (MAPISendMailW, MAPI_LOGON_UI | MAPI_DIALOG). L'appel ne rend la main qu'à la
// fermeture de la fenêtre chez certains logiciels : il tourne à part, une erreur des 3 premières secondes est renvoyée.
func MailTo(subject string, files []string) error {
	proc := syscall.NewLazyDLL("mapi32.dll").NewProc("MAPISendMailW")
	if err := proc.Find(); err != nil {
		return fmt.Errorf("aucun logiciel de mail compatible MAPI : %v", err)
	}
	res := make(chan uintptr, 1)
	go func() {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		fd := make([]mapiFileDescW, len(files))
		for i, f := range files {
			p, _ := syscall.UTF16PtrFromString(f)
			n, _ := syscall.UTF16PtrFromString(filepath.Base(f))
			fd[i] = mapiFileDescW{position: 0xFFFFFFFF, pathName: p, fileName: n}
		}
		m := mapiMessageW{fileCount: uint32(len(fd))}
		if len(fd) > 0 {
			m.files = &fd[0]
		}
		if subject != "" {
			m.subject, _ = syscall.UTF16PtrFromString(subject)
		}
		r, _, _ := proc.Call(0, 0, uintptr(unsafe.Pointer(&m)), 0x1|0x8, 0)
		runtime.KeepAlive(fd)
		runtime.KeepAlive(&m)
		res <- r
	}()
	select {
	case r := <-res:
		if r != 0 && r != 1 { // 0 = envoyé, 1 = annulé par l'utilisateur
			return fmt.Errorf("MAPI : code %d", r)
		}
	case <-time.After(3 * time.Second):
	}
	return nil
}
