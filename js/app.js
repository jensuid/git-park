/* =========================================================
   app.js — wiring UI: tab, animasi konsep, terminal simulator,
   misi, cheatsheet, kuis
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     0. utilitas
  --------------------------------------------------------- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------------------------------------------------------
     0b. progres tersimpan (localStorage)
     ---------------------------------------------------------
     Yang disimpan: tab terakhir, jawaban kuis tab 6, skor mini-kuis
     "Apa yang terjadi?", dan daftar misi yang pernah selesai.
     Semua akses dibungkus try/catch: mode privat / file:// yang
     memblokir localStorage tetap jalan, hanya tanpa ingatan.
  --------------------------------------------------------- */
  const STORE_KEY = 'git-belajar:progress:v1';
  const defaultProgress = () => ({
    tab: null,
    quizPicks: {},        // { index soal: index opsi terpilih }
    quizTotal: 0,
    quizRight: 0,
    quizByTopic: {},
    missionsDone: [],     // index misi yang pernah selesai
    theme: null,          // 'light' | 'dark' | null (ikut sistem)
  });

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultProgress();
      const p = JSON.parse(raw);
      const base = defaultProgress();
      if (!p || typeof p !== 'object') return base;
      return {
        ...base,
        ...p,
        quizPicks: (p.quizPicks && typeof p.quizPicks === 'object') ? p.quizPicks : {},
        quizByTopic: (p.quizByTopic && typeof p.quizByTopic === 'object') ? p.quizByTopic : {},
        missionsDone: Array.isArray(p.missionsDone) ? p.missionsDone : [],
      };
    } catch (e) { return defaultProgress(); }
  }
  let progress = loadProgress();
  let progressBlocked = false;

  /* ---------- tema terang / gelap ---------- */
  const themeBtn = $('#themeBtn');
  const themeParam = new URLSearchParams(location.search).get('theme');
  function applyTheme(theme) {
    const light = theme === 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    if (themeBtn) {
      themeBtn.textContent = light ? '🌙 Gelap' : '☀️ Terang';
      themeBtn.setAttribute('aria-pressed', light ? 'true' : 'false');
      themeBtn.title = light ? 'Ganti ke tema gelap' : 'Ganti ke tema terang';
    }
  }
  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  function systemTheme() {
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  }
  // tema tersimpan menang; kalau belum ada, ikut preferensi sistem
  applyTheme(themeParam === 'light' || themeParam === 'dark' ? themeParam : (progress.theme || systemTheme()));
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onSystem = (e) => { if (!progress.theme && !themeParam) applyTheme(e.matches ? 'light' : 'dark'); };
    if (mq.addEventListener) mq.addEventListener('change', onSystem);
    else if (mq.addListener) mq.addListener(onSystem);
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = currentTheme() === 'light' ? 'dark' : 'light';
      applyTheme(next);
      progress.theme = next;
      saveProgress();
    });
  }
  function saveProgress() {
    if (progressBlocked) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(progress)); }
    catch (e) { progressBlocked = true; }
  }
  function resetProgress() {
    progress = defaultProgress();
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* diabaikan */ }
  }

  /* ---------------------------------------------------------
     1. TAB
  --------------------------------------------------------- */
  /* ---------- bilah progres baca (tipis di atas) ---------- */
  const readBar = $('#readBar');
  let readTick = false;
  function updateReadBar() {
    readTick = false;
    if (!readBar) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 60 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    readBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }
  window.addEventListener('scroll', () => {
    if (readTick) return;
    readTick = true;
    requestAnimationFrame(updateReadBar);
  }, { passive: true });
  window.addEventListener('resize', updateReadBar);

  function showTab(name) {
    $$('.tab-page').forEach((p) => p.classList.toggle('active', p.id === name));
    $$('#tabs button').forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(updateReadBar, 60);
    subNavs.forEach((s) => { if (s.tab.id === name) s.spy(true); });
    if (name === 'github' && window.flowEnsure) {
      setTimeout(() => window.flowEnsure('squash'), 0);
    }
    if (name === 'workflow' && window.flowEnsure) {
      setTimeout(() => window.flowEnsure('solo'), 0);
      setTimeout(() => window.flowEnsure('team'), 0);
    }
    if (name === 'konsep' && window.flowEnsure) {
      setTimeout(() => window.flowEnsure('duel'), 0);
      setTimeout(() => window.flowEnsure('bisect'), 0);
      setTimeout(() => window.flowEnsure('stash'), 0);
      setTimeout(() => window.flowEnsure('cherry'), 0);
      setTimeout(() => window.flowEnsure('rmclean'), 0);
    }
    if (progress.tab !== name) { progress.tab = name; saveProgress(); }
  }
  const tabBtns = $$('#tabs button');
  tabBtns.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  // navigasi tab pakai panah kiri/kanan (pola WAI-ARIA tablist)
  $('#tabs').addEventListener('keydown', (e) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const i = tabBtns.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    let next = i;
    if (e.key === 'ArrowLeft') next = (i - 1 + tabBtns.length) % tabBtns.length;
    if (e.key === 'ArrowRight') next = (i + 1) % tabBtns.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabBtns.length - 1;
    tabBtns[next].focus();
    showTab(tabBtns[next].dataset.tab);
  });

  /* ---------- sub-navigasi sticky untuk tab yang panjang ---------- */
  const subNavs = [];
  function shortLabel(raw, max) {
    const clean = raw.replace(/[^\p{L}\p{N}\s&./-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max);
    const sp = cut.lastIndexOf(' ');
    return (sp > 9 ? cut.slice(0, sp) : cut).replace(/[\s,;:.&-]+$/, '') + '…';
  }
  function buildSubNavs() {
    const topbar = $('.topbar');
    $$('.tab-page').forEach((tab) => {
      const heads = Array.from(tab.querySelectorAll('.hero-card h2, .sec-title'));
      if (heads.length < 5) return; // tab pendek tidak perlu
      const nav = document.createElement('nav');
      nav.className = 'subnav';
      nav.setAttribute('aria-label', 'Navigasi bagian halaman');
      let lastActive = -1;
      heads.forEach((h, i) => {
        if (!h.id) h.id = `${tab.id}-sec-${i}`;
        const isHero = !!h.closest('.hero-card');
        const full = isHero ? 'Pengantar' : h.textContent.replace(/\s+/g, ' ').trim();
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'subnav-btn';
        b.textContent = shortLabel(full, 21) || `Bagian ${i + 1}`;
        b.title = full;
        b.dataset.target = h.id;
        b.addEventListener('click', () => {
          const navH = nav.offsetHeight;
          const y = h.getBoundingClientRect().top + window.scrollY - (topbar.offsetHeight + navH + 14);
          const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
        });
        nav.appendChild(b);
      });
      tab.insertBefore(nav, tab.firstElementChild);
      const btns = Array.from(nav.children);
      let ticking = false;
      const spy = (immediate) => {
        if (ticking && !immediate) return;
        ticking = true;
        const run = () => {
          ticking = false;
          if (!tab.classList.contains('active')) return;
          const line = topbar.offsetHeight + nav.offsetHeight + 40;
          // abaikan judul di panel yang sedang tersembunyi (mis. panel tim saat mode solo)
          const visible = [];
          heads.forEach((h, i) => { if (h.offsetParent !== null) visible.push({ h, i }); });
          let cur = visible.length ? visible[0].i : 0;
          visible.forEach(({ h, i }) => { if (h.getBoundingClientRect().top <= line) cur = i; });
          btns.forEach((b, i) => b.classList.toggle('on', i === cur));
          if (cur !== lastActive) {
            lastActive = cur;
            const btn = btns[cur];
            if (btn) {
              const left = btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2;
              const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              if (nav.scrollTo) nav.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
            }
          }
        };
        if (immediate) run(); else requestAnimationFrame(run);
      };
      window.addEventListener('scroll', spy, { passive: true });
      spy();
      subNavs.push({ nav, tab, spy });
    });
  }
  function syncSubNavTop() {
    const h = $('.topbar').offsetHeight;
    document.documentElement.style.setProperty('--topbar-h', `${h}px`);
    subNavs.forEach(({ nav }) => { nav.style.top = `${h}px`; });
  }
  buildSubNavs();
  syncSubNavTop();
  window.addEventListener('resize', syncSubNavTop);
  $$('[data-goto]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.goto)));

  // bungkus tabel dengan kontainer bisa-digeser (di ponsel kolom tidak disembunyikan)
  $$('.tbl').forEach((t) => {
    if (t.parentElement && t.parentElement.classList.contains('tbl-wrap')) return;
    const w = document.createElement('div');
    w.className = 'tbl-wrap';
    t.parentNode.insertBefore(w, t);
    w.appendChild(t);
  });

  /* ---------------------------------------------------------
     2. ANIMASI 4 AREA (KONSEP)
  --------------------------------------------------------- */
  const flow = { step: 0, zone: null };
  const zones = {};
  $$('.zone').forEach((z) => { zones[z.dataset.zone] = z.querySelector('.zone-items'); });
  const explain = $('#flowExplain');

  function flowSay(text, isErr) {
    explain.textContent = text;
    explain.classList.toggle('err', !!isErr);
  }
  function highlight(zoneName) {
    $$('.zone').forEach((z) => z.classList.toggle('active', z.dataset.zone === zoneName));
  }
  function hotArrow(name, on) {
    const a = document.querySelector(`.zone-arrow[data-arrow="${name}"]`);
    if (a) a.classList.toggle('hot', on);
  }
  function addChip(zone, text, cls) {
    const el = document.createElement('div');
    el.className = 'chip ' + (cls || '');
    el.textContent = text;
    zones[zone].appendChild(el);
    return el;
  }
  function clearZone(zone) { zones[zone].innerHTML = ''; }

  $('#flowStep1').addEventListener('click', () => {
    if (flow.step !== 0) { flowSay('Sudah ada file. Tekan tombol berikutnya, atau ↺ Ulangi dulu.', true); return; }
    addChip('work', 'app.js');
    flow.step = 1;
    highlight('work');
    flowSay('File baru dibuat di Working Directory. Git masih melihatnya sebagai "untracked" — belum dicatat sama sekali.');
  });

  $('#flowStep2').addEventListener('click', () => {
    if (flow.step !== 1) { flowSay(flow.step === 0 ? 'Belum ada file. Tekan tombol 1 dulu.' : 'File sudah di staging. Lanjut ke commit.', true); return; }
    hotArrow('add', true);
    clearZone('stage');
    addChip('stage', 'app.js', '');
    flow.step = 2;
    highlight('stage');
    flowSay('git add memindahkan file ke Staging Area — daftar perubahan yang akan dibungkus jadi satu commit. File masih bisa diedit sebelum commit.');
    setTimeout(() => hotArrow('add', false), 600);
  });

  $('#flowStep3').addEventListener('click', () => {
    if (flow.step !== 2) { flowSay(flow.step < 2 ? 'Staging masih kosong — git add dulu (tombol 2).' : 'Sudah di-commit. Lanjut push.', true); return; }
    hotArrow('commit', true);
    clearZone('repo');
    addChip('repo', 'commit #1 · "feat: app.js"', 'commit');
    flow.step = 3;
    highlight('repo');
    flowSay('git commit membekukan isi Staging menjadi snapshot permanen bernomor unik (hash). Perubahan sekarang tersimpan di riwayat lokal — belum ada di GitHub.');
    setTimeout(() => hotArrow('commit', false), 600);
  });

  $('#flowStep4').addEventListener('click', () => {
    if (flow.step !== 3) { flowSay(flow.step < 3 ? 'Commit dulu (tombol 3) — push hanya mengirim commit.' : 'Sudah terkirim semua.', true); return; }
    hotArrow('push', true);
    clearZone('remote');
    addChip('remote', 'origin/main', 'remote');
    flow.step = 4;
    highlight('remote');
    flowSay('git push mengunggah commit ke GitHub. Sekarang orang lain bisa melihat dan mengambil kode ini. Perubahan di editor yang belum di-commit TIDAK ikut terkirim.');
    setTimeout(() => hotArrow('push', false), 600);
  });

  $('#flowReset').addEventListener('click', () => {
    flow.step = 0;
    Object.keys(zones).forEach(clearZone);
    highlight(null);
    flowSay('Tekan tombol bernomor di atas satu per satu untuk melihat file berjalan dari layar kerjamu sampai ke GitHub.');
  });

  /* ---------------------------------------------------------
     3. SIMULATOR
  --------------------------------------------------------- */
  const sim = new window.GitSim();
  const termOut = $('#termOut');
  const termIn = $('#termIn');
  const graphEl = $('#graph');
  const history = [];
  let busy = false;
  let inScript = false;
  let quizTotal = progress.quizTotal || 0, quizRight = progress.quizRight || 0;
  let quizByTopic = progress.quizByTopic || {};
  const QUIZ_RECAP_EVERY = 5;

  function print(text, cls) {
    const ln = document.createElement('div');
    ln.className = 'ln ' + (cls || '');
    ln.textContent = text;
    termOut.appendChild(ln);
    termOut.scrollTop = termOut.scrollHeight;
  }

  function echoPrompt(cmd) {
    print('~/proyek $ ' + cmd, 'echo');
  }

  function refresh() {
    window.GitGraph.render(graphEl, sim);
    renderRepoInfo();
    renderMissions();
  }

  function exec(cmd) {
    const raw = cmd.trim();
    if (!raw) return;
    echoPrompt(raw);
    const res = sim.run(raw);
    if (res.clear) { termOut.innerHTML = ''; return; }
    res.out.forEach((l) => print(l.t, l.c));
    if (/^git /.test(raw)) history.push(raw);
    refresh();
    setExplain(raw, res);
    if (sim.interactiveRequest) openRebaseModal();
  }

  let histIdx = -1;
  let histDraft = '';
  termIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const v = termIn.value;
      termIn.value = '';
      histIdx = -1;
      histDraft = '';
      exec(v);
      return;
    }
    if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      if (histIdx === -1) { histIdx = history.length; histDraft = termIn.value; }
      if (histIdx > 0) histIdx--;
      termIn.value = history[histIdx];
      setTimeout(() => termIn.setSelectionRange(termIn.value.length, termIn.value.length), 0);
      return;
    }
    if (e.key === 'ArrowDown') {
      if (histIdx === -1) return;
      e.preventDefault();
      if (histIdx < history.length - 1) { histIdx++; termIn.value = history[histIdx]; }
      else { histIdx = -1; termIn.value = histDraft; }
      setTimeout(() => termIn.setSelectionRange(termIn.value.length, termIn.value.length), 0);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      termOut.innerHTML = '';
    }
  });

  // tombol di bilah terminal
  const termHelp = $('#termHelp');
  const termClear = $('#termClear');
  if (termHelp) termHelp.addEventListener('click', () => { exec('git help'); termIn.focus(); });
  if (termClear) termClear.addEventListener('click', () => { termOut.innerHTML = ''; termIn.focus(); });

  // fokus otomatis saat masuk tab simulator
  document.querySelector('[data-tab="simulator"]').addEventListener('click', () => setTimeout(() => termIn.focus(), 200));

  const QUICK = ['git init', 'ls', 'git status', 'git add .', 'git commit -m "first commit"',
    'git log --oneline', 'git switch -c fitur', 'git merge fitur', 'git push', 'clear'];
  QUICK.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c;
    b.title = `Klik untuk menaruh "${c}" di kotak input`;
    b.addEventListener('click', () => { termIn.value = c; termIn.focus(); });
    $('#quickCmds').appendChild(b);
  });

  /* ---------- panel "apa yang terjadi?" ---------- */
  const explainBox = $('#explainBox');
  const explainText = $('#explainText');

  function setExplain(raw, res) {
    if (!explainBox || !explainText) return;
    const t = explainFor(raw, res);
    if (!t) { explainBox.classList.remove('on'); return; }
    explainBox.classList.add('on');
    const quiz = (!inScript && !FAST) ? explainQuizFor(raw, res) : null;
    if (quiz) renderExplainQuiz(quiz, t);
    else {
      explainText.innerHTML = t;
      setExplainHead();
    }
  }

  function setExplainHead() {
    const head = explainBox.querySelector('.explain-head');
    if (!head) return;
    head.textContent = '💡 Apa yang terjadi?' + (quizTotal ? `  (${quizRight}/${quizTotal} benar)` : '');
  }

  function shuffleExplainOpts(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function renderExplainQuiz(quiz, explanation) {
    setExplainHead();
    explainText.innerHTML = `
      <div class="eq-q">${quiz.q}</div>
      <div class="eq-opts">${quiz.opts.map((o, i) => `<button class="eq-opt" data-i="${i}">${o.t}</button>`).join('')}</div>
      <div class="eq-ans"></div>`;
    explainText.querySelectorAll('.eq-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.i);
        const ok = quiz.opts[i].ok;
        quizTotal++;
        if (ok) quizRight++;
        const topic = quiz.topic || 'git';
        const st = quizByTopic[topic] || (quizByTopic[topic] = { n: 0, ok: 0 });
        st.n++;
        if (ok) st.ok++;
        progress.quizTotal = quizTotal;
        progress.quizRight = quizRight;
        progress.quizByTopic = quizByTopic;
        saveProgress();
        explainText.querySelectorAll('.eq-opt').forEach((b, j) => {
          b.disabled = true;
          if (quiz.opts[j].ok) b.classList.add('good');
          else if (j === i) b.classList.add('bad');
        });
        const ans = explainText.querySelector('.eq-ans');
        ans.innerHTML = (ok ? '<b class="good-t">✓ Tepat.</b> ' : '<b class="bad-t">✗ Belum tepat.</b> ') + explanation;
        ans.classList.add('on');
        setExplainHead();
        if (quizTotal % QUIZ_RECAP_EVERY === 0) renderQuizRecap(ans);
      });
    });
  }

  const TOPIC_LABEL = {
    merge: 'merge', rebase: 'rebase', reset: 'reset', revert: 'revert',
    'cherry-pick': 'cherry-pick', switch: 'switch/checkout', checkout: 'switch/checkout',
    push: 'push', stash: 'stash', tag: 'tag', commit: 'commit --amend',
    rm: 'git rm', clean: 'git clean',
  };

  function renderQuizRecap(parent) {
    const rows = Object.keys(quizByTopic)
      .map((k) => ({ k, n: quizByTopic[k].n, ok: quizByTopic[k].ok, rate: quizByTopic[k].ok / quizByTopic[k].n }))
      .sort((a, b) => a.rate - b.rate || b.n - a.n);
    const weak = rows.filter((r) => r.rate < 1);
    const sum = weak.length
      ? `masih goyah di <b class="bad-t">${weak.slice(0, 2).map((r) => TOPIC_LABEL[r.k] || r.k).join(' &amp; ')}</b>`
      : '<b class="good-t">semua topik tepat</b>';
    const list = rows.map((r) => {
      const pct = Math.round(r.rate * 100);
      return `<li class="eq-recap-row${r.rate < 1 ? ' weak' : ''}">
        <span class="eq-recap-name">${TOPIC_LABEL[r.k] || r.k}</span>
        <span class="eq-recap-bar"><i style="width:${pct}%"></i></span>
        <span class="eq-recap-val">${r.ok}/${r.n}</span>
      </li>`;
    }).join('');
    const box = document.createElement('div');
    box.className = 'eq-recap';
    box.innerHTML = `
      <div class="eq-recap-head">📊 Rekap ${quizTotal} tebakan</div>
      <div class="eq-recap-sum"><b>${quizRight}/${quizTotal}</b> benar${quizRight === quizTotal ? ' — sempurna!' : ''}, ${sum}.</div>
      <ul class="eq-recap-list">${list}</ul>
      <button class="eq-reset" type="button">↺ Reset skor</button>`;
    box.querySelector('.eq-reset').addEventListener('click', () => {
      quizTotal = 0; quizRight = 0; quizByTopic = {};
      progress.quizTotal = 0; progress.quizRight = 0; progress.quizByTopic = {};
      saveProgress();
      setExplainHead();
      box.innerHTML = '<span class="eq-reset-done">Skor direset — mulai dari 0 lagi.</span>';
    });
    parent.appendChild(box);
  }

  function explainQuizFor(raw, res) {
    const c = raw.trim().replace(/\s+/g, ' ');
    const out = (res.out || []).map((l) => l.t).join('\n');
    const sub = c.split(' ')[1] || '';
    const mk = (q, right, wrong) => ({ q, topic: sub, opts: shuffleExplainOpts([{ t: right, ok: true }, { t: wrong, ok: false }]) });

    if (sub === 'merge') {
      if (/CONFLICT|Auto-merging gagal/i.test(out)) return mk('Merge berhenti karena konflik. Apa artinya?', 'Git menunggu kamu: perbaiki filenya dulu, merge belum selesai', 'Git membatalkan merge, semua file kembali seperti sebelumnya');
      if (/fast-forward/i.test(out)) return mk('Merge ini fast-forward. Apa yang sebenarnya terjadi?', 'Tidak ada commit merge — branch cuma digeser maju ke commit tujuan', 'Dibuat satu commit baru berisi gabungan dua branch');
      if (/--squash/.test(c)) return mk('Kamu memakai merge --squash. Hasilnya?', 'Semua perubahan masuk staging, belum tercatat sebagai commit', 'Semua commit branch digabung jadi satu dan langsung tercatat');
      return mk('Merge ini menghasilkan apa?', 'Commit merge dengan dua parent', 'Salinan branch lain yang menimpa commit kamu');
    }
    if (sub === 'rebase') {
      if (/--abort/.test(c)) return mk('Setelah git rebase --abort, kondisinya?', 'Semua kembali persis seperti sebelum rebase dimulai', 'Rebase tetap jalan, hanya konfliknya yang dilewati');
      if (/--continue/.test(c)) return mk('Setelah rebase dilanjutkan, commit-nya bagaimana?', 'Dibuat ulang di atas branch tujuan — hash-nya baru', 'Dipindahkan apa adanya — hash-nya tetap sama');
      if (/CONFLICT/i.test(out)) return mk('Rebase berhenti karena konflik. Yang benar?', 'Selesaikan file → git add → git rebase --continue', 'Selesaikan file → git add → git commit → selesai');
      return mk('Setelah git rebase selesai, apa yang berubah?', 'Commit kamu ditulis ulang di atas branch tujuan, hash berubah', 'Branch tujuan ikut pindah ke posisi branch kamu');
    }
    if (sub === 'reset') {
      if (/--hard/.test(c)) return mk('Kamu menjalankan git reset --hard. Ke mana perginya commit yang dilepas?', 'Masih ada di reflog dan bisa dibalikkan', 'Terhapus permanen dari Git, tidak bisa dikembalikan');
      if (/--soft/.test(c)) return mk('git reset --soft memindahkan HEAD ke belakang. Perubahannya ada di mana?', 'Masih tersimpan di staging, siap di-commit ulang', 'Ikut terhapus dari folder kerja');
      return mk('git reset (tanpa --hard) meninggalkan perubahan di...', 'Folder kerja, sebagai perubahan belum di-commit', 'Staging area, siap langsung di-commit');
    }
    if (sub === 'revert') return mk('Apa yang dilakukan git revert?', 'Membuat commit baru yang isinya kebalikan commit lama', 'Menghapus commit lama dari riwayat');
    if (sub === 'cherry-pick') return mk('git cherry-pick mengambil satu commit. Commit aslinya bagaimana?', 'Tetap di branch asalnya; yang di sini cuma salinannya', 'Ikut pindah ke branch ini dan hilang dari branch asal');
    if (sub === 'switch' || sub === 'checkout') {
      if (/-c\b|-b\b/.test(c)) return mk('git switch -c fitur melakukan apa?', 'Membuat branch baru lalu langsung pindah ke sana', 'Membuat branch baru tapi kamu tetap di branch lama');
      if (/detached|terpisah/i.test(out)) return mk('Kamu sekarang di detached HEAD. Artinya?', 'Kamu melihat versi lama tanpa branch; perubahan baru bisa hilang', 'Kamu pindah ke branch utama dan siap commit');
      return mk('Setelah git switch, file di folder kerja...', 'Ikut menyesuaikan ke versi commit branch tujuan', 'Tetap sama persis seperti sebelum pindah');
    }
    if (sub === 'push') {
      /* kasus khusus (force, --force-with-lease, -u, hapus branch) lebih pas dapat penjelasan
         panjang daripada kuis dua pilihan — kembalikan null supaya teks explainFor yang tampil */
      if (/--force-with-lease|--force|\s-f\b|--delete|-u\b|--set-upstream/.test(c)) return null;
      if (/--tags/.test(c)) return mk('Kenapa harus git push --tags?', 'Karena push biasa tidak ikut mengirim tag', 'Karena tag terlalu besar untuk push biasa');
      return mk('git push melakukan apa?', 'Mengirim commit lokal ke GitHub', 'Mengambil commit terbaru dari GitHub ke komputermu');
    }
    if (sub === 'bisect') return null; // penjelasan bertahap (start / good / run / reset) lebih informatif
    if (sub === 'worktree' || sub === 'submodule' || sub === 'restore') return null;
    if (sub === 'check-ignore') return null;
    if (sub === 'clean' && /(^|\s)-[a-zA-Z]*[xX]\b/.test(c)) return null;
    if (sub === 'add' && (/ignored by \.gitignore/i.test(out) || /(^|\s)-f\b|--force/.test(c))) return null;
    if (sub === 'stash') {
      if (/\bpop\b/.test(c)) return mk('git stash pop melakukan apa?', 'Mengembalikan perubahan yang disimpan tadi ke folder kerja', 'Menghapus perubahan yang disimpan tadi');
      if (/\bapply\b/.test(c)) return mk('Bedanya stash apply dengan stash pop?', 'Apply mengembalikan perubahan tapi entri stash-nya tetap ada di daftar', 'Apply mengembalikan perubahan lalu menghapus entri stash-nya');
      if (/\bdrop\b/.test(c)) return mk('Kamu menjalankan git stash drop. Apa yang terjadi?', 'Entri stash dibuang tanpa mengembalikan perubahannya', 'Entri stash dikembalikan ke folder kerja lalu dihapus');
      if (/\blist\b/.test(c)) return mk('Isi git stash list adalah…', 'Daftar simpanan sementara, terbaru di stash@{0}', 'Daftar commit yang belum di-push ke GitHub');
      if (/-u\b|--include-untracked/.test(c)) return mk('Kenapa pakai git stash -u?', 'Karena stash biasa tidak ikut menyimpan file yang belum dilacak (untracked)', 'Karena stash biasa tidak bisa dipakai di folder yang belum punya commit');
      return mk('Setelah git stash, perubahanmu ada di mana?', 'Di laci stash; folder kerja jadi bersih', 'Di staging, siap di-commit');
    }
    if (sub === 'log') {
      if (/--graph/.test(c)) return mk('Garis tambahan pada git log --graph menandakan apa?', 'Bentuk percabangan riwayat: commit mana yang menyatu dari branch mana', 'Urutan waktu commit dari yang paling lama ke yang paling baru');
      if (/--all/.test(c)) return mk('git log --all menampilkan…', 'Commit dari semua branch, termasuk yang bukan branch aktif', 'Semua commit yang sudah di-push ke GitHub saja');
      if (/-p\b|--patch/.test(c)) return mk('git log -p menambahkan apa pada tiap commit?', 'Baris kode yang berubah (diff) di commit itu', 'Daftar nama branch yang memuat commit itu');
      if (/-S\s/.test(c)) return mk('git log -S "kata" mencari apa?', 'Commit yang menambah atau menghapus "kata" itu dari kode', 'Commit yang pesannya mengandung kata itu');
      if (/--oneline/.test(c)) return mk('Pada git log --oneline, satu baris berisi…', 'Hash pendek + pesan commit, satu commit per baris', 'Nama branch + jumlah commit di branch itu');
      if (/-n\s*\d+\b|-\d+\b/.test(c)) return mk('Jumlah commit yang ditampilkan git log dibatasi oleh…', 'Opsi -n / -5: hanya beberapa commit terbaru', 'Otomatis: Git menampilkan maksimal 10 commit');
      return mk('Urutan yang dipakai git log adalah…', 'Dari commit terbaru di atas ke commit paling lama di bawah', 'Dari commit pertama di atas ke commit terbaru di bawah');
    }
    if (sub === 'tag') return mk('Tag itu seperti apa?', 'Label penunjuk commit, tidak membuat commit baru', 'Commit khusus bertanda versi');
    if (sub === 'rm') {
      if (/tidak cocok dengan file apa pun|belum di-stage|itu folder, bukan file/i.test(out)) return null;
      if (/(^|\s)-f\b|--force/.test(c)) return null;
      if (/(-r\b|--recursive)/.test(c)) return null;
      if (/--cached/.test(c)) return mk('git rm --cached menghapus file dari Git tapi tidak dari folder kerja. Akibatnya?', 'File tetap ada di folder, tapi jadi untracked — Git berhenti mengawasinya', 'File tetap dilacak Git seperti biasa, cuma namanya diganti');
      return mk('Setelah git rm, penghapusan file itu sudah tersimpan permanen di riwayat?', 'Belum — baru di staging, harus di-commit dulu', 'Sudah — file langsung hilang dari riwayat selamanya');
    }
    if (sub === 'clean') {
      if (/requireForce|Tidak ada file untracked/i.test(out)) return null;
      if (/(^|\s)-[a-zA-Z]*x\b/.test(c)) return null;
      if (/(^|\s)(-n|--dry-run)\b/.test(c)) return mk('git clean -n melakukan apa?', 'Cuma menampilkan file untracked yang akan dihapus (percobaan)', 'Langsung menghapus semua file untracked');
      return mk('git clean -fd menghapus file apa saja?', 'Hanya file untracked — file yang sudah di-commit aman', 'Semua file di folder kerja, termasuk yang sudah di-commit');
    }
    if (sub === 'commit' && /--amend/.test(c)) return mk('git commit --amend mengubah commit terakhir. Yang benar?', 'Isi/pesan diganti, hash-nya ikut berubah', 'Isi diganti tapi hash-nya tetap sama');
    return null;
  }

  function explainFor(raw, res) {
    const out = (res.out || []).map((l) => l.t).join('\n');
    const c = raw.trim().replace(/\s+/g, ' ');
    const M = (re) => re.test(c);
    const head = sim.headCommitId();
    const cid = head || '';
    const conflict = /CONFLICT|sudah ada konflik/i.test(out);
    const err = /^(fatal|error|pemakaian|cd:|cat:|rm:)/im.test(out.split('\n')[0] || '');

    // ---- shell dulu ----
    if (M(/^echo\s/i)) return 'Kamu menulis/menambah isi file di <b>working directory</b>. File ini belum di-commit, jadi masih bisa hilang. Jalankan <code>git add</code> lalu <code>git commit</code> untuk menyimpannya.';
    if (/^cat\b/.test(c)) return 'Isi file apa adanya di working directory sekarang \u2014 bukan versi yang tersimpan di commit.';
    if (/^ls\b/.test(c)) return 'Daftar file yang ada di folder kerjamu saat ini.';
    if (/^cd\b/.test(c)) return err ? 'Folder itu tidak ada di simulator.' : 'Kamu pindah folder kerja. Perhatikan: tiap worktree punya file & staging sendiri, tapi commit-nya sama.';
    if (/^rm\b/.test(c) || /^touch\b/.test(c)) return err ? 'File tidak ditemukan.' : 'Working directory berubah. Perubahan ini belum tercatat di Git sampai kamu commit.';
    if (c === 'clear') return '';

    if (!/^git\b/.test(c)) return '';

    const sub = c.split(' ')[1] || '';

    // ---- git perintah ----
    if (sub === 'init') return 'Mulai dari nol: repo dibuat, ada folder tersembunyi <code>.git</code> yang menyimpan semua riwayat. Belum ada commit apa pun.';
    if (sub === 'status') {
      if (/--ignored/.test(c)) return 'Status ditambah daftar file yang <b>diabaikan</b> <code>.gitignore</code>. Berguna untuk memastikan file rahasia (.env) memang tidak akan pernah ikut ter-commit.';
      return 'Ini "kamera pengawas": menunjukkan apa yang sudah di staging, apa yang belum, dan file baru yang belum dilacak. Aman dijalankan kapan saja.';
    }
    if (sub === 'add') {
      if (/ignored by \.gitignore/i.test(out)) return 'File itu <b>diabaikan</b> <code>.gitignore</code>, jadi <code>git add</code> melewatinya \u2014 memang itu gunanya: file lokal seperti <code>.env</code> atau <code>node_modules/</code> tidak ikut ter-commit. Kalau benar-benar mau memaksa, <code>git add -f &lt;file&gt;</code> (tapi pikir dua kali: rahasia jadi ikut masuk riwayat).';
      if (/(^|\s)-f\b|--force/.test(c)) return 'Dengan <code>-f</code> Git <b>dipaksa</b> memasukkan file yang diabaikan <code>.gitignore</code>. Ini melanggar tujuan .gitignore, jadi hanya untuk keadaan darurat.';
      return 'Perubahan file <b>dipindahkan ke staging area</b> \u2014 daftar calon isi commit berikutnya. Belum tersimpan permanen.';
    }
    if (sub === 'commit') {
      if (/--amend/.test(c)) return 'Commit terakhir <b>ditulis ulang</b> (pesan atau isinya). Karena isinya berubah, nomor hash-nya ikut berubah.';
      return `Snapshot resmi tersimpan di branch sebagai commit <code>${cid}</code>. Titik ini aman: bisa dikembalikan kapan pun lewat <code>git reflog</code>.`;
    }
    if (sub === 'log') {
      if (/--graph/.test(c)) return 'Riwayat ditampilkan sebagai pohon: garis vertikal = branch, garis yang menyatu = merge. Enak untuk melihat commit mana berasal dari branch mana.';
      if (/--all/.test(c)) return 'Commit dari <b>semua branch</b> ikut ditampilkan, bukan cuma branch yang sedang kamu pakai.';
      if (/-p\b|--patch/.test(c)) return 'Tiap commit ditempeli diff-nya: baris apa yang ditambah dan dihapus saat commit itu dibuat.';
      if (/-S\s/.test(c)) return 'Pencarian isi kode: hanya commit yang menambah atau menghapus teks itu yang muncul. Berguna untuk melacak kapan sebuah baris lahir atau hilang.';
      return 'Riwayat commit dari yang terbaru. Perhatikan tanda seperti <code>(HEAD -&gt; main)</code>: itu menunjukkan posisi kamu sekarang.';
    }
    if (sub === 'diff') return /--staged|--cached/.test(c) ? 'Beda antara staging dan commit terakhir \u2014 inilah yang akan masuk kalau kamu commit sekarang.' : 'Beda antara file di folder kerja dan staging \u2014 perubahan yang belum kamu <code>git add</code>.';
    if (sub === 'branch') {
      if (/-d\b/.test(c)) return 'Branch dihapus. Commit-nya tidak hilang, hanya labelnya yang dilepas.';
      if (/^\s*$/.test(c.split(' ').slice(2).join(' '))) return 'Daftar branch lokal. Tanda bintang = branch yang sedang kamu pakai.';
      return 'Branch baru dibuat sebagai <b>penunjuk</b> ke commit tertentu. Membuat branch itu murah \u2014 hanya satu label, bukan copy folder.';
    }
    if (sub === 'switch' || sub === 'checkout') {
      if (conflict) return 'Perintah gagal karena ada konflik yang belum diselesaikan.';
      if (/-c\b|-b\b/.test(c)) return 'Branch baru dibuat <b>lalu langsung kamu pindahi</b>. Semua perubahan berikutnya masuk ke branch ini.';
      if (/detached|terpisah/i.test(out)) return 'Kamu sekarang melihat <b>versi lama</b> tanpa branch (detached HEAD). Kalau mau menyimpan perubahan dari sini, buat branch dulu.';
      return 'HEAD pindah ke branch lain. File di folder kerja ikut menyesuaikan ke versi branch tersebut.';
    }
    if (sub === 'merge') {
      if (conflict) return 'Kedua branch mengubah baris yang sama. Git berhenti dan menandai file dengan <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>. Edit file itu (hapus penandanya), lalu <code>git add</code> dan <code>git commit</code>.';
      if (/--squash/.test(c)) return 'Semua perubahan branch digabung jadi satu tumpukan di staging. Tinggal <code>git commit</code> untuk menjadikannya satu commit rapi.';
      if (/fast-forward/i.test(out)) return 'Gabungan <b>fast-forward</b>: history lurus tanpa commit merge, karena branch kamu belum tertinggal.';
      return 'Merge berhasil: dibuat <b>merge commit</b> dengan dua parent, sehingga kedua riwayat menyatu.';
    }
    if (sub === 'rebase') {
      if (/--abort/.test(c)) return 'Rebase dibatalkan \u2014 branch kembali persis ke posisi sebelum rebase. Tidak ada yang berubah.';
      if (/--continue/.test(c)) return conflict ? 'Masih ada file bertanda konflik yang belum beres.' : 'Lanjut setelah konflik diselesaikan. Commit-nya <b>dibuat ulang</b> di atas branch tujuan, jadi hash-nya baru.';
      if (conflict) return 'Bentrok saat memindahkan commit. Perbaiki file, <code>git add</code>, lalu <code>git rebase --continue</code> (atau <code>--abort</code> untuk batal).';
      if (/-i\b|--interactive/.test(c)) return 'Rebase interaktif: kamu memilih urutan commit, menggabungkan (squash), mengganti pesan, atau membuang commit sebelum dijalankan.';
      return 'Semua commit branch kamu <b>dipindahkan ke atas</b> branch tujuan. Riwayat jadi lurus; nomor hash-nya berubah karena ini commit baru.';
    }
    if (sub === 'cherry-pick') return conflict ? 'Commit itu bentrok dengan isi branch sekarang. Selesaikan filenya, lalu <code>git cherry-pick --continue</code>.' : 'Satu commit dari branch lain <b>disalin</b> ke branch ini. Commit aslinya tetap di tempatnya.';
    if (sub === 'bisect') {
      if (/^\s*git bisect run/.test(c)) return 'Git menjalankan skrip tesmu sendiri di tiap langkah dan membaca kode keluarnya: <code>0</code> = bagus, selain itu = rusak. Kamu tinggal menunggu \u2014 commit perusaknya ditemukan otomatis.';
      if (/^\s*git bisect reset/.test(c)) return 'Pencarian bisect selesai dan HEAD kamu dikembalikan ke branch semula sebelum bisect dimulai.';
      if (/^\s*git bisect start/.test(c)) return 'Pencarian dimulai. Tugasmu: tandai satu commit yang <i>terbukti rusak</i> dan satu yang <i>terbukti bagus</i>, lalu Git mencari titik tengahnya.';
      if (/found|ditemukan|Pertama rusak|commit jahat/i.test(out)) return 'Ketemu! Git menyempitkan pencarian sampai commit terkecil yang membuat bug muncul.';
      return 'Git sedang membagi dua riwayat: kamu memberi tahu "bagus" atau "rusak", dan ruang pencariannya menyusut setengah.';
    }
    if (sub === 'reset') {
      if (/--soft/.test(c)) return 'Branch mundur, tapi perubahannya <b>masih di staging</b>. Cocok untuk mengubah susunan commit terakhir.';
      if (/--hard/.test(c)) return 'Branch, staging, dan folder kerja <b>dikembalikan</b> ke commit itu. Commit yang tadi di depannya hilang dari riwayat \u2014 tapi masih ada di panel Reflog kalau kamu menyesal.';
      return 'Branch mundur ke commit itu, perubahan yang dilepas <b>tetap ada di folder kerja</b> sebagai perubahan belum di-commit.';
    }
    if (sub === 'revert') return 'Cara aman membatalkan: dibuat <b>commit baru</b> yang isinya kebalikan dari commit lama. Riwayat tidak ditulis ulang, jadi aman untuk branch bersama.';
    if (sub === 'stash') {
      if (/\bpop\b/.test(c)) return 'Perubahan yang disimpan tadi dikeluarkan lagi ke folder kerja, dan entrinya <b>dihapus</b> dari daftar stash.';
      if (/\bapply\b/.test(c)) return 'Perubahan dikembalikan ke folder kerja, tapi entri stash-nya <b>tetap disimpan</b> \u2014 jadi bisa dipakai lagi di branch lain.';
      if (/\bdrop\b/.test(c)) return 'Entri stash dibuang tanpa mengembalikan perubahannya. Perubahan itu tidak masuk ke commit mana pun, jadi praktis hilang.';
      if (/\blist\b/.test(c)) return 'Daftar "laci" penyimpanan sementara milikmu, yang paling baru di <code>stash@{0}</code>.';
      return 'Perubahan setengah jadi dimasukkan ke <b>laci</b>, folder kerja kembali bersih. Ambil lagi dengan <code>git stash pop</code>.';
    }
    if (sub === 'rm') {
      if (/itu folder, bukan file/i.test(out)) return 'Git <b>menolak</b> menghapus folder tanpa izin tegas. <code>git rm</code> hanya bekerja untuk satu file; untuk folder kamu harus menulis <code>git rm -r &lt;folder&gt;</code> — dan itu menghapus <i>semua</i> file di dalamnya, dari folder kerja maupun staging. Karena itu Git meminta kamu menyebut <code>-r</code> dulu.';
      if (/tidak cocok dengan file apa pun/i.test(out)) return 'Git tidak menemukan file itu di antara file yang <b>dilacak</b>. Cek namanya (dan path-nya) dengan <code>git status</code> atau <code>ls</code>. Untuk membuang file <i>untracked</i> (yang belum pernah di-commit) pakai <code>git clean -fd</code>, bukan <code>git rm</code>.';
      if (/belum di-stage/i.test(out)) return 'Git <b>menolak</b> menghapus: file itu punya perubahan yang belum disimpan ke staging, dan menghapusnya berarti kehilangan pekerjaan itu. Dua pilihan aman: <code>git add</code> lalu commit dulu, atau paksa dengan <code>git rm -f</code> kalau perubahannya memang mau dibuang.';
      if (/--cached/.test(c)) return 'File <b>dilepas dari Git tapi tetap ada di folder kerja</b>. Sekarang dia jadi untracked — berguna kalau kamu tidak sengaja meng-commit file yang seharusnya diabaikan (mis. <code>.env</code>).';
      if (/(-r\b|--recursive)/.test(c)) return 'Dihapus <b>rekursif</b>: folder itu beserta semua file di dalamnya hilang dari folder kerja <i>dan</i> penghapusannya dicatat di staging. Riwayat lama tetap menyimpan semuanya, jadi masih bisa dilihat lewat <code>git show &lt;commit-lama&gt;</code>.';
      if (/(^|\s)-f\b|--force/.test(c)) return 'Dihapus <b>paksa</b>: <code>-f</code> membuat Git menghapus file itu walau isinya punya perubahan yang belum di-commit. Penghapusannya tetap baru di staging — riwayat lama masih menyimpan versi file itu sampai kamu commit.';
      return 'File dihapus dari folder kerja <b>dan</b> penghapusannya dicatat di staging. Riwayat lama tetap menyimpan file itu — bisa dilihat di <code>git show &lt;commit-lama&gt;</code>. Kalau file itu masih di stage dan belum di-commit, <code>git restore --staged &lt;file&gt;</code> + <code>git restore &lt;file&gt;</code> mengembalikannya.';
    }
    if (sub === 'clean') {
      if (/requireForce/i.test(out)) return 'Git <b>menolak</b> jalan: tanpa <code>-f</code> perintah ini dianggap berbahaya, dan memang benar — file untracked tidak ada di riwayat, jadi sekali dihapus tidak ada reflog yang bisa mengembalikannya. Lihat dulu daftarnya dengan <code>git clean -n</code>, baru jalankan <code>git clean -fd</code> kalau sudah yakin.';
      if (/Tidak ada file untracked/i.test(out)) return 'Tidak ada file untracked di folder kerja — semuanya sudah dilacak Git, jadi <code>git clean</code> tidak ada yang perlu disapu.';
      if (/(^|\s)-[a-zA-Z]*X\b/.test(c)) return 'Perhatikan huruf besarnya: <code>-X</code> justru <b>kebalikan</b> \u2014 hanya file yang diabaikan <code>.gitignore</code> yang disapu, file untracked biasa dibiarkan. Berguna untuk membuang artefak build/log yang menumpuk.';
      if (/(^|\s)-[a-zA-Z]*x\b/.test(c)) return 'Dengan <code>-x</code> Git menyapu juga file yang <b>diabaikan</b> <code>.gitignore</code> — file yang memang tidak pernah masuk Git. Hati-hati: file lokal berharga (mis. <code>.env</code>) biasanya bersembunyi di situ. Biasakan <code>git clean -ndx</code> dulu untuk melihat daftarnya sebelum menghapus.';
      if (/(^|\s)(-n|--dry-run)\b/.test(c)) return 'Mode percobaan: tidak ada yang dihapus, hanya file untracked yang <i>akan</i> dihapus yang ditampilkan. Biasakan lihat dulu sebelum pakai <code>-fd</code>.';
      return 'Menyapu bersih file <b>untracked</b> (yang belum pernah masuk Git). File yang sudah di-commit tidak tersentuh, jadi <code>git clean -fd</code> tidak bisa membatalkan perubahan yang belum kamu simpan ke Git — di sini tidak ada reflog untuk menyelamatkannya.';
    }
    if (sub === 'tag') return /^\s*git tag\s*$/.test(c) ? 'Daftar penanda rilis yang ada.' : /-d\b/.test(c) ? 'Tag dihapus (lokal saja).' : 'Penanda rilis dipasang di sebuah commit. Enaknya: bisa dijadikan patokan "versi 1.0.0" tanpa memo hash. Kirim ke GitHub dengan <code>git push --tags</code>.';
    if (sub === 'blame') return 'Setiap baris file diberi pemilik: commit terakhir yang mengubahnya, penulisnya, dan kapan. Paling berguna saat mencari "siapa dan kenapa baris ini ditulis".';
    if (sub === 'remote') return 'Alamat GitHub disimpan dengan nama <code>origin</code>, supaya kamu bisa menulis <code>git push</code> tanpa URL panjang.';
    if (sub === 'push') {
      if (/--force-with-lease/.test(c)) return 'Push paksa versi <b>aman</b>: hanya menimpa kalau branch di GitHub belum diubah orang lain sejak kamu terakhir mengambilnya. Kalau ada yang mendorong duluan, push-nya ditolak \u2014 jadi tidak ada kerjaan mereka yang hilang.';
      if (/--force|-f\b/.test(c)) return 'Push paksa: commit di GitHub <b>diganti</b> versi lokalmu, termasuk riwayat yang sudah kamu tulis ulang (rebase atau amend). Kalau ada orang lain yang sudah memakai commit lama itu, kerjaan mereka hilang. Untuk branch bersama, pakai <code>--force-with-lease</code>.';
      if (/--delete|:\s*[\w.-]+$/.test(c)) return 'Branch di GitHub dihapus. Commit lokalmu tetap ada \u2014 yang hilang hanya label branch di remote.';
      if (/--tags/.test(c)) return 'Tag dikirim ke GitHub \u2014 push biasa tidak mengirim tag.';
      if (/-u\b|--set-upstream/.test(c)) return 'Commit dikirim ke GitHub <b>dan</b> branch lokal diikat ke branch remote. Setelah ini cukup <code>git push</code> tanpa argumen.';
      return 'Commit lokal diunggah ke GitHub. Setelah ini orang lain bisa melihat dan mengambilnya.';
    }
    if (sub === 'pull') return 'Mengambil commit baru dari GitHub lalu menggabungkannya ke branch lokal. Kalau tidak ada yang baru, hasilnya "Already up to date".';
    if (sub === 'fetch') return 'Git hanya <b>melihat</b> apa yang baru di GitHub, tanpa mengubah file kerjamu. Aman.';
    if (sub === 'clone') return 'Repo GitHub disalin lengkap ke komputermu: semua commit, semua branch, semua riwayat. Git tetap, tidak di-download ulang.';
    if (sub === 'reflog') return 'Catatan semua posisi HEAD dari waktu ke waktu. Commit yang "hilang" karena reset masih tercatat di sini dan bisa dibalikkan.';
    if (sub === 'show') return 'Isi satu commit secara detail: pesan, penulis, dan file apa saja yang berubah.';
    if (sub === 'worktree') return /remove|prune/.test(c)
      ? 'Worktree dilepas. Foldernya sudah tidak dipakai; branch dan commit-nya tetap aman di repo.'
      : /add/.test(c)
        ? 'Folder kedua dibuat untuk branch lain: bisa buka hotfix tanpa mengusik folder yang sedang kamu pakai. Commit-nya tetap satu repo yang sama.'
        : 'Satu repo, banyak folder. Worktree membiarkanmu membuka dua branch sekaligus (mis. hotfix) tanpa menyentuh folder utama; tiap folder punya staging sendiri tapi berbagi riwayat commit.';
    if (sub === 'submodule') return /update/.test(c)
      ? 'Isi folder submodule disamakan dengan commit yang dipin repo ini \u2014 bukan commit terbaru. Inilah yang perlu dijalankan setelah <code>git clone</code> atau <code>git pull</code> kalau foldernya kosong.'
      : /add/.test(c)
        ? 'Repo lain didaftarkan sebagai submodule dan <b>dipin ke satu commit</b>, supaya proyekmu tidak ikut berubah begitu repo itu diperbarui.'
        : /status/.test(c)
          ? 'Cek apakah folder submodule berisi commit yang sesuai dengan pin di repo ini.'
          : 'Repo lain dititipkan di dalam repo ini dan dipin ke satu commit. Seperti memakai library versi tertentu.';
    if (sub === 'restore') return /--staged/.test(c)
      ? 'File dikeluarkan dari staging (kebalikan <code>git add</code>). Perubahan di folder kerjamu tidak ikut hilang.'
      : 'Perubahan file dibuang dan diganti versi dari commit terakhir. Kalau perubahannya belum pernah di-commit, ini tidak bisa dikembalikan.';
    if (sub === 'check-ignore') {
      if (/-v|--verbose/.test(c)) return /tidak ada yang cocok/i.test(out)
        ? 'Tidak ada pola <code>.gitignore</code> yang cocok \u2014 file itu <b>tidak</b> diabaikan, jadi <code>git add</code> akan memasukkannya.'
        : 'Dengan <code>-v</code> Git menyebut <b>baris mana</b> yang menggugurkan file itu: <code>&lt;file&gt;:&lt;baris&gt;:&lt;pola&gt;</code>. Awalan <code>!</code> pada pola berarti pengecualian (file justru lolos). Ini cara tercepat menjawab "kenapa file ini tidak muncul di <code>git status</code>?".';
      return /tidak ada yang cocok/i.test(out)
        ? 'File itu <b>tidak</b> diabaikan \u2014 <code>git add</code> akan memasukkannya ke staging.'
        : 'File itu cocok dengan salah satu pola di <code>.gitignore</code>, jadi Git melewatinya saat <code>git add .</code>. Cocokkan baris polanya kalau kamu heran kenapa file itu tidak muncul di daftar status.';
    }
    if (sub === 'help') return 'Daftar perintah yang didukung simulator ini.';
    return '';
  }

  /* ---------- panel isi repo ---------- */
  function renderRepoInfo() {
    const box = $('#repoInfo');
    if (!sim.initialized) {
      box.innerHTML = '<div class="repo-col"><div class="none">Belum ada repository. Jalankan <code>git init</code> untuk mulai.</div></div>';
      renderReflog();
      return;
    }
    const head = sim.headTree();
    const files = [...new Set([...Object.keys(head), ...Object.keys(sim.index), ...Object.keys(sim.workdir)])].sort();
    const conflicts = sim.merging ? sim.merging.conflicts : [];
    const row = (f) => {
      const ih = Object.prototype.hasOwnProperty.call(head, f);
      const ii = Object.prototype.hasOwnProperty.call(sim.index, f);
      const iw = Object.prototype.hasOwnProperty.call(sim.workdir, f);
      let clsW = '', clsS = '';
      if (conflicts.includes(f)) clsW = 'conflict';
      else if (iw && !ii && !ih) clsW = (sim.isIgnored && sim.isIgnored(f)) ? 'ignored' : 'untracked';
      else if ((ii && !ih) || (ii && ih && sim.index[f] !== head[f])) clsS = 'staged';
      else if (iw && ii && sim.workdir[f] !== sim.index[f]) clsW = 'mod';
      else if (!iw && (ii || ih)) clsW = 'mod';
      return { f, clsW, clsS, iw, ii, ih };
    };
    const rows = files.map(row);
    const branch = sim.branchName() || 'HEAD terpisah';
    box.innerHTML = `
      <div class="repo-branch">branch aktif: ${branch} · ${sim.commitCount()} commit · ${sim.stash.length} stash${sim.rebasing ? ' · <b style="color:#fbbf24">REBASE BERJALAN</b>' : ''}${sim.wts && sim.wts.length > 1 ? ' · ' + sim.wts.length + ' worktree' : ''}${sim.submodules && Object.keys(sim.submodules).length ? ' · ' + Object.keys(sim.submodules).length + ' submodule' : ''}${sim.tags && Object.keys(sim.tags).length ? ' · ' + Object.keys(sim.tags).length + ' tag' : ''}</div>
      <div class="repo-cols">
        <div class="repo-col"><h5>Working Dir</h5>
          ${rows.filter((r) => r.iw).map((r) => `<div class="f ${r.clsW}">${r.f}</div>`).join('') || '<div class="none">(kosong)</div>'}
        </div>
        <div class="repo-col"><h5>Staging</h5>
          ${rows.filter((r) => r.ii).map((r) => `<div class="f ${r.clsS}">${r.f}</div>`).join('') || '<div class="none">(kosong)</div>'}
        </div>
        <div class="repo-col"><h5>Commit terakhir</h5>
          ${rows.filter((r) => r.ih).map((r) => `<div class="f">${r.f}</div>`).join('') || '<div class="none">(belum ada)</div>'}
        </div>
      </div>`;
    renderReflog();
  }

  function escapeHtml(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderReflog() {
    const box = $('#reflogList');
    const cnt = $('#reflogCount');
    if (!box) return;
    if (!sim.initialized || !sim.reflog || !sim.reflog.length) {
      box.innerHTML = '<div class="none">Belum ada riwayat. Setiap commit / pindah branch akan tercatat di sini.</div>';
      if (cnt) cnt.textContent = '';
      return;
    }
    const items = sim.reflog.slice(0, 8);
    if (cnt) cnt.textContent = sim.reflog.length + ' langkah';
    box.innerHTML = items.map((e, i) => {
      const c = sim.commits[e.id];
      const msg = c ? c.message : '(commit tidak ada)';
      const cur = i === 0;
      return `<button class="rf${cur ? ' cur' : ''}" data-id="${e.id}" title="Klik: siapkan git reset --hard ${e.id}">
        <span class="rf-id">${e.id}</span>
        <span class="rf-msg">${escapeHtml(msg)}</span>
        <span class="rf-when">${cur ? 'sekarang' : 'HEAD@' + '{' + i + '}'}</span>
      </button>`;
    }).join('');
    box.querySelectorAll('.rf').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const inp = $('#termIn');
        if (inp) {
          inp.value = `git reset --hard ${id}`;
          inp.focus();
          inp.setSelectionRange(inp.value.length, inp.value.length);
        }
        print(`Klik baris ${id} \u2192 perintah sudah disiapkan di kotak input. Tekan Enter untuk kembali ke posisi itu.`, 'dim');
      });
    });
  }

  /* ---------- misi ---------- */
  const MISSIONS = [
    {
      label: 'Inisialisasi repo & buat commit pertama',
      hint: 'git init → echo "halo" > README.md → git add . → git commit -m "first commit"',
      check: (s) => Object.keys(s.commits).length >= 1,
    },
    {
      label: 'Buat branch baru lalu pindah ke sana',
      hint: 'git switch -c fitur',
      check: (s, h) => !!s.branches.fitur && h.some((c) => /^git (switch\s+-c|checkout\s+-b)\s+fitur/.test(c)),
    },
    {
      label: 'Commit perubahan di branch fitur',
      hint: 'echo "isi baru" > app.js → git add . → git commit -m "feat: app"',
      check: (s) => Object.values(s.commits).some((c) => c.branch === 'fitur'),
    },
    {
      label: 'Gabungkan fitur ke main (fast-forward)',
      hint: 'git switch main → git merge fitur',
      check: (s) => s.branchName() === 'main' && s.branches.fitur && s.branches.main && s.ancestors(s.branches.main).has(s.branches.fitur),
    },
    {
      label: 'Selesaikan satu merge conflict',
      hint: 'tekan tombol "Mulai skenario konflik" di bawah, lalu edit file → git add → git commit',
      check: (s) => Object.values(s.commits).some((c) => c.parents.length > 1) && !s.merging,
      actionLabel: 'Mulai skenario konflik',
      actionFn: () => runConflictScenario(),
    },
    {
      label: 'Rebase: pindahkan commit ke ujung main',
      hint: 'tekan "Mulai skenario rebase" → git rebase main',
      check: (s) => s.rebaseUsed && !s.rebasing,
      actionLabel: 'Mulai skenario rebase',
      actionFn: () => runRebaseScenario(),
    },
    {
      label: 'Squash: 3 commit berantakan jadi 1',
      hint: 'tekan "Mulai skenario squash" → git rebase -i HEAD~3 → pilih squash → Terapkan',
      check: (s) => s.squashUsed && !s.rebasing,
      actionLabel: 'Mulai skenario squash',
      actionFn: () => runSquashScenario(),
    },
    {
      label: 'Coba satu perintah "undo"',
      hint: 'git restore <file> · git reset --hard HEAD~1 · git revert HEAD · git stash',
      check: (s, h) => h.some((c) => /^git (restore|reset|revert|stash)\b/.test(c)),
    },
    {
      label: 'Kirim pekerjaanmu ke GitHub',
      hint: 'git remote add origin https://github.com/user/repo.git → git push -u origin main',
      check: (s) => !!s.remoteBranches.main && s.remoteBranches.main === s.branches.main,
    },
    {
      label: 'Cherry-pick: salin satu commit ke branch lain',
      hint: 'tekan "Mulai skenario cherry-pick" → git log --oneline fitur → git cherry-pick <id>',
      check: (s) => s.cherryUsed,
      actionLabel: 'Mulai skenario cherry-pick',
      actionFn: () => runCherryPickScenario(),
    },
    {
      label: 'Tag rilis: tandai versi yang kamu kirim ke klien',
      hint: 'tekan "Mulai skenario rilis" \u2192 git tag -a v1.0.0 -m "rilis 1.0.0" \u2192 git push --tags',
      check: (s) => s.tagUsed,
      actionLabel: 'Mulai skenario rilis',
      actionFn: () => runTagScenario(),
    },
    {
      label: 'Reflog: kembalikan commit yang terhapus',
      hint: 'tekan "Mulai skenario reflog" \u2192 klik baris reflog (atau git reset --hard <id>) sampai commit "hilang" kembali',
      check: (s) => !!reflogLost && !!s.branches.main && s.ancestors(s.branches.main).has(reflogLost),
      actionLabel: 'Mulai skenario reflog',
      actionFn: () => runReflogScenario(),
    },
    {
      label: 'Blame: cari siapa yang menulis baris itu',
      hint: 'tekan "Mulai skenario rilis" \u2192 git blame app.js',
      check: (s, h) => h.some((c) => /^git blame\b/.test(c)),
      actionLabel: 'Mulai skenario rilis',
      actionFn: () => runTagScenario(),
    },
    {
      label: 'Bisect: temukan commit yang membuat bug',
      hint: 'tekan "Mulai skenario bisect" → git bisect start → git bisect bad → git bisect good <id> → jawab sampai ketemu',
      check: (s) => !!s.bisectFound,
      actionLabel: 'Mulai skenario bisect',
      actionFn: () => runBisectScenario(),
    },
    {
      label: 'Worktree: dua branch aktif di dua folder sekaligus',
      hint: 'tekan "Mulai skenario worktree" \u2192 git worktree add -b hotfix ../perbaikan main \u2192 cd ../perbaikan \u2192 commit \u2192 cd ../proyek',
      check: (s) => s.wtUsed,
      actionLabel: 'Mulai skenario worktree',
      actionFn: () => runWorktreeScenario(),
    },
    {
      label: 'Submodule: titipkan repo lain di dalam proyekmu',
      hint: 'tekan "Mulai skenario submodule" \u2192 git submodule add <url> libs/ui-kit \u2192 git commit -m "..."',
      check: (s) => s.submoduleUsed,
      actionLabel: 'Mulai skenario submodule',
      actionFn: () => runSubmoduleScenario(),
    },
    {
      label: 'Keluarkan file rahasia dari Git tanpa menghapusnya (git rm --cached)',
      hint: 'echo "API_KEY=rahasia" > .env \u2192 git add .env \u2192 git commit -m "salah masuk" \u2192 git rm --cached .env \u2192 git commit -m "lupakan .env"',
      check: (s, h) => h.some((c) => /^git rm\s+--cached\b/.test(c)) && '.env' in s.workdir && !('.env' in s.index),
    },
    {
      label: 'Sapu file untracked dengan git clean',
      hint: 'echo "sampah" > coretan.txt \u2192 git clean -n (lihat dulu) \u2192 git clean -fd',
      check: (s, h) => h.some((c) => /^git clean\s+-[a-zA-Z]*f/.test(c))
        && Object.keys(s.workdir).every((f) => f in s.index),
    },
    {
      label: 'Cegah file rahasia ikut ter-commit dengan .gitignore',
      hint: 'echo ".env" > .gitignore \u2192 echo "API_KEY=rahasia" > .env \u2192 git add . \u2192 git commit -m "..." \u2192 lalu cek: git status --ignored',
      check: (s) => ('.gitignore' in s.workdir) && ('.env' in s.workdir) && !('.env' in s.index)
        && s.isIgnored && s.isIgnored('.env') && s.commitCount() > 0,
    },
  ];

  let missionsExpanded = false;
  function renderMissions() {
    const box = $('#missions');
    const doneCount = MISSIONS.filter((m) => m.check(sim, history)).length;
    $('#missionCounter').textContent = `${doneCount}/${MISSIONS.length}`;
    const bar = $('#missionBar');
    if (bar) bar.style.width = `${Math.round((doneCount / MISSIONS.length) * 100)}%`;
    box.innerHTML = '';
    let currentSeen = false;
    let learnedBefore = 0;
    MISSIONS.forEach((m, mi) => {
      const done = m.check(sim, history);
      if (done && !progress.missionsDone.includes(mi)) {
        progress.missionsDone.push(mi);
        saveProgress();
      }
      const everDone = !done && progress.missionsDone.includes(mi);
      if (everDone) learnedBefore++;
      const isCurrent = !done && !currentSeen;
      if (isCurrent) currentSeen = true;
      const d = document.createElement('div');
      d.className = 'mission' + (done ? ' done' : isCurrent ? ' current' : '') + (everDone ? ' ever' : '');
      d.innerHTML = `<div class="box"></div><div><span>${m.label}</span><span class="hint">${m.hint}</span></div>`;
      if (everDone) {
        const tag = document.createElement('span');
        tag.className = 'ever-tag';
        tag.textContent = '✓ pernah selesai';
        d.querySelector('div:last-child').appendChild(tag);
      }
      if (m.actionFn && !done) {
        const b = document.createElement('button');
        b.className = 'btn tiny';
        b.textContent = m.actionLabel;
        b.style.marginTop = '6px';
        b.addEventListener('click', () => { showTab('simulator'); m.actionFn(); });
        d.querySelector('div:last-child').appendChild(b);
      }
      box.appendChild(d);
    });
    const allDone = doneCount === MISSIONS.length;
    box.classList.toggle('collapsed', !missionsExpanded && !allDone);
    const toggle = $('#missionToggle');
    if (toggle) {
      toggle.hidden = allDone;
      toggle.textContent = missionsExpanded
        ? 'Ringkas daftar misi ▴'
        : `Lihat semua misi (${MISSIONS.length}) ▾`;
      toggle.setAttribute('aria-expanded', missionsExpanded ? 'true' : 'false');
    }
    const note = $('#missionEver');
    if (note) {
      note.textContent = learnedBefore ? `${learnedBefore} misi lain pernah kamu selesaikan di sesi sebelumnya.` : '';
      note.hidden = !learnedBefore;
    }
  }
  const missionToggle = $('#missionToggle');
  if (missionToggle) {
    missionToggle.addEventListener('click', () => {
      missionsExpanded = !missionsExpanded;
      renderMissions();
    });
  }

  const URLP = new URLSearchParams(location.search);
  const FAST = URLP.get('fast') === '1';

  async function runScript(cmds, delay) {
    if (busy) return;
    busy = true;
    inScript = true;
    for (const c of cmds) {
      if (!FAST) {
        termIn.value = '';
        for (let i = 0; i < c.length; i++) {
          termIn.value += c[i];
          await wait(14);
        }
        await wait(120);
        termIn.value = '';
      }
      exec(c);
      if (!FAST) await wait(delay || 420);
    }
    inScript = false;
    busy = false;
  }

  // Skenario konflik: buat dua branch yang mengubah baris sama
  async function runConflictScenario() {
    setBackLink('conflict');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('— Skenario konflik dimulai. Perhatikan: dua branch mengubah baris yang sama. —', 'warn');
    await runScript([
      'git init',
      'echo "versi 1" > app.js',
      'git add .',
      'git commit -m "base: app.js versi 1"',
      'git switch -c fitur',
      'echo "versi fitur" > app.js',
      'git commit -am "feat: ubah app.js"',
      'git switch main',
      'echo "versi main" > app.js',
      'git commit -am "fix: ubah app.js di main"',
      'git merge fitur',
    ], 340);
    print('', '');
    print('Sekarang giliranmu:', 'warn');
    print('  1) cat app.js                  → lihat penanda konflik', 'dim');
    print('  2) echo "versi gabungan" > app.js   → tulis versi final', 'dim');
    print('  3) git add app.js              → tandai sudah beres', 'dim');
    print('  4) git commit -m "merge fitur" → selesaikan merge', 'dim');
  }

  // Skenario rebase: fitur tertinggal dari main
  async function runRebaseScenario() {
    setBackLink('rebase');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('— Skenario rebase: branch fitur tertinggal, sementara main sudah maju. —', 'warn');
    await runScript([
      'git init',
      'echo "baris dasar" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
      'git switch -c fitur',
      'echo "halaman A" > fitur-a.js',
      'git add .',
      'git commit -m "feat: halaman A"',
      'echo "halaman B" > fitur-b.js',
      'git add .',
      'git commit -m "feat: halaman B"',
      'git switch main',
      'echo "perbaikan mendesak" > fix.js',
      'git add .',
      'git commit -m "fix: hotfix di main"',
      'git switch fitur',
    ], 320);
    print('', '');
    print('Graf sekarang bercabang. Bandingkan dua cara menyatukannya:', 'warn');
    print('  A) git switch main && git merge fitur   → muncul merge commit (2 parent)', 'dim');
    print('  B) git rebase main                       → riwayat jadi garis lurus, id commit berubah', 'dim');
    print('Coba opsi B sekarang:  git rebase main', 'title');
  }

  // Skenario squash: 3 commit berantakan
  async function runSquashScenario() {
    setBackLink('squash');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('— Skenario squash: tiga commit kecil yang sebenarnya satu pekerjaan. —', 'warn');
    await runScript([
      'git init',
      'echo "isi awal" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
      'git switch -c fitur',
      'echo "fitur" > fitur.js',
      'git add .',
      'git commit -m "wip: coba 1"',
      'echo "lanjut" >> fitur.js',
      'git add .',
      'git commit -m "wip: coba 2"',
      'echo "rapikan" >> fitur.js',
      'git add .',
      'git commit -m "wip: typo fix"',
    ], 300);
    print('', '');
    print('Tiga commit wip terlalu berisik untuk di-merge. Kita gabungkan jadi satu:', 'warn');
    print('Jalankan:  git rebase -i HEAD~3   → panel editor muncul → set 2 baris terakhir ke squash → Terapkan', 'title');
  }

  // Skenario cherry-pick
  async function runCherryPickScenario() {
    setBackLink('cherry');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario cherry-pick: satu perbaikan di branch fitur mau dipakai sekarang di main. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "app utama" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
      'git switch -c fitur',
      'echo "fitur A" > fitur-a.js',
      'git add .',
      'git commit -m "feat: fitur A"',
      'echo "perbaikan penting" > fix.js',
      'git add .',
      'git commit -m "fix: perbaikan penting"',
      'echo "fitur B" > fitur-b.js',
      'git add .',
      'git commit -m "feat: fitur B"',
      'git switch main',
    ], 290);
    print('', '');
    print('Branch fitur belum siap di-merge, tapi perbaikan itu perlu sekarang juga.', 'warn');
    print('Ambil SATU commit saja tanpa ikut fitur lain:', 'dim');
    print('  git log --oneline fitur            \u2192 lihat daftar commit & id-nya', 'title');
    print('  git cherry-pick <id-commit-fix>    \u2192 salin commit itu ke main', 'title');
  }

  // Skenario stash
  async function runStashScenario() {
    setBackLink('stash');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario stash: kerjaan setengah jadi, tapi harus pindah branch sekarang juga. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "app utama" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
      'echo "isi baru" >> app.js',
      'echo "warna baru" >> style.css',
      'git status',
    ], 290);
    print('', '');
    print('Ada bug mendesak di branch lain, tapi dua file ini belum siap di-commit.', 'warn');
    print('Simpan dulu ke "laci", folder kerja jadi bersih:', 'dim');
    print('  git stash                 \u2192 simpan perubahan, folder kerja bersih', 'title');
    print('  git switch -c hotfix      \u2192 pindah branch dengan aman', 'title');
    print('  git stash list            \u2192 lihat isi laci', 'title');
    print('  git stash pop             \u2192 ambil lagi perubahannya', 'title');
  }

  // Skenario bisect
  async function runBisectScenario() {
    setBackLink('bisect');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario bisect: aplikasi jalan baik, lalu rusak di suatu commit. Cari commit penyebabnya. \u2014', 'warn');
    const steps = ['fitur keranjang', 'fitur diskon', 'update kurir', 'refactor hitung total (bug masuk)',
      'tambah halaman profil', 'ganti warna tombol', 'tambah iklan', 'perbaiki typo'];
    const script = ['git init', 'echo "langkah 1" > app.js', 'git add .', 'git commit -m "base: app.js"'];
    steps.forEach((msg, i) => {
      script.push(`echo "langkah ${i + 2}" >> app.js`, 'git add .', `git commit -m "${msg}"`);
    });
    await runScript(script, 170);
    print('', '');
    print('8 commit, satu di antaranya bikin aplikasi rusak. Nggak perlu checkout manual satu per satu:', 'warn');
    print('  git bisect start', 'title');
    print('  git bisect bad                    \u2192 commit terakhir = rusak', 'title');
    print('  git bisect good <id-commit-awal>  \u2192 commit pertama = aman', 'title');
    print('  lalu jawab tiap tebakan dengan  git bisect good  /  git bisect bad', 'title');
    print('  selesai: git bisect reset', 'dim');
  }

  // Skenario worktree
  async function runWorktreeScenario() {
    setBackLink(null);
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario worktree: kamu sedang mengerjakan fitur, tapi main perlu perbaikan SEKARANG. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "app utama" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
      'git switch -c fitur',
      'echo "fitur setengah jadi" > fitur.js',
      'git add .',
      'git commit -m "feat: mulai fitur"',
    ], 250);
    print('', '');
    print('Tanpa membuang pekerjaan di folder ini, buka folder KEDUA untuk branch lain:', 'warn');
    print('  git worktree add -b hotfix ../perbaikan main   \u2192 folder baru, branch baru', 'title');
    print('  cd ../perbaikan                                \u2192 pindah folder', 'title');
    print('  git add . && git commit -m "fix: perbaikan bug"', 'title');
    print('  cd ../proyek && git worktree remove ../perbaikan', 'title');
    print('Satu repo, dua folder, dua branch aktif bersamaan. Coba juga: git worktree list, pwd, ls', 'dim');
    print('Catatan: branch yang sudah terbuka di satu folder tidak bisa dibuka di folder lain (git akan menolak).', 'dim');
  }

  // Skenario submodule
  async function runSubmoduleScenario() {
    setBackLink(null);
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario submodule: proyekmu butuh library UI milik repo lain. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "app utama" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
    ], 250);
    print('', '');
    print('Jangan copy-paste isi repo itu ke sini. Titipkan sebagai submodule:', 'warn');
    print('  git submodule add https://github.com/user/ui-kit.git libs/ui-kit', 'title');
    print('  git commit -m "chore: tambah submodule ui-kit"', 'title');
    print('  git submodule status', 'title');
    print('  git submodule update --init   \u2192 isi foldernya (setelah clone / pindah branch)', 'title');
    print('Repo kamu hanya mencatat .gitmodules + satu commit yang dipin \u2014 bukan seluruh isi repo itu.', 'dim');
  }

  // Skenario reflog: commit "hilang" setelah reset --hard
  let reflogLost = null;

  async function runReflogScenario() {
    setBackLink(null);
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    reflogLost = null;
    print('\u2014 Skenario reflog: kamu baru saja kehilangan satu commit karena reset --hard. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "fitur A" > app.js',
      'git add .',
      'git commit -m "feat: fitur A"',
      'echo "fitur B" >> app.js',
      'git add .',
      'git commit -m "feat: fitur B"',
      'echo "fitur C" >> app.js',
      'git add .',
      'git commit -m "feat: fitur C"',
      'git reset --hard HEAD~1',
    ], 230);
    reflogLost = Object.keys(sim.commits).find((id) => sim.commits[id].message === 'feat: fitur C') || null;
    print('', '');
    print('Commit "feat: fitur C" hilang dari branch, TAPI masih tersimpan di Git.', 'warn');
    print('Cara menemukannya kembali:', 'warn');
    print('  git reflog                 \u2192 lihat semua posisi HEAD', 'title');
    print('  git reset --hard <id>      \u2192 balik ke posisi itu', 'title');
    print('Kamu juga bisa KLIK baris di panel "Reflog" di sebelah kanan \u2014 perintahnya langsung disiapkan.', 'dim');
  }

  // Skenario rm / clean: tiga file, tiga nasib
  async function runRmCleanScenario() {
    setBackLink('rmclean');
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario rm/clean: satu file dilacak, satu untracked, satu diabaikan .gitignore. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "*.log" > .gitignore',
      'echo ".env" >> .gitignore',
      'echo "kode utama" > app.js',
      'git add .',
      'git commit -m "base: app.js + .gitignore"',
      'echo "API_KEY=rahasia" > .env',
      'echo "coretan" > coretan.txt',
      'echo "log" > debug.log',
      'git status --ignored',
    ], 290);
    print('', '');
    print('Lihat: .env, coretan.txt, debug.log TIDAK muncul di status biasa \u2014 semuanya untracked/diabaikan.', 'dim');
    print('Coba perintah berikut satu per satu:', 'warn');
    print('  git rm app.js             \u2192 hapus file yang dilacak (masuk staging sebagai deleted)', 'title');
    print('  git rm --cached .env      \u2192 lepas dari Git, filenya tetap di folder', 'title');
    print('  git check-ignore -v .env  \u2192 lihat baris .gitignore yang mengabaikannya', 'title');
    print('  git clean -n              \u2192 lihat dulu apa yang akan dihapus', 'title');
    print('  git clean -fd             \u2192 sapu untracked (yang diabaikan tetap aman)', 'title');
    print('  git clean -fdX            \u2192 sapu HANYA yang diabaikan .gitignore', 'title');
  }

  // Skenario rilis (tag) + blame
  async function runTagScenario() {
    setBackLink(null);
    sim.reset();
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    print('\u2014 Skenario rilis: aplikasi sudah dipakai klien. Tandai versinya supaya bisa dilacak. \u2014', 'warn');
    await runScript([
      'git init',
      'echo "function main() {}" > app.js',
      'git add .',
      'git commit -m "base: app.js"',
      'echo "function login() {}" >> app.js',
      'git add .',
      'git commit -m "feat: tambah login"',
      'echo "function bayar() {}" >> app.js',
      'git add .',
      'git commit -m "feat: tambah pembayaran"',
      'git remote add origin https://github.com/user/toko-app.git',
      'git push -u origin main',
    ], 230);
    print('', '');
    print('Versi hari ini dikirim ke klien. Pasang penanda (tag):', 'warn');
    print('  git tag -a v1.0.0 -m "rilis pertama"', 'title');
    print('  git push --tags        \u2192 push biasa TIDAK mengirim tag', 'title');
    print('  git tag                \u2192 daftar tag', 'title');
    print('  git checkout v1.0.0    \u2192 lihat kode versi itu (detached HEAD)', 'title');
    print('  git switch -c rilis v1.0.0  \u2192 bikin branch dari tag', 'title');
    print('', '');
    print('Mau tahu siapa penulis tiap baris app.js? Coba:', 'warn');
    print('  git blame app.js      \u2192 commit, author, lalu isi barisnya', 'title');
  }

  /* ---------- modal rebase interaktif ---------- */
  const rebaseModal = $('#rebaseModal');
  const rebaseRows = $('#rebaseRows');
  let rebaseLastFocus = null;

  function closeRebaseModal() {
    rebaseModal.classList.remove('open');
    if (rebaseLastFocus && rebaseLastFocus.focus) rebaseLastFocus.focus();
    rebaseLastFocus = null;
  }

  function openRebaseModal() {
    const req = sim.interactiveRequest;
    if (!req) return;
    rebaseLastFocus = document.activeElement;
    rebaseRows.innerHTML = '';
    req.commits.forEach((id, i) => {
      const c = sim.commits[id];
      const row = document.createElement('div');
      row.className = 'rebase-row';
      row.dataset.id = id;
      row.innerHTML = `
        <div class="r-msg"><span class="r-id">${id}</span> ${c.message}</div>
        <select>
          <option value="pick">pick</option>
          <option value="squash">squash</option>
          <option value="reword">reword</option>
          <option value="drop">drop</option>
        </select>
        <input class="r-new" placeholder="pesan baru untuk commit ini">`;
      const sel = row.querySelector('select');
      const inp = row.querySelector('input');
      sel.addEventListener('change', () => {
        sel.className = sel.value;
        inp.classList.toggle('show', sel.value === 'reword');
        if (sel.value === 'reword') { inp.focus(); inp.value = inp.value || c.message; }
      });
      if (i === 0) sel.disabled = true; // commit pertama tidak boleh squash ke atas
      rebaseRows.appendChild(row);
    });
    rebaseModal.classList.add('open');
    const first = rebaseRows.querySelector('select:not(:disabled)') || rebaseModal.querySelector('.modal-card');
    if (first) setTimeout(() => first.focus(), 30);
  }

  function cancelRebaseModal() {
    sim.interactiveRequest = null;
    closeRebaseModal();
    print('Rebase interaktif dibatalkan.', 'dim');
  }

  $('#rebaseCancel').addEventListener('click', cancelRebaseModal);
  rebaseModal.addEventListener('click', (e) => { if (e.target === rebaseModal) cancelRebaseModal(); });
  rebaseModal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cancelRebaseModal(); return; }
    if (e.key !== 'Tab') return;
    const focusables = Array.from(rebaseModal.querySelectorAll('select:not(:disabled), input:not(:disabled), button:not(:disabled)'))
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  $('#rebaseApply').addEventListener('click', () => {
    const rows = Array.from(rebaseRows.querySelectorAll('.rebase-row'));
    const plan = rows.map((r) => {
      const sel = r.querySelector('select');
      const inp = r.querySelector('input');
      return {
        id: r.dataset.id,
        action: sel.disabled ? 'pick' : sel.value,
        message: (sel.value === 'reword' && inp.value.trim()) ? inp.value.trim() : null,
      };
    });
    print('', '');
    print('~/proyek $ (menerapkan rebase interaktif)', 'echo');
    const log = sim.applyInteractive(plan);
    log.forEach((l) => print(l, 'ok'));
    print('✓ Rencana rebase diterapkan. Perhatikan grafnya: urutan & id commit berubah, jumlah commit berkurang.', 'ok');
    closeRebaseModal();
    refresh();
  });

  $('#resetBtn').addEventListener('click', () => {
    sim.reset();
    history.length = 0;
    termOut.innerHTML = '';
    window.GitGraph.reset(graphEl);
    print('Simulator di-reset. Mulai lagi dari git init 😉', 'dim');
    refresh();
  });

  $('#demoBtn').addEventListener('click', async () => {
    sim.reset();
    history.length = 0;
    window.GitGraph.reset(graphEl);
    termOut.innerHTML = '';
    await runScript([
      'git init',
      'echo "halo git" > README.md',
      'git status',
      'git add README.md',
      'git commit -m "first commit"',
      'git switch -c fitur',
      'echo "halo dari fitur" > app.js',
      'git add .',
      'git commit -m "feat: tambah app.js"',
      'git switch main',
      'git merge fitur',
      'git remote add origin https://github.com/user/demo.git',
      'git push -u origin main',
      'git log --oneline',
    ], 380);
    print('', '');
    print('✓ Selesai. Sekarang coba sendiri misinya di panel "Misi Terpandu".', 'ok');
  });

  /* boot */
  print('Selamat datang di simulator Git 🎉', 'ok');
  print('Semua perintah di sini persis seperti Git asli — hanya berjalan di browser kamu.', 'dim');
  print('Mulai dengan:  git init', 'warn');
  refresh();

  /* ---------------------------------------------------------
     4. ANIMASI ALUR PULL REQUEST
  --------------------------------------------------------- */
  const prSteps = $$('.pr-step');
  let prTimer = null;
  $('#playFlow').addEventListener('click', async () => {
    if (prTimer) { clearInterval(prTimer); prTimer = null; }
    prSteps.forEach((s) => s.classList.remove('on', 'done'));
    await wait(60);
    let i = 0;
    prTimer = setInterval(() => {
      prSteps.forEach((s, idx) => {
        s.classList.toggle('on', idx === i);
        s.classList.toggle('done', idx < i);
      });
      i++;
      if (i > prSteps.length) {
        clearInterval(prTimer);
        prTimer = null;
        prSteps.forEach((s) => { s.classList.remove('on'); s.classList.add('done'); });
      }
    }, 900);
  });

  /* ---------------------------------------------------------
     5. CHEATSHEET
  --------------------------------------------------------- */
  const CHEATS = [
    ['Memulai proyek', [
      ['git init', 'Bikin repository baru di folder saat ini'],
      ['git clone <url>', 'Menyalin repo dari GitHub ke komputermu'],
      ['git status', 'Lihat file apa yang berubah / belum di-commit'],
    ]],
    ['Menyimpan perubahan', [
      ['git add <file>', 'Masukkan file ke staging area'],
      ['git add .', 'Masukkan SEMUA perubahan ke staging area'],
      ['git commit -m "pesan"', 'Simpan snapshot permanen dari staging'],
      ['git commit --amend', 'Perbaiki commit terakhir (pesan atau isinya)'],
    ]],
    ['Melihat riwayat', [
      ['git log --oneline', 'Daftar commit singkat'],
      ['git log --oneline --graph --all', 'Lihat semua branch dalam bentuk graf'],
      ['git log -p', 'Riwayat lengkap dengan isi perubahannya'],
      ['git log --oneline -5', '5 commit terakhir saja'],
      ['git diff', 'Perubahan yang belum di-stage'],
      ['git diff --staged', 'Perubahan yang sudah di-stage tapi belum commit'],
      ['git show <hash>', 'Isi detail satu commit'],
    ]],
    ['Tag & blame', [
      ['git tag v1.0.0', 'Tandai commit sekarang sebagai rilis (tag ringan)'],
      ['git tag -a v1.0.0 -m "rilis 1.0.0"', 'Tag beranotasi: ada pesan & tanggal'],
      ['git tag', 'Lihat daftar tag'],
      ['git tag -d v1.0.0', 'Hapus tag (lokal)'],
      ['git push --tags', 'Kirim tag ke GitHub (push biasa tidak mengirim tag)'],
      ['git checkout v1.0.0', 'Lihat isi repo pada versi rilis itu (detached HEAD)'],
      ['git switch -c rilis v1.0.0', 'Bikin branch baru dari sebuah tag'],
      ['git blame <file>', 'Lihat siapa terakhir mengubah tiap baris file'],
    ]],
    ['Worktree & submodule', [
      ['git worktree add -b hotfix ../perbaikan main', 'Buka branch lain di folder terpisah, tanpa mengganggu folder ini'],
      ['git worktree add ../perbaikan fitur', 'Buka branch yang sudah ada di folder baru'],
      ['git worktree list', 'Lihat semua folder kerja dan branch-nya'],
      ['git worktree remove ../perbaikan', 'Tutup folder kerja itu (branch-nya tetap ada)'],
      ['cd ../perbaikan', 'Pindah folder kerja (di simulator)'],
      ['git submodule add <url> libs/ui-kit', 'Titipkan repo lain sebagai submodule'],
      ['git submodule status', 'Lihat commit yang dipin (tanda - = belum di-init)'],
      ['git submodule update --init', 'Isi/segarkan isi folder submodule'],
    ]],
    ['Cherry-pick & bisect', [
      ['git cherry-pick <id>', 'Ambil satu commit dari branch lain ke branch sekarang'],
      ['git cherry-pick --continue', 'Lanjut setelah menyelesaikan konflik cherry-pick'],
      ['git cherry-pick --abort', 'Batalkan cherry-pick yang sedang berjalan'],
      ['git bisect start', 'Mulai pencarian commit penyebab bug'],
      ['git bisect bad / good', 'Tandai commit sekarang: rusak atau aman'],
      ['git bisect reset', 'Selesai bisect, HEAD balik ke branch semula'],
      ['git log --oneline <branch>', 'Lihat daftar commit pada branch lain'],
    ]],
    ['Rebase & squash', [
      ['git rebase main', 'Pindahkan commit branch kamu ke ujung main — histori lurus'],
      ['git rebase -i HEAD~3', 'Editor interaktif: pick / squash / reword / drop'],
      ['git rebase --continue', 'Lanjut setelah memperbaiki konflik saat rebase'],
      ['git rebase --abort', 'Batalkan rebase, branch kembali ke posisi semula'],
      ['git merge --squash fitur', 'Gabungkan semua perubahan fitur jadi satu commit (belum di-commit)'],
      ['git commit --amend', 'Perbaiki pesan / isi commit terakhir'],
      ['git diff main...fitur', 'Lihat beda commit antara main dan fitur'],
      ['git diff main fitur', 'Bentuk lain: bandingkan dua commit/branch'],
    ]],
    ['Branch & merge', [
      ['git branch', 'Daftar branch lokal'],
      ['git switch -c <nama>', 'Buat branch baru lalu pindah ke sana'],
      ['git switch <nama>', 'Pindah branch'],
      ['git merge <branch>', 'Gabungkan branch lain ke branch aktif'],
      ['git branch -d <nama>', 'Hapus branch yang sudah di-merge (ditolak bila belum)'],
      ['git branch -D <nama>', 'Hapus paksa walau belum di-merge (mis. setelah squash)'],
    ]],
    ['Membatalkan (undo)', [
      ['git restore <file>', 'Buang perubahan di file, kembali ke versi terakhir'],
      ['git restore --staged <file>', 'Keluarkan file dari staging (isinya tidak hilang)'],
      ['git reset --hard HEAD~1', 'Hapus commit terakhir beserta perubahannya (hati-hati!)'],
      ['git reset --soft HEAD~1', 'Batalkan commit terakhir, perubahannya tetap di staging'],
      ['git revert <hash>', 'Buat commit baru yang membalik commit lama (aman untuk branch bersama)'],
      ['git stash', 'Simpan perubahan sementara, working dir jadi bersih'],
      ['git stash pop', 'Ambil kembali perubahan yang di-stash'],
      ['git rm <file>', 'Hapus file dari folder kerja + catat penghapusannya di staging'],
      ['git rm --cached <file>', 'Lepas file dari Git tapi biarkan di folder (jadi untracked)'],
      ['git clean -n', 'Lihat dulu file untracked mana yang akan dihapus'],
      ['git clean -fd', 'Sapu bersih file untracked (tidak bisa dibatalkan)'],
      ['git clean -fdx', 'Ikut menyapu file yang diabaikan .gitignore — hati-hati .env!'],
      ['git status --ignored', 'Lihat file mana yang diabaikan .gitignore'],
      ['git check-ignore -v <file>', 'Sebutkan baris .gitignore yang membuat file itu diabaikan'],
      ['git clean -fdX', 'Sapu HANYA file yang diabaikan .gitignore (kebalikan -x)'],
      ['git add -f <file>', 'Paksa memasukkan file yang diabaikan (hindari kalau berisi rahasia)'],
    ]],
    ['Remote & GitHub', [
      ['git remote add origin <url>', 'Hubungkan repo lokal ke repo GitHub'],
      ['git remote -v', 'Lihat remote yang tersambung'],
      ['git push -u origin main', 'Kirim branch ke GitHub + set upstream'],
      ['git pull', 'Ambil & gabungkan perubahan terbaru dari remote'],
      ['git pull --rebase', 'Tarik dulu, lalu pindahkan commit lokalmu ke atasnya (histori lurus)'],
      ['git fetch', 'Ambil info terbaru saja tanpa mengubah file lokal'],
      ['git push --force-with-lease', 'Timpa riwayat remote dengan aman (hanya untuk branch sendiri)'],
    ]],
    ['Lain-lain', [
      ['git reflog', 'Catatan semua posisi HEAD — penyelamat commit "hilang"'],
      ['git config --global user.name "Nama"', 'Atur identitas penulis commit'],
      ['git config --global user.email "email@x.com"', 'Atur email penulis commit'],
      ['git log --oneline -5', '5 commit terakhir'],
    ]],
  ];

  const cheatList = $('#cheatList');
  const cheatCount = $('#cheatCount');
  const cheatCats = $('#cheatCats');
  let cheatCat = 'Semua';
  let toastTimer = null;
  function showToast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 1900);
  }
  function copyText(text) {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch (e) { /* diabaikan */ }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(fallback);
    } else fallback();
  }
  function renderCheatCats() {
    if (!cheatCats) return;
    const cats = ['Semua', ...CHEATS.map(([c]) => c)];
    cheatCats.innerHTML = cats.map((c) =>
      `<button type="button" class="cat-chip${c === cheatCat ? ' on' : ''}" data-cat="${escapeHtml(c)}" aria-pressed="${c === cheatCat}">${escapeHtml(c)}</button>`
    ).join('');
    cheatCats.classList.toggle('scrollable', cheatCats.scrollWidth > cheatCats.clientWidth + 2);
  }
  function renderCheats(filter) {
    const q = (filter || '').trim().toLowerCase();
    cheatList.innerHTML = '';
    let shown = 0;
    CHEATS.forEach(([cat, rows]) => {
      if (cheatCat !== 'Semua' && cat !== cheatCat) return;
      const match = rows.filter(([c, d]) => !q || c.toLowerCase().includes(q) || d.toLowerCase().includes(q));
      if (!match.length) return;
      shown += match.length;
      const h = document.createElement('div');
      h.className = 'cheat-cat';
      h.textContent = cat;
      cheatList.appendChild(h);
      match.forEach(([c, d]) => {
        const r = document.createElement('button');
        r.type = 'button';
        r.className = 'cheat-row';
        r.title = 'Klik untuk menyalin perintah';
        r.innerHTML = `<code>${escapeHtml(c)}</code><span class="cheat-desc">${escapeHtml(d)}</span><span class="cheat-copy" aria-hidden="true">salin</span>`;
        r.addEventListener('click', () => {
          copyText(c);
          r.classList.add('copied');
          const label = r.querySelector('.cheat-copy');
          if (label) label.textContent = '✓ tersalin';
          showToast(`Perintah disalin: ${c}`);
          clearTimeout(r._t);
          r._t = setTimeout(() => {
            r.classList.remove('copied');
            if (label) label.textContent = 'salin';
          }, 1400);
        });
        cheatList.appendChild(r);
      });
    });
    if (cheatCount) cheatCount.textContent = shown ? `${shown} perintah` : '';
    if (!shown) {
      cheatList.innerHTML = '<div class="cheat-empty"><b>Tidak ada perintah yang cocok.</b>' +
        '<span>Coba kata lain, atau <button type="button" class="link-btn" id="cheatReset">tampilkan semua perintah</button>.</span></div>';
      const rst = $('#cheatReset');
      if (rst) rst.addEventListener('click', () => {
        cheatCat = 'Semua';
        const s = $('#cheatSearch');
        if (s) { s.value = ''; s.focus(); }
        renderCheatCats();
        renderCheats('');
      });
    }
  }
  if (cheatCats) {
    cheatCats.addEventListener('click', (e) => {
      const b = e.target.closest('.cat-chip');
      if (!b) return;
      cheatCat = b.dataset.cat;
      renderCheatCats();
      renderCheats($('#cheatSearch').value);
    });
  }
  renderCheatCats();
  renderCheats('');
  $('#cheatSearch').addEventListener('input', (e) => renderCheats(e.target.value));
  // tekan "/" di tab Cheatsheet untuk fokus ke kotak cari
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    const tab = document.getElementById('cheatsheet');
    if (!tab || !tab.classList.contains('active')) return;
    e.preventDefault();
    const s = $('#cheatSearch');
    if (s) s.focus();
  });

  /* ---------------------------------------------------------
     6. KUIS
  --------------------------------------------------------- */
  const QUIZ = [
    {
      q: 'Kamu baru mengubah 3 file dan ingin menyimpannya sebagai satu commit. Urutan perintah yang benar?',
      o: ['git commit -m "x" lalu git add .', 'git add . lalu git commit -m "x"', 'git push lalu git commit', 'git save lalu git push'],
      a: 1,
      e: 'Commit hanya membungkus apa yang ada di staging area. Jadi staging dulu (git add), baru commit.',
    },
    {
      q: 'Apa beda Git dan GitHub?',
      o: ['Git adalah program di komputermu, GitHub adalah layanan online untuk menyimpan repo', 'Git untuk Windows, GitHub untuk Mac', 'Git untuk gambar, GitHub untuk kode', 'Tidak ada bedanya'],
      a: 0,
      e: 'Git = alat/versi kontrol (offline). GitHub = hosting repo + kolaborasi (online).',
    },
    {
      q: 'File baru belum pernah masuk commit. Statusnya di git status adalah…',
      o: ['staged', 'untracked', 'committed', 'ignored'],
      a: 1,
      e: 'File baru yang belum pernah di-add disebut untracked. Setelah git add, statusnya jadi staged.',
    },
    {
      q: 'Kamu sudah commit tapi belum push. Apakah orang lain sudah bisa melihat kodemu di GitHub?',
      o: ['Ya, commit langsung tersinkron', 'Tidak, commit hanya ada di komputermu', 'Ya, kalau repo-nya public', 'Hanya kalau sudah di-merge'],
      a: 1,
      e: 'Commit terjadi di lokal. Data baru naik ke GitHub setelah git push.',
    },
    {
      q: 'Perintah untuk membuat branch baru sekaligus pindah ke situ?',
      o: ['git branch baru', 'git switch -c baru', 'git merge baru', 'git checkout main'],
      a: 1,
      e: 'git switch -c nama  (atau versi lama: git checkout -b nama) membuat sekaligus berpindah ke branch itu.',
    },
    {
      q: 'git merge menghasilkan "CONFLICT". Apa yang harus kamu lakukan?',
      o: ['Hapus repo lalu clone ulang', 'Edit file, hapus penanda <<<<<<< ======= >>>>>>>, lalu git add dan git commit', 'git push --force', 'Tunggu sampai hilang sendiri'],
      a: 1,
      e: 'Konflik berarti Git butuh keputusanmu di baris yang sama diubah dua sisi. Pilih isi final, buang penandanya, tahankan dengan git add, lalu commit.',
    },
    {
      q: 'Kamu belum commit, tapi harus pindah branch untuk urusan mendesak. Paling aman?',
      o: ['git reset --hard', 'git stash', 'git merge', 'git clone'],
      a: 1,
      e: 'git stash menyimpan perubahanmu sementara, dan git stash pop mengembalikannya nanti.',
    },
    {
      q: 'Commit mana yang aman untuk branch yang dipakai bersama tim?',
      o: ['git reset --hard', 'git revert', 'git push --force', 'keduanya sama'],
      a: 1,
      e: 'reset menghapus histori (berbahaya kalau sudah dibagikan). revert membuat commit BARU yang membalik perubahan — histori tetap utuh.',
    },
    {
      q: 'Apa fungsi .gitignore?',
      o: ['Menghapus file dari komputer', 'Mencegah file tertentu ikut di-commit Git', 'Mengabaikan error Git', 'Menyembunyikan repo di GitHub'],
      a: 1,
      e: 'Isi .gitignore (mis. node_modules/, .env) membuat Git melewati file itu — penting supaya secret tidak pernah ter-commit.',
    },
    {
      q: 'Sudah git push, lalu kamu edit file dan commit lagi. Apa yang perlu dilakukan supaya GitHub ter-update?',
      o: ['git push lagi', 'git add lagi saja', 'git clone', 'Tidak perlu apa-apa, otomatis'],
      a: 0,
      e: 'Setelah sekali push dengan -u, cukup git push untuk mengirim commit berikutnya di branch yang sama.',
    },
  ];

  const quizList = $('#quizList');
  const quizBar = $('#quizBar');
  const quizSummary = $('#quizSummary');
  let answered = 0, correct = 0;

  function updateQuizProgress() {
    if (quizBar) quizBar.style.width = `${Math.round((answered / QUIZ.length) * 100)}%`;
    if (!quizSummary) return;
    if (answered < QUIZ.length) {
      quizSummary.textContent = answered ? `${QUIZ.length - answered} soal lagi.` : '';
      quizSummary.className = 'quiz-summary';
      return;
    }
    const pct = Math.round((correct / QUIZ.length) * 100);
    const msg = pct === 100 ? 'Sempurna — semua benar!' : pct >= 80 ? 'Mantap, pemahamanmu sudah kuat.'
      : pct >= 60 ? 'Lumayan. Baca ulang bagian yang masih salah, lalu coba lagi.'
      : 'Belum apa-apa — baca tab Konsep sebentar, lalu ulangi kuisnya.';
    quizSummary.textContent = `Selesai: ${correct}/${QUIZ.length} benar (${pct}%). ${msg}`;
    quizSummary.className = 'quiz-summary done';
  }

  function renderQuiz(restore) {
    answered = 0; correct = 0;
    quizList.innerHTML = '';
    $('#quizScore').textContent = 'skor: 0 / 10';
    updateQuizProgress();
    QUIZ.forEach((item, i) => {
      const card = document.createElement('div');
      card.className = 'q-card';
      card.innerHTML = `<h4>${i + 1}. ${item.q}</h4>`;
      const box = document.createElement('div');
      box.className = 'q-opts';
      const explain = document.createElement('div');
      explain.className = 'q-explain';
      explain.textContent = item.e;

      /* kunci satu kartu + catat jawabannya; dipakai juga saat memulihkan progres */
      const lock = (idx, remember) => {
        if (card.dataset.locked) return;
        card.dataset.locked = '1';
        box.querySelectorAll('button').forEach((x, xi) => {
          x.disabled = true;
          if (xi === item.a) x.classList.add('correct');
        });
        if (idx !== item.a) box.children[idx].classList.add('wrong');
        else correct++;
        answered++;
        explain.classList.add('show');
        $('#quizScore').textContent = `skor: ${correct} / ${answered} (dari ${QUIZ.length} soal)`;
        updateQuizProgress();
        if (remember) {
          progress.quizPicks[i] = idx;
          saveProgress();
        }
      };

      item.o.forEach((opt, idx) => {
        const b = document.createElement('button');
        b.className = 'q-opt';
        b.textContent = opt;
        b.addEventListener('click', () => lock(idx, true));
        box.appendChild(b);
      });
      card.appendChild(box);
      card.appendChild(explain);
      quizList.appendChild(card);

      if (restore && progress.quizPicks[i] != null) {
        const pick = Number(progress.quizPicks[i]);
        if (pick >= 0 && pick < item.o.length) lock(pick, false);
      }
    });
  }
  renderQuiz(true);
  setExplainHead();   // tampilkan skor mini-kuis tersimpan walau belum ada perintah baru
  $('#quizReset').addEventListener('click', () => {
    progress.quizPicks = {};
    saveProgress();
    renderQuiz(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* hapus semua jejak: tab terakhir, jawaban kuis, skor mini-kuis, misi */
  const progressReset = $('#progressReset');
  if (progressReset) {
    progressReset.addEventListener('click', () => {
      resetProgress();
      applyTheme(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
      renderQuiz(false);
      refresh();
      setExplainHead();
      progressReset.textContent = '✓ progres tersimpan dihapus';
      progressReset.disabled = true;
      setTimeout(() => {
        progressReset.disabled = false;
        progressReset.textContent = '↺ hapus progres tersimpan';
      }, 1800);
    });
  }

  /* ekspor progres: unduh berkas JSON berisi apa yang tersimpan di localStorage */
  const progressExport = $('#progressExport');
  if (progressExport) {
    progressExport.addEventListener('click', () => {
      const payload = {
        app: 'belajar-git',
        version: 1,
        exportedAt: new Date().toISOString(),
        progress,
      };
      let blob;
      try {
        blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      } catch (e) {
        progressExport.textContent = '✗ browser tidak mendukung unduhan';
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'git-belajar-progres.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      const doneMisi = progress.missionsDone ? progress.missionsDone.length : 0;
      progressExport.textContent = `✓ terunduh · ${progress.quizRight}/${progress.quizTotal} benar · ${doneMisi} misi`;
      setTimeout(() => { progressExport.textContent = '⬇ ekspor progres (JSON)'; }, 2600);
      print(`Progres diekspor: ${progress.quizRight}/${progress.quizTotal} jawaban mini-kuis benar, ${doneMisi} misi pernah selesai.`, 'dim');
    });
  }

  /* dev helper: index.html?tab=simulator&auto=demo&fast=1 */
  /* ---------------------------------------------------------
     WORKFLOW TAB: toggle solo/tim + pemeriksa penamaan
  --------------------------------------------------------- */
  const wfSeg = $('#wfSeg');
  if (wfSeg) {
    wfSeg.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => {
      wfSeg.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('on', x === b));
      $$('.wf-panel').forEach((p) => p.classList.toggle('active', p.dataset.wf === b.dataset.wf));
      ensureFlow(b.dataset.wf); // animasi dibangun saat panelnya benar-benar tampil
      if (b.dataset.wf === 'team') ensureFlow('conflict');
      if (window.__flowRedraw) setTimeout(window.__flowRedraw, 30);
      subNavs.forEach((s) => s.spy(true));
    }));
  }

  /* ---------- animasi alur kerja (js/flow.js) ---------- */
  const flowDone = { solo: false, team: false, duel: false, conflict: false, squash: false, bisect: false, stash: false, cherry: false, rmclean: false };
  function ensureFlow(which) {
    if (which === 'conflict' && !flowDone.conflict && window.renderFlowConflict && $('#flowConflict')) {
      flowDone.conflict = true;
      window.renderFlowConflict($('#flowConflict'));
    }
    if (which === 'squash' && !flowDone.squash && window.renderFlowSquash && $('#flowSquash')) {
      flowDone.squash = true;
      window.renderFlowSquash($('#flowSquash'));
    }
    if (which === 'bisect' && !flowDone.bisect && window.renderFlowBisect && $('#flowBisect')) {
      flowDone.bisect = true;
      window.renderFlowBisect($('#flowBisect'));
    }
    if (which === 'stash' && !flowDone.stash && window.renderFlowStash && $('#flowStash')) {
      flowDone.stash = true;
      window.renderFlowStash($('#flowStash'));
    }
    if (which === 'cherry' && !flowDone.cherry && window.renderFlowCherry && $('#flowCherry')) {
      flowDone.cherry = true;
      window.renderFlowCherry($('#flowCherry'));
    }
    if (which === 'rmclean' && !flowDone.rmclean && window.renderFlowRmClean && $('#flowRm')) {
      flowDone.rmclean = true;
      window.renderFlowRmClean($('#flowRm'));
    }
    if (which === 'duel' && !flowDone.duel && window.renderFlowDuel && $('#flowDuel')) {
      flowDone.duel = true;
      window.renderFlowDuel($('#flowDuel'));
    }
    if (which === 'solo' && !flowDone.solo && window.renderFlowSolo && $('#flowSolo')) {
      flowDone.solo = true;
      window.renderFlowSolo($('#flowSolo'));
    }
    if (which === 'team' && !flowDone.team && window.renderFlowTeam && $('#flowTeam')) {
      flowDone.team = true;
      window.renderFlowTeam($('#flowTeam'));
    }
  }
  window.flowEnsure = ensureFlow;

  /* ---------------------------------------------------------
     TAUTAN BALIK: simulator -> animasi terkait
  --------------------------------------------------------- */
  const BACK_LINKS = {
    stash: { tab: 'konsep', anchor: 'flowStash', label: 'animasi git stash' },
    cherry: { tab: 'konsep', anchor: 'flowCherry', label: 'animasi git cherry-pick' },
    bisect: { tab: 'konsep', anchor: 'flowBisect', label: 'animasi git bisect' },
    rebase: { tab: 'konsep', anchor: 'flowDuel', label: 'animasi merge vs rebase' },
    conflict: { tab: 'workflow', anchor: 'flowConflict', label: 'animasi konflik merge', wf: 'team' },
    squash: { tab: 'github', anchor: 'flowSquash', label: 'animasi rebase -i / squash' },
    rmclean: { tab: 'konsep', anchor: 'flowRm', label: 'animasi git rm / git clean' },
  };

  function setBackLink(id) {
    const el = $('#backAnim');
    const info = BACK_LINKS[id];
    if (!el) return;
    if (!info) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = `<button class="back-btn" data-back="${id}">↖ balik ke ${info.label}</button>`;
    el.querySelector('button').addEventListener('click', () => {
      showTab(info.tab);
      if (info.wf) {
        const b = document.querySelector(`#wfSeg .seg-btn[data-wf="${info.wf}"]`);
        if (b) b.click();
      }
      if (window.flowEnsure) {
        const w = info.anchor === 'flowDuel' ? 'duel' : info.anchor === 'flowStash' ? 'stash'
          : info.anchor === 'flowCherry' ? 'cherry' : info.anchor === 'flowBisect' ? 'bisect'
          : info.anchor === 'flowConflict' ? 'conflict' : info.anchor === 'flowRm' ? 'rmclean' : 'squash';
        setTimeout(() => window.flowEnsure(w), 0);
      }
      setTimeout(() => {
        const t = document.getElementById(info.anchor);
        if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (t) { t.classList.add('back-flash'); setTimeout(() => t.classList.remove('back-flash'), 1400); }
      }, 380);
    });
  }
  window.simBackLink = setBackLink;

  /* ---------------------------------------------------------
     PETA CEPAT: animasi -> simulator
  --------------------------------------------------------- */
  const SIM_MAP = [
    { id: 'demo', icon: '🚀', t: 'Demo dasar', d: 'init → add → commit → branch → merge', run: () => $('#demoBtn').click() },
    { id: 'stash', icon: '🍶', t: 'git stash', d: 'simpan perubahan setengah jadi ke “laci”', run: () => runStashScenario() },
    { id: 'cherry', icon: '🍒', t: 'git cherry-pick', d: 'salin satu commit dari branch lain', run: () => runCherryPickScenario() },
    { id: 'bisect', icon: '🪲', t: 'git bisect', d: 'cari commit perusak dengan 3 tes', run: () => runBisectScenario() },
    { id: 'conflict', icon: '⚔️', t: 'Konflik merge', d: 'penanda konflik dan cara menyelesaikannya', run: () => runConflictScenario() },
    { id: 'rebase', icon: '📏', t: 'git rebase', d: 'riwayat lurus di atas main', run: async () => { await runRebaseScenario(); exec('git rebase main'); } },
    { id: 'squash', icon: '🧹', t: 'rebase -i / squash', d: '3 commit digabung jadi 1', run: async () => { await runSquashScenario(); exec('git rebase -i HEAD~3'); } },
    { id: 'worktree', icon: '🌳', t: 'git worktree', d: 'dua folder kerja untuk satu repo', run: () => runWorktreeScenario() },
    { id: 'reflog', icon: '🧯', t: 'git reflog', d: 'menyelamatkan commit yang “hilang”', run: () => runReflogScenario() },
    { id: 'tag', icon: '🏷️', t: 'git tag', d: 'menandai rilis v1.0', run: () => runTagScenario() },
    { id: 'submodule', icon: '📦', t: 'git submodule', d: 'repo di dalam repo', run: () => runSubmoduleScenario() },
    { id: 'rmclean', icon: '🧹', t: 'git rm / git clean', d: 'buang file: dilacak, untracked, diabaikan', run: () => runRmCleanScenario() },
  ];

  const simMapEl = $('#simMap');
  if (simMapEl) {
    simMapEl.innerHTML = SIM_MAP.map((m) => `
      <button class="map-card" data-sim="${m.id}">
        <span class="map-ico">${m.icon}</span>
        <span class="map-body">
          <span class="map-title">${m.t}</span>
          <span class="map-desc">${m.d}</span>
        </span>
        <span class="map-go">coba →</span>
      </button>`).join('');

    simMapEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.map-card');
      if (!btn) return;
      const item = SIM_MAP.find((m) => m.id === btn.dataset.sim);
      if (!item) return;
      showTab('simulator');
      const term = $('#term');
      if (term) setTimeout(() => term.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
      setTimeout(() => item.run(), 420);
    });
  }

  const chkBranch = $('#chkBranch');
  const chkCommit = $('#chkCommit');
  const chkOut = $('#chkOut');
  const BRANCH_RE = /^(feat|fix|hotfix|chore|docs|refactor|test|perf|style|build|ci)\/([a-z0-9._-]+)$/;
  const COMMIT_RE = /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9._-]+\))?!?: .{3,}$/;

  function checkNaming() {
    if (!chkOut) return;
    const b = (chkBranch.value || '').trim();
    const c = (chkCommit.value || '').trim();
    if (!b && !c) { chkOut.textContent = 'Ketik lalu tekan Enter.'; return; }
    const lines = [];
    if (b) {
      lines.push(BRANCH_RE.test(b)
        ? `<span class="ok">✓ branch "${b}" sesuai pola tipe/deskripsi</span>`
        : `<span class="bad">✗ branch "${b}" belum sesuai pola</span> — contoh: feat/login-google, fix/123-bayar-gagal`);
    }
    if (c) {
      if (COMMIT_RE.test(c)) lines.push(`<span class="ok">✓ pesan commit "${c}" sesuai Conventional Commits</span>`);
      else if (c.length > 72) lines.push(`<span class="bad">✗ pesan terlalu panjang (${c.length} karakter, usahakan &lt; 72)</span>`);
      else lines.push(`<span class="bad">✗ belum sesuai Conventional Commits</span> — contoh: feat: tambah login Google`);
    }
    chkOut.innerHTML = lines.join('<br>');
  }
  if (chkBranch && chkCommit) {
    [chkBranch, chkCommit].forEach((el) => {
      el.addEventListener('input', checkNaming);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') checkNaming(); });
    });
  }

  if (URLP.get('tab')) showTab(URLP.get('tab'));
  else if (progress.tab) showTab(progress.tab);   // lanjutkan tab terakhir
  if (URLP.get('wf')) {
    const b = document.querySelector(`#wfSeg .seg-btn[data-wf="${URLP.get('wf')}"]`);
    if (b) b.click();
  }
  if (URLP.get('scroll')) {
    const delay = Number(URLP.get('scrollms') || 900);
    setTimeout(() => {
      const t = document.getElementById(URLP.get('scroll'));
      if (t) t.scrollIntoView({ block: 'start' });
    }, delay);
  }
  if (URLP.get('auto') === 'demo') setTimeout(() => $('#demoBtn').click(), 60);
  if (URLP.get('auto') === 'conflict') setTimeout(() => runConflictScenario(), 60);
  if (URLP.get('auto') === 'stash') setTimeout(() => runStashScenario(), 60);
  if (URLP.get('auto') === 'cherry') setTimeout(() => runCherryPickScenario(), 60);
  if (URLP.get('auto') === 'bisect') setTimeout(() => runBisectScenario(), 60);
  if (URLP.get('auto') === 'worktree') setTimeout(() => runWorktreeScenario(), 60);
  if (URLP.get('auto') === 'submodule') setTimeout(() => runSubmoduleScenario(), 60);
  if (URLP.get('auto') === 'tag') setTimeout(() => runTagScenario(), 60);
  if (URLP.get('auto') === 'reflog') setTimeout(() => runReflogScenario(), 60);
  if (URLP.get('auto') === 'rmclean') setTimeout(() => runRmCleanScenario(), 60);
  if (URLP.get('auto') === 'rebase') setTimeout(async () => { await runRebaseScenario(); exec('git rebase main'); }, 60);
  if (URLP.get('auto') === 'squash') setTimeout(async () => {
    await runSquashScenario();
    exec('git rebase -i HEAD~3');
    if (URLP.get('apply') === '1') {
      const sels = Array.from(rebaseRows.querySelectorAll('select'));
      sels.forEach((s, i) => { if (i > 0) { s.value = 'squash'; s.dispatchEvent(new Event('change')); } });
      $('#rebaseApply').click();
    }
  }, 60);
})();
