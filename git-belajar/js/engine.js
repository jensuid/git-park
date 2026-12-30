/* =========================================================
   GitSim — simulator Git mini di browser (tanpa server)
   Mendukung: init, status, add, commit, log, diff, branch,
   switch/checkout, merge (ff + 3-way + konflik), restore,
   reset, revert, stash, remote, push, pull, clone, reflog
   ========================================================= */
(function () {
  'use strict';

  function tokenize(line) {
    const out = [];
    let cur = '';
    let q = null;
    let has = false;
    for (const ch of line) {
      if (q) {
        if (ch === q) q = null;
        else cur += ch;
      } else if (ch === '"' || ch === "'") {
        q = ch; has = true;
      } else if (/\s/.test(ch)) {
        if (cur || has) { out.push(cur); cur = ''; has = false; }
      } else cur += ch;
    }
    if (cur || has) out.push(cur);
    return out;
  }

  const CONFLICT_MARK = /^(<{7}|={7}$|>{7})/m;

  class GitSim {
    constructor() { this.reset(); }

    reset() {
      this.initialized = false;
      this.workdir = {};        // Working Directory
      this.index = {};          // Staging Area
      this.commits = {};        // Object database
      this.branches = {};       // nama branch -> commit id
      this.head = { type: 'branch', name: 'main' };
      this.stash = [];
      this.merging = null;
      this.remoteAdded = false;
      this.remoteUrl = '';
      this.remoteBranches = {};
      this.time = 0;
      this.user = { name: 'kamu', email: 'kamu@contoh.dev' };
      this.upstream = null;
      this.rebasing = null;
      this.interactiveRequest = null;
      this.rebaseUsed = false;
      this.squashUsed = false;
      this.cherry = null;
      this.cherryUsed = false;
      this.bisect = null;
      this.bisectFound = null;
      // worktree: daftar direktori kerja yang berbagi repo yang sama
      this.wts = [{ path: '/home/kamu/proyek', main: true, state: { workdir: {}, index: {}, head: { type: 'branch', name: 'main' } } }];
      this.wtCurrent = 0;
      this.wtUsed = false;
      // submodule: repo lain yang dititipkan di dalam folder repo ini
      this.submodules = {};
      this.submoduleUsed = false;
      // tag: penanda rilis
      this.tags = {};
      this.remoteTags = {};
      this.tagUsed = false;
      this.blameUsed = false;
      // reflog: catatan perpindahan HEAD
      this.reflog = [];
      this.reflogUsed = false;
    }

    /* ---------- worktree helpers ---------- */
    currentPath() { return this.wts[this.wtCurrent].path; }

    normPath(base, target) {
      const parts = target.startsWith('/') ? [] : base.split('/').filter(Boolean);
      for (const seg of String(target).split('/')) {
        if (seg === '' || seg === '.') continue;
        if (seg === '..') parts.pop();
        else parts.push(seg);
      }
      return '/' + parts.join('/');
    }

    saveWtState() {
      const w = this.wts[this.wtCurrent];
      w.state = { workdir: this.workdir, index: this.index, head: this.head };
    }

    gotoWorktree(i) {
      this.saveWtState();
      this.wtCurrent = i;
      const w = this.wts[i];
      this.workdir = w.state.workdir;
      this.index = w.state.index;
      this.head = w.state.head;
    }

    wtOfBranch(name) {
      for (let i = 0; i < this.wts.length; i++) {
        const w = this.wts[i];
        const h = i === this.wtCurrent ? this.head : w.state.head;
        if (h && h.type === 'branch' && h.name === name) return w;
      }
      return null;
    }

    subsSnapshot() {
      const out = {};
      for (const [k, v] of Object.entries(this.submodules)) out[k] = { url: v.url, commit: v.commit, init: v.init };
      return out;
    }

    restoreSubs(commit) {
      const src = (commit && commit.subs) ? commit.subs : {};
      const out = {};
      for (const [k, v] of Object.entries(src)) out[k] = { url: v.url, commit: v.commit, init: (this.submodules[k] && this.submodules[k].init) || false };
      this.submodules = out;
    }

    /* ---------- util ---------- */
    newId() {
      const chars = '0123456789abcdef';
      let id;
      do {
        id = '';
        for (let i = 0; i < 7; i++) id += chars[Math.floor(Math.random() * 16)];
      } while (this.commits[id]);
      return id;
    }

    branchName() { return this.head.type === 'branch' ? this.head.name : null; }

    headCommitId() {
      if (this.head.type === 'detached') return this.head.id;
      return this.branches[this.head.name] || null;
    }

    headTree() {
      const id = this.headCommitId();
      return id ? this.commits[id].tree : {};
    }

    resolve(ref) {
      if (!ref) return null;
      if (ref === 'HEAD') return this.headCommitId();
      const m = /^HEAD(~|\^)(\d*)$/.exec(ref);
      if (m) {
        const n = m[2] ? +m[2] : 1;
        let c = this.headCommitId();
        for (let i = 0; i < n; i++) {
          if (!c) return null;
          const p = this.commits[c].parents[0];
          c = p || null;
        }
        return c;
      }
      if (ref.startsWith('origin/')) return this.remoteBranches[ref.slice(7)] || null;
      if (this.branches[ref]) return this.branches[ref];
      if (this.tags[ref]) return this.tags[ref].id;
      const keys = Object.keys(this.commits).filter((id) => id.startsWith(ref));
      if (keys.length === 1) return keys[0];
      return null;
    }

    ancestors(id) {
      const seen = new Set();
      const stack = [id];
      while (stack.length) {
        const c = stack.pop();
        if (!c || seen.has(c)) continue;
        seen.add(c);
        for (const p of this.commits[c].parents) stack.push(p);
      }
      return seen;
    }

    mergeBase(a, b) {
      const ancA = [...this.ancestors(a)];
      const ancB = this.ancestors(b);
      let best = null;
      for (const c of ancA) {
        if (!ancB.has(c)) continue;
        if (!best || this.commits[c].time > this.commits[best].time) best = c;
      }
      return best;
    }

    commitCount() { return this.reachable().size; }

    reachable() {
      const set = new Set();
      const add = (id) => { if (id) for (const c of this.ancestors(id)) set.add(c); };
      Object.values(this.branches).forEach(add);
      Object.values(this.remoteBranches).forEach(add);
      add(this.headCommitId());
      return set;
    }

    /* ---------- output helper ---------- */
    run(line) {
      const out = [];
      const p = (t, c) => out.push({ t, c: c || '' });
      p.out = out;
      const raw = line.trim();
      if (!raw) return { out };
      const tok = tokenize(raw);
      const cmd = tok[0];

      const beforeHead = this.initialized ? this.headCommitId() : null;
      const beforeBranch = this.initialized ? this.branchName() : null;

      const res = cmd === 'git' ? this.git(tok.slice(1), p) : this.shell(tok, p, raw);

      if (this.initialized) {
        const afterHead = this.headCommitId();
        const afterBranch = this.branchName();
        if (afterHead && (afterHead !== beforeHead || afterBranch !== beforeBranch)) {
          this.pushReflog(afterHead, raw, afterBranch);
        }
      }
      return res;
    }

    pushReflog(id, action, branchName) {
      this.reflog.unshift({ id, action, branch: branchName || null, time: ++this.time });
      if (this.reflog.length > 40) this.reflog.pop();
    }

    /* ---------- perintah shell ---------- */
    shell(tok, p, raw) {
      const cmd = tok[0];
      if (cmd === 'clear') return { out: [], clear: true };
      if (cmd === 'pwd') { p(this.currentPath()); return { out: lastOut(p) }; }

      if (cmd === 'cd') {
        const target = tok[1] || '/home/kamu/proyek';
        const want = this.normPath(this.currentPath(), target);
        const i = this.wts.findIndex((w) => w.path === want);
        if (i < 0) {
          const list = this.wts.map((w) => w.path).join(', ');
          p(`cd: ${target}: tidak ada di simulator. Folder yang ada: ${list}`, 'err');
          p('Buat worktree dulu: git worktree add -b <branch-baru> <path> main', 'dim');
          return { out: lastOut(p) };
        }
        this.gotoWorktree(i);
        const b = (this.head.type === 'branch' ? this.head.name : 'detached');
        p(`Sekarang di ${want}  (branch: ${b})`, 'ok');
        return { out: lastOut(p) };
      }

      if (cmd === 'ls') {
        const files = Object.keys(this.workdir).sort();
        if (!files.length) p('(kosong — belum ada file)');
        else files.forEach((f) => p(f));
        return { out: lastOut(p) };
      }
      if (cmd === 'cat') {
        const f = tok[1];
        if (!f) { p('pemakaian: cat <nama-file>', 'err'); return { out: lastOut(p) }; }
        if (!(f in this.workdir)) { p(`cat: ${f}: file tidak ada`, 'err'); return { out: lastOut(p) }; }
        String(this.workdir[f]).split('\n').forEach((l) => p(l));
        return { out: lastOut(p) };
      }
      if (cmd === 'touch') {
        const f = tok[1];
        if (!f) { p('pemakaian: touch <nama-file>', 'err'); return { out: lastOut(p) }; }
        if (!(f in this.workdir)) this.workdir[f] = '';
        return { out: lastOut(p) };
      }
      if (cmd === 'rm') {
        const f = tok[1];
        if (!f || !(f in this.workdir)) { p('rm: file tidak ditemukan', 'err'); return { out: lastOut(p) }; }
        delete this.workdir[f];
        return { out: lastOut(p) };
      }
      if (cmd === 'echo') {
        // echo "isi" > file   |   echo "isi" >> file
        const m = /^echo\s+([\s\S]*?)\s*(>>|>)\s*(\S+)\s*$/.exec(raw);
        if (!m) { p('pemakaian: echo "isi file" > namafile.txt', 'err'); return { out: lastOut(p) }; }
        let text = m[1].trim();
        if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
          text = text.slice(1, -1);
        }
        const file = m[3];
        const content = text.replace(/\\n/g, '\n');
        if (m[2] === '>>' && file in this.workdir) this.workdir[file] = this.workdir[file] + (this.workdir[file] && !String(this.workdir[file]).endsWith('\n') ? '\n' : '') + content;
        else this.workdir[file] = content;
        return { out: lastOut(p) };
      }
      p(`perintah tidak dikenal: ${cmd} — coba 'help'`, 'err');
      return { out: lastOut(p) };
    }

    /* ---------- perintah git ---------- */
    git(args, p) {
      const sub = args[0];
      const rest = args.slice(1);
      if (sub === 'help' || !sub) { this.help(p); return { out: p.out }; }

      const needRepo = ['status', 'add', 'commit', 'log', 'diff', 'branch', 'switch', 'checkout',
        'merge', 'rebase', 'cherry-pick', 'bisect', 'restore', 'reset', 'revert', 'stash', 'push', 'pull', 'fetch', 'remote', 'reflog', 'show',
        'worktree', 'submodule', 'tag', 'blame', 'check-ignore'];
      if (needRepo.includes(sub) && !this.initialized) {
        p('fatal: bukan repository git — jalankan dulu: git init', 'err');
        return { out: p.out };
      }
      const fn = this['cmd_' + sub.replace(/-/g, '_')];
      if (!fn) { p(`git: '${sub}' bukan perintah yang dikenal. Coba 'git help'`, 'err'); return { out: p.out }; }
      fn.call(this, rest, p);
      return { out: p.out };
    }

    /* ---------- command implementations ---------- */
    cmd_config(args, p) {
      const pos = args.filter((a) => !a.startsWith('-'));
      const key = pos[0];
      const value = pos.slice(1).join(' ');
      if (!key) {
        p('Identitas commit kamu (dipakai sebagai Author):', 'dim');
        p(`  user.name  = ${this.user.name}`);
        p(`  user.email = ${this.user.email}`);
        return;
      }
      if (key === 'user.name') { this.user.name = value || this.user.name; p(`user.name diset → ${this.user.name}`, 'ok'); return; }
      if (key === 'user.email') { this.user.email = value || this.user.email; p(`user.email diset → ${this.user.email}`, 'ok'); return; }
      if (key === 'init.defaultBranch') { p(`init.defaultBranch diset → ${value || 'main'} (dipakai pada git init berikutnya)`, 'ok'); return; }
      p(`config '${key}' disimpan (simulator hanya memakai user.name / user.email)`, 'dim');
    }

    cmd_init(args, p) {
      if (this.initialized) { p('Reinitialized existing Git repository in .git/', 'dim'); return; }
      this.initialized = true;
      this.head = { type: 'branch', name: 'main' };
      p('Initialized empty Git repository in /home/kamu/proyek/.git/', 'ok');
    }

    cmd_help(args, p) {
      p('Perintah yang tersedia di simulator ini:', 'ok');
      p('  git config --global user.name "Nama" | user.email "e@x.com"  (boleh tanpa repo)', 'dim');
      p('  git init | status | add <f>|. | commit -m "pesan" | log --oneline | log --oneline --graph --all | log -p | log -3', 'dim');
      p('  git branch | branch <nama> | switch <nama> | switch -c <nama>', 'dim');
      p('  git merge <branch> | diff --staged | diff main hotfix | restore <f> | reset --hard HEAD~1', 'dim');
      p('  git remote add origin <url> | push -u origin main | push --force-with-lease | pull | pull --rebase | clone <url>', 'dim');
      p('  git branch -d <br> (hanya yang sudah merge) | branch -D <br> (hapus paksa)', 'dim');
      p('  git stash | stash pop|apply|drop|list | revert HEAD | reflog | show <id>', 'dim');
      p('  git rebase <branch> | rebase -i HEAD~3 | rebase --continue | rebase --abort', 'dim');
      p('  git merge --squash <branch> | commit --amend', 'dim');
      p('  git cherry-pick <id> | cherry-pick --continue | cherry-pick --abort', 'dim');
      p('  git bisect start | bisect bad | bisect good <id> | bisect reset', 'dim');
      p('  git worktree add -b <br> <path> main | worktree list | worktree remove <path>', 'dim');
      p('  git submodule add <url> <path> | submodule status | submodule update --init', 'dim');
      p('  git tag v1.0.0 | tag -a v1.0.0 -m "rilis" | tag -d v1.0.0 | push --tags', 'dim');
      p('  git blame <file>', 'dim');
      p('  git rm <file> | rm --cached <file> | rm -r <folder> | clean -fd | clean -n | clean -fdx | clean -fdX', 'dim');
      p('  .gitignore: git status --ignored | check-ignore [-v] <file> | add -f <file> (paksa)', 'dim');
      p('  shell: ls, cat f, echo "isi" > f, touch f, rm f, clear', 'dim');
    }

    /* ---------- .gitignore ---------- */
    ignorePatterns() {
      const raw = ('.gitignore' in this.workdir) ? this.workdir['.gitignore']
        : ('.gitignore' in this.index ? this.index['.gitignore'] : '');
      return String(raw).split('\n').map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'));
    }

    globRe(glob) {
      const esc = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*/g, '\u0000')
        .replace(/\*/g, '[^/]*')
        .replace(/\?/g, '[^/]')
        .replace(/\u0000/g, '.*');
      return new RegExp('^' + esc + '$');
    }

    /* Pola .gitignore mana yang menang untuk path ini?
       Aturan: baris terakhir menang, "!" membatalkan, akhiran "/" berarti folder,
       "/" di depan berarti relatif ke root, tanpa "/" berarti cocok di kedalaman mana pun.
       Mengembalikan { line, raw, neg } atau null. */
    ignoreMatch(path) {
      if (path === '.gitignore') return null;
      const src = this.ignorePatternsRaw();
      if (!src.length) return null;
      const parts = path.split('/');
      let win = null;
      src.forEach(({ raw, line }) => {
        let pat = raw;
        let neg = false;
        if (pat[0] === '!') { neg = true; pat = pat.slice(1); }
        const dirOnly = /\/$/.test(pat);
        if (dirOnly) pat = pat.replace(/\/+$/, '');
        const rooted = pat.startsWith('/');
        const re = this.globRe(pat.replace(/^\//, ''));
        let hit = false;
        if (dirOnly) {
          for (let i = 1; i < parts.length && !hit; i++) {
            const parentPath = parts.slice(0, i).join('/');
            hit = rooted ? re.test(parentPath) : re.test(parts[i - 1]);
          }
        } else if (rooted) hit = re.test(path);
        else hit = parts.some((seg) => re.test(seg));
        if (hit) win = { line, raw, neg };
      });
      return win;
    }

    /* daftar pola beserta nomor barisnya (untuk check-ignore -v) */
    ignorePatternsRaw() {
      const rawTxt = ('.gitignore' in this.workdir) ? this.workdir['.gitignore']
        : ('.gitignore' in this.index ? this.index['.gitignore'] : '');
      const out = [];
      String(rawTxt).split('\n').forEach((l, i) => {
        const t = l.trim();
        if (t && !t.startsWith('#')) out.push({ raw: t, line: i + 1 });
      });
      return out;
    }

    isIgnored(path) {
      const m = this.ignoreMatch(path);
      return !!(m && !m.neg);
    }

    cmd_status(args, p) {
      const branch = this.branchName();
      p(`On branch ${branch || 'HEAD détachede'}`, 'ok');
      if (this.merging) {
        p('You have unmerged paths. (fix conflicts and run "git commit")', 'warn');
      }
      const head = this.headTree();
      const all = new Set([...Object.keys(head), ...Object.keys(this.index), ...Object.keys(this.workdir)]);
      const staged = [], unstaged = [], untracked = [], unmerged = [], ignored = [];
      const conflictFiles = this.merging ? this.merging.conflicts : [];
      for (const f of [...all].sort()) {
        if (conflictFiles.includes(f) && !Object.prototype.hasOwnProperty.call(this.index, f)) {
          unmerged.push('both modified:   ' + f);
          continue;
        }
        const ih = Object.prototype.hasOwnProperty.call(head, f);
        const ii = Object.prototype.hasOwnProperty.call(this.index, f);
        const iw = Object.prototype.hasOwnProperty.call(this.workdir, f);
        const hv = head[f], iv = this.index[f], wv = this.workdir[f];
        const stagedDiff = (ii !== ih) || (ii && ih && iv !== hv);
        const workDiff = (ii !== iw) || (ii && iw && iv !== wv);
        if (stagedDiff) {
          staged.push(ii ? (ih ? `modified:   ${f}` : `new file:   ${f}`) : `deleted:    ${f}`);
        }
        if (iw && !ii && !ih) { if (this.isIgnored(f)) ignored.push(f); else untracked.push(f); }
        else if (!untracked.includes(f) && workDiff && !(ii !== ih)) unstaged.push(ii ? `modified:   ${f}` : `deleted:    ${f}`);
        else if (workDiff && untracked.includes(f)) { /* skip */ }
      }

      if (!this.headCommitId() && !staged.length) p('No commits yet', 'dim');
      if (unmerged.length) {
        p('Unmerged paths:', 'warn');
        p('  (use "git add <file>..." to mark resolution)', 'dim');
        unmerged.forEach((s) => p('  ' + s, 'err'));
      }
      if (staged.length) {
        p('Changes to be committed:', 'warn');
        staged.forEach((s) => p('  ' + s, 'gitadded'));
      }
      if (unstaged.length) {
        p('Changes not staged for commit:', 'warn');
        unstaged.forEach((s) => p('  ' + s, 'err'));
        p('  (use "git add <file>..." to update what will be committed)', 'dim');
      }
      if (untracked.length) {
        p('Untracked files:', 'warn');
        untracked.forEach((f) => p('  ' + f, 'err'));
        p('  (use "git add <file>..." to include in what will be committed)', 'dim');
      }
      if (ignored.length && args.includes('--ignored')) {
        p('Ignored files (diabaikan .gitignore):', 'warn');
        ignored.forEach((f) => p('  ' + f, 'dim'));
        p('  file ini tidak akan ikut git add . — memang itu tujuannya', 'dim');
      }
      if (Object.keys(this.submodules).length) {
        p('Submodules:', 'warn');
        Object.entries(this.submodules).forEach(([path, sm]) => {
          p(`  ${path} \u2192 dipin ke ${sm.commit}  (${sm.url})`, 'dim');
        });
        p('  lihat detail: git submodule status', 'dim');
      }
      if (!staged.length && !unstaged.length && !untracked.length && !unmerged.length) {
        p('nothing to commit, working tree clean', 'dim');
      }
    }

    cmd_add(args, p) {
      const targets = args.filter((a) => !a.startsWith('-'));
      const all = args.includes('-A') || args.includes('--all');
      let list;
      if (!targets.length && !all) { p('pemakaian: git add <file> | git add .', 'err'); return; }
      if (all || targets.includes('.')) list = Object.keys(this.workdir);
      else list = targets;

      const forceAdd = args.includes('-f') || args.includes('--force');
      let added = 0;
      const skipped = [];
      for (const f of list) {
        if (f in this.workdir) {
          if (!forceAdd && !(f in this.index) && this.isIgnored(f)) { skipped.push(f); continue; }
          this.index[f] = this.workdir[f]; added++;
        }
        else if (f in this.index) { delete this.index[f]; added++; }
        else { p(`fatal: pathspec '${f}' tidak cocok dengan file apa pun`, 'err'); }
      }
      if (skipped.length) {
        p('The following paths are ignored by .gitignore:', 'err');
        skipped.forEach((f) => p('  ' + f, 'err'));
        p('File itu sengaja tidak dilacak Git. Kalau memang mau dipaksa: git add -f <file>.', 'dim');
      }
      if (added) p(`✓ ${added} file masuk staging area`, 'ok');
    }

    /* ---------- git rm ---------- */
    cmd_rm(args, p) {
      const cached = args.includes('--cached');
      const force = args.includes('-f') || args.includes('--force');
      const recursive = args.includes('-r') || args.includes('--recursive') ||
        args.some((a) => /^-[a-zA-Z]*r/.test(a));
      const targets = args.filter((a) => !a.startsWith('-'));
      if (!targets.length) { p('pemakaian: git rm <file> | git rm --cached <file> | git rm -r <folder>', 'err'); return; }

      // yang dilacak Git = isi index saja. File yang sudah dihapus di staging
      // (belum di-commit) tidak lagi dilacak, sama seperti git asli.
      const tracked = new Set(Object.keys(this.index));
      const pick = [];
      for (const t of targets) {
        const hits = [...tracked].filter((f) => f === t || f.startsWith(t.replace(/\/$/, '') + '/'));
        if (!hits.length) { p(`fatal: pathspec '${t}' tidak cocok dengan file apa pun yang dilacak`, 'err'); continue; }
        // folder (atau lebih dari satu file) butuh -r, sama seperti git asli
        const isDir = !hits.includes(t);
        if (isDir && !recursive) {
          p(`fatal: tidak bisa menghapus '${t}' — itu folder, bukan file. Tambahkan -r: git rm -r ${t}`, 'err');
          continue;
        }
        hits.forEach((f) => { if (!pick.includes(f)) pick.push(f); });
      }
      if (!pick.length) return;

      let n = 0;
      for (const f of pick) {
        if (!force && !cached && (this.workdir[f] || '') !== (this.index[f] || '')) {
          p(`error: '${f}' punya perubahan yang belum di-stage — simpan dulu (git add) atau paksa dengan -f`, 'err');
          continue;
        }
        delete this.index[f];
        if (!cached) delete this.workdir[f];
        p(`rm '${f}'`, 'dim');
        n++;
      }
      if (!n) return;
      if (cached) {
        p(`✓ ${n} file dilepas dari Git, tapi tetap ada di folder kerja`, 'ok');
        p('Status file itu sekarang untracked — Git berhenti mengawasinya. Tambahkan lagi dengan git add kalau perlu.', 'dim');
      } else {
        p(`✓ ${n} file dihapus dari folder kerja DAN dicatat sebagai penghapusan di staging`, 'ok');
        p('Penghapusan belum tersimpan di riwayat sampai kamu: git commit -m "hapus file"', 'dim');
      }
    }

    /* ---------- git check-ignore ---------- */
    cmd_check_ignore(args, p) {
      const verbose = args.includes('-v') || args.includes('--verbose');
      const targets = args.filter((a) => !a.startsWith('-'));
      if (!targets.length) { p('pemakaian: git check-ignore [-v] <file>', 'err'); return; }
      const pats = this.ignorePatterns();
      if (!pats.length) { p('(tidak ada .gitignore di repo ini)', 'dim'); return; }
      let hit = 0;
      for (const f of targets) {
        const m = this.ignoreMatch(f);
        if (m) {
          hit++;
          if (verbose) p(`.gitignore:${m.line}:${m.raw}\t${f}`, 'err');
          else p(f, m.neg ? 'dim' : 'err');
        }
      }
      if (verbose && hit) {
        p('  format: <file>:<baris>:<pola> → file yang cocok dengan pola itu', 'dim');
        p('  awalan "!" pada pola = pengecualian (file justru TIDAK diabaikan)', 'dim');
      }
      if (!hit) p('(tidak ada yang cocok — file itu TIDAK diabaikan)', 'dim');
    }

    /* ---------- git clean ---------- */
    cmd_clean(args, p) {
      const dry = args.includes('--dry-run') || args.some((a) => /^-[a-zA-Z]*n/.test(a));
      const force = args.includes('--force') || args.some((a) => /^-[a-zA-Z]*f/.test(a));
      const upperX = args.some((a) => /^-[a-zA-Z]*X/.test(a));   // -X: HANYA yang diabaikan
      const includeIgnored = upperX || args.some((a) => /^-[a-zA-Z]*x/.test(a));
      // untracked = ada di folder kerja tapi tidak dikenal index.
      //   (tidak ada -x/-X) → hanya file yang tidak diabaikan
      //   -x                → ikut file yang diabaikan
      //   -X                → hanya file yang diabaikan
      const untracked = Object.keys(this.workdir)
        .filter((f) => !(f in this.index) && (upperX ? this.isIgnored(f) : (includeIgnored || !this.isIgnored(f))));
      if (!untracked.length) {
        p('Tidak ada file untracked — tidak ada yang perlu dibersihkan.', 'dim');
        const hiddenIgnored = Object.keys(this.workdir)
          .filter((f) => !(f in this.index) && this.isIgnored(f));
        if (hiddenIgnored.length && !includeIgnored) {
          p(`Ada ${hiddenIgnored.length} file yang diabaikan .gitignore (${hiddenIgnored.join(', ')}) — ` +
            'tidak ikut disapu kecuali kamu pakai git clean -fdx (atau -fdX untuk yang diabaikan saja).', 'dim');
        }
        return;
      }
      if (!force && !dry) {
        p('fatal: clean.requireForce defaultnya true — pakai git clean -fd (atau -n untuk melihat dulu)', 'err');
        p(`Ada ${untracked.length} file untracked: ${untracked.join(', ')}`, 'dim');
        return;
      }
      for (const f of untracked) {
        p((dry ? 'Would remove ' : 'Removing ') + f, 'dim');
        if (!dry) delete this.workdir[f];
      }
      if (dry) p(`(percobaan) ${untracked.length} file akan dihapus — jalankan perintah yang sama tanpa -n untuk benar-benar menghapus.`, 'dim');
      else {
        p(`✓ ${untracked.length} file untracked dihapus.`, 'ok');
        p('File yang sudah di-commit TIDAK tersentuh — git clean hanya menyapu yang belum pernah masuk Git.', 'dim');
      }
    }

    cmd_commit(args, p) {
      let msg = null;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '-m' || args[i] === '-am' || args[i] === '--message') { msg = args[i + 1]; break; }
        if (args[i].startsWith('-m') && args[i].length > 2) { msg = args[i].slice(2); break; }
      }
      if (args.includes('-am') || args.includes('-a')) {
        // -a: stage semua file yang sudah terlacak
        for (const f of Object.keys(this.headTree())) {
          if (f in this.workdir) this.index[f] = this.workdir[f];
          else delete this.index[f];
        }
      }
      if (args.includes('--amend')) {
        const headId = this.headCommitId();
        if (!headId) { p('fatal: belum ada commit untuk di-amend', 'err'); return; }
        const c = this.commits[headId];
        const newId = this.newId();
        this.commits[newId] = {
          id: newId, parents: c.parents, message: msg || c.message,
          tree: { ...this.index }, time: ++this.time,
          branch: this.branchName() || 'detached', author: this.user.name,
        };
        if (this.head.type === 'branch') this.branches[this.head.name] = newId;
        else this.head = { type: 'detached', id: newId };
        delete this.commits[headId];
        p(`[${this.branchName() || 'detached'} ${newId}] ${msg || c.message} (amend)`, 'ok');
        p('Commit terakhir diganti — id-nya berubah. Aman selama belum di-push.', 'dim');
        return;
      }
      if (!msg) { p('fatal: pesan commit wajib. Contoh: git commit -m "pesan perubahan"', 'err'); return; }
      if (!this.headCommitId() && !Object.keys(this.index).length) {
        p('nothing to commit (staging masih kosong — jalankan git add dulu)', 'err'); return;
      }

      const head = this.headTree();
      const keys = new Set([...Object.keys(head), ...Object.keys(this.index)]);
      let changed = false;
      for (const f of keys) {
        if (!Object.prototype.hasOwnProperty.call(head, f) || !Object.prototype.hasOwnProperty.call(this.index, f) || head[f] !== this.index[f]) { changed = true; break; }
      }
      if (!changed && !this.merging) { p('nothing to commit, working tree clean', 'dim'); return; }

      if (this.merging) {
        for (const f of this.merging.conflicts) {
          if (!Object.prototype.hasOwnProperty.call(this.index, f)) {
            p(`error: konflik di '${f}' belum diselesaikan (git add ${f} setelah diedit)`, 'err'); return;
          }
          if (CONFLICT_MARK.test(String(this.index[f]))) {
            p(`error: file '${f}' masih berisi penanda konflik <<<<<<< ======= >>>>>>>`, 'err'); return;
          }
        }
      }

      const id = this.createCommit(msg);
      p(`[${this.branchName() || 'detached'} ${id}] ${msg}`, 'ok');
      const files = Object.keys(this.index).length;
      p(` ${files} file dalam snapshot commit ini`, 'dim');
    }

    createCommit(msg) {
      const parents = [];
      const headId = this.headCommitId();
      if (headId) parents.push(headId);
      if (this.merging) parents.push(this.merging.targetId);
      const id = this.newId();
      this.commits[id] = {
        id,
        parents,
        message: msg,
        tree: { ...this.index },
        time: ++this.time,
        branch: this.branchName() || 'detached',
        author: this.user.name,
        subs: this.subsSnapshot(),
      };
      if (this.head.type === 'branch') this.branches[this.head.name] = id;
      else this.head = { type: 'detached', id };
      this.merging = null;
      return id;
    }

    branchLabels(id) {
      const labels = [];
      for (const [name, cid] of Object.entries(this.branches)) {
        if (cid === id) labels.push(name);
      }
      for (const [name, cid] of Object.entries(this.remoteBranches)) {
        if (cid === id) labels.push('origin/' + name);
      }
      for (const [name, t] of Object.entries(this.tags)) {
        if (t.id === id) labels.push('tag: ' + name);
      }
      return labels;
    }

    cmd_log(args, p) {
      const oneline = args.includes('--oneline');
      const graph = args.includes('--graph');
      const all = args.includes('--all');
      const patch = args.includes('-p') || args.includes('--patch');

      // --5 / -n 5
      let limit = null;
      const nIdx = args.indexOf('-n');
      if (nIdx >= 0 && args[nIdx + 1]) limit = parseInt(args[nIdx + 1], 10) || null;
      args.forEach((a) => { const m = /^-(\d+)$/.exec(a); if (m) limit = parseInt(m[1], 10); });

      // -S "teks" → pickaxe: cari commit yang menambah/menghapus teks itu
      const sIdx = args.indexOf('-S');
      const needle = sIdx >= 0 ? (args[sIdx + 1] || '') : null;
      const refs = args.filter((a, i) => !a.startsWith('-') && !/^\d+$/.test(a) && !(needle !== null && i === sIdx + 1));
      const headNow = this.headCommitId();
      let starts = [headNow];
      if (refs.length) {
        const r = this.resolve(refs[0]);
        if (!r) { p(`fatal: '${refs[0]}' tidak dikenal`, 'err'); return; }
        starts = [r];
      } else if (all) {
        starts = [headNow, ...Object.values(this.branches), ...Object.values(this.remoteBranches)];
      }
      starts = starts.filter(Boolean);
      if (!starts.length) { p('fatal: belum ada commit sama sekali', 'err'); return; }

      const lines = [];
      const seen = new Set();
      const walk = (id) => {
        if (!id || seen.has(id)) return;
        seen.add(id);
        const c = this.commits[id];
        const labels = this.branchLabels(id).map((l) => (l === this.branchName() && this.head.type === 'branch' ? l + ' <- HEAD' : l));
        const refsTxt = labels.length ? ` (${labels.join(', ')})` : (headNow === id ? ' (HEAD)' : '');
        const pre = graph ? '* ' : '';
        if (oneline) {
          lines.push({ text: `${pre}${id}${refsTxt} ${c.message}`, color: id === headNow ? 'ok' : '' });
        } else {
          lines.push({ text: `${pre}commit ${id}${refsTxt}`, color: id === headNow ? 'ok' : '' });
          lines.push({ text: `Author: ${c.author}`, color: 'dim' });
          lines.push({ text: `Date:   hari-${c.time}`, color: 'dim' });
          lines.push({ text: '', color: '' });
          lines.push({ text: '    ' + c.message, color: '' });
          if (patch) {
            const par = c.parents[0] ? this.commits[c.parents[0]].tree : {};
            new Set([...Object.keys(par), ...Object.keys(c.tree)]).forEach((f) => {
              if (par[f] === c.tree[f]) return;
              lines.push({ text: `diff --git a/${f} b/${f}`, color: 'dim' });
              String(par[f] === undefined ? '' : par[f]).split('\n').forEach((l) => lines.push({ text: '- ' + l, color: 'err' }));
              String(c.tree[f] === undefined ? '' : c.tree[f]).split('\n').forEach((l) => lines.push({ text: '+ ' + l, color: 'ok' }));
            });
          }
          lines.push({ text: '', color: '' });
        }
        for (const par of c.parents) walk(par);
      };
      starts.forEach(walk);
      let out = lines;
      if (needle !== null) {
        const hits = [...seen].filter((id) => {
          const c = this.commits[id];
          const par = c.parents[0] ? this.commits[c.parents[0]].tree : {};
          return Object.keys(c.tree).some((f) => String(c.tree[f]).includes(needle) && String(par[f] || '') .includes(needle) === false);
        });
        p(`(pickaxe) commit yang menambah/menghapus teks "${needle}":`, 'dim');
        out = hits.map((id) => ({ text: `${id} ${this.commits[id].message}`, color: id === headNow ? 'ok' : '' }));
        if (!out.length) { p('tidak ada commit yang cocok', 'dim'); return; }
      }
      if (limit) out = out.slice(0, limit);
      out.forEach((l) => p(l.text, l.color));
    }

    cmd_branch(args, p) {
      const dashD = args.indexOf('-D') >= 0;
      const di = args.indexOf('-d') >= 0 ? args.indexOf('-d') : (dashD ? args.indexOf('-D') : -1);
      const del = di >= 0 ? args[di + 1] : null;
      const force = dashD;
      const names = args.filter((a) => !a.startsWith('-'));
      if (del) {
        if (!this.branches[del]) { p(`error: branch '${del}' tidak ada`, 'err'); return; }
        if (del === this.branchName()) { p('error: tidak bisa hapus branch yang sedang aktif', 'err'); return; }
        const tip = this.branches[del];
        const merged = this.ancestors(this.headCommitId()).has(tip)
          || Object.values(this.remoteBranches).some((rid) => this.ancestors(rid).has(tip));
        if (!merged && !force) {
          p(`error: branch '${del}' belum di-merge ke HEAD.`, 'err');
          p(`  Kalau isinya memang sudah masuk (mis. lewat squash/PR), hapus paksa: git branch -D ${del}`, 'warn');
          return;
        }
        delete this.branches[del];
        p(`Deleted branch ${del} (${tip})`, 'ok');
        return;
      }
      if (!names.length) {
        const cur = this.branchName();
        if (!Object.keys(this.branches).length) p('(belum ada branch — buat commit pertama dulu)', 'dim');
        Object.keys(this.branches).sort().forEach((b) => p(`${b === cur ? '* ' : '  '}${b}`, b === cur ? 'ok' : ''));
        return;
      }
      const name = names[0];
      if (this.branches[name]) { p(`fatal: branch '${name}' sudah ada`, 'err'); return; }
      const headId = this.headCommitId();
      if (!headId) { p('fatal: belum ada commit untuk dijadikan cabang', 'err'); return; }
      this.branches[name] = headId;
      p(`Branch '${name}' dibuat di ${headId}`, 'ok');
    }

    cmd_switch(args, p) { this.doSwitch(args, p, false); }
    cmd_checkout(args, p) { this.doSwitch(args, p, true); }

    doSwitch(args, p, isCheckout) {
      const create = args.includes('-c') || args.includes('-b');
      const names = args.filter((a) => !a.startsWith('-'));
      const name = names[0];
      if (!name) { p('pemakaian: git switch <branch> | git switch -c <branch-baru>', 'err'); return; }
      if (create) {
        if (this.branches[name]) { p(`fatal: branch '${name}' sudah ada`, 'err'); return; }
        const startRef = names[1];
        const startId = startRef ? this.resolve(startRef) : this.headCommitId();
        if (!startId) {
          p(startRef ? `fatal: '${startRef}' tidak dikenal` : 'fatal: belum ada commit', 'err');
          return;
        }
        this.branches[name] = startId;
        this.head = { type: 'branch', name };
        this.index = { ...this.commits[startId].tree };
        this.workdir = { ...this.commits[startId].tree };
        this.restoreSubs(this.commits[startId]);
        p(`Switched to a new branch '${name}'` + (startRef ? ` (dari ${startRef} \u2192 ${startId})` : ''), 'ok');
        return;
      }
      if (isCheckout && name === '--') { return; }
      if (!this.branches[name]) {
        if (this.tags[name]) {
          if (!isCheckout) {
            p(`fatal: '${name}' itu tag, bukan branch.`, 'err');
            p(`Lihat isinya: git checkout ${name}   |   bikin branch dari situ: git switch -c rilis ${name}`, 'dim');
            return;
          }
          const tid = this.tags[name].id;
          this.head = { type: 'detached', id: tid };
          this.index = { ...this.commits[tid].tree };
          this.workdir = { ...this.commits[tid].tree };
          this.restoreSubs(this.commits[tid]);
          p(`HEAD terpisah (detached) di ${tid} \u2014 tag '${name}'`, 'warn');
          p('Kamu sedang melihat versi lama. Balik ke branch: git switch main', 'dim');
          return;
        }
        p(`fatal: branch '${name}' tidak ada. Buat dulu: git switch -c ${name}`, 'err');
        return;
      }
      const claimed = this.wtOfBranch(name);
      if (claimed && claimed.path !== this.currentPath()) {
        p(`fatal: '${name}' sedang dipakai di worktree lain (${claimed.path})`, 'err');
        p('Satu branch hanya boleh terbuka di satu folder. Pindah folder: cd ' + claimed.path, 'dim');
        return;
      }
      const cur = this.headCommitId();
      const target = this.branches[name];
      const head = this.headTree();
      const dirty = Object.keys({ ...head, ...this.workdir }).some((f) => (head[f] || '') !== (this.workdir[f] || ''));
      if (dirty && cur !== target) {
        p('error: ada perubahan yang belum di-commit. Simpan dulu (git commit) atau buang (git restore / git stash).', 'err');
        return;
      }
      this.head = { type: 'branch', name };
      this.index = { ...this.commits[target].tree };
      this.workdir = { ...this.commits[target].tree };
      this.restoreSubs(this.commits[target]);
      p(`Switched to branch '${name}'`, 'ok');
    }

    cmd_merge(args, p) {
      const name = args.filter((a) => !a.startsWith('-'))[0];
      const squash = args.includes('--squash');
      if (!name) { p('pemakaian: git merge <nama-branch> | git merge --squash <nama-branch>', 'err'); return; }
      if (this.merging) { p('error: masih ada merge yang belum selesai. Selesaikan konflik lalu commit.', 'err'); return; }
      if (!this.branches[name]) { p(`merge: ${name} - branch tidak ditemukan`, 'err'); return; }
      if (name === this.branchName()) { p('Already up to date.', 'dim'); return; }
      this.doMergeInto(this.branches[name], name, p, squash);
    }

    doMergeInto(targetId, targetName, p, squash) {
      const headId = this.headCommitId();
      if (!headId) { p('fatal: belum ada commit di branch ini', 'err'); return; }
      if (headId === targetId) { p('Already up to date.', 'dim'); return; }
      const base = this.mergeBase(headId, targetId);
      if (base === headId && !squash) {
        this.branches[this.head.name] = targetId;
        this.index = { ...this.commits[targetId].tree };
        this.workdir = { ...this.commits[targetId].tree };
        p(`Fast-forward — ${this.head.name} sekarang menunjuk ke ${targetId} (tidak perlu merge commit)`, 'ok');
        return;
      }
      if (base === targetId) {
        p('Already up to date (branch ini sudah paling depan).', 'dim');
        return;
      }
      const baseTree = base ? this.commits[base].tree : {};
      const ourTree = this.commits[headId].tree;
      const theirTree = this.commits[targetId].tree;
      const files = new Set([...Object.keys(baseTree), ...Object.keys(ourTree), ...Object.keys(theirTree)]);
      const merged = {};
      const conflicts = [];
      for (const f of files) {
        const b = baseTree[f], o = ourTree[f], t = theirTree[f];
        if (o === t) { if (o !== undefined) merged[f] = o; }
        else if (b === o) { if (t !== undefined) merged[f] = t; }
        else if (b === t) { if (o !== undefined) merged[f] = o; }
        else {
          conflicts.push(f);
          merged[f] = `<<<<<<< HEAD\n${o === undefined ? '' : o}\n=======\n${t === undefined ? '' : t}\n>>>>>>> ${targetName}\n`;
        }
      }
      this.workdir = { ...merged };
      this.index = {};
      for (const f of files) if (!conflicts.includes(f) && merged[f] !== undefined) this.index[f] = merged[f];

      if (conflicts.length) {
        this.merging = { targetId, targetName, conflicts };
        p(`CONFLICT (content): konflik di ${conflicts.join(', ')}`, 'err');
        p('Automatic merge gagal; perbaiki konflik lalu jalankan: git add <file> && git commit -m "merge"', 'warn');
        p('Isi file sekarang punya penanda: <<<<<<< HEAD | ======= | >>>>>>> ' + targetName, 'dim');
      } else if (squash) {
        this.merging = null;
        this.squashUsed = true;
        p(`Squash merge: ${Object.keys(this.index).length} file siap di staging.`, 'ok');
        p('Semua perubahan branch itu digabung, TAPI belum jadi commit. Jalankan: git commit -m "feat: ..."', 'warn');
        p('Hasilnya: 1 commit rapi di branch ini, histori branch asal tidak ikut masuk.', 'dim');
      } else {
        this.merging = { targetId, targetName, conflicts: [] };
        const id = this.createCommit(`Merge branch '${targetName}' into ${this.branchName()}`);
        p(`Merge berhasil tanpa konflik → merge commit ${id}`, 'ok');
      }
    }

    /* ---------- cherry-pick ---------- */
    cmd_cherry_pick(args, p) {
      if (args[0] === '--continue') { this.cherryContinue(p); return; }
      if (args[0] === '--abort') { this.cherryAbort(p); return; }
      const refs = args.filter((a) => !a.startsWith('-'));
      if (!refs.length) { p('pemakaian: git cherry-pick <commit> [commit lain] | --continue | --abort', 'err'); return; }
      const ids = [];
      for (const r of refs) {
        const id = this.resolve(r);
        if (!id) { p(`fatal: bad revision '${r}'`, 'err'); return; }
        ids.push(id);
      }
      this.cherry = { queue: ids.map((id) => this.commits[id]), originalHead: this.headCommitId(), current: null };
      this.cherryNext(p);
    }

    cherryNext(p) {
      const ch = this.cherry;
      while (ch.queue.length) {
        const c = ch.queue.shift();
        const parentTree = c.parents[0] ? this.commits[c.parents[0]].tree : {};
        const res = this.applyTreeDiff(this.headTree(), parentTree, c.tree);
        this.workdir = { ...res.tree };
        this.index = { ...res.tree };
        if (res.conflicts.length) {
          ch.current = { commit: c, conflicts: res.conflicts };
          p(`CONFLICT saat mengambil ${c.id} "${c.message}" pada ${res.conflicts.join(', ')}`, 'err');
          p('Perbaiki file, lalu: git add <file> → git cherry-pick --continue  (atau git cherry-pick --abort)', 'warn');
          return;
        }
        const newId = this.createCommit(c.message);
        p(`[${this.branchName() || 'detached'} ${newId}] ${c.message}  (cherry-pick dari ${c.id})`, 'ok');
        this.cherryUsed = true;
      }
      this.cherry = null;
    }

    cherryContinue(p) {
      const ch = this.cherry;
      if (!ch) { p('fatal: tidak ada cherry-pick yang sedang berjalan', 'err'); return; }
      if (ch.current) {
        for (const f of ch.current.conflicts) {
          if (!Object.prototype.hasOwnProperty.call(this.index, f)) { p(`masih ada konflik: '${f}' belum di-git add`, 'err'); return; }
          if (CONFLICT_MARK.test(String(this.index[f]))) { p(`file '${f}' masih berisi penanda konflik`, 'err'); return; }
        }
        const c = ch.current.commit;
        this.workdir = { ...this.index };
        const newId = this.createCommit(c.message);
        p(`[${this.branchName() || 'detached'} ${newId}] ${c.message} (konflik selesai)`, 'ok');
        this.cherryUsed = true;
        ch.current = null;
      }
      this.cherryNext(p);
    }

    cherryAbort(p) {
      const ch = this.cherry;
      if (!ch) { p('fatal: tidak ada cherry-pick yang sedang berjalan', 'err'); return; }
      const id = ch.originalHead;
      if (id && this.commits[id]) {
        if (this.head.type === 'branch') this.branches[this.head.name] = id;
        this.index = { ...this.commits[id].tree };
        this.workdir = { ...this.commits[id].tree };
      }
      this.cherry = null;
      p('Cherry-pick dibatalkan. Branch kembali seperti semula.', 'ok');
    }

    /* ---------- bisect ---------- */
    cmd_bisect(args, p) {
      const sub = args[0] || 'start';
      if (sub === 'start') {
        const headId = this.headCommitId();
        this.bisect = { bad: null, good: null, range: null, idx: 0, found: null, origHead: this.head };
        p(`Bisect dimulai dari ${headId}. Jawab pertanyaan "apakah masih ada bug?" dengan saja.`, 'warn');
        p('  git bisect bad            → commit yang kamu curigai (default: HEAD)', 'dim');
        p('  git bisect good <commit>  → commit yang sudah pasti aman', 'dim');
        p('  git bisect reset          → selesai, kembali ke branch semula', 'dim');
        return;
      }
      if (sub === 'reset') {
        if (!this.bisect) { p('fatal: tidak ada bisect yang berjalan', 'err'); return; }
        const found = this.bisect.found;
        this.head = this.bisect.origHead;
        const id = this.headCommitId();
        if (id && this.commits[id]) { this.index = { ...this.commits[id].tree }; this.workdir = { ...this.commits[id].tree }; }
        this.bisect = null;
        p('Bisect direset. HEAD kembali ke branch semula.', 'ok');
        if (found) p(`Commit pertama yang buruk: ${found} — lihat isinya: git show ${found}`, 'warn');
        return;
      }
      if (!this.bisect) { p('fatal: mulai dulu dengan git bisect start', 'err'); return; }
      if (sub === 'bad' || sub === 'good') {
        const id = args[1] ? this.resolve(args[1]) : this.headCommitId();
        if (!id) { p(`fatal: '${args[1]}' tidak ditemukan`, 'err'); return; }
        if (sub === 'bad') this.bisect.bad = id; else this.bisect.good = id;
        if (this.bisect.bad && this.bisect.good) this.bisectStep(p);
        else p(sub === 'bad' ? 'ditandai buruk. Sekarang tandai yang aman: git bisect good <commit>' : 'ditandai aman. Sekarang tandai yang buruk: git bisect bad', 'dim');
        return;
      }
      p('pemakaian: git bisect start | git bisect bad [commit] | git bisect good <commit> | git bisect reset', 'err');
    }

    bisectStep(p) {
      const b = this.bisect;
      if (b.found) { p(`bisect sudah selesai: ${b.found} adalah commit pertama yang buruk. Jalankan: git bisect reset`, 'warn'); return; }
      if (!b.range) {
        const goodAnc = this.ancestors(b.good);
        if (!goodAnc.has(b.good)) { p('commit good tidak ditemukan di riwayat', 'err'); return; }
        const list = [];
        let cur = b.bad;
        while (cur && !goodAnc.has(cur)) { list.unshift(cur); cur = this.commits[cur].parents[0]; }
        if (!list.length) { p('tidak ada commit di antara good dan bad', 'err'); return; }
        b.range = list;
      } else {
        const mid = b.range[b.idx];
        b.range = mid === b.bad ? b.range.slice(0, b.idx + 1) : b.range.slice(b.idx + 1);
      }
      if (!b.range.length) { p('rentang habis — periksa lagi tandaannya', 'err'); return; }
      if (b.range.length === 1) {
        b.found = b.range[0];
        this.bisectFound = b.found;
        this.checkoutDetached(b.found);
        p(`✓ Ketemu: ${b.found} adalah commit pertama yang buruk — "${this.commits[b.found].message}"`, 'ok');
        p(`Lihat isinya: git show ${b.found}   ·   selesai: git bisect reset`, 'dim');
        return;
      }
      b.idx = Math.floor(b.range.length / 2);
      const id = b.range[b.idx];
      this.checkoutDetached(id);
      p(`Bisecting: ${b.range.length - 1} revisi tertinggal setelah ini (±${Math.ceil(Math.log2(b.range.length))} langkah lagi)`, 'warn');
      p(`Sekarang di ${id}: "${this.commits[id].message}"`, 'title');
      p('Masih ada bug?  git bisect bad    ·    Aman?  git bisect good', 'dim');
    }

    checkoutDetached(id) {
      const c = this.commits[id];
      this.head = { type: 'detached', id };
      this.index = { ...c.tree };
      this.workdir = { ...c.tree };
    }

    /* ---------- rebase & squash ---------- */
    cmd_rebase(args, p) {
      if (args[0] === '--continue') { this.rebaseContinue(p); return; }
      if (args[0] === '--abort') { this.rebaseAbort(p); return; }
      if (this.rebasing) {
        p('error: rebase sedang berjalan. Selesaikan konflik lalu "git rebase --continue", atau "git rebase --abort".', 'err');
        return;
      }
      const interactive = args.includes('-i') || args.includes('--interactive');
      const ref = args.filter((a) => !a.startsWith('-'))[0];

      if (interactive) {
        const base = this.resolve(ref || 'HEAD~1');
        if (!base) { p(`fatal: '${ref}' tidak ditemukan`, 'err'); return; }
        const list = [];
        let cur = this.headCommitId();
        while (cur && cur !== base) { list.unshift(cur); cur = this.commits[cur].parents[0]; }
        if (!list.length) { p('tidak ada commit untuk direbase', 'dim'); return; }
        this.interactiveRequest = { commits: list, base };
        p('Membuka editor rebase interaktif…', 'warn');
        p('Pilih aksi tiap commit di panel yang muncul (pick / squash / reword / drop), lalu tekan Terapkan.', 'dim');
        return;
      }
      if (!ref) { p('pemakaian: git rebase <branch> | git rebase -i HEAD~3 | git rebase --continue | --abort', 'err'); return; }
      const onto = this.resolve(ref);
      if (!onto) { p(`fatal: '${ref}' tidak ditemukan`, 'err'); return; }
      const headId = this.headCommitId();
      if (!headId) { p('fatal: belum ada commit', 'err'); return; }
      if (onto === headId) { p('Current branch is up to date.', 'dim'); return; }
      const ancOnto = this.ancestors(onto);
      const queue = [];
      let cur = headId;
      while (cur && !ancOnto.has(cur)) { queue.unshift(cur); cur = this.commits[cur].parents[0]; }
      if (!queue.length) { p('Current branch is up to date (semua commit sudah ada di branch tujuan).', 'dim'); return; }

      this.rebasing = {
        onto, originalHead: headId, branch: this.branchName(),
        queue: queue.map((id) => this.commits[id]), current: null, done: [],
      };
      if (this.head.type === 'branch') this.branches[this.head.name] = onto;
      else this.head = { type: 'detached', id: onto };
      this.index = { ...this.commits[onto].tree };
      this.workdir = { ...this.commits[onto].tree };
      p(`Rebase ${queue.length} commit ke atas ${ref} (${onto}) …`, 'warn');
      this.replayQueue(p);
    }

    replayQueue(p) {
      const rb = this.rebasing;
      while (rb.queue.length) {
        const c = rb.queue.shift();
        const parentTree = c.parents[0] ? this.commits[c.parents[0]].tree : {};
        const res = this.applyTreeDiff(this.headTree(), parentTree, c.tree);
        this.workdir = { ...res.tree };
        this.index = { ...res.tree };
        if (res.conflicts.length) {
          rb.current = { commit: c, conflicts: res.conflicts };
          p(`CONFLICT saat menerapkan ${c.id} "${c.message}" pada ${res.conflicts.join(', ')}`, 'err');
          p('Perbaiki file (hapus penanda konflik), lalu: git add <file> → git rebase --continue', 'warn');
          p('Atau batalkan semuanya: git rebase --abort', 'dim');
          return;
        }
        const newId = this.createCommit(c.message);
        rb.done.push({ old: c.id, new: newId });
        p(`  ${c.id} → ${newId}  ${c.message}`, 'ok');
      }
      this.finishRebase(p);
    }

    finishRebase(p) {
      const rb = this.rebasing;
      this.rebasing = null;
      this.rebaseUsed = true;
      p(`✓ Rebase selesai. Riwayat ${rb.branch || 'HEAD'} sekarang lurus di atas ${rb.onto}.`, 'ok');
      p('Commit lama tetap ada di database (id berubah), tapi tidak dipakai branch mana pun.', 'dim');
    }

    rebaseContinue(p) {
      const rb = this.rebasing;
      if (!rb) { p('fatal: tidak ada rebase yang sedang berjalan', 'err'); return; }
      if (rb.current) {
        for (const f of rb.current.conflicts) {
          if (!Object.prototype.hasOwnProperty.call(this.index, f)) { p(`masih ada konflik: '${f}' belum di-git add`, 'err'); return; }
          if (CONFLICT_MARK.test(String(this.index[f]))) { p(`file '${f}' masih berisi penanda konflik`, 'err'); return; }
        }
        const c = rb.current.commit;
        this.workdir = { ...this.index };
        const newId = this.createCommit(c.message);
        rb.done.push({ old: c.id, new: newId });
        p(`  ${c.id} → ${newId}  ${c.message} (konflik selesai)`, 'ok');
        rb.current = null;
      }
      this.replayQueue(p);
    }

    rebaseAbort(p) {
      const rb = this.rebasing;
      if (!rb) { p('fatal: tidak ada rebase yang sedang berjalan', 'err'); return; }
      if (this.head.type === 'branch' && rb.branch) this.branches[rb.branch] = rb.originalHead;
      this.head = { type: 'branch', name: rb.branch || this.branchName() };
      this.index = { ...this.commits[rb.originalHead].tree };
      this.workdir = { ...this.commits[rb.originalHead].tree };
      this.rebasing = null;
      p('Rebase dibatalkan. Branch kembali ke posisi semula.', 'ok');
    }

    applyTreeDiff(base, from, to) {
      const out = { ...base };
      const conflicts = [];
      for (const f of new Set([...Object.keys(from), ...Object.keys(to)])) {
        const a = from[f], b = to[f];
        if (a === b) continue;
        if (out[f] === a) { if (b === undefined) delete out[f]; else out[f] = b; }
        else if (out[f] === b) { /* sudah sama, tidak perlu apa-apa */ }
        else {
          conflicts.push(f);
          out[f] = `<<<<<<< HEAD\n${out[f] === undefined ? '' : out[f]}\n=======\n${b === undefined ? '' : b}\n>>>>>>> ${f}\n`;
        }
      }
      return { tree: out, conflicts };
    }

    applyInteractive(plan) {
      const first = plan[0];
      const firstCommit = this.commits[first.id];
      const baseId = firstCommit.parents[0] || null;
      const baseTree = baseId ? { ...this.commits[baseId].tree } : {};
      if (this.head.type === 'branch') this.branches[this.head.name] = baseId;
      else this.head = { type: 'detached', id: baseId };
      this.index = { ...baseTree };
      this.workdir = { ...baseTree };
      const log = [];
      for (const entry of plan) {
        const c = this.commits[entry.id];
        if (entry.action === 'drop') { log.push(`drop   ${c.id}  ${c.message}`); continue; }
        this.index = { ...c.tree };
        this.workdir = { ...c.tree };
        if (entry.action === 'squash') {
          const prevId = this.headCommitId();
          if (!prevId) {
            const nid = this.createCommit(entry.message || c.message);
            log.push(`squash ${c.id} → ${nid} (jadi commit pertama)`);
            continue;
          }
          const prev = this.commits[prevId];
          prev.tree = { ...this.index };
          prev.message = prev.message + ' / ' + (entry.message || c.message);
          log.push(`squash ${c.id} → digabung ke ${prevId}`);
        } else {
          const nid = this.createCommit(entry.message || c.message);
          log.push(`${entry.action.padEnd(6)} ${c.id} → ${nid}  ${entry.message || c.message}`);
        }
      }
      this.interactiveRequest = null;
      this.rebaseUsed = true;
      this.squashUsed = true;
      return log;
    }

    cmd_diff(args, p) {
      const staged = args.includes('--staged') || args.includes('--cached');
      // git diff <refA> <refB>  /  git diff <refA>...<refB>  → bandingkan dua commit
      const refArgs = args.filter((a) => !a.startsWith('-'));
      if (refArgs.length) {
        const spec = refArgs.join(' ').replace(/\.\.\./g, ' ').replace(/\.\./g, ' ').trim().split(/\s+/);
        if (spec.length >= 2) {
          const a = this.resolve(spec[0]); const b = this.resolve(spec[1]);
          if (!a || !b) { p(`fatal: ref '${!a ? spec[0] : spec[1]}' tidak dikenal`, 'err'); return; }
          const ta = this.commits[a].tree, tb = this.commits[b].tree;
          const out = [];
          [...new Set([...Object.keys(ta), ...Object.keys(tb)])].sort().forEach((f) => {
            if (ta[f] === tb[f]) return;
            out.push({ text: `diff --git a/${f} b/${f}`, color: 'dim' });
            String(ta[f] === undefined ? '' : ta[f]).split('\n').forEach((l) => out.push({ text: '- ' + l, color: 'err' }));
            String(tb[f] === undefined ? '' : tb[f]).split('\n').forEach((l) => out.push({ text: '+ ' + l, color: 'ok' }));
            out.push({ text: '', color: '' });
          });
          if (!out.length) { p(`tidak ada perbedaan antara ${spec[0]} dan ${spec[1]}`, 'dim'); return; }
          p(`(perbedaan ${spec[0]} → ${spec[1]}: '-' ada di ${spec[0]}, '+' ada di ${spec[1]})`, 'dim');
          out.forEach((l) => p(l.text, l.color));
          return;
        }
      }
      const head = this.headTree();
      const keys = new Set([...Object.keys(head), ...Object.keys(this.index), ...Object.keys(this.workdir)]);
      let buffer = [];
      for (const f of [...keys].sort()) {
        let a, b;
        if (staged) { a = head[f]; b = this.index[f]; }
        else { a = this.index[f]; b = this.workdir[f]; }
        if (a === b) continue;
        buffer.push(`diff --git a/${f} b/${f}`);
        String(a === undefined ? '' : a).split('\n').forEach((l) => buffer.push('- ' + l));
        String(b === undefined ? '' : b).split('\n').forEach((l) => buffer.push('+ ' + l));
        buffer.push('');
      }
      if (!buffer.length) { p(staged ? 'tidak ada perubahan yang di-stage' : 'tidak ada perubahan di working directory', 'dim'); return; }
      buffer.forEach((l) => p(l, l.startsWith('+') ? 'ok' : l.startsWith('-') ? 'err' : 'dim'));
    }

    cmd_restore(args, p) {
      const staged = args.includes('--staged') || args.includes('--cached');
      let files = args.filter((a) => !a.startsWith('-'));
      if (!files.length) { p('pemakaian: git restore <file> | git restore --staged <file>', 'err'); return; }
      const head = this.headTree();
      if (files.includes('.') || files.includes('*')) {
        files = [...new Set([...Object.keys(this.index), ...Object.keys(head)])];
        this.merging = null;
      }
      for (const f of files) {
        if (staged) {
          if (f in head) this.index[f] = head[f]; else delete this.index[f];
          p(`Unstaged: ${f}`, 'ok');
        } else {
          if (f in this.index) this.workdir[f] = this.index[f];
          else if (f in head) { this.workdir[f] = head[f]; this.index[f] = head[f]; }
          else { delete this.workdir[f]; }
          p(`Restored: ${f} (kembali ke isi terakhir yang di-stage/commit)`, 'ok');
        }
      }
    }

    cmd_reset(args, p) {
      const hard = args.includes('--hard');
      const soft = args.includes('--soft');
      const ref = args.filter((a) => !a.startsWith('-'))[0] || 'HEAD';
      const id = this.resolve(ref);
      if (!id) { p(`fatal: ref '${ref}' tidak ditemukan`, 'err'); return; }
      if (this.head.type === 'branch') this.branches[this.head.name] = id;
      else this.head = { type: 'detached', id };
      this.merging = null;
      if (hard) {
        this.index = { ...this.commits[id].tree };
        this.workdir = { ...this.commits[id].tree };
        this.restoreSubs(this.commits[id]);
        p(`HEAD is now at ${id} (--hard: commit setelah ini DIHAPUS dari branch, working tree ikut kembali)`, 'warn');
      } else if (soft) {
        p(`HEAD now at ${id} (--soft: perubahan tetap di staging area)`, 'warn');
      } else {
        this.index = { ...this.commits[id].tree };
        p(`HEAD now at ${id} (default mixed: perubahan tetap di working directory, tidak di-stage)`, 'warn');
      }
    }

    cmd_revert(args, p) {
      const ref = args.filter((a) => !a.startsWith('-'))[0] || 'HEAD';
      const id = this.resolve(ref);
      if (!id) { p(`fatal: ref '${ref}' tidak ditemukan`, 'err'); return; }
      const c = this.commits[id];
      const parentTree = c.parents[0] ? this.commits[c.parents[0]].tree : {};
      const cur = { ...this.headTree() };
      for (const f of new Set([...Object.keys(c.tree), ...Object.keys(parentTree)])) {
        if (c.tree[f] !== parentTree[f]) {
          if (parentTree[f] === undefined) delete cur[f];
          else cur[f] = parentTree[f];
        }
      }
      this.index = { ...cur };
      this.workdir = { ...cur };
      const newId = this.createCommit(`Revert "${c.message}"`);
      p(`Revert aman (tidak menghapus histori) → commit baru ${newId}`, 'ok');
    }

    cmd_stash(args, p) {
      const sub = args[0];
      if (sub === 'pop') {
        if (!this.stash.length) { p('error: tidak ada stash', 'err'); return; }
        const s = this.stash.pop();
        this.workdir = { ...s.workdir };
        this.index = { ...s.index };
        p('Perubahan dari stash dikembalikan ✓', 'ok');
        return;
      }
      if (sub === 'apply') {
        if (!this.stash.length) { p('error: tidak ada stash', 'err'); return; }
        const s = this.stash[0];
        this.workdir = { ...s.workdir };
        this.index = { ...s.index };
        p('Perubahan dari stash dikembalikan ✓ (entri stash tetap ada di daftar)', 'ok');
        return;
      }
      if (sub === 'drop') {
        if (!this.stash.length) { p('error: tidak ada stash', 'err'); return; }
        const s = this.stash.shift();
        p(`stash dibuang: ${s.label}`, 'ok');
        return;
      }
      if (sub === 'list') {
        if (!this.stash.length) p('(stash kosong)', 'dim');
        this.stash.forEach((s, i) => p(`stash@{${i}}: ${s.label}`, ''));
        return;
      }
      this.stash.push({ workdir: { ...this.workdir }, index: { ...this.index }, label: 'WIP di ' + (this.branchName() || 'HEAD') });
      const headId = this.headCommitId();
      const tree = headId ? { ...this.commits[headId].tree } : {};
      this.workdir = { ...tree };
      this.index = { ...tree };
      p('Perubahan disimpan ke stash. Working directory kembali bersih.', 'ok');
    }

    cmd_remote(args, p) {
      if (args[0] === 'add') {
        const name = args[1] || 'origin';
        const url = args[2] || 'https://github.com/username/repo.git';
        this.remoteAdded = true;
        this.remoteUrl = url;
        p(`Remote '${name}' ditambahkan → ${url}`, 'ok');
        return;
      }
      if (args.includes('-v')) {
        if (!this.remoteAdded) { p('(belum ada remote)', 'dim'); return; }
        p(`origin  ${this.remoteUrl} (fetch)`);
        p(`origin  ${this.remoteUrl} (push)`);
        return;
      }
      if (!this.remoteAdded) { p('(belum ada remote) — git remote add origin <url>', 'dim'); return; }
      p(`origin  ${this.remoteUrl}`);
    }

    cmd_push(args, p) {
      const force = args.includes('--force') || args.includes('-f');
      const lease = args.includes('--force-with-lease');
      if (!this.remoteAdded) {
        p('fatal: remote belum ada. Jalankan: git remote add origin https://github.com/user/repo.git', 'err');
        return;
      }
      if (args.includes('--tags')) {
        const names = Object.keys(this.tags);
        if (!names.length) { p('(tidak ada tag untuk dikirim)', 'dim'); return; }
        p(`To ${this.remoteUrl}`, 'dim');
        names.forEach((n) => {
          this.remoteTags[n] = { ...this.tags[n] };
          p(` * [new tag]         ${n} -> ${n}`, 'ok');
        });
        p(`\u2713 ${names.length} tag terkirim. Tag tidak ikut terkirim oleh push biasa \u2014 harus --tags.`, 'ok');
        return;
      }
      const names = args.filter((a) => !a.startsWith('-'));
      const branch = names[1] || names[0] || this.branchName();
      if (!this.branches[branch]) { p(`error: branch '${branch}' tidak ada secara lokal`, 'err'); return; }
      const id = this.branches[branch];
      if (this.remoteBranches[branch] === id) { p('Everything up-to-date', 'dim'); return; }
      const before = this.remoteBranches[branch];
      if (before && !this.ancestors(id).has(before)) {
        if (!force && !lease) {
          p(`To ${this.remoteUrl}`, 'dim');
          p(` ! [rejected]        ${branch} -> ${branch} (non-fast-forward)`, 'err');
          p('error: push ditolak — commit di GitHub belum ada di lokalmu.', 'err');
          p('  Tarik dulu:  git pull   (lalu selesaikan konflik bila ada)', 'warn');
          p(`  Kalau kamu YAKIN ingin menimpa remote: git push --force-with-lease (perluas: bisa menghapus kerja orang lain)`, 'warn');
          return;
        }
        p(`(+) push paksa (${lease ? '--force-with-lease' : '--force'}) — riwayat di remote ditimpa. Rekan setim harus reset; jangan lakukan di main bersama.`, 'warn');
      }
      const count = [...this.ancestors(id)].length;
      this.remoteBranches[branch] = id;
      this.upstream = branch;
      p(`To ${this.remoteUrl}`, 'dim');
      p(`   ${before ? before + '..' + id : '* [new branch]'}  ${branch} -> ${branch}`, 'ok');
      p(`✓ ${count} commit terkirim ke GitHub. Sekarang orang lain bisa melihat kode ini.`, 'ok');
    }

    cmd_pull(args, p) {
      const wantRebase = args.includes('--rebase') || args.includes('-r');
      if (!this.remoteAdded) { p('fatal: remote belum ada', 'err'); return; }
      const branch = this.branchName();
      const remoteId = this.remoteBranches[branch];
      if (!remoteId) { p(`fatal: origin/${branch} belum ada di remote — jalankan push dulu (atau: git pull origin ${branch})`, 'err'); return; }
      if (remoteId === this.headCommitId()) { p('Already up to date.', 'dim'); return; }
      p(`Menarik origin/${branch} ...`, 'dim');
      if (this.rebasing) { p('error: rebase sedang berjalan. Selesaikan dulu (--continue / --abort).', 'err'); return; }

      if (wantRebase) {
        const onto = remoteId;
        const anc = this.ancestors(onto);
        const queue = [];
        let cur = this.headCommitId();
        while (cur && !anc.has(cur)) { queue.unshift(cur); cur = this.commits[cur].parents[0]; }
        if (!queue.length) {
          if (this.head.type === 'branch') this.branches[this.head.name] = onto;
          this.index = { ...this.commits[onto].tree };
          this.workdir = { ...this.commits[onto].tree };
          p(`Fast-forward ke origin/${branch} (${onto})`, 'ok');
          return;
        }
        this.rebasing = {
          onto, originalHead: this.headCommitId(), branch: this.branchName(),
          queue: queue.map((id) => this.commits[id]), current: null, done: [],
        };
        if (this.head.type === 'branch') this.branches[this.head.name] = onto;
        this.index = { ...this.commits[onto].tree };
        this.workdir = { ...this.commits[onto].tree };
        p(`pull --rebase: ${queue.length} commit lokal dipindah ke atas origin/${branch} (riwayat tetap lurus) …`, 'warn');
        this.replayQueue(p);
        return;
      }
      this.doMergeInto(remoteId, 'origin/' + branch, p);
    }

    cmd_fetch(args, p) {
      if (!this.remoteAdded) { p('fatal: remote belum ada', 'err'); return; }
      p('Fetch: mengambil info terbaru dari remote (tidak mengubah working directory kamu).', 'ok');
    }

    cmd_reflog(args, p) {
      const entries = this.reflog.slice(0, 12);
      if (!entries.length) { p('(reflog kosong \u2014 belum ada perpindahan HEAD)', 'dim'); return; }
      this.reflogUsed = true;
      entries.forEach((e, i) => {
        const c = this.commits[e.id];
        p(`HEAD@{${i}} ${e.id} ${c ? c.message : '(commit tidak ada)'}`, i === 0 ? 'ok' : 'dim');
      });
      p('reflog = riwayat perpindahan HEAD. Commit yang "hilang" masih ada di sini:', 'dim');
      p('  git reset --hard <id>   \u2192 balik ke posisi itu', 'dim');
      p('  git reflog              \u2192 lihat daftar ini lagi', 'dim');
    }

    cmd_show(args, p) {
      const ref = args.filter((a) => !a.startsWith('-'))[0] || 'HEAD';
      const id = this.resolve(ref);
      if (!id) { p(`fatal: '${ref}' tidak ditemukan`, 'err'); return; }
      const c = this.commits[id];
      p(`commit ${id}`, 'ok');
      p(`Author: ${c.author}`);
      p(`Message: ${c.message}`);
      p(`Parents: ${c.parents.join(', ') || '(root commit)'}`, 'dim');
      p('Files:');
      Object.keys(c.tree).forEach((f) => p(`  ${f}  (${String(c.tree[f]).split('\n').length} baris)`, 'dim'));
    }

    /* ---------- tag ---------- */
    cmd_tag(args, p) {
      const di = args.indexOf('-d');
      if (di >= 0) {
        const name = args.slice(di + 1).filter((a) => !a.startsWith('-'))[0];
        if (!name || !this.tags[name]) { p(`error: tag '${name || ''}' tidak ada`, 'err'); return; }
        delete this.tags[name];
        p(`Deleted tag '${name}'`, 'ok');
        return;
      }
      const annotated = args.includes('-a') || args.includes('--annotate');
      const mi = args.indexOf('-m');
      const msg = mi >= 0 ? args[mi + 1] : null;
      const pos = args.filter((a) => !a.startsWith('-') && a !== msg);
      const name = pos[0];

      if (!name) {
        const names = Object.keys(this.tags).sort();
        if (!names.length) { p('(belum ada tag \u2014 buat dengan: git tag v1.0.0)', 'dim'); return; }
        names.forEach((n) => {
          const t = this.tags[n];
          p(`${n}${t.annotated ? ' (beranotasi)' : ''}  ${t.id}  ${t.message || ''}`.replace(/\s+$/, ''), 'ok');
        });
        return;
      }
      if (this.tags[name]) { p(`fatal: tag '${name}' sudah ada`, 'err'); return; }
      const ref = pos[1];
      const id = ref ? this.resolve(ref) : this.headCommitId();
      if (!id) { p('fatal: belum ada commit untuk ditandai', 'err'); return; }
      this.tags[name] = { id, message: msg || '', annotated, time: ++this.time };
      this.tagUsed = true;
      p(`Tag ${annotated ? 'beranotasi' : 'ringan'} '${name}' dibuat di ${id} (${this.commits[id].message})`, 'ok');
      p('Tag bisa dipakai sebagai ref: git show ' + name + ' / git checkout ' + name, 'dim');
      p('Kirim ke GitHub: git push --tags  (push biasa TIDAK mengirim tag)', 'dim');
    }

    /* ---------- blame ---------- */
    cmd_blame(args, p) {
      const file = args.filter((a) => !a.startsWith('-'))[0];
      if (!file) { p('pemakaian: git blame <nama-file>', 'err'); return; }
      const headId = this.headCommitId();
      if (!headId) { p('fatal: belum ada commit', 'err'); return; }
      const content = this.workdir[file] !== undefined ? this.workdir[file] : this.commits[headId].tree[file];
      if (content === undefined) { p(`fatal: '${file}' tidak ada di repo`, 'err'); return; }

      const chain = [];
      let c = headId;
      while (c) { chain.push(c); c = this.commits[c].parents[0] || null; }
      const oldestFirst = chain.slice().reverse();
      const lines = String(content).split('\n');

      p(`Siapa yang terakhir mengubah tiap baris ${file}:`, 'ok');
      lines.forEach((line, i) => {
        let who = chain[0];
        if (line.trim()) {
          for (const cid of oldestFirst) {
            const t = this.commits[cid].tree[file];
            if (t !== undefined && String(t).split('\n').includes(line)) { who = cid; break; }
          }
        }
        const cc = this.commits[who];
        const num = String(i + 1).padStart(2, ' ');
        p(`${who} (${cc.author}, hari-${cc.time}) ${num}) ${line}`, who === headId ? 'ok' : '');
      });
      this.blameUsed = true;
      p('Commit paling atas = baris yang baru diubah; commit lama = baris warisan.', 'dim');
    }

    /* ---------- worktree ---------- */
    cmd_worktree(args, p) {
      const sub = args[0] || 'list';

      if (sub === 'list') {
        p('Daftar worktree (semua folder ini berbagi satu .git):', 'ok');
        this.wts.forEach((w, i) => {
          const h = i === this.wtCurrent ? this.head : w.state.head;
          const b = h.type === 'branch' ? '[' + h.name + ']' : '(detached ' + h.id + ')';
          const tag = w.main ? '   \u2190 folder utama' : '';
          p(`${w.path.padEnd(28)} ${b}${tag}`, i === this.wtCurrent ? 'gitadded' : '');
        });
        return;
      }

      if (sub === 'add') {
        const rest = args.slice(1);
        let newBranch = null;
        const bi = rest.indexOf('-b');
        if (bi >= 0) { newBranch = rest[bi + 1]; rest.splice(bi, 2); }
        const pos = rest.filter((a) => !a.startsWith('-'));
        const rawPath = pos[0];
        if (!rawPath) {
          p('pemakaian: git worktree add -b <branch-baru> <path> [<ref>]', 'err');
          return;
        }
        const full = this.normPath(this.currentPath(), rawPath);
        if (this.wts.some((w) => w.path === full)) { p(`fatal: ${full} sudah jadi worktree`, 'err'); return; }

        let baseId = null;
        let branch = null;
        if (newBranch) {
          if (this.branches[newBranch]) { p(`fatal: branch '${newBranch}' sudah ada`, 'err'); return; }
          baseId = this.resolve(pos[1] || 'HEAD');
          if (!baseId) { p(`fatal: '${pos[1] || 'HEAD'}' tidak dikenal`, 'err'); return; }
          this.branches[newBranch] = baseId;
          branch = newBranch;
        } else {
          const cand = pos[1];
          if (cand && this.branches[cand]) {
            const claimed = this.wtOfBranch(cand);
            if (claimed) {
              p(`fatal: '${cand}' sudah terbuka di worktree lain (${claimed.path})`, 'err');
              p('Satu branch hanya boleh terbuka di satu folder. Pilih branch lain, atau buat branch baru dengan -b.', 'dim');
              return;
            }
            branch = cand;
            baseId = this.branches[cand];
          } else {
            baseId = cand ? this.resolve(cand) : this.headCommitId();
            if (!baseId) { p(`fatal: '${cand || 'HEAD'}' tidak dikenal / belum ada commit`, 'err'); return; }
          }
        }

        this.saveWtState();
        const tree = { ...this.commits[baseId].tree };
        this.wts.push({
          path: full,
          main: false,
          state: {
            workdir: { ...tree },
            index: { ...tree },
            head: branch ? { type: 'branch', name: branch } : { type: 'detached', id: baseId },
          },
        });
        this.wtUsed = true;
        this.restoreSubsTo(full, this.commits[baseId]);
        p('Preparing worktree ' + (newBranch ? `(new branch '${branch}')` : branch ? `(checking out '${branch}')` : '(detached HEAD)'), 'dim');
        p(`HEAD is now at ${baseId} ${this.commits[baseId].message}`, 'dim');
        p(`\u2713 Worktree siap: ${full}`, 'ok');
        p(`Masuk ke sana: cd ${rawPath}   \u2014 folder ini punya isi file sendiri, tapi branch & commit-nya sama.`, 'title');
        return;
      }

      if (sub === 'remove' || sub === 'rm') {
        const raw = args.slice(1).filter((a) => !a.startsWith('-'))[0];
        if (!raw) { p('pemakaian: git worktree remove <path>', 'err'); return; }
        const full = this.normPath(this.currentPath(), raw);
        const i = this.wts.findIndex((w) => w.path === full);
        if (i < 0) { p(`fatal: '${raw}' bukan worktree yang dikenal (lihat: git worktree list)`, 'err'); return; }
        if (i === this.wtCurrent) { p('fatal: tidak bisa menghapus worktree yang sedang kamu pakai — cd ke folder lain dulu', 'err'); return; }
        const w = this.wts[i];
        const hid = w.state.head.type === 'branch' ? this.branches[w.state.head.name] : w.state.head.id;
        const tree = hid ? this.commits[hid].tree : {};
        const dirty = Object.keys({ ...tree, ...w.state.workdir }).some((f) => (tree[f] || '') !== (w.state.workdir[f] || ''));
        if (dirty && !args.includes('--force')) {
          p(`fatal: ${full} masih punya perubahan yang belum di-commit`, 'err');
          p('Commit dulu di dalamnya, atau paksa dengan: git worktree remove --force ' + raw, 'dim');
          return;
        }
        const bname = w.state.head.type === 'branch' ? w.state.head.name : null;
        this.wts.splice(i, 1);
        if (this.wtCurrent > i) this.wtCurrent--;
        p(`\u2713 Worktree ${full} dihapus.`, 'ok');
        if (bname) p(`Branch '${bname}' TIDAK ikut terhapus \u2014 masih ada di repo. Lihat: git branch`, 'dim');
        return;
      }

      p('pemakaian: git worktree list | git worktree add [-b <branch-baru>] <path> [<ref>] | git worktree remove <path>', 'err');
    }

    restoreSubsTo(path, commit) {
      const src = (commit && commit.subs) ? commit.subs : {};
      const w = this.wts.find((x) => x.path === path);
      if (w) w.subs = JSON.parse(JSON.stringify(src));
    }

    /* ---------- submodule ---------- */
    cmd_submodule(args, p) {
      const sub = args[0] || 'status';

      if (sub === 'add') {
        const rest = args.slice(1);
        const bi = rest.indexOf('-b');
        if (bi >= 0) rest.splice(bi, 2);
        const pos = rest.filter((a) => !a.startsWith('-'));
        const url = pos[0];
        if (!url) { p('pemakaian: git submodule add <url-repo> <folder>', 'err'); return; }
        const path = (pos[1] || url.split('/').pop().replace(/\.git$/, '')).replace(/\/+$/, '');
        if (this.submodules[path]) { p(`fatal: submodule di '${path}' sudah ada`, 'err'); return; }

        const id = this.newId();
        this.submodules[path] = { url, commit: id, init: true };
        const cur = this.workdir['.gitmodules'] || '';
        const block = `[submodule "${path}"]\n\tpath = ${path}\n\turl = ${url}`;
        this.workdir['.gitmodules'] = cur ? cur.replace(/\n+$/, '') + '\n' + block : block;
        this.index['.gitmodules'] = this.workdir['.gitmodules'];
        this.submoduleUsed = true;

        p(`Cloning into '${path}'...`, 'dim');
        p('remote: Enumerating objects: 24, done.', 'dim');
        p(`\u2713 Submodule ditambahkan: '${path}' dipin ke commit ${id}`, 'ok');
        p('Repo kamu tidak menyalin isi repo itu. Yang dicatat hanya: folder + url + satu titik pin commit.', 'dim');
        p(`Sudah di-stage. Lanjutkan: git commit -m "chore: tambah submodule ${path}"`, 'title');
        return;
      }

      if (sub === 'update' || sub === 'init') {
        const list = Object.entries(this.submodules);
        if (!list.length) { p('(tidak ada submodule untuk di-update)', 'dim'); return; }
        list.forEach(([path, sm]) => {
          if (!sm.init) {
            p(`Submodule '${path}' (${sm.url}) registered for path '${path}'`, 'dim');
            p(`Cloning into '${path}'...`, 'dim');
            sm.init = true;
          }
          p(`Submodule path '${path}': checked out '${sm.commit}'`, 'ok');
        });
        p('Selesai. Isi folder submodule sekarang terisi sesuai commit yang dipin repo ini.', 'dim');
        return;
      }

      if (sub === 'status') {
        const list = Object.entries(this.submodules);
        if (!list.length) { p('(repo ini tidak punya submodule)', 'dim'); return; }
        list.forEach(([path, sm]) => {
          p(`${sm.init ? ' ' : '-'}${sm.commit} ${path} (heads/main)`, sm.init ? '' : 'err');
        });
        p('Huruf "-" di depan = belum di-init (jalankan: git submodule update --init).', 'dim');
        p('Angka di depan = commit repo lain yang dipin oleh repo ini.', 'dim');
        return;
      }

      p('pemakaian: git submodule add <url> <path> | git submodule status | git submodule update --init', 'err');
    }

    /* ---------- fixture: clone ---------- */
    cmd_clone(args, p) {
      const url = args[0] || 'https://github.com/belajar/demo-app.git';
      this.reset();
      this.initialized = true;
      this.remoteAdded = true;
      this.remoteUrl = url;

      const fixtures = [
        { msg: 'Initial commit: struktur proyek', files: { 'README.md': '# Demo App\nAplikasi contoh untuk belajar Git.' } },
        { msg: 'feat: tambah file app.js', files: { 'app.js': 'function main() {\n  console.log("halo dunia");\n}', 'README.md': '# Demo App\nAplikasi contoh untuk belajar Git.' } },
        { msg: 'fix: perbaiki log pesan', files: { 'app.js': 'function main() {\n  console.log("halo, dunia!");\n}', 'README.md': '# Demo App\nAplikasi contoh untuk belajar Git.' } },
      ];
      let parent = null;
      for (const fx of fixtures) {
        const id = this.newId();
        this.commits[id] = { id, parents: parent ? [parent] : [], message: fx.msg, tree: { ...fx.files }, time: ++this.time, branch: 'main', author: 'tim-demo' };
        parent = id;
      }
      this.branches.main = parent;
      this.remoteBranches.main = parent;
      this.head = { type: 'branch', name: 'main' };
      this.index = { ...this.commits[parent].tree };
      this.workdir = { ...this.commits[parent].tree };
      p(`Cloning into 'demo-app'...`, 'dim');
      p(`remote: Enumerating objects: 9, done.`, 'dim');
      p(`✓ Ter-clone! 3 commit tersimpan di komputer kamu, remote origin sudah tersambung.`, 'ok');
      p('Coba: ls, git log --oneline, git switch -c fitur-saya', 'dim');
    }
  }

  function lastOut(p) { return p.out; }
  window.GitSim = GitSim;
  window.gsTokenize = tokenize;
})();
