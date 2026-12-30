/* =========================================================
   GitGraph — render graf commit (DAG) ke SVG dengan animasi
   ========================================================= */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const LANE_COLORS = ['#34d399', '#60a5fa', '#f472b6', '#fbbf24', '#a78bfa', '#22d3ee'];
  const seenCache = new WeakMap();

  function el(name, attrs) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function layout(sim) {
    const live = sim.reachable ? sim.reachable() : null;
    const ids = Object.keys(sim.commits).filter((id) => !live || live.has(id));
    const order = ids.slice().sort((a, b) => sim.commits[b].time - sim.commits[a].time);
    const rowOf = {};
    order.forEach((id, i) => { rowOf[id] = i; });

    const laneOf = {};
    const branchOrder = Object.keys(sim.branches).sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : a.localeCompare(b)));
    let lane = 0;
    for (const b of branchOrder) {
      let cur = sim.branches[b];
      while (cur && laneOf[cur] === undefined) {
        laneOf[cur] = lane;
        cur = sim.commits[cur].parents[0];
      }
      lane++;
    }
    for (const id of order) {
      if (laneOf[id] === undefined) { laneOf[id] = lane; }
      for (const p of sim.commits[id].parents) {
        if (laneOf[p] === undefined) laneOf[p] = laneOf[id];
      }
    }
    const maxLane = Math.max(0, ...Object.values(laneOf));
    return { order, rowOf, laneOf, maxLane };
  }

  function labelsFor(sim, id) {
    const out = [];
    for (const [name, cid] of Object.entries(sim.branches)) {
      if (cid === id) out.push({ text: name, kind: name === 'main' ? 'main' : 'branch', head: sim.head.type === 'branch' && sim.head.name === name });
    }
    for (const [name, cid] of Object.entries(sim.remoteBranches)) {
      if (cid === id) out.push({ text: 'origin/' + name, kind: 'remote' });
    }
    for (const [name, t] of Object.entries(sim.tags || {})) {
      if (t.id === id) out.push({ text: 'tag ' + name, kind: 'tag' });
    }
    return out;
  }

  const PILL_COLORS = {
    main: { fill: 'rgba(52,211,153,.16)', stroke: '#34d399', text: '#6ee7b7' },
    branch: { fill: 'rgba(96,165,250,.16)', stroke: '#60a5fa', text: '#93c5fd' },
    remote: { fill: 'rgba(251,191,36,.14)', stroke: '#fbbf24', text: '#fcd34d' },
    tag: { fill: 'rgba(192,132,252,.16)', stroke: '#c084fc', text: '#d8b4fe' },
  };

  window.GitGraph = {
    render(container, sim) {
      const prev = seenCache.get(container) || new Set();
      const fresh = new Set();
      const { order, rowOf, laneOf, maxLane } = layout(sim);
      const X = (l) => 34 + l * 56;
      const Y = (r) => 34 + r * 58;
      const pillText = (lb) => (lb.head ? 'HEAD→' : '') + lb.text;
      let maxPillW = 0;
      for (const id of order) {
        let w = 0;
        for (const lb of labelsFor(sim, id)) w += pillText(lb).length * 6.6 + 16 + 6;
        if (w > maxPillW) maxPillW = w;
      }
      const msgX = X(maxLane) + 18 + maxPillW;

      if (!order.length) {
        container.innerHTML = '<div class="graph-empty">Belum ada commit.<br><span>Jalankan <code>git init</code>, buat file, lalu <code>git commit -m "..."</code></span></div>';
        seenCache.set(container, new Set());
        return;
      }

      const maxMsg = Math.min(64, Math.max(...order.map((id) => sim.commits[id].message.length)));
      const width = msgX + 150 + maxMsg * 7.2;
      const height = Y(order.length - 1) + 60;

      const svg = el('svg', {
        viewBox: `0 0 ${width} ${height}`,
        width: '100%',
        height: Math.max(120, height),
        class: 'git-graph',
        preserveAspectRatio: 'xMinYMin meet',
      });

      // edges dulu (di belakang node)
      for (const id of order) {
        const c = sim.commits[id];
        for (const p of c.parents) {
          if (rowOf[p] === undefined) continue;
          const x1 = X(laneOf[id]), y1 = Y(rowOf[id]);
          const x2 = X(laneOf[p]), y2 = Y(rowOf[p]);
          const isNew = !prev.has(id);
          let d;
          if (x1 === x2) {
            d = `M ${x1} ${y1 + 9} L ${x2} ${y2 - 9}`;
          } else {
            const midY = (y1 + y2) / 2;
            d = `M ${x1} ${y1 + 9} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2 - 9}`;
          }
          const path = el('path', {
            d,
            fill: 'none',
            stroke: LANE_COLORS[laneOf[p] % LANE_COLORS.length],
            'stroke-width': 2,
            'stroke-opacity': 0.45,
            'stroke-linecap': 'round',
          });
          if (isNew) {
            path.setAttribute('class', 'g-edge-new');
            const len = Math.hypot(x2 - x1, y2 - y1) + 40;
            path.style.setProperty('--dash', len);
            path.setAttribute('stroke-dasharray', len);
          }
          svg.appendChild(path);
        }
      }

      // node + label
      for (const id of order) {
        const c = sim.commits[id];
        const x = X(laneOf[id]), y = Y(rowOf[id]);
        const color = LANE_COLORS[laneOf[id] % LANE_COLORS.length];
        const isMerging = sim.merging && sim.merging.targetId && c.id === sim.headCommitId();

        const g = el('g', { class: 'g-node-group' + (prev.has(id) ? '' : ' new') });
        if (isMerging) g.setAttribute('opacity', '0.55');

        const circle = el('circle', { cx: x, cy: y, r: 9, fill: '#0b1020', stroke: color, 'stroke-width': 2.5 });
        g.appendChild(circle);
        if (c.parents.length > 1) {
          g.appendChild(el('circle', { cx: x, cy: y, r: 3.5, fill: color }));
        }

        // pill label
        let px = x + 15;
        for (const lb of labelsFor(sim, id)) {
          const col = PILL_COLORS[lb.kind];
          const txt = pillText(lb);
          const w = txt.length * 6.6 + 16;
          g.appendChild(el('rect', {
            x: px, y: y - 9, rx: 9, ry: 9, width: w, height: 18,
            fill: col.fill, stroke: col.stroke, 'stroke-width': 1,
          }));
          const t = el('text', {
            x: px + w / 2, y: y + 4, 'text-anchor': 'middle',
            'font-size': 11, 'font-family': 'ui-monospace, monospace', fill: col.text,
          });
          t.textContent = txt;
          g.appendChild(t);
          px += w + 6;
        }

        const msg = el('text', { x: msgX, y: y + 4, 'font-size': 12.5, fill: '#cbd5e1', 'font-family': 'ui-sans-serif, system-ui' });
        const short = c.message.length > 46 ? c.message.slice(0, 45) + '…' : c.message;
        msg.textContent = short;
        g.appendChild(msg);

        const idt = el('text', { x: msgX + 150 + maxMsg * 7.2 - 62, y: y + 4, 'font-size': 11, fill: '#64748b', 'font-family': 'ui-monospace, monospace' });
        idt.textContent = id;
        g.appendChild(idt);

        svg.appendChild(g);
        if (!prev.has(id)) fresh.add(id);
      }

      container.innerHTML = '';
      container.appendChild(svg);
      seenCache.set(container, new Set(order));
    },

    reset(container) { seenCache.set(container, new Set()); },
  };
})();
