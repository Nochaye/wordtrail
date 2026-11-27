// Static classroom site. Build with go build -o wordtrail serve.go.
package main

import (
	"flag"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path"
	"time"
)

func main() {
	root := flag.String("root", "dist", "static file directory")
	listen := flag.String("listen", ":80", "HTTP listen address")
	flag.Parse()
	files := os.DirFS(*root)
	handler := http.FileServer(http.Dir(*root))
	server := &http.Server{
		Addr:              *listen,
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			name := path.Clean("/" + r.URL.Path)
			if name != "/" {
				info, err := fs.Stat(files, name[1:])
				if err != nil || info.IsDir() {
					http.NotFound(w, r)
					return
				}
			}
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("Cache-Control", "no-cache")
			handler.ServeHTTP(w, r)
		}),
	}
	log.Fatal(server.ListenAndServe())
}
