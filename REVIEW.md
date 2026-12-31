# Review independen — Belajar Git & GitHub

Dua reviewer terpisah: **(1) substansi materi**, **(2) UX/UI visual**.
Tanggal: sesi review terakhir. Cakupan: `index.html`, `style.css`, `js/app.js`, `js/flow.js`, `js/engine.js`.

---

## 1. Review substansi & kurikulum

| Aspek | Skor |
|---|---|
| Kebenaran teknis | 7 / 10 |
| Redaksional (kemudahan paham) | 8 / 10 |
| Kelengkapan kurikulum | 6,5 / 10 |
| Keselarasan materi ↔ simulator | 6 / 10 |

### P0 — salah teknis yang menyesatkan

| Lokasi | Masalah | Perbaikan |
|---|---|---|
| `index.html:623` | "Lihat siapa yang terakhir ubah baris ini" → `git log -S "kode"`. Itu **pickaxe** (cari commit yang menambah/menghapus teks), bukan pemilik baris. | Ganti ke `git blame <file>`; tambah baris terpisah untuk `git log -S`. |

### P1 — membingungkan / tidak sesuai Git asli

| Lokasi | Masalah | Perbaikan |
|---|---|---|
| `index.html:418`, `index.html:513`, `js/flow.js` (squash) | `git merge --squash` lalu `git branch -d <branch>` — di Git asli **gagal** (`not fully merged`), karena squash tidak mencatat ancestry. Engine juga tidak memeriksa, jadi kebiasaan salah ini "lulus" di simulator. | Pakai `git branch -D`, dan buat engine membedakan `-d` vs `-D`. |
| `js/app.js:1143-1144` | `git config --global …` ada di cheatsheet, tapi engine tidak punya `cmd_config` → "bukan perintah yang dikenal". Padahal ini langkah pertama Git di dunia nyata dan tidak diajarkan di tab mana pun. | Tambah `cmd_config` + blok "Persiapan awal". |
| `js/app.js:1139` | `git push --force-with-lease` dijanjikan, engine mengabaikan flag → perilaku sama dengan push biasa. Pelajaran paling berisiko tidak terlatih. | Tolak push non-fast-forward, izinkan hanya dengan `--force-with-lease`. |
| `js/app.js:1070` | `git log --oneline --graph --all` → engine mengabaikan `--graph`/`--all`; hanya branch aktif tampil, tanpa peringatan. | Implementasi `--all`, atau beri pesan "belum didukung". |
| `js/app.js:1111` | `git diff main...fitur` → argumen diabaikan, engine bilang "tidak ada perubahan". Menyesatkan. | Dukung diff dua ref, atau beri peringatan. |
| `js/app.js:1145` | `git log --oneline \| head -5` → pipe tidak didukung → `fatal: '\|' tidak dikenal`. | Hapus, atau ganti `git log --oneline -5` dan dukung `-n`. |
| `index.html:614`, `index.html:491` | `git pull --rebase` dijual sebagai langkah pertama, tapi engine (a) mengabaikan `--rebase`, (b) menolak pull bila branch belum punya pasangan remote. | Implementasi `--rebase` + izinkan pull. |
| `js/app.js:487-593` | Urutan 16 misi tidak pedagogis: worktree/submodule/bisect muncul sebelum push/remote (#15) dan undo (#16). | Urut ulang: init → add/commit → branch/merge → conflict → rebase → squash → undo → push → stash → cherry-pick → tag → reflog → bisect → blame → worktree/submodule. |

### P2 — kosmetik & konsistensi

- `index.html:112` vs `js/flow.js` (bisect): "7 commit selesai dalam 3 tes" vs "8 commit" — samakan.
- `index.html:425`: `git switch v1.2.0` tanpa peringatan detached HEAD → tulis `git show v1.2.0` atau `git switch -c rilis-1.2 v1.2.0`.
- `index.html:419`: "aman karena belum dibagikan" padahal langkah sebelumnya sudah `git push -u`. Tambah catatan `--force-with-lease`.
- `js/app.js:1217`: "tahankan dengan git add" → "tandai sudah beres dengan `git add`, lalu commit".
- Stash: sebut file **untracked tidak ikut** (`git stash -u`).
- Istilah `upstream`, `backport`, `detached HEAD` muncul tanpa penjelasan → beri glosarium singkat.

### Topik yang hilang (prioritas)

1. **Persiapan awal** — `git config --global user.name/email`, `init.defaultBranch`, editor.
2. **Membaca riwayat** — `git log -p`, `git show`, `git blame` sebagai materi, bukan cuma cheatsheet.
3. **Konsep remote-tracking** — arti `origin`, `origin/main` vs `main`, kapan `fetch` vs `pull`, upstream `-u`.
4. **Bahaya & pemulihan force-push** — dampak ke rekan setim, `revert`/`reset` setelahnya, protected branch.
5. **Staging sebagian** — `git add -p`, `git restore --staged`, `git diff --staged`.
6. `.gitignore` yang sudah terlanjur ter-commit (`git rm --cached`).
7. Tandai **worktree/submodule** sebagai lanjutan/opsional.

### Tiga perbaikan berdampak terbesar (substansi)

1. Tutup jurang **cheatsheet ↔ engine** (`--all`, diff antar-ref, `config`, `pull --rebase`, push non-fast-forward). Empat dari ~50 entri cheatsheet saat ini gagal atau salah diam-diam.
2. Buang kebiasaan `branch -d` setelah squash + bedakan `-d`/`-D` di engine.
3. Tambah blok **"Persiapan & membaca riwayat"** dan urutkan ulang 16 misi.

---

## 2. Review UX/UI visual

| Aspek | Skor |
|---|---|
| Design system | 8,5 / 10 |
| Layout & responsif | 8 / 10 |
| Flow belajar | 7,5 / 10 |
| Kualitas estetika | 8,5 / 10 |
| Aksesibilitas | 6 / 10 |

### Temuan

| Area | Bukti | Dampak | Perbaikan |
|---|---|---|---|
| Aksesibilitas gerak | `prefers-reduced-motion` tidak ada (0) padahal ada 44 `transition` + 9 `@keyframes` | Pengguna sensitif gerak/vestibular tidak terlindungi | Tambah blok `@media (prefers-reduced-motion: reduce)` yang mematikan transisi & animasi. |
| Fokus keyboard | `outline: none` di 4 tempat (baris 218, 288, 364, 426); `:focus` hanya untuk search & checkbox | Pengguna keyboard kehilangan jejak posisi | Tambah `:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }` global. |
| Target sentuh | 20 tombol tinggi < 30px (`.btn.tiny` padding 5px 10px; titik langkah 9–10px) | Susah di layar sentuh | Perbesar area klik titik langkah (min 32–40px, boleh transparan). |
| Kepadatan tab | Tab Konsep **4209px / 7 section**, Alur kerja 12 section | Pengguna lelah; sulit tahu posisi | Tambah sub-nav *sticky* per tab ("Di halaman ini: …") atau *collapsible* per section. |
| Keseimbangan simulator | Terminal fixed-height sangat tinggi, kolom kanan padat (kartu Graf/Isi/Reflog/Misi) | Ruang kosong besar di kiri, mata tertarik ke kanan | Samakan tinggi atau buat terminal `min-height` adaptif. |
| Keterbacaan redup | `--muted #8b9ab3` = 6,7:1 ✅; tapi `#6b7a90` 4,4:1 dan `#5b6b83` 3,5:1 (label lane SVG) | Teks kecil gagal AA | Naikkan ke ≥ `#8b9ab3`. |

> Catatan metodologi: screenshot window 414px terlihat terpotong, **tetapi itu artefak** — Chrome headless memaksa lebar minimum 500px. Pengukuran ulang via iframe 414px: `scrollWidth 399`, tanpa elemen melewati tepi. **Tidak ada bug responsif.**

### Bagian terbaik (layak dipuji)

- Palet gelap konsisten (`--bg/--panel/--line`), aksen hijau–biru–ungu yang tenang; tipografi mono untuk perintah, sans untuk narasi.
- Graf commit SVG, animasi langkah (bisect, stash, cherry-pick, squash), dan kartu peta cepat — rapi, profesional, punya karakter.
- Peta cepat animasi → simulator + tombol balik: jalur "baca → lihat → coba" sangat mulus.

### Tiga perbaikan berdampak terbesar (visual)

1. `prefers-reduced-motion` + `:focus-visible` global.
2. Sub-nav *sticky* per tab panjang (Konsep, Alur kerja).
3. Seimbangkan tinggi terminal vs kolom kanan di simulator.

---

## Rencana tindak lanjut (usulan urutan)

| # | Paket | Dampak | Effort |
|---|---|---|---|
| 1 | Tutup jurang cheatsheet ↔ engine (config, log --all/-n, diff ref, pull --rebase, push non-fast-forward) | Tinggi | Sedang |
| 2 | Perbaiki `git log -S` → `git blame`; squash → `branch -D`; urutan misi | Tinggi | Kecil |
| 3 | Blok "Persiapan awal & membaca riwayat" + glosarium | Tinggi | Kecil |
| 4 | `prefers-reduced-motion`, `:focus-visible`, target sentuh | Sedang | Kecil |
| 5 | Sub-nav sticky + keseimbangan layout simulator | Sedang | Sedang |

---

## 3. Review & perbaikan UI/UX v2 (31 Des 2026)

Cakupan: seluruh 6 tab, dua tema (terang/gelap), desktop 1440px + ponsel, alur baca panjang, simulator, cheatsheet, kuis, modal.

| Aspek | Sebelum | Sesudah |
|---|---|---|
| Kenyamanan baca lama | 8 / 10 | 9 / 10 |
| Konsistensi visual | 8,5 / 10 | 9 / 10 |
| Navigasi & orientasi | 7,5 / 10 | 9 / 10 |
| Simulator & interaksi | 8 / 10 | 9 / 10 |
| Aksesibilitas | 7 / 10 | 9 / 10 |

### Temuan & perbaikan

| Area | Masalah | Perbaikan |
|---|---|---|
| Topbar ponsel | Brand + tab (2 baris) + tombol tema = 3 baris, ~200px tinggi sticky | Brand + tema satu baris, tab satu baris bisa digeser (scroll-snap); tinggi topbar turun ~½ |
| Sub-nav | Label terpotong di tengah kata; pil aktif salah saat panel tim Workflow tersembunyi (judul `display:none` dianggap di atas layar); pil aktif bisa di luar layar | Label dipotong di batas kata (21 char) + `title` penuh; judul tersembunyi diabaikan; pil aktif otomatis digeser ke tengah; item pertama "Pengantar" |
| Auto-scroll saat buka tab | Animasi pertama memanggil `flKeepInView` → halaman melompat 49px saat tab dibuka | Render pertama tidak menggulir; auto-scroll hanya saat pengguna pindah langkah/putar |
| Blok kode di tema terang | Kotak hitam pekat di tengah halaman terang (kontras mata saat baca lama) | Blok kode jadi permukaan kertas lembut (#eef2f8, teks hijau tua); terminal, graf, dan kartu animasi tetap gelap |
| Input di tema terang | `.search`, input checker, select rebase masih gelap | Di-override terang; placeholder & ikon pencarian ikut |
| Tabel di ponsel | Kolom ke-2 disembunyikan (`display:none`) — justru kolom penjelasan yang hilang | Tabel dibungkus `.tbl-wrap` yang bisa digeser horizontal; semua kolom tetap ada |
| Misi simulator | 19 misi tampil semua → kolom kanan sangat panjang | Ringkas: hanya misi aktif yang tampil + bilah progres + tombol "Lihat semua misi (19)"; status buka/tutup bertahan saat refresh |
| Cheatsheet | Pencarian hilang saat scroll; tanpa filter kategori; tanpa umpan balik salin yang jelas; baris `div` tidak bisa diakses keyboard | Bar sticky (cari + jumlah hasil + chip kategori); baris jadi `<button>`; label "salin" muncul saat hover/fokus; toast "Perintah disalin"; tombol `/` fokus ke pencarian; empty state + reset |
| Terminal | Tanpa riwayat perintah; tidak ada tombol bantuan/bersihkan | Riwayat ↑/↓ (draft dipulihkan), Ctrl/⌘+L bersihkan, tombol `help` & `bersihkan` di bilah terminal |
| Kuis | Tanpa penanda opsi & progres | Badge A/B/C/D, bilah progres, ringkasan skor + pesan saat 10 soal selesai |
| Modal rebase | Tanpa `role="dialog"`, Esc, focus trap, fokus awal | `role="dialog" aria-modal`, Esc & klik latar = batal, Tab terkurung, fokus kembali ke pemicu |
| Tab & keyboard | `role` tablist tidak ada; navigasi panah tidak ada | `role="tablist"/"tab"`, `aria-selected`, panah kiri/kanan/Home/End |
| Lain-lain | Tanpa skip-link, tanpa bilah progres baca, footer menempel di tengah halaman pendek | Skip-link, bilah progres baca 2px, `min-height` main, favicon SVG inline, meta description/theme-color, dukungan `?theme=light|dark` |

### Sisa ide (belum dikerjakan)
- Impor JSON progres (kebalikan ekspor) untuk pindah perangkat.
- Mode "fokus"/fonte lebih besar untuk pengguna low-vision.
- Tes otomatis untuk interaksi UI baru (filter cheatsheet, riwayat terminal, toggle misi).
