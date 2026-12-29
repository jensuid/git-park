# Handoff — Proyek "Belajar Git & GitHub" (git-belajar)

Terakhir diperbarui: sesi mini-kuis panel "Apa yang terjadi?".

## Lokasi & cara jalan
- Folder: `/Volumes/Jensu-Projects/tools/git-park/git-belajar/`
  (di disk nama volume = `JensData`, shell cwd = `/Volumes/Jensu-Projects/tools/git-park`)
- Isi: `index.html`, `style.css`, `README.md`, `js/{engine.js,graph.js,app.js}`
- Murni static — buka `index.html` langsung, tanpa build/server.
- Preview untuk screenshot: `cd git-belajar && python3 -m http.server 8777`
  (matikan dengan `pkill -f "http.server 8777"`)

## Arsitektur
- `js/engine.js` — `GitSim`: tokenizer + object store + DAG asli.
  State: `commits`, `branches`, `remoteBranches`, `tags`, `remoteTags`, `reflog`,
  `wts` (worktree), `submodules`, `stash`, `head`, `merging`, `rebasing`,
  `interactiveRequest`, `cherry`, `bisect`.
  Perintah: init/status/add/commit/log/diff/restore/reset/revert/branch/switch/
  merge(ff,3-way,conflict,--squash)/rebase(-i,--continue,--abort)/cherry-pick/
  bisect/stash/remote/push(--tags)/pull/fetch/reflog/show/clone/tag/blame/
  worktree/submodule/help + shell `ls cat echo touch rm clear pwd cd`.
  `run(line)` mengembalikan `p.out`.
- `js/graph.js` — `GitGraph.render(container, sim)`: SVG DAG, lane berwarna,
  pill branch/remote/tag, `HEAD→`.
- `js/app.js` — tab, terminal `exec()`, `refresh()`, panel Isi Repo / Reflog /
  Misi Terpandu (16 misi), skenario (`?auto=`), cheatsheet (11 kategori),
  kuis tab 6 (10 soal), panel **"Apa yang terjadi?"** + **mini-kuis**.

## Fitur terakhir (sudah selesai & terverifikasi di browser)
1. Panel **"Apa yang terjadi?"** (`#explainBox` / `#explainText`) di kolom kiri
   simulator: `explainFor(raw, res)` → penjelasan bahasa manusia untuk ±50 perintah,
   sadar-konteks (konflik, fast-forward, --squash, --soft/--hard, detached, dll).
2. **Mini-kuis** di panel itu: `explainQuizFor(raw,res)` + `renderExplainQuiz()`.
   Muncul untuk merge, rebase, reset, revert, cherry-pick, switch/checkout, push,
   stash, tag, commit --amend. 2 opsi diacak, klik → opsi benar hijau, salah merah,
   lalu "✓ Tepat."/"✗ Belum tepat." + penjelasan. Skor di header `(N/M benar)`.
   Dilewati saat `inScript` atau `?fast=1`.
   CSS: `.eq-q .eq-opts .eq-opt .eq-ans` (akhir `style.css`).

### JEBAKAN PENTING yang pernah bikin bug
`app.js` sudah punya `renderQuiz()` untuk tab 6 (kuis 10 soal). Nama fungsi
**bentrok** dan deklarasi bawah menang → panel penjelasan tidak pernah ter-render
tanpa error. Karena itu fungsi panel di-rename: `renderExplainQuiz`,
`explainQuizFor`, `shuffleExplainOpts`. Jangan pakai nama `renderQuiz` lagi.

## Dev helper URL
`?tab=simulator|konsep|github|workflow|cheatsheet|kuis`,
`?auto=demo|conflict|rebase|squash|cherry|bisect|worktree|submodule|tag|reflog`,
`?fast=1`, `?apply=1`, `?scroll=<id>`, `?z=` / `?v=` untuk cache-buster.

## Catatan verifikasi
- `node --check js/engine.js js/app.js js/graph.js` → selalu jalankan setelah edit.
- Screenshot: `capture_screenshot` (url, `?viewport=mobile` juga). Server 8777 harus hidup.
- **Cache**: kalau hasil edit tidak muncul, tambahkan `?v=<n>` sementara di tag
  `<script src>` pada `index.html`, lalu kembalikan setelah selesai.
- Kalau perlu probe DOM tanpa bisa klik: tambahkan blok sementara di `app.js`
  (pola `if (URLP.get('q') === '1') { [...perintah].forEach(exec); }`) lalu hapus lagi.
- Playwright TIDAK tersedia di mesin ini → klik manual diuji lewat trik di atas.
- Catatan: screenshot mobile "terpotong" itu artefak crop (clientWidth 500 vs gambar
  390), bukan overflow — sudah diukur dengan probe.

## Kandidat langkah berikutnya
- Rekap skor mini-kuis (mis. setelah 5 tebakan: "4/5 benar, masih goyah di rebase")
  + tombol reset skor.
- Perluas cakupan `explainFor` / `explainQuizFor` (mis. `git rm`, `git clean`).
- `?auto=` varian untuk reflog/tag/worktree/submodule (belum semua ada).
