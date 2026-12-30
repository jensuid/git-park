#!/usr/bin/env bash
# Jalankan tes lewat Chrome headless:
#   1. tests/explain.test.html   — teks penjelasan & mini-kuis simulator
#   2. tests/scenarios.test.html — semua skenario ?auto=… berjalan tanpa error
# Pakai:  tests/run.sh            (dari folder git-belajar)
# Keluar dengan kode 1 kalau ada kasus yang gagal, 2 kalau Chrome tidak ada
# atau tes tidak selesai.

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

# run_page <halaman> <budget-virtual-ms>
run_page() {
  local page="$1" budget="$2"
  local dom out
  dom=$("$CHROME" --headless=new --disable-gpu --no-sandbox \
        --virtual-time-budget="$budget" --window-size=1400,900 \
        --dump-dom "http://localhost:$PORT/tests/$page" 2>/dev/null)
  out=$(printf '%s' "$dom" | python3 -c '
import sys, re, html
d = sys.stdin.read()
m = re.search(r"<pre id=\"result\">(.*?)</pre>", d, re.S)
t = html.unescape(m.group(1)) if m else "TIDAK ADA HASIL"
print(re.sub(r"</?span[^>]*>", "", t))
')
  printf '%s\n' "$out"
  printf '%s\n' "$out" | grep -q "=== HASIL:" || { echo "tes tidak selesai ($page)"; return 2; }
  printf '%s\n' "$out" | grep -q " 0 gagal" || return 1
  return 0
}

RC=0
echo "### 1/2 penjelasan simulator"
run_page explain.test.html 25000 || RC=$?
echo
echo "### 2/2 skenario ?auto="
run_page scenarios.test.html 60000 || RC=$?
exit $RC
