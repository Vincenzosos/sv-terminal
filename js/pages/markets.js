/* Market Maps (#/markets), 29 Nov 2026. The owner: "mi crei un altra pagina del sito e la dedichi solo a S&P e Nasdaq con
   le mappe, lasciando che lì [nel Markets Briefing] ci sia solo questo spazio delle notifiche giornaliere".
     the maps   the S&P 500's 200 largest companies and the Nasdaq 100 (tabs), each box sized by market value and colored
                by the session's move, every box with its company's logo where one fits, never over the words (fitBox); a
                sector's header zooms into its companies (phones: a sector is a tile, the smallest ones
                in a row of their own), a box opens the company's card;
     the moves  the session's five biggest falls and rises among the 200 largest, each with its sourced cause, lit on the
                map on request;
     the close  every market the edition carries: the exchange-traded products (their moves), then what has a level of
                its own (the US 10-year yield, the euro, Brent crude); "All the figures" with their days and sources.
   ?map=ndx opens the Nasdaq 100, ?map=cp lights the Claude Portfolio's holdings (its "See them on the S&P 500 map"), ?co=
   opens a company's card; an older #/news?map= link lands here (news.js). The data: the Markets Briefing's edition (GET
   /api/news/digest, newsroom.py). The words and numbers, the logo tiles, the dialogs and a company's card are news.js's
   kit (SVKit); the map's code moved here from news.js. Nodes are built with h() only. Styles: css/site.css (.mk-), css/skin.css (.mm-) and
   css/fix-maps.css. */
(function () {
  "use strict";
  const K = window.SVKit;
  if (!K || typeof Pages === "undefined") return;
  const { S, still, narrow, clamp, ok, LEGAL, dayOf, dayNum, weekday, dateOf, parts, F_LONG, pct, toneOf, money, plural, cap1, cleanName,
    rowOf, mapOf, boardOf, mapKeys, hasCard, tile, hasLogo, SOFT_MONO, textW, act, surface, show, closeDlg, eyebrow, anyDialog, syncURL,
    openCompany, extLink } = K;
  const M = { el: null, key: "spx", lit: null, T: null };     // the page: its element, the map on screen, what it lights

  /* ---------------------------------------------------------------- words and numbers of the markets */
  const FUNDS_NOTE = "Funds and commodities quoted by Lang & Schwarz (indicative, for personal use); Brent crude from Lang & Schwarz too (from FRED, with its dates, when no recent quote); the US 10-year yield from FRED. A fund's move is not its index's move.";
  const MAP_SOURCE = "Lang & Schwarz closes in US dollars, 23:00 Berlin; market values from shares outstanding in SEC filings.";
  const bp = (x) => `${x > 0 ? "+" : x < 0 ? MINUS : ""}${Math.abs(x)} bp`;
  /* a market's figures: the level for a rate, a yield or Brent; otherwise the change (a fund's price is not the index) */
  function tileFigures(t) {
    const chg = ok(t.change_bp) ? bp(t.change_bp) : pct(t.change, fmt.p2);
    const tone = ok(t.change_bp) ? toneOf(t.change_bp) : toneOf(t.change);
    let level = null;
    if (t.show_last && ok(t.last)) level = t.unit === "%" ? `${t.last.toFixed(2)}%` : t.unit === "$" ? `$${t.last.toFixed(2)}` : t.last.toFixed(4);
    return { chg, tone, level };
  }
  /* honest labels: the board's S&P 500 figure is the iShares fund's move, so it reads "S&P 500 ETF" */
  const labelOf = (b) => `${b.label}${/ETF/.test(b.what || "") ? " ETF" : ""}`;
  const chgEl = (b, cls) => {
    const f = tileFigures(b);
    return h("span", { class: [cls, f.tone].filter(Boolean).join(" ") || null, title: ok(b.change_bp) ? "basis points" : null }, f.chg);
  };
  const mapName = (key) => { const b = boardOf(key), mp = mapOf(key); return (b && b.label) || (mp && mp.index) || (key === "spx" ? "S&P 500" : key.toUpperCase()); };
  /* the map's companies, in words: "The 200 largest companies", "The Nasdaq-100 companies in the S&P 500" */
  const ofText = (mp) => {
    const of = String(mp.of || "");
    return cap1(!of || /^the largest\b/i.test(of) ? `the ${mp.n} largest companies` : of.replace(/\s+by market value$/i, ""));
  };
  /* green or red only when the figure as printed has a sign: "0.0%" stays white */
  const tone1 = (x) => (/[1-9]/.test(pct(x)) ? toneOf(x) : null);
  /* the day most figures share; a figure of another day says its own */
  const commonOf = (items) => {
    const n = new Map();
    items.forEach((b) => { if (b.as_of) n.set(b.as_of, (n.get(b.as_of) || 0) + 1); });
    return [...n.entries()].sort((a, b) => b[1] - a[1] || (b[0] > a[0] ? 1 : -1)).map((x) => x[0])[0] || "";
  };
  /* weekdays from one date to a later one (a figure's age against the day most figures share) */
  const bdays = (from, to) => {
    let d = dateOf(from), n = 0;
    const e = dateOf(to);
    if (isNaN(d) || isNaN(e)) return 0;
    while (d < e && n < 40) { d = new Date(d.getTime() + 864e5); if (d.getUTCDay() % 6 !== 0) n += 1; }
    return n;
  };
  /* the figures on the strip: none more than three weekdays older than the rest (FRED's Brent can lag a week); every
     figure stays in "All the figures" with its day */
  const fresh = (board) => { const c = commonOf(board); return board.filter((b) => !b.as_of || !c || bdays(b.as_of, c) <= 3); };
  const staleOf = (board) => { const f = fresh(board); return board.filter((b) => !f.includes(b)); };

  /* ================================================================ the map: a squarified treemap */
  function squarify(items, x, y, w, hgt) {
    const out = [];
    let rest = items.filter((it) => it.v > 0).sort((a, b) => b.v - a.v);
    const total = rest.reduce((a, b) => a + b.v, 0);
    if (!total || w <= 0 || hgt <= 0) return out;
    const k = (w * hgt) / total;
    const worst = (row, side) => {
      const s = row.reduce((a, b) => a + b.v * k, 0), mx = Math.max(...row.map((r) => r.v * k)), mn = Math.min(...row.map((r) => r.v * k));
      return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
    };
    while (rest.length) {
      const side = Math.min(w, hgt);
      const row = [rest[0]];
      let i = 1;
      while (i < rest.length && worst(row.concat(rest[i]), side) <= worst(row, side)) row.push(rest[i++]);
      const s = row.reduce((a, b) => a + b.v * k, 0);
      if (w >= hgt) {
        const rw = s / hgt;
        let yy = y;
        row.forEach((r) => { const rh = (r.v * k) / rw; out.push(Object.assign({}, r, { x, y: yy, w: rw, h: rh })); yy += rh; });
        x += rw; w -= rw;
      } else {
        const rh = s / w;
        let xx = x;
        row.forEach((r) => { const rw2 = (r.v * k) / rh; out.push(Object.assign({}, r, { x: xx, y, w: rw2, h: rh })); xx += rw2; });
        y += rh; hgt -= rh;
      }
      rest = rest.slice(row.length);
    }
    return out;
  }
  /* a move's color: graphite at zero, deepening to green or red by 3% (a signed number: the one place for them); both ends
     keep white type at 4.5:1 or more */
  function heat(m) {
    const t = Math.min(1, Math.abs(m || 0) / 0.03) ** 0.75;
    const base = [34, 38, 46], to = m >= 0 ? [24, 128, 74] : [196, 50, 58];
    const c = base.map((b, i) => Math.round(b + (to[i] - b) * t));
    return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  }
  function sectorsOf(mp) {
    const by = new Map();
    mp.rows.forEach((r) => {
      if (!by.has(r.s)) by.set(r.s, { name: r.s, cap: 0, wm: 0, rows: [] });
      const s = by.get(r.s);
      s.cap += r.c; s.wm += r.c * r.m; s.rows.push(r);
    });
    const known = new Map((mp.sectors || []).map((s) => [s.name, s]));
    return [...by.values()].map((s) => ({ name: s.name, cap: s.cap, rows: s.rows, move: known.has(s.name) ? known.get(s.name).move : s.wm / s.cap }))
      .sort((a, b) => b.cap - a.cap);
  }
  /* where a company's logo and words go in a map box of bw × bh (29 Nov 2026, the owner: the logo in every box, "in modo
     da non oscurare lo scritto"). Never one over the other:
     - tall enough: the logo above the ticker and its move (a smaller logo before the move is given up), else above the
       ticker alone;
     - low: the logo beside the ticker;
     - too small for any words: the logo alone (the ticker stays in the box's label and tooltip);
     - a company without a logo: the words alone, as before, or its monogram where no words fit.
     o: minLogo, cap (logo px), lsK (logo per side), fontMax, kw, kh (font per width, height), minT, minM (smallest ticker and
     move), mScale (move per ticker), mGap (padding under two lines), padW (side padding) */
  function fitBox(bw, bh, t, mv, o) {
    const side = Math.min(bw, bh), per = Math.max(0.1, textW(t, 10) / 10), room = bw - o.padW;
    const has = (px) => px >= o.minLogo && hasLogo(t, px);
    const capF = Math.min(o.fontMax, bw / o.kw, bh / o.kh, room / per);
    const moveFits = (font, lift) => o.mScale * font >= o.minM && bh + 0.5 >= lift + 2.6 * font + o.mGap &&
      textW(mv, o.mScale * font, 500) <= room;
    const sizes = [1, 0.75, 0.55].map((k) => {
      const ls = clamp(o.lsK * side * k, o.minLogo, o.cap);
      return SOFT_MONO.has(t) && ls > 28 ? 28 : ls;                  // these logos are drawn small only (hasLogo)
    }).filter(has);
    for (const ls of sizes) {                                       // the logo above the ticker and its move
      const two = Math.min(capF, (bh - ls - 4 - o.mGap) / 2.6);
      if (two >= o.minT && moveFits(two, ls + 4)) return { mode: "stack", ls, font: two, showT: true, showM: true };
    }
    for (const ls of sizes) {                                       // the logo above the ticker alone
      const one = Math.min(capF, bh - ls - 8);
      if (one >= o.minT) return { mode: "stack", ls, font: one, showT: true, showM: false };
    }
    for (let rf = Math.min(o.fontMax, 13, (bh - 4) * 0.62); rf >= o.minT; rf -= 1) {   // the logo beside the ticker
      const rl = Math.min(bh - 4, Math.round(rf * 1.45));
      if (has(rl) && rl + 4 + per * rf + o.padW <= bw) return { mode: "row", ls: rl, font: rf, showT: true, showM: false };
    }
    const al = Math.min(o.cap, Math.max(0.62 * side, side - 5));      // the logo alone, 8px or more in a narrow box
    if (al >= 8 && hasLogo(t, al)) return { mode: "logo", ls: al, font: 0, showT: false, showM: false };
    const showT = capF >= o.minT && bh >= capF + 4;                   // no logo here: the words alone
    if (!showT && side >= 16) return { mode: "logo", ls: Math.min(o.cap, 0.62 * side, side - 4), font: 0, showT: false, showM: false };   // or its monogram (tile)
    return { mode: "text", ls: 0, font: capF, showT, showM: showT && moveFits(capF, 0) };
  }
  const logoTile = (t, px) => tile(t, px, { floor: 9, cls: `is-flat${px < 18 ? " is-mini" : ""}` });
  /* a sector's name where the whole one does not fit: a medium name, then a short one, then a shorter form. Labels on the
     maps are set in the semi-condensed width (fix-maps.css), so they are measured in it */
  const SEC_SHORT = { "Information Technology": ["Technology", "Tech"], "Communication Services": ["Communication", "Comm."],
    "Consumer Discretionary": ["Discretionary", "Discr."], "Consumer Staples": ["Staples"], "Health Care": ["Health care", "Health"],
    "Real Estate": ["Real estate", "Real est.", "Realty"], Materials: ["Materials", "Mat."], Utilities: ["Utilities", "Util."],
    Industrials: ["Industrials", "Ind."], Financials: ["Financials", "Fin."], Energy: [] };
  let CX = null;
  function labelW(s, px, weight = 600, width = "semi-condensed") {
    if (!CX) CX = document.createElement("canvas").getContext("2d");
    CX.font = `${weight} ${width} ${px}px "Instrument Sans", system-ui, sans-serif`;
    return CX.measureText(s).width;
  }
  const secName = (name, room, px, width) => [name, ...(SEC_SHORT[name] || [])].find((n) => labelW(n, px, 600, width) <= room) || null;
  const px1 = (v) => `${v.toFixed(1)}px`;
  const legend = () => h("div", { class: "nw-legend", "aria-hidden": "true" }, ["−3%", "−2%", "−1%", "0%", "+1%", "+2%", "+3%"].map((x, i) =>
    h("span", { style: `background:${heat((i - 3) / 100)}` }, x)));

  /* the map you can use: sectors with their names (a header zooms into the sector), companies with their logos where they
     fit; a box opens the company's card. Phones: the sectors first, a sector opens its companies. */
  function treemap(mp, o) {
    const T = { mp, o, zoom: null, pick: null, layer: null, rects: [] };
    T.el = h("div", { class: `nw-tm${o.lit && o.lit.size ? " is-lit" : ""}`, role: "group",
      "aria-label": `${o.name || "The map"}: ${sectorsOf(mp).map((s) => `${s.name} ${pct(s.move)}`).join(", ")}` });
    let t = null, w0 = 0, h0 = 0;
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => {
        const w = T.el.clientWidth, hh = T.el.clientHeight;
        if (!w || !hh || (w === w0 && hh === h0)) return;
        clearTimeout(t);
        t = setTimeout(() => {                                  // a phone turned into a tablet (or back): its own map
          const ph = narrow(), was = T.zoom;
          if (ph !== !!T.o.phone) { T.o.phone = ph; T.zoom = null; }
          T.draw();
          if (was && !T.zoom && T.o.onZoom) T.o.onZoom(null, null);
        }, w0 ? 120 : 0);
      });
      ro.observe(T.el);
      T.stop = () => ro.disconnect();
    }
    T.setPick = (tk) => {
      T.pick = tk;
      T.el.classList.toggle("is-picking", !!tk);
      T.el.querySelectorAll(".nw-tm-box").forEach((b) => b.classList.toggle("is-pick", b.dataset.t === tk));
      const b = tk && T.el.querySelector(`.nw-tm-box[data-t="${CSS.escape(tk)}"]`);
      if (b) rove(T, b);
    };
    T.draw = () => { w0 = T.el.clientWidth; h0 = T.el.clientHeight; tmDraw(T); };
    /* one tab stop in the map (its boxes and its sectors' headers): the arrow keys move to the nearest one that way, Home
       and End to the first and the last */
    T.el.addEventListener("keydown", (e) => {
      const b = e.target.closest && e.target.closest(TM_STOPS);
      if (!b || e.altKey || e.ctrlKey || e.metaKey) return;
      const all = [...T.el.querySelectorAll(TM_STOPS)];
      const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      let to = null;
      if (e.key === "Home") to = all[0];
      else if (e.key === "End") to = all[all.length - 1];
      else if (dir) {
        const c = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
        const [x0, y0] = c(b);
        let best = Infinity;
        all.forEach((el) => {
          if (el === b) return;
          const [x1, y1] = c(el), along = (x1 - x0) * dir[0] + (y1 - y0) * dir[1], across = Math.abs((x1 - x0) * dir[1] + (y1 - y0) * dir[0]);
          if (along <= 1) return;
          const score = along + 2 * across;
          if (score < best) { best = score; to = el; }
        });
      } else return;
      e.preventDefault();
      e.stopPropagation();
      if (to) { rove(T, to); to.focus({ preventScroll: true }); }
    });
    return T;
  }
  const TM_STOPS = ".nw-tm-box, .nw-tm-tile, .nw-tm-sh";
  function rove(T, el) {
    T.el.querySelectorAll(TM_STOPS).forEach((b) => { b.tabIndex = b === el ? 0 : -1; });
  }
  function tmDraw(T) {
    const W = T.el.clientWidth, H = T.el.clientHeight;
    if (!W || !H) return;
    const nodes = [], lit = T.o.lit || new Set();
    T.pills = [];
    const heads = [];
    const secs = sectorsOf(T.mp);
    const ph = T.o.phone ? phoneRects(secs, W, H, lit) : null;
    T.rects = ph ? [...ph.big, ...ph.small] : squarify(secs.map((s) => ({ v: s.cap, s })), 0, 0, W, H);
    if (T.zoom) {
      const s = secs.find((x) => x.name === T.zoom);
      if (s) tmBoxes(T, s.rows, 0, 0, W, H, nodes, lit);
    } else if (ph) {
      ph.big.forEach((sr) => nodes.push(tmSector(T, sr, lit)));
      if (ph.small.length) nodes.push(h("p", { class: "mm-strip", style: `top:${px1(ph.top)}` }, `The smallest ${ph.small.length > 1 ? "sectors" : "sector"}, not to scale`));
      ph.small.forEach((sr) => nodes.push(tmSector(T, sr, lit, true)));
    } else {
      T.rects.forEach((sr) => {
        /* the sector's label: its name and its move; in a narrow sector a shorter name, then the name alone (the whole
           label is in its tooltip). A sector too small for any name has none: its boxes' tooltips say it */
        const mv = pct(sr.s.move), space = sr.w - 2 - 6;
        const both = secName(sr.s.name, space - 5 - labelW(mv, 14), 14), nm = both || secName(sr.s.name, space, 14);
        const head = nm && sr.h >= 40 ? 22 : 0;
        if (head) {
          heads.push({ x: sr.x, y: sr.y, w: sr.w, h: head });
          nodes.push(h("button", { type: "button", class: "nw-tm-sh", "data-s": sr.s.name, style: `left:${px1(sr.x + 1)};top:${px1(sr.y)};width:${px1(sr.w - 2)}`,
            title: nm === sr.s.name && both ? null : `${sr.s.name} ${mv}`,
            "aria-label": `${sr.s.name}, ${mv}: zoom into its companies`, onclick: (e) => { if (!stale(T, e)) zoomIn(T, sr.s.name); } },
          h("span", { class: "n" }, nm), both ? h("span", { class: tone1(sr.s.move) }, mv) : null));
        }
        tmBoxes(T, sr.s.rows, sr.x + 1, sr.y + head + 1, sr.w - 2, sr.h - head - 2, nodes, lit);
      });
    }
    /* the tickers of the lit boxes too small to hold one: over the box, else under it, at its right or at its left: the
       first place inside the map that covers no sector's label and no other ticker */
    const set = [];
    T.pills.sort((a, b) => a.l - b.l).forEach((p) => {
      const pw = labelW(p.t, 13) + 14, ph2 = 20, x0 = clamp((p.l + p.r - pw) / 2, 0, Math.max(0, W - pw)), y0 = clamp(p.y + (p.h - ph2) / 2, 0, H - ph2);
      const free = (a) => a.x >= 0 && a.y >= 0 && a.x + pw <= W && a.y + ph2 <= H &&
        ![...heads, ...set, ...T.pills.filter((q) => q !== p).map((q) => ({ x: q.l, y: q.y, w: q.r - q.l, h: q.h }))].some((q) => a.x < q.x + q.w && q.x < a.x + pw && a.y < q.y + q.h && q.y < a.y + ph2);
      const over = { x: x0, y: p.y - ph2 - 2 };
      const at = [over, { x: x0, y: p.y + p.h + 3 }, { x: p.r + 2, y: y0 }, { x: p.l - pw - 2, y: y0 }].find(free) || { x: x0, y: Math.max(0, over.y) };
      set.push({ x: at.x, y: at.y, w: pw, h: ph2 });
      nodes.push(h("span", { class: "nw-tm-pill", "aria-hidden": "true", style: `left:${px1(at.x)};top:${px1(at.y)};width:${px1(pw)}` }, p.t));
    });
    /* drawn again (a resize, the header growing a line): the box or the tile that had the focus keeps it */
    const a = document.activeElement, sel = a && T.el.contains(a) && a.dataset
      ? (a.dataset.t ? `[data-t="${CSS.escape(a.dataset.t)}"]` : a.dataset.s ? `[data-s="${CSS.escape(a.dataset.s)}"]` : null) : null;
    T.layer = h("div", { class: "nw-tm-layer" }, nodes);
    T.el.replaceChildren(T.layer);
    const isBox = (n) => n.classList && (n.classList.contains("nw-tm-box") || n.classList.contains("nw-tm-tile"));
    const stops = nodes.filter((n) => isBox(n) || (n.classList && n.classList.contains("nw-tm-sh")));
    const back = sel && T.el.querySelector(sel);
    const cur = (back && stops.includes(back) && back) || stops.find((n) => T.pick && n.dataset.t === T.pick) || stops.find(isBox) || stops[0];
    stops.forEach((n) => { n.tabIndex = n === cur ? 0 : -1; });
    if (back) back.focus({ preventScroll: true });
  }
  /* a double click, or a click that lands within 400ms of the map opening (the second click of the one that opened it),
     opens nothing */
  const stale = (T, e) => (e && e.detail > 1) || !!(T.o.fresh && T.o.fresh());
  function tmBoxes(T, rows, x, y, w, hgt, nodes, lit) {
    squarify(rows.map((r) => ({ v: r.c, r })), x, y, w, hgt).forEach((c) => {
      const bw = c.w - 1, bh = c.h - 1;
      if (bw <= 0.5 || bh <= 0.5) return;
      const r = c.r, mv = pct(r.m), on = lit.has(r.t);
      /* its logo in every box where one fits, never over the words (fitBox): the ticker, whole, at 9px or more, the move at
         11px or more */
      const f = fitBox(bw, bh, r.t, mv, { minLogo: 10, cap: 40, lsK: 0.32, fontMax: 24, kw: 4.2, kh: 3.4, minT: 9, minM: 11,
        mScale: 0.78, mGap: 8, padW: 6 });
      let font = f.font, showT = f.showT;
      const showM = f.showM;
      if (on && !showT) {                                     // a lit box always names its company
        if (!f.ls && textW(r.t, 9) <= bw - 2 && bh >= 11) { font = 9; showT = true; }
        else {
          T.pills.push({ t: r.t, l: c.x, r: c.x + bw + 1, y: c.y, h: bh });
        }
      }
      const cls = `nw-tm-box${f.mode === "row" ? " is-row" : ""}${on ? " is-lit" : ""}${T.pick === r.t ? " is-pick" : ""}`;
      nodes.push(h("button", { type: "button", class: cls, "data-t": r.t, "aria-label": `${r.n} (${r.t}), ${mv}`,
        style: `left:${px1(c.x + 0.5)};top:${px1(c.y + 0.5)};width:${px1(bw)};height:${px1(bh)};background:${heat(r.m)};font-size:${Math.max(1, font).toFixed(1)}px`,
        onclick: (e) => { if (!stale(T, e) && T.o.onBox) T.o.onBox(r.t, e.currentTarget); } },
      f.ls ? logoTile(r.t, f.ls) : null, showT ? h("b", {}, r.t) : null, showM ? h("i", {}, mv) : null));
    });
  }
  /* phones (22 Dec 2026, no tile without its words): the sectors as tiles, their areas in proportion; the smallest ones, too
     small there for a name and a move, stand in a row of their own under the map, said not to be to scale */
  const heldIn = (s, lit) => s.rows.filter((r) => lit.has(r.t)).sort((a, b) => b.c - a.c);
  function phoneRects(secs, W, H, lit) {
    const big = secs.slice(), small = [], LABEL = 28;
    const holds = (r) => r.h - 2 >= 54 && !!secName(r.s.name, r.w - 18, 14) && labelW(pct(r.s.move), 18, 700, "condensed") <= r.w - 18;
    for (;;) {
      const lines = Math.max(0, ...small.map((s) => Math.min(3, heldIn(s, lit).length)));
      const row = Math.max(58, lines ? 62 + 24 * lines : 0), top = small.length ? H - row - LABEL : H;
      const rects = squarify(big.map((s) => ({ v: s.cap, s })), 0, 0, W, top);
      if (rects.every(holds) || small.length === 5 || big.length === 1) {
        const w = W / (small.length || 1);
        return { big: rects, top, small: small.map((s, i) => ({ s, x: i * w, y: H - row, w, h: row })) };
      }
      small.unshift(big.pop());                                 // sectorsOf sorts them: the last is the smallest
    }
  }
  /* a sector's tile, colored by its move: its name (a shorter one in a narrow tile), its move and the logos of its largest
     companies. In a lit view (the movers, the portfolio) the lit companies are listed inside their tiles instead: logo,
     ticker, move. */
  function tmSector(T, sr, lit, strip) {
    const s = sr.s, w = sr.w - 2, hh = sr.h - 2, mv = pct(s.move), held = heldIn(s, lit);
    const wide = !strip && w >= 110 && hh >= 84, pad = wide ? 10 : strip ? 6 : 8, inner = w - 2 * pad;
    const nPx = wide ? 16 : 14, nH = wide ? 19 : 17, mPx = wide ? 24 : 18;
    const words = wide && s.name.split(" ").every((x) => labelW(x, nPx) <= inner);     // on two lines when it needs them
    let name = words ? s.name : secName(s.name, inner, nPx, strip ? "condensed" : undefined) || s.name;
    let top = nH * (words && labelW(name, nPx) > inner ? 2 : 1) + 3;
    const least = 2 * pad + mPx + 6 + 24 * held.length;
    if (held.length && top > nH + 3 && hh < top + least) { name = secName(s.name, inner, nPx) || name; top = nH + 3; }   // one line leaves room for its companies
    let moved = true, kids = null;
    if (held.length) {
      /* the lit companies, one line each (the logo goes first where the line is too narrow; then the sector's own move,
         where the lines need its room) */
      const width = wide ? "semi-condensed" : "condensed";
      const needW = (r, logo) => (logo ? 24 : 0) + labelW(r.t, 14, 600, width) + 5 + labelW(pct(r.m), 14, 600, width);
      const logo = held.every((r) => needW(r, true) <= inner);
      let room = hh - 2 * pad - top - mPx - 6;
      if (Math.floor((room + 3) / 24) < held.length) { moved = false; room += mPx + 6; }
      const fit = Math.max(0, Math.floor((room + 3) / 24)), shown = fit >= held.length ? held : held.slice(0, Math.max(0, fit - 1));
      const rest = held.length - shown.length;
      kids = h("span", { class: "rows" }, shown.map((r) => h("span", { class: "row" },
        logo ? tile(r.t, 18, { cls: "is-flat" }) : null, h("b", {}, r.t), needW(r, false) <= inner ? h("i", {}, pct(r.m)) : null)),
      rest && fit ? h("span", { class: "row is-more" }, shown.length ? `+${rest} more` : plural(rest, "company", "companies")) : null);
    } else if (!strip) {
      const free = hh - 2 * pad - top - mPx - 8, ls = w >= 120 && free >= 28 ? 28 : free >= 22 ? 22 : 0;
      const n = clamp(Math.floor((inner + 6) / (ls + 6)), 1, w >= 240 ? 7 : 3);
      if (ls) kids = h("span", { class: "ls" }, s.rows.slice().sort((a, b) => b.c - a.c).slice(0, n).map((r) => tile(r.t, ls)));
    }
    return h("button", { type: "button", class: `nw-tm-tile${held.length ? " is-lit" : ""}${wide ? "" : " is-small"}${strip ? " is-strip" : ""}`, "data-s": s.name,
      style: `left:${px1(sr.x + 1)};top:${px1(sr.y + 1)};width:${px1(w)};height:${px1(hh)};background:${heat(s.move)}`,
      "aria-label": `${s.name}, ${mv}${held.length ? `, lit: ${held.map((r) => `${r.n} ${pct(r.m)}`).join(", ")}` : ""}: show its ${s.rows.length} companies`,
      onclick: (e) => { if (!stale(T, e)) zoomIn(T, s.name); } },
    h("span", { class: "n" }, name, !moved && labelW(`${name}  ${mv}`, nPx) <= inner ? ` ${mv}` : null), moved ? h("span", { class: "m" }, mv) : null, kids);
  }
  /* a zoom that grows from the sector's place (FLIP, 360ms), and back */
  function flip(layer, r, W, H, inward) {
    if (still() || !layer || !r) return;
    const sx = r.w / W, sy = r.h / H;
    const from = inward ? `translate(${r.x}px, ${r.y}px) scale(${sx}, ${sy})` : `translate(${-r.x / sx}px, ${-r.y / sy}px) scale(${1 / sx}, ${1 / sy})`;
    layer.animate([{ transform: from, opacity: 0.35 }, { transform: "none", opacity: 1 }], { duration: 360, easing: "cubic-bezier(.2, .7, .2, 1)" });
  }
  function zoomIn(T, name) {
    const r = T.rects.find((x) => x.s.name === name);
    T.zoom = name;
    tmDraw(T);
    flip(T.layer, r, T.el.clientWidth, T.el.clientHeight, true);
    if (T.o.onZoom) T.o.onZoom(name);
  }
  function zoomOut(T) {
    const name = T.zoom;
    T.zoom = null;
    tmDraw(T);
    flip(T.layer, T.rects.find((x) => x.s.name === name), T.el.clientWidth, T.el.clientHeight, false);
    if (T.o.onZoom) T.o.onZoom(null, name);
  }
  /* a card that follows the pointer over the boxes (mouse only): logo, name, ticker and sector, the move, the market value */
  function mapTip(T, hostEl) {
    const tip = h("div", { class: "nw-tip", hidden: true, "aria-hidden": "true" });
    hostEl.append(tip);
    let cur = null;
    T.el.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const b = e.target.closest && e.target.closest(".nw-tm-box");
      const x = b && rowOf(b.dataset.t);
      if (!x) { tip.hidden = true; cur = null; return; }
      if (cur !== b.dataset.t) {
        cur = b.dataset.t;
        const r = x.r;
        tip.replaceChildren(tile(r.t, 28), h("span", { class: "nm" }, h("b", {}, r.n), h("span", {}, `${r.t}, ${r.s}`)),
          h("span", { class: "fg" }, h("b", { class: tone1(r.m) }, pct(r.m)), h("span", {}, `${money(r.c)} market value`)));
      }
      tip.hidden = false;
      const hr = hostEl.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      let px = e.clientX - hr.left + 14, py = e.clientY - hr.top + 14;
      if (px + tw > hr.width - 8) px = e.clientX - hr.left - 14 - tw;
      if (py + th > hr.height - 8) py = e.clientY - hr.top - 14 - th;
      tip.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
    });
    T.el.addEventListener("pointerleave", () => { tip.hidden = true; cur = null; });
    T.el.addEventListener("pointerdown", () => { tip.hidden = true; });
  }

  /* ================================================================ the close and the moves */
  /* the close: every fresh figure (22 Dec 2026), first the products whose price is not their index's level (their move
     alone), then the rates and prices that have a level of their own; one of an earlier day says its day beside its name;
     one more than three weekdays old is left out here (named in the note) and stays in "All the figures" */
  const GROUPS = [["Stocks", ["spx", "ndx", "sx5e", "dax", "ftsemib", "nikkei"]], ["Rates and currencies", ["us10y", "eurusd"]]];
  const grouped = (board) => {
    const named = new Set(GROUPS.flatMap((g) => g[1]));
    return [...GROUPS.map(([title, keys]) => ({ title, items: board.filter((b) => keys.includes(b.key)) })),
      { title: "Commodities and crypto", items: board.filter((b) => !named.has(b.key)) }].filter((g) => g.items.length);
  };
  const nameIn = (b) => (b.key === "us10y" ? "US 10-year yield" : labelOf(b));
  function closeStrip(board) {
    const shown = fresh(board), out = staleOf(board);
    const common = commonOf(shown);
    const table = (title, items, level) => (items.length ? h("table", { class: "mm-ct" },
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, title), level ? h("th", { scope: "col", class: "lv" }, "Level") : null, h("th", { scope: "col", class: "c" }, "Move"))),
      h("tbody", {}, items.map((b) => {
        const f = tileFigures(b), other = b.as_of && b.as_of !== common;
        return h("tr", { class: "mm-c", title: `${b.what || labelOf(b)}, ${b.source}${b.as_of ? `, ${dayOf(b.as_of)}` : ""}` },
          h("th", { scope: "row" }, nameIn(b), other ? [" ", h("small", { class: "nw-nb" }, dayOf(b.as_of))] : null),
          level ? h("td", { class: "lv" }, f.level || "") : null, h("td", { class: "c" }, chgEl(b)));
      }))) : null);
    const rows = grouped(shown).flatMap((g) => g.items);
    return h("section", { class: "mm-close", id: "mk-close", "aria-labelledby": "mk-close-h" },
      h("div", { class: "mm-h" }, h("h2", { id: "mk-close-h", tabindex: "-1" }, "The close"), common ? h("p", {}, dayOf(common)) : null),
      h("div", { class: "mm-cts" }, table("Exchange-traded products", rows.filter((b) => !b.show_last), false),
        h("div", { class: "mm-cb" }, table("Rates and prices", rows.filter((b) => b.show_last), true),
          h("p", { class: "mm-note" }, "A fund's move is not its index's move.",
            out.length ? ` Left out as out of date: ${out.map((b) => `${labelOf(b)} (last quote ${dayOf(b.as_of)})`).join(", ")}.` : "", " ",
            h("button", { type: "button", class: "nw-link", onclick: () => openMarkets() }, "All the figures and their sources")))));
  }
  /* the biggest moves: the falls and the rises, each a row (logo, name and ticker, the move as a bar, the move) and, when the
     desks wrote one, the reason under it, linked to its source. The bars of both lists share one scale */
  function moversBlock(mv) {
    const five = (list) => (list || []).slice(0, 5), down = five(mv.down), up = five(mv.up);
    const top = Math.max(0, ...[...down, ...up].map((x) => Math.abs(x.move) || 0));
    const row = (x) => {
      const card = hasCard(x.ticker);
      const line = h(card ? "button" : "div", { type: card ? "button" : null, class: "mm-mv-l", onclick: card ? () => openCompany(x.ticker) : null,
        "aria-label": card ? `${cleanName(x.name)} (${x.ticker}), ${pct(x.move)}: its card` : null },
      tile(x.ticker, 40), h("span", { class: "id" }, h("b", {}, cleanName(x.name)), h("small", {}, x.ticker)),
      h("span", { class: "gauge", "aria-hidden": "true" }, h("i", { style: `width:${top > 0 ? ((100 * (Math.abs(x.move) || 0)) / top).toFixed(1) : 0}%` })),
      h("span", { class: `mv ${tone1(x.move) || ""}`.trim() }, pct(x.move)));
      return h("li", { class: `mm-mv${x.move < 0 ? " is-down" : ""}` }, line, x.why ? h("p", { class: "why" }, x.url ? extLink(x.url, cap1(x.why)) : cap1(x.why)) : null);
    };
    const group = (title, list) => (list.length ? h("div", { class: "mm-mg" }, h("h3", {}, title), h("ul", {}, list.map(row))) : null);
    return [group("Falls", down), group("Rises", up)];
  }
  /* "All the figures": groups in a grid, each figure with its day and source when they differ from its group's */
  function openMarkets() {
    const d = surface("markets", "modal");
    const board = S.D.board || [];
    const groups = grouped(board);
    const blocks = groups.map((g) => {
      const tally = new Map();
      g.items.forEach((b) => { const k = `${b.as_of}|${b.source}`; tally.set(k, (tally.get(k) || 0) + 1); });
      const common = [...tally.entries()].sort((a, b) => b[1] - a[1] || (b[0] > a[0] ? 1 : -1))[0][0];
      const [cDay, cSrc] = common.split("|");
      return h("section", { class: "nw-mk-g" },
        h("h3", { class: "nw-mk-h" }, g.title, h("span", { class: "nw-mk-hd" }, ` ${dayOf(cDay)}, `, h("span", { class: "nw-nb" }, cSrc))),
        h("div", { class: "nw-mk-grid" }, g.items.map((b) => {
          const f = tileFigures(b);
          return h("div", { class: "nw-mk" },
            h("p", { class: "nw-mk-k" }, labelOf(b), mapOf(b.key) ? h("button", { type: "button", class: "nw-tag", onclick: () => { closeDlg(d); pick(b.key); toMap(); } }, "Map") : null),
            h("p", { class: "nw-mk-v" }, f.level ? [h("span", {}, f.level), " ", chgEl(b, "nw-mk-c")] : chgEl(b)),
            `${b.as_of}|${b.source}` !== common ? h("p", { class: "nw-mk-d" }, `${dayOf(b.as_of)}, ${b.source}`) : null);
        })));
    });
    show(d, eyebrow(`The close, ${dayOf(commonOf(board))}`), [h("h2", { id: "nw-markets-h", class: "nw-dlg-ttl" }, "All the figures"), blocks,
      h("p", { class: "nw-note" }, FUNDS_NOTE, (S.D.moves || {}).source ? ` The biggest moves: ${S.D.moves.source}.` : null)]);
  }

  /* ================================================================ the page */
  const ready = () => window.dispatchEvent(new Event("sv:ready"));   // the page is on screen: the brand loader may lift
  const quiet = (status, ...kids) => h("div", { class: "bf mk-page is-quiet" }, h("header", { class: "bf-mast bf-w" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Market Maps"),
    h("p", { class: "bf-ed", role: status ? "status" : null }, ...kids)));
  /* the session the maps show: "Friday 27 November 2026 close" */
  function closeLine(mp) {
    const d = dateOf(mp.as_of), p = isNaN(d) ? null : parts(F_LONG, d);
    return p ? `${p.weekday} ${p.day} ${p.month} ${p.year} close` : "The last close";
  }
  /* the page (22 Dec 2026): the map first, its index chosen by name; then the moves and the close side by side, one height.
     The map's title is on screen only when it says more than the chosen index does (lit companies, a sector) */
  function pageView(D) {
    const keys = mapKeys(), mp = mapOf("spx");
    M.keys = keys;
    M.h2 = h("h2", { id: "mk-map-h", class: "mm-t", tabindex: "-1" });
    M.sub = h("p", { class: "mm-sub" });
    M.extra = h("div", { class: "mk-lit", hidden: true });
    M.holder = h("div", { class: "nw-l-map mk-map" });
    M.back = h("button", { type: "button", class: "nw-back nw-l-back", hidden: true, onclick: () => { if (M.T && M.T.zoom) zoomOut(M.T); } }, "All sectors");
    M.tabs = keys.length > 1 ? keys.map((k) => h("button", { type: "button", "aria-pressed": "false", onclick: () => { if (k !== M.key || M.lit) pick(k); else if (M.T && M.T.zoom) zoomOut(M.T); } }, mapName(k))) : [];
    M.w = h("div", { class: "mm-w" }, M.back, M.h2, M.sub);
    const seg = M.tabs.length ? h("div", { class: "mm-tabs", role: "group", "aria-label": "Index" }, M.tabs) : null;
    const mapSec = h("section", { class: "mm-map", id: "mk-map", "aria-labelledby": "mk-map-h" },
      h("div", { class: "mm-bar" }, seg, M.w), M.extra, M.holder,
      h("div", { class: "mm-foot" }, legend(), h("p", {}, MAP_SOURCE)));
    mapSec.addEventListener("keydown", (e) => { if (e.key === "Escape" && M.T && M.T.zoom && !anyDialog()) { e.preventDefault(); zoomOut(M.T); } });
    const mv = D.moves || {};
    const moves = (mv.down || []).length || (mv.up || []).length ? h("section", { class: "mm-moves", id: "mk-moves", "aria-labelledby": "mk-moves-h" },
      h("div", { class: "mm-h" }, h("h2", { id: "mk-moves-h", tabindex: "-1" }, "The biggest moves"), h("p", {}, `Among the ${(D.map || {}).n || 200} largest S&P 500 companies, ${dayOf(mv.as_of)}`)),
      h("div", { class: "mm-mgs" }, moversBlock(mv)),
      h("p", { class: "mm-note" }, act({ label: "See them on the map", run: () => { litMoves(); toMap(); } }),
        mv.source && !MAP_SOURCE.startsWith(mv.source.replace(/\s*\(.*$/, "")) ? h("span", {}, `${mv.source}.`) : null)) : null;     // the map's source line says it
    const board = D.board || [];
    return h("div", { class: "bf mk-page" },
      h("header", { class: "bf-mast bf-w" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Market Maps"), h("p", { class: "bf-ed" }, closeLine(mp))),
      h("div", { class: "bf-w" }, mapSec, h("div", { class: "mm-two" }, moves, board.length ? closeStrip(board) : null),
        h("footer", { class: "bf-foot" }, h("p", {}, LEGAL, " What drives these moves is in ", h("a", { href: "#/news" }, "Market Themes"), "."))));
  }
  /* the map of `k`, lit (the Claude Portfolio's holdings, the biggest moves) or whole */
  function pick(k, lit = null) {
    if (M.T && M.T.stop) M.T.stop();
    const mp = mapOf(k);
    if (!mp) return;
    M.key = k;
    M.lit = lit;
    const b = boardOf(k), name = lit ? lit.title : `The ${mapName(k)} map`;
    /* the line over the map: what it shows; in a sector, one line: the way back, the sector, its move, its companies */
    const head = (s) => {
      M.back.hidden = !s;
      M.w.classList.toggle("is-zoom", !!s);
      M.h2.classList.toggle("sr-only", !lit && !s);
      M.extra.hidden = !lit || !!s;
      if (s) {
        const on = lit ? s.rows.filter((r) => lit.set.has(r.t)).length : 0;
        M.h2.replaceChildren(h("span", { class: "is-long" }, s.name), h("span", { class: "is-short" }, (SEC_SHORT[s.name] || [])[0] || s.name), " ",
          h("span", { class: tone1(s.move) || null }, pct(s.move)));
        M.sub.replaceChildren(on ? `${on} of ${s.rows.length} ${lit.word}` : plural(s.rows.length, "company", "companies"));
        return;
      }
      M.h2.replaceChildren(name);
      M.sub.replaceChildren(`${lit ? lit.sub : `${ofText(mp)}, sized by market value, colored by ${weekday(mp.as_of)}'s move`}.`,
        ...(!lit && b ? [" ", h("span", { class: "nw-nb" }, labelOf(b), " ", chgEl(b))] : []));
    };
    head(null);
    M.tabs.forEach((x, i) => x.setAttribute("aria-pressed", String(M.keys[i] === k && !lit)));
    M.extra.replaceChildren(...(lit ? [lit.line || null, act({ label: "Show every company", run: () => pick(k) })].filter(Boolean) : []));
    const T = treemap(mp, { phone: narrow(), name, lit: lit ? lit.set : null, fresh: () => false,
      onBox: (t) => { T.setPick(t); openCompany(t, "map"); },
      onZoom: (zoom, from) => {
        head(zoom ? sectorsOf(mp).find((x) => x.name === zoom) : null);
        const a = document.activeElement, lost = !a || a === document.body || !document.contains(a) || a === M.back;
        if (zoom && (lost || M.holder.contains(a))) M.back.focus({ preventScroll: true });
        else if (!zoom && lost) { const to = [...T.el.querySelectorAll("[data-s]")].find((x) => from && x.dataset.s === from) || T.el.querySelector("[tabindex='0']"); if (to) to.focus({ preventScroll: true }); }
      } });
    M.T = T;
    M.holder.replaceChildren(T.el);
    mapTip(T, M.holder);
    if (M.holder.isConnected) T.draw();
    S.url.map = lit && lit.url ? lit.url : k === "spx" ? null : k;
    syncURL();
  }
  const toMap = () => { const el = document.getElementById("mk-map"); if (el) el.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" }); };
  /* the five biggest falls and rises, lit on the S&P 500 map */
  function litMoves() {
    const m = S.D.moves || {}, down = (m.down || []).slice(0, 5), up = (m.up || []).slice(0, 5);
    const names = (l) => h("b", {}, l.map((x) => x.ticker).join(", "));
    pick("spx", { set: new Set([...down, ...up].map((x) => x.ticker)), word: "marked", title: "The biggest S&P 500 moves",
      sub: `The ${down.length === 5 && up.length === 5 ? "five " : ""}biggest falls and rises among the ${(S.D.map || {}).n || 200} largest companies, ${dayOf(m.as_of)}`,
      line: h("p", { class: "mk-lit-l" }, down.length ? ["Falls ", names(down)] : null, down.length && up.length ? "; " : null, up.length ? ["Rises ", names(up)] : null) });
  }
  /* the Claude Portfolio's holdings, lit on the S&P 500 map (the Portfolio's "See them on the S&P 500 map": ?map=cp) */
  async function litPortfolio() {
    let held = [];
    try { held = ((await api("/api/cp/holdings")).rows || []).map((r) => r.ticker).filter(Boolean); } catch (_) { held = []; }
    const mp = mapOf("spx");
    if (!mp || !M.el || S.route !== "markets") return;
    if (!held.length) { pick("spx"); return; }
    const on = held.filter((t) => mp.rows.some((r) => r.t === t)), off = held.filter((t) => !on.includes(t));
    pick("spx", { set: new Set(on), url: "cp", word: "held", title: "The Claude Portfolio's holdings",
      sub: `${on.length} of ${plural(held.length, "holding", "holdings")} among the ${mp.n} largest companies, colored by ${weekday(mp.as_of)}'s move`,
      line: off.length ? h("p", { class: "nw-mv-chips" }, h("span", { class: "k" }, "Also held"),
        off.map((t) => (hasCard(t) ? h("button", { type: "button", class: "nw-mv-chip", onclick: () => openCompany(t) }, tile(t, 20), t)
          : h("span", { class: "nw-mv-chip" }, tile(t, 20), t)))) : null });
  }
  /* a company's card asked to show it on the map (from the moves, "Also held" or a link): its box picked, in view; on
     phones its sector first */
  function showOnMap(t, key) {
    if (key !== M.key || (M.lit && !M.lit.set.has(t))) pick(key);
    const r = rowOf(t);
    if (M.T.o.phone && r && M.T.zoom !== r.r.s) zoomIn(M.T, r.r.s);
    M.T.setPick(t);
    toMap();
    const box = M.T.el.querySelector(`.nw-tm-box[data-t="${CSS.escape(t)}"]`);
    if (box) box.focus({ preventScroll: true });
  }
  /* ?co=: the card, its box picked when it is on the map on screen */
  function openCard(t) {
    if (!hasCard(t)) return;
    const onMap = !!(M.T && M.T.mp.rows.some((r) => r.t === t));
    if (onMap) {
      const r = rowOf(t);
      if (M.T.o.phone && r && M.T.zoom !== r.r.s) zoomIn(M.T, r.r.s);
      M.T.setPick(t);
    }
    openCompany(t, onMap ? "map" : null);
  }
  function apply(params) {
    const want = params && params.get("map"), co = params && params.get("co");
    if (want === "cp") litPortfolio().then(() => { if (co) openCard(co); });
    else {
      const k = want && mapOf(want) ? want : "spx";
      if (k !== M.key || M.lit || !M.T) pick(k);
      if (co) openCard(co);
    }
  }

  Pages.markets = {
    title: "Market Maps",
    async render(el, params) {
      M.el = el;
      M.T = null;
      el.replaceChildren(quiet(true, "Loading the maps…"));
      const got = await K.load(() => { if (M.el === el && el.isConnected && M.T) M.T.draw(); });
      if (!el.isConnected || Router.current !== "markets" || M.el !== el) return;
      K.mount("markets", el, got.D, { map: { show: showOnMap, closed: (t) => { if (M.T && M.T.pick === t) M.T.setPick(null); } },
        fonts: () => { if (M.T) M.T.draw(); } });
      const who = (document.querySelector('meta[name="author"]') || {}).content;
      document.title = who ? `Market Maps · by ${who}` : "Market Maps";
      const D = S.D;
      if (!D || D.state !== "live" || !mapOf("spx")) {
        el.replaceChildren(quiet(false, got.failed ? "The maps could not load." : "The maps come with the next edition: every weekday night, after the US close."));
        ready();
        return;
      }
      M.key = "spx";
      M.lit = null;
      el.replaceChildren(pageView(D));
      apply(params);
      ready();
    },
    update(params) {
      if (!M.el || S.route !== "markets" || !M.T) return false;
      apply(params);
      return true;
    },
    leave() {
      if (M.T && M.T.stop) M.T.stop();
      M.T = null;
      M.el = null;
      K.unmount();
    },
  };
})();
