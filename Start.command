#!/bin/bash
# Rebuild the desktop website from the two local Figma snapshots, then serve it.
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
ROOT="$(cd -- "$(dirname -- "$0")" && pwd)"
SITE="$ROOT/.local/site"
cd "$ROOT"

fail() {
  echo "$*" >&2
  if [[ -t 0 ]]; then read -r -p "Нажмите Enter для выхода..." || true; fi
  exit 1
}

# Use the verified source paths; allow explicit overrides or project-local copies.
ORIGINAL="${NINTENDO_ORIGINAL_FIG:-$HOME/Documents/ChatGPT/Nintendo/.local/Nintendo-3DS-Development.fig}"
TECHNICAL="${NINTENDO_TECHNICAL_FIG:-$HOME/Downloads/Nintendo 3DS — Development.fig}"
if [[ ! -f "$ORIGINAL" && -z "${NINTENDO_ORIGINAL_FIG:-}" ]]; then
  ORIGINAL="$ROOT/.local/Nintendo-3DS-Development.fig"
fi
if [[ ! -f "$TECHNICAL" && -z "${NINTENDO_TECHNICAL_FIG:-}" ]]; then
  TECHNICAL="$ROOT/.local/Nintendo 3DS — Development.fig"
fi
[[ -f "$ORIGINAL" ]] || fail "Не найден Original Figma: $ORIGINAL"
[[ -f "$TECHNICAL" ]] || fail "Не найден Development Figma: $TECHNICAL"
command -v npm >/dev/null 2>&1 || fail "Не найден npm. Установите Node.js 20+."
command -v python3 >/dev/null 2>&1 || fail "Не найден Python 3."

if ! npm ls --depth=0 >/dev/null 2>&1; then
  echo "Установка зависимостей..."
  npm ci || fail "Не удалось установить npm-зависимости."
fi
echo "Original: $ORIGINAL"
echo "Technical: $TECHNICAL"
echo "Пересборка сайта..."
npm run build:website -- --figma "$ORIGINAL" --technical "$TECHNICAL" || fail "Сборка завершилась ошибкой. Старый сайт не будет открыт."
[[ -f "$SITE/index.html" ]] || fail "Сборка не создала $SITE/index.html"
echo "Сборка завершена. Запуск сервера..."

exec python3 - "$SITE" <<'PY'
import errno
import functools
import http.server
import sys
import webbrowser

class PreviewHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

handler = functools.partial(PreviewHandler, directory=sys.argv[1])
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
