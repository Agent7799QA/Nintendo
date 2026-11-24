#!/bin/bash
# Launch the previously built desktop website from any working directory.
set -eu
ROOT="$(cd -- "$(dirname -- "$0")" && pwd)"
SITE="$ROOT/.local/site"

if [[ ! -f "$SITE/index.html" ]]; then
  echo "Сайт не собран: $SITE/index.html" >&2
  echo "Выполните сборку по инструкции website/README.md." >&2
  if [[ -t 0 ]]; then read -r -p "Нажмите Enter для выхода..." || true; fi
  exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "Для запуска необходим Python 3." >&2
  if [[ -t 0 ]]; then read -r -p "Нажмите Enter для выхода..." || true; fi
  exit 1
fi

exec python3 - "$SITE" <<'PY'
import errno
import functools
import http.server
import sys
import webbrowser

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1])
try:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 4176), handler)
except OSError as error:
    if error.errno != errno.EADDRINUSE:
        raise
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)

with server:
    url = f'http://127.0.0.1:{server.server_port}/index.html'
    print(f'Nintendo 3DS: {url}', flush=True)
    print('Для остановки сервера нажмите Ctrl+C.', flush=True)
    try:
        webbrowser.open(url)
    except Exception as error:
        print(f'Откройте адрес вручную: {error}', file=sys.stderr)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nСервер остановлен.')
PY
