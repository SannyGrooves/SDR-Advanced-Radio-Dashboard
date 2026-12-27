// SDR-Advanced.exe: the whole app in one Windows program. Double-click it: it serves the app to this computer only
// and opens it in a browser that has WebUSB. It installs nothing and needs no Python.
// build.sh puts the files of app/ in the folder app here, and builds it.
package main

import (
	"embed"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

//go:embed app
var files embed.FS

var version = "dev" // set by build.sh

const (
	firstPort = 8865 // the same as the installed version: the browser keeps settings and memories per port
	ports     = 10
	title     = "<title>SDR Advanced"
)

// not from the Windows registry: other programs sometimes set .js to text/plain there, and then nothing works
var types = map[string]string{
	".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
	".json": "application/json", ".csv": "text/csv; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
}

func handler(app fs.FS) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-cache")
		h.Set("X-Content-Type-Options", "nosniff")
		// another web site can point its own name at 127.0.0.1; it gets nothing
		host, _, err := net.SplitHostPort(r.Host)
		if err != nil {
			host = r.Host
		}
		if host != "localhost" && host != "127.0.0.1" {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		if name == "" {
			name = "index.html"
		}
		data, err := fs.ReadFile(app, name) // a folder is an error too: no listings
		if err != nil {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		kind := types[strings.ToLower(path.Ext(name))]
		if kind == "" {
			kind = "application/octet-stream"
		}
		h.Set("Content-Type", kind)
		h.Set("Content-Length", strconv.Itoa(len(data)))
		if r.Method == http.MethodGet {
			w.Write(data)
		}
	})
}

// running tells whether SDR Advanced already answers on this port: this program or the installed version.
func running(port int) bool {
	c := http.Client{Timeout: time.Second, Transport: &http.Transport{Proxy: nil}}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/index.html", port))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 4096))
	return r.StatusCode == http.StatusOK && strings.Contains(string(b), title)
}

// listen takes the first free port, or finds SDR Advanced running already (then the listener is nil).
func listen(first, n int) (net.Listener, int, error) {
	var last error
	for port := first; port < first+n; port++ {
		if running(port) {
			return nil, port, nil
		}
		l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
		if err == nil {
			return l, port, nil
		}
		last = err
	}
	return nil, 0, fmt.Errorf("no free port: %w", last)
}

func openBrowser(url string) {
	for _, name := range []string{`Google\Chrome\Application\chrome.exe`, `Microsoft\Edge\Application\msedge.exe`, `BraveSoftware\Brave-Browser\Application\brave.exe`, `Chromium\Application\chrome.exe`} {
		for _, dir := range []string{"ProgramFiles", "ProgramFiles(x86)", "LocalAppData"} {
			root := os.Getenv(dir)
			exe := filepath.Join(root, name)
			if _, err := os.Stat(exe); root == "" || err != nil {
				continue
			}
			if exec.Command(exe, url).Start() == nil {
				return
			}
		}
	}
	fmt.Println("Chrome, Edge, Brave or Chromium not found. Other browsers cannot use the dongle: simulator only.")
	if exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start() != nil {
		fmt.Println("Open " + url + " yourself.")
	}
}

func run() error {
	port := flag.Int("port", 0, "use this port instead of the first free one from 8865")
	quiet := flag.Bool("no-browser", false, "do not open the browser")
	show := flag.Bool("version", false, "show the version and stop")
	flag.Parse()
	if *show {
		fmt.Println("SDR Advanced " + version)
		return nil
	}
	app, err := fs.Sub(files, "app")
	if err != nil {
		return err
	}
	first, n := firstPort, ports
	if *port != 0 {
		first, n = *port, 1
	}
	l, p, err := listen(first, n)
	if err != nil {
		return err
	}
	url := fmt.Sprintf("http://localhost:%d/", p)
	if l == nil {
		fmt.Println("Already running: " + url)
	} else {
		fmt.Printf("SDR Advanced %s is running: %s\n\nKeep this window open while you listen. Close it to stop.\n", version, url)
	}
	if !*quiet {
		openBrowser(url)
	}
	if l == nil {
		return nil
	}
	return http.Serve(l, handler(app))
}

func main() {
	if err := run(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		fmt.Fprintln(os.Stderr, "Error:", err)
		fmt.Fprintln(os.Stderr, "Press Enter to close this window.")
		fmt.Scanln() // otherwise the window is gone before anyone can read it
		os.Exit(1)
	}
}
