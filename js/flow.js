/* =============================================================
   js/flow.js — animasi alur kerja untuk tab "Workflow"
   Dua bagian:
     1. FlowSolo   — graf animasi loop feature branch (11 langkah)
     2. FlowTeam   — animasi siklus Pull Request (2 kolom: laptop & GitHub)
   Keduanya punya kontrol: ◀ sebelumnya · ▶ putar · berikutnya ▶ + titik langkah.
   ============================================================= */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  /* =====================================================================
     PEMUTAR LANGKAH (dipakai kedua animasi)
     ===================================================================== */
  function mountPlayer(host, opts) {
    const total = opts.count;
    let i = 0;
    let timer = null;

    const bar = document.createElement('div');
    bar.className = 'fl-bar';
    bar.innerHTML = `
      <button class="fl-btn fl-prev" type="button" title="Langkah sebelumnya">◀</button>
      <button class="fl-btn fl-play" type="button" title="Putar / jeda">▶ Putar</button>
      <button class="fl-btn fl-next" type="button" title="Langkah berikutnya">▶</button>
      <span class="fl-count"></span>
      <span class="fl-dots"></span>`;
    host.appendChild(bar);

    const prev = bar.querySelector('.fl-prev');
    const play = bar.querySelector('.fl-play');
    const next = bar.querySelector('.fl-next');
    const count = bar.querySelector('.fl-count');
    const dots = bar.querySelector('.fl-dots');
    for (let k = 0; k < total; k++) {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'fl-dot';
      d.title = 'Langkah ' + (k + 1);
      d.addEventListener('click', () => { stop(); show(k); });
      dots.appendChild(d);
    }

    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      play.innerHTML = '▶ Putar';
      bar.classList.remove('playing');
    }
    function start() {
      if (timer) return;
      flAutoScrollMuteUntil = 0;   // niat eksplisit: boleh menggulir otomatis lagi
      if (i >= total - 1) show(0);  // di langkah terakhir, Putar mulai lagi dari awal
      play.innerHTML = '❚❚ Jeda';
      bar.classList.add('playing');
      timer = setInterval(() => {
        if (i >= total - 1) { stop(); return; }
        // pengguna menggulir sendiri -> jangan lanjut, jangan rebut gulir
        if (Date.now() < flAutoScrollMuteUntil) { stop(); return; }
        show(i + 1);
      }, opts.interval || 2800);
    }
    function show(k, initial) {
      i = Math.max(0, Math.min(total - 1, k));
      count.textContent = (i + 1) + ' / ' + total;
      prev.disabled = i === 0;
      next.disabled = i === total - 1;
      dots.querySelectorAll('.fl-dot').forEach((d, n) => {
        d.classList.toggle('on', n === i);
        d.classList.toggle('done', n < i);
      });
      opts.onShow(i);
      // caption (judul + penjelasan + perintah) ikut dijaga terlihat
      // (kecuali render pertama: jangan menggeser halaman saat tab baru dibuka)
      if (opts.captionScroll !== false && !initial) {
        const root = host.parentElement || host;   // host = div .fl-controls
        const cap = root.querySelector('.fl-caption');
        const bd = root.querySelector('.fl-board, .cf-board, .bs-board, .st-board, .ch-board, .pr-board');
        if (cap && bd) flKeepInView(bd, cap);
      }
    }

    prev.addEventListener('click', () => { stop(); show(i - 1); });
    next.addEventListener('click', () => { stop(); show(i + 1); });
    play.addEventListener('click', () => { timer ? stop() : start(); });

    // dev helper: ?flow=7 / ?flowteam=4 melompat langsung ke langkah itu
    const qs = new URLSearchParams(location.search);
    const jump = opts.param ? Number(qs.get(opts.param)) : NaN;
    show(Number.isFinite(jump) && jump >= 1 ? jump - 1 : 0, true);
    return { show, stop, start, get index() { return i; } };
  }

  /* =====================================================================
     1. FLOWSOLO — graf animasi loop feature branch
     ===================================================================== */
  const MAIN_Y = 62;
  const FEAT_Y = 150;
  const P_FEAT = FEAT_Y - 26;   // label branch
  const P_MAIN = FEAT_Y - 54;   // label main setelah merge
  const P_TAG = FEAT_Y - 82;    // label rilis
  const P_REM1 = FEAT_Y + 56;   // origin/<branch>
  const P_REM2 = FEAT_Y + 84;   // origin/main
  const C_MAIN = '#34d399';
  const C_FEAT = '#60a5fa';
  const C_PUSH = '#a78bfa';
  const C_TAG = '#fbbf24';

  /* tiap langkah: judul, perintah, kenapa, dan fungsi yang mengubah state */
  const SOLO = [
    {
      t: 'Keadaan awal: main yang sehat',
      cmd: '',
      why: 'Dua commit terakhir sudah ada di <b>main</b>. Semua orang boleh mengambil apa pun dari sini kapan saja — jadi main selalu dijaga bisa dijalankan.',
      run: (s) => {
        s.node('m1', 60, MAIN_Y, 'awal', C_MAIN);
        s.node('m2', 148, MAIN_Y, 'fix navigasi', C_MAIN);
        s.edge('m1', 'm2', C_MAIN);
        s.pill('main', 'main', 148, MAIN_Y - 30, C_MAIN);
      },
    },
    {
      t: 'Buat branch kerja',
      cmd: 'git switch -c feat/login-google',
      why: 'Branch hanyalah <b>label lengket</b> di satu commit. Tidak ada folder yang dicopy, tidak ada file yang digandakan. Karena itu bikin branch itu gratis dan cepat.',
      run: (s) => {
        s.pill('feat', 'feat/login-google', 148, P_FEAT, C_FEAT);
      },
    },
    {
      t: 'Commit pertama di branch',
      cmd: 'git add -A && git commit -m "feat: form login"',
      why: 'Commit baru tumbuh di <b>jalur branch kamu</b>. Perhatikan: label <code>feat/login-google</code> ikut maju, sedangkan <code>main</code> tetap di tempatnya. Itulah gunanya branch — eksperimen tidak mengotori main.',
      run: (s) => {
        s.node('f1', 244, FEAT_Y, 'form login', C_FEAT);
        s.edge('m2', 'f1', C_FEAT);
        s.pill('feat', 'feat/login-google', 244, P_FEAT, C_FEAT);
      },
    },
    {
      t: 'Commit kecil, sering',
      cmd: 'git add -A && git commit -m "feat: validasi email"',
      why: 'Dua commit kecil lebih mudah di-review, di-revert, dan di-squash daripada satu commit raksasa. Satu commit = satu perubahan yang bisa diceritakan dalam satu kalimat.',
      run: (s) => {
        s.node('f2', 344, FEAT_Y, 'validasi email', C_FEAT);
        s.edge('f1', 'f2', C_FEAT);
        s.pill('feat', 'feat/login-google', 344, P_FEAT, C_FEAT);
      },
    },
    {
      t: 'Push — GitHub jadi backup',
      cmd: 'git push -u origin feat/login-google',
      why: 'Mulai titik ini commit kamu ada di <b>dua tempat</b>. Laptop rusak? Kerjaan tetap aman. <code>-u</code> hanya menyimpan pasangan branch lokal → remote, supaya nanti cukup <code>git push</code> saja.',
      run: (s) => {
        s.pill('ofeat', 'origin/feat/login-google', 344, P_REM1, C_PUSH);
      },
    },
    {
      t: 'Sementara itu, main jalan terus',
      cmd: 'git switch main && git pull   # lalu ada commit perbaikan',
      why: 'Ini masalah paling umum: branch kamu dibiarkan hidup lama. Setiap hari main bisa maju, dan makin jauh kamu tertinggal, makin besar konflik yang menunggu.',
      run: (s) => {
        s.node('m3', 448, MAIN_Y, 'typo harga', C_MAIN);
        s.edge('m2', 'm3', C_MAIN);
        s.pill('main', 'main', 448, MAIN_Y - 30, C_MAIN);
      },
    },
    {
      t: 'Rebase sebelum merge',
      cmd: 'git switch feat/login-google && git rebase main',
      why: 'Rebase <b>menulis ulang</b> dua commit kamu (yang redup) menjadi versi baru di atas main terbaru. Hash-nya berubah, tapi riwayat jadi lurus — seolah kamu mengerjakan fitur itu setelah main yang terbaru. Aman karena branch ini masih milikmu sendiri.',
      run: (s) => {
        s.ghost('f1'); s.ghost('f2');
        s.node('f1b', 556, FEAT_Y, 'form login', C_FEAT);
        s.node('f2b', 664, FEAT_Y, 'validasi email', C_FEAT);
        s.edge('m3', 'f1b', C_FEAT);
        s.edge('f1b', 'f2b', C_FEAT);
        s.pill('feat', 'feat/login-google', 664, P_FEAT, C_FEAT);
      },
    },
    {
      t: 'Gabung ke main — fast-forward',
      cmd: 'git switch main && git merge feat/login-google',
      why: 'Karena main tidak punya commit baru, Git cukup <b>menggeser label main</b> ke ujung branch kamu. Tidak ada commit merge, riwayatnya tetap garis lurus.',
      run: (s) => {
        s.pill('main', 'main', 664, P_MAIN, C_MAIN);
      },
    },
    {
      t: 'Push hasil merge',
      cmd: 'git push   # lalu git push --force-with-lease untuk branch feat',
      why: 'main di GitHub sekarang ikut maju. Branch yang tadi di-rebase juga perlu dikirim ulang — karena riwayatnya ditulis ulang, pakai <code>--force-with-lease</code> (bukan <code>--force</code>) supaya tidak menimpa pekerjaan orang lain.',
      run: (s) => {
        s.pill('ofeat', 'origin/feat/login-google', 664, P_REM1, C_PUSH);
        s.pill('omain', 'origin/main', 664, P_REM2, C_PUSH);
      },
    },
    {
      t: 'Bersihkan branch',
      cmd: 'git branch -d feat/login-google',
      why: 'Label branch dihapus, <b>commit-nya tetap ada</b> — sudah terbungkus di main. Ini yang dimaksud "hapus branch setelah merge": merapikan papan tulis, bukan membuang tulisan.',
      run: (s) => {
        s.remove('feat');
      },
    },
    {
      t: 'Tandai rilis',
      cmd: 'git tag -a v1.2.0 -m "rilis 1.2.0" && git push origin v1.2.0',
      why: 'Tag adalah nama permanen untuk satu commit. Tiga bulan lagi ada bug di produksi, kamu tahu persis kode mana yang dikirim: <code>git show v1.2.0</code> (atau <code>git switch v1.2.0</code> — HEAD jadi detached, kembali dengan <code>git switch main</code>). Deploy seharusnya selalu menunjuk <b>tag</b>, bukan "pokoknya commit terakhir".',
      run: (s) => {
        s.pill('tag', 'v1.2.0', 664, P_TAG, C_TAG);
      },
    },
  ];

  /* ---- state builder: jalankan run() dari langkah 0 sampai k ---- */
  function soloState(k) {
    const s = {
      nodes: {}, edges: [], pills: {},
      node(id, x, y, label, color) { s.nodes[id] = { id, x, y, label, color, ghost: false }; return s; },
      edge(from, to, color) { s.edges.push({ id: from + '>' + to, from, to, color }); return s; },
      pill(id, text, x, y, color) { s.pills[id] = { id, text, x, y, color }; return s; },
      ghost(id) { if (s.nodes[id]) s.nodes[id].ghost = true; return s; },
      remove(id) { delete s.pills[id]; return s; },
    };
    for (let i = 0; i <= k; i++) SOLO[i].run(s);
    return s;
  }

  function edgePath(a, b, color) {
    const d = a.y === b.y
      ? `M ${a.x} ${a.y} L ${b.x} ${b.y}`
      : `M ${a.x} ${a.y} C ${a.x + 46} ${a.y}, ${b.x - 46} ${b.y}, ${b.x} ${b.y}`;
    return sv('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.4, 'stroke-linecap': 'round', class: 'fl-edge' });
  }

  function renderSoloSolo(host) {
    const board = document.createElement('div');
    board.className = 'fl-board';
    const svg = sv('svg', { class: 'fl-svg', viewBox: '0 0 800 268', preserveAspectRatio: 'xMidYMid meet' });
    const gEdges = sv('g', {});
    const gNodes = sv('g', {});
    const gPills = sv('g', {});
    svg.append(gEdges, gNodes, gPills);

    // nama lane di kiri
    const laneLabel = (text, y, color) => {
      const g = sv('g', { class: 'fl-lane' });
      g.append(sv('text', { x: 8, y: y + 4, class: 'fl-lane-t', fill: color }));
      g.firstChild.textContent = text;
      return g;
    };
    const lanes = sv('g', {});
    lanes.append(laneLabel('main', MAIN_Y, C_MAIN), laneLabel('branch kerja', FEAT_Y, C_FEAT));
    svg.insertBefore(lanes, gEdges);
    board.appendChild(svg);
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);
    host.appendChild(board);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const elEdges = new Map(), elNodes = new Map(), elPills = new Map();
    const seen = { edges: new Set(), nodes: new Set(), pills: new Set() };

    function draw(k) {
      const s = soloState(k);

      // ---- edge ----
      seen.edges = new Set();
      s.edges.forEach((e) => {
        seen.edges.add(e.id);
        const a = s.nodes[e.from], b = s.nodes[e.to];
        if (!a || !b) return;
        const ghost = a.ghost || b.ghost;
        let el = elEdges.get(e.id);
        if (el) {
          el.classList.toggle('ghost', ghost);
        } else {
          el = edgePath(a, b, e.color);
          if (ghost) el.classList.add('ghost');
          gEdges.appendChild(el);
          elEdges.set(e.id, el);
        }
      });
      elEdges.forEach((el, id) => {
        if (!seen.edges.has(id)) { el.classList.add('fl-out'); setTimeout(() => el.remove(), 320); elEdges.delete(id); }
      });

      // ---- node ----
      seen.nodes = new Set();
      Object.values(s.nodes).forEach((n) => {
        seen.nodes.add(n.id);
        let el = elNodes.get(n.id);
        if (!el) {
          el = sv('g', { class: 'fl-node', style: `transform: translate(${n.x}px, ${n.y}px)` });
          const circle = sv('circle', { r: 9, fill: '#0b1020', stroke: n.color, 'stroke-width': 2.6 });
          const text = sv('text', { y: 26, class: 'fl-node-t', 'text-anchor': 'middle', fill: '#93a3ba' });
          text.textContent = n.label;
          el.append(circle, text);
          gNodes.appendChild(el);
          elNodes.set(n.id, el);
          el.classList.add('fl-in');
        }
        el.classList.toggle('ghost', !!n.ghost);
      });
      elNodes.forEach((el, id) => {
        if (!seen.nodes.has(id)) { el.remove(); elNodes.delete(id); }
      });

      // ---- pill (label branch / remote / tag) ----
      seen.pills = new Set();
      Object.values(s.pills).forEach((p) => {
        seen.pills.add(p.id);
        const w = Math.max(46, p.text.length * 6.6 + 18);
        let el = elPills.get(p.id);
        if (!el) {
          el = sv('g', { class: 'fl-pill' });
          el.append(
            sv('rect', { x: -w / 2, y: -11, width: w, height: 22, rx: 11, fill: 'rgba(11,16,32,.92)', stroke: p.color, 'stroke-width': 1.4 }),
            sv('text', { x: 0, y: 4, 'text-anchor': 'middle', class: 'fl-pill-t', fill: p.color })
          );
          gPills.appendChild(el);
          elPills.set(p.id, el);
          el.classList.add('fl-in');
        } else {
          el.firstElementChild.setAttribute('width', w);
          el.firstElementChild.setAttribute('x', -w / 2);
          el.firstElementChild.setAttribute('stroke', p.color);
          el.lastElementChild.setAttribute('fill', p.color);
        }
        el.lastElementChild.textContent = p.text;
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      });
      elPills.forEach((el, id) => {
        if (!seen.pills.has(id)) {
          el.classList.add('fl-out');
          setTimeout(() => el.remove(), 340);
          elPills.delete(id);
        }
      });

      // ---- caption ----
      const st = SOLO[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${st.t}`;
      caption.querySelector('.fl-why').innerHTML = st.why;
      const cmdEl = caption.querySelector('.fl-cmd');
      cmdEl.innerHTML = st.cmd ? `<code>${st.cmd}</code>` : '<span class="fl-nocmd">— keadaan awal, belum ada perintah —</span>';
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: SOLO.length, interval: 3200, onShow: draw, param: 'flow' });
  }
  window.renderFlowSolo = renderSoloSolo;

  /* =====================================================================
     2. FLOWTEAM — siklus Pull Request: laptop ⇄ GitHub
     ===================================================================== */
  const TEAM = [
    {
      t: 'Sinkron dulu, baru mulai',
      who: 'Kamu',
      cmd: 'git switch main && git pull --rebase',
      why: 'Selalu mulai dari main yang paling baru. <code>--rebase</code> menjaga riwayat lokal tetap lurus (tidak ada merge commit sampah dari pull).',
      cards: [{ side: 'local', title: 'main = main terbaru', note: '✓ siap bikin branch' }],
    },
    {
      t: 'Branch pendek dari main',
      who: 'Kamu',
      cmd: 'git switch -c feat/halaman-profil',
      why: 'Umur branch di tim yang sehat: <b>di bawah 2 hari</b>. Makin lama branch hidup, makin sering main menyentuh baris yang sama, makin sakit konfliknya.',
      cards: [{ side: 'local', title: 'feat/halaman-profil', note: 'cabang kerja, bukan main' }],
    },
    {
      t: 'Commit kecil berulang',
      who: 'Kamu',
      cmd: 'git add -A && git commit -m "feat: kartu profil"',
      why: 'Commit di branch sendiri bebas: kamu boleh asal commit, nanti dirapikan dengan <code>git rebase -i</code> sebelum minta review (squash "wip" jadi satu commit rapi).',
      cards: [{ side: 'local', title: '2–3 commit kecil', note: 'boleh berantakan dulu' }],
    },
    {
      t: 'Rapikan riwayat dulu',
      who: 'Kamu',
      cmd: 'git rebase -i main   # squash commit "wip"',
      why: 'Reviewer lebih cepat memahami 1 commit bersih daripada 7 commit "wip". Riwayat yang rapi juga bikin <code>git bisect</code> di kemudian hari berguna.',
      cards: [{ side: 'local', title: '1 commit bersih', note: 'siap direview' }],
    },
    {
      t: 'Push branch ke GitHub',
      who: 'Kamu',
      cmd: 'git push -u origin feat/halaman-profil',
      why: 'Branch belum masuk main — aman. GitHub menyimpannya sebagai <b>salinan remote</b> dan siap dijadikan Pull Request.',
      cards: [{ side: 'remote', title: 'origin/feat/halaman-profil', note: 'backup + siap PR' }],
      wire: 'up',
    },
    {
      t: 'Buka Pull Request',
      who: 'Kamu',
      cmd: 'PR #12: "Halaman profil pengguna"',
      why: 'Isi PR selalu menjawab tiga hal: <b>APA</b> yang berubah, <b>KENAPA</b>, dan <b>cara mengetesnya</b>. PR kecil (&lt; 400 baris) dibaca sungguh-sungguh; PR raksasa cuma di-approve asal.',
      cards: [{ side: 'remote', title: 'PR #12 dibuka', note: 'deskripsi + screenshot' }],
    },
    {
      t: 'CI & review berjalan',
      who: 'Otomatis + Reviewer',
      cmd: 'GitHub Actions · 1 approval',
      why: 'Build dan tes otomatis jalan di setiap push. Reviewer memberi komentar. Semua ini terjadi <b>di luar laptopmu</b> — kerja kamu yang lain tidak terganggu.',
      cards: [{ side: 'remote', title: 'CI hijau ✓', note: 'menunggu 1 approval' }],
    },
    {
      t: 'Perbaiki, push lagi',
      who: 'Kamu',
      cmd: 'git add -A && git commit --amend && git push --force-with-lease',
      why: 'Komentar reviewer = commit perbaikan. Karena masih branch sendiri, <code>--force-with-lease</code> aman: dia menolak menimpa kalau ada orang lain yang sudah push ke branch itu. PR ter-update otomatis.',
      cards: [{ side: 'local', title: 'commit diperbaiki', note: 'amend + force-with-lease' }],
      wire: 'up',
    },
    {
      t: 'Squash & merge',
      who: 'Kamu (pemilik PR)',
      cmd: 'Tombol "Squash and merge"',
      why: 'Semua commit branch dipadatkan jadi <b>satu commit</b> di main. Hasilnya: riwayat main rapi — satu PR, satu commit, satu baris changelog.',
      cards: [{ side: 'remote', title: 'main ← feat (squash)', note: '1 PR = 1 commit' }],
      wire: 'merge',
    },
    {
      t: 'Sinkronkan laptop',
      who: 'Kamu',
      cmd: 'git switch main && git pull && git branch -D feat/halaman-profil',
      why: 'Langkah terakhir yang paling sering dilupakan. Tanpa ini, main lokalmu tertinggal dan besok kamu bikin branch dari kode yang sudah basi. Perhatikan <code>-D</code>: PR tadi di-merge dengan <b>squash</b>, jadi Git tidak menganggap commit aslinya "sudah merge" — <code>-d</code> akan menolak.',
      cards: [{ side: 'local', title: 'main terbaru ✓', note: 'branch kerja dihapus' }],
      wire: 'down',
    },
  ];

  /* ---- auto-scroll yang sopan ----
     Kalau pengguna baru saja menggulir sendiri (wheel / sentuh / tombol panah),
     auto-scroll diistirahatkan 6 detik supaya tidak berebut gulir. */
  let flAutoScrollMuteUntil = 0;
  (function installScrollGuard() {
    if (window.__flScrollGuard) return;
    window.__flScrollGuard = true;
    const mute = () => { flAutoScrollMuteUntil = Date.now() + 6000; };
    window.addEventListener('wheel', mute, { passive: true });
    window.addEventListener('touchmove', mute, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) mute();
    });
  })();

  /* Gulirkan halaman secukupnya agar `el` terlihat.
     Dilewati kalau `scope` (papan animasinya) sendiri sedang di luar layar. */
  function flKeepInView(scope, el) {
    if (!el || Date.now() < flAutoScrollMuteUntil) return;
    const view = window.innerHeight;
    const b = scope.getBoundingClientRect();
    if (b.bottom < 0 || b.top > view) return;
    const nav = Array.from(document.querySelectorAll('.subnav'))
      .find((n) => n.getBoundingClientRect().height > 0);
    const topbar = document.querySelector('.topbar');
    const top = (topbar ? topbar.offsetHeight : 0) + (nav ? nav.offsetHeight : 0) + 28;
    const bottom = view - 20;
    const r = el.getBoundingClientRect();
    if (r.top >= top && r.bottom <= bottom) return;
    const mid = Math.min(Math.max(top, r.top), Math.max(top, bottom - r.height));
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: Math.round(r.top - mid), behavior: reduce ? 'auto' : 'smooth' });
  }

  function renderFlowTeam(host) {
    const wrap = document.createElement('div');
    wrap.className = 'pr-board';
    wrap.innerHTML = `
      <div class="pr-head">
        <div class="pr-col-label local">💻 Laptopmu</div>
        <div class="pr-col-label remote">☁️ GitHub</div>
      </div>
      <div class="pr-wire"></div>
      <div class="pr-rows"></div>`;
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);
    host.appendChild(wrap);

    const rows = wrap.querySelector('.pr-rows');
    const wire = wrap.querySelector('.pr-wire');

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const rowEls = [];
    let built = 0;
    let firstDraw = true;

    function ensureRows(k) {
      for (let i = built; i <= k; i++) {
        const st = TEAM[i];
        const row = document.createElement('div');
        row.className = 'pr-row';
        const mkCard = (c) => `<div class="pr-card ${c.side}">
            <span class="pr-card-t">${c.title}</span>
            <span class="pr-card-n">${c.note}</span>
          </div>`;
        const local = st.cards.filter((c) => c.side === 'local');
        const remote = st.cards.filter((c) => c.side === 'remote');
        row.innerHTML = `
          <div class="pr-side">${local.map(mkCard).join('')}</div>
          <div class="pr-mid"><span class="pr-n">${i + 1}</span>${st.wire ? '<span class="pr-arrow">' + (st.wire === 'up' ? '⬆' : st.wire === 'down' ? '⬇' : '⇢') + '</span>' : ''}</div>
          <div class="pr-side">${remote.map(mkCard).join('')}</div>`;
        rows.appendChild(row);
        rowEls.push(row);
        built = i + 1;
      }
    }

    function draw(k) {
      ensureRows(k);
      rowEls.forEach((row, n) => {
        row.classList.toggle('current', n === k);
        row.classList.toggle('past', n < k);
      });
      const cur = rowEls[k];
      if (cur) {
        const r = cur.getBoundingClientRect(), pr = wrap.getBoundingClientRect();
        wire.style.transform = `translateY(${r.top - pr.top + r.height / 2}px)`;
        wire.classList.toggle('on', !!TEAM[k].wire);
      }
      const st = TEAM[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${st.t} <span class="fl-who">${st.who}</span>`;
      caption.querySelector('.fl-why').innerHTML = st.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${st.cmd}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
      if (!firstDraw) flKeepInView(wrap, cur);
      firstDraw = false;
    }

    // captionScroll dimatikan: papan tim sudah menggulir sendiri ke baris aktif
    const player = mountPlayer(controls, { count: TEAM.length, interval: 3000, onShow: draw, param: 'flowteam', captionScroll: false });
    window.addEventListener('resize', () => draw(player.index));
    window.__flowRedraw = () => draw(player.index);
  }
  window.renderFlowTeam = renderFlowTeam;

  /* =====================================================================
     3. FLOWDUEL — merge vs rebase, dua graf berdampingan (tab Konsep)
     ===================================================================== */
  const MERGE_SIDE = [
    (s) => {                          // 1. titik awal
      s.node('m1', 46, 62, 'A', C_MAIN);
      s.node('m2', 120, 62, 'B', C_MAIN);
      s.node('f1', 196, 132, 'C', C_FEAT);
      s.node('f2', 272, 132, 'D', C_FEAT);
      s.edge('m1', 'm2', C_MAIN);
      s.edge('m2', 'f1', C_FEAT);
      s.edge('f1', 'f2', C_FEAT);
      s.pill('main', 'main', 120, 28, C_MAIN);
      s.pill('feat', 'feat', 272, 100, C_FEAT);
    },
    (s) => {                          // 2. main jalan terus
      s.node('m3', 196, 62, 'E', C_MAIN);
      s.edge('m2', 'm3', C_MAIN);
      s.pill('main', 'main', 196, 28, C_MAIN);
    },
    (s) => {                          // 3. merge commit
      s.node('mg', 300, 62, 'M', C_MAIN);
      s.edge('m3', 'mg', C_MAIN);
      s.edge('f2', 'mg', C_FEAT);
      s.pill('feat', 'feat', 272, 170, C_FEAT);
    },
    (s) => {                          // 4. hasil: main menunjuk M
      s.pill('main', 'main', 300, 28, C_MAIN);
      s.pill('feat', 'feat', 272, 170, C_FEAT);
    },
    (s) => { s.pill('note', 'gabung · riwayat bercabang', 200, 214, '#93a3ba'); },
  ];

  const REBASE_SIDE = [
    (s) => {
      s.node('m1', 46, 62, 'A', C_MAIN);
      s.node('m2', 120, 62, 'B', C_MAIN);
      s.node('f1', 196, 132, 'C', C_FEAT);
      s.node('f2', 272, 132, 'D', C_FEAT);
      s.edge('m1', 'm2', C_MAIN);
      s.edge('m2', 'f1', C_FEAT);
      s.edge('f1', 'f2', C_FEAT);
      s.pill('main', 'main', 120, 28, C_MAIN);
      s.pill('feat', 'feat', 272, 100, C_FEAT);
    },
    (s) => {
      s.node('m3', 196, 62, 'E', C_MAIN);
      s.edge('m2', 'm3', C_MAIN);
      s.pill('main', 'main', 196, 28, C_MAIN);
    },
    (s) => {                          // 3. commit lama jadi bayangan, lahir C' D'
      s.ghost('f1'); s.ghost('f2');
      s.node('r1', 272, 62, "C'", C_FEAT);
      s.node('r2', 348, 62, "D'", C_FEAT);
      s.edge('m3', 'r1', C_FEAT);
      s.edge('r1', 'r2', C_FEAT);
      s.pill('feat', 'feat', 348, 28, C_FEAT);
    },
    (s) => {                          // 4. main tinggal fast-forward ke D'
      s.remove('feat');
      s.pill('main', 'main', 348, 28, C_MAIN);
    },
    (s) => { s.pill('note', 'gabung · riwayat lurus', 200, 214, '#93a3ba'); },
  ];

  const DUEL = [
    {
      t: 'Titik awal: kamu bercabang dari main',
      cmd: 'git switch -c feat && git commit',
      why: 'Kedua panel mulai dari keadaan yang <b>sama persis</b>: main punya <code>A–B</code>, branch <code>feat</code> punya <code>C–D</code> yang bercabang dari <code>B</code>. Bedanya nanti cuma di cara menyatukan kembali.',
      say: { merge: 'Cabang dibuat di B.', rebase: 'Cabang dibuat di B.' },
    },
    {
      t: 'Sementara kamu bekerja, main berjalan',
      cmd: '(orang lain) git commit → E',
      why: 'Inilah yang bikin semua urusan ribet: <code>main</code> tidak pernah berhenti. Sekarang riwayatmu <b>tidak lagi berangkat dari ujung main</b>, jadi harus disambungkan.',
      say: { merge: 'main sekarang di E.', rebase: 'main sekarang di E.' },
    },
    {
      t: 'Sekarang pilih cara menyatukan',
      cmd: 'merge: git merge feat   ·   rebase: git rebase main',
      why: '<b>Merge</b> membuat satu commit baru <code>M</code> dengan <b>dua parent</b> (E dan D) — riwayat bercabang, tapi tidak ada commit yang diubah. <b>Rebase</b> <i>memindahkan</i> commit C dan D: isinya sama, tapi "ayahnya" diganti jadi E, sehingga lahir commit baru <code>C′</code> dan <code>D′</code> (yang lama dibuang).',
      say: { merge: 'M menyatukan E + D (2 parent).', rebase: 'C, D ditulis ulang di atas E.' },
    },
    {
      t: 'Bentuk riwayatnya berbeda',
      cmd: 'merge: main menunjuk M   ·   rebase: main tinggal fast-forward ke D′',
      why: 'Merge menyisipkan commit <code>M</code> ke main. Rebase tidak menambah commit gabungan sama sekali — main cukup <b>maju</b> (fast-forward) ke <code>D′</code>. Satu catatan penting: hash <code>C′</code>/<code>D′</code> <b>berbeda</b> dari aslinya, jadi rebase jangan dipakai pada branch yang sudah dipakai orang lain.',
      say: { merge: 'main = A–B–E–M, C–D tetap terlihat.', rebase: 'main = A–B–E–C′–D′ (satu garis).' },
    },
    {
      t: 'Aturan praktisnya',
      cmd: 'rebasa branch sendiri, merge branch bersama',
      why: 'Pakai <b>rebase</b> untuk merapikan branch pribadi sebelum minta review (history jadi lurus & mudah dibaca <code>git log --oneline --graph</code>). Pakai <b>merge</b> saat menggabungkan ke <code>main</code> atau branch yang sudah dipakai bersama, karena merge tidak mengubah commit yang sudah ada.',
      say: { merge: 'Aman untuk branch bersama.', rebase: 'Rapi untuk branch pribadi.' },
    },
  ];

  function duelState(side, k) {
    const s = {
      nodes: {}, edges: [], pills: {},
      node(id, x, y, label, color) { s.nodes[id] = { id, x, y, label, color, ghost: false }; return s; },
      edge(from, to, color) { s.edges.push({ id: from + '>' + to, from, to, color }); return s; },
      pill(id, text, x, y, color) { s.pills[id] = { id, text, x, y, color }; return s; },
      ghost(id) { if (s.nodes[id]) s.nodes[id].ghost = true; return s; },
      remove(id) { delete s.pills[id]; return s; },
    };
    const list = side === 'merge' ? MERGE_SIDE : REBASE_SIDE;
    for (let i = 0; i <= k; i++) list[i](s);
    return s;
  }

  function renderFlowDuel(host) {
    const wrap = document.createElement('div');
    wrap.className = 'duel';
    const SIDES = [
      { key: 'merge', title: '🔀 Merge', note: 'satu commit gabungan, riwayat bercabang', color: C_MAIN },
      { key: 'rebase', title: '📏 Rebase', note: 'commit ditulis ulang, riwayat lurus', color: C_FEAT },
    ];
    wrap.innerHTML = SIDES.map((s) => `
      <div class="duel-side" data-side="${s.key}">
        <div class="duel-head" style="color:${s.color}">${s.title}</div>
        <div class="duel-say"></div>
      </div>`).join('');

    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);
    host.appendChild(wrap);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const maps = {};
    SIDES.forEach((side) => {
      const box = wrap.querySelector(`[data-side="${side.key}"]`);
      const svg = sv('svg', { class: 'fl-svg duel-svg', viewBox: '0 0 400 236', preserveAspectRatio: 'xMidYMid meet' });
      const gEdges = sv('g', {}), gNodes = sv('g', {}), gPills = sv('g', {});
      svg.append(gEdges, gNodes, gPills);
      box.appendChild(svg);
      maps[side.key] = { svg, gEdges, gNodes, gPills, edges: new Map(), nodes: new Map(), pills: new Map(), say: box.querySelector('.duel-say') };
    });

    function drawSide(key, k) {
      const m = maps[key];
      const s = duelState(key, k);

      const seenE = new Set();
      s.edges.forEach((e) => {
        seenE.add(e.id);
        const a = s.nodes[e.from], b = s.nodes[e.to];
        if (!a || !b) return;
        const ghost = a.ghost || b.ghost;
        let el = m.edges.get(e.id);
        if (el) el.classList.toggle('ghost', ghost);
        else {
          el = edgePath(a, b, e.color);
          if (ghost) el.classList.add('ghost');
          m.gEdges.appendChild(el);
          m.edges.set(e.id, el);
        }
      });
      m.edges.forEach((el, id) => { if (!seenE.has(id)) { el.classList.add('fl-out'); setTimeout(() => el.remove(), 320); m.edges.delete(id); } });

      const seenN = new Set();
      Object.values(s.nodes).forEach((n) => {
        seenN.add(n.id);
        let el = m.nodes.get(n.id);
        if (!el) {
          el = sv('g', { class: 'fl-node', style: `transform: translate(${n.x}px, ${n.y}px)` });
          const c = sv('circle', { r: 8, fill: '#0b1020', stroke: n.color, 'stroke-width': 2.4 });
          const t = sv('text', { y: 24, class: 'fl-node-t', 'text-anchor': 'middle', fill: '#93a3ba' });
          t.textContent = n.label;
          el.append(c, t);
          m.gNodes.appendChild(el);
          m.nodes.set(n.id, el);
          el.classList.add('fl-in');
        }
        el.classList.toggle('ghost', !!n.ghost);
      });
      m.nodes.forEach((el, id) => { if (!seenN.has(id)) { el.remove(); m.nodes.delete(id); } });

      const seenP = new Set();
      Object.values(s.pills).forEach((p) => {
        seenP.add(p.id);
        const w = Math.max(42, p.text.length * 6.2 + 16);
        let el = m.pills.get(p.id);
        if (!el) {
          el = sv('g', { class: 'fl-pill' });
          el.append(
            sv('rect', { x: -w / 2, y: -10, width: w, height: 20, rx: 10, fill: 'rgba(11,16,32,.92)', stroke: p.color, 'stroke-width': 1.3 }),
            sv('text', { x: 0, y: 4, 'text-anchor': 'middle', class: 'fl-pill-t', fill: p.color })
          );
          m.gPills.appendChild(el);
          m.pills.set(p.id, el);
          el.classList.add('fl-in');
        } else {
          el.firstElementChild.setAttribute('width', w);
          el.firstElementChild.setAttribute('x', -w / 2);
          el.firstElementChild.setAttribute('stroke', p.color);
          el.lastElementChild.setAttribute('fill', p.color);
        }
        el.lastElementChild.textContent = p.text;
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      });
      m.pills.forEach((el, id) => { if (!seenP.has(id)) { el.classList.add('fl-out'); setTimeout(() => el.remove(), 340); m.pills.delete(id); } });

      m.say.innerHTML = DUEL[k].say[key];
    }

    function draw(k) {
      SIDES.forEach((side) => drawSide(side.key, k));
      const st = DUEL[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${st.t}`;
      caption.querySelector('.fl-why').innerHTML = st.why;
      caption.querySelector('.fl-cmd').innerHTML = st.cmd ? `<code>${st.cmd}</code>` : '';
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: DUEL.length, interval: 3600, onShow: draw, param: 'duel' });
  }
  window.renderFlowDuel = renderFlowDuel;

  /* =====================================================================
     4. FLOWCONFLICT — menyelesaikan konflik merge (tab Workflow · tim)
     ===================================================================== */
  const CONFLICT = [
    {
      t: 'Dua orang menyentuh baris yang sama',
      cmd: '(main) qty * 10000  ·  (kamu) qty * 12000',
      why: 'Git bisa menggabungkan dua perubahan di <b>baris berbeda</b> tanpa bertanya. Tapi kalau dua orang mengubah <b>baris yang sama persis</b>, Git tidak punya dasar untuk memilih — jadi ia berhenti dan bertanya ke kamu.',
    },
    {
      t: 'git merge feat → berhenti di tengah jalan',
      cmd: 'git merge feat/harga',
      why: 'Merge belum selesai. <code>git status</code> akan menyebut <code>both modified: app.js</code>, dan file itu sekarang berisi <b>penanda konflik</b>. Jangan panik — tidak ada kode yang hilang: dua versinya masih utuh di dalam file.',
    },
    {
      t: 'Baca penandanya',
      cmd: 'kode: <<<<<<< ======= >>>>>>>',
      why: '<code>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD</code> = versi <b>main</b> (branch tujuan). <code>=======</code> = pemisah. <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt; feat/harga</code> = versi <b>kamu</b>. Tugasmu cuma satu: sisakan satu versi yang benar (atau gabungan keduanya), lalu <b>hapus ketiga baris penanda</b> itu.',
    },
    {
      t: 'Rapikan, lalu tandai selesai',
      cmd: 'git add app.js && git commit    (atau: git rebase --continue)',
      why: 'File yang bersih = konflik selesai. <code>git add</code> menandai <b>file</b>-nya sudah beres; commit berikutnya yang menutup merge. Kalau konfliknya muncul saat <b>rebase</b>, penutupnya <code>git rebase --continue</code>, bukan <code>git commit</code>.',
    },
    {
      t: 'Hasilnya: satu merge commit, dua orang tetap aman',
      cmd: 'git push',
      why: 'Riwayat mencatat <b>dua parent</b> (main dan branch kamu), jadi perubahan Budi di main tidak hilang. Konflik bukan tanda kamu salah — itu Git yang minta keputusan yang memang hanya bisa diambil manusia.',
    },
  ];

  function renderFlowConflict(host) {
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);

    const board = document.createElement('div');
    board.className = 'cf-board';
    const side = (key, title, who, code, cls) => `
      <div class="cf-side" data-side="${key}">
        <div class="cf-side-head">${title} <span class="cf-who">${who}</span></div>
        <div class="cf-code">
          <div class="cf-ln"><span class="no">11</span>function totalHarga(qty) {</div>
          <div class="cf-ln hit ${cls}"><span class="no">12</span>return qty * ${code};</div>
          <div class="cf-ln"><span class="no">13</span>}</div>
        </div>
      </div>`;
    board.innerHTML =
      side('main', '🌿 main', 'Budi', '10000', 'ours') +
      side('feat', '🌱 feat/harga', 'kamu', '12000', 'theirs');

    const alert = document.createElement('div');
    alert.className = 'cf-alert';
    alert.textContent = '⚠ CONFLICT (content): Merge conflict in app.js';

    const file = document.createElement('div');
    file.className = 'cf-file';
    file.innerHTML = `
      <div class="cf-file-head">app.js <span class="cf-file-note">— file yang bentrok</span></div>
      <div class="cf-code cf-marked">
        <div class="cf-ln"><span class="no">11</span>function totalHarga(qty) {</div>
        <div class="cf-mk ours"><span class="cf-tag">versi main (Budi)</span>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD</div>
        <div class="cf-ln own"><span class="no">12</span>return qty * 10000;</div>
        <div class="cf-mk mid"><span class="cf-tag">pemisah</span>=======</div>
        <div class="cf-ln theirs"><span class="no">12</span>return qty * 12000;</div>
        <div class="cf-mk theirs"><span class="cf-tag">versi kamu</span>&gt;&gt;&gt;&gt;&gt;&gt;&gt; feat/harga</div>
        <div class="cf-ln"><span class="no">13</span>}</div>
      </div>
      <div class="cf-resolved">
        <div class="cf-code">
          <div class="cf-ln"><span class="no">11</span>function totalHarga(qty) {</div>
          <div class="cf-ln hit ok"><span class="no">12</span>return qty * 12000;</div>
          <div class="cf-ln"><span class="no">13</span>}</div>
        </div>
        <div class="cf-ok">✓ penanda dihapus, satu versi dipilih</div>
      </div>`;

    host.appendChild(board);
    host.appendChild(alert);
    host.appendChild(file);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    function draw(k) {
      const conflict = k >= 1;              // langkah 2 dst: file bentrok
      const explain = k === 2;              // langkah 3: penanda dijelaskan
      const resolved = k >= 3;              // langkah 4 dst: sudah rapi

      alert.classList.toggle('on', k === 1);
      file.classList.toggle('on', conflict);
      file.classList.toggle('resolved', resolved);
      file.classList.toggle('explain', explain);
      board.classList.toggle('done', resolved);
      board.querySelectorAll('.cf-side').forEach((el) => {
        el.classList.toggle('on', k >= 1);
        el.classList.toggle('dim', resolved);
      });

      const st = CONFLICT[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${st.t}`;
      caption.querySelector('.fl-why').innerHTML = st.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${st.cmd}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: CONFLICT.length, interval: 3400, onShow: draw, param: 'conflict' });
  }
  window.renderFlowConflict = renderFlowConflict;

  /* =====================================================================
     5. FLOWSQUASH — git rebase -i: 3 commit berantakan jadi 1
     ===================================================================== */
  const SQUASH = [
    {
      t: 'Riwayatmu masih berantakan',
      cmd: 'git log --oneline',
      why: 'Tiga commit kecil untuk satu fitur: <i>wip</i>, <i>fix typo</i>, <i>tambah tombol</i>. Buat kamu tidak masalah, tapi untuk reviewer di PR itu tiga baris yang membingungkan. Kita mau satu commit yang jelas.',
    },
    {
      t: 'Buka editor interaktif',
      cmd: 'git rebase -i main',
      why: 'Git membuka <b>daftar rencana</b> di editor: setiap baris = satu commit, dengan kata kerja di depannya. Belum ada yang berubah — ini baru daftar yang bisa kamu sunting. Simpan apa adanya = riwayat tidak diubah sama sekali.',
    },
    {
      t: 'Ganti pick jadi squash',
      cmd: 'pick 3f9a2c1 wip\nsquash 8b1d4e7 fix typo\nsquash 5c2a9f0 tambah tombol',
      why: '<code>pick</code> = pakai apa adanya. <code>squash</code> = <b>lebur ke commit di atasnya</b>. Jadi baris pertama tetap <code>pick</code>, dua sisanya jadi <code>squash</code>. Simpan, tutup editor — Git langsung bekerja.',
    },
    {
      t: 'Git melebur ketiganya',
      cmd: 'git log --oneline   (1 commit)',
      why: 'Tiga commit lama dilebur jadi satu commit baru yang isinya <b>gabungan ketiganya</b>. Commit lama tidak dipakai lagi (digambar putus-putus) — itu sebabnya <b>hash-nya berubah</b>. Kalau ada konflik, selesaikan lalu <code>git rebase --continue</code>.',
    },
    {
      t: 'Sekarang siap di-PR',
      cmd: 'git push --force-with-lease',
      why: 'Satu commit, pesan jelas, reviewer langsung paham. Aturannya: rebase -i hanya untuk branch <b>milikmu sendiri</b> yang belum dipakai orang lain — karena hash lama diganti, rekanmu akan mendapat riwayat yang tidak cocok. <code>--force-with-lease</code> menolak menimpa kalau ada yang lain sudah push.',
    },
  ];

  function renderFlowSquash(host) {
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);

    const wrap = document.createElement('div');
    wrap.className = 'sq-wrap';

    const graph = document.createElement('div');
    graph.className = 'sq-graph';
    graph.innerHTML = `
      <svg class="sq-svg" viewBox="0 0 480 216" preserveAspectRatio="xMidYMid meet">
        <text x="34" y="26" class="sq-lane">main</text>
        <text x="34" y="196" class="sq-lane">feat</text>
        <path class="sq-e" data-e="ab" d="M62 60 H142"/>
        <path class="sq-e" data-e="bc1" d="M142 60 C 172 60, 176 150, 208 150"/>
        <path class="sq-e" data-e="c1c2" d="M228 150 H298"/>
        <path class="sq-e" data-e="c2c3" d="M318 150 H388"/>
        <path class="sq-e" data-e="bs" d="M142 60 H208"/>
        <g class="sq-nodes"></g>
      </svg>`;

    const todo = document.createElement('div');
    todo.className = 'sq-todo';
    todo.innerHTML = `
      <div class="sq-todo-head">git rebase -i main</div>
      <div class="sq-todo-body">
        <div class="sq-todo-list">
          <div class="sq-line" data-i="0"><span class="kw pick">pick</span> <span class="h">3f9a2c1</span> wip</div>
          <div class="sq-line" data-i="1"><span class="kw">pick</span> <span class="h">8b1d4e7</span> fix typo</div>
          <div class="sq-line" data-i="2"><span class="kw">pick</span> <span class="h">5c2a9f0</span> tambah tombol</div>
        </div>
        <div class="sq-todo-one">
          <div class="sq-line done"><span class="kw pick">pick</span> <span class="h">a71c9e4</span> tambah tombol</div>
          <div class="sq-note">3 commit → 1 commit</div>
        </div>
      </div>`;

    wrap.appendChild(graph);
    wrap.appendChild(todo);
    host.appendChild(wrap);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const g = graph.querySelector('.sq-nodes');
    const nodeSvg = (id, x, y, cls, label, sub) => `
      <g class="sq-n ${cls}" data-n="${id}">
        <circle cx="${x}" cy="${y}" r="10"/>
        <text x="${x}" y="${y + 26}" text-anchor="middle" class="sq-lbl">${label}</text>
        ${sub ? `<text x="${x}" y="${y + 40}" text-anchor="middle" class="sq-sub">${sub}</text>` : ''}
      </g>`;

    g.innerHTML =
      nodeSvg('a', 62, 60, 'main', 'A') +
      nodeSvg('b', 142, 60, 'main', 'B') +
      nodeSvg('c1', 218, 150, 'feat', 'wip') +
      nodeSvg('c2', 308, 150, 'feat', 'typo') +
      nodeSvg('c3', 398, 150, 'feat', 'tombol') +
      nodeSvg('s', 218, 60, 'new', 'S', 'gabungan');

    const pill = (txt, x, y, cls) => `<g class="sq-pill ${cls}" data-p="${txt}">
        <rect x="${x - 26}" y="${y - 13}" width="52" height="22" rx="11"/>
        <text x="${x}" y="${y + 2}" text-anchor="middle">${txt}</text></g>`;

    const pills = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    pills.innerHTML = pill('main', 142, 30, 'pmain') + pill('feat', 398, 120, 'pfeat');
    graph.querySelector('svg').appendChild(pills);

    function draw(k) {
      const showTodo = true;
      const squashed = k === 2;
      const merged = k >= 3;
      const done = k >= 4;

      // graph: nodes & edges
      const setN = (id, on) => {
        const el = g.querySelector(`[data-n="${id}"]`);
        if (el) el.classList.toggle('on', on);
      };
      const setE = (id, on) => {
        const el = graph.querySelector(`[data-e="${id}"]`);
        if (el) el.classList.toggle('on', on);
      };
      setN('a', true); setN('b', true);
      setN('c1', true); setN('c2', true); setN('c3', true);
      setN('s', merged);
      setE('ab', true);
      setE('bc1', !merged); setE('c1c2', !merged); setE('c2c3', !merged);
      setE('bs', merged);
      ['c1', 'c2', 'c3'].forEach((id) => g.querySelector(`[data-n="${id}"]`).classList.toggle('ghost', merged));
      g.querySelector('[data-n="s"]').classList.toggle('on', merged);

      // pills: main di B → pindah ke S setelah squash
      pills.querySelector('.pmain').classList.toggle('at-s', done);
      pills.querySelector('.pfeat').classList.toggle('hide', merged);

      // todo list
      todo.classList.toggle('on', showTodo);
      todo.classList.toggle('as-log', k === 0);
      todo.querySelector('.sq-todo-head').textContent = k === 0 ? 'git log --oneline' : 'git rebase -i main';
      todo.classList.toggle('squashed', squashed);
      todo.classList.toggle('merged', k >= 3);
      todo.querySelectorAll('.sq-line[data-i]').forEach((el) => {
        const i = Number(el.dataset.i);
        el.classList.toggle('sq', squashed && i >= 1);
        if (squashed && i >= 1) el.querySelector('.kw').textContent = 'squash';
      });

      const st = SQUASH[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${st.t}`;
      caption.querySelector('.fl-why').innerHTML = st.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${st.cmd.replace(/\n/g, '<br>')}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: SQUASH.length, interval: 3600, onShow: draw, param: 'squash' });
  }
  window.renderFlowSquash = renderFlowSquash;

  /* =====================================================================
     6. FLOWBISECT — cari commit penyebab bug dengan git bisect
     ===================================================================== */
  const BISECT = [
    {
      t: 'Bug muncul, tapi kamu tidak tahu sejak kapan',
      cmd: 'v1.0 aman · rilis sekarang rusak (8 commit di antaranya)',
      why: 'Cek satu per satu berarti 8 kali checkout, build, dan tes. <b>git bisect</b> melakukan pencarian biner: setiap tes membuang <b>setengah</b> kemungkinan, jadi 8 commit selesai dalam <b>3 tes</b>.',
    },
    {
      t: 'Mulai bisect, tunjuk yang jahat dan yang baik',
      cmd: 'git bisect start\ngit bisect bad\ngit bisect good v1.0',
      why: '<code>bad</code> = commit sekarang (kamu sedang di situ, bug-nya ada). <code>good</code> = commit terakhir yang kamu yakin masih aman. Git langsung <i>checkout</i> commit di tengah rentang — itu yang mau kamu tes.',
    },
    {
      t: 'Tes commit tengah — ternyata masih bagus',
      cmd: 'git bisect good',
      why: 'Karena commit tengah itu <b>bagus</b>, bug-nya pasti lahir <b>sesudah</b> ini. Semua commit di kirinya langsung dicoret. Rentang kandidat tinggal separuh, dan Git otomatis checkout titik tengah yang baru.',
    },
    {
      t: 'Tes lagi — kali ini rusak',
      cmd: 'git bisect bad',
      why: 'Kali ini bug-nya ada di commit ini, jadi pelakunya <b>di antara</b> commit terakhir yang bagus dan commit ini. Rentang menyusut lagi. Perhatikan: kamu tidak pernah menebak — kamu hanya menjawab "ada bug" atau "tidak".',
    },
    {
      t: 'Pelakunya ketemu, lalu keluar dari mode bisect',
      cmd: 'git bisect reset\ngit show <commit pelakunya>',
      why: 'Git mengumumkan "<i>… is the first bad commit</i>" lengkap dengan penulis dan pesannya. <code>git bisect reset</code> mengembalikanmu ke branch semula — jangan lupa ini, kalau tidak kamu tertinggal dalam mode bisect.',
    },
  ];

  const BS_X = (i) => 62 + i * 68;   // i = 0..7
  const BS_Y = 82;

  function renderFlowBisect(host) {
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);

    const board = document.createElement('div');
    board.className = 'bs-board';
    board.innerHTML = `
      <svg class="bs-svg" viewBox="0 0 620 154" preserveAspectRatio="xMidYMid meet">
        <g class="bs-range"><rect class="bs-range-bar" rx="9"/><text class="bs-range-t" text-anchor="middle"></text></g>
        <text class="bs-flag good" x="${BS_X(0)}" y="20" text-anchor="middle">v1.0 ✓</text>
        <text class="bs-flag bad" x="${BS_X(7)}" y="20" text-anchor="middle">sekarang ✗</text>
        <path class="bs-probe" d=""/>
        <g class="bs-nodes"></g>
      </svg>`;

    host.appendChild(board);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const g = board.querySelector('.bs-nodes');
    for (let i = 0; i < 8; i++) {
      const x = BS_X(i);
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      el.setAttribute('class', 'bs-n');
      el.setAttribute('data-i', i);
      el.innerHTML = `
        <circle cx="${x}" cy="${BS_Y}" r="11"/>
        <text class="bs-lbl" x="${x}" y="${BS_Y + 28}" text-anchor="middle">c${i + 1}</text>
        <text class="bs-st" x="${x}" y="${BS_Y + 42}" text-anchor="middle"></text>`;
      g.appendChild(el);
    }

    const rangeBar = board.querySelector('.bs-range-bar');
    const rangeT = board.querySelector('.bs-range-t');
    const probe = board.querySelector('.bs-probe');

    // status tiap langkah: good/bad/unknown + probe index
    const PLAN = [
      { test: {}, probe: -1, from: 1, to: 7 },
      { test: {}, probe: 4, from: 1, to: 7 },
      { test: { 4: 'good' }, probe: 6, from: 5, to: 7 },
      { test: { 4: 'good', 6: 'bad' }, probe: 5, from: 5, to: 6 },
      { test: { 4: 'good', 6: 'bad', 5: 'good' }, probe: -1, from: 6, to: 6, culprit: 6 },
    ];

    function draw(k) {
      const plan = PLAN[k];
      const st = Object.assign({ 0: 'good', 7: 'bad' }, plan.test);

      board.querySelectorAll('.bs-n').forEach((el) => {
        const i = Number(el.dataset.i);
        const s = st[i];
        const inRange = i >= plan.from && i <= plan.to;
        const isCulprit = plan.culprit === i;
        el.classList.toggle('good', s === 'good');
        el.classList.toggle('bad', s === 'bad' || isCulprit);
        el.classList.toggle('elim', !inRange && plan.culprit !== i);
        el.classList.toggle('probe', i === plan.probe);
        el.classList.toggle('culprit', isCulprit);
        const txt = el.querySelector('.bs-st');
        txt.textContent = isCulprit ? 'PELAKU' : (s === 'good' ? 'good' : (s === 'bad' ? 'bad' : ''));
      });

      // range bar
      const x1 = BS_X(plan.from) - 24, x2 = BS_X(plan.to) + 24;
      rangeBar.setAttribute('x', x1);
      rangeBar.setAttribute('y', 38);
      rangeBar.setAttribute('width', Math.max(48, x2 - x1));
      rangeBar.setAttribute('height', 14);
      rangeT.setAttribute('x', (x1 + x2) / 2);
      rangeT.setAttribute('y', 34);
      const n = plan.to - plan.from + 1;
      rangeT.textContent = plan.culprit === undefined
        ? `kandidat: ${n} commit`
        : 'selesai — 1 commit terbukti';

      // probe marker
      if (plan.probe >= 0) {
        const px = BS_X(plan.probe);
        probe.setAttribute('d', `M ${px - 8} 56 L ${px + 8} 56 L ${px} 70 Z`);
        probe.classList.add('on');
      } else {
        probe.classList.remove('on');
      }

      const s = BISECT[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${s.t}`;
      caption.querySelector('.fl-why').innerHTML = s.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${s.cmd.replace(/\n/g, '<br>')}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: BISECT.length, interval: 3600, onShow: draw, param: 'bisect' });
  }
  window.renderFlowBisect = renderFlowBisect;

  /* =====================================================================
     7. FLOWSTASH — git stash: menyimpan pekerjaan setengah jadi
     ===================================================================== */
  const STASH = [
    {
      t: 'Kerjaan setengah jadi, tiba-tiba disuruh pindah branch',
      cmd: 'git status',
      why: 'Kamu sedang di <code>main</code> dengan dua file yang sudah diubah tapi belum di-commit. Ada bug mendesak di branch lain. Kalau langsung <code>git switch</code>, perubahan itu ikut terbawa (dan sering bikin kacau) atau malah menolak pindah.',
    },
    {
      t: 'Stash: perubahan disimpan ke "laci"',
      cmd: 'git stash',
      why: 'Git mengambil semua perubahan yang belum di-commit, menyimpannya sebagai satu tumpukan, lalu <b>mengembalikan working directory bersih</b> seperti commit terakhir. Perubahanmu tidak hilang — hanya disimpan, lengkap dengan nama branch asalnya.',
    },
    {
      t: 'Sekarang bebas pindah branch',
      cmd: 'git switch hotfix/urgent',
      why: 'Karena working directory bersih, pindah branch jadi aman dan cepat. Isi "laci" tetap tersimpan — sifatnya <b>milik repo</b>, bukan milik branch. Kamu bisa menumpuk beberapa stash sekaligus.',
    },
    {
      t: 'Kembali, lalu ambil lagi dari laci',
      cmd: 'git switch main\ngit stash pop',
      why: '<code>git stash pop</code> mengembalikan perubahan terakhir <b>dan</b> menghapusnya dari laci (kalau mau tetap tersimpan: <code>git stash apply</code>). Kalau ada konflik, selesaikan seperti konflik biasa.',
    },
    {
      t: 'Stash itu tas sementara, bukan tempat penyimpanan',
      cmd: 'git stash list   ·   git stash drop   ·   git stash clear',
      why: 'Stash yang lama bisa terlupakan dan membuat bingung. Aturannya: stash untuk <b>menunda sebentar</b> (jam-an), lalu segera lanjutkan atau jadikan commit di branch sendiri. Nama default seperti <code>WIP on main</code> bikin susah dikenali — pakai <code>git stash push -m "pesan"</code>.',
    },
  ];

  function renderFlowStash(host) {
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);

    const board = document.createElement('div');
    board.className = 'st-board';
    board.innerHTML = `
      <div class="st-side">
        <div class="st-head">Working Directory <span class="st-branch" id="stBranch">main</span></div>
        <div class="st-files">
          <div class="st-file" data-f="app.js"><span class="st-name">app.js</span><span class="st-tag mod">M</span><span class="st-diff">+12 −3</span></div>
          <div class="st-file" data-f="style.css"><span class="st-name">style.css</span><span class="st-tag mod">M</span><span class="st-diff">+4 −1</span></div>
          <div class="st-file" data-f="README.md"><span class="st-name">README.md</span><span class="st-tag clean">bersih</span></div>
        </div>
        <div class="st-empty">working directory bersih — sama seperti commit terakhir</div>
      </div>
      <div class="st-side st-laci">
        <div class="st-head">🍶 Laci stash <span class="st-count">0</span></div>
        <div class="st-stack">
          <div class="st-entry on">
            <div class="st-entry-top">stash@{0}</div>
            <div class="st-entry-sub">WIP on main: 2 file berubah</div>
          </div>
        </div>
        <div class="st-none">belum ada apa-apa di laci</div>
      </div>`;

    host.appendChild(board);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const branch = board.querySelector('#stBranch');
    const count = board.querySelector('.st-count');

    function draw(k) {
      const stashed = k >= 1 && k <= 2;      // di laci
      const popped = k >= 3;                 // perubahan kembali

      board.classList.toggle('stashed', stashed);
      board.classList.toggle('popped', popped);
      board.querySelector('.st-entry').classList.toggle('on', k >= 1 && k <= 3);
      board.querySelector('.st-none').classList.toggle('hide', k >= 1 && k <= 3);
      count.textContent = (k >= 1 && k <= 3) ? '1' : '0';

      branch.textContent = k === 2 ? 'hotfix/urgent' : 'main';
      branch.classList.toggle('other', k === 2);

      const s = STASH[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${s.t}`;
      caption.querySelector('.fl-why').innerHTML = s.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${s.cmd.replace(/\n/g, '<br>')}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: STASH.length, interval: 3600, onShow: draw, param: 'stash' });
  }
  window.renderFlowStash = renderFlowStash;

  /* =====================================================================
     8. FLOWCHERRY — git cherry-pick: ambil satu commit dari branch lain
     ===================================================================== */
  const CHERRY = [
    {
      t: 'Ada perbaikan penting di branch lain',
      cmd: 'git log hotfix --oneline',
      why: 'Branch <code>hotfix</code> menyimpan perbaikan crash yang <b>wajib</b> ada di <code>main</code>. Tapi branch itu juga berisi commit lain yang belum siap. Merge seluruh branch = ikut membawa yang belum siap itu.',
    },
    {
      t: 'Pindah ke main, lalu ambil satu commit saja',
      cmd: 'git switch main\ngit cherry-pick a1b2c3d',
      why: '<code>cherry-pick</code> menyalin <b>satu commit</b> (isinya, bukan riwayatnya) ke tempat kamu berdiri sekarang. Branch <code>hotfix</code> tidak tersentuh sama sekali — aman untuk backport perbaikan ke rilis lama.',
    },
    {
      t: 'Lahir commit baru dengan hash baru',
      cmd: 'git log --oneline',
      why: 'Yang disalin adalah <b>perubahan</b>-nya, bukan commit-nya. Jadi di <code>main</code> muncul commit baru: pesan dan penulis tetap sama, tapi <b>hash-nya berbeda</b> dan parent-nya adalah main. Itu normal, bukan tanda gagal.',
    },
    {
      t: 'Kalau ada konflik, itu tetap tugasmu',
      cmd: 'git add <file>\ngit cherry-pick --continue   (atau: --abort)',
      why: 'Bila baris yang diubah sudah berbeda di main, Git berhenti seperti merge biasa. Selesaikan penanda konflik, <code>git add</code>, lalu <code>git cherry-pick --continue</code>. Mau membatalkan saja? <code>--abort</code>.',
    },
    {
      t: 'Pakai untuk sedikit commit, bukan untuk semuanya',
      cmd: 'git cherry-pick a1b2c3d e5f6a7b',
      why: 'Satu dua commit: enak, jelas, cocok untuk hotfix & backport. Kalau yang perlu diambil <b>semua</b> commit sebuah branch, jangan di-pick satu-satu — pakai <code>merge</code> atau <code>rebase</code> supaya riwayatnya tetap jujur.',
    },
  ];

  function renderFlowCherry(host) {
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);

    const board = document.createElement('div');
    board.className = 'ch-board';
    board.innerHTML = `
      <svg class="ch-svg" viewBox="0 0 760 250" preserveAspectRatio="xMidYMid meet">
        <text class="ch-lane" x="26" y="46">main</text>
        <text class="ch-lane" x="26" y="176">hotfix</text>
        <path class="ch-e" data-e="m1m2" d="M62 64 H140"/>
        <path class="ch-e" data-e="m2h1" d="M150 64 C 186 64, 190 154, 226 154"/>
        <path class="ch-e" data-e="h1h2" d="M246 154 H336"/>
        <path class="ch-e" data-e="h2h3" d="M356 154 H470"/>
        <path class="ch-e ch-copy" data-e="copy" d="M346 138 C 330 96, 280 64, 250 64"/>
        <path class="ch-e ch-picked" data-e="picked" d="M150 64 H236"/>
        <g class="ch-nodes"></g>
      </svg>`;

    host.appendChild(board);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const g = board.querySelector('.ch-nodes');
    const node = (id, x, y, cls, label) => `
      <g class="ch-n ${cls}" data-n="${id}">
        <circle cx="${x}" cy="${y}" r="11"/>
        <text class="ch-lbl" x="${x}" y="${y + 26}" text-anchor="middle">${label}</text>
      </g>`;
    g.innerHTML =
      node('m1', 62, 64, 'main', 'M1') +
      node('m2', 150, 64, 'main', 'M2') +
      node('h1', 236, 154, 'fix', 'H1') +
      node('h2', 346, 154, 'fix', 'perbaikan') +
      node('h3', 480, 154, 'fix', 'H3') +
      node('pick', 250, 64, 'new', "H′");

    const pills = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    pills.innerHTML = `
      <g class="ch-pill pmain" data-p="main"><rect x="-30" y="-12" width="60" height="22" rx="11"/><text text-anchor="middle" y="3">main</text></g>
      <g class="ch-pill pfix" data-p="fix"><rect x="-30" y="-12" width="60" height="22" rx="11"/><text text-anchor="middle" y="3">hotfix</text></g>`;
    pills.querySelector('.pmain').setAttribute('transform', 'translate(150,34)');
    pills.querySelector('.pfix').setAttribute('transform', 'translate(480,124)');
    board.querySelector('.ch-svg').appendChild(pills);

    function draw(k) {
      const picked = k >= 2;
      const done = k >= 4;

      const q = (sel) => g.querySelector(sel);
      q('[data-n="pick"]').classList.toggle('on', picked);
      q('[data-n="h2"]').classList.toggle('hl', k === 0 || k === 1);
      q('[data-n="h1"]').classList.toggle('dim', picked);
      q('[data-n="h3"]').classList.toggle('dim', picked);

      board.querySelector('[data-e="copy"]').classList.toggle('on', k === 1);
      board.querySelector('[data-e="picked"]').classList.toggle('on', picked);
      board.querySelector('[data-e="m1m2"]').classList.add('on');
      board.querySelector('[data-e="m2h1"]').classList.add('on');
      board.querySelector('[data-e="h1h2"]').classList.add('on');
      board.querySelector('[data-e="h2h3"]').classList.add('on');

      pills.querySelector('.pmain').classList.toggle('at-pick', picked);
      pills.querySelector('.pfix').classList.toggle('dim', done);

      const s = CHERRY[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${s.t}`;
      caption.querySelector('.fl-why').innerHTML = s.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${s.cmd.replace(/\n/g, '<br>')}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: CHERRY.length, interval: 3600, onShow: draw, param: 'cherry' });
  }
  window.renderFlowCherry = renderFlowCherry;

  /* =====================================================================
     9. FLOWRM — git rm vs git clean: membuang file dengan benar
     ===================================================================== */
  const RMFLOW = [
    {
      t: 'Tiga file, tiga nasib yang beda',
      cmd: 'git status',
      why: '<code>app.js</code> sudah dilacak Git, <code>coretan.txt</code> belum pernah masuk Git (untracked), dan <code>.env</code> ada di <code>.gitignore</code> sehingga Git pura-pura tidak melihatnya. Tiga perintah berbeda untuk tiga keadaan ini.',
    },
    {
      t: 'git rm — hapus file yang dilacak',
      cmd: 'git rm app.js   ·   git commit -m "hapus app.js"',
      why: 'File hilang dari folder kerja <b>dan</b> penghapusannya masuk staging (muncul sebagai <code>deleted: app.js</code>). Riwayat lama tetap menyimpan isinya — bisa dilihat lewat <code>git show &lt;commit-lama&gt;</code>.',
    },
    {
      t: 'git rm --cached — lepas dari Git, file tetap ada',
      cmd: 'git rm --cached .env',
      why: 'Kebalikan yang sering dibutuhkan: file <b>tidak</b> dihapus dari folder, hanya berhenti dilacak. Ini obat untuk ".env tidak sengaja ter-commit" — setelah ini tambahkan <code>.env</code> ke <code>.gitignore</code> supaya tidak masuk lagi.',
    },
    {
      t: 'git clean -n — selalu lihat dulu',
      cmd: 'git clean -n',
      why: 'File untracked tidak ada di riwayat mana pun: sekali dihapus, <b>tidak ada reflog</b> yang bisa mengembalikannya. Karena itu Git memaksa pakai <code>-f</code>, dan kamu sebaiknya menjalankan <code>-n</code> dulu untuk melihat daftarnya.',
    },
    {
      t: 'git clean -fd — sapu untracked, abaikan yang di-.gitignore',
      cmd: 'git clean -fd',
      why: '<code>coretan.txt</code> hilang, tapi <code>.env</code> <b>aman</b> — file yang diabaikan .gitignore tidak ikut disapu. Itulah kenapa <code>.env</code> tetap di tempatnya setelah perintah ini.',
    },
    {
      t: 'git clean -fdX — hanya yang diabaikan',
      cmd: 'git clean -fdX   ·   git clean -fdx (semua, termasuk yang diabaikan)',
      why: 'Huruf besar <code>-X</code> = kebalikan dari <code>-x</code>: <code>-fdX</code> cuma menyapu file yang diabaikan .gitignore (di sini <code>.env</code>), sedangkan <code>-fdx</code> menyapu keduanya. Karena itu biasakan <code>git clean -ndx</code> dulu.',
    },
  ];

  function renderFlowRmClean(host) {
    const controls = document.createElement('div');
    controls.className = 'fl-controls';
    host.appendChild(controls);

    const board = document.createElement('div');
    board.className = 'rc-board';
    board.innerHTML = `
      <div class="rc-side">
        <div class="rc-head">📁 Folder kerja</div>
        <div class="rc-files">
          <div class="rc-file" data-f="app"><span class="rc-name">app.js</span><span class="rc-tag tracked">dilacak</span></div>
          <div class="rc-file" data-f="coretan"><span class="rc-name">coretan.txt</span><span class="rc-tag untracked">untracked</span></div>
          <div class="rc-file" data-f="env"><span class="rc-name">.env</span><span class="rc-tag ignored">diabaikan</span></div>
        </div>
        <div class="rc-empty">folder kerja bersih</div>
      </div>
      <div class="rc-side rc-stage">
        <div class="rc-head">📦 Staging</div>
        <div class="rc-files">
          <div class="rc-file rc-del" data-s="del"><span class="rc-name">deleted: app.js</span></div>
        </div>
        <div class="rc-hint">penghapusan <b>baru</b> ada di sini sampai kamu commit</div>
      </div>`;
    host.appendChild(board);

    const caption = document.createElement('div');
    caption.className = 'fl-caption';
    caption.innerHTML = '<div class="fl-step-title"></div><div class="fl-why"></div><div class="fl-cmd"></div>';
    host.appendChild(caption);

    const f = (n) => board.querySelector(`[data-f="${n}"]`);
    const fApp = f('app'), fCoretan = f('coretan'), fEnv = f('env');
    const sDel = board.querySelector('[data-s="del"]');
    const envTag = fEnv.querySelector('.rc-tag');
    const empty = board.querySelector('.rc-empty');
    const stageHint = board.querySelector('.rc-hint');

    function draw(k) {
      fApp.classList.toggle('gone', k >= 1);              // dicatat hapus oleh git rm
      sDel.classList.toggle('on', k >= 1);                // muncul di staging
      stageHint.classList.toggle('on', k >= 1);
      fEnv.classList.toggle('loose', k >= 2);             // dilepas dari Git (--cached)
      envTag.textContent = k >= 2 ? 'untracked' : 'diabaikan';
      envTag.classList.toggle('untracked', k >= 2);
      envTag.classList.toggle('ignored', k < 2);
      fCoretan.classList.toggle('preview', k === 3);      // git clean -n
      fEnv.classList.toggle('preview', k === 3);
      fCoretan.classList.toggle('gone', k >= 4);          // git clean -fd
      fEnv.classList.toggle('gone', k >= 5);              // git clean -fdX
      empty.classList.toggle('on', k >= 5);

      const s = RMFLOW[k];
      caption.querySelector('.fl-step-title').innerHTML = `<span class="fl-num">${k + 1}</span> ${s.t}`;
      caption.querySelector('.fl-why').innerHTML = s.why;
      caption.querySelector('.fl-cmd').innerHTML = `<code>${s.cmd.replace(/\n/g, '<br>')}</code>`;
      caption.classList.remove('fl-pop');
      void caption.offsetWidth;
      caption.classList.add('fl-pop');
    }

    mountPlayer(controls, { count: RMFLOW.length, interval: 3600, onShow: draw, param: 'rmflow' });
  }
  window.renderFlowRmClean = renderFlowRmClean;
})();
