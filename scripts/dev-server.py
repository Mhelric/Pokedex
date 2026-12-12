"""Local dev server that never lets the browser cache files, so edits show on a normal reload."""
import http.server, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5188
http.server.ThreadingHTTPServer(("", port), NoCache).serve_forever()
