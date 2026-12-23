"use strict";
/* The Claude Portfolio's first screens (23 Dec 2026). The owner: a recruiter opens this page from his CV; the detail was too
   much, and Claude's reasoning was hidden in long notes: "key points, perche' lo ha fatto, come ha ragionato", with some life.
     the story    the two lines since the start (an own SVG: labels at their ends, the gap shaded, a ring on the decision). The
                  reader plays it, drags it or steps through it: the figures, the decision in force on that date (what it did,
                  why, how it reasoned, what would change its mind) and the portfolio's logos follow.
     how          the latest run on a wall with the logos of the whole index: read, short-listed, turned down, traded, held.
                  The section holds still while the reader's scroll walks through the stages; a pointer or a tap goes to one.
     owns         a row a holding with one short reason and a line drawn to its weight; it opens the thesis.
   The rest of the page (cp.js panels) is folded under them. Data: /api/cp/curve, /updates ("points", "held", "funnel") and
   /holdings ("why_short"), cp_api.py.
   One motion for all of it (third pass, same day, "effetti per fare tutto molto HIGH END DESIGN"): words rise from behind a
   mask and leave the way time moves; objects travel on critically damped springs, so a new order never waits for the old one;
   figures show real sessions only, never a value between two of them; the opening plays once a visit, inside two seconds, and
   any click, key or wheel hurries it to its end. Loops stop at rest, in a hidden tab and off the screen. Everything is still
   under prefers-reduced-motion. Nodes by h() only; styles .st- in css/skin.css. */
(function () {
  const ok = (x) => x != null && Number.isFinite(x);
  const NS = "\u2212", clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pct = (x, d = 2) => (ok(x) ? `${x > 0 ? "+" : x < 0 ? NS : ""}${Math.abs(x * 100).toFixed(d)}%` : "");
  const F = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric" }), FM = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" }),
    FS = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const at = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`), day = (iso) => F.format(at(iso));
  const joinAnd = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
  /* names that stay on one line: the index, and "200-day" (a hyphen that does not break) */
  const tight = (s) => String(s || "").replace(/S&P 500 ETF/g, "S&P\u00a0500\u00a0ETF").replace(/S&P 500/g, "S&P\u00a0500").replace(/(\d)-(\d|day|week|month|year|point)/g, "$1\u2011$2").replace(/\blate-stage\b/g, "late\u2011stage");
  const cut = (t) => String(t || "").split(/(?<=[.!?])\s+(?=[A-Z])/);
  /* a gap in points from the two figures as they are printed, so that a reader who subtracts them finds the same */
  const gapOf = (a, b) => Math.round(Math.round(a * 1e4) - Math.round(b * 1e4)) / 100;
  /* why a company was turned down, in one clause of Claude's own words: the first that names what is wrong with it */
  const BAD = /\b(fell|falls?|falling|under|below|behind|failed|failing|misse[sd]?|weak|weakly|slow(?:s|ing|er)?|too (?:high|much|risky)|only|ended|halved|doubts?|fears?|worries|overweight|down|delay(?:ed|ing)?|lags?|peak|not (?:supported|clear|confirm)|could not|unsizable|debt|before)\b/i,
    STOCK = /\b(thesis|story|narrative)\b/i, GOOD = /\b(cheap|attractive|beat|quality|strong|outstanding|intact|best|steadier|held|avoided|would (?:make|buy))\b/i;
  function gist(why, max = 112) {
    let best = null;
    cut(why).slice(0, 3).forEach((s, i) => s.replace(/\s*\([^)]*\)/g, "").split(/: |; |, with |,? but |, and (?=(?:its?|my|I'm|I|at|a)\b)|, so /).forEach((x, j) => {
      const c = x.replace(/^(?:But|And)\s+/, "").replace(/, not (?:an? |the |its |just )[^,.]+$/, "").replace(/[.,\s]+$/, "").trim();
      if (c.length < 18) return;
      const v = (BAD.test(c) ? 4 : 0) + (/\d/.test(c) ? 1 : 0) - (GOOD.test(c) ? 3 : 0) - (STOCK.test(c) ? 4 : 0) - (/^(?:I|I'd|I'm|My)\b/.test(c) ? 2 : 0) - (c.length > max ? 3 : 0) - i * 0.6 - j * 0.1;
      if (!best || v > best.v) best = { v, c };
    }));
    let c = best ? best.c : (cut(why)[0] || "").replace(/\.$/, "");
    if (c.length > max) {                                              // too long: it ends where a phrase does, never in the middle of one
      const ends = [...c.matchAll(/ (?:and|after|for|in|as|on|while|because|which|that|when|with) /g)].map((x) => x.index).filter((i) => i >= 24 && i <= max);
      if (ends.length) c = c.slice(0, ends.pop());
    }
    if (c.length > max) c = `${c.slice(0, max - 1).replace(/[\s,]+\S*$/, "")}\u2026`;
    return tight(c.charAt(0).toUpperCase() + c.slice(1));
  }
  /* what a decision traded, company by company, from its lists and its fills (a trim back to a limit is only in the fills) */
  function deals(u) {
    const l = [...(u.new || []).map((x) => [x.ticker, "in", "Bought"]), ...(u.closed || []).map((x) => [x.ticker, "out", "Sold"]), ...(u.resized || []).map((x) => [x.ticker, "rs", x.to < x.from ? "Trimmed" : "Added"])], had = new Set(l.map((x) => x[0]));
    (u.fills || []).forEach((x) => { if (!had.has(x.ticker)) { had.add(x.ticker); l.push([x.ticker, "rs", x.side === "sell" ? "Trimmed" : "Added"]); } });
    return l;
  }
  let ST = null;                                            // the story on screen

  /* ================================================================ motion */
  const OUT = "cubic-bezier(.16, 1, .3, 1)", AWAY = "cubic-bezier(.5, 0, .75, 0)";
  /* a critically damped spring, solved exactly: any step length is safe, a new goal keeps the speed it has */
  class Sp {
    constructor(x = 0, w = 8, eps = 0.01) { this.x = this.g = x; this.v = 0; this.w = w; this.e = eps; }
    set(x) { this.x = this.g = x; this.v = 0; }
    step(dt) {
      if (this.x === this.g && !this.v) return false;
      const d = this.x - this.g, k = (this.v + this.w * d) * dt, q = Math.exp(-this.w * dt);
      this.x = this.g + (d + k) * q; this.v = (this.v - this.w * k) * q;
      if (Math.abs(this.x - this.g) < this.e && Math.abs(this.v) < this.e * 8) { this.x = this.g; this.v = 0; }
      return true;
    }
  }
  /* a loop that runs while there is something to move */
  function ticker(fn) {
    let raf = 0, last = 0, seen = true;
    const f = (t) => { const dt = last ? Math.min(0.3, (t - last) / 1000) : 1 / 60; last = t; raf = 0; if (fn(dt, t) && seen) raf = requestAnimationFrame(f); else last = 0; };
    const T = { wake() { if (!raf && seen) raf = requestAnimationFrame(f); }, stop() { cancelAnimationFrame(raf); raf = last = 0; }, see(on) { if (on === seen) return; seen = on; if (on) T.wake(); else T.stop(); } };
    return T;
  }
  /* the opening's own animations, so that a click, a key or the wheel can hurry them */
  const RUN = { on: false, an: [], end: [] };
  function go(n, f, o) {
    const a = n.animate(f, { duration: 760, easing: OUT, fill: "backwards", ...o });
    if (RUN.on) RUN.an.push(a);
    return a;
  }
  const HURRY = ["pointerdown", "keydown", "wheel", "touchmove"];
  function hurry() {
    if (!RUN.on) return;
    RUN.on = false;
    HURRY.forEach((e) => removeEventListener(e, hurry, true));
    RUN.an.splice(0).forEach((a) => { try { a.updatePlaybackRate(7); } catch (_) { a.finish(); } });
    RUN.end.splice(0).forEach((f) => f());
  }
  function opening() {
    RUN.on = true; RUN.an = []; RUN.end = [];
    HURRY.forEach((e) => addEventListener(e, hurry, { capture: true, passive: true }));
    setTimeout(() => { if (RUN.on) { RUN.on = false; RUN.an = []; RUN.end = []; HURRY.forEach((e) => removeEventListener(e, hurry, true)); } }, 2100);
  }
  /* texts cut into the lines they take on screen, each behind its own mask: a list of lines, a line the list of what moves
     in it (a headline's words, else the line whole). Every text is written, then every place read, then the lines built */
  function mask(els, words) {
    const l = els.filter(Boolean), ws = l.map((el) => {
      if (el._t == null) el._t = el.textContent;
      el.textContent = el._t;
      return el._t.split(" ").filter(Boolean);
    }), ys = l.map((el, j) => {                                  // the row of each word, read from the plain text: the lines are then the ones it has at rest
      const t = el.firstChild, r = document.createRange();
      let at_ = 0;
      return ws[j].map((w) => { at_ = el._t.indexOf(w, at_); r.setStart(t, at_); at_ += w.length; r.setEnd(t, at_); return r.getBoundingClientRect().top; });
    });
    return l.flatMap((el, j) => {
      const rows = [];
      ws[j].forEach((x, i) => { const r = rows[rows.length - 1]; if (r && Math.abs(ys[j][i] - r.y) < 5) r.t.push(x); else rows.push({ y: ys[j][i], t: [x] }); });
      const made = rows.map((r) => (words(el) ? r.t : [r.t.join(" ")]).map((t) => h("span", { class: "wd" }, t)));
      el.replaceChildren(...made.flatMap((m, i) => [...(i ? [" "] : []), h("span", { class: "ln" }, m.flatMap((x, q) => (q ? [" ", x] : [x])))]));
      return made;
    });
  }
  const unmask = (el) => { if (el && el._t != null) { el.textContent = el._t; el._t = null; } };
  /* a headline's words rise; it is plain text again afterwards */
  function rise(el, delay = 0, then = true) {
    if (!el || still()) return;
    let a = null;
    mask([el], () => true).forEach((r, n) => r.forEach((w, i) => { a = go(w, [{ transform: "translateY(112%)" }, { transform: "none" }], { delay: delay + n * 80 + i * 16 }); }));
    if (a && then) a.finished.then(() => unmask(el)).catch(() => unmask(el));
  }
  const lift = (el, delay = 0, y = 12, ms = 560) => { if (el && !still()) go(el, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }], { duration: ms, delay }); };
  /* a short figure changes behind its mask: the old one leaves, the new one follows it */
  function flip(el, txt, dir = 1, delay = 0) {
    if (el._v === txt) return;
    const was = el._v == null ? null : el.lastElementChild, v = h("span", {}, txt);
    el._v = txt;
    if (!was || still() || !el.isConnected) { el.replaceChildren(v); return; }
    was.setAttribute("aria-hidden", "true");
    el.replaceChildren(was, v);
    was.animate([{ transform: "none" }, { transform: `translateY(${-112 * dir}%)` }], { duration: 230, delay, easing: AWAY, fill: "both" }).finished.then(() => was.remove()).catch(() => was.remove());
    go(v, [{ transform: `translateY(${112 * dir}%)` }, { transform: "none" }], { duration: 560, delay: delay + 110 });
  }

  /* the question over the story: its words rise as the loader lifts; the answer follows when the data is here (start()).
     html[data-cp-in] hides them until then (index.html sets it before the first paint, skin.css) */
  const root = document.documentElement, top = (s) => document.querySelector(`.top-inner ${s}`);
  function enter(first) {
    if (!first || still()) { root.removeAttribute("data-cp-in"); return; }
    root.setAttribute("data-cp-in", "on");
    opening();
    const play = () => {
      if (root.getAttribute("data-cp-in") !== "on") return;
      root.setAttribute("data-cp-in", "data");
      if (!RUN.on) opening();
      const d = root.classList.contains("svld-on") ? 190 : 0;                    // the loader's mark crosses the page first
      rise(top(".cp-q"), d); lift(top(".cp-what"), d + 180); lift(top(".cp-links"), d + 220);
    };
    if (root.hasAttribute("data-loader")) { addEventListener("sv:loader-done", play, { once: true }); setTimeout(play, 5200); } else play();
  }

  /* a decision without key points (an app or a snapshot older than them): what the record itself says, in short */
  function fallback(u, name) {
    const nm = (l) => joinAnd((l || []).slice(0, 4).map((x) => name(x.ticker))), did = [];
    if ((u.new || []).length) did.push(`Bought ${u.new.length > 4 ? `${u.new.length} companies` : nm(u.new)}`);
    if ((u.closed || []).length) did.push(`${did.length ? "sold" : "Sold"} ${nm(u.closed)}`);
    if (!did.length && (u.resized || []).length) did.push(`Resized ${nm(u.resized)}`);
    const say = cut(u.alert).slice(0, 2);
    return { did: did.join(", ") || "Held everything", why: say, how: [], flip: null, by: null };
  }

  function story(D, K) {
    const pts = ((D.cv && D.cv.points) || []).filter((p) => ok(p[1]) && ok(p[2])), n = pts.length;
    const ups = ((D.up && D.up.updates) || []).slice().reverse();         // oldest first
    if (n < 2 || !ups.length) return null;
    const cap = D.cv.capital || pts[0][1], c = pts.map((p) => p[1] / cap - 1), e = pts.map((p) => p[2] / cap - 1);
    const names = new Map();
    ((D.hd && D.hd.rows) || []).forEach((r) => names.set(r.ticker, r.name));
    const name = (t) => K.clean(names.get(t) || (D.names || {})[t] || t);
    /* a decision stands on the session its orders were filled; one without orders on the first session from the day it was
       taken (New York time) on: never before its own date, and never two on one session */
    const from = (iso) => { const k = pts.findIndex((p) => p[0] >= iso); return k < 0 ? n - 1 : k; };
    const dec = ups.map((u, i) => { const made = K.date(u.decided_at) || u.date, dl = deals(u); return { u, i, x: from(u.filled_on || made), p: u.points || fallback(u, name), held: Array.isArray(u.held) ? u.held : null,
      day: made, traded: !!u.filled_on, deals: dl, moved: new Set(dl.filter((x) => x[1] !== "out").map((x) => x[0])) }; });
    dec.forEach((d, i) => { if (i && d.x <= dec[i - 1].x) d.x = Math.min(n - 1, dec[i - 1].x + 1); });
    const END = n - 1, LAST = dec.length - 1;
    /* pos: the story's date on the axis; rd: the date the figures read (the pointer's, else the story's); ring: the decision
       on show; knob: the player's; gh: the lines still ahead */
    const S = { pos: new Sp(END, 8, 0.002), rd: new Sp(END, 22, 0.004), ring: new Sp(dec[LAST].x, 9, 0.004), knob: new Sp(LAST, 10, 0.002), gh: new Sp(0, 9, 0.004), on: new Sp(1, 9, 0.004),
      k: LAST, race: null, peek: null, locked: true, timer: 0, wait: 0, playing: false, drag: false };

    /* ---------------------------------------------------------------- the chart */
    const s = (tag, a, ...kids) => h(tag, a, ...kids);
    const svg = s("svg", { class: "st-svg", role: "img", "aria-label": `From ${day(pts[0][0])} to ${day(pts[END][0])}: Claude ${pct(c[END])}, S&P 500 ETF ${pct(e[END])}. The story under the chart steps through each decision.` });
    const plot = h("div", { class: "st-plot" }, svg);
    let G = null;
    function draw() {
      const W = plot.clientWidth, H = plot.clientHeight;
      if (!W || !H) return;
      const phone = W < 620, L = phone ? 40 : 48, R = phone ? 72 : 118, T = 18, B = 26;
      const lo = Math.min(...c, ...e, 0), hi = Math.max(...c, ...e, 0), pad = (hi - lo) * 0.06 || 0.01;
      const X = (i) => L + ((W - L - R) * i) / END, Y = (v) => T + ((H - T - B) * (hi + pad - v)) / (hi - lo + 2 * pad);
      const line = (a) => a.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
      /* the gap, cut where the lines cross: green where Claude is ahead, red where it is behind */
      const area = { up: "", dn: "" };
      for (let i = 0; i < END; i++) {
        const d0 = c[i] - e[i], d1 = c[i + 1] - e[i + 1], P = (j, v) => `${X(j).toFixed(1)} ${Y(v).toFixed(1)}`;
        if (d0 * d1 < 0) {
          const f = d0 / (d0 - d1), m = P(i + f, c[i] + (c[i + 1] - c[i]) * f);
          area[d0 > 0 ? "up" : "dn"] += `M${P(i, c[i])}L${m}L${P(i, e[i])}Z`;
          area[d1 > 0 ? "up" : "dn"] += `M${P(i + 1, c[i + 1])}L${m}L${P(i + 1, e[i + 1])}Z`;
        } else area[d0 + d1 > 0 ? "up" : "dn"] += `M${P(i, c[i])}L${P(i + 1, c[i + 1])}L${P(i + 1, e[i + 1])}L${P(i, e[i])}Z`;
      }
      const step = hi - lo > 0.12 ? 0.05 : hi - lo > 0.05 ? 0.025 : 0.01, ticks = [];
      for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(Math.abs(v) < 1e-9 ? 0 : v);
      const months = pts.map((p, i) => [p[0], i]).filter(([d], j) => j === 0 || d.slice(5, 7) !== pts[j - 1][0].slice(5, 7)).filter(([, i], j, a) => j === 0 || X(i) - X(a[j - 1][1]) > (phone ? (j === 1 ? 47 : 43) : 84));
      const clip = s("rect", { x: 0, y: 0, width: W, height: H }), clip2 = s("rect", { x: 0, y: 0, width: W, height: H });
      const cur = s("line", { class: "st-cur", y1: T - 8, y2: H - B });
      const ring = s("circle", { class: "st-dot", r: 6 }), hc = s("circle", { class: "st-hc", r: 6 }), he = s("circle", { class: "st-he", r: 4 });
      const rc = s("circle", { class: "st-hc is-rd", r: 5 }), re = s("circle", { class: "st-he is-rd", r: 4 });
      const tc = s("text", { class: "st-tc", dy: "0.35em" }, "Claude"), te = s("text", { class: "st-te", dy: "0.35em" }, phone ? "ETF" : "S&P 500 ETF");
      const ahead = s("g", { class: "st-gh", "clip-path": "url(#st-clip2)" }, s("path", { class: "st-le", d: line(e) }), s("path", { class: "st-lc", d: line(c) }));
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.replaceChildren(s("defs", {}, s("clipPath", { id: "st-clip" }, clip), s("clipPath", { id: "st-clip2" }, clip2)),
        s("g", { class: "st-axes" }, ...ticks.map((v) => s("line", { class: v === 0 ? "st-zero" : "st-grid", x1: L, x2: W - R, y1: Y(v), y2: Y(v) })),
          ...ticks.map((v) => s("text", { class: "st-ax", x: 0, y: Y(v) + 5 }, v === 0 ? "0%" : pct(v, step < 0.05 ? 1 : 0))),
          ...months.map(([d, i], j) => s("text", { class: "st-ax", x: Math.min(X(i), W - R - 40), y: H - 4 }, phone ? FS.format(at(d)).replace(j ? / \d+$/ : /$^/, "") : j ? FM.format(at(d)) : day(d)))),
        ahead, s("g", { "clip-path": "url(#st-clip)" }, s("path", { class: "st-up", d: area.up }), s("path", { class: "st-dn", d: area.dn }), s("path", { class: "st-le", d: line(e) }), s("path", { class: "st-lc", d: line(c) })),
        cur, he, hc, ring, re, rc, te, tc);
      const room_ = Math.max(tc.getComputedTextLength(), te.getComputedTextLength()) || (phone ? 58 : 104);
      G = { X, Y, W, H, L, R, clip, clip2, room: room_, cur, ring, hc, he, rc, re, tc, te, ahead, track: bar.clientWidth };
      place();
    }
    const lerp = (a, pos) => { const i = Math.min(n - 2, Math.floor(pos)), f = pos - i; return a[i] + (a[i + 1] - a[i]) * f; };
    const mv = (el, x, y) => { el.setAttribute("cx", x.toFixed(1)); el.setAttribute("cy", y.toFixed(1)); };
    function place() {
      if (!G) return;
      const p = S.pos.x, x = G.X(p), yc = G.Y(lerp(c, p)), ye = G.Y(lerp(e, p)), r = S.rd.x, rx = G.X(r);
      G.clip.setAttribute("width", Math.max(0, x + 0.5).toFixed(1));
      G.clip2.setAttribute("x", (x + 13 + G.room + 8).toFixed(1));                    // the days ahead start after the two names: no line through a word
      G.cur.setAttribute("x1", rx.toFixed(1)); G.cur.setAttribute("x2", rx.toFixed(1));
      mv(G.hc, x, yc); mv(G.he, x, ye);
      const away = Math.abs(r - p) > 0.03;
      G.rc.style.opacity = G.re.style.opacity = away ? 1 : 0;
      if (away) { mv(G.rc, rx, G.Y(lerp(c, r))); mv(G.re, rx, G.Y(lerp(e, r))); }
      const q = clamp(S.ring.x, 0, END);
      mv(G.ring, G.X(q), G.Y(lerp(c, q)));
      G.ring.style.opacity = S.on.x.toFixed(3);
      G.ahead.style.opacity = S.gh.x.toFixed(3);
      /* the two labels at the heads: never one over the other */
      const mid = (yc + ye) / 2, gap = 21, apart = Math.abs(yc - ye) < gap, up = yc <= ye ? 1 : -1;
      [[G.tc, apart ? mid - (up * gap) / 2 : yc], [G.te, apart ? mid + (up * gap) / 2 : ye]].forEach(([t, y]) => { t.setAttribute("x", (x + 13).toFixed(1)); t.setAttribute("y", clamp(y, 12, G.H - 30).toFixed(1)); });
      const kn = clamp(S.knob.x / Math.max(1, LAST), 0, 1);
      fill.style.transform = `scaleX(${kn.toFixed(4)})`; knob.style.transform = `translateX(${(kn * G.track).toFixed(1)}px)`;
      read(Math.round(clamp(r, 0, END)));
    }
    /* ---------------------------------------------------------------- the figures over the chart: the nearest session's own */
    const longest = (a) => a.map((v) => pct(v)).reduce((m, t) => (t.length > m.length ? t : m), "");
    const wide = longest([...c, ...e]), val = () => { const v = h("span", {}); return { v, el: h("b", {}, h("i", { class: "sz", "aria-hidden": "true" }, wide), v) }; };      // as wide as the longest reading: nothing beside it moves
    const fc = val(), fe = val(), fg = h("span", { class: "st-g" }), fd = h("span", { class: "st-day" });
    const figs = h("div", { class: "st-figs" }, h("p", { class: "is-c" }, h("span", {}, "Claude"), fc.el), h("p", { class: "is-e" }, h("span", {}, "S&P 500 ETF"), fe.el),
      h("p", { class: "is-g" }, h("span", {}, "Claude is"), fg), fd);
    let near = -1;
    function read(i) {
      if (i === near) return;
      near = i;
      const g = gapOf(c[i], e[i]), level = !g;
      fc.v.textContent = pct(c[i]); fe.v.textContent = pct(e[i]);
      fg.textContent = level ? "level" : `${Math.abs(g).toFixed(2)} points ${g > 0 ? "ahead" : "behind"}`;
      fg.className = `st-g ${level ? "" : g > 0 ? "up" : "down"}`;
      fd.textContent = plot.clientWidth < 760 ? FS.format(at(pts[i][0])) : day(pts[i][0]);
    }

    /* ---------------------------------------------------------------- the decision beside it, in key points */
    const card = h("div", { class: "st-card", "aria-live": "polite" });
    /* two reasons, one line of thinking, one condition: the rest is in the full note, a click away (the owner: key points) */
    const said = (l) => h("p", { class: "st-lg" }, l.map(([t, w, x]) => h("span", { class: `is-${w}`, title: name(t) }, K.logo(t, 44), h("b", {}, x))));
    const list = (title, l) => (l && l.length ? h("section", {}, h("h3", {}, title), h("ul", {}, l.map((x) => h("li", {}, tight(x))))) : null);
    let shown = -1, cur_ = null;
    const lines = (f) => mask([...f.querySelectorAll(".st-when, h2, h3, li")], (x) => x.tagName === "H2");
    /* its lines come in one after the other, from the side time comes from */
    function comeIn(f, dir, delay, tempo = 1) {
      let d = delay;
      f._w = lines(f);
      f._w.forEach((r) => { r.forEach((w, i) => go(w, [{ transform: `translateY(${112 * dir}%)` }, { transform: "none" }], { duration: 680, delay: d + i * 16 })); d += (r.length > 1 ? 80 : 30) * tempo; });
      f.querySelectorAll(".st-lg > span").forEach((x, i) => go(x, [{ opacity: 0, transform: "translateY(16px) scale(0.6)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: delay + 170 + i * 40 }));
      const m = f.querySelector(".st-more");
      if (m) go(m, [{ opacity: 0 }, { opacity: 1 }], { duration: 480, delay: d }).finished.then(() => plain(f), () => {});
    }
    const plain = (f) => { if (f !== cur_ || !f._w) return; f.querySelectorAll(".st-when, h2, h3, li").forEach(unmask); f._w = null; };
    /* brief: the date, the headline and the logos only, larger, while the story plays (nobody reads fifty words in two seconds);
       the reasons come in when it stops */
    function tell(k, dir = 1, now = false, brief = false) {
      const id = brief ? -2 - k : k;
      if (id === shown) return;
      shown = id;
      const f = h("div", { class: `st-face${brief ? " is-brief" : ""}` }, face(k, brief)), was = cur_, quick = now || still() || !card.isConnected;
      card.querySelectorAll(".st-face.is-out").forEach((x) => x.remove());
      cur_ = f;
      if (quick || !was) { card.replaceChildren(f); return; }
      /* the old words leave from where they are */
      if (!was._w) was._w = lines(was);
      const from = was._w.map((r) => r.map((w) => getComputedStyle(w).transform));
      was.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      was.classList.add("is-out"); was.inert = true; was.setAttribute("aria-hidden", "true");
      was._w.forEach((r, i) => r.forEach((w, j) => w.animate([{ transform: from[i][j] }, { transform: `translateY(${-112 * dir}%)` }], { duration: 180, delay: Math.min(40, i * 5), easing: AWAY, fill: "both" })));
      was.querySelectorAll(".st-lg, .st-more").forEach((x) => x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "both" }));
      setTimeout(() => was.remove(), 230);
      card.append(f);
      comeIn(f, dir, 225, 0.6);                                     // the old words are out before the new ones rise
      room(k, brief);
    }
    /* beside the chart the panel is as tall as its longest decision, so nothing on the page moves while the story plays. On a
       phone, where the portfolio stands under it, it takes that room only once the story moves */
    let fitted = 0, tallest = 0, briefest = 0;
    function fit(quiet) {
      const w = card.clientWidth;
      if (!w || w === fitted) return;
      fitted = w;
      if (cur_ && !quiet) plain(cur_);
      const probe = h("div", { class: "st-card is-probe", style: `width:${w}px`, "aria-hidden": "true" });
      el.append(probe);
      /* all of them side by side in one piece, so that the browser lays them out once */
      const all = dec.map((d, k) => h("div", { class: "st-face" }, face(k))), short_ = dec.filter((d) => d.traded).map((d) => h("div", { class: "st-face is-brief" }, face(d.i, true))), high = (l) => Math.max(0, ...l.map((x) => x.offsetHeight));
      probe.append(...all, ...short_);
      tallest = high(all); briefest = high(short_);
      probe.remove();
      room(S.k, S.playing);
    }
    function room(k, brief = false) {
      const alone = getComputedStyle(el).gridTemplateColumns.trim().split(" ").length < 2;
      if (alone && k === LAST && !brief) { card.style.minHeight = ""; return; }
      if (alone && !card.style.minHeight) { card.style.minHeight = `${card.offsetHeight}px`; card.getBoundingClientRect(); }      // from its own height, so that it grows and does not jump
      card.style.minHeight = `${alone && brief ? briefest : tallest}px`;
    }
    function face(k, brief) {
      const d = dec[k], p = d.p, head = [h("p", { class: "st-when" }, `Claude's decision, ${day(d.day)}`), h("h2", {}, tight(p.did)), d.deals.length && d.deals.length < 7 ? said(d.deals) : null];
      if (brief) return head.filter(Boolean);
      return [...head, list("Why", (p.why || []).slice(0, 2)), list("How it reasoned", (p.how || []).slice(0, 1)), p.flip ? list("What would change its mind", [p.flip]) : null,
        h("p", { class: "st-more" }, p.by === "condensed" ? "Condensed from Claude's own note. " : null, h("button", { type: "button", class: "nw-act", "aria-haspopup": "dialog", onclick: (ev) => note(d, said, K, ev.currentTarget) }, p.by === "condensed" ? "Read it in full" : "Read Claude's full note"))].filter(Boolean);
    }

    /* ---------------------------------------------------------------- the portfolio's logos. A company it kept slides to its
       new place, a bought one arrives, a sold one sinks away; the weight of what the decision touched is orange */
    const strip = h("ul", { class: "st-held" }), cap2 = h("p", { class: "st-cap" });
    const tiles = new Map(), gone = new Set();
    /* the row's order is the one the last trades left: while nothing is bought or sold a company keeps its place, and only its
       weight turns over */
    const order = (k) => { let j = k; while (j > 0 && !dec[j].traded) j--; const at0 = new Map((dec[j].held || []).map((x, i) => [x.ticker, i])); return (a, b) => (at0.get(a.ticker) ?? 99) - (at0.get(b.ticker) ?? 99); };
    const tile = (el, w) => ({ el, w, x: new Sp(0, 9, 0.1), y: new Sp(0, 9, 0.1), z: new Sp(1, 9, 0.004), a: new Sp(1, 11, 0.004), d: 0 });
    function hold(k, now, dir = 1) {
      const held = dec[k].held && [...dec[k].held].sort(order(k));
      strip.parentNode.hidden = !held;
      if (!held) return;
      const quick = now || still() || !strip.isConnected, cash = Math.max(0, 1 - held.reduce((a, x) => a + x.weight, 0));
      const want = [...held.map((x) => [x.ticker, x.weight]), ...(cash > 0.02 ? [["$", cash]] : [])], keep = new Set(want.map((x) => x[0])), was = new Map();
      if (!quick) tiles.forEach((T, t) => was.set(t, [T.el.offsetLeft, T.el.offsetTop]));
      tiles.forEach((T, t) => {
        if (keep.has(t)) return;
        tiles.delete(t);
        if (quick) { T.el.remove(); return; }
        const [l, tp] = was.get(t);
        T.el.classList.add("is-gone"); T.el.inert = true; T.el.style.left = `${l}px`; T.el.style.top = `${tp}px`;
        T.y.g = 16; T.z.g = 0.6; T.a.w = 15; T.a.g = 0; T.d = 0; gone.add(T);
      });
      strip.style.setProperty("--n", want.length);                  // on a computer the row always ends on the chart's own edge
      const fresh = [];
      want.forEach(([t, w]) => {
        let T = tiles.get(t);
        if (!T) {
          const f = h("span", { class: "st-fl" });
          T = tile(t === "$" ? h("li", { class: "is-cash" }, h("i", {}, "Cash"), f) : h("li", { title: name(t) }, h("button", { type: "button", "aria-haspopup": "dialog", onclick: (ev) => K.holding(t, ev.currentTarget.querySelector(".cp-logo"), dec[S.k].u.date) }, K.logo(t, 44), f)), f);
          tiles.set(t, T); fresh.push(T);
        }
        const b = T.el.querySelector("button");
        if (b) b.setAttribute("aria-label", `${name(t)}, ${pct(w, 1).slice(1)} of the portfolio`);
        T.el.classList.toggle("is-moved", dec[k].moved.has(t) && dec[k].moved.size < 7);
        flip(T.w, `${(w * 100).toFixed(0)}%`, dir);
        strip.append(T.el);
      });
      cap2.textContent = `Its portfolio after this decision, ${held.length} companies and their weights`;
      if (quick) { tiles.forEach((T) => { [T.x, T.y].forEach((q) => q.set(0)); [T.z, T.a].forEach((q) => q.set(1)); T.d = 0; dress(T); }); return; }
      let i = 0;
      tiles.forEach((T, t) => {
        const o = was.get(t);
        if (!o) return;
        const dx = o[0] - T.el.offsetLeft, dy = o[1] - T.el.offsetTop;
        T.x.x += dx; T.y.x += dy;
        if (Math.abs(dx) + Math.abs(dy) > 8) T.w.animate([{ opacity: 1 }, { opacity: 0, offset: 0.14 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }], { duration: 900 });      // no two figures over each other on the way
      });
      want.forEach(([t]) => { const T = tiles.get(t); T.d = 0.012 * i++; });
      fresh.forEach((T, j) => { T.a.set(0); T.a.g = 1; T.z.set(0.35); T.z.g = 1; T.y.set(30); T.y.g = 0; T.d = 0.16 + j * 0.02; });
      tiles.forEach(dress);
      live.wake();
    }
    function dress(T) {
      const st = T.el.style, rest = !T.x.x && !T.y.x && T.z.x === 1;
      st.transform = rest ? "" : `translate(${T.x.x.toFixed(1)}px, ${T.y.x.toFixed(1)}px) scale(${T.z.x.toFixed(3)})`;
      st.opacity = T.a.x === 1 ? "" : T.a.x.toFixed(3);
    }
    function shelf(dt) {
      let on = false;
      const f = (T) => {
        if (T.d > 0) { T.d -= dt; on = true; return; }
        const m = [T.x, T.y, T.z, T.a].map((q) => q.step(dt)).some(Boolean);
        if (m) { dress(T); on = true; }
      };
      tiles.forEach(f);
      gone.forEach((T) => { f(T); if (T.a.x < 0.02) { gone.delete(T); T.el.remove(); } });
      return on;
    }

    /* ---------------------------------------------------------------- moving through it */
    const kAt = (pos) => { let k = 0; dec.forEach((d, i) => { if (d.x <= pos + 0.001) k = i; }); return k; };
    const race = (q) => (q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2);
    const live = ticker((dt, t) => {
      let on = shelf(dt);
      if (S.race) {
        if (S.race.t0 == null) S.race.t0 = t + S.race.wait;
        const q = clamp((t - S.race.t0) / S.race.ms, 0, 1);
        S.pos.set(race(q) * END); S.knob.set(free(S.pos.x));
        num.textContent = `${kAt(S.pos.x) + 1} of ${dec.length}`;
        if (q >= 1) { S.race = null; S.on.g = 1; S.knob.g = LAST; }
        on = true;
      } else if (S.pos.step(dt)) on = true;
      S.ring.w = S.knob.w = S.drag ? 26 : 9;                                    // in the hand they keep up with it
      if (S.drag || S.playing) S.knob.g = free(S.pos.x);
      if (S.playing) { const q = `${kAt(S.pos.x) + 1} of ${dec.length}`; if (num.textContent !== q) num.textContent = q; }
      /* the figures' date: the story's own, or the pointer's while it reads another day, then back */
      if (S.peek != null) { S.locked = false; S.rd.g = S.peek; if (S.rd.step(dt)) on = true; } else if (S.locked) S.rd.set(S.pos.x);
      else { S.rd.g = S.pos.x; S.rd.step(dt); on = true; if (Math.abs(S.rd.x - S.pos.x) < 0.03) S.locked = true; }
      S.gh.g = S.race || S.pos.g > END - 0.02 ? 0 : 1;
      [S.ring, S.knob, S.gh, S.on].forEach((q) => { if (q.step(dt)) on = true; });
      place();
      return on;
    });
    /* the player's knob between two steps while the reader drags: it follows the date */
    const free = (p) => { const k = kAt(p), a = dec[k].x, b = k < LAST ? dec[k + 1].x : END; return clamp(k - 1 + (b > a ? (p - a) / (b - a) : 1), 0, LAST); };
    /* the decision in force: its number, its ring and its place in the player at once; its words and logos once the hand slows */
    function choose(k, wait) {
      if (k !== S.k) {
        S.k = k; S.ring.g = dec[k].x;
        num.textContent = `${k + 1} of ${dec.length}`;
        prev.disabled = k === 0; next.disabled = k === LAST;
        range.value = String(k); range.setAttribute("aria-valuetext", `Decision ${k + 1}, ${day(dec[k].day)}: ${dec[k].p.did}`);
      }
      if (!S.drag && !S.playing) S.knob.g = k;
      if (!S.playing) label();
      clearTimeout(S.wait);
      if ((S.playing ? -2 - k : k) !== shown) { const f = () => { const was = shown < -1 ? -2 - shown : shown, dir = k >= was ? 1 : -1; tell(k, dir, still(), S.playing); hold(k, still(), dir); }; if (wait) S.wait = setTimeout(f, wait); else f(); }
      live.wake();
    }
    /* a step rests where the next decision takes over (the last one on today), so its own stretch of the line is in view */
    const rest = (k) => (k === LAST ? END : Math.max(dec[k].x, dec[k + 1].x));
    function step(k, w) {
      S.race = null; S.on.g = 1; S.peek = null; S.pos.w = w; S.pos.g = rest(k);
      if (still()) { S.pos.set(rest(k)); S.rd.set(S.pos.x); S.ring.set(dec[k].x); S.knob.set(k); S.gh.set(0); S.on.set(1); }
      choose(k);
      if (still()) { S.gh.set(k === LAST ? 0 : 1); near = -1; place(); }
    }
    const pick = (k) => { pause(); step(k, 7); };
    const label = () => { play.lastChild.textContent = S.playing ? "Pause" : S.pos.g >= END - 0.01 ? "Play the story" : "Play on"; };
    function pause() { clearTimeout(S.timer); S.playing = false; play.classList.remove("is-on"); card.setAttribute("aria-live", "polite"); label(); }
    /* stopped by the reader: the line stays where it is, on a session, and the reasons of the decision in force come in */
    function halt() { pause(); S.pos.g = Math.round(clamp(S.pos.x + 0.4, 0, END)); choose(kAt(S.pos.g)); S.knob.g = free(S.pos.g); label(); }
    /* Play stops at the decisions that traded, 1.8 seconds each; the line runs on through the others without stopping */
    const stops = dec.filter((d) => d.traded).map((d) => d.i);
    function run() {
      if (S.playing) { halt(); return; }
      hurry();
      if (!stops.length) return;
      const fresh = S.pos.g >= END - 0.01;
      let j = fresh ? 0 : stops.findIndex((k) => dec[k].x > S.pos.g + 0.01);
      if (j < 0) { pick(LAST); return; }
      S.playing = true;
      play.classList.add("is-on"); card.setAttribute("aria-live", "off");
      /* one column: the head goes up, so that the headlines are seen under the chart while it plays */
      if (card.getBoundingClientRect().top + 200 > innerHeight) scrollBy({ top: el.getBoundingClientRect().top - 52, behavior: still() ? "auto" : "smooth" });
      const go1 = () => {
        if (!S.playing) return;
        if (j >= stops.length) { pause(); choose(LAST); return; }
        const k = stops[j], first = fresh && j === 0;
        j += 1;
        const to = j < stops.length ? dec[stops[j]].x : END;
        const on = () => { S.pos.w = 3.4; S.pos.g = to; if (still()) { S.pos.set(to); S.rd.set(to); S.ring.set(dec[k].x); S.gh.set(to < END ? 1 : 0); near = -1; } live.wake(); };
        S.race = null; S.on.g = 1; S.peek = null;
        if (first && !still()) { S.pos.w = 9; S.pos.g = 0; S.timer = setTimeout(() => { on(); S.timer = setTimeout(go1, 1800); }, 620); }      // back to the first day, then on
        else { on(); S.timer = setTimeout(go1, 1800); }
        choose(k); label();
      };
      go1();
    }
    const icon = (p, cls) => h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, class: cls, "aria-hidden": "true" }, h("path", { d: p, fill: "currentColor" }));
    const play = h("button", { type: "button", class: "st-play", onclick: run }, icon("M4 2.2v11.6L13.5 8z", "i-play"), icon("M4 2.5h3v11H4zM9 2.5h3v11H9z", "i-pause"), h("span", {}, "Play the story"));
    const arrow = (d) => h("svg", { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "aria-hidden": "true" }, h("path", { d }));
    const prev = h("button", { type: "button", class: "st-step", "aria-label": "The decision before", onclick: () => pick(Math.max(0, S.k - 1)) }, arrow("M10 3L5 8l5 5"));
    const next = h("button", { type: "button", class: "st-step", "aria-label": "The next decision", disabled: true, onclick: () => pick(Math.min(LAST, S.k + 1)) }, arrow("M6 3l5 5-5 5"));
    const range = h("input", { type: "range", min: 0, max: LAST, step: 1, value: LAST, "aria-label": "Step through Claude's decisions", oninput: () => { const k = +range.value; pause(); S.race = null; S.peek = null; S.pos.w = 11; S.pos.g = rest(k); if (still()) step(k, 7); else choose(k, 90); } });
    const fill = h("i", { "aria-hidden": "true" }), knob = h("em", { "aria-hidden": "true" }), bar = h("div", { class: "st-bar" }, range, fill, knob);
    const num = h("span", { class: "st-n" }, `${dec.length} of ${dec.length}`), ctl = h("div", { class: "st-ctl" }, play, bar, num, h("div", { class: "st-ar" }, prev, next));

    /* the hand on the chart. A mouse over it reads a day; pressed, or a finger moving sideways, it moves the story, which runs on
       a little when let go and rests on a session. A finger that scrolls the page changes nothing; a tap goes to that day */
    const posOf = (ev) => { const r = plot.getBoundingClientRect(); return G ? clamp(((ev.clientX - r.left - G.L) / (G.W - G.L - G.R)) * END, 0, END) : 0; };
    let P = null;
    function scrub(ev) {
      const p = posOf(ev);
      S.race = null; S.on.g = 1; S.peek = null; S.locked = true; S.pos.w = 34; S.pos.g = p;
      if (still()) { S.pos.set(p); S.knob.set(free(p)); }
      choose(kAt(p), 130);
    }
    function grab(ev) { pause(); S.drag = true; plot.classList.add("is-drag"); plot.setPointerCapture(ev.pointerId); scrub(ev); }
    function settle(p) {
      S.drag = false; plot.classList.remove("is-drag");
      S.pos.g = Math.round(clamp(p, 0, END));
      if (still()) S.pos.set(S.pos.g);
      choose(kAt(S.pos.g), 60);
      S.knob.g = free(S.pos.g);
      label();
    }
    plot.addEventListener("pointerdown", (ev) => { if (ev.button) return; P = { x: ev.clientX, y: ev.clientY, finger: ev.pointerType !== "mouse" }; if (!P.finger) grab(ev); });
    plot.addEventListener("pointermove", (ev) => {
      if (P && P.finger && !S.drag) { const dx = Math.abs(ev.clientX - P.x), dy = Math.abs(ev.clientY - P.y); if (dx > 8 && dx > dy) grab(ev); return; }
      if (S.drag) scrub(ev);
      else if (ev.pointerType === "mouse" && !S.race && !S.playing) { S.peek = Math.round(posOf(ev)); S.locked = false; live.wake(); }
    });
    plot.addEventListener("pointerup", (ev) => {
      if (S.drag) { S.pos.w = 7; settle(S.pos.x + S.pos.v * 0.16); } else if (P && P.finger) { pause(); S.locked = true; S.race = null; S.pos.w = 9; settle(posOf(ev)); }
      P = null;
    });
    plot.addEventListener("pointercancel", () => { if (S.drag) settle(S.pos.x); P = null; });
    plot.addEventListener("pointerleave", () => { if (!S.drag && S.peek != null) { S.peek = null; live.wake(); } });

    /* every logo of the story, fetched and decoded once the page is at rest: none pops in while it plays */
    const stock = [], load = () => {
      if (stock.length) return;
      new Set(dec.flatMap((d) => [...(d.held || []), ...(d.u.new || []), ...(d.u.closed || []), ...(d.u.resized || [])].map((x) => x.ticker))).forEach((t) => {
        const x = K.logo(t, 44).querySelector("img");
        if (x) { x.loading = "eager"; stock.push(x); if (x.decode) x.decode().catch(() => {}); }
      });
    };

    const port = h("div", { class: "st-port" }, cap2, strip);
    const el = h("section", { class: "st", "aria-label": "The portfolio's story, decision by decision" }, h("div", { class: "st-l" }, figs, plot, ctl, port), card);
    const ro = window.ResizeObserver ? new ResizeObserver(() => { fit(); draw(); }) : null;
    const io = window.IntersectionObserver ? new IntersectionObserver((en) => live.see(en[en.length - 1].isIntersecting), { rootMargin: "80px" }) : null;
    /* the name of who built it is under the question; once that has scrolled away it stands in the site bar */
    const io2 = window.IntersectionObserver && top(".cp-by") ? new IntersectionObserver((en) => root.classList.toggle("cp-past", !en[en.length - 1].isIntersecting), { rootMargin: "-57px 0px 0px 0px" }) : null;
    if (io2) io2.observe(top(".cp-by"));

    /* the opening: the rule draws, the two lines run from the first day to today while the figures step through every session,
       then the decision's words and the logos arrive */
    function open() {
      const flown = root.classList.contains("svld-on");             // the loader's line is on its way to be the rule (index.html)
      root.removeAttribute("data-cp-in");
      if (!RUN.on) opening();
      el.classList.toggle("is-flown", flown);
      el.classList.remove("is-armed");
      const late = flown ? 260 : 0;                                // the figures only once the loader's line has gone by to its place
      lift(top(".cp-ans"), 300); lift(top(".top-right"), 420); lift(document.querySelector(".pub-disclaimer"), 460);
      figs.querySelectorAll("p, .st-day").forEach((x, i) => lift(x, 160 + late + i * 40));
      go(svg, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 160 + late });
      lift(ctl, 560);
      comeIn(cur_, 1, 780, 0.8);
      lift(cap2, 940);
      let i = 0;
      tiles.forEach((T) => { T.a.set(0); T.a.g = 1; T.z.set(0.35); T.z.g = 1; T.y.set(30); T.y.g = 0; T.d = 0.96 + i++ * 0.018; dress(T); });
      S.on.set(0); S.pos.set(0); S.locked = true; S.race = { ms: 1380, wait: 220 + late, t0: null };
      RUN.end.push(() => { if (S.race) { S.race = null; S.pos.w = 13; S.pos.g = END; S.knob.g = LAST; num.textContent = `${dec.length} of ${dec.length}`; } S.on.g = 1; tiles.forEach((T) => { T.d = 0; }); live.wake(); });
      live.wake();
    }
    ST = { el, stop() { pause(); clearTimeout(S.wait); live.stop(); if (ro) ro.disconnect(); if (io) io.disconnect(); if (io2) io2.disconnect(); root.classList.remove("cp-past"); hurry(); ST = null; },
      /* "wait": laid out but unseen, for the loader to lift; true: the opening; false: at rest */
      start(how2) {
        const move = how2 && !still();
        fit();
        if (ro && !ST.on) { ro.observe(plot); if (io) io.observe(plot); ST.on = true; if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (ST) { fitted = 0; fit(true); draw(); } }); }
        if (shown < 0) { tell(LAST, 1, true); hold(LAST, true); }
        draw();
        setTimeout(load, move ? 2400 : 400);
        if (!move) { root.removeAttribute("data-cp-in"); el.classList.remove("is-armed"); return; }
        el.classList.add("is-armed");
        if (how2 === "wait") { S.pos.set(0); S.rd.set(0); place(); } else open();
      } };
    return el;
  }

  /* ================================================================ how it decides: the latest run on a wall of logos.
     Every S&P 500 company is on it, one tile each, largest first (one sheet, wall.webp). First the whole wall; then what the
     screens left out sinks in a wave and the short list stays lit; the companies turned down come out of it, each with
     Claude's own reason beside it; then the one it traded, large, in the middle of the wall; last the portfolio, in rows,
     with names and weights. On a computer the section holds still while the page's scroll walks through the stages (_fit()),
     on a phone the wall holds still and the rows go by under it; one stage at a time, so that each is seen. A pointer that
     moves over a stage, a click or a tap goes straight to it. Every logo says what became of its company */
  function how(D, K) {
    const u = ((D.up && D.up.updates) || []).find((x) => x.funnel && ok(x.funnel.read));
    if (!u) return null;
    const f = u.funnel, set = (l) => new Set((l || []).map((x) => x.ticker || x)), trades = deals(u), word = new Map(trades.map((x) => [x[0], x[2]])), kinds = new Set(trades.map((x) => x[2]));
    const no = new Map((u.considered || []).filter((x) => !word.has(x.ticker)).map((x) => [x.ticker, x.why_not])), held = new Map((u.held || []).map((x) => [x.ticker, x.weight])), cand = set(f.tickers);
    const made = day(K.date(u.decided_at) || u.date), shown_ = f.shown || f.candidates;
    /* read, put in front of Claude, turned down, traded, held after it: each number follows from the one before */
    const steps = [
      { id: "read", n: f.read, w: "companies read", t: "Prices, trends and company filings", on: null },
      { id: "shown", n: shown_, w: "shown to Claude", t: "Picked by fixed rules", on: cand, cap: "Fixed screens' picks, the largest companies, the biggest movers and what it held." },
      no.size ? { id: "no", n: no.size, w: "turned down", t: f.searches > 0 ? `After ${f.searches} search${f.searches === 1 ? "" : "es"} on the web` : "Each with the reason", on: set(no.keys()), cap: `Claude's own words, from its decision of ${made}. Pick one to read the rest.` } : null,
      trades.length ? { id: "sent", n: trades.length, w: kinds.size === 1 ? [...kinds][0].toLowerCase() : "traded", t: "Checked against the rules, then ordered", on: set(word.keys()),
        cap: u.filled_on ? `Filled on ${day(u.filled_on)}, at the end of the session${kinds.size === 1 && kinds.has("Bought") ? ", and paid from cash" : ""}.` : "Its orders are not filled yet." } : null,
      { id: "held", n: f.names, w: trades.length ? "held after it" : "held, nothing traded", t: "Each with a reason and a rule for selling", on: set(held.keys()), cap: `What it holds, by the weight set on ${made}. Pick one to read why.` }].filter((x) => x && ok(x.n) && (x.on === null || x.on.size));
    const LAST = steps.length - 1, STEP = 200;
    const cv = h("canvas", { class: "st-wall", role: "img", "aria-label": `The logos of the S&P 500 companies: ${f.read} read, ${shown_} shown to Claude, ${f.names} held` });
    const tags = h("div", { class: "st-tags" }), pane = h("div", { class: "st-pane" }, cv, tags), cap = h("p", { class: "st-wcap" }), box = h("div", { class: "st-wbox" }, pane, cap);
    let W = null, img = null, stage = -1, goal = -1, timer = 0, g = null, hand = null, hot = null, seen = false, big = null, off = 0, scrolled = 0;
    const A = [], by = new Map(), hd = new Map();
    const btn = steps.map((x, i) => h("li", { style: `--i:${i}` }, h("button", { type: "button", "aria-pressed": "false", onclick: () => take(i, true) },
      h("b", { class: "st-fl" }), " ", h("span", { class: "w" }, x.w), " ", h("span", { class: "t" }, x.t))));
    btn.forEach((b, i) => { const q = b.querySelector("b"); q._v = String(steps[i].n); q.append(h("span", {}, q._v)); });
    /* the stages under a mouse: only one that moves over them, never the page scrolling under one at rest */
    let M = null, over = -1, wait = 0;
    const list = h("ol", { onpointermove: (ev) => {
      if (ev.pointerType !== "mouse") return;
      if (!M) { M = [ev.clientX, ev.clientY]; return; }
      if (Math.hypot(ev.clientX - M[0], ev.clientY - M[1]) < 4) return;
      M = [ev.clientX, ev.clientY];
      if (performance.now() - scrolled < 250) return;
      const i = btn.findIndex((b) => b.contains(ev.target));
      if (i === over) return;
      over = i; clearTimeout(wait);
      if (i >= 0) wait = setTimeout(() => take(i), 90);
    }, onpointerleave: () => { M = null; over = -1; clearTimeout(wait); hand = null; } }, btn);
    const touch = () => matchMedia("(hover: none)").matches;
    const REST = () => (steps[Math.max(0, stage)].cap ? steps[stage].cap : `Every tile is an S&P 500 company${W && W.by === "value" ? ", the largest first" : ""}. ${touch() ? "Tap a stage to see what became of them." : "Pick one to see what happened to it."}`);
    const say = (...x) => cap.replaceChildren(...x);
    say(REST());

    /* ---- its size: small tiles for the wall, whole device pixels wide, so that every gap between two is the same */
    function size() {
      const w = pane.clientWidth, small = w < 520, r = Math.min(3, devicePixelRatio || 1), gap = Math.max(1, Math.round((w / 28) * 0.05 * r)) / r;
      const cell_ = (n) => Math.floor(((w + 2 * gap) * r) / n) / r, spare = (n) => w + 2 * gap - cell_(n) * n;
      const cols = small ? 25 : [28, 29, 27, 30].reduce((a, n) => (spare(n) < spare(a) - 2 ? n : a)), c = cell_(cols), rows = Math.ceil(A.length / cols), H = Math.round(c * rows - 2 * gap);
      cv.style.height = `${H}px`;
      cv.width = Math.round(w * r); cv.height = Math.round(H * r);
      g = { w, H, c, cols, rows, r, small, s: c - 2 * gap, ox: -gap + (small ? Math.round((spare(cols) / 2) * r) / r : 0), oy: -gap, x: cv.getContext("2d") };
    }
    const cell = (i) => ({ x: g.ox + ((i % g.cols) + 0.5) * g.c, y: g.oy + (Math.floor(i / g.cols) + 0.5) * g.c });
    /* a group in rows as even as they come (4, 5, 4), as large as they fit, names under the logos */
    function group(l) {
      const m = l.length, lab = g.small ? 36 : 52, top_ = g.small ? 60 : 104, gx = g.small ? 10 : 24;
      let best = null;
      for (let R = 1; R <= m; R++) {
        const base = Math.floor(m / R), x = m - base * R, per = Array(R).fill(base);
        if (x) { const mid = (R - 1) / 2, order = per.map((_, i) => i).sort((a, b) => (x % 2 === R % 2 ? Math.abs(a - mid) - Math.abs(b - mid) : Math.abs(b - mid) - Math.abs(a - mid))); order.slice(0, x).forEach((i) => { per[i] += 1; }); }
        const even = per.every((p, i) => p === per[R - 1 - i]), cw = g.w / Math.max(...per), s = Math.min(top_, cw - gx, g.H / R - lab - (g.small ? 12 : 16)), score = s * (even ? 1 : 0.86) - R * 0.5;
        if (s > 20 && (!best || score > best.score)) best = { score, per, cw, s };
      }
      if (!best) return null;
      const rh = Math.min(g.H / best.per.length, best.s + lab + (g.small ? 28 : 64)), y0 = (g.H - rh * best.per.length) / 2, at_ = new Map(), wide = Math.max(...best.per), pitch = wide > 2 ? (g.w - best.s) / (wide - 1) : best.cw;             // the fullest row ends on the wall's own edges
      let k = 0;
      best.per.forEach((p, r) => { for (let i = 0; i < p; i++) { const x = g.w / 2 + (i - (p - 1) / 2) * pitch, cw = Math.min(pitch, 2 * Math.min(x + 12, g.w - x + 12)), y = y0 + rh * r + rh / 2 - lab / 2; at_.set(l[k++], { x, y, s: best.s, l: x - cw / 2, t: y - best.s / 2, w: cw, pad: best.s + (g.small ? 6 : 12) }); } });
      return at_;
    }
    /* a few companies, each beside its reason: one in the middle of the wall, or a list on a phone, two columns on a computer */
    function cast(l) {
      const m = l.length, one = m === 1, cols = one || g.small || (g.w < 720 && m < 5) ? 1 : m > 4 && g.w > 1100 ? 3 : 2, rows = Math.ceil(m / cols), gap = 40, at_ = new Map();
      const cw = one ? Math.min(g.w, g.small ? g.w : 620) : (g.w - gap * (cols - 1)) / cols, x0 = one ? (g.w - cw) / 2 : 0, rh = Math.min(g.H / rows, g.small ? 999 : 192), y0 = (g.H - rh * rows) / 2, s = Math.round(Math.min(one ? (g.small ? 88 : 144) : g.small ? 56 : g.w < 860 ? 96 : 112, rh - 12)), hh = one ? s + (g.small ? 40 : 56) : rh;
      l.forEach((t, i) => {
        const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * rh + rh / 2;
        at_.set(t, { x: x + s / 2, y, s, l: x, t: y - hh / 2, w: cw, h: hh, pad: s + (g.small ? 14 : one ? 32 : 24), one, free: one ? [x - 24, y - hh / 2 - 4, x + cw + 24, y + hh / 2 + 4] : [-9, y0 - 4, g.w + 9, g.H - y0 + 4] });
      });
      return at_;
    }

    /* ---- a stage: where every tile goes, and when it starts */
    function light(i, from) {
      const was = stage;
      stage = i;
      btn.forEach((b, j) => {
        const on = j === i, bt = b.firstChild;
        if ((bt.getAttribute("aria-pressed") === "true") === on) return;
        bt.setAttribute("aria-pressed", String(on));
        if (on && seen) { const q = bt.firstChild, v = q._v; q._v = ""; flip(q, v, was > i ? -1 : 1); }      // the count turns over as it takes the light
      });
      if (!W || !g) return;
      if (was !== i) { say(REST()); if (was >= 0 && !still()) go(cap, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 160, easing: "linear" }); }
      const x = steps[i], order = (l) => [...l].filter((t) => by.has(t)).sort((a, b) => (held.get(b) || 0) - (held.get(a) || 0) || by.get(a).i - by.get(b).i);
      const own = x.id === "held", l = x.id === "held" || x.id === "no" || x.id === "sent" ? order(x.on) : null;
      big = !l || !l.length ? null : own ? group(l) : cast(l);
      tag(x, l);
      const O = from || { x: 0, y: 0 }, first = was < 0, n0 = Math.hypot(g.w, g.H), k = still(), gaps = !own && big ? [...big.values()].map((p) => p.free) : [], place_ = new Map();
      if (big) l.forEach((t, j) => place_.set(by.get(t), [big.get(t), j]));
      A.forEach((T) => {
        const p = cell(T.i), lit = !x.on || T.all.some((t) => x.on.has(t)), far = Math.hypot(p.x - O.x, p.y - O.y) / n0, q = place_.get(T);
        if (first) { T.x.set(p.x); T.y.set(p.y + 16); T.s.set(g.s * 0.5); T.a.set(0); }
        const under = own || gaps.some((r) => p.x > r[0] - g.c / 2 && p.x < r[2] + g.c / 2 && p.y > r[1] - g.c / 2 && p.y < r[3] + g.c / 2);
        T.to = q ? { x: q[0].x, y: q[0].y, s: q[0].s, a: 1, w: 6.8 } : { x: p.x, y: p.y, s: !x.on || lit ? g.s : g.s * 0.7, a: !x.on || lit ? 1 : under ? 0 : 0.1, w: first ? 11 : lit ? 9 : 11 };
        T.d = first ? far * 0.5 : q ? 0.08 + 0.022 * q[1] : lit ? 0.06 + far * 0.4 : far * 0.44;
        if (k) { T.d = 0; [["x", T.to.x], ["y", T.to.y], ["s", T.to.s], ["a", T.to.a]].forEach(([m, v]) => T[m].set(v)); T.to = null; }
      });
      if (hot) { hot.h.g = 0; hot = null; }
      T_.wake();
      if (k) paint();
    }
    const short = (n) => K.clean(String(n).replace(/ \(Class [A-Z]\)$/, "")).replace(/,? (Inc|Corp|Co|Ltd|plc)\.?$/i, "");
    /* one line of the decision's key points that names the company: why it was bought or sold */
    const because = (nm) => { const w = nm.split(" ")[0], p = u.points || {}; return tight([...(p.why || []), ...(p.how || [])].find((s) => s.includes(w)) || ""); };
    /* the names over the logos: buttons, so that a keyboard and a screen reader reach them too */
    function tag(x, l) {
      [...tags.children].forEach((b) => { if (b._out) return; b._out = true; b.inert = true; b.style.pointerEvents = "none"; if (still()) { b.remove(); return; } b.querySelectorAll(".wd").forEach((w) => w.animate([{ transform: "none" }, { transform: "translateY(-112%)" }], { duration: 200, easing: AWAY, fill: "both" })); b.querySelectorAll(".y").forEach((w) => w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "both" })); setTimeout(() => b.remove(), 210); });
      if (!big) return;
      l.forEach((t, i) => {                                       // each rises once its logo has landed
        const p = big.get(t), T = by.get(t), nm = short(W.n[T.q]), own = x.id === "held", line = (cls, s) => (s ? h("span", { class: `ln ${cls}` }, h("span", { class: "wd" }, s)) : null);
        const why = x.id === "no" ? gist(no.get(t), g.small ? (g.w > 340 ? 90 : 84) : 112) : x.id === "sent" && l.length < 5 ? because(nm) : "", w = held.get(t);
        const from = { rect: () => { const r = cv.getBoundingClientRect(); return { left: r.left + T.x.x - T.s.x / 2, top: r.top + T.y.x - T.s.x / 2, width: T.s.x, height: T.s.x }; } };
        const b = h("button", { type: "button", "aria-haspopup": "dialog", class: own ? "is-row" : `is-cell${p.one ? " is-one" : ""}`,
          style: `left:${p.l.toFixed(1)}px;top:${p.t.toFixed(1)}px;width:${p.w.toFixed(1)}px;${own ? `padding-top:${p.pad.toFixed(1)}px` : `height:${p.h.toFixed(1)}px;padding-left:${p.pad.toFixed(1)}px`}`,
          onclick: () => (x.id === "no" ? turned(t, W.n[T.q], no.get(t), made, K, from) : K.holding(t, from, u.date)) },
        line("nm", nm), " ", own ? line(`wt${word.get(t) === "Bought" || word.get(t) === "Added" ? " is-moved" : ""}`, `${pct(w, 0).slice(1)}`) : x.id === "sent" ? line("wt is-moved", `${word.get(t)}${word.get(t) !== "Sold" && ok(w) ? ` at ${pct(w, 0).slice(1)} of the portfolio` : ""}`) : null, " ", why ? h("span", { class: "y" }, why) : null);
        tags.append(b);
        const n = b.querySelector(".nm .wd"), ws = nm.split(" "), roomy = own ? p.w + 6 : p.w - p.pad;
        while (ws.length > 1 && n.offsetWidth > roomy) { ws.pop(); n.textContent = ws.join(" "); }          // "Bristol Myers" where the whole name has no room
        if (still()) return;
        b.querySelectorAll(".wd").forEach((q, j) => go(q, [{ transform: "translateY(112%)" }, { transform: "none" }], { duration: 620, delay: (own ? 600 : 420) + i * (own ? 26 : 60) + j * 50 }));
        lift(b.querySelector(".y"), 520 + i * 60);
      });
    }

    /* ---- the picture */
    const T_ = ticker((dt) => {
      let on = false;
      A.forEach((T) => {
        if (T.to) { T.d -= dt; on = true; if (T.d <= 0) { const o = T.to; T.x.w = T.y.w = T.s.w = o.w; T.a.w = o.w * 1.15; T.x.g = o.x; T.y.g = o.y; T.s.g = o.s; T.a.g = o.a; T.to = null; } }
        const a = T.x.step(dt), b = T.y.step(dt), c2 = T.s.step(dt), d = T.a.step(dt), e2 = T.h.step(dt);
        if (a || b || c2 || d || e2) on = true;
      });
      paint();
      return on;
    });
    function one(x, T, s) {
      const free = s > g.c * 1.05, X = (free ? clamp(T.x.x, s / 2, g.w - s / 2) : T.x.x) - s / 2, Y = (free ? clamp(T.y.x, s / 2, g.H - s / 2) : T.y.x) - s / 2, large = s > 34, rad = large ? Math.min(6, (s - 34) * 0.4) : 0;
      if (T.h.x > 0.01) { x.globalAlpha = 1; x.fillStyle = "rgb(11, 12, 14)"; x.fillRect(X - 3 * T.h.x, Y - 3 * T.h.x, s + 6 * T.h.x, s + 6 * T.h.x); }
      x.globalAlpha = T.a.x + (1 - T.a.x) * 0.9 * T.h.x;
      if (rad) { x.save(); x.beginPath(); x.moveTo(X + rad, Y); x.arcTo(X + s, Y, X + s, Y + s, rad); x.arcTo(X + s, Y + s, X, Y + s, rad); x.arcTo(X, Y + s, X, Y, rad); x.arcTo(X, Y, X + s, Y, rad); x.closePath(); x.clip(); }
      const pic = large && hd.get(T.t);
      if (W.no.has(T.t)) {
        x.fillStyle = "rgb(58, 61, 68)"; x.fillRect(X, Y, s, s);
        x.fillStyle = "rgb(238, 237, 233)"; x.font = `600 ${Math.round(s * 0.36)}px "Instrument Sans", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(T.t.slice(0, 4), X + s / 2, Y + s / 2);
      } else if (pic) x.drawImage(pic, X, Y, s, s);
      else x.drawImage(img, (T.q % W.cols) * W.cell + 0.5, Math.floor(T.q / W.cols) * W.cell + 0.5, W.cell - 1, W.cell - 1, X, Y, s, s);
      if (rad) x.restore();
    }
    function paint() {
      if (!g) return;
      const { r, x, s: s0 } = g, up = [];
      x.setTransform(r, 0, 0, r, 0, 0);
      x.clearRect(0, 0, g.w, g.H);
      x.imageSmoothingQuality = "high";
      A.forEach((T) => { if (T.a.x < 0.012) return; if (T.s.x > s0 * 1.02 || T.h.x) up.push(T); else one(x, T, T.s.x); });
      up.sort((a, b) => a.h.x - b.h.x || a.s.x - b.s.x).forEach((T) => one(x, T, T.s.x + Math.max(g.c * 0.9, 58 - T.s.x) * T.h.x * (T.s.x > 40 ? 0 : 1)));
      x.globalAlpha = 1;
    }

    /* ---- what became of a company: the logo under the pointer comes forward and the line under the wall says it. With a
       finger the tiles are too small to pick one: there the stages and the large logos are what answers */
    function ask(T) {
      if (T === hot) return;
      if (hot) hot.h.g = 0;
      hot = T;
      if (T) { T.h.g = 1; if (still()) T.h.set(1); }
      T_.wake();
      if (!T) { say(REST()); return; }
      const t = T.t, why = no.get(t);
      say(h("b", {}, short(W.n[T.q])), held.has(t) ? ` is held at ${pct(held.get(t), 1).slice(1)} of the portfolio.` : word.get(t) === "Sold" ? " was sold." : why ? ` was turned down. ${gist(why)}.` : T.all.some((q) => cand.has(q)) ? " was put in front of Claude, which chose others." : " was left out by the screens this time.");
    }
    const hit = (ev) => { if (!g || big || g.c < 24) return null; const r = cv.getBoundingClientRect(), cx = Math.floor((ev.clientX - r.left - g.ox) / g.c), cy = Math.floor((ev.clientY - r.top - g.oy) / g.c); return cx < 0 || cx >= g.cols || cy < 0 ? null : A[cx + cy * g.cols] || null; };
    cv.addEventListener("pointermove", (ev) => { if (ev.pointerType !== "mouse") return; const T = hit(ev); cv.style.cursor = T && held.has(T.t) ? "pointer" : ""; ask(T); });
    cv.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") ask(null); });
    cv.addEventListener("click", (ev) => { const T = hit(ev); if (T && T === hot && held.has(T.t)) K.holding(T.t); else ask(T); });

    /* ---- who moves it: the scroll asks for a stage, and the wall walks there one stage at a time; a pointer goes straight */
    const DWELL = { read: 1150, shown: 900, no: 1000, sent: 900, held: 900 };
    function walk() {
      if (timer || goal === stage || hand || !W) return;
      const i = stage < goal ? stage + 1 : stage - 1;
      light(i, i > stage ? { x: 0, y: 0 } : { x: g.w, y: g.H });
      timer = setTimeout(() => { timer = 0; walk(); }, goal === i ? DWELL[steps[i].id] : i ? 450 : 800);          // one or more behind: it catches up
    }
    function take(i, click) {
      const now = still() ? "auto" : "smooth";
      if (click) {
        if (off) scrollBy({ top: pin.getBoundingClientRect().top - top_ + i * STEP + 20, behavior: now });           // the scroll stands where this stage is
        else { const r = pane.getBoundingClientRect(); if (r.top < 40) scrollBy({ top: r.top - 72, behavior: now }); }
      }
      if (!W) { goal = i; return; }
      hand = { y: click && off ? null : scrollY, t: performance.now() }; clearTimeout(timer); timer = 0; goal = i;
      if (i === stage) return;
      const r = cv.getBoundingClientRect(), b = btn[i].getBoundingClientRect();
      light(i, stage < 0 ? null : { x: clamp(b.left + b.width / 2 - r.left, 0, g.w), y: clamp(b.top + b.height / 2 - r.top, 0, g.H) });      // the wave starts at the stage the reader touched
    }
    function asked() {
      const r = pane.getBoundingClientRect(), vh = innerHeight, p = (vh - r.top) / r.height;
      if (r.bottom < 0 || r.top > vh) { hand = null; return stage; }                    // off the screen: the scroll leads again when it comes back
      if (off) { const t = top_ - pin.getBoundingClientRect().top; return t <= 0 ? (p > 0.35 ? 0 : -1) : Math.min(LAST, Math.floor((t + 60) / STEP)); }
      if (getComputedStyle(box).position === "sticky") {                                    // the wall is pinned, and each row brings its stage as it comes up
        let k = p > 0.4 ? 0 : -1;
        const foot = box.getBoundingClientRect().bottom;
        btn.forEach((b, i) => { const q = b.getBoundingClientRect(); if (i && (i === LAST ? q.bottom < Math.max(vh * 0.88, foot + 130) : q.top < Math.max(vh * 0.78, foot + 40))) k = i; });
        return k;
      }
      const q = clamp((vh * 0.96 - r.bottom) / (vh * 0.42), 0, 1);
      return p < 0.3 ? -1 : p < 0.7 ? 0 : q <= 0 ? Math.min(1, LAST) : Math.min(LAST, 2 + Math.floor(q * (LAST - 1)));
    }
    const onScroll = () => {
      scrolled = performance.now();
      if (!seen || !W || still()) return;
      if (hand && scrolled - hand.t > 900) { if (hand.y == null) hand.y = scrollY; if (Math.abs(scrollY - hand.y) > 100) hand = null; }
      const k = asked();
      if (!hand && k >= 0 && k !== goal) goal = k;
      walk();
    };

    const head = h("div", { class: "st-hd" }, h("h2", { id: "st-how-h" }, "How it decides"), h("p", {}, `The decision of ${made}, from the whole index to the portfolio`));
    const work = h("div", { class: "st-hw" }, box, list, h("p", { class: "st-fp" }, "Each decision is published with a fingerprint before its orders, so it can't be rewritten. ", h("a", { class: "nb", href: "#/cp?open=verify", "aria-haspopup": "dialog" }, "Check it")));
    const stick = h("div", { class: "st-stick" }, head, work), pin = h("div", { class: "st-pin" }, stick), el = h("section", { class: "st-how", "aria-labelledby": "st-how-h" }, pin);
    /* on a computer the section stands still for a thousand pixels of scroll, 200 a stage, where it fits under the site bar whole
       (or without its title) */
    let top_ = 0;
    el._fit = () => {
      const all = stick.offsetHeight, wh = work.offsetHeight, room = innerHeight - 57, fits = !still() && innerWidth >= 1024 && wh + 24 <= room;
      off = fits ? STEP * LAST + 240 : 0;
      top_ = Math.round(all + 24 <= room ? 57 + Math.min(40, (room - all) / 2) : 57 + Math.min(24, (room - wh) / 2) - (all - wh));
      stick.classList.toggle("is-pin", fits);
      stick.style.top = fits ? `${top_}px` : ""; pin.style.height = fits ? `${all + off}px` : "";
    };
    /* the sheet loads when the section comes near, with the larger logos of the companies it will bring forward */
    let ready = null, ro = null, io = null;
    const warm = (pic) => { const x = cv.getContext("2d"); x.globalAlpha = 0.004; x.drawImage(pic, 0, 0, 8, 8); x.globalAlpha = 1; };
    const sharp = async (t) => {
      if (W.no.has(t) || hd.has(t)) return;
      const im = new Image();
      hd.set(t, null); im.src = `logos/${t.replace(".", "_")}.png`;
      try { await im.decode(); const b = window.createImageBitmap ? await createImageBitmap(im) : im; warm(b); hd.set(t, b); if (still()) paint(); else T_.wake(); } catch (_) { /* the sheet's own picture stays */ }
    };
    /* one tile a company: a second class of its shares (Alphabet, Fox, News Corp) goes with the first, and the tile takes the
       ticker Claude looked at */
    function lay() {
      const firms = new Map(), used = (t) => (held.has(t) || no.has(t) || word.has(t) ? 2 : cand.has(t) ? 1 : 0);
      W.t.forEach((t, q) => {
        const key = W.n[q].replace(/ \(Class [A-Z]\)$/, ""), was = firms.get(key);
        if (was) { was.all.push(t); by.set(t, was); if (used(t) > used(was.t)) was.t = t; return; }
        const T = { i: A.length, q, t, all: [t], x: new Sp(0, 9, 0.05), y: new Sp(0, 9, 0.05), s: new Sp(0, 9, 0.05), a: new Sp(0, 9, 0.004), h: new Sp(0, 16, 0.004), d: 0, to: null };
        A.push(T); by.set(t, T); firms.set(key, T);
      });
    }
    el._near = () => {
      if (!ready) ready = fetch("logos/wall.json").then((r) => r.json()).then((j) => new Promise((yes, bad) => {
        const im = new Image();
        im.onload = async () => {
          /* decoded and handed to the graphics card before the wall moves, not during its first frames */
          try { await im.decode(); img = window.createImageBitmap ? await createImageBitmap(im) : im; } catch (_) { img = im; }
          warm(img);
          W = j; W.no = new Set(j.blank || []);
          lay(); size(); say(REST()); el._fit();
          [...no.keys(), ...held.keys(), ...word.keys()].forEach(sharp);
          ro = window.ResizeObserver ? new ResizeObserver(() => { if (pane.clientWidth && Math.abs(pane.clientWidth - g.w) > 1) { size(); if (stage >= 0) light(stage); } el._fit(); }) : null;
          if (ro) { ro.observe(pane); ro.observe(work); }
          io = window.IntersectionObserver ? new IntersectionObserver((en) => T_.see(en[en.length - 1].isIntersecting)) : null;
          if (io) io.observe(cv);
          yes();
        };
        im.onerror = bad; im.src = "logos/wall.webp";
      })).catch(() => { box.hidden = true; });
      return ready;
    };
    addEventListener("resize", el._fit, { passive: true });
    el._seen = () => el._near().then(() => {
      if (!W) return;
      if (still()) { light(LAST); seen = true; return; }
      seen = true;
      addEventListener("scroll", onScroll, { passive: true });
      if (goal >= 0) take(goal); else onScroll();
    });
    el._stop = () => { clearTimeout(timer); T_.stop(); removeEventListener("scroll", onScroll); removeEventListener("resize", el._fit); [ro, io].forEach((o) => o && o.disconnect()); };
    return el;
  }

  /* ================================================================ what it owns: a row a holding, one reason each; the line
     under it is its weight, all on one scale (the largest weight takes the whole row) */
  const brief = (t) => { const s = (cut(t)[0] || "").replace(/\.$/, ""); return s.length > 90 ? `${s.slice(0, 88).replace(/\s+\S*$/, "")}…` : s; };
  function owns(D, K) {
    const rows = (D.hd && D.hd.rows) || [], s = D.s || {};
    if (!rows.length || s.state !== "live") return null;
    const cash = ok(s.cash_weight) && s.cash_weight > 0.005, all = rows.length + (cash ? 1 : 0), top_ = Math.max(...rows.map((r) => r.weight || 0), cash ? s.cash_weight : 0) || 1;
    const li = (w, i, cls, ...kids) => h("li", { class: cls, style: `--i:${i};--w:${((w || 0) / top_).toFixed(4)}` }, kids, h("i", { class: "wb", "aria-hidden": "true" }));
    const el = h("section", { class: "st-own", "aria-labelledby": "st-own-h" }, h("div", { class: "st-hd" }, h("h2", { id: "st-own-h" }, "What it owns"),
      h("p", {}, `Weight and return since bought${D.hd.as_of ? `, at the prices of ${day(D.hd.as_of)}` : ""}. Pick one to read why.`)),
    h("ul", { style: `--rows:${Math.ceil(all / 2)}` }, rows.map((r, i) => li(r.weight, i, null, h("button", { type: "button", "aria-haspopup": "dialog", onclick: (ev) => K.holding(r.ticker, ev.currentTarget.querySelector(".cp-logo")) }, K.logo(r.ticker, 44),
      h("span", { class: "nm" }, h("b", {}, K.clean(r.name || r.ticker)), " ", h("span", { class: "y" }, tight(r.why_short || brief(r.thesis)))), " ", h("span", { class: "wt" }, pct(r.weight, 1).slice(1)), " ",
      h("span", { class: `g ${r.gain_pct > 0.0005 ? "up" : r.gain_pct < -0.0005 ? "down" : ""}` }, pct(r.gain_pct, 1))))),
    cash ? li(s.cash_weight, rows.length, "is-c", h("div", { class: "is-cash" }, h("span", { class: "ca", "aria-hidden": "true" }, "$"), h("span", { class: "nm" }, h("b", {}, "Cash"), h("span", { class: "y" }, "Kept aside, at most 20% by the rules")), h("span", { class: "wt" }, pct(s.cash_weight, 1).slice(1)), h("span", { class: "g" }))) : null));
    /* the rows rise one after the other, their lines draw, the returns turn up digit by digit */
    el._seen = () => {
      if (still()) return;
      el.querySelectorAll(".g").forEach((x, i) => {
        const t = x.textContent;
        if (!t) return;
        const ch = [...t].map((q) => h("span", { class: "wd" }, q));
        x.replaceChildren(h("span", { class: "ln" }, ch));
        let a = null;
        ch.forEach((q, j) => { a = go(q, [{ transform: "translateY(112%)" }, { transform: "none" }], { duration: 700, delay: 240 + i * 34 + j * 26 }); });
        a.finished.then(() => { x.textContent = t; }).catch(() => { x.textContent = t; });
      });
    };
    return el;
  }

  /* the parts below the story: the rule draws, the title's words rise and the rows follow the first time they are in view */
  function reveal(els) {
    const l = els.filter(Boolean), seen = (el) => {
      if (el.classList.contains("is-seen")) return;
      el.classList.add("is-seen");
      rise(el.querySelector(".st-hd h2, summary > b"), 60);
      lift(el.querySelector(".st-hd p, summary > span"), 220);
      if (el._seen) el._seen();
    };
    if (!("IntersectionObserver" in window)) { l.forEach(seen); return null; }
    const near = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting && x.target._near) x.target._near(); }), { rootMargin: "600px 0px" });
    const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); seen(x.target); } }), { rootMargin: "0px 0px -9% 0px" });
    l.forEach((el) => { if (!still()) el.classList.add("st-rise"); if (el._fit) el._fit(); near.observe(el); io.observe(el); });
    if (still()) setTimeout(() => l.forEach((el) => { if (el.isConnected) seen(el); }), 700);                      // nothing to wait for: the whole page is there (a print, a picture of it)
    return { disconnect() { near.disconnect(); io.disconnect(); l.forEach((el) => { if (el._stop) el._stop(); }); } };
  }
  /* the full record unfolds: its panels come up one after the other, their rules draw; it folds back the same way */
  function record(rec) {
    const sum = rec && rec.querySelector("summary"), body = rec && rec.querySelector(".cp-dash");
    if (!sum || !body) return;
    const parts = () => [...body.querySelectorAll(".cp-panel")];
    rec.addEventListener("toggle", () => {
      if (!rec.open || still()) return;
      parts().forEach((p, i) => { lift(p, i * 60, 28, 700); go(p, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 900, delay: i * 60, pseudoElement: "::before" }); });
    });
    sum.addEventListener("click", (ev) => {
      if (!rec.open || still()) return;
      ev.preventDefault();
      if (rec._shut) return;
      rec._shut = true; rec.classList.add("is-shut");
      body.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-16px)" }], { duration: 230, easing: AWAY }).finished.finally(() => { rec.open = false; rec._shut = false; rec.classList.remove("is-shut"); });
    });
  }

  /* a company's case, or a decision's whole note, on one kind of sheet: it rises, its rule draws, the title's words follow, then
     its parts. The logo the reader touched travels to its head. from: that logo, or what gives its place; back: what gets the
     focus again when the sheet closes (Esc, the button, a click outside it) */
  function sheet(title, { from, back, cls }, ...kids) {
    const d = h("dialog", { class: `st-dlg${cls ? ` ${cls}` : ""}`, "aria-label": title }, h("div", { class: "in", tabindex: "-1" }, h("button", { type: "button", class: "cp-x", "aria-label": "Close", onclick: () => shut() },
      h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "aria-hidden": "true" }, h("path", { d: "M3 3l10 10M13 3L3 13" }))), kids));
    const box = from && (from.rect ? from.rect() : from.getBoundingClientRect()), ret = back || document.activeElement;
    let bye = false, away = false;
    const shut = (then) => {
      if (bye) return;
      bye = true;
      if (then) away = true;                                       // the reader goes on to another part of the page: the focus with them
      const end = () => { d.close(); if (then) then(); };
      if (still()) { end(); return; }
      d.classList.add("is-shut");
      d.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(16px)" }], { duration: 200, easing: "ease-in", fill: "forwards" }).finished.finally(end);
    };
    d._shut = shut;
    d.addEventListener("click", (e) => { if (e.target === d) shut(); });
    d.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
    d.addEventListener("close", () => { d.remove(); if (from && from.style) from.style.visibility = ""; if (!away && ret && ret.isConnected && ret.focus) ret.focus({ preventScroll: true }); });
    document.body.append(d);
    d.showModal();
    if (still()) return d;
    const logo = d.querySelector(".id .cp-logo");
    go(d, [{ opacity: 0, transform: "translateY(28px)" }, { opacity: 1, transform: "none" }], { duration: 560 });
    go(d, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 900, delay: 80, pseudoElement: "::before" });
    if (logo && box && box.width) {
      /* a copy flies over the sheet (whose own box would cut it) and hands over to the logo in its place */
      const r = logo.getBoundingClientRect(), o = d.getBoundingClientRect(), fly = logo.cloneNode(true);
      fly.classList.add("is-fly"); fly.style.left = `${r.left - o.left}px`; fly.style.top = `${r.top - o.top}px`;
      fly.querySelectorAll("img").forEach((x) => { x.loading = "eager"; });
      d.append(fly); logo.style.visibility = "hidden";
      if (from.style) from.style.visibility = "hidden";                                                       // it is the same logo: it left its row
      go(fly, [{ transform: `translate(${box.left - r.left}px, ${box.top - r.top - 28}px) scale(${box.width / r.width})` }, { transform: "none" }], { duration: 720 }).finished.finally(() => { logo.style.visibility = ""; fly.remove(); });
    } else if (logo) go(logo, [{ transform: "scale(0.5)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: 100 });
    rise(d.querySelector("h2"), logo ? 300 : 140);
    lift(d.querySelector(".id p, .st-when"), logo ? 380 : 100);
    d.querySelectorAll(".st-lg > span").forEach((x, i) => go(x, [{ opacity: 0, transform: "translateY(16px) scale(0.6)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 260 + i * 40 }));
    d.querySelectorAll(".fg p, .nt").forEach((x, i) => lift(x, 240 + i * 60));
    d.querySelectorAll("section").forEach((x, i) => lift(x, 340 + i * 70, 16));
    return d;
  }
  /* How it works, Verify, Track record, Rules and Legal (cp.js) open the same way: the sheet rises, its rule draws, the
     title's words follow, then its parts */
  function sheetIn(d) {
    if (still()) return;
    go(d, [{ opacity: 0, transform: "translateY(28px)" }, { opacity: 1, transform: "none" }], { duration: 560 });
    go(d, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 900, delay: 80, pseudoElement: "::before" });
    rise(d.querySelector("h2"), 160);
    [...d.querySelectorAll(".cp-dlg-b > *")].slice(0, 9).forEach((x, i) => lift(x, 200 + i * 45));
  }
  const tone = (x) => (x > 0.0005 ? "up" : x < -0.0005 ? "down" : "");
  const fig = (k, v, c) => (v ? h("p", {}, h("b", { class: c || null }, v), h("span", {}, k)) : null);
  const head = (K, t, nm, sub) => h("div", { class: "id" }, K.logo(t, 56), h("div", {}, h("h2", {}, nm), h("p", {}, sub)));
  /* a part of a sheet; a long text in paragraphs of three sentences, nothing else changed in it */
  function part(title, x, K) {
    const s = cut(K.prose(x || ""));
    if (!s[0]) return null;
    const ps = [];
    for (let i = 0; i < s.length; i += 3) ps.push(s.slice(i, i + 3).join(" "));
    if (ps.length > 1 && s.length % 3 === 1) { const z = ps.pop(); ps[ps.length - 1] += ` ${z}`; }                      // no paragraph of one sentence at the end
    return h("section", {}, h("h3", {}, title), ps.map((p) => h("p", {}, tight(p))));
  }
  /* a holding: today's figures, and Claude's case as it wrote it at its last decision. The two have their own dates, as its text
     quotes the prices of that day */
  function holding(r, K, from, D) {
    const sb = r.since_bought || {}, nm = K.clean(r.name || r.ticker), u = ((D && D.up && D.up.updates) || []).find((x) => x.status === "ok" && (x.held || []).some((q) => q.ticker === r.ticker));
    const on = sb.to || (D && D.hd && D.hd.as_of), wrote = u && day(K.date(u.decided_at) || u.date), own = /points? (?:ahead|behind)/.test(r.thesis || "");
    sheet(nm, { from }, head(K, r.ticker, nm, [r.ticker, r.sector].filter(Boolean).join(", ")),
      h("div", { class: "fg" }, fig("of the portfolio", pct(r.weight, 1).slice(1)), fig("since bought", pct(r.gain_pct, 1), tone(r.gain_pct)), fig("S&P 500 ETF, same days", ok(sb.etf) ? pct(sb.etf, 1) : null, tone(sb.etf))),
      on ? h("p", { class: "nt" }, `At the prices of ${day(on)}.${own && wrote && u.date !== on ? ` The text below quotes those of ${day(u.date)}.` : ""}`) : null,
      part(wrote ? `Why Claude holds it, written ${wrote}` : "Why Claude holds it", r.thesis, K), part("What could go wrong", r.risks, K), part("It sells if", r.exit_if, K));
  }
  /* a company it held and sold: from its first purchase to its last sale, what it returned against the same dollars in the ETF
     on the same days, why it was sold and why it had been bought. date: a decision that held it (it may have been held twice) */
  function past(t, K, from, D, date) {
    const ups = ((D.up && D.up.updates) || []).slice().reverse(), px = new Map(((D.cv && D.cv.points) || []).map((p) => [p[0], p[2]])), runs = [];
    let r = null;
    ups.forEach((u) => (u.fills || []).filter((x) => x.ticker === t).forEach((x) => {
      const cost = x.shares * x.price, e = px.get(x.date);
      if (x.side === "sell") {
        if (!r) return;
        const q = Math.min(1, x.shares / r.n);
        r.got += cost; r.etf += e ? r.eu * q * e : NaN; r.eu *= 1 - q; r.n -= x.shares;
        if (r.n < 1e-6) { r.sold = u; r.to = x.date; runs.push(r); r = null; }
      } else {
        if (!r) r = { n: 0, paid: 0, got: 0, etf: 0, eu: 0, buy: u, on: x.date };
        r.n += x.shares; r.paid += cost; r.eu += e ? cost / e : NaN;
      }
    }));
    const run = runs.find((x) => date == null || (x.buy.date <= date && date <= x.sold.date)) || runs[runs.length - 1];
    if (!run) return false;
    const nm = K.clean((D.names || {})[t] || t), key = nm.split(" ")[0], ret = run.got / run.paid - 1, etf = run.etf / run.paid - 1, u = run.sold, was = (u.closed || []).find((x) => x.ticker === t), th = ((run.buy.new || []).find((x) => x.ticker === t) || {}).thesis;
    /* the lines of the selling note that are about it: alone, the whole passage up to the next company; else each line that names it */
    const all = cut(u.alert), about = [];
    let on = false;
    all.forEach((s) => {
      const names = s.includes(key), next = /^(?:I'm|I am) (?:also |not )*(?:buying|keeping|trimming|raising|holding|adding)|^The (?:main )?risks|^Nothing else/.test(s);
      if ((u.closed || []).length === 1) { if (names && !about.length) on = true; else if (next) on = false; } else on = names || (on && /^(?:It|Its|That|This|The rule)\b/.test(s));
      if (on) about.push(s);
    });
    const when = (x) => day(K.date(x.decided_at) || x.date);
    sheet(nm, { from }, head(K, t, nm, `${t}, held from ${day(run.on)} to ${day(run.to)}`),
      h("div", { class: "fg" }, fig("while held", pct(ret, 1), tone(ret)), fig("S&P 500 ETF, same days", ok(etf) ? pct(etf, 1) : null, tone(etf)), fig("of the portfolio when sold", was ? pct(was.from, 1).slice(1) : null)),
      h("p", { class: "nt" }, "From its purchase to its sale, before commissions."),
      part(`Why Claude sold it, written ${when(u)}`, about.slice(0, 6).join(" ") || ((u.points || {}).why || []).join(". "), K), part(`Why it had bought it, written ${when(run.buy)}`, th, K));
    return true;
  }
  /* a company it looked at and turned down: the whole reason */
  function turned(t, raw, why, made, K, from) {
    const nm = K.clean(String(raw || t).replace(/ \(Class [A-Z]\)$/, ""));
    sheet(nm, { from }, head(K, t, nm, `${t}, turned down on ${made}`), part("Why Claude passed on it", why, K));
  }
  /* a decision's whole note, in Claude's own words: what it did, what it saw, what it passed on, what it learned */
  function note(d, said, K, back) {
    const u = d.u, when = day(d.day), on = (u.considered || []).filter((x) => x && x.ticker && x.why_not);
    const s = sheet(`Claude's decision, ${when}`, { back, cls: "is-note" }, h("p", { class: "st-when" }, `Claude's decision, ${when}`), h("h2", {}, tight(d.p.did)), d.deals.length && d.deals.length < 7 ? said(d.deals) : null,
      part("What it did", u.alert || u.reason, K), part("What it saw", u.market_view, K),
      on.length ? h("section", {}, h("h3", {}, "What it passed on"), on.map((x) => h("p", {}, h("b", {}, K.clean((K.names || {})[x.ticker] || x.ticker)), ` ${tight(K.prose(x.why_not))}`))) : null,
      part("How it had done", u.self_review && u.self_review.trim().toLowerCase() !== "first decision" ? u.self_review : null, K), part("What it learned", u.lesson, K),
      h("p", { class: "st-more" }, h("button", { type: "button", class: "nw-act", onclick: () => s._shut(() => K.note(u.date)) }, "See its orders and fingerprint in the full record")));
  }
  window.CPStory = { enter, story, how, owns, reveal, record, holding, past, sheetIn, start: (a) => { if (ST) ST.start(a); }, stop: () => { if (ST) ST.stop(); } };
})();
