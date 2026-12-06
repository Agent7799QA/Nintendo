#!/bin/bash
# Publish only the already-built website; never touch the project's index.
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "$0")" && pwd)"
SITE="$ROOT/.local/site"
cd "$ROOT"
fail() { echo "$*" >&2; exit 1; }
trap 'echo "Публикация прервана; проверьте сообщения выше." >&2' ERR

VIEWER=vendor/model-viewer.min.js
VIEWER_LICENSE=vendor/model-viewer.LICENSE
for name in index.html desktop.css desktop.mjs .nojekyll "$VIEWER" "$VIEWER_LICENSE"; do
  [[ -f "$SITE/$name" && ! -L "$SITE/$name" ]] || fail "Нет файла сборки: $SITE/$name. Сначала запустите Start.command."
done
MODEL=assets/models/nintendo-3ds/Nintendo3DS_CleanInteractive.glb
[[ -f "$SITE/$MODEL" && ! -L "$SITE/$MODEL" ]] || fail "В сборке отсутствует GLB."
for name in desktop.css desktop.mjs; do
  cmp -s "$SITE/$name" "$ROOT/website/$name" || fail "Сборка устарела. Сначала запустите Start.command."
done
cmp -s "$SITE/$MODEL" "$ROOT/$MODEL" || fail "GLB не совпадает с моделью проекта. Пересоберите сайт."
[[ -d "$SITE/assets/figma" && ! -L "$SITE/assets/figma" ]] || fail "Нет изображений сборки."
REMOTE="$(git remote get-url origin)"
SOURCE_SHA="$(git rev-parse HEAD)"
AUTHOR_NAME="$(git config user.name)"
AUTHOR_EMAIL="$(git config user.email)"
printf 'Репозиторий: %s\nИсходный коммит: %s\nВетка публикации: gh-pages\n' "$REMOTE" "$SOURCE_SHA"
printf '%s\n' 'Будет отправлен только готовый сайт, включая изображения из Figma. Исходные .fig и рабочие файлы не попадут в публикацию.'
printf '%s' 'Подтверждаете право публично размещать все изображения и материалы сайта? (yes/no): '
read -r answer || fail 'Публикация отменена.'
[[ "$answer" == yes ]] || fail 'Публикация отменена.'
TMP="$(mktemp -d "${TMPDIR:-/tmp}/nintendo-publish.XXXXXXXX")"
trap 'rm -rf -- "$TMP"' EXIT
# A separate repository keeps staged/unstaged changes in the project untouched.
git -C "$TMP" init -q -b gh-pages
git -C "$TMP" remote add origin "$REMOTE"
if git -C "$TMP" ls-remote --exit-code --heads origin refs/heads/gh-pages >/dev/null; then
  git -C "$TMP" fetch -q origin refs/heads/gh-pages
  git -C "$TMP" update-ref refs/heads/gh-pages FETCH_HEAD
else
  rc=$?
  [[ "$rc" == 2 ]] || fail 'Не удалось проверить удалённую ветку gh-pages.'
fi
mkdir -p "$TMP/assets/figma" "$TMP/assets/models/nintendo-3ds" "$TMP/vendor"
for name in index.html desktop.css desktop.mjs .nojekyll "$MODEL" "$VIEWER" "$VIEWER_LICENSE"; do
  cp "$SITE/$name" "$TMP/$name"
done
count=0
for image in "$SITE/assets/figma/"*; do
  [[ -f "$image" && ! -L "$image" ]] || fail "Недопустимый файл изображений: $image"
  case "$image" in
    *.png|*.jpg|*.jpeg|*.webp|*.gif) cp "$image" "$TMP/assets/figma/" ;;
    *) fail "Недопустимый формат изображения: $image" ;;
  esac
  count=$((count+1))
done
[[ "$count" -gt 0 ]] || fail 'В сборке нет изображений.'
git -C "$TMP" add --all -- .
if git -C "$TMP" diff --cached --quiet; then
  echo 'Содержимое gh-pages уже совпадает со сборкой.'
else
  git -C "$TMP" -c user.name="$AUTHOR_NAME" -c user.email="$AUTHOR_EMAIL" commit -qm "Publish Nintendo 3DS desktop ($SOURCE_SHA)"
  git -C "$TMP" push origin HEAD:refs/heads/gh-pages
fi
printf '\nГотовая сборка отправлена в gh-pages (%s изображений).\n' "$count"
echo 'GitHub: Settings → Pages → Deploy from a branch → gh-pages → / (root) → Save.'
echo 'Проверьте статус публикации в Settings → Pages; скрипт не меняет настройки Pages.'
