"use strict";
/* Market Themes (#/news), 23 Dec 2026. The owner: "invece di fare questi market briefings ... dei temi centrali che poi si
   vanno ad evolvere nel corso del tempo ... una visione della bigger picture ... qualcosa di molto piu' rivoluzionario".
     the year    seven lanes on one time axis (six themes and the S&P 500), each its own real gauge, and one orange thread that
                 runs through them: how one thing led to the next. It plays, drags and steps; the words over it follow.
     a theme     ?theme=rates: its question and where it stands; its gauge with the turning points; how it reaches share prices;
                 who gained and who lost when it moved (measured on the index's companies); what comes next; its news.
   Two inks: white for the world, Claude's orange for the thread and for what is on show. Data: GET /api/news/themes (themes.py).
   Replaces news.js's room and page; news.js stays as the kit Market Maps borrows. Nodes by h() only. Styles: css/themes.css. */
(function () {
  if (typeof Pages === "undefined") return;
  const ok = (x) => x != null && Number.isFinite(x), NS = "\u2212", clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const T0 = (d) => Date.parse(`${String(d).slice(0, 10)}T12:00:00Z`);
  const fmt_ = (o) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o });
  const FD = fmt_({ day: "numeric", month: "long" }), FS = fmt_({ day: "numeric", month: "short" }), FM = fmt_({ month: "long" }), FMS = fmt_({ month: "short" }), FL = fmt_({ day: "numeric", month: "long", year: "numeric" });
  const sg = (x, d = 1) => { const v = Math.abs(x).toFixed(d); return `${+v === 0 ? "" : x > 0 ? "+" : NS}${v}`; }, neg = (x, d) => `${x < 0 ? NS : ""}${Math.abs(x).toFixed(d)}`;
  const tone = (x) => (x > 0 ? "up" : x < 0 ? "down" : "");
  /* the year on show: twelve months up to the last session, so in December it is the calendar year */
  let Y0 = "2026-01-01", YEAR = true, SINCE = "this year";
  function span() {
    const s = D.series.spx || [], d = s.length ? s[s.length - 1][0] : D.at, a = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 12, 1, 12));
    Y0 = a.toISOString().slice(0, 10); YEAR = Y0.slice(5) === "01-01"; SINCE = YEAR ? "this year" : `since ${FM.format(a)}`;
    const base = `${YEAR ? "start of the year" : FD.format(a)} = 100`; G.ai.what = `AI stocks, ${base}`; G.spx.what = `ETF, ${base}`; G.ai.base_ = base;
  }
  /* what each theme's gauge is: its lines (the first is the theme's own), its unit, the words for its effect */
  const G = {
    oil: { name: "Oil", what: "Brent crude, a barrel", lines: [["brent", "Brent crude"]], f: (v) => `$${v.toFixed(0)}`, f2: (v) => `$${v.toFixed(2)}`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when oil rose 3% or more` },
    inflation: { name: "Inflation", what: "US consumer prices, a year", mid: true, lines: [["cpi", "United States"], ["ez", "Euro area"], ["core", "US, no food or energy"]], f: (v) => `${neg(v, 0)}%`, f2: (v) => `${neg(v, 1)}%`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when investors started to expect more inflation` },
    rates: { name: "Interest rates", what: "US 10-year yield", lines: [["us10y", "US 10-year yield"], ["fed", "Federal Reserve", 1], ["ecb", "European Central Bank", 1]], f: (v) => `${neg(v, 0)}%`, f2: (v) => `${neg(v, 2)}%`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when the 10-year yield rose 0.06 points or more` },
    economy: { name: "US economy", what: "Jobs added, a month", mid: true, bars: true, lines: [["jobs", "Jobs added in the month"]], f: (v) => (v ? `${neg(v, 0)}k` : "0"), f2: (v) => `${sg(v, 0)},000`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when lenders feared a slowdown and asked risky companies for more interest` },
    ai: { name: "AI", what: "AI stocks, start of the year = 100", base: true, lines: [["ai", "AI stocks"], ["spx", "S&P 500 ETF"]], f: (v) => v.toFixed(0), f2: (v) => v.toFixed(0), since: null,
      eff: (n) => `On the ${n} days of the last year when AI stocks fell 2 points or more behind the market` },
    deals: { name: "Deals", what: "Largest takeovers, by value", bars: true, deals: true, lines: [], f: (v) => `$${v.toFixed(0)}bn`, f2: (v) => `$${v.toFixed(v < 10 ? 1 : 0)}bn`, since: null },
    spx: { name: "S&P 500", what: "ETF, start of the year = 100", base: true, lines: [["spx", "S&P 500 ETF"]], f: (v) => v.toFixed(0), f2: (v) => v.toFixed(0) },
  };
  const ORDER = ["oil", "inflation", "rates", "economy", "ai", "deals"];
  let D = null, EL = null, OFF = [], STOPS = [];
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); OFF.push(() => t.removeEventListener(e, f, o)); };
  const theme = (id) => D.themes.find((t) => t.id === id);

  /* ---------------------------------------------------------------- the numbers of a gauge */
  function pts(id, k, from) {
    const g = G[id];
    let p = (D.series[k] || []).map(([d, v]) => [T0(d) + (g.mid ? 14 * 864e5 : 0), v]);
    const a = T0(from), i = p.findIndex((x) => x[0] >= a);
    if (i < 0) return [];
    if (g.base) { const y = p.findIndex((x) => x[0] >= T0(Y0)), b = p[Math.max(0, (y < 0 ? i : y) - 1)][1];   // the last close before the window, on both charts
       p = p.map(([t, v]) => [t, (v / b) * 100]); }
    return p.slice(Math.max(0, i - (g.bars || g.mid ? 0 : 1)));
  }
  const dealPts = () => ((theme("deals") || {}).deals || []).filter((x) => x.date >= Y0).map((x) => [T0(x.date), x.value_usd_bn, x]).sort((a, b) => a[0] - b[0]);
  const mainPts = (id, from) => (id === "deals" ? dealPts() : pts(id, G[id].lines[0][0], from));
  function valueAt(p, t) {
    if (!p.length) return null;
    let i = p.findIndex((x) => x[0] > t);
    if (i < 0) return p[p.length - 1][1];
    if (i === 0) return p[0][1];
    const [a, b] = [p[i - 1], p[i]];
    return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
  }
  const near = (p, t) => p.reduce((m, x) => (Math.abs(x[0] - t) < Math.abs(m[0] - t) ? x : m), p[0]);
  const lineD = (p, X, Y, step) => p.map(([t, v], i) => `${i ? (step ? `H${X(t).toFixed(1)}V` : "L") : "M"}${i && step ? Y(v).toFixed(1) : `${X(t).toFixed(1)} ${Y(v).toFixed(1)}`}`).join("");

  function logo(t, name, size = 44) {
    const el = h("span", { class: "tm-logo", style: `--s:${size}px`, title: name || t });
    const mono = () => { el.classList.add("is-mono"); el.replaceChildren(String(t || name || "").slice(0, 4)); };
    if (!t) { mono(); return el; }
    el.append(h("img", { src: `logos/${String(t).replace(/\./g, "_")}.png`, alt: "", width: size, height: size, loading: "lazy", decoding: "async", onerror: mono }));
    return el;
  }
  const hair = (l, x) => { l.classList.toggle("is-on", x != null); if (x != null) { l.setAttribute("x1", x); l.setAttribute("x2", x); } };
  const out = (url, ...kids) => h("a", { href: url, target: "_blank", rel: "noopener" }, kids, h("span", { class: "sr-only" }, " (opens in a new tab)"));
  const secs = (cls, title, note, ...body) => h("section", { class: `tm-s ${cls}` }, h("div", { class: "tm-hd" }, h("h2", {}, title), note ? h("p", {}, note) : null), body);
  /* Play, one track, the count, two arrows: the Claude Portfolio's own player (.st-ctl) */
  function player({ n, label, count, go, words }) {
    const ic = (c, d) => h("svg", { class: c, viewBox: "0 0 14 14", width: 14, height: 14, "aria-hidden": "true" }, h("path", { d, fill: "currentColor" }));
    const ar = (d) => h("svg", { viewBox: "0 0 14 14", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 2, "aria-hidden": "true" }, h("path", { d }));
    const S = { k: n - 1, on: false, t: 0 }, txt = h("span", {}, label);
    const play = h("button", { type: "button", class: "st-play" }, ic("i-play", "M2.5 1.2v11.6L12.6 7z"), ic("i-pause", "M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z"), txt);
    const inp = h("input", { type: "range", min: 0, max: n - 1, step: 1, value: n - 1, "aria-label": words });
    const bar = h("span", { class: "st-bar" }, h("i", { "aria-hidden": "true" }), inp), num = h("span", { class: "st-n" });
    const b = (d, w, x) => h("button", { type: "button", class: "st-step", "aria-label": w, onclick: () => { stop(); set(S.k + x); } }, ar(d));
    const prev = b("M9 2.5 4.5 7 9 11.5", "The one before", -1), next = b("M5 2.5 9.5 7 5 11.5", "The next one", 1);
    function paint() {
      bar.style.setProperty("--k", String(S.k / Math.max(1, n - 1))); inp.value = S.k; inp.setAttribute("aria-valuetext", count(S.k)); num.textContent = count(S.k);
      prev.disabled = S.k <= 0; next.disabled = S.k >= n - 1; play.classList.toggle("is-on", S.on); txt.textContent = S.on ? "Pause" : label;
    }
    function set(k, slow) { S.k = clamp(k, 0, n - 1); go(S.k, slow); paint(); }
    function stop() { clearTimeout(S.t); if (S.on) { S.on = false; paint(); } }
    function run() { S.t = setTimeout(() => { if (S.k >= n - 1) { stop(); return; } set(S.k + 1, true); run(); }, S.wait || 4200); }
    play.addEventListener("click", () => { if (S.on) { stop(); return; } S.on = true; set(S.k >= n - 1 ? 0 : S.k, true); run(); });
    inp.addEventListener("input", () => { stop(); set(+inp.value); });
    STOPS.push(stop);
    paint();
    return { el: h("div", { class: "st-ctl" }, play, bar, num, h("div", { class: "st-ar" }, prev, next)), set: (k) => { stop(); set(k); }, stop };
  }
  /* panels one over the other, one on show: the tallest sets the height, so nothing under them jumps */
  function stack(cls, panels) {
    const el = h("div", { class: `tm-stack ${cls}` }, panels);
    el.show = (k) => panels.forEach((p, i) => { p.classList.toggle("is-on", i === k); p.inert = i !== k; });
    return el;
  }

  /* ================================================================ the year */
  function year() {
    const st = (D.story || []).map((s) => ({ ...s, t: T0(s.at || s.date) })).filter((s) => s.t >= T0(Y0) && G[s.theme]), n = st.length, at0 = T0(D.at);
    const from = T0(Y0), to = Math.max(...["spx", "brent", "us10y"].map((k) => { const s = D.series[k] || []; return s.length ? T0(s[s.length - 1][0]) : 0; }));
    const lanes = [...ORDER, "spx"].filter((id) => (id === "deals" ? dealPts().length : (D.series[G[id].lines[0][0]] || []).length > 1)).map((id) => ({ id, g: G[id], p: mainPts(id, Y0).filter((x) => x[0] >= from - 5 * 864e5) }));
    const svg = h("svg", { class: "tm-svg", "aria-hidden": "true" });
    const rows = lanes.map((l) => {
      l.v = h("b", {}); l.d = h("span", {});
      const inner = [h("span", { class: "nm" }, h("b", {}, l.g.name), h("span", {}, l.g.what)), h("span", { class: "vl" }, l.v, l.d)];
      l.el = l.id === "spx" ? h("div", { class: "tm-lane is-spx" }, inner) : h("a", { class: "tm-lane", href: `#/news?theme=${l.id}`, "aria-label": `${l.g.name}: ${(theme(l.id) || {}).question || ""}` }, inner);
      return l.el;
    });
    const pic = h("div", { class: "tm-pic", style: `--n:${lanes.length}` }, h("div", { class: "tm-lanes" }, rows), svg);
    const words = stack("tm-say", [
      ...st.map((s) => h("div", {}, h("p", { class: "when" }, s.when || (at0 - s.t < 6 * 864e5 ? "This week" : FM.format(s.t)), h("span", {}, G[s.theme].name)), h("h2", {}, s.title), h("p", { class: "tx" }, s.text, " ", s.url ? out(s.url, s.source) : null))),
      h("div", {}, h("p", { class: "when" }, `The big picture, ${FL.format(T0(D.at || "2026-12-23"))}`), h("h1", {}, D.headline), h("p", { class: "tx" }, D.sub))]);
    let Q = null, K = n, raf = 0, len = 0;
    /* a lane's figures: today's, or those of the day under the pointer */
    function figures(t) {
      lanes.forEach((l) => {
        if (l.id === "deals") { const f = (theme("deals") || {}).figure || {}, q = t ? near(l.p, t) : null; l.v.textContent = q ? l.g.f2(q[1]) : f.v || ""; l.d.textContent = q ? q[2].target : f.d || ""; return; }
        const x = t ? (l.g.bars || l.g.mid ? near(l.p, t)[1] : valueAt(l.p, t)) : l.p[l.p.length - 1][1], a = l.p[0][1];
        l.v.textContent = l.g.f2(x);
        const ch = l.g.base ? x - 100 : l.id === "oil" ? (x / a - 1) * 100 : x - a;
        l.d.textContent = t ? FS.format(t) : l.id === "economy" ? `in ${FM.format(l.p[l.p.length - 1][0])}` : l.id === "inflation" ? `in ${FM.format(l.p[l.p.length - 1][0])}` : l.id === "rates" ? `${sg(ch, 1)} points ${SINCE}` : `${sg(ch, 0)}% ${SINCE}`;
      });
    }
    function draw() {
      const W = pic.clientWidth, H = pic.clientHeight;
      if (!W || !H) return;
      const phone = W < 760, L = phone ? 0 : 212, R = phone ? 4 : 148, ax = 28, lh = (H - ax) / lanes.length, top = phone ? 46 : 11, bot = 9;
      const X = (t) => L + ((W - L - R) * (t - from)) / (to - from);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const kids = [];
      lanes.forEach((l, i) => {
        const y0 = i * lh + top, y1 = (i + 1) * lh - bot, vs = l.p.map((x) => x[1]);
        let lo = Math.min(...vs), hi = Math.max(...vs);
        if (l.g.bars) { lo = Math.min(0, lo); }
        l.Y = (v) => y1 - ((y1 - y0) * (v - lo)) / (hi - lo || 1);
        if (l.g.bars) {
          const w = l.id === "deals" ? 4 : clamp((W - L - R) / 13 - 8, 8, 40), b0 = l.Y(0);
          l.path = h("g", { class: "tm-b" }, l.p.map(([t, v]) => h("rect", { x: (X(t) - w / 2).toFixed(1), y: Math.min(b0, l.Y(v)).toFixed(1), width: w, height: Math.max(1.5, Math.abs(l.Y(v) - b0)).toFixed(1) })));
          kids.push(h("line", { class: "tm-z", x1: L, x2: W - R, y1: b0, y2: b0 }), l.path);
        } else {
          const p = l.p.map(([t, v]) => [Math.max(t, from), v]), d = lineD(p, X, l.Y);
          l.path = h("g", {}, h("path", { class: "tm-a", d: `${d}V${y1 + 2}H${X(p[0][0]).toFixed(1)}Z` }), h("path", { class: "tm-l", d }));
          kids.push(l.path);
        }
      });
      const at = (s) => { const l = lanes.find((x) => x.id === s.theme); if (!l) return null; const v = l.g.bars ? near(l.p, s.t) : null; return { x: v ? X(v[0]) : X(s.t), y: l.Y(v ? v[1] : valueAt(l.p, s.t)) }; };
      const P = st.map(at);
      const seg = P.slice(1).map((b, i) => { const a = P[i], m = Math.max(24, (b.x - a.x) * 0.55), z = phone ? m * 0.45 : 0; return `C${(a.x + m + z).toFixed(1)} ${a.y.toFixed(1)} ${(b.x - m + z).toFixed(1)} ${b.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`; });
      const M = P.length ? `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}` : "M0 0";
      const ghost = h("path", { class: "tm-ghost", d: M + seg.join("") }), thread = h("path", { class: "tm-thread", d: M + seg.join("") });
      const lens = [0]; seg.forEach((s, i) => { const q = h("path", { d: M + seg.slice(0, i + 1).join("") }); lens.push(q.getTotalLength()); });
      const total = lens[lens.length - 1] || 1;
      thread.style.strokeDasharray = `${total} ${total}`;
      const dots = P.map((p, i) => h("g", { class: "tm-dot", onclick: () => ctl.set(i) }, h("circle", { class: "hit", cx: p.x, cy: p.y, r: 20 }), h("circle", { class: "o", cx: p.x, cy: p.y, r: 11 }), h("text", { x: p.x, y: p.y + 4.5, "text-anchor": "middle" }, String(i + 1))));
      const cur = h("line", { class: "tm-cur", y1: 0, y2: H - ax, x1: 0, x2: 0 }), months = [];
      for (let m = 0; m < 12; m += phone ? 2 : 1) { const t = Date.UTC(+Y0.slice(0, 4), +Y0.slice(5, 7) - 1 + m, 1, 12); if (t < to) months.push(h("text", { class: "tm-m", x: X(t), y: H - 6 }, FMS.format(t))); }
      svg.replaceChildren(...kids, cur, ghost, thread, ...dots, ...months);
      Q = { X, L, R, W, lens, total, thread, dots, cur };
      paint(K, false);
    }
    /* the thread up to step k (n: all of it), its lane lit, its words on show */
    function paint(k, slow) {
      K = k;
      words.show(k);
      if (!Q) return;
      const goal = k >= n ? Q.total : Q.lens[k];
      Q.dots.forEach((d, i) => { d.classList.toggle("is-past", i <= k); d.classList.toggle("is-on", i === k); });
      lanes.forEach((l) => { const o = k < n && l.id === st[k].theme; l.path.classList.toggle("is-on", o); l.el.classList.toggle("is-on", o); });
      cancelAnimationFrame(raf);
      const set = (v) => { len = v; Q.thread.style.strokeDashoffset = String(Q.total - v); };
      if (!slow || still()) { set(goal); return; }
      const a = k === 0 ? 0 : len, t0 = performance.now(), dur = 1300;
      const f = (t) => { const u = clamp((t - t0) / dur, 0, 1); set(a + (goal - a) * (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2)); if (u < 1) raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    }
    const ctl = player({ n: n + 1, label: "Play the year", count: (k) => (k >= n ? "Today" : `${k + 1} of ${n}`), go: (k, slow) => paint(k, slow), words: "Step through the year" });
    pic.addEventListener("pointermove", (e) => {
      if (!Q || e.pointerType === "touch") return;
      const x = e.clientX - pic.getBoundingClientRect().left, inside = x >= Q.L && x <= Q.W - Q.R;
      hair(Q.cur, inside ? x : null);
      figures(inside ? from + ((x - Q.L) / (Q.W - Q.L - Q.R)) * (to - from) : null);
    });
    pic.addEventListener("pointerleave", () => { if (Q) hair(Q.cur, null); figures(null); });
    figures(null);
    watch(pic, draw);
    return h("section", { class: "tm-year", "aria-label": "The year in six themes" }, words, pic, ctl.el);
  }
  function watch(el, draw) {
    let w = 0, hh = 0;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w || el.clientHeight !== hh) { w = el.clientWidth; hh = el.clientHeight; draw(); } });
    ro.observe(el); OFF.push(() => ro.disconnect());
  }

  /* ================================================================ what comes next, and the latest of every theme */
  function ahead(list, all) {
    return h("ol", { class: "tm-next" }, list.map((x) => h("li", {}, h("time", { datetime: x.date }, FD.format(T0(x.date))), h("b", {}, x.what), h("p", {}, x.why),
      h("p", { class: "src" }, all ? h("a", { href: `#/news?theme=${x.theme}` }, G[x.theme].name) : out(x.url, x.source)))));
  }
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  function nexts(id) { return D.themes.filter((t) => !id || t.id === id).flatMap((t) => (t.next || []).map((x) => ({ ...x, theme: t.id }))).filter((x) => x.date >= today()).sort((a, b) => (a.date < b.date ? -1 : 1)); }
  const story = (x) => h("li", {}, h("time", { datetime: x.day }, FS.format(T0(x.day))), out(x.url, x.title), h("span", { class: "sr" }, x.source));
  function home() {
    const nx = []; nexts().forEach((x) => { if (nx.length < 4 && !nx.some((y) => y.what === x.what || (y.date === x.date && y.theme === x.theme))) nx.push(x); });
    return h("div", { class: "tm" }, year(),
      secs("", "Theme by theme", null, h("ul", { class: "tm-six" }, D.themes.map((t) => h("li", {}, h("a", { href: `#/news?theme=${t.id}` }, h("span", { class: "k" }, G[t.id].name), h("b", {}, t.question), h("span", { class: "tx" }, t.stand)))))),
      nx.length ? secs("is-or", "What comes next", null, ahead(nx, true)) : null,
      foot());
  }
  const foot = () => h("p", { class: "tm-foot" }, "Words by Claude, an AI model, from the sources linked on each theme; charts from FRED and Lang & Schwarz prices. Educational, not investment advice.");

  /* ================================================================ a theme */
  function chart(t) {
    const g = G[t.id], ch = (t.chapters || []).map((c) => ({ ...c, t: T0(c.date) })).filter((c) => c.t >= T0(Y0)).slice(-10), n = ch.length;
    let all = false, Q = null, K = n - 1;
    const svg = h("svg", { class: "tm-svg", role: "img", "aria-label": `${g.name}: ${g.lines.map((l) => l[1]).join(", ") || g.what}` }), plot = h("div", { class: "tm-plot" }, svg), marks = h("div", { class: "tm-marks" });
    if (g.deals) plot.append(marks);
    const read = h("p", { class: "tm-read" });
    const cards = stack("tm-card", ch.map((c) => { const mv = (D.days || {})[c.date]; return h("div", {}, h("p", { class: "when" }, FL.format(c.t)), h("h2", {}, c.title), (c.tickers || []).length ? h("p", { class: "lg" }, c.tickers.map((x) => logo(x, x))) : null, h("p", { class: "tx" }, c.text),
      ok(mv) ? h("p", { class: "mv" }, "S&P 500 ETF that day ", h("b", { class: tone(mv) }, `${sg(mv * 100, 1)}%`)) : null, h("p", { class: "src" }, "Source: ", out(c.url, c.source))); }));
    function draw() {
      const W = plot.clientWidth, H = plot.clientHeight;
      if (!W || !H) return;
      const from = all && g.since ? g.since : new Date(T0(Y0) - 17 * 864e5).toISOString().slice(0, 10), phone = W < 620, L = phone ? 42 : 52, R = g.bars ? 8 : phone ? 8 : 172, T = g.deals ? 64 : 16, B = 30;
      const ls = g.deals ? [] : g.lines.map(([k, nm, step]) => ({ nm, step, p: pts(t.id, k, from) })).filter((l) => l.p.length > 1), dp = g.deals ? dealPts() : null;
      const f0 = T0(from), to = Math.max(...(dp ? [Date.now()] : ls.map((l) => l.p[l.p.length - 1][0])), ch.length ? ch[n - 1].t : 0) + 3 * 864e5, vs = dp ? dp.map((x) => x[1]) : ls.flatMap((l) => l.p.map((x) => x[1]));
      let lo = Math.min(...vs), hi = Math.max(...vs); if (g.bars) lo = Math.min(0, lo); else { const q = (hi - lo) * 0.08; lo -= q; hi += q; }
      const X = (d) => L + ((W - L - R) * (d - f0)) / (to - f0), Y = (v) => T + ((H - T - B) * (hi - v)) / (hi - lo || 1);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map((x) => x * mag).find((x) => x >= raw), kids = [];
      for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) kids.push(h("line", { class: Math.abs(v) < 1e-9 ? "tm-z" : "tm-g", x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), h("text", { class: "tm-m", x: 0, y: Y(v) + 5 }, g.f(v)));
      const a = new Date(f0), months = all ? 12 : phone ? 3 : 2; let lastX = -99;
      for (let m = a.getUTCMonth() + 1; ; m++) { const d = Date.UTC(a.getUTCFullYear(), m, 1, 12); if (d > to) break; const mo = new Date(d).getUTCMonth(); if (mo % months || X(d) - lastX < 40) continue; lastX = X(d); kids.push(h("text", { class: "tm-m", x: X(d), y: H - 6 }, all || mo === 0 ? String(new Date(d).getUTCFullYear()) : FMS.format(d))); }
      const ends = [];
      if (g.bars) {
        const w = dp ? 6 : clamp((W - L - R) / (ls[0].p.length) - 6, 2, 46);
        (dp || ls[0].p).forEach(([d, v, x]) => kids.push(h("rect", { class: `tm-bar${x ? "" : v < 0 ? " is-neg" : ""}`, x: X(d) - w / 2, width: w, y: Math.min(Y(0), Y(v)), height: Math.max(1.5, Math.abs(Y(v) - Y(0))) })));
        if (dp) {
          const put = []; marks.replaceChildren(...dp.slice().sort((p, q) => q[1] - p[1]).map(([d, v, x]) => { const s = phone ? 26 : 40, px = clamp(X(d), s / 2, W - s / 2), py = Y(v) - s / 2 - 6; if (put.some((q) => Math.abs(q[0] - px) < s * 0.75 + 4 || (Math.abs(q[0] - px) < s + 4 && Math.abs(q[1] - py) < s + 4))) return null; put.push([px, py]); return h("span", { style: `left:${px}px;top:${py}px` }, logo(x.target_ticker || x.buyer_ticker, x.target, s)); }).filter(Boolean));
        }
      } else ls.slice().reverse().forEach((l) => { const i = ls.indexOf(l); kids.push(h("path", { class: `tm-ln is-${i}`, d: lineD(l.p.map(([d, v]) => [Math.max(d, f0), v]), X, Y, l.step) })); const e = l.p[l.p.length - 1]; ends.push({ i, y: Y(e[1]), x: X(e[0]), nm: l.nm, v: g.f2(e[1]) }); });
      ends.sort((p, q) => p.y - q.y).forEach((e, i) => { e.ty = i ? Math.max(e.y, ends[i - 1].ty + 40) : e.y; });
      if (!phone) ends.forEach((e) => kids.push(h("text", { class: `tm-e is-${e.i}`, x: W - R + 12, y: e.ty - 2 }, e.nm), h("text", { class: `tm-e v is-${e.i}`, x: W - R + 12, y: e.ty + 17 }, e.v)));
      const mp = dp || (ls[0] || { p: [] }).p, spot = ch.map((c) => { const q = g.bars ? near(mp, c.t) : null; return { x: q ? X(q[0]) : X(c.t), y: Y(q ? q[1] : valueAt(mp, c.t)) }; });
      const dots = spot.map((p, i) => h("g", { class: "tm-dot", onclick: () => ctl.set(i) }, h("circle", { class: "hit", cx: p.x, cy: p.y, r: 16 }), h("circle", { class: "o", cx: p.x, cy: p.y, r: 6 })));
      const cur = h("line", { class: "tm-cur", y1: 0, y2: H - B, x1: 0, x2: 0 });
      svg.replaceChildren(...kids, cur, ...dots);
      Q = { dots, cur, X, L, R, W, f0, to, ls, dp };
      paint(K);
    }
    function paint(k) { K = k; cards.show(k); if (Q) Q.dots.forEach((d, i) => d.classList.toggle("is-on", i === k)); }
    const ctl = player({ n, label: "Play the story", count: (k) => `${k + 1} of ${n}`, go: paint, words: `Step through ${g.name}` });
    const rest = () => { read.textContent = g.deals ? `The largest deals announced ${YEAR ? "this year" : "in twelve months"}, in billions of dollars` : t.id === "economy" ? "US jobs added or lost each month, in thousands" : t.id === "oil" ? "Dollars a barrel for immediate delivery; the news quotes futures" : t.id === "inflation" ? "Change in consumer prices over a year" : t.id === "ai" ? `${D.ai_n} chip makers and server builders in equal parts, ${G.ai.base_}` : "Percent a year"; };
    rest();
    plot.addEventListener("pointermove", (e) => {
      if (!Q || e.pointerType === "touch") return;
      const x = e.clientX - plot.getBoundingClientRect().left;
      if (x < Q.L || x > Q.W - Q.R) { hair(Q.cur, null); rest(); return; }
      const d = Q.f0 + ((x - Q.L) / (Q.W - Q.L - Q.R)) * (Q.to - Q.f0);
      hair(Q.cur, x);
      if (Q.dp) { const q = near(Q.dp, d)[2]; read.textContent = `${FD.format(T0(q.date))}: ${q.buyer} and ${q.target}, ${g.f2(q.value_usd_bn)}`; }
      else read.textContent = `${g.mid ? `${FM.format(near(Q.ls[0].p, d)[0])} ${new Date(d).getUTCFullYear()}` : FL.format(d)}: ${Q.ls.map((l) => `${l.nm} ${g.f2(g.mid ? near(l.p, d)[1] : l.step ? (l.p.filter((q) => q[0] <= d).pop() || l.p[0])[1] : valueAt(l.p, d))}`).join(", ")}`;
    });
    plot.addEventListener("pointerleave", () => { if (Q) hair(Q.cur, null); rest(); });
    const rng = g.since ? h("div", { class: "tm-rng", role: "group", "aria-label": "Time shown" }, [[YEAR ? "This year" : "Twelve months", false], ["Since 2022", true]].map(([w, v]) => h("button", { type: "button", "aria-pressed": String(v === all), onclick: (e) => { all = v; [...e.currentTarget.parentNode.children].forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); draw(); } }, w))) : null;
    watch(plot, draw);
    return h("section", { class: "tm-s is-or tm-story" }, h("div", { class: "l" }, h("div", { class: "tm-bar0" }, read, rng), plot, ctl.el), cards);
  }
  function effects(t) {
    const e = (D.effects || {})[t.id];
    if (!e || !e.sectors) return null;
    const m = Math.max(...e.sectors.map((x) => Math.abs(x[1]))), p = (x) => `${sg(x * 100, 1)}%`;
    const co = (title, l) => h("div", {}, h("h3", {}, title), h("ul", { class: "tm-co" }, l.map((x) => h("li", {}, logo(x.t, x.name), h("b", {}, x.name), h("span", { class: tone(x.avg) }, p(x.avg))))));
    return secs("is-or", "Who gains, who loses", `${G[t.id].eff(e.days)}, against the average S&P 500 company`,
      h("div", { class: "tm-eff" }, h("ul", { class: "tm-sec" }, e.sectors.map(([k, v]) => h("li", {}, h("span", {}, k), h("i", { class: tone(v), style: `--w:${(Math.abs(v) / m * 100).toFixed(1)}%` }), h("b", {}, p(v))))), co("Gained the most", e.best), co("Lost the most", e.worst)));
  }
  function deals(t) {
    const l = (t.deals || []).filter((x) => x.date >= Y0).sort((a, b) => b.value_usd_bn - a.value_usd_bn).slice(0, 12);
    return l.length ? secs("is-or", "The largest deals of the year", "By value when they were announced", h("ol", { class: "tm-deals" }, l.map((x) => h("li", {}, h("span", { class: "pr" }, logo(x.buyer_ticker, x.buyer), logo(x.target_ticker, x.target)), h("span", { class: "nm" }, out(x.url, `${x.buyer.replace(" and ", ", ")} and ${x.target}`), h("span", {}, `${FD.format(T0(x.date))}${x.status ? `, ${x.status.toLowerCase()}` : ""}`)), h("b", {}, G.deals.f2(x.value_usd_bn)))))) : null;
  }
  function page(t) {
    const g = G[t.id], i = ORDER.indexOf(t.id), nx = theme(ORDER[(i + 1) % ORDER.length]), log = D.log.filter((x) => x.theme === t.id), ns = nexts(t.id).slice(0, 4);
    const ul = h("ul", { class: "tm-log" }, log.slice(0, 6).map(story));
    const more = log.length > 6 ? h("button", { type: "button", class: "tm-more", onclick: () => { ul.append(...log.slice(6).map(story)); more.remove(); } }, `Show ${log.length - 6} more`) : null;
    return h("div", { class: "tm is-theme" },
      h("nav", { class: "tm-tabs", "aria-label": "Themes" }, h("a", { href: "#/news" }, "The big picture"), D.themes.map((x) => h("a", { href: `#/news?theme=${x.id}`, "aria-current": x.id === t.id ? "page" : null }, G[x.id].name))),
      h("header", { class: "tm-top" }, h("h1", {}, t.question), h("p", {}, t.stand)),
      chart(t),
      secs("", "How it reaches share prices", null, h("ol", { class: "tm-chain" }, t.chain.map((c) => h("li", {}, h("b", {}, c.head), h("p", {}, c.text))))),
      g.deals ? deals(t) : effects(t),
      secs("", "What to watch", null, ns.length ? ahead(ns) : null, h("div", { class: "tm-ways" }, [t.up, t.down].map((w) => h("p", {}, h("b", {}, `If ${w.if}`), h("span", {}, w.then))))),
      log.length ? secs("is-or", "The news behind it", null, ul, more) : null,
      nx ? h("a", { class: "tm-nx", href: `#/news?theme=${nx.id}` }, h("span", {}, `Next theme, ${G[nx.id].name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`), h("b", {}, nx.question)) : null,
      foot());
  }

  /* ================================================================ the page */
  function clean() { STOPS.forEach((f) => f()); STOPS = []; OFF.forEach((f) => f()); OFF = []; }
  function draw(params) {
    const t = D && D.state === "live" ? theme(params && params.get("theme")) : null, who = (document.querySelector('meta[name="author"]') || {}).content;
    document.title = `${t ? G[t.id].name : "Market Themes"}${who ? ` · by ${who}` : ""}`;
    const put = () => { clean(); EL.replaceChildren(!D || D.state !== "live" ? h("div", { class: "tm" }, h("p", { class: "tm-none" }, "The themes are being updated. Please come back in a few minutes.")) : t ? page(t) : home()); window.scrollTo(0, 0); };
    if (EL.firstElementChild && EL.querySelector(".tm") && document.startViewTransition && !still() && !document.hidden) document.startViewTransition(put); else put();
  }
  Pages.news = {
    title: "Market Themes",
    async render(el, params) {
      EL = el;
      el.replaceChildren(h("div", { class: "tm-wait", "aria-busy": "true" }));
      try { D = await api("/api/news/themes"); if (D && D.state === "live") span(); } catch (_) { D = null; }
      if (!el.isConnected || Router.current !== "news" || EL !== el) return;
      const m = params && params.get("map");
      if (m) { location.replace(`#/markets?map=${encodeURIComponent(m)}`); return; }
      draw(params);
      window.dispatchEvent(new Event("sv:ready"));
    },
    update(params) { if (!D) return false; draw(params); return true; },
    leave() { clean(); EL = null; },
  };
})();
