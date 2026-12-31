# Handoff — Proyek "Belajar Git & GitHub" (git-belajar)

Terakhir diperbarui: sesi **penyegaran UI/UX v2** (topbar mobile, sub-nav, cheatsheet, simulator, kuis, aksesibilitas).

## Lokasi & cara jalan
- Folder: `/Volumes/JensData/Jensu-Projects/Tools/git-park/` (aplikasi sekarang di **akar repo**,
  bukan lagi di subfolder `git-belajar/`, supaya GitHub Pages bisa langsung dari `/`)
  (PENTING: volume `JensData` — bukan `JensuData`; `Jensu-Projects` pakai J,
  `Tools` pakai T kapital. Salah tulis = "No such file or directory".)
- Isi: `index.html`, `style.css`, `README.md`, `js/{engine.js,graph.js,flow.js,app.js}`
- Murni static — buka `index.html` langsung, tanpa build/server.
- Preview untuk screenshot: `python3 -m http.server 8777` (dari akar repo)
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
- `js/flow.js` — animasi: `renderFlowSolo(host)` (SVG DAG 11 langkah),
  `renderFlowTeam(host)` (papan 2 kolom 💻/☁️, 10 langkah satu Pull Request), dan
  `renderFlowDuel(host)` (merge vs rebase berdampingan, 5 langkah, tab Konsep),
  `renderFlowConflict(host)` (konflik merge, 5 langkah, tab Workflow tim), dan
  `renderFlowSquash(host)` (rebase -i / squash, 5 langkah, tab GitHub), dan
  `renderFlowBisect(host)` (git bisect, 5 langkah, tab Konsep),
  `renderFlowStash(host)` (git stash, 5 langkah, tab Konsep),
  `renderFlowCherry(host)` (git cherry-pick, 5 langkah, tab Konsep),
  plus `mountPlayer()` (◀ / ▶ Putar / ▶, penghitung "N / total", dot yang bisa diklik).
  Diinisialisasi malas lewat
  `window.flowEnsure('solo'|'team'|'duel'|'conflict'|'squash'|'bisect'|'stash'|'cherry')`.
- `js/app.js` — tab, terminal `exec()`, `refresh()`, panel Isi Repo / Reflog /
  Misi Terpandu (19 misi), skenario (`?auto=`), cheatsheet (11 kategori),
  kuis tab 6 (10 soal), panel **"Apa yang terjadi?"** + **mini-kuis**.

## Fitur terakhir (sudah selesai & terverifikasi di browser)

### Sesi ini: penyegaran UI/UX v2 (31 Des 2026)

Rangkuman lengkap ada di `REVIEW.md` §3. Yang berubah:

- **`index.html`**: skip-link + `#readBar`; logo SVG inline; tab dengan nomor
  (`role="tablist"/"tab"`, `aria-selected`, `aria-controls`), section `role="tabpanel"`;
  hero-kicker di 5 hero-card; cheatsheet: `#cheatSearch` pindah ke `.cheat-tools` sticky
  (search + `#cheatCount` + `#cheatCats`); simulator: tombol `#termHelp`/`#termClear` di
  `.term-bar`, `.quick-head`, `#missionBar` + `#missionToggle`, `#termIn` `aria-label`,
  `#termOut` `role="log"`; kuis: `#quizBar` + `#quizSummary`; modal `role="dialog"
  aria-modal aria-labelledby tabindex="-1"`; `#toast`; footer `.foot-mark`; meta
  description/theme-color/favicon SVG data-URI.
- **`js/app.js`**:
  - tema: `?theme=light|dark` (dev helper), listener `prefers-color-scheme` kalau belum
    ada pilihan tersimpan; `systemTheme()`.
  - tab: `aria-selected` di `showTab`, navigasi panah kiri/kanan/Home/End; bilah progres
    baca (`updateReadBar` rAF).
  - sub-nav: ikut menyertakan `.hero-card h2` (label "Pengantar"), `shortLabel()` potong
    di batas kata (21 char) + `title`, auto-scroll pil aktif ke tengah, **judul di panel
    tersembunyi diabaikan** (`offsetParent !== null`) — bug pil aktif "Tabel pilihan
    cepat" saat tab Workflow dibuka sudah hilang; `spy(true)` sinkron dipanggil di
    `showTab` & toggle segmen; `--topbar-h` di-set di `syncSubNavTop()`.
  - tabel: semua `.tbl` dibungkus `.tbl-wrap` (scroll horizontal di ponsel; kolom ke-2
    tidak lagi disembunyikan).
  - terminal: riwayat ↑/↓ (draft dipulihkan), Ctrl/⌘+L bersihkan, tombol `help`/`bersihkan`.
  - misi: ringkas default (`#missions.collapsed` → hanya `.mission.current`), bilah
    progres, tombol "Lihat semua misi (N) ▾"/"Ringkas ▴"; state `missionsExpanded`.
  - cheatsheet: `renderCheatCats()`, filter `cheatCat`, hitungan `#cheatCount`, baris jadi
    `<button>` + `.cheat-copy`, `copyText()` dengan fallback `execCommand`, `showToast()`,
    empty state `#cheatReset`, pintasan `/`.
  - kuis: `updateQuizProgress()` → `#quizBar` + `#quizSummary` (pesan akhir sesuai skor).
  - modal rebase: `closeRebaseModal()`, Esc/klik latar = batal, Tab terkurung, fokus
    awal & kembali ke pemicu.
- **`js/flow.js`**: `mountPlayer.show(k, initial)` — render pertama tidak memanggil
  `flKeepInView` (halaman tidak melompat saat tab dibuka); `renderFlowTeam` pakai
  `firstDraw` untuk hal yang sama.
- **`style.css`**: blok baru di akhir file "PENYEGARAN UI/UX (v2)" (token warna gelap &
  terang diperbarui di awal file): tipografi 16px/1.68, latar berlapis + titik halus,
  scrollbar tipis, topbar kaca + tab pill bernomor, hero glow + kicker, `.sec-title`
  penanda gradien, kartu gradien + shadow token, blok kode terang jadi kertas lembut
  (#eef2f8), input terang di tema terang, sub-nav, terminal focus-within, panel/misi,
  cheatsheet sticky + chip kategori + toast, kuis badge A–D + progress, modal, footer,
  override `html[data-theme="light"]` untuk semua komponen baru, responsif ≤860px/≤520px
  (topbar 2 baris, tab scroll-snap, tabel min-width 560 di wrapper, chip kategori
  wrap di desktop / geser di ponsel), `@media (pointer: coarse)`.
- **Verifikasi**: `node --check` 4 file JS OK; `tests/run.sh` → explain **64/64**,
  skenario **12/12**; probe DOM (iframe) untuk tab role, sub-nav aktif "Pengantar"
  `scrollY 0`, cheatsheet (78 perintah, 12 chip, filter "Membatalkan (undo)" → 16,
  salin → `.copied` + toast, empty state + reset), misi (0/19, 1 terlihat → toggle 19),
  riwayat terminal, kuis (bar 10%, "9 soal lagi."), tema; screenshot 1440 terang/gelap
  + 500px.
- **Catatan**: `_probe.html` sementara sudah dihapus. Perubahan **belum di-commit**.

### Sesi sebelumnya: satu sumber — app di akar repo, Pages dari `/`

- Repo `jensuid/git-park` dijadikan **publik**; repo kembar `jensuid/git-belajar` dihapus.
  (Alasan: plan free menolak Pages untuk repo private — HTTP 422.)
- GitHub Pages hanya menerima `path` **`/` atau `/docs`** (bukan subfolder sembarang:
  `"/git-belajar is not a possible value. Must be one of: /, /docs"`). Karena itu isi
  `git-belajar/` **dipindah ke akar repo** pakai `git mv` (riwayat ikut):
  `index.html style.css README.md HANDOFF.md REVIEW.md js/ tests/`.
- `publish-pages.sh` dihapus (tidak perlu lagi) — push ke `main` = langsung terbit.
- `.gitignore`: `git-belajar/_probe*.html` → `_probe*.html`.
- README: demo online → **https://jensuid.github.io/git-park/**, bagian "Struktur file"
  digambar ulang untuk tata letak akar (termasuk `flow.js` + `tests/`).
- Pages: `source.branch=main`, `path=/`.
- **Tidak ada lagi langkah sinkron**: satu repo, satu sumber.

### Sesi sebelumnya: push + terbit ke GitHub Pages

- **Repo `git-park` bersifat private** → GitHub Pages ditolak (HTTP 422, "plan does not
  support GitHub Pages for this repository"). Jadi dibuat **repo publik terpisah**
  `jensuid/git-belajar` (mengikuti pola repo `containers-park`) berisi isi folder
  `git-belajar/` di root (`index.html`, `js/`, `style.css`, `README.md`, `tests/`).
  `HANDOFF.md` dan `REVIEW.md` **tidak** ikut terbit.
- Pages aktif: `source.branch=main`, `path=/` → **https://jensuid.github.io/git-belajar/**
  (perlu ~1 menit sampai HTTP 200 pertama; percobaan 1–4 masih 404).
- **`publish-pages.sh`** di akar `git-park` (private): clone dangkal repo publik → `rsync -a
  --delete` isi `git-belajar/` → commit → push ke `main`. Kalau tidak ada perubahan, cetakan
  "= tidak ada perubahan; situs sudah terkini". Jalankan tiap kali mau memperbarui situs.
- Diverifikasi: `/`, `style.css`, `js/{engine,app,flow,graph}.js` → semua HTTP 200; screenshot
  Chrome headless dari URL live tampil normal (tema terang default, tombol tema ada).
- Commit di `git-park` sudah di-push ke `origin main`.

### Sesi sebelumnya: tema terang / gelap

- **Tombol `#themeBtn`** di kanan topbar: `☀️ Terang` ⇄ `🌙 Gelap`, `aria-pressed` ikut status.
- **`js/app.js`**: `applyTheme('light'|'dark')` → `document.documentElement.dataset.theme`;
  `currentTheme()`; pilihan disimpan sebagai `progress.theme` (ikut `saveProgress()`), jadi
  ikut terhapus oleh "hapus progres tersimpan" — setelah reset, tema kembali ke preferensi
  sistem. Kalau `progress.theme` kosong saat load → pakai `matchMedia('(prefers-color-scheme: light)')`.
  `#progressReset` memanggil `applyTheme(...)` supaya tampilan langsung ikut kembali.
- **`style.css`**: blok `html[data-theme="light"]` di akhir berkas (±150 baris) meng-override
  seluruh `--bg/--panel/--line/--text/--muted` + aksen (green #0e8f63, blue #2563eb, amber
  #a35a06, red #c62828, violet #7c3aed), lalu aturan per komponen: topbar, tabs, hero-card,
  chip, callout, tbl, subnav, panel Isi Repo/Reflog/Misi, tombol, cheat-row, dan seluruh kuis
  (`.q-card`, `.q-opt`, `.q-explain`, `.explain*`, `.eq-*`, `.eq-recap*`).
- **Trik penting**: panel yang tetap gelap di tema terang (`.term`, `.graph-box`, `.flow-card`,
  `pre`/`.code-block`) cukup diberi **reset variabel** — di dalam panel itu `--bg/--panel/--line/
  --text/--muted` dikembalikan ke nilai tema gelap, jadi teks & tombol di dalamnya otomatis
  kontras tanpa rewrite aturan satu per satu. Hanya `.term` (border), `.graph-box` (bg
  #0c1220 + padding), dan `.flow-card` (bg + border) yang perlu aturan tambahan.
- **Diverifikasi visual (Chrome headless, 1440×900 + 414px)**: beranda Konsep, Simulator,
  Kuis, Workflow (kartu animasi), Cheatsheet, panel "Apa yang terjadi?" + mini-kuis, dan
  tampilan mobile. Semua teks terbaca; satu iterasi perbaikan: nama kelas kuis semula salah
  (`.quiz-opt` → sebenarnya `.q-opt`/`.q-explain`), dan flow-card awalnya masih terang.
- **Diverifikasi localStorage**: awal `light` (preferensi sistem) → klik → `dark` → reload
  tetap `dark` (`progress.theme="dark"`) → reset progres → kembali `light`.
- Tes: explain **64/64**, skenario **12/12**. README: bagian "Tema terang / gelap".

### Sesi sebelumnya: skenario + kartu peta cepat `rm/clean`, dan ekspor progres JSON
- **Skenario baru `runRmCleanScenario()`** (`js/app.js`): `git init` → `.gitignore` (`*.log`,
  `.env`) → commit `app.js` + `.gitignore` → lalu `echo .env`, `coretan.txt`, `debug.log` →
  `git status --ignored`; ditutup daftar perintah yang bisa dicoba (`rm`, `rm --cached`,
  `check-ignore -v`, `clean -n/-fd/-fdX`). Terdaftar di **SIM_MAP** ("🧹 git rm / git clean",
  kartu peta cepat di tab Konsep), `?auto=rmclean`, dan **BACK_LINKS.rmclean** →
  animasi `#flowRm` (ensureFlow `rmclean`).
- Diverifikasi: probe `?auto=rmclean` → 1 commit, 1 pill (main), tombol balik ke animasi muncul.
- **Tes**: `scenarios.test.html` +1 kasus (`rmclean`, 1 commit, min 1 pill) → **12/12**;
  explain tetap 64/64.
- **Ekspor progres**: tombol `#progressExport` di tab Kuis (sebelah "hapus progres") →
  unduh `git-belajar-progres.json` berisi `{app:'belajar-git', version:1, exportedAt, progress}`.
  Label tombol berubah jadi `✓ terunduh · N/M benar · K misi` selama ~2,6 detik dan satu baris
  info ikut ditulis di terminal.
  Verifikasi probe: `URL.createObjectURL` ditimpa → blob `application/json` 233 byte dengan
  isi `{app, version, exportedAt, progress:{tab, quizPicks, quizTotal, quizRight, quizByTopic, missionsDone}}`;
  `a.download = git-belajar-progres.json` terpicu.
- README: jumlah skenario 11 → 12 + catatan tombol ekspor.

### Sesi sebelumnya: animasi `git rm` / `git clean` + `check-ignore -v` + `clean -X`
- **Engine**: `ignoreMatch(path)` mengembalikan `{ line, raw, neg }` (pola pemenang) dan
  `ignorePatternsRaw()` memberi nomor baris; `isIgnored()` sekarang cuma `match && !neg`.
  `cmd_check_ignore` menerima `-v/--verbose` → baris `.gitignore:3:*.log\tfile`;
  `cmd_clean` membedakan `-x` (ikut diabaikan) dan `-X` (HANYA yang diabaikan), termasuk
  gabungan flag (`-fdXn`); pesan percobaan tidak lagi menyebut `-fd` secara khusus.
- **`js/app.js`**: teks `explainFor` untuk `check-ignore -v` dan `clean -X`; `explainQuizFor`
  → `null` untuk keduanya; cheatsheet +2 baris (`check-ignore -v`, `clean -fdX`).
- **Animasi baru `renderFlowRmClean`** (`js/flow.js`, board `.rc-board`): 6 langkah —
  tiga file (`app.js` dilacak, `coretan.txt` untracked, `.env` diabaikan) → `git rm app.js`
  (muncul `deleted:` di staging) → `git rm --cached .env` (file tetap, tag jadi untracked) →
  `git clean -n` (sorot kuning) → `git clean -fd` (coretan hilang, .env aman) →
  `git clean -fdX` (.env ikut hilang, "folder kerja bersih"). `host`: `<div id="flowRm">`
  di tab Konsep setelah animasi cherry-pick; `flowEnsure('rmclean')` + `flowDone.rmclean`;
  param dev `?rmflow=<1..6>`; CSS `.rc-*` (grid 2 kolom, 1 kolom di <=720px).
- **Tes**: `explain.test.html` +3 → **64/64**; skenario 11/11.
- Verifikasi probe: state per langkah benar (`app.gone`, `staging.del`, `env.loose`,
  `preview`, `coretan.gone`, `env.gone`, `empty.on`); 414px → `docSW 399`, board 337px
  1 kolom, tidak ada overflow.
- **Screenshot visual (sudah)**: lewat Chrome CLI — bukan `capture_screenshot` — karena
  capturer bawaan memotret sebelum skrip scroll jalan:
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new
   --window-size=1440,900 --virtual-time-budget=8000 --screenshot=/tmp/x.png
   http://localhost:8777/_probe-vis.html` (probe = iframe index.html + `scrollTo` ke
  `#flowRm` setelah 1200ms). Hasil dicek dengan `read` pada file PNG:
  langkah 4 → `coretan.txt` & `.env` tersorot kuning (preview `clean -n`), staging
  `deleted: app.js`; langkah 6 → "folder kerja bersih" + caption `-fdX`.
  414px → board satu kolom (Folder kerja di atas Staging), tanpa overflow.
  Trik ini dipakai lagi kalau butuh screenshot animasi lain.

### Sesi sebelumnya: simulasi `.gitignore` sungguhan
- **Engine (`js/engine.js`)**:
  - `ignorePatterns()` membaca `.gitignore` dari workdir (atau index), buang komentar/kosong.
  - `globRe(glob)` → regex: `**` = lintas folder, `*` = dalam satu segmen, `?` = satu huruf.
  - `isIgnored(path)` — aturan: baris terakhir menang, `!` membatalkan, akhiran `/` = folder
    (cocok juga untuk file di dalamnya), `/` di depan = relatif ke root, tanpa `/` = cocok
    nama segmen di kedalaman mana pun. `.gitignore` sendiri tidak pernah diabaikan.
  - `cmd_add`: file yang diabaikan dilewati → pesan `The following paths are ignored by
    .gitignore:` + saran `git add -f`; `-f/--force` benar-benar memaksa masuk staging.
  - `cmd_status`: `untracked` dipisah dari `ignored`; daftar ignored hanya tampil dengan
    `git status --ignored`.
  - `cmd_clean`: `-x` ikut menyapu file yang diabaikan; kalau tidak ada untracked tapi ada
    yang diabaikan → petunjuk "pakai git clean -fdx". Deteksi `-n` & `-f` kini tahan
    gabungan flag (`-fdxn`).
  - **perintah baru** `git check-ignore <file>` (masuk `needRepo` + `git help`).
- **`js/app.js`**: `explainFor` — `add` (diabaikan / `-f`), `status --ignored`,
  `check-ignore`, teks `clean -x` diperbarui (catatan "belum disimulasikan" dihapus);
  `explainQuizFor` → `null` untuk kasus-kasus itu supaya teks panjang tampil.
  Panel **Isi Repo** kini menandai file terabaikan (kelas `.f.ignored`, CSS garis putus-putus).
  Cheatsheet: 4 baris baru (`clean -fdx`, `status --ignored`, `check-ignore`, `add -f`).
- **Misi baru** (ditaruh paling akhir agar indeks `missionsDone` lama tidak bergeser):
  "Cegah file rahasia ikut ter-commit dengan .gitignore" — syarat: `.gitignore` & `.env` ada
  di workdir, `.env` tidak di index, `isIgnored('.env')`, dan sudah ada commit. Total **19 misi**.
- **Tes**: `explain.test.html` +11 kasus `.gitignore` → **61/61**; skenario tetap 11/11.
- Verifikasi: probe DOM → panel Isi Repo memberi kelas `ignored` untuk `.env`;
  `git status --ignored`, `git add .` (melewati file), `git check-ignore` (kena/tidak kena),
  `git clean -fdx` (ikut menyapu) semuanya keluar sesuai harapan.
- `.gitignore` repo: tambah `git-belajar/_probe*.html` supaya file probe tidak ikut ter-commit
  (dua file probe sempat masuk commit 65b9980, sekarang dihapus).

### Sesi sebelumnya: `git rm -r` / `git clean -x` + tombol Putar mengulang dari langkah 1
- **Engine `cmd_rm`**: folder (pathspec yang cocok lewat prefix, bukan nama file persis) kini
  butuh `-r`/`--recursive` — tanpa itu `fatal: tidak bisa menghapus 'libs' — itu folder, bukan
  file. Tambahkan -r: git rm -r libs`. Flag `-r` dikenali dalam gabungan (`-rf`).
- **Engine `cmd_clean`**: deteksi `force` digeneralisasi jadi `args.some(a => /^-[a-zA-Z]*f/)`
  supaya `git clean -fdx` jalan (dulu cuma `-f`, `-fd`, `-df`).
- **`explainFor`**: rm → teks "menolak menghapus folder tanpa izin tegas" dan teks
  "Dihapus rekursif" untuk `-r`; clean → teks `-x` (ikut menyapu file yang diabaikan
  `.gitignore`, plus catatan jujur bahwa `.gitignore` belum disimulasikan di simulator).
  **`explainQuizFor`**: `rm -r` dan `clean -x` mengembalikan `null` → teks panjang yang tampil.
- **`mountPlayer`**: `start()` sekarang `if (i >= total - 1) show(0)` — menekan **Putar** di
  langkah terakhir mengulang dari langkah 1 (sebelumnya diam saja).
- **Tes**: `explain.test.html` +6 kasus → **50/50**; skenario tetap 11/11.
  Probe putar: `?bisect=5` → klik Putar → langkah 1 ("❚❚ Jeda") → satu interval → langkah 2.
- README: "44 kasus" → "50 kasus".

### Sesi sebelumnya: 2 misi baru (`git rm --cached`, `git clean`) + assert ketat skenario
- **`MISSIONS` (`js/app.js`) +2 di ujung daftar** (indeks 16 & 17; `missionsDone` menyimpan
  indeks, jadi menambah di ujung tidak merusak progres lama):
  - "Keluarkan file rahasia dari Git tanpa menghapusnya (git rm --cached)":
    `h.some(c => /^git rm\s+--cached\b/.test(c)) && '.env' in s.workdir && !('.env' in s.index)`.
  - "Sapu file untracked dengan git clean":
    `h.some(c => /^git clean\s+-[a-zA-Z]*f/.test(c))` + semua isi workdir sudah dilacak.
  - Total misi **18**; `#missionCounter` sekarang `0/18`.
- **`tests/scenarios.test.html`**: tiap kasus kini juga mengassert `jumlah commit` tepat
  (`#graph .g-node-group`) dan `minimum pill` (`#graph .g-node-group rect`):
  demo 2/3, conflict 3/2, rebase 4/2, squash 4/2, cherry 4/2, bisect 9/1, stash 1/1,
  worktree 2/2, submodule 1/1, tag 3/2, reflog 2/1. Tunggu 1800ms per iframe.
- Verifikasi: probe headless — setelah `git rm --cached .env` misi 17 tercentang
  (`counter=2/18` bersama `git init`), setelah `git clean -fd` misi 18 tercentang;
  DOM: 18 `.mission` ter-render, label terakhir = dua misi baru; 414px → `docSW 399`,
  hint membungkus (71px & 36px), `over=false`.
- `PORT=8798 bash tests/run.sh` → explain **44/44**, skenario **11/11**, exit 0.
- README/HANDOFF: "16 misi" → "18 misi".

### Sesi sebelumnya: rm idempoten dibetulkan + tes asap semua `?auto=`
- **Engine (`cmd_rm`)**: `tracked` sekarang `Object.keys(this.index)` saja (bukan index +
  headTree). Jadi `git rm a.txt` dua kali → yang kedua `fatal: pathspec 'a.txt' tidak cocok
  dengan file apa pun yang dilacak`, sama seperti git asli (dulu sukses-sukses saja).
  Efek samping dicek: `git rm --cached b.txt` lalu `git rm b.txt` juga ditolak (b.txt sudah
  untracked) — benar.
- **`?auto=` varian reflog/tag/worktree/submodule ternyata SUDAH ada** (app.js baris
  ~1704–1707) dan semuanya jalan; diverifikasi lewat probe: 11 skenario, tanpa error JS,
  graf terisi. Jadi kandidat itu resmi dicoret.
- Yang dikerjakan sebagai gantinya: **`tests/scenarios.test.html`** — memuat tiap
  `?auto=…` (demo, conflict, rebase, squash, cherry, bisect, stash, worktree, submodule,
  tag, reflog) di iframe baru, cek penanda pembuka di `#termOut`, `#graph svg` punya
  node, dan `window.onerror` kosong.
- **`tests/run.sh`** sekarang menjalankan dua halaman (`run_page <file> <budget>`), cetak
  hasil keduanya, exit 1 kalau salah satu gagal. `explain.test.html` +1 kasus
  (`git rm a.txt` dua kali) → **44/44**. Skenario **11/11**.
- Verifikasi: `PORT=8797 bash tests/run.sh` → 44/44 + 11/11, exit 0. Uji negatif: penanda
  'reflog' sengaja diubah → `10/11 lulus, 1 gagal` (jalur gagal benar).
- README bagian Tes diperbarui (44 kasus + 11 skenario).

### Sesi sebelumnya: `git rm` / `git clean` — penjelasan sadar-konteks + tes
- `explainFor` (`js/app.js`) untuk `rm`:
  pathspec tidak cocok → teks khusus (file tidak dilacak; untuk untracked pakai `git clean -fd`);
  file punya perubahan belum di-stage → "Git menolak menghapus" + pilihan `git add`/`git rm -f`;
  `--cached` (tetap); `-f` → teks "Dihapus paksa"; sisanya (tetap) + saran `git restore --staged`.
- `explainFor` untuk `clean`: output `requireForce` → "Git menolak jalan … pakai -n dulu";
  "Tidak ada file untracked" → teks khusus; `-n/--dry-run` → "Mode percobaan" (kini regex hanya
  cocok sebagai flag, bukan di dalam kata); `-fd` → teks lama.
- `explainQuizFor`: kasus gagal (`requireForce`, tidak ada untracked, pathspec, belum di-stage,
  `rm -f`) mengembalikan `null` supaya teks penjelasan panjang yang tampil, bukan kuis 2 pilihan.
  Kuis `rm --cached`, `rm`, `clean -n`, `clean -fd` tetap.
- `tests/explain.test.html`: +15 kasus (total **43**), termasuk alur `clean` tanpa `-f` → `-n` →
  `-fd` → `clean` lagi, `rm --cached` → `add` → `rm`, `rm tidakada.txt`, `rm b.txt` (berubah) →
  `rm -f b.txt`. `PORT=8796 bash tests/run.sh` → **43/43 lulus**.
- Catatan: `git rm` pada file yang sudah dihapus tapi belum di-commit ternyata sukses lagi di
  engine (bukan error) — headTree memang masih punya file itu; tidak diubah.

### Sesi sebelumnya: auto-scroll semua animasi + Putar berhenti saat gulir manual
- `mountPlayer` sekarang menjaga caption sendiri: setelah `opts.onShow(i)`,
  `root = host.parentElement` (host = `.fl-controls`) dicari `.fl-caption` + papan
  (`fl-board | cf-board | bs-board | st-board | ch-board | pr-board`) lalu
  `flKeepInView(papan, caption)`. Ini otomatis mencakup **duel, conflict, squash,
  bisect, stash, cherry, solo** — tidak perlu satu-satu di `draw()`.
  (Pemanggilan `flKeepInView(board, caption)` di `draw()` solo dihapus.)
- Papan tim memakai `captionScroll: false` (baris aktif tetap targetnya, lihat sesi
  sebelumnya).
- **Putar berhenti sendiri kalau pengguna menggulir**: di tick `setInterval`, kalau
  `Date.now() < flAutoScrollMuteUntil` → `stop()` dan tidak maju. `start()` me-reset
  mute ke 0, jadi menekan Putar = niat eksplisit boleh menggulir otomatis lagi.
- Verifikasi (probe iframe, Chrome headless, virtual time):
  bisect di tab Konsep 414x560: caption `top 228` tetap aman; **tekan Putar → `wheel`
  → setelah 1 interval label kembali "▶ Putar", dot tetap 1**; tanpa gulir manual →
  dot maju ke 2 dan label tetap "❚❚ Jeda".
  Solo 414x520 langkah 11: `scrollY 707 → 802`, caption `228–504` aman.
  Papan tim (`wf=team`) 414x520 langkah 10: `scrollY 1998 → 2453`, baris `445–500` aman.
  `node --check js/flow.js` OK, `tests/run.sh` 28/28.

### Sesi sebelumnya: auto-scroll sopan untuk animasi (solo + papan tim)
- `js/flow.js`: `teamKeepInView` -> **`flKeepInView(scope, el)`** (generik, dipakai dua
  animasi): papan tim `draw(k)` -> `flKeepInView(wrap, cur)`; DAG solo `draw(k)` ->
  `flKeepInView(board, caption)` (caption = judul + penjelasan + perintah, bagian yang
  paling sering keluar layar di ponsel).
- **Guard gulir manual** (`installScrollGuard`, dipasang sekali lewat
  `window.__flScrollGuard`): listener `wheel`, `touchmove`, dan `keydown`
  (panah/PageUp/PageDown/Home/End) mengisi `flAutoScrollMuteUntil = Date.now() + 6000`;
  `flKeepInView` langsung `return` selama 6 detik itu, jadi auto-scroll tidak berebut
  dengan gulir pengguna.
- Verifikasi (probe iframe, Chrome headless):
  **Solo** 414x560 (caption langkah 11 = 276px tinggi): `scrollY 707 -> 766`, caption
  `top 264 bottom 540` terlihat; setelah `wheel`, klik langkah 11 -> `scrollY` tetap 707.
  Pada 414x800 caption memang selalu muat (maks bottom 609) -> tidak ada gulir, tidak goyang.
  **Papan tim** 1200x760: langkah 10 -> `scrollY 1110 -> 1162`, baris aman (`682-740`);
  langkah 1 -> `1098` (`151-209`); setelah `wheel` -> tidak menggulir.
  `node --check js/flow.js` OK, `tests/run.sh` 28/28.

### Sesi sebelumnya: auto-scroll baris aktif di papan tim (Workflow · tim)
- `js/flow.js`: fungsi `teamKeepInView(wrap, el)` (kini sudah digeneralisasi jadi
  `flKeepInView`), dipanggil di akhir `draw(k)`.
- Aturan: **hanya** menggulir kalau (a) papan `.pr-board` sedang terlihat di viewport
  (kalau `b.bottom < 0 || b.top > view` → tidak mengganggu), dan (b) baris aktif
  keluar dari area aman (di bawah topbar + subnav sticky + 28px, atau lewat dari
  `innerHeight - 20`). Gulir secukupnya (`window.scrollBy`, baris dipertahankan di
  posisi paling dekat, bukan dipaksa ke tengah). Hormati `prefers-reduced-motion`
  (`behavior:'auto'`).
- Verifikasi (probe iframe `_probe-team.html`, 1200x760, Chrome headless):
  A) papan di luar layar → klik langkah 5, `scrollY` tetap 0;
  B) papan terlihat, lompat ke langkah 10 → `scrollY 1110 → 1162`, baris
  `top 682 bottom 740` (aman);
  C) balik ke langkah 1 → `1098`, baris `151–209` (aman);
  D) tombol ◀ dari langkah 10 → baris 9 aman (`616–674`);
  E) klik berulang saat sudah aman → `scrollY` tidak berubah (tidak goyang).
  `tests/run.sh` tetap 28/28. `node --check js/flow.js` OK.

### Sesi sebelumnya: tautan balik simulator → animasi
1. Di tab **Simulator**, antara `#explainBox` dan `#quickCmds`: `<div class="back-anim" id="backAnim" hidden></div>`.
2. `js/app.js`: `BACK_LINKS` (stash, cherry, bisect, rebase→flowDuel, conflict, squash)
   + `setBackLink(id)` — mengisi tombol ungu "↖ balik ke animasi …" (atau
   menyembunyikannya untuk skenario tanpa animasi). Tombol → `showTab(tab)`,
   pilih segmen `team` bila perlu, `flowEnsure(...)`, lalu `scrollIntoView` +
   kelas `.back-flash`.
3. `setBackLink('<id>')` dipanggil di awal tiap `run*Scenario()` (worktree, submodule,
   reflog, tag → `setBackLink(null)`).
4. `style.css`: `.back-anim`, `.back-btn`, `@keyframes backFlash`.
5. Verifikasi: `node --check` OK; probe iframe `?auto=bisect` → tombol muncul, klik →
   tab `konsep`, `flowBisect` ter-render; `?auto=tag` → tombol tersembunyi;
   414px → `scrollWidth 399`, tombol 236px, tanpa overflow.

### Sesi sebelumnya: peta cepat animasi → simulator (tab 1 · Konsep)
1. Section **"🗺 Peta cepat: animasi → simulator"** di awal tab **1 · Konsep**,
   sebelum "Tiga area + satu remote" — `<div class="map-grid" id="simMap">` (diisi JS).
2. `js/app.js`: `SIM_MAP[]` (11 kartu: demo, stash, cherry, bisect, conflict, rebase,
   squash, worktree, reflog, tag, submodule). Klik kartu → `showTab('simulator')`,
   scroll ke `#term`, lalu jalankan `run()` masing-masing (skenario yang sama dengan
   `?auto=`).
3. `js/app.js`: skenario baru `runStashScenario()` + `?auto=stash`.
4. `style.css`: blok `.map-*` (grid auto-fill 268px; `@media(max-width:560px)` satu kolom).
5. Verifikasi: `node --check` OK; screenshot 1440px rapi; probe klik kartu → tab aktif
   `simulator` dan terminal menjalankan skenario stash; 414px → `scrollWidth 399`, `over: []`.

### Sesi sebelumnya: animasi `git stash` + `git cherry-pick` (tab 1 · Konsep)
1. Dua section baru di tab **1 · Konsep**, setelah `flowDuel`:
   `<div class="flow-card" id="flowStash">` dan `<div class="flow-card" id="flowCherry">`.
2. `js/flow.js`: `STASH[]` + `renderFlowStash(host)` — board HTML dua panel
   (Working Directory dengan baris file `.st-file`, dan "laci" `.st-stack` berisi
   `.st-entry`). Kelas `.stashed` / `.popped` di board mengatur buka-tutup baris file
   lewat `opacity`/`max-height`; pil branch berubah `main` → `hotfix/urgent` di langkah 3.
3. `js/flow.js`: `CHERRY[]` + `renderFlowCherry(host)` — satu SVG dua lane (main/hotfix),
   node `M1 M2 H1 perbaikan H3` + node `H′` (`.ch-n.new`) yang muncul di langkah 2 ke atas,
   panah salin putus-putus `.ch-copy` (langkah 2) dan edge `M2–H′` (`.ch-picked`).
   Pil `main` bergeser ke H′ lewat `translate` di CSS.
4. `style.css`: blok `.st-*` dan `.ch-*`; `@media (max-width:760px)` membuat `.st-board`
   satu kolom.
5. `js/app.js`: `flowDone.stash` / `flowDone.cherry` + `flowEnsure` saat tab `konsep` tampil.
6. Verifikasi: `node --check` OK; screenshot langkah 1,3,5 (stash) dan 1,2,4 (cherry-pick)
   bersih; lebar 414px dicek lewat probe iframe (`scrollWidth 414`, `over: []`).

### Sesi sebelumnya: animasi `git bisect` (tab 1 · Konsep)
1. Section **"🎬 Animasi: `git bisect` — cari commit perusak"** di tab **1 · Konsep**,
   tepat sebelum "Siklus hidup status file" — `<div class="flow-card" id="flowBisect">`.
2. `js/flow.js`: `BISECT[]` (5 langkah) + `renderFlowBisect(host)`; satu SVG berisi 8
   node commit `c1..c8`, penanda `v1.0 ✓` dan `sekarang ✗`, bar rentang kandidat
   (`.bs-range-bar`), dan panah probe (`.bs-probe`, segitiga di atas node yang dites).
   Tabel `PLAN[]` menentukan status tiap langkah: probe c5 (good) → probe c7 (bad)
   → probe c6 (good) → pelaku c7 (`.culprit`, teks PELAKU). Deep-link:
   `?tab=konsep&bisect=4`.
3. `js/app.js`: `flowDone.bisect` + `ensureFlow('bisect')` saat tab `konsep` tampil.
4. `style.css`: blok `.bs-*` (bar rentang beranimasi lewat transisi `x`/`width`).
5. Verifikasi: `node --check` OK; screenshot langkah 1,4,5 bersih; lebar 414px
   dicek lewat probe iframe (`scrollWidth 414`, `over: []`).

### Sesi sebelumnya: animasi `git rebase -i` / squash (tab 3 · GitHub)
1. Section **"🎬 Animasi: `git rebase -i` — 3 commit jadi 1"** di tab **3 · GitHub**,
   setelah `Merge vs Squash vs Rebase` dan sebelum `.gitignore`
   — `<div class="flow-card" id="flowSquash">`.
2. `js/flow.js`: `SQUASH[]` (5 langkah) + `renderFlowSquash(host)`; graf SVG
   (main A→B, branch A–B–wip–typo–tombol) + panel kanan `.sq-todo` yang berubah
   peran: langkah 1 `git log --oneline` (kata kerja disembunyikan lewat `.as-log`),
   langkah 2+ jadi daftar `pick`, langkah 3 dua baris jadi `squash`, langkah 4+
   menyusut jadi satu baris + "3 commit → 1 commit". Node lama jadi `.ghost`
   (putus-putus), node `S` muncul, pill `main` geser lewat
   `.sq-pill.at-s { transform: translate(76px, 0) }`.
   Deep-link: `?tab=github&squash=3`.
3. `js/app.js`: `flowDone.squash` + `ensureFlow('squash')` saat tab `github` tampil.
4. `style.css`: blok `.sq-*` (grid 1.15fr/1fr → 1 kolom ≤760px).
5. Verifikasi: `node --check` OK; screenshot langkah 1,3,4,5 bersih; lebar 414px
   dicek lewat probe iframe (`scrollWidth 414`, `over: []`). Dua bug ketemu saat
   screenshot: pill `main` salah geser (translate -76px/46px → 76px/0) dan panel
   todo hilang di langkah terakhir (bikin layout goyang).

### Sesi sebelumnya: animasi konflik merge (tab Workflow · tim)
1. Section **"🎬 Animasi: menyelesaikan konflik merge"** (5 langkah) sebelum
   "Rilis, hotfix, dan konflik" di panel **tim** — `<div class="flow-card" id="flowConflict">`.
2. `js/flow.js`: `CONFLICT[]` + `renderFlowConflict(host)`; dua panel kode
   (main oleh "Budi" `qty * 10000` vs feat "kamu" `qty * 12000`), panel file
   `app.js` dengan penanda `<<<<<<< =======  >>>>>>>`, lalu panel "resolved".
   Langkah 2 memunculkan badge `CONFLICT (content): Merge conflict in app.js`,
   langkah 3 memberi label pada tiap penanda (`.cf-tag`), langkah 4 menukar
   file bertanda jadi versi bersih + `git add / git commit` (atau `git rebase --continue`),
   langkah 5 aturan dua-parent. Deep-link: `?tab=workflow&wf=team&conflict=3`.
3. `js/app.js`: `flowDone.conflict`, `ensureFlow('conflict')` dipanggil saat panel
   `team` ditampilkan.
4. `style.css`: blok `.cf-*` (board 2 kolom → 1 kolom ≤700px, alert, file,
   penanda berwarna, tag penjelas, resolved). CATATAN: segmen kali ini pakai
   `.cf-code` sendiri, bukan `.fl-svg`, jadi tidak terkena `min-width: 520px`.
5. Verifikasi: `node --check` OK; screenshot 1440 langkah 1,2,3,4,5 bersih;
   lebar 414px diukur lewat iframe probe (`scrollWidth 399`, `over: []`) → aman
   (screenshot langsung 414px tampak terpotong itu artefak minimum-window Chrome).

### Sesi sebelumnya: duel merge vs rebase (tab 1 · Konsep)
1. Section baru **"🔀 Merge vs 📏 Rebase"** di akhir tab Konsep, di atas tombol
   "Lanjut: coba simulator" — `<div class="flow-card" id="flowDuel">`.
2. Dua graf SVG berdampingan (`.duel` grid 2 kolom, jadi 1 kolom di ≤700px):
   kiri merge (commit M dengan 2 parent), kanan rebase (C/D lama jadi bayangan
   putus-putus, lahir C′/D′, lalu main fast-forward ke D′). 5 langkah sinkron.
3. Tiap panel punya baris status sendiri (`.duel-say`) + caption bersama.
4. Deep-link: `?tab=konsep&duel=3`.
5. JEBAKAN: `.fl-svg` punya `min-width: 520px` (untuk scroll horizontal di
   Workflow). Di duel itu bikin graf meluber — ditimpa `.duel-svg { min-width: 0 }`
   plus `.duel-side { min-width: 0 }` supaya kolom grid mau menyusut.

### Sesi ini: animasi tab Workflow
1. **Animasi solo** (`#flowSolo`) — 11 langkah dalam grafik SVG: main sehat →
   `switch -c` → 2 commit kecil → `push -u` → main jalan terus → `rebase` (commit
   lama jadi bayangan putus-putus) → merge fast-forward → push → hapus branch → tag v1.2.0.
   Tiap langkah punya judul, tag pelaku, "kenapa"-nya, dan perintahnya.
2. **Animasi tim** (`#flowTeam`) — papan dua kolom (💻 Laptopmu vs ☁️ GitHub):
   main baru → branch → 2–3 commit → 1 commit bersih (amend) → push -u → buka PR →
   CI hijau → perbaiki → Squash & merge → hapus branch + sinkron.
   Tiap kartu punya nomor langkah dan dihubungkan kabel `.pr-wire`.
3. `mountPlayer()` dipakai kedua animasi; mendukung `?flow=N` / `?flowteam=N`
   untuk lompat ke langkah tertentu (deep-link) dan tombol "▶ Putar" auto-maju
   tiap 3–3,2 detik sampai habis.
4. `window.__flowRedraw` dipanggil saat ganti panel (solo/tim) atau resize supaya
   posisi kabel `.pr-wire` dihitung ulang.
5. Kontrol (`.fl-controls`) sengaja ditaruh **di atas** papan, bukan di bawah caption.

### Sesi sebelumnya: mini-kuis panel "Apa yang terjadi?"
1. Rekap skor mini-kuis tiap 5 tebakan: `renderQuizRecap()` — daftar topik lemah,
   bar per topik, dan tombol "↺ Reset skor" (`quizByTopic`, `QUIZ_RECAP_EVERY = 5`).
2. Perintah baru di engine: `git rm` (`--cached`, `-f`) dan `git clean`
   (`-n`, `-f`/`-fd`), plus entri kuis + penjelasannya di `app.js`.
3. Panel **"Apa yang terjadi?"** (`#explainBox` / `#explainText`) di kolom kiri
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

## Sesi terakhir — paket 1–2 hasil review (REVIEW.md)

### Engine (`js/engine.js`)
- **`cmd_config`** baru (`git config --global user.name|user.email|init.defaultBranch`)
  — jalan tanpa repo; nilai dipakai sebagai `Author` commit.
- **`cmd_log`** ditulis ulang: `--graph` (prefix `* `), `--all` (semua branch +
  remote-tracking), `-p`/`--patch`, `-n N` / `-3`, `-S "teks"` (pickaxe).
- **`cmd_branch`**: `-d` menolak branch yang belum di-merge (`ancestors(HEAD)` atau
  remote-tracking), `-D` paksa hapus.
- **`cmd_diff`**: dukung dua ref — `git diff main fitur`, `git diff main...fitur`.
- **`cmd_push`**: non-fast-forward → `! [rejected]` + saran `git pull`;
  hanya lolos dengan `--force` / `--force-with-lease` (dengan peringatan).
- **`cmd_pull`**: `--rebase` memindahkan commit lokal ke atas `origin/<branch>`
  (pakai `rebasing` + `replayQueue`, jadi konflik tetap bisa `--continue/--abort`).
- `cmd_help` diperbarui mengikuti perintah baru.

### Materi (`index.html`, `js/flow.js`, `js/app.js`)
- Tabel gejala: `git log -S` (pickaxe) → `git blame <file>`; ada baris terpisah
  untuk pickaxe.
- `merge --squash` + `branch -d` diperbaiki → `branch -D` + penjelasan kenapa
  `-d` gagal setelah squash (index timeline langkah 5, tabel alur kerja #10,
  `renderFlowTeam` langkah terakhir, cheatsheet).
- `git switch v1.2.0` diberi catatan detached HEAD (`git show v1.2.0` dulu).
- Bisect: "7 commit" → "8 commit" di teks section (samakan dengan animasi).
- Cheatsheet: tambah `git log -p`, `git log --oneline -5` (ganti `| head -5` yang
  tidak didukung), `git branch -D`, `git pull --rebase`, `git diff main fitur`;
  deskripsi `--force-with-lease` dipertegas.
- **Urutan misi 16 langkah diurutkan ulang** (indeks array, `MISSIONS`):
  init → branch → commit → merge ff → conflict → rebase → squash → undo → push →
  cherry-pick → tag → reflog → blame → bisect → worktree → submodule.

### Paket 3 — blok baru di tab Konsep (`index.html`)
- **⚙️ Persiapan awal** (setelah hero-card): `git config --global user.name/user.email/
  init.defaultBranch` + tabel + catatan "alur pertama kali pakai Git".
- **🔎 Membaca riwayat** (sebelum nav-next): tabel 6 pertanyaan → perintah
  (`log --oneline -5`, `log --oneline --graph --all`, `log -p`, `show <id>`,
  `blame <file>`, `log -S "teks"`) + note pembeda blame vs pickaxe + variasi nyata
  (`--author`, `--since`, `-- <file>`, `blame -L`).
- **📖 Glosarium** (akhir tab Konsep): 8 istilah — HEAD, detached HEAD, origin,
  upstream, origin/main, backport, force-push, fast-forward.
- Tabel konsep sekarang 3 (`table.tbl`), tinggi tab Konsep naik ~8784px @414.
- Verifikasi: probe iframe 414 → `scrollWidth 399`, `over` hanya elemen `.zone`
  (diagram yang memang di-scroll horizontal, sudah ada sebelumnya); 3 tabel render;
  screenshot 1440 bersih.

### Paket 4 — aksesibilitas (`style.css`)
- **`@media (prefers-reduced-motion: reduce)`** (blok baru di akhir file): durasi animasi &
  transisi → `.001ms`, `scroll-behavior: auto`, dan `transform` hover dinonaktifkan.
- **`:focus-visible`** global (outline hijau 2px, offset 2) + daftar selector khusus
  (`.btn`, `.fl-btn`, `.fl-dot`, `.tabs button`, `.map-card`, `.back-btn`, `#reflogList button`),
  plus aturan untuk `input`/`textarea`.
- **Target sentuh**: titik langkah `.fl-dot` sekarang kotak 24×24 (WCAG 2.2 AA) dengan titik
  visual 9px digambar lewat `::after`; `gap` 4px → pitch 28px, tidak tumpang tindih.
  `.btn.tiny` dapat `min-height: 32px`.
- **`@media (pointer: coarse)`**: `.btn.tiny`/`.fl-btn` min-height 40px, `.fl-dot` 34×34
  (titik 11px), `.back-btn` padding 10px 16px.
- **Kontras**: `#5b6b83` (`.sq-lane`, `.ch-lane`) dan `#6b7a90` (`.st-none`) dinaikkan ke
  `var(--muted)` `#8b9ab3` → lolos AA.
- Verifikasi: probe 414 — `scrollWidth 399`, `over: []` (konsep & simulator), nol error JS;
  `.btn.tiny` computed `min-height: 32px`; `.fl-dot` box 24×24 pitch 28; titik aktif tetap
  terlihat (screenshot); aturan `prefers-reduced-motion` & `:focus-visible` ada di CSSOM.

### Paket 9 — progres tersimpan (localStorage)
- Kunci: `git-belajar:progress:v1` → `{ tab, quizPicks, quizTotal, quizRight, quizByTopic, missionsDone }`.
  Semua akses dibungkus `try/catch`; bila localStorage diblokir (`progressBlocked`) aplikasi
  tetap jalan tanpa menyimpan.
- **Tab terakhir**: `showTab()` menyimpan `progress.tab`; saat load, `URLP.get('tab')` tetap
  menang, kalau tidak ada dipakai `progress.tab`, kalau tidak ada juga tab default (Konsep).
- **Kuis tab 6**: `renderQuiz(restore)` — logika jawab diekstrak jadi `lock(idx, remember)`;
  jawaban tersimpan di `quizPicks[i]` dan dipulihkan (kartu terkunci + penjelasan tampil)
  saat halaman dibuka lagi. `#quizReset` menghapus `quizPicks`.
- **Mini-kuis "Apa yang terjadi?"**: `quizTotal` / `quizRight` / `quizByTopic` dimuat dari
  store, ditulis setiap jawaban, dan direset ikut tombol "↺ Reset skor". `setExplainHead()`
  dipanggil sekali saat init agar skor tersimpan langsung terlihat.
- **Misi**: index misi yang selesai masuk `missionsDone`; misi yang dulu selesai tampil
  garis putus-putus + label "✓ pernah selesai", plus catatan `#missionEver` di bawah daftar.
- **Tombol "↺ hapus progres tersimpan"** (`#progressReset`) di navbar kuis: reset store,
  render ulang kuis + misi + head.
- Verifikasi (probe iframe Chrome headless, localStorage nyata): jawab 2 soal kuis →
  reload tanpa `?tab` → tab `simulator` aktif, 2 kartu kuis terkunci (skor 0/2), misi
  0/16 tapi 2 `.mission.ever` + catatan, explain-head menampilkan skor tersimpan;
  `#progressReset` → store `null`, skor 0/10, 0 kartu terkunci, reload → tab `konsep`.
  `tests/run.sh` tetap 28/28. Screenshot: dua tombol di navbar kuis rapi, label
  "✓ pernah selesai" terlihat di misi lama.

### Paket 8 — tes regresi penjelasan
- `tests/explain.test.html`: menjalankan 28 perintah di simulator (iframe `index.html?tab=simulator`)
  lalu mengecek isi `#explainText` memuat potongan teks yang diharapkan. Tiap kasus =
  `[perintah, potongan-teks, label]`; hasil ditulis ke `<pre id="result">`.
- `tests/run.sh`: cari Chrome/Chromium → `python3 -m http.server 8791` sementara →
  `--headless=new --dump-dom` → cetak PASS/FAIL. Exit 0 semua lulus, 1 ada gagal, 2 Chrome
  tidak ada / tes tidak selesai. `PORT` bisa di-override.
- Cakupan: init/shell/add/commit/status, kuis stash (polos, list, apply, drop, -u),
  kuis log (polos, --oneline, --graph, --all, -p, -n), push (--force-with-lease, --force, -u),
  bisect (start, run, reset), worktree (add, remove), submodule (add, update), restore.
- Verifikasi: `tests/run.sh` → 28/28 lulus, exit 0 (sebelum kasus uji sengaja dihapus,
  1 gagal dan exit 1 — jadi jalur gagalnya juga terbukti jalan).
- Batasan: tes ini butuh Chrome terpasang dan menjalankan server lokal; belum ada di CI.

### Paket 7 — stash & log (kuis + engine)
- **`js/engine.js` `cmd_stash`**: tambah `stash apply` (mengembalikan perubahan, entri stash
  tetap ada) dan `stash drop` (buang entri teratas tanpa mengembalikan). `git help` ikut
  menyebut `apply|drop|list`.
- **`explainQuizFor`** — kuis khusus untuk:
  `stash` pop/apply/drop/list/-u (5 varian, sebelumnya cuma pop vs generic) dan **log** yang
  sebelumnya tidak punya kuis sama sekali: `--oneline`, `--graph`, `--all`, `-p/--patch`,
  `-S "teks"`, `-n/-5`, plus log polos.
- **`explainFor`** ikut dibedakan: stash (pop vs apply vs drop vs list) dan log
  (--graph/--all/-p/-S vs polos).
- Verifikasi: 17 perintah dieksekusi lewat `#termIn` di Chrome headless — semua kuis yang
  dimaksud muncul (mis. "Bedanya stash apply dengan stash pop?", "Garis tambahan pada
  git log --graph menandakan apa?"); hitungan stash di panel kanan: 0 → stash 1 →
  apply tetap 1 → drop 0; jawaban kuis menampilkan teks explainFor yang sesuai ("✓ Tepat.
  Riwayat ditampilkan sebagai pohon…").

### Paket 6 — perluasan penjelasan + sub-nav dirapikan
- **`explainFor`** (`js/app.js`) kini membedakan kasus yang sebelumnya dijawab generik:
  `push --force-with-lease` / `--force` / `--delete` / `-u`, `bisect start|run|reset`,
  `worktree add|remove`, `submodule add|update|status`, dan `restore [--staged]`.
- **`explainQuizFor`**: untuk kasus khusus itu kuis 2 pilihan diganti penjelasan penuh
  (`return null` → teks `explainFor` yang tampil). Kuis generik untuk push/stash/merge tetap.
- **Sub-nav tidak lagi menduplikasi judul hero** — pil diambil dari `.sec-title` saja
  (konsep 10, github 6, workflow 13 pil).
- Verifikasi: 17 perintah dijalankan lewat `#termIn` di Chrome headless; semuanya
  mengeluarkan teks yang dimaksud (push varian, bisect, worktree, submodule, restore).
  Screenshot 1440 konsep: pil pertama = "Persiapan awal sekali seumur…", aktif, hero di bawahnya.

### Paket 5 — navigasi & keseimbangan layout
- **Sub-nav sticky** (`style.css` `.subnav*` + `js/app.js` `buildSubNavs()`):
  dibangun otomatis dari `.hero-card h2, .sec-title` untuk tab yang punya >= 5 bagian
  (konsep 11, github 7, workflow 14; cheatsheet/simulator/kuis dilewati).
  Tiap pil: scroll ke bagian dengan offset `topbar + subnav + 14px`; `spy()` menandai pil
  aktif saat scroll (rAF + passive), dipanggil sekali setelah build.
  `syncSubNavTop()` menyetel `nav.style.top = topbar.offsetHeight` (ikut resize).
  Scroll memakai `behavior:'auto'` bila `prefers-reduced-motion: reduce`.
- **Simulator**: `.sim-left` sekarang `position: sticky; top: 88px` (mati di <=1000px lebar
  dan <=820px tinggi), `.term { max-height: 620px }`, `.term-out` tanpa `max-height: 460px`
  di desktop (tetap 460 di layar sempit). Terminal + panel "Apa yang terjadi?" + quick cmds
  ikut menempel saat panel kanan di-scroll.
- Verifikasi: probe 1440 — `.sim-left` top 97 → 88 setelah scroll 700, terminal utuh di
  viewport; 3 sub-nav terbentuk (11/7/14 pil), `nav.style.top` 71px; aritmetika scroll
  diuji: heading mendarat tepat 14px di bawah nav; 414px — `scrollWidth 399` di konsep,
  workflow, simulator, `over` hanya elemen di dalam kontainer scroll (`.subnav-btn`, `.zone`).
  Catatan: Chrome headless tidak menganimasi `behavior:'smooth'`, jadi smooth-scroll hanya
  diverifikasi rumusnya, bukan animasinya.

### Verifikasi
- `node --check js/engine.js js/app.js js/flow.js` OK.
- Uji engine lewat node (shim `global.window = {}`): push non-ff ditolak,
  `--force-with-lease` lolos, `pull --rebase` meluruskan riwayat, `blame`,
  pickaxe, `diff main fitur`, `branch -d` vs `-D`, `log --graph --all`, `config`.
- Probe iframe 1440 di Chrome headless: 16 misi ter-render (`missionCounter`; kini 18 misi),
  tidak ada error JS; cheatsheet 73 baris, semua entri baru muncul, `| head -5` hilang.
- Sudah dikerjakan: paket 3, 4, 5 (di atas) — semua temuan review sudah ditangani.
  Kandidat berikutnya: lihat daftar di bawah.

## Dev helper URL
`?tab=simulator|konsep|github|workflow|cheatsheet|kuis`,
`?wf=solo|team` (pilih panel Workflow), `?flow=<1..11>` / `?flowteam=<1..10>`
(lompat ke langkah animasi), `?duel=<1..5>` (langkah merge vs rebase),
`?conflict=<1..5>` (langkah konflik merge), `?squash=<1..5>` (langkah `rebase -i`),
`?bisect=<1..5>` (langkah git bisect), `?stash=<1..5>`, `?cherry=<1..5>`,
`?auto=stash` (skenario simulator baru),`
`?scrollms=<ms>` (atur jeda scroll otomatis, 0 = langsung),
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
- Perluas cakupan `explainFor` / `explainQuizFor` (mis. `git push --force-with-lease`,
  `git bisect run`, `git submodule update`).
- `?auto=` varian untuk reflog/tag/worktree/submodule (belum semua ada).
- Auto-scroll semua animasi + Putar berhenti setelah gulir manual → **selesai** (lihat sesi ini).
- `explainFor` untuk `git rm` / `git clean` → **selesai**; `?auto=` varian reflog/tag/
  worktree/submodule → **ternyata sudah ada** + kini dijaga tes asap (`scenarios.test.html`).
- Semua kandidat di daftar lama sudah selesai (misi rm/clean, assert skenario, `rm -r`,
  `clean -x`, Putar mengulang).
- Simulasi `.gitignore` → **selesai** (lihat sesi ini).
- Animasi `git rm`/`git clean`, `check-ignore -v`, `clean -X` → **selesai** (sesi ini).
- Kartu peta cepat rm/clean + skenario `?auto=rmclean` + ekspor progres JSON → **selesai**.
- Tema terang/gelap + tombol topbar → **selesai**.
- Push + terbit GitHub Pages (https://jensuid.github.io/git-belajar/) → **selesai**.
- Satu sumber (repo publik `git-park`, app di akar, Pages dari `/`) → **selesai**.
- Ide berikut: **impor** JSON progres (kebalikan ekspor, biar bisa pindah perangkat);
  isi deskripsi/topik repo GitHub; cek kontras tombol tema di 360px;
  tambahkan URL live di deskripsi repo (`gh repo edit --homepage`).
