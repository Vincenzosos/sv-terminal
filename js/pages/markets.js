/* Market Maps (#/markets), 29 Nov 2026. The owner: "mi crei un altra pagina del sito e la dedichi solo a S&P e Nasdaq con
   le mappe, lasciando che lì [nel Markets Briefing] ci sia solo questo spazio delle notifiche giornaliere".
     the maps   the S&P 500's 200 largest companies and the Nasdaq 100 (tabs), each box sized by market value and colored
                by the session's move, every box with its company's logo where one fits, never over the words (fitBox); a
                sector's header zooms into its companies (phones: a sector is a tile), a box opens the company's card;
     the moves  the session's five biggest falls and rises among the 200 largest, each with its sourced cause, lit on the
                map on request;
     the close  every market the edition carries: indices (their funds' moves), the US 10-year yield, the euro, gold,
                Brent crude, bitcoin; "All the figures" with their days and sources.
   ?map=ndx opens the Nasdaq 100, ?map=cp lights the Claude Portfolio's holdings (its "See them on the S&P 500 map"), ?co=
   opens a company's card; an older #/news?map= link lands here (news.js). The data: the Markets Briefing's edition (GET
   /api/news/digest, newsroom.py). The words and numbers, the logo tiles, the dialogs and a company's card are news.js's
   kit (SVKit); the map's code moved here from news.js. Nodes are built with h() only. Styles: css/site.css (.mk-). */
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
  /* a sector's name where the whole one does not fit: a medium name, then a short one */
  const SEC_SHORT = { "Information Technology": ["Technology", "Tech"], "Communication Services": ["Communication", "Comm."],
    "Consumer Discretionary": ["Discretionary", "Discr."], "Consumer Staples": ["Staples", "Staples"], "Health Care": ["Health care", "Health"],
    "Real Estate": ["Real estate", "Real est."], Materials: ["Materials", "Mat."], Utilities: ["Utilities", "Util."],
    Industrials: ["Industrials", "Ind."], Financials: ["Financials", "Fin."], Energy: ["Energy", "Energy"] };
  function secName(name, room, px, weight, track = 0, upper = false) {
    const all = [name, ...(SEC_SHORT[name] || [])];
    for (const n of all) if (textW(upper ? n.toUpperCase() : n, px, weight, track) <= room) return n;
    return null;
  }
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
    const secs = sectorsOf(T.mp);
    T.rects = squarify(secs.map((s) => ({ v: s.cap, s })), 0, 0, W, H);
    if (T.zoom) {
      const s = secs.find((x) => x.name === T.zoom);
      if (s) tmBoxes(T, s.rows, 0, 0, W, H, nodes, lit);
    } else if (T.o.phone) {
      T.rects.forEach((sr) => nodes.push(tmSector(T, sr, lit)));
    } else {
      T.rects.forEach((sr) => {
        const head = sr.w >= 80 && sr.h >= 50 ? 20 : 0;
        if (head) {
          const mv = pct(sr.s.move), room = sr.w - 2 - 10 - 6 - textW(mv, 11, 600, 0.02);
          const nm = secName(sr.s.name, room, 11, 600, 0.06, true);
          nodes.push(h("button", { type: "button", class: "nw-tm-sh", "data-s": sr.s.name, style: `left:${px1(sr.x + 1)};top:${px1(sr.y)};width:${px1(sr.w - 2)}`,
            "aria-label": `${sr.s.name}, ${mv}: zoom into its companies`, onclick: (e) => { if (!stale(T, e)) zoomIn(T, sr.s.name); } },
          nm ? h("span", { class: "n" }, nm) : null, h("span", { class: toneOf(sr.s.move) }, mv)));
        }
        tmBoxes(T, sr.s.rows, sr.x + 1, sr.y + head + 1, sr.w - 2, sr.h - head - 2, nodes, lit);
      });
    }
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
    const W = T.el.clientWidth;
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
      let pill = null;
      if (on && !showT) {                                     // a lit box always names its company
        if (!f.ls && textW(r.t, 9) <= bw - 2 && bh >= 11) { font = 9; showT = true; }
        else {
          const above = c.y > 18, cx = clamp(c.x + 0.5 + bw / 2, 22, Math.max(22, W - 22));
          pill = h("span", { class: `nw-tm-pill${above ? "" : " is-below"}`, "aria-hidden": "true",
            style: `left:${px1(cx)};top:${px1(above ? c.y - 2 : c.y + bh + 2)}` }, r.t);
        }
      }
      const cls = `nw-tm-box${f.mode === "row" ? " is-row" : ""}${on ? " is-lit" : ""}${T.pick === r.t ? " is-pick" : ""}`;
      nodes.push(h("button", { type: "button", class: cls, "data-t": r.t, "aria-label": `${r.n} (${r.t}), ${mv}`,
        style: `left:${px1(c.x + 0.5)};top:${px1(c.y + 0.5)};width:${px1(bw)};height:${px1(bh)};background:${heat(r.m)};font-size:${Math.max(1, font).toFixed(1)}px`,
        onclick: (e) => { if (!stale(T, e) && T.o.onBox) T.o.onBox(r.t, e.currentTarget); } },
      f.ls ? logoTile(r.t, f.ls) : null, showT ? h("b", {}, r.t) : null, showM ? h("i", {}, mv) : null));
      if (pill) nodes.push(pill);
    });
  }
  /* phones: a sector a tile, colored by its move; its name (a shorter one in a narrow tile) and its move, and the logos of
     its three largest companies. In a lit view (the movers, the portfolio) the lit companies are listed inside their
     tiles instead: logo, ticker, move. */
  function tmSector(T, sr, lit) {
    const s = sr.s, w = sr.w - 4, hh = sr.h - 4, mv = pct(s.move);
    const held = s.rows.filter((r) => lit.has(r.t)).sort((a, b) => b.c - a.c);
    const wide = w >= 96 && hh >= 72, pad = wide ? 10 : 6, inner = w - 2 * pad;
    /* a tile too thin for any name across: its short name and move written upward */
    const thin = !wide && w < 40 && hh >= 56 && !held.length;
    /* a tile too low for two lines: its short name and move on one line, or nothing under 18px */
    const flat = !wide && !thin && !held.length && hh < 34;
    let name = thin ? secName(s.name, hh - 12 - textW(mv, 11, 700) - 6, 11, 600)
      : flat ? (hh >= 18 ? secName(s.name, w - 8 - textW(mv, 11, 700) - 5, 11, 600) : null)
        : wide ? s.name : secName(s.name, inner, 11, 600);
    let lines = name && wide && textW(name, 12, 600) > inner ? 2 : 1;
    if (wide && lines === 2 && hh < 2 * pad + 30 + 4 + 18 + 26) { name = secName(s.name, inner, 12, 600) || name; lines = textW(name, 12, 600) > inner ? 2 : 1; }
    const mFont = wide ? 18 : 12;
    let moved = !thin && !flat && w >= 40 && hh >= (name ? 34 : 18) && textW(mv, mFont) <= inner;
    let solo = null;
    if ((thin || flat) && !name && (thin || hh >= 16)) {
      const len = (thin ? hh : w) - 10;
      solo = secName(s.name, len, 11, 600) || (textW(mv, 11, 700) <= len ? mv : null);
    }
    let kids = null;
    if (held.length) {
      /* the lit companies, one line each: logo, ticker, move (the logo goes first where the line is too narrow; then the
         sector's own move, where the lines need its room) */
      const rowH = wide ? 25 : 22, ts = wide && w >= 140 ? 20 : 16, fs = wide ? 13 : 12;
      const needW = (r, logo) => (logo ? ts + 6 : 0) + textW(r.t, fs, 600) + 6 + textW(pct(r.m), fs, 600);
      const logo = held.every((r) => needW(r, true) <= inner);
      const head = name ? (wide ? 15 * lines : 14) + 4 : 0;
      let room = hh - 2 * pad - head - (moved ? mFont + 6 : 0);
      if (Math.floor((room + 3) / rowH) < held.length && moved) { moved = false; room += mFont + 6; }
      const fit = Math.max(0, Math.floor((room + 3) / rowH));
      const show = fit >= held.length ? held : held.slice(0, Math.max(0, fit - 1));
      const rest = held.length - show.length;
      kids = h("span", { class: `rows${wide ? "" : " is-tight"}` }, show.map((r) => h("span", { class: "row" },
        logo ? tile(r.t, ts, { cls: "is-flat" }) : null, h("b", {}, r.t), needW(r, false) <= inner ? h("i", {}, pct(r.m)) : null)),
      rest && fit ? h("span", { class: "row is-more" }, `+${rest} more`) : null);
    } else {
      /* the logos of its largest companies under the words: 28px in a big tile, else 22px (two or three, as they fit) */
      const free = hh - 2 * pad - (name ? (wide ? 15 * lines : 14) + 4 : 0) - (moved ? mFont + 4 : 0);
      const ls = w >= 120 && free >= 34 ? 28 : w >= 64 && free >= 26 ? 22 : 0;
      if (ls) {
        const n = clamp(Math.floor((inner + 6) / (ls + 6)), 1, 3);
        kids = h("span", { class: "ls" }, s.rows.slice().sort((a, b) => b.c - a.c).slice(0, n).map((r) => tile(r.t, ls)));
      }
    }
    return h("button", { type: "button", class: `nw-tm-tile${held.length ? " is-lit" : ""}${wide ? "" : " is-small"}${thin ? " is-thin" : ""}${flat ? " is-low" : ""}`, "data-s": s.name,
      style: `left:${px1(sr.x + 2)};top:${px1(sr.y + 2)};width:${px1(w)};height:${px1(hh)};background:${heat(s.move)}`,
      "aria-label": `${s.name}, ${mv}${held.length ? `, lit: ${held.map((r) => `${r.n} ${pct(r.m)}`).join(", ")}` : ""}: show its ${s.rows.length} companies`,
      onclick: (e) => { if (!stale(T, e)) zoomIn(T, s.name); } },
    thin || flat ? (name ? h("span", { class: "n" }, name, " ", h("span", { class: "m" }, mv)) : solo ? h("span", { class: "n" }, solo) : null)
      : [name ? h("span", { class: "n" }, name) : null, moved ? h("span", { class: "m" }, mv) : null],
    kids);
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
        tip.replaceChildren(tile(r.t, 28), h("span", { class: "nm" }, h("b", {}, r.n), h("span", {}, `${r.t} · ${r.s}`)),
          h("span", { class: "fg" }, h("b", { class: toneOf(r.m) }, pct(r.m)), h("span", {}, `${money(r.c)} market value`)));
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
  /* the close: every fresh figure in a grid, the label over the move (the level first for a rate); one of an earlier day
     is muted and says its day; one more than three weekdays old is left out here (named in the note) and stays in "All
     the figures" */
  function closeStrip(board) {
    const shown = fresh(board), out = staleOf(board);
    const common = commonOf(shown);
    const cell = (b) => {
      const f = tileFigures(b), other = b.as_of && b.as_of !== common;
      return h("li", { class: `nw-sc${other ? " is-late" : ""}`, title: `${b.what || labelOf(b)} · ${b.source}${b.as_of ? ` · ${dayOf(b.as_of)}` : ""}` },
        h("p", { class: "k" }, labelOf(b)),
        h("p", { class: "v" }, f.level ? [h("span", { class: "lv" }, f.level), " ", chgEl(b, "c")] : chgEl(b)),
        other ? h("p", { class: "d" }, `${dayOf(b.as_of)} close`) : null);
    };
    /* rows of equal length, never one figure alone on the last row: at most six a row on wide screens, five on tablets */
    const n = shown.length, cols = (k) => Math.ceil(n / Math.ceil(n / k));
    return h("section", { class: "nw-ls nw-close mk-close", id: "mk-close", "aria-labelledby": "mk-close-h" },
      h("h2", { id: "mk-close-h", class: "nw-ls-h", tabindex: "-1" }, "The close", common ? h("small", {}, dayOf(common)) : null),
      h("ul", { class: "nw-close-l", style: `--cols:${cols(6)};--cols-m:${cols(5)}` }, shown.map(cell)),
      h("p", { class: "nw-close-n" }, FUNDS_NOTE,
        out.length ? ` Left out as out of date: ${out.map((b) => `${labelOf(b)} (last quote ${dayOf(b.as_of)})`).join(", ")}.` : "", " ",
        h("button", { type: "button", class: "nw-link", onclick: () => openMarkets() }, "All the figures")));
  }
  /* the biggest moves: the falls, then the rises; one line each (logo, ticker and name, the move) and, when the desks
     wrote one, the reason under it, linked to its source */
  function moversBlock(mv) {
    const row = (x, top) => {
      const card = hasCard(x.ticker);
      const line = h(card ? "button" : "div", { type: card ? "button" : null, class: "nw-mvr-c", onclick: card ? () => openCompany(x.ticker) : null,
        "aria-label": card ? `${cleanName(x.name)} (${x.ticker}), ${pct(x.move)}: its card` : null },
      tile(x.ticker, 32), h("span", { class: "id" }, h("b", {}, x.ticker), h("span", { class: "nm" }, cleanName(x.name))),
      h("span", { class: `mv ${toneOf(x.move) || ""}`.trim() }, pct(x.move)));
      const why = x.why ? h("p", { class: "why" }, x.url ? extLink(x.url, x.why) : x.why) : null;
      /* 1 Dec 2026: each move against the biggest of its list, a thin bar under its line (--mv, css/skin.css) */
      const dir = ok(x.move) && x.move !== 0 ? (x.move < 0 ? " is-down" : " is-up") : "";
      return h("li", { class: `nw-mvr${why ? " has-why" : ""}${dir}`, style: dir && top > 0 ? `--mv:${Math.min(1, Math.abs(x.move) / top).toFixed(3)}` : null }, line, why);
    };
    const group = (title, list) => {
      const five = list.slice(0, 5), top = Math.max(0, ...five.map((x) => Math.abs(x.move) || 0));
      return list.length ? h("div", { class: "nw-mvg" }, h("h3", { class: "nw-mvg-h" }, title), h("ul", { class: "nw-mvl" }, five.map((x) => row(x, top)))) : null;
    };
    return [group("Falls", mv.down || []), group("Rises", mv.up || [])];
  }
  /* "All the figures": groups in a grid, each figure with its day and source when they differ from its group's */
  function openMarkets() {
    const d = surface("markets", "modal");
    const board = S.D.board || [];
    const GROUPS = [["Stocks", ["spx", "ndx", "sx5e", "dax", "ftsemib", "nikkei"]], ["Rates and currencies", ["us10y", "eurusd"]]];
    const named = new Set(GROUPS.flatMap((g) => g[1]));
    const groups = [...GROUPS.map(([title, keys]) => ({ title, items: board.filter((b) => keys.includes(b.key)) })),
      { title: "Commodities and crypto", items: board.filter((b) => !named.has(b.key)) }].filter((g) => g.items.length);
    const blocks = groups.map((g) => {
      const tally = new Map();
      g.items.forEach((b) => { const k = `${b.as_of}|${b.source}`; tally.set(k, (tally.get(k) || 0) + 1); });
      const common = [...tally.entries()].sort((a, b) => b[1] - a[1] || (b[0] > a[0] ? 1 : -1))[0][0];
      const [cDay, cSrc] = common.split("|");
      return h("section", { class: "nw-mk-g" },
        h("h3", { class: "nw-mk-h" }, g.title, h("span", { class: "nw-mk-hd" }, h("span", { class: "sep" }, " · "), `${dayOf(cDay)} · `, h("span", { class: "nw-nb" }, cSrc))),
        h("div", { class: "nw-mk-grid" }, g.items.map((b) => {
          const f = tileFigures(b);
          return h("div", { class: "nw-mk" },
            h("p", { class: "nw-mk-k" }, labelOf(b), mapOf(b.key) ? h("button", { type: "button", class: "nw-tag", onclick: () => { closeDlg(d); pick(b.key); toMap(); } }, "Map") : null),
            h("p", { class: "nw-mk-v" }, f.level ? [h("span", {}, f.level), " ", chgEl(b, "nw-mk-c")] : chgEl(b)),
            `${b.as_of}|${b.source}` !== common ? h("p", { class: "nw-mk-d" }, `${dayOf(b.as_of)} · ${b.source}`) : null);
        })));
    });
    show(d, eyebrow(h("b", {}, "The close"), ` · ${dayOf(commonOf(board))}`), [h("h2", { id: "nw-markets-h", class: "nw-dlg-ttl" }, "All the figures"), blocks,
      h("p", { class: "nw-note" }, FUNDS_NOTE)]);
  }

  /* ================================================================ the page */
  const ready = () => window.dispatchEvent(new Event("sv:ready"));   // the page is on screen: the brand loader may lift
  const quiet = (status, ...kids) => h("div", { class: "nw-list is-quiet is-state mk-page" }, h("header", { class: "nw-hero" }, h("div", { class: "nw-stars", "aria-hidden": "true" }),
    h("div", { class: "nw-wrap" }, h("div", { class: "nw-l-top" }, h("div", { class: "nw-l-mast" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Market Maps"),
      h("p", { class: "nw-l-ed", role: status ? "status" : null }, ...kids))))));
  /* the session the maps show: "Friday 27 November 2026 close" */
  function closeLine(mp) {
    const d = dateOf(mp.as_of), p = isNaN(d) ? null : parts(F_LONG, d);
    return p ? `${p.weekday} ${p.day} ${p.month} ${p.year} close` : "The last close";
  }
  /* the map on the page: its title and words, the tabs, "All sectors" while zoomed, the lit companies' line */
  function pageView(D) {
    const keys = mapKeys(), mp = mapOf("spx");
    M.keys = keys;
    M.h2 = h("h2", { id: "mk-map-h", class: "nw-ls-h", tabindex: "-1" });
    M.sub = h("p", { class: "nw-l-map-sub" });
    M.extra = h("div", { class: "mk-lit", hidden: true });
    M.holder = h("div", { class: "nw-l-map mk-map" });
    M.back = h("button", { type: "button", class: "nw-back nw-l-back", hidden: true, onclick: () => { if (M.T && M.T.zoom) zoomOut(M.T); } }, "‹ All sectors");
    M.tabs = keys.length > 1 ? keys.map((k) => h("button", { type: "button", "aria-pressed": "false", onclick: () => { if (k !== M.key || M.lit) pick(k); } }, mapName(k))) : [];
    const seg = M.tabs.length ? h("div", { class: "nw-seg", role: "group", "aria-label": "Index" }, M.tabs) : null;
    const mapSec = h("section", { class: "nw-ls mk-mapsec", id: "mk-map", "aria-labelledby": "mk-map-h" },
      h("div", { class: "nw-ls-row" }, h("div", { class: "nw-ls-t" }, M.h2, M.sub), h("div", { class: "nw-ls-ctl" }, M.back, seg)),
      M.extra, M.holder, h("div", { class: "nw-mv-foot" }, legend(), h("p", { class: "nw-mv-src" }, MAP_SOURCE)));
    mapSec.addEventListener("keydown", (e) => { if (e.key === "Escape" && M.T && M.T.zoom && !anyDialog()) { e.preventDefault(); zoomOut(M.T); } });
    const mv = D.moves || {};
    const moves = (mv.down || []).length || (mv.up || []).length ? h("section", { class: "nw-ls mk-moves", id: "mk-moves", "aria-labelledby": "mk-moves-h" },
      h("h2", { id: "mk-moves-h", class: "nw-ls-h", tabindex: "-1" }, "The biggest moves", h("small", {}, `${(D.map || {}).n || 200} largest S&P 500 companies · ${dayOf(mv.as_of)}`)),
      h("div", { class: "nw-mvgs" }, moversBlock(mv)),
      h("div", { class: "nw-l-acts" }, act({ label: "See them on the map", arrow: "→", run: () => { litMoves(); toMap(); } })),
      mv.source ? h("p", { class: "nw-note" }, mv.source) : null) : null;
    const board = D.board || [];
    return h("div", { class: "nw-list mk-page" },
      h("header", { class: "nw-hero mk-hero" }, h("div", { class: "nw-stars", "aria-hidden": "true" }), h("div", { class: "nw-wrap" },
        h("div", { class: "nw-l-top" }, h("div", { class: "nw-l-mast" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Market Maps"))),
        h("p", { class: "nw-l-ed mk-ed" }, closeLine(mp), h("span", { class: "mk-ed-s" }, " · the S&P 500 and the Nasdaq 100, company by company")))),
      h("div", { class: "nw-wrap nw-front mk-front" }, mapSec, moves, board.length ? closeStrip(board) : null,
        h("footer", { class: "nw-l-foot" }, h("p", {}, LEGAL, " · the day's news: ", h("a", { href: "#/news" }, "Markets Briefing")))));
  }
  /* the map of `k`, lit (the Claude Portfolio's holdings, the biggest moves) or whole */
  function pick(k, lit = null) {
    if (M.T && M.T.stop) M.T.stop();
    const mp = mapOf(k);
    if (!mp) return;
    M.key = k;
    M.lit = lit;
    const b = boardOf(k), name = lit ? lit.title : `The ${mapName(k)} map`;
    M.h2.replaceChildren(name);
    M.sub.replaceChildren(lit ? lit.sub : `${ofText(mp)}, sized by market value, colored by ${weekday(mp.as_of)}'s move`,
      ...(!lit && b ? [" · ", h("span", { class: "nw-nb" }, labelOf(b), " ", chgEl(b))] : []));
    M.back.hidden = true;
    M.tabs.forEach((x, i) => x.setAttribute("aria-pressed", String(M.keys[i] === k && !lit)));
    M.extra.hidden = !lit;
    M.extra.replaceChildren(...(lit ? [lit.line || null, act({ label: "Show every company", run: () => pick(k) })].filter(Boolean) : []));
    const T = treemap(mp, { phone: narrow(), name, lit: lit ? lit.set : null, fresh: () => false,
      onBox: (t) => { T.setPick(t); openCompany(t, "map"); },
      onZoom: (zoom, from) => {
        const s = zoom ? sectorsOf(mp).find((x) => x.name === zoom) : null;
        M.h2.replaceChildren(name, ...(s ? [h("small", {}, s.name, " ", h("span", { class: toneOf(s.move) }, pct(s.move)))] : []));
        M.back.hidden = !zoom;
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
    pick("spx", { set: new Set([...down, ...up].map((x) => x.ticker)), title: "The biggest S&P 500 moves",
      sub: `The five biggest falls and rises among the ${(S.D.map || {}).n || 200} largest companies, ${dayOf(m.as_of)}`,
      line: h("p", { class: "mk-lit-l" }, down.length ? ["Falls ", names(down)] : null, down.length && up.length ? " · " : null, up.length ? ["Rises ", names(up)] : null) });
  }
  /* the Claude Portfolio's holdings, lit on the S&P 500 map (the Portfolio's "See them on the S&P 500 map": ?map=cp) */
  async function litPortfolio() {
    let held = [];
    try { held = ((await api("/api/cp/holdings")).rows || []).map((r) => r.ticker).filter(Boolean); } catch (_) { held = []; }
    const mp = mapOf("spx");
    if (!mp || !M.el || S.route !== "markets") return;
    if (!held.length) { pick("spx"); return; }
    const on = held.filter((t) => mp.rows.some((r) => r.t === t)), off = held.filter((t) => !on.includes(t));
    pick("spx", { set: new Set(on), url: "cp", title: "The Claude Portfolio's holdings",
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
