#!/usr/bin/env bash
# Jalankan tes explainFor / explainQuizFor lewat Chrome headless.
# Pakai:  tests/run.sh            (dari folder git-belajar)
# Keluar dengan kode 1 kalau ada kasus yang gagal.

set -u
cd "$(dirname "$0")/.." || exit 1

CHROME=""
for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
         "/Applications/Chromium.app/Contents/MacOS/Chromium" \
         "$(command -v google-chrome 2>/dev/null)" \
         "$(command -v chromium 2>/dev/null)"; do
  [ -n "$c" ] && [ -x "$c" ] && CHROME="$c" && break
done
if [ -z "$CHROME" ]; then
  echo "Chrome/Chromium tidak ditemukan — tes dilewati." >&2
  exit 2
fi

PORT="${PORT:-8791}"
python3 -m http.server "$PORT" >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1

DOM=$("$CHROME" --headless=new --disable-gpu --no-sandbox \
      --virtual-time-budget=25000 --window-size=1400,900 \
      --dump-dom "http://localhost:$PORT/tests/explain.test.html" 2>/dev/null)

OUT=$(printf '%s' "$DOM" | python3 -c '
import sys, re, html
d = sys.stdin.read()
m = re.search(r"<pre id=\"result\">(.*?)</pre>", d, re.S)
t = html.unescape(m.group(1)) if m else "TIDAK ADA HASIL"
print(re.sub(r"</?span[^>]*>", "", t))
')

printf '%s\n' "$OUT"
printf '%s\n' "$OUT" | grep -q "=== HASIL:" || { echo "tes tidak selesai"; exit 2; }
printf '%s\n' "$OUT" | grep -q " 0 gagal" || exit 1
