package main

import (
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

var app = fstest.MapFS{"index.html": {Data: []byte(title + "</title>")}, "js/a.js": {Data: []byte("1")}}

func get(method, host, path string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "http://x/", nil)
	r.Host, r.URL.Path = host, path
	w := httptest.NewRecorder()
	handler(app).ServeHTTP(w, r)
	return w
}

func TestHandler(t *testing.T) {
	for _, c := range []struct {
		method, host, path string
		code               int
		kind               string
	}{
		{"GET", "localhost:8865", "/", 200, "text/html"},
		{"GET", "127.0.0.1:8865", "/js/a.js", 200, "text/javascript"},
		{"HEAD", "localhost", "/index.html", 200, "text/html"},
		{"GET", "localhost:8865", "/js", 404, ""},
		{"GET", "localhost:8865", "/js/", 404, ""},
		{"GET", "localhost:8865", "/../main.go", 404, ""},
		{"POST", "localhost:8865", "/", 405, ""},
		{"GET", "evil.example:8865", "/", 403, ""},
	} {
		w := get(c.method, c.host, c.path)
		if w.Code != c.code || !strings.HasPrefix(w.Header().Get("Content-Type"), c.kind) {
			t.Errorf("%s %s%s: %d %s", c.method, c.host, c.path, w.Code, w.Header().Get("Content-Type"))
		}
	}
}

func TestListen(t *testing.T) {
	other, err := net.Listen("tcp", "127.0.0.1:0") // another program that has the port
	if err != nil {
		t.Fatal(err)
	}
	go http.Serve(other, http.NotFoundHandler())
	first := other.Addr().(*net.TCPAddr).Port
	l, port, err := listen(first, 5)
	if err != nil || l == nil || port == first {
		t.Fatalf("did not go around a port in use: %v %d %v", l, port, err)
	}
	go http.Serve(l, handler(app))
	if again, p, err := listen(first, 5); again != nil || p != port || err != nil {
		t.Fatalf("did not find the running one: %v %d %v", again, p, err)
	}
	if _, _, err := listen(first, 1); err == nil {
		t.Fatal("took a port in use")
	}
}
