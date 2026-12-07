#!/bin/bash
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
ROOT="$(cd -- "$(dirname -- "$0")" && pwd)"
cd "$ROOT"
command -v node >/dev/null || { echo "Требуется Node.js 20+" >&2; exit 1; }
command -v python3 >/dev/null || { echo "Требуется Python 3" >&2; exit 1; }
node assets/models/nintendo-3ds/build-hinge-prototype.mjs
exec python3 - "$ROOT/.local/interactive-3ds" <<'PY'
import errno, functools, http.server, sys, webbrowser
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
handler = functools.partial(Handler, directory=sys.argv[1])
try:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 4180), handler)
except OSError as error:
    if error.errno != errno.EADDRINUSE:
        raise
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
with server:
    url = f'http://127.0.0.1:{server.server_port}/hinge-preview.html'
    print(url, flush=True)
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
