#!/usr/bin/env bash
# Terbitkan git-belajar/ ke GitHub Pages (repo publik jensuid/git-belajar).
# Repo git-park bersifat private, jadi isi folder disalin apa adanya ke repo publik.
# Jalankan: bash publish-pages.sh
set -euo pipefail
SRC="$(cd "$(dirname "$0")/git-belajar" && pwd)"
REMOTE="${GIT_BELAJAR_REMOTE:-https://github.com/jensuid/git-belajar.git}"
TMP="${TMPDIR:-/tmp}/git-belajar-publish"

rm -rf "$TMP"
git clone -q --depth 1 "$REMOTE" "$TMP"
rsync -a --delete \
  --exclude '.git' --exclude 'HANDOFF.md' --exclude 'REVIEW.md' \
  --exclude '.DS_Store' --exclude '_probe*' \
  "$SRC/" "$TMP/"

cd "$TMP"
if git status --porcelain | grep -q .; then
  git add -A
  git -c user.name="jensuid" -c user.email="$(git -C "$SRC" config user.email || echo jensuid@users.noreply.github.com)" \
      commit -q -m "chore(sync): $(date '+%Y-%m-%d %H:%M') dari repo private"
  git push -q origin HEAD:main
  echo "✓ terbit: https://jensuid.github.io/git-belajar/"
else
  echo "= tidak ada perubahan; situs sudah terkini"
fi
