# A tiny web server for playing Bolt's Escape while building it.
# It tells the browser never to keep old copies of the game files, so every change shows up straight away.
# Run it from the bolts-escape folder:  python3 serve.py   then open http://localhost:5173
import http.server
import os
import socketserver

PORT = 5173


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()


os.chdir(os.path.dirname(os.path.abspath(__file__)))
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', PORT), NoCache) as httpd:
    print(f'Bolt\'s Escape on http://localhost:{PORT}')
    httpd.serve_forever()
