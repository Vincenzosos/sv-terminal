"use strict";
/* The Claude Portfolio's first screens (23 Dec 2026). The owner: a recruiter opens this page from his CV; the detail was too
   much, and Claude's reasoning was hidden in long notes: "key points, perche' lo ha fatto, come ha ragionato", with some life.
     the story    the two lines since the start (an own SVG: labels at their ends, the gap shaded, one dot a decision). The
                  reader plays it, drags it or steps through it: the figures, the decision in force on that date (what it did,
                  why, how it reasoned, what would change its mind) and the portfolio's logos, sized by weight, follow.
     how          the latest run on a wall with the logos of the whole index: read, short-listed, turned down, held, traded.
     owns         a tile a holding with one short reason; it opens the thesis.
   The rest of the page (cp.js panels) is folded under them. Data: /api/cp/curve, /updates ("points", "held", "funnel") and
   /holdings ("why_short"), cp_api.py. Everything still under prefers-reduced-motion. Nodes by h() only; styles .st- in
   css/skin.css. */
(function () {
  const ok = (x) => x != null && Number.isFinite(x);
  const NS = "\u2212", clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pct = (x, d = 2) => (ok(x) ? `${x > 0 ? "+" : x < 0 ? NS : ""}${Math.abs(x * 100).toFixed(d)}%` : "");
  const ease = (t) => 1 - (1 - t) ** 3;
  const F = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
  const FS = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });
  const at = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
  const long = (iso) => F.format(at(iso)).replace(",", ""), short = (iso) => FS.format(at(iso));
  const joinAnd = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
  let ST = null;                                            // the story on screen

  /* a decision without key points (an app or a snapshot older than them): what the record itself says, in short */
  function fallback(u, name) {
    const nm = (l) => joinAnd((l || []).slice(0, 4).map((x) => name(x.ticker))), did = [];
    if ((u.new || []).length) did.push(`Bought ${u.new.length > 4 ? `${u.new.length} companies` : nm(u.new)}`);
    if ((u.closed || []).length) did.push(`${did.length ? "sold" : "Sold"} ${nm(u.closed)}`);
    if (!did.length && (u.resized || []).length) did.push(`Resized ${nm(u.resized)}`);
    const say = String(u.alert || "").split(/(?<=[.!?])\s+(?=[A-Z])/).slice(0, 2);
    return { did: did.join(", ") || "Held everything", why: say, how: [], flip: null, by: null };
  }

  function story(D, K) {
    const pts = ((D.cv && D.cv.points) || []).filter((p) => ok(p[1]) && ok(p[2])), n = pts.length;
    const ups = ((D.up && D.up.updates) || []).slice().reverse();         // oldest first
    if (n < 2 || !ups.length) return null;
    const cap = D.cv.capital || pts[0][1], c = pts.map((p) => p[1] / cap - 1), e = pts.map((p) => p[2] / cap - 1);
    const names = new Map();
    ((D.hd && D.hd.rows) || []).forEach((r) => names.set(r.ticker, r.name));
    const name = (t) => K.clean(names.get(t) || (D.up.names || {})[t] || t);
    const idx = (iso) => { let k = 0; pts.forEach((p, i) => { if (p[0] <= iso) k = i; }); return k; };
    const dec = ups.map((u, i) => ({ u, i, x: idx(u.filled_on || u.date), p: u.points || fallback(u, name), held: Array.isArray(u.held) ? u.held : null,
      day: (u.decided_at || u.date).slice(0, 10), traded: !!u.filled_on }));
    const S = { pos: n - 1, k: dec.length - 1, raf: 0, timer: 0, playing: false, drag: false };

    /* ---------------------------------------------------------------- the chart */
    const s = (tag, a, ...kids) => h(tag, a, ...kids);
    const svg = s("svg", { class: "st-svg", role: "img", "aria-label": `From ${long(pts[0][0])} to ${long(pts[n - 1][0])}: Claude ${pct(c[n - 1])}, S&P 500 ETF ${pct(e[n - 1])}. The story under the chart steps through each decision.` });
    const plot = h("div", { class: "st-plot" }, svg);
    let G = null;
    function draw() {
      const W = plot.clientWidth, H = plot.clientHeight;
      if (!W || !H) return;
      const phone = W < 620, L = phone ? 40 : 48, R = phone ? 68 : 118, T = 18, B = 26;
      const lo = Math.min(...c, ...e, 0), hi = Math.max(...c, ...e, 0), pad = (hi - lo) * 0.06 || 0.01;
      const X = (i) => L + ((W - L - R) * i) / (n - 1), Y = (v) => T + ((H - T - B) * (hi + pad - v)) / (hi - lo + 2 * pad);
      const line = (a) => a.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
      /* the gap, cut where the lines cross: green where Claude is ahead, red where it is behind */
      const area = { up: "", dn: "" };
      for (let i = 0; i < n - 1; i++) {
        const d0 = c[i] - e[i], d1 = c[i + 1] - e[i + 1], P = (j, v) => `${X(j).toFixed(1)} ${Y(v).toFixed(1)}`;
        if (d0 * d1 < 0) {
          const f = d0 / (d0 - d1), m = P(i + f, c[i] + (c[i + 1] - c[i]) * f);
          area[d0 > 0 ? "up" : "dn"] += `M${P(i, c[i])}L${m}L${P(i, e[i])}Z`;
          area[d1 > 0 ? "up" : "dn"] += `M${P(i + 1, c[i + 1])}L${m}L${P(i + 1, e[i + 1])}Z`;
        } else area[d0 + d1 > 0 ? "up" : "dn"] += `M${P(i, c[i])}L${P(i + 1, c[i + 1])}L${P(i + 1, e[i + 1])}L${P(i, e[i])}Z`;
      }
      const step = hi - lo > 0.12 ? 0.05 : hi - lo > 0.05 ? 0.025 : 0.01, ticks = [];
      for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(Math.abs(v) < 1e-9 ? 0 : v);
      const months = pts.map((p, i) => [p[0], i]).filter(([d], j) => j === 0 || d.slice(5, 7) !== pts[j - 1][0].slice(5, 7)).filter(([, i], j, a) => j === 0 || X(i) - X(a[j - 1][1]) > 60);
      const clip = s("rect", { x: 0, y: 0, width: W, height: H });
      const cur = s("line", { class: "st-cur", y1: T - 8, y2: H - B });
      const dots = dec.map((d) => s("circle", { class: "st-dot", r: 6, cx: X(d.x), cy: Y(c[d.x]) }));   // only the decision on show is drawn
      const hc = s("circle", { class: "st-hc", r: 6 }), he = s("circle", { class: "st-he", r: 4 });
      const tc = s("text", { class: "st-tc", dy: "0.35em" }), te = s("text", { class: "st-te", dy: "0.35em" });
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.replaceChildren(s("defs", {}, s("clipPath", { id: "st-clip" }, clip)),
        ...ticks.map((v) => s("line", { class: v === 0 ? "st-zero" : "st-grid", x1: L, x2: W - R, y1: Y(v), y2: Y(v) })),
        ...ticks.map((v) => s("text", { class: "st-ax", x: 0, y: Y(v) + 5 }, v === 0 ? "0%" : pct(v, step < 0.05 ? 1 : 0))),
        ...months.map(([d, i], j) => s("text", { class: "st-ax", x: Math.min(X(i), W - R - 40), y: H - 4 }, j ? new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long" }).format(at(d)) : short(d))),
        s("g", { "clip-path": "url(#st-clip)" }, s("path", { class: "st-up", d: area.up }), s("path", { class: "st-dn", d: area.dn }), s("path", { class: "st-le", d: line(e) }), s("path", { class: "st-lc", d: line(c) }), ...dots),
        cur, he, hc, te, tc);
      G = { X, Y, W, H, L, R, clip, cur, dots, hc, he, tc, te, phone };
      place();
    }
    const lerp = (a, pos) => { const i = Math.min(n - 2, Math.floor(pos)), f = pos - i; return a[i] + (a[i + 1] - a[i]) * f; };
    function place() {
      if (!G) return;
      const x = G.X(S.pos), vc = lerp(c, S.pos), ve = lerp(e, S.pos), yc = G.Y(vc), ye = G.Y(ve);
      G.clip.setAttribute("width", Math.max(0, x + 0.5));
      G.cur.setAttribute("x1", x); G.cur.setAttribute("x2", x);
      G.hc.setAttribute("cx", x); G.hc.setAttribute("cy", yc); G.he.setAttribute("cx", x); G.he.setAttribute("cy", ye);
      /* the two labels at the heads: never one over the other */
      const mid = (yc + ye) / 2, gap = 21, apart = Math.abs(yc - ye) < gap, up = yc <= ye ? 1 : -1;
      const lc = apart ? mid - (up * gap) / 2 : yc, le = apart ? mid + (up * gap) / 2 : ye;
      [[G.tc, lc, "Claude"], [G.te, le, "S&P 500 ETF"]].forEach(([t, y, w]) => { t.setAttribute("x", x + 13); t.setAttribute("y", clamp(y, 12, G.H - 30)); t.textContent = G.phone && w !== "Claude" ? "ETF" : w; });
      G.dots.forEach((d, i) => d.classList.toggle("is-on", i === S.k));
      const near = Math.round(S.pos), g = (vc - ve) * 100;
      fc.textContent = pct(vc); fe.textContent = pct(ve);
      fg.textContent = Math.abs(g) < 0.005 ? "level" : `${Math.abs(g).toFixed(2)} points ${g > 0 ? "ahead" : "behind"}`;
      bar.style.setProperty("--k", String(S.k / Math.max(1, dec.length - 1)));
      num.textContent = `${S.k + 1} of ${dec.length}`;
      fg.className = `st-g ${Math.abs(g) < 0.005 ? "" : g > 0 ? "up" : "down"}`;
      fd.textContent = long(pts[near][0]);
      if (document.activeElement !== range || S.playing) range.value = String(S.k);
    }
    /* ---------------------------------------------------------------- the figures over the chart */
    const fc = h("b", {}), fe = h("b", {}), fg = h("span", { class: "st-g" }), fd = h("span", { class: "st-day" });
    const figs = h("div", { class: "st-figs" }, h("p", { class: "is-c" }, h("span", {}, "Claude"), fc), h("p", { class: "is-e" }, h("span", {}, "S&P 500 ETF"), fe),
      h("p", { class: "is-g" }, h("span", {}, "Claude is"), fg), fd);

    /* ---------------------------------------------------------------- the decision beside it, in key points */
    const card = h("div", { class: "st-card is-in", "aria-live": "polite" });
    /* two reasons, one line of thinking, one condition: the rest is in the full note, a click away (the owner: key points) */
    const list = (title, l) => (l && l.length ? h("section", {}, h("h3", {}, title), h("ul", {}, l.map((x) => h("li", {}, x)))) : null);
    let shown = -1;
    function tell(k) {
      if (k === shown) return;
      shown = k;
      card.replaceChildren(...face(k));                       // its lines rise in (@starting-style)
    }
    /* the card is as tall as its longest decision, so nothing on the page moves while the story plays */
    let fitted = 0;
    function fit() {
      const w = card.clientWidth;
      if (!w || w === fitted) return;
      fitted = w;
      const probe = h("div", { class: "st-card", style: `position:absolute;visibility:hidden;min-height:0;width:${w}px`, "aria-hidden": "true" });
      el.append(probe);
      let top = 0;
      dec.forEach((d, k) => { probe.replaceChildren(...face(k)); top = Math.max(top, probe.scrollHeight); });
      probe.remove();
      card.style.minHeight = `${top}px`;
    }
    function face(k) {
      const d = dec[k], p = d.p;
      const logos = [...(d.u.new || []).map((x) => [x.ticker, "in"]), ...(d.u.closed || []).map((x) => [x.ticker, "out"]), ...(d.u.resized || []).map((x) => [x.ticker, "rs"])].slice(0, 6);
      return [h("p", { class: "st-when" }, `Claude's decision, ${long(d.day)}`),
        h("h2", {}, p.did), logos.length && (d.u.new || []).length < 7 ? h("p", { class: "st-lg" }, logos.map(([t, w]) => h("span", { class: `is-${w}`, title: name(t) }, K.logo(t, 44)))) : null,
        list("Why", (p.why || []).slice(0, 2)), list("How it reasoned", (p.how || []).slice(0, 1)), p.flip ? list("What would change its mind", [p.flip]) : null,
        h("p", { class: "st-more" }, p.by === "condensed" ? "Condensed from Claude's own note. " : null, h("button", { type: "button", class: "nw-act", onclick: () => K.note(d.u.date) }, p.by === "condensed" ? "Read it in full" : "Read Claude's full note"))].filter(Boolean);
    }

    /* ---------------------------------------------------------------- the portfolio's logos: they enter, leave and resize */
    const strip = h("ul", { class: "st-held" }), cap2 = h("p", { class: "st-cap" });
    const tiles = new Map(), money = h("li", { class: "is-cash" }, h("i", {}, "Cash"), h("span", {}));
    function hold(k) {
      const held = dec[k].held;
      strip.parentNode.hidden = !held;
      if (!held) return;
      const now = new Map(held.map((x) => [x.ticker, x.weight])), was = new Map([...tiles].map(([t, el]) => [t, el.getBoundingClientRect()]));
      const quick = still() || !strip.isConnected;
      tiles.forEach((el, t) => { if (!now.has(t)) { tiles.delete(t); el.remove(); } });
      held.forEach((x) => {
        let el = tiles.get(x.ticker);
        if (!el) { el = h("li", { title: name(x.ticker) }, h("button", { type: "button", onclick: () => K.holding(x.ticker) }, K.logo(x.ticker, 44), h("span", {}))); el._new = true; tiles.set(x.ticker, el); }
        el.querySelector("button").setAttribute("aria-label", `${name(x.ticker)}, ${pct(x.weight, 1).slice(1)} of the portfolio`);
        el.querySelector("button > span:last-child").textContent = `${(x.weight * 100).toFixed(0)}%`;
        strip.append(el);
      });
      const cash = Math.max(0, 1 - held.reduce((a, x) => a + x.weight, 0));
      money.lastChild.textContent = `${(cash * 100).toFixed(0)}%`;
      if (cash > 0.02) strip.append(money); else money.remove();
      cap2.textContent = `Its portfolio after this decision, ${held.length} companies and their weights`;
      if (!quick) {
        tiles.forEach((el, t) => {
          const a = was.get(t), b = el.getBoundingClientRect();
          if (el._new || !a) el.animate([{ opacity: 0, transform: "translateY(18px) scale(0.6)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2, .9, .3, 1.15)" });
          else if (Math.abs(a.left - b.left) > 1 || Math.abs(a.width - b.width) > 1) el.animate([{ transformOrigin: "0 100%", transform: `translate(${a.left - b.left}px, ${a.bottom - b.bottom}px) scale(${a.width / b.width})` }, { transformOrigin: "0 100%", transform: "none" }], { duration: 420, easing: "cubic-bezier(.2, .7, .2, 1)" });
          el._new = false;
        });
      } else tiles.forEach((el) => { el._new = false; });
    }

    /* ---------------------------------------------------------------- moving through it */
    const kAt = (pos) => { let k = 0; dec.forEach((d, i) => { if (d.x <= pos + 0.001) k = i; }); return k; };
    function set(pos, k = kAt(pos)) {
      S.pos = clamp(pos, 0, n - 1);
      if (k !== S.k || shown < 0) { S.k = k; tell(k); hold(k); prev.disabled = k === 0; next.disabled = k === dec.length - 1; range.setAttribute("aria-valuetext", `Decision ${k + 1}, ${long(dec[k].day)}: ${dec[k].p.did}`); }
      place();
    }
    function glide(to, k, ms, done) {
      cancelAnimationFrame(S.raf);
      if (still() || ms <= 0) { set(to, k); if (done) done(); return; }
      const from = S.pos, t0 = performance.now();
      if (k !== undefined && k !== S.k && to < from) set(from, k);
      const f = (t) => {
        const q = clamp((t - t0) / ms, 0, 1);
        if (k !== undefined && q >= 0.6 && k !== S.k) set(from + (to - from) * ease(q), k);
        else { S.pos = from + (to - from) * ease(q); place(); }
        if (q < 1) S.raf = requestAnimationFrame(f); else { set(to, k); if (done) done(); }
      };
      S.raf = requestAnimationFrame(f);
    }
    /* a step rests where the next decision takes over (the last one on today), so its own stretch of the line is in view */
    const rest = (k) => (k === dec.length - 1 ? n - 1 : Math.max(dec[k].x, dec[k + 1].x));
    const pick = (k, ms = 520) => { pause(); glide(rest(k), k, ms); };
    function pause() { clearTimeout(S.timer); cancelAnimationFrame(S.raf); S.playing = false; play.classList.remove("is-on"); play.lastChild.textContent = S.pos >= n - 1 - 0.01 ? "Play the story" : "Play on"; }
    function run() {
      if (S.playing) { pause(); return; }
      S.playing = true;
      play.classList.add("is-on");
      play.lastChild.textContent = "Pause";
      let k = S.pos >= n - 1 - 0.01 ? 0 : S.k + 1;
      if (k === 0) set(0, 0);
      const go = () => {
        if (!S.playing) return;
        if (k >= dec.length) { pause(); return; }
        const d = dec[k], me = k;
        glide(rest(me), me, 700, () => { k = me + 1; S.timer = setTimeout(go, d.traded ? 1900 : 750); });
      };
      go();
    }
    const icon = (p, cls) => h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, class: cls, "aria-hidden": "true" }, h("path", { d: p, fill: "currentColor" }));
    const play = h("button", { type: "button", class: "st-play", onclick: run }, icon("M4 2.2v11.6L13.5 8z", "i-play"), icon("M4 2.5h3v11H4zM9 2.5h3v11H9z", "i-pause"), h("span", {}, "Play the story"));
    const arrow = (d) => h("svg", { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "aria-hidden": "true" }, h("path", { d }));
    const prev = h("button", { type: "button", class: "st-step", "aria-label": "The decision before", onclick: () => pick(Math.max(0, S.k - 1)) }, arrow("M10 3L5 8l5 5"));
    const next = h("button", { type: "button", class: "st-step", "aria-label": "The next decision", onclick: () => pick(Math.min(dec.length - 1, S.k + 1)) }, arrow("M6 3l5 5-5 5"));
    const range = h("input", { type: "range", min: 0, max: dec.length - 1, step: 1, value: dec.length - 1, "aria-label": "Step through Claude's decisions", oninput: () => pick(+range.value, 260) });
    const bar = h("div", { class: "st-bar" }, range, h("i", { "aria-hidden": "true" }));
    const num = h("span", { class: "st-n" }), ctl = h("div", { class: "st-ctl" }, play, bar, num, h("div", { class: "st-ar" }, prev, next));

    const posOf = (ev) => { const r = plot.getBoundingClientRect(); return G ? clamp(((ev.clientX - r.left - G.L) / (G.W - G.L - G.R)) * (n - 1), 0, n - 1) : 0; };
    plot.addEventListener("pointerdown", (ev) => { if (ev.button) return; pause(); S.drag = true; plot.setPointerCapture(ev.pointerId); set(posOf(ev)); });
    plot.addEventListener("pointermove", (ev) => { if (S.drag) { cancelAnimationFrame(S.raf); set(posOf(ev)); } });
    const drop = () => { if (S.drag) { S.drag = false; play.lastChild.textContent = "Play on"; } };
    plot.addEventListener("pointerup", drop);
    plot.addEventListener("pointercancel", drop);

    const el = h("section", { class: "st", "aria-label": "The portfolio's story, decision by decision" },
      h("div", { class: "st-l" }, figs, plot, ctl, h("div", { class: "st-port" }, cap2, strip)), card);
    const ro = window.ResizeObserver ? new ResizeObserver(() => { fit(); draw(); }) : null;
    ST = { el, stop() { pause(); if (ro) ro.disconnect(); ST = null; },
      start(animated) {
        fit();
        if (ro) ro.observe(plot);
        draw();
        set(n - 1, dec.length - 1);
        if (animated && !still()) { S.pos = 0; place(); glide(n - 1, dec.length - 1, 1700); }   // the race, once, then today
      } };
    return el;
  }

  /* ================================================================ how it decides: the latest run on a wall of logos.
     Every S&P 500 member is on it, largest first (one sheet: tools/wall.py). A step lights the companies it leaves: all of
     them, the short list, the ones weighed and turned down, the ones held, the ones traded. It walks through the steps once,
     the first time it is in view; then each step is a button and each logo says what became of the company. */
  function how(D, K) {
    const u = ((D.up && D.up.updates) || []).find((x) => x.funnel && ok(x.funnel.read));
    if (!u) return null;
    const f = u.funnel, set = (l) => new Set((l || []).map((x) => x.ticker || x)), traded = [...(u.new || []), ...(u.closed || []), ...(u.resized || [])];
    const no = new Map((u.considered || []).map((x) => [x.ticker, x.why_not])), held = new Map((u.held || []).map((x) => [x.ticker, x.weight])), cand = set(f.tickers);
    const steps = [
      { n: f.read, w: "companies read", t: "Prices, trends and SEC filings", on: null },
      { n: f.shown || f.candidates, w: "put in front of Claude", t: "Picked by fixed screens", on: cand },
      no.size ? { n: no.size, w: "turned down in writing", t: ok(f.searches) && f.searches > 0 ? `After ${f.searches} searches on the web` : "Each with the reason", on: set(u.considered) } : null,
      { n: f.names, w: "held", t: "Each with a reason and an exit rule", on: new Set(held.keys()) },
      { n: u.orders || 0, w: (u.orders || 0) === 1 ? "order sent" : "orders sent", t: "Checked against the rules first", on: set(traded) }].filter((x) => x && ok(x.n) && (x.on === null || x.on.size || x.n === 0));
    const cv = h("canvas", { class: "st-wall", role: "img", "aria-label": `The logos of the S&P 500 companies: ${f.read} read, ${f.shown || f.candidates} put in front of Claude, ${f.names} held` });
    const REST = "Every tile is an S&P 500 company, the largest first. Pick one to see what happened to it.";
    const cap = h("p", { class: "st-wcap" }, REST);
    let W = null, img = null, step = 0, raf = 0, timer = 0, g = null, t0 = 0;
    const A = [];                                             // a cell: its light now, from, to, its delay
    const btn = steps.map((x, i) => h("li", {}, h("button", { type: "button", "aria-pressed": "false", onclick: () => { clearTimeout(timer); light(i); } }, h("b", { "data-n": x.n }, String(x.n)), h("span", { class: "w" }, x.w), h("span", { class: "t" }, x.t))));
    function size() {
      const w = cv.clientWidth, n = W.t.length, cols = w < 520 ? 21 : 28, c = w / cols, rows = Math.ceil(n / cols), r = Math.min(3, devicePixelRatio || 1);
      cv.style.height = `${Math.round(c * rows)}px`;
      cv.width = Math.round(w * r); cv.height = Math.round(c * rows * r);
      g = { c, cols, rows, r, x: cv.getContext("2d") };
    }
    function paint() {
      const { c, cols, r, x } = g, pad = Math.max(1, c * 0.05), on = steps[step].on ? steps[step].on.size : 999;
      x.setTransform(r, 0, 0, r, 0, 0);
      x.clearRect(0, 0, cv.width, cv.height);
      x.imageSmoothingQuality = "high";
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < W.t.length; i++) {
        const a = A[i].v, up = a > 0.5 && step > 0;            // the lit ones are drawn last, a little larger
        if ((pass === 1) !== up) continue;
        const s = c - 2 * pad, z = up ? 1 + (on > 60 ? 0.1 : on > 20 ? 0.16 : 0.34) * clamp((a - 0.5) * 2, 0, 1) : 1, X = (i % cols) * c + c / 2 - (s * z) / 2, Y = Math.floor(i / cols) * c + c / 2 - (s * z) / 2;
        x.globalAlpha = a;
        if (W.no.has(W.t[i])) {
          x.fillStyle = "rgb(58, 61, 68)"; x.fillRect(X, Y, s * z, s * z);
          x.fillStyle = "rgb(238, 237, 233)"; x.font = `600 ${Math.round(s * 0.36)}px "Instrument Sans", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
          x.fillText(W.t[i].slice(0, 4), X + (s * z) / 2, Y + (s * z) / 2);
        } else x.drawImage(img, (i % W.cols) * W.cell + 0.5, Math.floor(i / W.cols) * W.cell + 0.5, W.cell - 1, W.cell - 1, X, Y, s * z, s * z);
      }
      x.globalAlpha = 1;
    }
    function run(t) {
      let more = false;
      A.forEach((a) => { const q = clamp((t - t0 - a.d) / 420, 0, 1); a.v = a.a + (a.b - a.a) * ease(q); if (q < 1) more = true; });
      paint();
      raf = more ? requestAnimationFrame(run) : 0;
    }
    function light(i) {
      step = i;
      btn.forEach((b, j) => b.firstChild.setAttribute("aria-pressed", String(j === i)));
      if (!W || !g) return;
      const on = steps[i].on, R = g.rows / 2, C = g.cols / 2;
      W.t.forEach((t, j) => {
        const a = A[j], lit = !on || on.has(t), d = Math.hypot((j % g.cols) - C, Math.floor(j / g.cols) - R);
        a.a = a.v; a.b = !on ? 0.92 : lit ? 1 : 0.09; a.d = still() ? 0 : lit && on ? 260 + d * 14 : d * 22;     // a wave from the middle
      });
      cancelAnimationFrame(raf);
      t0 = performance.now() - (still() ? 9999 : 0);
      run(performance.now());
    }
    const hit = (ev) => { if (!g) return -1; const r = cv.getBoundingClientRect(), i = Math.floor((ev.clientX - r.left) / g.c) + Math.floor((ev.clientY - r.top) / g.c) * g.cols; return i >= 0 && i < W.t.length ? i : -1; };
    const ask = (ev) => {
      const i = hit(ev);
      if (i < 0) return;
      const t = W.t[i], nm = K.clean(W.n[i]), why = no.get(t);
      cv.style.cursor = held.has(t) ? "pointer" : "";
      cap.replaceChildren(h("b", {}, nm), held.has(t) ? ` is held at ${pct(held.get(t), 1).slice(1)} of the portfolio.` : why ? ` was turned down: ${String(why).split(/(?<=[.!?])\s+(?=[A-Z])/)[0]}` : cand.has(t) ? " was put in front of Claude, which chose others." : " was read, and the screens left it out this time.");
    };
    cv.addEventListener("pointermove", ask);
    cv.addEventListener("pointerdown", ask);
    cv.addEventListener("pointerleave", () => { cap.textContent = REST; });
    cv.addEventListener("click", (ev) => { const i = hit(ev); if (i >= 0 && held.has(W.t[i])) K.holding(W.t[i]); });
    const el = h("section", { class: "st-how", "aria-labelledby": "st-how-h" }, h("div", { class: "st-hd" }, h("h2", { id: "st-how-h" }, "How it decides"),
      h("p", {}, `The decision of ${long((u.decided_at || u.date).slice(0, 10))}, from the whole index to the order`)),
    h("div", { class: "st-hw" }, cv, h("ol", {}, btn), cap, h("p", { class: "st-fp" }, "Each decision is published with a fingerprint before its orders, so it can't be rewritten. ", h("a", { href: "#/cp?open=verify", "aria-haspopup": "dialog" }, "Check it"))));
    /* the sheet loads when the section comes near; the walk starts when it is in view */
    let ready = null, ro = null;
    el._near = () => { if (!ready) ready = fetch("logos/wall.json").then((r) => r.json()).then((j) => new Promise((yes, no2) => { const im = new Image(); im.onload = () => { W = j; W.no = new Set(j.blank || []); img = im; W.t.forEach(() => A.push({ v: 0, a: 0, b: 0, d: 0 })); size(); ro = window.ResizeObserver ? new ResizeObserver(() => { if (cv.clientWidth && Math.abs(cv.clientWidth - g.c * g.cols) > 1) { size(); paint(); } }) : null; if (ro) ro.observe(cv); yes(); }; im.onerror = no2; im.src = "logos/wall.webp"; })).catch(() => { cv.hidden = cap.hidden = true; }); return ready; };
    el._seen = () => el._near().then(() => {
      if (!W) { light(0); return; }
      const last = steps.findIndex((x) => x.w === "held");
      if (still()) { light(Math.max(0, last)); return; }
      let i = 0;
      const go = () => { if (!el.isConnected) return; light(i); i += 1; if (i <= last) timer = setTimeout(go, i === 1 ? 1500 : 1900); };
      go();
    });
    el._stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); if (ro) ro.disconnect(); };
    return el;
  }

  /* ================================================================ what it owns: a tile a holding, one reason each */
  const brief = (t) => { const s = String(t || "").split(/(?<=[.!?])\s+(?=[A-Z])/)[0].replace(/\.$/, ""); return s.length > 90 ? `${s.slice(0, 88).replace(/\s+\S*$/, "")}…` : s; };
  function owns(D, K) {
    const rows = (D.hd && D.hd.rows) || [], s = D.s || {};
    if (!rows.length || s.state !== "live") return null;
    const cash = ok(s.cash_weight) && s.cash_weight > 0.005, all = rows.length + (cash ? 1 : 0);
    return h("section", { class: "st-own", "aria-labelledby": "st-own-h" }, h("div", { class: "st-hd" }, h("h2", { id: "st-own-h" }, "What it owns, and why"),
      h("p", {}, "Weight today and return since bought. Pick one for Claude's full case.")),
    h("ul", { style: `--rows:${Math.ceil(all / 2)}` }, rows.map((r) => h("li", {}, h("button", { type: "button", "aria-haspopup": "dialog", onclick: () => K.holding(r.ticker) }, K.logo(r.ticker, 44),
      h("span", { class: "nm" }, h("b", {}, K.clean(r.name || r.ticker)), h("span", { class: "y" }, r.why_short || brief(r.thesis))), h("span", { class: "wt" }, pct(r.weight, 1).slice(1)),
      h("span", { class: `g ${r.gain_pct > 0.0005 ? "up" : r.gain_pct < -0.0005 ? "down" : ""}` }, pct(r.gain_pct, 1))))),
    cash ? h("li", {}, h("div", { class: "is-cash" }, h("span", { class: "ca", "aria-hidden": "true" }, "$"), h("span", { class: "nm" }, h("b", {}, "Cash"), h("span", { class: "y" }, "Kept aside, at most 20% by the rules")), h("span", { class: "wt" }, pct(s.cash_weight, 1).slice(1)), h("span", { class: "g" }))) : null));
  }

  /* the parts below the story: their figures count up and their lines rise in the first time they are in view */
  function reveal(els) {
    const l = els.filter(Boolean), seen = (el) => {
      el.classList.add("is-seen");
      if (el._seen) el._seen();
      if (still()) return;
      el.querySelectorAll("b[data-n]").forEach((b, i) => {
        const to = +b.dataset.n, t0 = performance.now() + i * 90;
        const f = (t) => { const q = clamp((t - t0) / 900, 0, 1); b.textContent = String(Math.round(to * ease(q))); if (q < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f);
      });
    };
    if (!("IntersectionObserver" in window)) { l.forEach(seen); return null; }
    const near = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting && x.target._near) x.target._near(); }), { rootMargin: "600px 0px" });
    const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); seen(x.target); } }), { rootMargin: "0px 0px -22% 0px" });
    l.forEach((el) => { if (!still()) el.classList.add("st-rise"); near.observe(el); io.observe(el); });
    return { disconnect() { near.disconnect(); io.disconnect(); l.forEach((el) => { if (el._stop) el._stop(); }); } };
  }
  /* a holding's case: the figures, then the thesis in its parts */
  function sheet(title, ...kids) {
    const d = h("dialog", { class: "st-dlg", "aria-label": title }, h("div", { class: "in" }, h("button", { type: "button", class: "cp-x", "aria-label": "Close", onclick: () => d.close() },
      h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "aria-hidden": "true" }, h("path", { d: "M3 3l10 10M13 3L3 13" }))), kids));
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => d.remove());
    document.body.append(d);
    d.showModal();
    return d;
  }
  function holding(r, K) {
    const part = (t, x) => (x ? [h("h3", {}, t), h("p", {}, K.prose(x))] : null), sb = r.since_bought || {};
    const fig = (k, v, c) => (v ? h("p", {}, h("b", { class: c || null }, v), h("span", {}, k)) : null), tone = (x) => (x > 0.0005 ? "up" : x < -0.0005 ? "down" : "");
    sheet(K.clean(r.name || r.ticker), h("div", { class: "id" }, K.logo(r.ticker, 56), h("div", {}, h("h2", {}, K.clean(r.name || r.ticker)), h("p", {}, [r.ticker, r.sector].filter(Boolean).join(", ")))),
      h("div", { class: "fg" }, fig("of the portfolio", pct(r.weight, 1).slice(1)), fig("since bought", pct(r.gain_pct, 1), tone(r.gain_pct)), fig("S&P 500 ETF, same days", ok(sb.etf) ? pct(sb.etf, 1) : null, tone(sb.etf))),
      part("Why Claude holds it", r.thesis), part("What could go wrong", r.risks), part("It sells if", r.exit_if));
  }
  window.CPStory = { story, how, owns, reveal, holding, start: (a) => { if (ST) ST.start(a); }, stop: () => { if (ST) ST.stop(); } };
})();
