# Belajar Git & GitHub — Panduan Interaktif

**Demo online:** <https://jensuid.github.io/git-park/>

Aplikasi web statis (tanpa server, tanpa dependency) untuk memahami konsep Git/GitHub dari nol
sampai bisa dipakai di proyek nyata.

## Cara membuka

Buka langsung `index.html` di browser:

```bash
open index.html          # macOS
xdg-open index.html      # Linux
```

Atau jalankan server lokal kalau mau:

```bash
python3 -m http.server 8777
# lalu buka http://localhost:8777
```

## Isi

| Tab | Isi |
|---|---|
| **1 · Konsep** | Mental model 4 area (Working Dir → Staging → Repo → Remote) dengan animasi file berpindah, siklus status file, catatan "commit = snapshot". **🎬 duel Merge vs Rebase** (dua graf berdampingan, 5 langkah, tombol Putar), **🗺 peta cepat animasi → simulator** (11 kartu, klik langsung mencoba skenarionya) dan tombol **↖ balik ke animasi** di simulator, **🎬 animasi `git bisect`** (8 commit, 3 tes, pelakunya ditandai), **🎬 `git stash`** (perubahan masuk "laci", working directory bersih, lalu `stash pop`) dan **🎬 `git cherry-pick`** (satu commit disalin ke main dengan hash baru) |
| **2 · Simulator** | Terminal Git *sungguhan* di browser: `init, status, add, commit, log, diff, branch, switch, merge (fast-forward + 3-way + konflik), rebase (termasuk -i / squash / --continue / --abort), merge --squash, commit --amend, cherry-pick (dengan --continue/--abort), bisect (start/bad/good/reset), worktree (add -b / list / remove), submodule (add / status / update --init), tag (ringan / -a -m / -d / push --tags / checkout <tag>), blame, shell `cd` antar-worktree, restore, reset, revert, stash, remote, push, pull, clone, reflog`. Dilengkapi **riwayat perintah** (↑/↓, Ctrl/⌘+L bersihkan, tombol `help` & `bersihkan`), graf commit (DAG) animatif, panel isi repo, panel **Reflog** (klik satu baris → perintah `git reset --hard <id>` langsung disiapkan di input), panel **Apa yang terjadi?** (penjelasan 1–2 kalimat tiap perintah), `.gitignore` ikut disimulasikan (`git add` melewati file yang diabaikan, `git status --ignored`, `git check-ignore`, `git clean -fdx` / `-fdX`, `git check-ignore -v`, riwayat `.gitignore` di panel Isi Repo), plus **mini-kuis** tebak-dulu untuk perintah penting (merge, rebase, reset, revert, cherry-pick, switch, push, stash, tag) — pilih 2 kemungkinan, langsung dapat koreksi + penjelasannya, dan 19 misi terpandu yang tercentang otomatis dengan bilah progres (tampilan ringkas: misi aktif saja, tombol "Lihat semua misi"). |
| **3 · GitHub** | Alur kerja nyata (feature branch → PR → merge) dengan animasi 7 langkah, cara konek repo + autentikasi (token / SSH / gh CLI), PR, review, fork, issue, .gitignore, conventional commits. Plus **🎬 animasi `git rebase -i`** (3 commit → 1: daftar `pick`/`squash` bergerak, commit lama jadi bayangan). |
| **4 · Workflow** | Panduan kerja nyata: **🎬 animasi solo** (11 langkah: branch → commit → push → rebase → merge ff → tag) dan **🎬 animasi tim** (10 langkah satu Pull Request, papan 💻 laptop vs ☁️ GitHub) + **🎬 animasi konflik merge** (5 langkah: dua versi baris sama → penanda `<<<<<<<` → file bersih → merge commit) dengan tombol Putar, penjelasan "kenapa", dan perintahnya; plus **solo developer** (ritme harian 6 langkah, aturan do/don't) dan **team developer** (pilih strategi Trunk-based / GitHub Flow / Git Flow, aturan protected main, alur PR 10 langkah, konvensi nama branch & Conventional Commits, checklist code review, rilis & hotfix, penanganan konflik) + pemeriksa penamaan branch/commit. |
| **5 · Cheatsheet** | 78 perintah, bisa dicari, difilter per kategori (chip), dan diklik untuk menyalin (dengan toast konfirmasi). Tekan `/` untuk fokus ke kotak cari. Bar pencarian menempel saat scroll. |
| **6 · Kuis** | 10 soal pilihan ganda dengan penanda opsi A–D, bilah progres, penjelasan langsung, dan ringkasan skor saat selesai. |

## Perintah simulator

Sama seperti Git asli, ditambah perintah shell sederhana untuk mengubah file:

```
git init | status | add <f>|. | commit -m "pesan" | log --oneline
git branch | branch <n> | switch <n> | switch -c <n>
git merge <branch> | diff | diff --staged | restore <f> | restore --staged <f>
git reset --hard HEAD~1 | revert HEAD | stash | stash pop | show <id> | reflog

# rebase & squash
git rebase main | git rebase -i HEAD~3 | git rebase --continue | git rebase --abort
git merge --squash fitur | git commit --amend -m "pesan baru"

# cherry-pick & bisect
git cherry-pick <id> | git cherry-pick --continue | git cherry-pick --abort
git bisect start | git bisect bad | git bisect good <id> | git bisect reset
git log --oneline <branch>
git remote add origin <url> | push -u origin main | pull | fetch | clone <url>

# worktree & submodule
git worktree add -b hotfix ../perbaikan main | git worktree list | git worktree remove ../perbaikan
cd ../perbaikan | pwd | ls
git submodule add <url> libs/ui-kit | git submodule status | git submodule update --init

# tag & blame
git tag v1.0.0 | git tag -a v1.0.0 -m "rilis 1.0.0" | git tag | git tag -d v1.0.0
git push --tags | git checkout v1.0.0 | git switch -c rilis v1.0.0
git blame <file>

ls | cat <f> | echo "isi" > <f> | echo "isi" >> <f> | touch <f> | rm <f> | clear
```

Contoh mengubah isi file (dipakai untuk misi konflik):

```bash
echo "versi gabungan" > app.js
git add app.js
git commit -m "merge fitur"
```

## Struktur file

```
git-park/
├── index.html      # seluruh materi (6 tab)
├── style.css       # tema gelap (default) + blok tema terang, animasi chip/node/edge
└── js/
    ├── engine.js   # mesin Git mini: object store, index, branch, merge 3-way, konflik
    ├── graph.js    # rendering graf commit (SVG DAG) + animasi node/edge baru
    ├── app.js      # wiring UI: tab, animasi konsep, terminal, misi, cheatsheet, kuis
    └── flow.js     # animasi papan (solo, tim, konflik, stash, bisect, rm/clean, …)
├── tests/          # tes explainFor + skenario (Chrome headless)
└── HANDOFF.md      # catatan kerja pengembang
```

## Kurikulum singkat

1. **Persiapan awal** — `git config --global` (nama, email, default branch).
2. **Tiga area + remote** — working dir → staging → repo → GitHub.
3. **Membaca riwayat** — `log -5`, `--graph --all`, `-p`, `show`, `blame`, `log -S`.
4. **Glosarium** — HEAD, detached HEAD, origin, upstream, origin/main, backport,
   force-push, fast-forward.

## Progres tersimpan

Semua jejak belajar disimpan di `localStorage` (`git-belajar:progress:v1`): tab terakhir,
jawaban kuis tab 6, skor mini-kuis "Apa yang terjadi?", dan daftar misi yang pernah selesai
(ditandai "✓ pernah selesai" di sesi berikutnya). Hapus lewat tombol
"↺ hapus progres tersimpan" di bawah kuis. Kalau browser memblokir localStorage
(mis. mode privat), aplikasi tetap jalan — hanya tanpa ingatan.

## Tes

```bash
tests/run.sh          # 64 kasus explainFor + 12 skenario ?auto=, Chrome headless
```

Dua halaman tes dijalankan berurutan:
- `tests/explain.test.html` — menjalankan daftar perintah di simulator lalu memastikan panel
  "Apa yang terjadi?" memuat penjelasan yang benar (kuis atau teks).
- `tests/scenarios.test.html` — memuat tiap skenario `?auto=…` (demo, konflik, rebase,
  squash, cherry, bisect, stash, worktree, submodule, tag, reflog) di iframe baru dan
  memastikan terminal terisi, graf punya node, dan tidak ada error JS.

Keluar kode 1 kalau ada kasus gagal, kode 2 kalau Chrome tidak ada.

## Tema terang / gelap

Tombol di kanan atas (`☀️ Terang` / `🌙 Gelap`) mengganti tema dan menyimpannya di
`localStorage` bersama progres lain (`progress.theme`). Kalau belum pernah dipilih, tema
mengikuti preferensi sistem (`prefers-color-scheme`) dan ikut berubah bila preferensi
sistem berubah. Untuk pengujian, tambahkan `?theme=light` atau `?theme=dark` di URL.
Panel yang sengaja tetap gelap di tema terang: terminal simulator, grafik commit, dan
kartu animasi. Blok kode mengikuti tema (permukaan kertas lembut di tema terang).

Tab **Kuis** punya tombol **⬇ ekspor progres (JSON)** — mengunduh `git-belajar-progres.json`
berisi tab terakhir, jawaban kuis, skor mini-kuis per topik, dan misi yang pernah selesai.

## Navigasi

- Tab panjang (Konsep, GitHub, Workflow) punya **sub-nav sticky** yang dibuat otomatis dari
  judul bagian: klik pil untuk lompat, pil aktif mengikuti posisi scroll dan otomatis digeser
  ke tengah. Item pertama "Pengantar" mewakili hero. Tab bisa dinavigasi dengan panah
  kiri/kanan (Home/End).
- Bilah **progres baca** tipis di atas layar menunjukkan posisi di halaman panjang.
- Di simulator, kolom terminal menempel saat panel kanan di-scroll (desktop >= 1000px).
- Di ponsel, topbar diringkas jadi 2 baris: brand + tombol tema, lalu tab yang bisa digeser.
- Tabel lebar bisa digeser horizontal di ponsel — kolom penjelasan tidak disembunyikan.

## Aksesibilitas

- Skip-link "Langsung ke konten", `role="tablist"/"tab"` + `aria-selected`, dan modal
  rebase dengan `role="dialog"`, Esc, serta focus trap.
- Menghormati `prefers-reduced-motion` (animasi & transisi dimatikan).
- Cincin fokus keyboard terlihat di semua tombol, tab, dan kartu.
- Target sentuh: titik langkah 24×24 (34×34 di layar sentuh), tombol kecil minimal
  32px (40px di layar sentuh).
- Kontras teks redup memenuhi WCAG AA di kedua tema.
- Blok kode di tema terang memakai permukaan kertas lembut; terminal, graf, dan kartu
  animasi sengaja tetap gelap.

## Akurasi & batasan simulator

- Simulator memeriksa hal-hal yang di Git asli juga gagal: push non-fast-forward
  ditolak (kecuali `--force-with-lease`), `git branch -d` menolak branch yang belum
  di-merge (pakai `-D` untuk hasil squash merge).
- Didukung: `git log --oneline --graph --all`, `git log -p`, `git log -3`,
  `git log -S "teks"` (pickaxe), `git diff main fitur`, `git pull --rebase`,
  `git config --global user.name/user.email`, `git blame <file>`.

## Catatan

- Semua data hilang saat halaman di-refresh — ini memang simulator latihan, tidak menyentuh repo asli.
- Perintah yang sama bisa langsung dipakai di terminal asli; bedanya hanya `git push` di sini tidak
  benar-benar mengunggah apa pun.
- Helper pengembangan: `index.html?tab=simulator&auto=demo&fast=1` menjalankan demo otomatis
  (`auto=conflict` untuk skenario konflik).
