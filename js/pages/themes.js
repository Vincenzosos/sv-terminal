"use strict";
/* Market Themes (#/news), 23 Dec 2026. The owner: "invece di fare questi market briefings ... dei temi centrali che poi si
   vanno ad evolvere nel corso del tempo ... una visione della bigger picture ... qualcosa di molto piu' rivoluzionario".
     the year    a wall of heat: seven bands (six themes and the S&P 500) of weekly stripes, brighter with the strain, and one white line
                 that steps down from cause to effect. A step opens its band into the real chart, with its figure and its headline.
     a theme     ?theme=rates: its question and where it stands; its strip of heat opens into its chart, with the turning points; how it
                 reaches share prices; who gained and who lost when it moved; what comes next; its news.
   Two inks: white for the world, Claude's orange for the strain and for what is on show. Data: GET /api/news/themes (themes.py).
   Replaces news.js's room and page; news.js stays as the kit Market Maps borrows. Nodes by h() only. Styles: css/themes.css. */
(function () {
  if (typeof Pages === "undefined") return;
  const ok = (x) => x != null && Number.isFinite(x), NS = "\u2212", NB = "\u00a0", clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const T0 = (d) => Date.parse(`${String(d).slice(0, 10)}T12:00:00Z`);
  const fmt_ = (o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o });
  const FD = fmt_({ day: "numeric", month: "long" }), FS = fmt_({ day: "numeric", month: "short" }), FM = fmt_({ month: "long" }), FMS = fmt_({ month: "short" }), FL = fmt_({ day: "numeric", month: "long", year: "numeric" });
  const sg = (x, d = 1) => { const v = Math.abs(x).toFixed(d); return `${+v === 0 ? "" : x > 0 ? "+" : NS}${v}`; }, neg = (x, d) => `${x < 0 ? NS : ""}${Math.abs(x).toFixed(d)}`;
  const tone = (x) => (x > 0 ? "up" : x < 0 ? "down" : "");
  /* the year on show: twelve months up to the last session, so in December it is the calendar year */
  let Y0 = "2026-01-01", YEAR = true;
  function span() {
    const s = D.series.spx || [], d = s.length ? s[s.length - 1][0] : D.at, a = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 12, 1, 12));
    Y0 = a.toISOString().slice(0, 10); YEAR = Y0.slice(5) === "01-01";
    const base = `${YEAR ? "start of the year" : FD.format(a)} = 100`; G.ai.what = `AI stocks, ${base}`; G.spx.what = `ETF, ${base}`; G.ai.base_ = base;
  }
  /* what each theme's gauge is: its lines (the first is the theme's own), its unit, the words for its effect */
  const G = {
    oil: { name: "Oil", in: "oil", what: "Brent crude, a barrel", lines: [["brent", "Brent crude"]], f: (v) => `$${v.toFixed(0)}`, f2: (v) => `$${v.toFixed(2)}`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when oil rose 3% or more` },
    inflation: { name: "Inflation", in: "inflation", what: "US consumer prices, a year", mid: true, lines: [["cpi", "United States"], ["ez", "Euro area"], ["core", "US, no food or energy"]], f: (v) => `${neg(v, 0)}%`, f2: (v) => `${neg(v, 1)}%`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when investors started to expect more inflation` },
    rates: { name: "Interest rates", in: "interest rates", what: "US 10-year yield", lines: [["us10y", "US 10-year yield"], ["fed", "Federal Reserve", 1], ["ecb", "European Central Bank", 1]], f: (v) => `${neg(v, 0)}%`, f2: (v) => `${neg(v, 2)}%`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when the 10-year yield rose 0.06 points or more` },
    economy: { name: "US economy", in: "the US economy", what: "US jobs added or lost, a month", mid: true, bars: true, lines: [["jobs", "Jobs added in the month"]], f: (v) => (v ? `${neg(v, 0)}k` : "0"), f2: (v) => `${sg(v, 0)},000`, since: "2022-01-01",
      eff: (n) => `On the ${n} days of the last year when lenders feared a slowdown and asked risky companies for more interest` },
    ai: { name: "AI", in: "AI", what: "AI stocks, start of the year = 100", base: true, lines: [["ai", "AI stocks"], ["spx", "S&P 500 ETF"]], f: (v) => v.toFixed(0), f2: (v) => v.toFixed(0), since: null,
      eff: (n) => `On the ${n} days of the last year when AI stocks fell 2 points or more behind the market` },
    deals: { name: "Deals", in: "deals", what: "Largest takeovers, by value", bars: true, deals: true, lines: [], f: (v) => `$${v.toFixed(0)}bn`, f2: (v) => `$${v.toFixed(v < 10 ? 1 : 0)}bn`, since: null },
    spx: { name: "S&P 500", what: "ETF, start of the year = 100", base: true, lines: [["spx", "S&P 500 ETF"]], f: (v) => v.toFixed(0), f2: (v) => v.toFixed(0) },
  };
  const ORDER = ["oil", "inflation", "rates", "economy", "ai", "deals"];
  let D = null, EL = null, OFF = [], STOPS = [], FROM = null, RECT = null;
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
  function valueAt(p, t, step) {
    if (!p.length) return null;
    let i = p.findIndex((x) => x[0] > t);
    if (i < 0) return p[p.length - 1][1];
    if (i === 0) return p[0][1];
    const [a, b] = [p[i - 1], p[i]];
    return step ? a[1] : a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
  }
  const near = (p, t) => p.reduce((m, x) => (Math.abs(x[0] - t) < Math.abs(m[0] - t) ? x : m), p[0]);

  function logo(t, name, size = 44) {
    const el = h("span", { class: "tm-logo", style: `--s:${size}px`, title: name || t });
    const mono = () => { el.classList.add("is-mono"); el.replaceChildren(String(t || name || "").slice(0, 4)); };
    if (!t) { mono(); return el; }
    el.append(h("img", { src: `logos/${String(t).replace(/\./g, "_")}.png`, alt: "", width: size, height: size, loading: "lazy", decoding: "async", onerror: mono }));
    return el;
  }
  const out = (url, ...kids) => h("a", { href: url, target: "_blank", rel: "noopener" }, kids, h("span", { class: "sr-only" }, " (opens in a new tab)"));
  /* Play, one track, the count, two arrows: the Claude Portfolio's own player (.st-ctl). For the year the track is its index: `marks`
     names every step (on a phone the slim track with its ticks), `short` is Play's word there, `wait(k)` how long a step stays, which its
     mark fills, `state` hears Play and Pause */
  function player({ n, label, short, count, go, words, marks, wait, state }) {
    const ic = (c, d) => h("svg", { class: c, viewBox: "0 0 14 14", width: 14, height: 14, "aria-hidden": "true" }, h("path", { d, fill: "currentColor" }));
    const ar = (d) => h("svg", { viewBox: "0 0 14 14", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 2, "aria-hidden": "true" }, h("path", { d }));
    const S = { k: n - 1, on: false, t: 0 }, txt = h("span", {}, label), txt2 = short ? h("span", { class: "s" }, short) : null; if (short) txt.className = "l";
    const play = h("button", { type: "button", class: "st-play" }, ic("i-play", "M2.5 1.2v11.6L12.6 7z"), ic("i-pause", "M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z"), txt, txt2);
    const inp = h("input", { type: "range", min: 0, max: n - 1, step: 1, value: n - 1, "aria-label": words });
    const bar = h("span", { class: "st-bar" }, h("i", { "aria-hidden": "true" }), marks ? marks.slice(1, -1).map((_, i) => h("u", { "aria-hidden": "true", style: `left:${(((i + 1) / (n - 1)) * 100).toFixed(2)}%` })) : null, inp), num = h("span", { class: "st-n" });
    const ticks = [...bar.querySelectorAll("u")], mk = (marks || []).map(([a, b], k) => h("button", { type: "button", onclick: () => { stop(); set(k); } }, h("i", { "aria-hidden": "true" }), h("b", {}, a), h("span", {}, b)));
    const b = (d, w, x) => h("button", { type: "button", class: "st-step", "aria-label": w, onclick: () => { stop(); set(S.k + x); } }, ar(d));
    const prev = b("M9 2.5 4.5 7 9 11.5", "The one before", -1), next = b("M5 2.5 9.5 7 5 11.5", "The next one", 1);
    let fill = null;
    function paint() {
      bar.style.setProperty("--k", String(S.k / Math.max(1, n - 1))); inp.value = S.k; inp.setAttribute("aria-valuetext", count(S.k)); num.textContent = count(S.k);
      prev.disabled = S.k <= 0; next.disabled = S.k >= n - 1; play.classList.toggle("is-on", S.on); txt.textContent = S.on ? "Pause" : label; if (txt2) txt2.textContent = S.on ? "Pause" : short;
      ticks.forEach((u, i) => { u.style.visibility = i + 1 === S.k ? "hidden" : ""; }); mk.forEach((m, k) => { m.classList.toggle("is-past", k < S.k); if (k === S.k) m.setAttribute("aria-current", "step"); else m.removeAttribute("aria-current"); });
      if (fill) { fill.cancel(); fill = null; } if (mk.length && S.on && S.k < n - 1 && !still()) fill = mk[S.k].firstChild.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: wait(S.k), easing: "linear" });
      if (state) state(S.on);
    }
    function set(k, slow) { S.k = clamp(k, 0, n - 1); go(S.k, slow); paint(); }
    function stop() { clearTimeout(S.t); if (S.on) { S.on = false; paint(); } }
    function run() { S.t = setTimeout(() => { if (S.k >= n - 1) { stop(); return; } set(S.k + 1, true); if (S.k >= n - 1) stop(); else run(); }, wait ? wait(S.k) : 4200); }
    play.addEventListener("click", () => { if (S.on) { stop(); return; } S.on = true; set(S.k >= n - 1 ? 0 : marks ? S.k + 1 : S.k, true); if (S.k >= n - 1) stop(); else run(); });
    inp.addEventListener("input", () => { stop(); set(+inp.value); });
    STOPS.push(stop);
    paint();
    return { el: h("div", { class: `st-ctl${marks ? " has-ix" : ""}` }, play, marks ? h("div", { class: "tm-ix", role: "group", "aria-label": words }, mk) : null, bar, num, h("div", { class: "st-ar" }, prev, next)), set: (k) => { stop(); set(k); }, mark: (k) => { S.k = k; paint(); }, stop };
  }

  /* ---------------------------------------------------------------- words behind a mask, one span a word: they rise line by line, and leave the way the story goes */
  const RISE = "cubic-bezier(.16,1,.3,1)";
  /* a figure stays with its unit and its preposition, and no line ends on one short word */
  const bound = (t) => String(t || "").replace(/\b(from|to|of|by|at|above|below|near|about|only) (?=[$\u2212]?\d)/g, `$1${NB}`).replace(/(\d[\d.,]*%?) (?=(jobs|billion|trillion|years|months|days|pounds)\b)/g, `$1${NB}`).replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (?=\d)/g, `$1${NB}`);
  const last2 = (t) => String(t || "").replace(/ (?=[^ ]{1,12}$)/, NB);
  const tied = (t) => last2(bound(t)).split(/(\b\w+(?:-[A-Za-z\d]+)+)/).map((x, i) => (i % 2 && x.length < 16 ? h("span", { class: "nb" }, x) : x));   // 10-year and mid-December stay in one piece
  const masked = (text) => bound(text).split(/ +/).filter(Boolean).flatMap((w, i) => [i ? " " : null, h("span", { class: "w" }, h("span", {}, w))]);
  const linesOf = (el) => { let y = null, n = -1, i = 0; return [...el.querySelectorAll(".w")].map((w) => { if (y === null || Math.abs(w.offsetTop - y) > 6) { y = w.offsetTop; n++; i = 0; } return [w.firstElementChild, n, i++]; }); };
  const still_ = (el) => el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  function rise(el, dir = 1, wait = 0) {
    if (still()) return;
    const go = (x, f, o) => x.animate(f, { fill: "backwards", ...o });
    linesOf(el).forEach(([w, n, i]) => go(w, [{ transform: `translateY(${114 * dir}%)` }, { transform: "none" }], { duration: 760, delay: wait + n * 80 + i * 16, easing: RISE }));
    el.querySelectorAll(".f").forEach((x, i) => go(x, [{ opacity: 0, transform: `translateY(${12 * dir}px)` }, { opacity: 1, transform: "none" }], { duration: 620, delay: wait + (x.classList.contains("when") ? 0 : 200 + i * 40), easing: RISE }));
  }
  function leave(el, dir, done, quick) {                                                  // from where each word is, even halfway up; one that never rose stays behind its mask
    const w = linesOf(el).map(([x]) => { const t = x.getAnimations().length ? getComputedStyle(x).transform : "none", y = t === "none" ? 0 : new DOMMatrix(t).m42; return [x, t, Math.abs(y) > 0.9 * x.offsetHeight ? t : `translateY(${-114 * dir}%)`]; }), f = [...el.querySelectorAll(".f")].map((x) => [x, getComputedStyle(x).opacity]);
    still_(el);
    const an = [...w.map(([x, a, b]) => (quick ? x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, fill: "both" }) : x.animate([{ transform: a }, { transform: b }], { duration: 230, easing: "cubic-bezier(.6,0,.85,.35)", fill: "both" }))), ...f.map(([x, a]) => x.animate([{ opacity: a }, { opacity: 0 }], { duration: quick ? 80 : 150, fill: "both" }))];
    Promise.all(an.map((a) => a.finished)).then(done, () => {});
  }
  /* panels in one place, one on show: `show(k, dir, wait)` sends the old words away and lets the new ones rise; -1 shows none */
  function speaker(panels, k0) {
    let call = k0;
    return { get k() { return call; }, show(k, dir, wait, quick) {
      if (k === call) return; const was = panels[call], p = panels[k]; call = k;
      panels.forEach((q) => { q.inert = q !== p; if (q !== was) { still_(q); q.out = false; q.classList.remove("is-out"); } q.classList.toggle("is-on", q === p); });
      if (still()) { if (was) { still_(was); was.out = false; was.classList.remove("is-out"); } return; }
      if (was) { was.out = true; was.classList.add("is-out"); leave(was, dir, () => { if (was !== panels[call]) { was.classList.remove("is-out"); was.out = false; still_(was); } }, quick); }
      if (p) rise(p, dir, wait);
    } };
  }

  /* ---------------------------------------------------------------- the year in days, and the heat of each theme */
  const DAY = 864e5, dn = (d) => Math.round((T0(d) - T0(Y0)) / DAY), dt_ = (n) => T0(Y0) + n * DAY;
  const mix = (a, b, u) => a + (b - a) * u, ease = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const upTo = (p, d) => { let a = 0, b = p.length; while (a < b) { const m = (a + b) >> 1; if (p[m][0] <= d) a = m + 1; else b = m; } return a - 1; };   // the last reading on or before a day
  const monthAt = (m) => dn(new Date(Date.UTC(+Y0.slice(0, 4), +Y0.slice(5, 7) - 1 + m, 1, 12)).toISOString());
  const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"], Up = (t) => t.replace(/^./, (x) => x.toUpperCase());
  /* deals announced worldwide by quarter, $ billion, and the change on the quarter before where it was reported (themes.py, deal_quarters()) */
  function quarters() {
    return (D.deal_quarters || []).map(([d, v, p]) => { const y = +d.slice(0, 4), q = (+d.slice(5, 7) - 1) / 3; return { v, p, q, a: dn(d), b: dn(new Date(Date.UTC(y, q * 3 + 3, 1, 12)).toISOString()) }; });
  }
  /* a theme's year: `cells` its stripes (how hard: v, then q from 0 to 1), `pl` its real series for the big chart (kind: a line, steps
     or bars; a day's close stands at the end of that day; `zero`: it stands on zero, so its area may be filled), `at(day)` its reading as known
     that day: the figure, its words on the wall and beside a strip, the figure of the stage with its two lines; `tip(day)` what is under the pointer */
  function gauge(id, N) {
    const ser = (k) => (D.series[k] || []).map(([d, v]) => [dn(d), v]), dow = (new Date(T0(Y0)).getUTCDay() + 6) % 7, on_ = (d) => FD.format(dt_(d)), none = ["", "", "", "", "", ""];
    const weeks = (val) => { const c = []; for (let s = -dow; s < N; s += 7) { const e = N - s - 7 < 3 ? N : s + 7; c.push({ a: Math.max(0, s), b: e, v: val(Math.max(0, s), e) }); if (e === N) break; } return c; };   // a week of one or two days joins the one before it
    const mean = (p) => (a, b) => { const x = p.filter((q) => q[0] >= a && q[0] < b); if (x.length) return x.reduce((m, q) => m + q[1], 0) / x.length; const i = upTo(p, b - 1); return i < 0 ? null : p[i][1]; };
    const before = (p) => { const i = upTo(p, -1); return i < 0 ? (p[0] || [0, null])[1] : p[i][1]; };                                // the last close of the year before
    const daily = (hard, bad, p, what, zero, read, more) => { const get = (d) => { const i = upTo(hard, d); return i < 0 ? none : read(hard[i][1], on_(Math.max(0, hard[i][0])), i); }; return { kind: "line", bad, what, zero, cells: weeks(mean(hard)), pl: [[0, before(p)], ...p.filter((x) => x[0] >= 0).map(([d, v]) => [d + 1, v])], at: get, tip: (d) => [get(d)[0], on_(d)], ...more }; };
    const fall = (k) => { let hi = 0; return ser(k).filter((x) => x[0] >= 0).map(([d, v]) => { hi = Math.max(hi, v); return [d, (v / hi - 1) * 100]; }); };
    const index = (k) => { const p = ser(k), b = before(p); return p.map(([d, v]) => [d, (v / b) * 100]); };
    const monthly = (k, bad, kind, what, f, read, none_) => {                                                                          // a month counts once it is over
      const p = (D.series[k] || []).map(([x, v]) => [dn(`${x.slice(0, 7)}-01`), v]), by = new Map(p), c = [];
      for (let m = 0; monthAt(m) < N; m++) { const a = monthAt(m), b = monthAt(m + 1), v = b <= N && by.has(a) ? by.get(a) : null; c.push({ a, b: Math.min(b, N), v, m: FM.format(dt_(a)) }); }
      const end = (d) => { const a = new Date(dt_(d)); return dn(new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 0, 12)).toISOString()); };
      return { kind, bad, what, zero: true, month: true, cells: c, pl: c.filter((x) => x.v != null).map((x) => [x.a, x.v]), at: (d) => { let i = upTo(p, d); while (i > 0 && end(p[i][0]) > d) i--; return i < 0 ? none : [f(p[i][1]), ...read(FM.format(dt_(p[i][0])), p[i])]; },
        tip: (d) => { const x = c.find((q) => d < q.b) || c[c.length - 1]; return x.v == null ? ["", none_(x.m)] : [f(x.v), x.m]; } };
    };
    if (id === "oil") return daily(ser("brent"), 1, ser("brent"), "Brent crude, a barrel", true, (v) => [G.oil.f2(v), "Brent crude, a barrel", "Brent crude, a barrel", G.oil.f2(v), "Brent crude, a barrel,", "immediate delivery"]);
    if (id === "rates") {                                                                   // the band is the 10-year yield; a decision of a central bank is told by that bank's own rate, from the day it was taken
      const bank = (k, name) => { const p = ser(k); return { name, pl: [[0, before(p)], ...p.filter((x) => x[0] > 0)], at: (d) => { const i = Math.max(0, upTo(p, d + 1)); return [G.rates.f2(p[i][1]), `${name} rate,`, on_(d)]; } }; };
      return daily(ser("us10y"), 1, ser("us10y"), "US 10-year yield", false, (v, d) => [G.rates.f2(v), "US 10-year yield", "US 10-year yield", G.rates.f2(v), "US 10-year yield,", d], { banks: { fed: bank("fed", "Federal Reserve"), ecb: bank("ecb", "European Central Bank") } });
    }
    if (id === "ai") return daily(fall("ai"), -1, index("ai"), G.ai.what, true, (v) => [`${sg(v, 0)}%`, "AI stocks, from their high", "AI stocks, from their high", `${sg(v, 0)}%`, "AI stocks,", "from their high"]);
    if (id === "spx") return daily(fall("spx"), -1, index("spx"), G.spx.what, true, (v) => [`${sg(v, 0)}%`, "ETF, from its high", "ETF, from its high", `${sg(v, 0)}%`, "S&P 500 ETF,", "from its high"]);
    if (id === "inflation") return monthly("cpi", 1, "step", "US consumer prices, a year", G.inflation.f2, (m, x) => [`US prices, year to ${m}`, `US prices, year to ${m}`, G.inflation.f2(x[1]), "US consumer prices,", `year to ${m}`], (m) => `No US inflation figure for ${m}`);
    if (id === "economy") {
      const lost = (D.series.jobs || []).filter((x) => x[1] < 0).map((x) => x[0]), nth = (x) => { const y = new Date(dt_(x[0])).toISOString().slice(0, 7), l = lost.filter((d) => d.slice(0, 4) === y.slice(0, 4) && d.slice(0, 7) <= y).length; return x[1] >= 0 ? "added in the month" : l > 1 && ORD[l - 1] ? `the ${ORD[l - 1]} loss of ${y.slice(0, 4)}` : "lost in the month"; };
      return monthly("jobs", -1, "bars", G.economy.what, G.economy.f2, (m, x) => [`US jobs in ${m}`, `US jobs in ${m}`, G.economy.f2(x[1]), `US jobs in ${m},`, nth(x)], (m) => `No US jobs figure for ${m}`);
    }
    /* deals: the global total of each quarter; a quarter counts once it is over, so its heat, how far it is below the best quarter, starts there */
    const q = quarters().filter((x) => x.b > 0 && x.b < N), usd = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}tn` : `$${v.toFixed(0)}bn`);
    if (q.length > 1) {
      let hi = 0; const cells = q.map((x, i) => { hi = Math.max(hi, x.v); return { a: Math.max(0, x.b), b: q[i + 1] ? q[i + 1].b : N, v: (x.v / hi - 1) * 100 }; }), pc = (x) => (x.p ? `${x.p < 0 ? "down" : "up"} ${Math.abs(x.p)}%` : "");
      return { kind: "bars", bad: -1, zero: true, what: "Deals announced worldwide, by quarter", cells, bars: q.map((x) => ({ ...x, a: Math.max(0, x.a), t: usd(x.v) })), pl: q.map((x) => [Math.max(0, x.a), x.v]),
        at: (d) => { const i = q.filter((x) => x.b - 1 <= d).length - 1; if (i < 0) return ["", `First total in ${FM.format(dt_(q[0].b))}`, `first total in ${FM.format(dt_(q[0].b))}`, "", "", ""]; const x = q[i], w = `${Up(ORD[x.q])} quarter${pc(x) ? `, ${pc(x)}` : ", worldwide"}`; return [usd(x.v), w, w, x.p ? `${sg(x.p, 0)}%` : usd(x.v), `global deals, ${ORD[x.q]} quarter,`, x.p ? `${x.p < 0 ? "down" : "up"} to ${usd(x.v)}` : "announced"]; },
        tip: (d) => { const x = q.find((y) => d < y.b) || q[q.length - 1]; return [usd(x.v), `${ORD[x.q]} quarter`]; } };
    }
    /* no totals in the words: the page's own list of takeovers, never summed into a figure */
    const l = ((theme("deals") || {}).deals || []).map((x) => [dn(x.date), x.value_usd_bn]).sort((a, b) => a[0] - b[0]); if (!l.length) return null;
    const a0 = dn(`${new Date(dt_(l[0][0])).toISOString().slice(0, 4)}-01-01`), sum = (t) => l.reduce((m, [d, v]) => m + (d <= t && d > t - 91 ? v : 0), 0), pl = [];
    for (let d = Math.max(0, a0 + 90); d < N; d++) { const v = sum(d); if (!pl.length || pl[pl.length - 1][1] !== v) pl.push([d, v]); }
    const w = [`The ${l.length} largest takeovers only`, `the ${l.length} largest takeovers only`];
    return pl.length ? { kind: "step", bad: -1, zero: true, what: `The ${l.length} largest takeovers only, three-month total`, cells: weeks((a, b) => (b - 91 < a0 ? null : sum(Math.min(b - 1, N - 1)))), pl, at: () => ["", ...w, "", "", ""], tip: (d) => ["", FD.format(dt_(d))] } : null;
  }
  /* the year as the page tells it: its days, the steps of the story, a band a theme */
  function model() {
    const last = Math.max(...["spx", "brent", "us10y"].map((k) => { const s = D.series[k] || []; return s.length ? dn(s[s.length - 1][0]) : 0; })), N = last + 1;
    const st = (D.story || []).filter((s) => G[s.theme]).map((s) => {                       // T is the end of the day its words speak of: of the month, if they name the month
      const own = !!s.at && String(s.when || "").includes(FM.format(T0(s.at))), a = new Date(T0(s.at || s.date)), eom = dn(new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 1, 12)).toISOString());
      return { ...s, own: own || (!!s.at && eom <= dn(s.date)), m: s.at ? dn(s.at) : null, T: Math.min(N, s.at && (own || eom <= dn(s.date)) ? eom : dn(s.date) + 1), bank: s.theme !== "rates" ? null : /Federal Reserve/.test(s.title) ? "fed" : /European Central Bank/.test(s.title) ? "ecb" : null };
    }).filter((s) => s.T > 0 && dn(s.at || s.date) < N).sort((a, b) => a.T - b.T || (a.date < b.date ? -1 : 1));
    const rows = [...new Set([...st.map((s) => s.theme), ...ORDER, "spx"])].map((id) => ({ id, g: G[id], ...gauge(id, N) })).filter((r) => r.cells && r.cells.some((c) => c.v != null));
    rows.forEach((r) => {
      const vs = r.cells.filter((c) => c.v != null).map((c) => c.v), lo = Math.min(...vs), hi = Math.max(...vs), end = r.cells.reduce((m, c, i) => (c.v != null ? i : m), 0);
      r.cells.forEach((c, i) => { c.q = c.v == null ? null : (r.bad > 0 ? c.v - lo : hi - c.v) / (hi - lo || 1); c.gone = c.v == null && i < end && i > 0; });
      r.ct = r.month ? r.cells.filter((c) => c.v != null).map((c) => [c.b, c.v]) : r.bars ? r.bars.map((b) => [b.b, b.v]) : r.pl;             // when each reading counts
      bounds(r, N); r.x = null;
    });
    const steps = st.filter((s) => rows.some((r) => r.id === s.theme)), n = steps.length;
    steps.forEach((s, k) => {                                                              // where its cause lands in its band: the edge of its week, or its month
      s.r = rows.findIndex((r) => r.id === s.theme); const r = rows[s.r], d = s.m == null ? s.T - 1 : s.m, c = r.cells.find((x) => d < x.b) || r.cells[r.cells.length - 1], late = r.month && !String(s.when || "").startsWith(FM.format(T0(s.at || s.date)));
      s.x = late ? clamp((c.a + c.b) / 2, k ? Math.min(steps[k - 1].x + 7, c.b - 3) : 0, c.b) : c.a; if (k && s.x < steps[k - 1].x + 2) s.x = Math.min(s.T, steps[k - 1].x + 2);
      if (r.x == null) r.x = s.x;
    });
    const loop = n > 1 && steps[n - 1].r < steps[n - 2].r && N - steps[n - 1].T < 7;        // the last step goes back up to where the chain began
    if (loop) steps[n - 1].T = steps[n - 1].x = N;
    return { N, last, rows, st: steps, loop, also: loop ? again(rows[steps[n - 1].r], N) : null };
  }
  /* the lowest and the highest reading up to each day, for the chart's scale: it closes in with the time */
  function bounds(r, N, bank) {
    const p = bank ? [...r.ct, ...bank.pl].sort((a, b) => a[0] - b[0]) : r.ct, z = r.zero ? 0 : null; r.lo = []; r.hi = []; let i = 0, a = z == null ? Infinity : 0, b = z == null ? -Infinity : 0;
    for (let t = 0; t <= N; t++) { while (i < p.length && p[i][0] <= t) { a = Math.min(a, p[i][1]); b = Math.max(b, p[i][1]); i++; } r.lo.push(a === Infinity ? p[0][1] : a); r.hi.push(b === -Infinity || b === a ? Math.max(b, p[0][1]) : b); }
  }
  /* a second wave in the band where the chain began: the turning point after which it climbed the most, near its high of the year again */
  function again(r, N) {
    if (!r || r.kind !== "line" || r.bad < 0) return null; const val = (d) => r.pl[Math.max(0, upTo(r.pl, d))][1], top = r.hi[N]; let best = null;
    ((theme(r.id) || {}).chapters || []).forEach((c) => { const d = dn(c.date); if (d < r.x + 45 || d > N - 35) return; let m = -Infinity, at = d; for (let t = d; t <= d + 29; t++) if (val(t) > m) { m = val(t); at = t; } if (m > 0.85 * top && m - val(d - 3) > 0.1 * top && (!best || m - val(d - 3) > best.up)) best = { r, d, at, v: m, up: m - val(d - 3), when: FM.format(T0(c.date)), date: FD.format(T0(c.date)), title: c.title.split(/ (?:after|as|while|when) /)[0] }; });
    return best;
  }
  /* the ground to Claude's orange: even steps of light, the color arriving early so the middle glows like embers and never goes to mud */
  const RAMP = (() => {
    const lin = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055), out = [];
    for (let i = 0; i <= 200; i++) {
      const u = i / 200, L = 0.225 + 0.4405 * u, C = 0.004 + 0.1275 * (1 - (1 - u) ** 2.3), H = (38.5 * Math.PI) / 180, a = C * Math.cos(H), b = C * Math.sin(H);
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      out.push(`rgb(${[4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((x) => Math.round(255 * clamp(lin(Math.max(0, x)), 0, 1))).join(",")})`);
    }
    out[200] = "rgb(217,119,87)";
    return out;
  })();
  const PAPER = "rgb(238,237,233)", GROUND = "rgb(11,12,14)", OR = "rgb(217,119,87)", GRAY = "rgb(163,168,175)", SANS = '"Instrument Sans", system-ui, sans-serif';
  const gray = (q) => { const g = Math.round(26 + 74 * clamp(q, 0, 1)); return `rgb(${g},${g + 1},${g + 3})`; };
  const ink = (q) => RAMP[Math.round(clamp(q, 0, 1) ** 1.45 * 200)], hot_ = (q, f) => ink(mix(q, 0.72 + 0.28 * q, f));
  /* a critically damped spring, solved exactly: no overshoot, steady at any frame rate */
  const S_ = (x) => ({ x, v: 0 });
  function spring(o, goal, w, dt) { const d = o.x - goal, e = Math.exp(-w * dt), c = (o.v + w * d) * dt; o.x = goal + (d + c) * e; o.v = (o.v - w * c) * e; return Math.abs(o.x - goal) + Math.abs(o.v) * 0.02; }
  const sweep = (u) => (u < 0.4 ? 2.5 * u * u : 1 - (1 - u) ** 2 / 0.6), easeO = (u) => 1 - (1 - u) ** 3, easeIO = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

  /* ================================================================ the year: a wall of heat that opens into a stage
     The wall (Today): one band a theme, in the order of the story, made of its weeks (its months where the figure is monthly). A stripe
     goes from the ground to full orange with how hard that week was, against the calmest and the hardest of the same year; nothing else
     changes its color. One white line steps down through the bands, where a cause reached the next theme, and climbs back to this week.
     The stage (a step): the band of the step opens to about half the height, its stripes sink to the real line of its series, the
     time closes in on the year so far, and the figure, the headline and the source stand at the point. The others are strips of heat.
     Both are one picture: everything drawn is a function of a few springs (O: 1 is the wall, 0 the stage; L: the day), so a step, Play and
     a drag share one motion and may cut in on each other at any moment. The pointer only reads. Stripes on a canvas, words and links in the page. */
  function year(M) {
    const { N, last, rows, st, loop, also } = M, n = st.length;
    const cv = h("canvas", { class: "tm-cv", "aria-hidden": "true" }), cx = cv.getContext("2d");
    const when = (s) => s.when || (T0(D.at) - T0(s.date) < 6 * DAY ? "This week" : FM.format(T0(s.date)));
    rows.forEach((r, i) => {
      const q = (theme(r.id) || {}).question, link = (cls, ...kids) => h(q ? "a" : "div", { class: cls, href: q ? `#/news?theme=${r.id}` : null, draggable: "false", title: q || null }, kids);
      r.i = i; r.el = link("tm-nm", h("b", {}, r.g.name), r.d = h("span"));                    // on the wall, at the right: the whole cell is the link
      r.sn = link("tm-sn", r.sb = h("b", {}, r.g.name, r.sk = h("i", { "aria-hidden": "true" }, r.g.name)), r.sd = h("span", {}, r.what));           // on the stage, at the left
      r.v = h("span", { class: "tm-v" }, r.vt = h("span")); r.c = h("span", { class: "tm-c" }, r.c1 = h("span"), " ", r.c2 = h("span")); r.k = h("span", { class: "tm-k" });
      Object.assign(r, { T: S_(N), w: S_(0), pa: S_(0), pb: S_(0), sl: S_(0), sh: S_(1), gw: 0, ga: 0, gb: 0 }); r.cells.forEach((c) => { c.g = S_(1); }); (r.bars || []).forEach((c) => { c.g = S_(1); });
    });
    const now = h("span", { class: "tm-now", "aria-hidden": "true" }), tip = h("span", { class: "tm-tip", "aria-hidden": "true" }), rng = h("input", { class: "tm-rg", type: "range", min: 1, max: N, step: 1, value: N, "aria-label": "Read the year day by day" });
    const calls = st.map((s) => h("div", { class: "tm-call" }, h("h2", {}, masked(s.title)), h("p", { class: "tx f" }, tied(s.text), " ", s.url ? out(s.url, s.source) : null), h("p", { class: "go f" }, h("a", { href: `#/news?theme=${s.theme}`, "aria-label": `Read the full story of ${G[s.theme].in}` }, h("span", { class: "lg" }, `Read the full story of ${G[s.theme].in}`), h("span", { class: "sm" }, "Full story")))));
    const cut_ = D.headline.indexOf(". ") + 1, lines = cut_ > 0 ? [D.headline.slice(0, cut_), D.headline.slice(cut_ + 1)] : [D.headline];
    const big = h("div", { class: "tm-say" }, h("p", { class: "when f" }, `The big picture, ${FL.format(T0(D.at || "2026-12-23"))}`), h("h1", {}, lines.map((x, i) => [i ? " " : null, h("span", { class: "ln" }, masked(x))])),
      h("p", { class: "tx f" }, h("span", { class: "line" }, "The white line joins the events in date order. "), h("span", { class: "nb" }, "Brighter stripes were harder weeks."), " ", h("span", { class: "hint" }, "Open a theme for its full story.")));
    const tag = (cls, a, b, f) => h("button", { type: "button", class: `tm-tag${cls}`, tabindex: "-1", "aria-hidden": "true", onclick: f }, h("b", {}, a), h("span", {}, b)), brief = (t) => t.split(/, /)[0];
    const tags = st.map((s, k) => tag(loop && k === n - 1 ? " is-up" : "", when(s), last2(loop && k === n - 1 ? brief(s.title) : s.title), () => ctl.set(k))), wave = also ? h("span", { class: "tm-tag is-also", "aria-hidden": "true" }, h("b", {}, also.when), h("span", {}, last2(also.title))) : null;
    const probe = h("span", { class: "tm-v is-probe", "aria-hidden": "true" }), live = h("p", { class: "sr-only", "aria-live": "polite" });
    const pic = h("div", { class: "tm-pic" }, cv, rows.map((r) => [r.el, r.sn, r.v, r.c, r.k]), tags, wave, rng, now, tip, big, calls, probe), words = speaker([...calls, big], n);
    calls.forEach((c) => { c.inert = true; });

    /* ---------------------------------------------------------------- the springs, and what they are after */
    const O = S_(1), AX = S_(N), F = S_(0), HV = S_(0), RD = S_(N), ln = S_(0), VL = { x: 1, to: 1 }, NT = { x: 1 };
    let Q = null, K = n, L = N, fold = 1, tw = null, hot = -1, hrow = -1, mode = "rest", raf = 0, t0 = 0, calm = true, seen = true, playing = false, skip = null, light = null, waits = [], wide = {}, held = null;
    const later = (ms, f) => waits.push(setTimeout(f, ms)), cut = () => { waits.forEach(clearTimeout); waits = []; }, open = () => rows.find((r) => r.gw === 1) || null;

    /* ---------------------------------------------------------------- the measures */
    const GAP = (i) => mix(Q.gs, i === rows.length - 2 ? Q.gb : Q.gw, O.x);
    const nowS = (d, q = Q) => (q.phone ? q.right - 62 : Math.min(q.left + (q.right - q.left) * mix(0.632, 0.668, clamp((d - 60) / 300, 0, 1)), q.right - 28 - (q.right - q.left < 760 ? 300 : 316)));
    const measure = (t, font) => { cx.font = font; return cx.measureText(t).width; };
    const widthOf = (t) => { const k = t.replace(/\d/g, "0"); if (wide[k] == null) { probe.textContent = k; wide[k] = probe.offsetWidth; } return wide[k]; };
    const figOf = (s, d) => { const r = rows[s.r]; return s.bank ? r.banks[s.bank].at(d) : r.at(d).slice(3); };
    function size(first) {
      const W = document.documentElement.clientWidth, b = root.getBoundingClientRect(); if (!W || !b.width) return;
      const vh = Q && Q.phone && W < 760 && Q.W === W ? Q.vh : window.innerHeight, phone = W < 760, slim_ = !phone && W < 1200, left = b.left, right = b.right, dpr = Math.min(3, window.devicePixelRatio || 1), m = rows.length, x0 = W > 1600 ? left : 0;
      pic.style.width = `${W}px`; pic.style.marginLeft = `${-left}px`; pic.style.setProperty("--l", `${left}px`); pic.style.setProperty("--w", `${right - left}px`); pic.classList.toggle("is-slim", slim_); pic.classList.toggle("is-short", phone && vh < 760);
      const y0 = pic.getBoundingClientRect().top + window.scrollY, room = vh - y0 - ctl.el.offsetHeight - (phone ? 0 : 32), ax = phone ? 28 : 32, gw = phone ? 4 : 6, gb = phone ? 8 : 16, gs = phone ? 4 : 6;
      const lab0 = phone ? 84 : W >= 1700 ? 272 : W >= 1200 ? 240 : 208, pad = phone ? 14 : 24; pic.style.setProperty("--say", `${Math.round(phone || !loop ? right - left : right - lab0 - pad - left - 8)}px`);
      const top = big.offsetHeight + (phone || vh < 760 ? 16 : 24) + (phone && loop ? 20 : 0), least = top + ax + m * (!phone && vh < 700 ? 33 : phone ? 37 : 38) + gw * (m - 2) + gb;
      let H = Math.round(clamp(room, Math.max(phone ? 0 : 420, least), 920));
      const bh = (H - top - ax - gw * (m - 2) - gb) / m, size_ = phone ? "is-phone" : bh >= 58 ? (W >= 1700 ? "is-xl" : W >= 1200 ? "is-l" : "is-m") : bh >= 47 ? "is-m" : bh >= 40 ? "is-s" : "is-s is-xs"; ["is-phone", "is-xl", "is-l", "is-m", "is-s", "is-xs"].forEach((c) => pic.classList.toggle(c, size_.split(" ").includes(c)));
      /* the stage: strips as slim as they read, the rest is the open band; the figure keeps to its column, and the headline gives way before the band does */
      let strip = phone ? 24 : clamp(Math.round(H * 0.047), 24, 36), open_ = 0, ts = phone ? clamp(W * 0.072, 24, 30) : clamp(Math.min(W * 0.032, H * 0.0635), 28, 50), fig = 0, pads = []; const cap = phone ? 30 : 8 + rows[0].sn.offsetHeight + 12;
      const sets = st.map((s) => { const [f, a, c] = figOf(s, clamp(s.T - 1, 0, last)), fnt = `400 ${phone ? 14 : 15}px ${SANS}`; return { w: widthOf(f || "$000"), c: slim_ ? 0 : Math.max(measure(a, fnt), measure(c, fnt)) + 14, col: phone ? right - left : right - 28 - nowS(s.T, { phone, left, right }) }; });
      for (let i = 0; i < 12; i++) {
        pic.style.setProperty("--ts", `${ts.toFixed(1)}px`); fig = Math.min(phone ? 46 : clamp(H * 0.117, 48, 100), ts * 2.1, ...sets.map((x) => ((x.col - x.c) / x.w) * 28));
        calls.forEach((c, k) => { c.style.width = `${Math.floor(sets[k].col)}px`; });
        open_ = H - ax - (m - 1) * (strip + gs);
        pads = st.map((s, k) => { const r = rows[s.r], bl = calls[k].offsetHeight + fig + (phone ? 6 : slim_ ? 40 : 14), up = phone && st.findIndex((x) => x.r === s.r) < k, pa = cap + (r.kind === "line" || !phone || r.bars ? (phone ? 18 : 24) : 14), pb = r.kind === "bars" && !r.bars ? 22 : 0; return { need: phone ? pa + (vh < 700 ? 70 : 92) + bl + 24 + pb : Math.max(bl + 16, pa + 150), pa: up ? bl + 66 : pa, pb: phone && !up ? bl + 20 + pb : pb, up }; });
        const over = Math.max(0, ...pads.map((p) => p.need)) - open_; if (over <= 0) break;
        const slim = phone && vh < 700 ? 20 : 24; if (strip > slim) strip = Math.max(slim, strip - Math.ceil(over / (m - 1))); else if (ts > (phone ? 24 : 28)) ts *= 0.94; else { H += Math.ceil(over); }
      }
      pic.style.height = `${H}px`; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const fs = { "is-phone": 19, "is-xl": 31, "is-l": 27, "is-m": 23, "is-s": 21 }[size_.split(" ")[0]], lh = rows[0].el.offsetHeight, hh = (H - top - ax - gw * (m - 2) - gb) / m;
      pic.style.setProperty("--hit", `${Math.min(0, Math.round((lh - hh) / 2))}px`);
      Q = { W, H, vh, dpr, phone, slim: slim_, left, right, x0, ax, top, gw, gb, gs, strip, open: open_, pads, fig, lab: lab0, pad, fs, cap, end: right - lab0 - pad, kc: 88, ss: (phone ? 15 : clamp(strip * 0.53, 15, 19)) / 28, lh };
      wide = {}; rows.forEach((r) => { r.key = null; r.nw = r.sb.offsetWidth; r.dw = Math.max(r.nw, phone ? 0 : r.sd.offsetWidth); });
      tagged(); lay();
      if (first !== true && !raf) { calm = true; paint(); }
      wake();
    }
    /* the words of each event, in its band, close to the line: month and title, the month alone where there is no room */
    function tagged() {
      const bh = (Q.H - Q.top - Q.ax - Q.gw * (rows.length - 2) - Q.gb) / rows.length, s = (Q.end - Q.x0) / N, edge = Q.phone ? 10 : Q.left, gap = Q.phone ? 7 : 14;
      const bright = (r, a, b) => r.cells.some((c) => c.q > 0.86 && Q.x0 + c.b * s > a + 2 && Q.x0 + c.a * s < b - 2);                    // white words never stand on full orange
      const fit = (g, x, left, only, r) => { g.classList.toggle("is-m", only); g.style.maxWidth = `${Math.floor(Math.max(0, Math.min(x - left, 520)))}px`; const w = g.offsetWidth, hh = g.offsetHeight; return g.firstChild.offsetWidth <= x - left && g.scrollWidth <= w + 1 && hh <= Math.min(46, bh - 4) && !bright(r, x - w, x) ? { x: x - w, y: (bh - hh) / 2, r: x, w } : null; };
      tags.forEach((g, k) => {
        if (loop && k === n - 1) { g.style.maxWidth = `${Q.lab}px`; g.classList.toggle("is-m", Q.phone); g.at = { x: Q.end + Q.pad, y: -(g.offsetHeight + (Q.phone ? 4 : 10)), w: g.offsetWidth, r: -1e4 }; return; }   // this week, over the names, where the line ends
        const x = Q.x0 + st[k].x * s - gap; g.firstChild.textContent = when(st[k]); g.at = (Q.phone ? null : fit(g, x, edge, false, rows[st[k].r])) || fit(g, x, edge, true, rows[st[k].r]);
        if (!g.at && st[k].when !== undefined) { g.firstChild.textContent = when(st[k]).slice(0, 3); g.at = fit(g, x, edge - 4, true, rows[st[k].r]); }
      });
      if (wave) { const k = st.findIndex((x) => x.r === also.r.i), x = Q.x0 + also.d * s - gap; wave.at = Q.phone ? null : fit(wave, x, Q.x0 + st[k].x * s + 40, false, also.r); }
    }

    /* where things are now, from the springs */
    let sc = 1, xa = 0; const X = (d) => xa + d * sc;
    function lay() {
      const o = O.x, m = rows.length, y0 = mix(0, Q.top, o); let sum = 0, gaps = 0;
      for (let i = 0; i < m - 1; i++) gaps += GAP(i);
      const each = (Q.H - Q.ax - Q.top - Q.gw * (m - 2) - Q.gb) / m, free = Q.H - Q.ax - y0 - gaps;
      rows.forEach((r) => { r.h = mix(Q.strip + (Q.open - Q.strip) * r.w.x, each, o); sum += r.h; }); let y = y0;
      rows.forEach((r, i) => { r.h *= free / sum; r.y = y; y += r.h + (i < m - 1 ? GAP(i) : 0); r.f = clamp(r.w.x * (1 - o), 0, 1); });
      const d = clamp(AX.x, 1, N), s1 = (nowS(d) - Q.x0) / Math.max(d, n ? st[0].T * 0.7 : 1); sc = Math.exp(mix(Math.log(s1), Math.log((Q.end - Q.x0) / N), o)); xa = Q.x0;
    }
    /* the level of a series on a day, and its height in its band */
    const lev = (p, t, line) => { const i = Math.max(0, upTo(p, t)); if (!line || i >= p.length - 1) return p[i][1]; return mix(p[i][1], p[i + 1][1], clamp((t - p[i][0]) / (p[i + 1][0] - p[i][0]), 0, 1)); }, val = (r, t) => lev(r.pl, t, r.kind === "line");
    function scale(r) {
      const T = clamp(r.T.x, 0, N), i = Math.floor(T), g = (a) => mix(a[i], a[Math.min(N, i + 1)], T - i), full = r.hi[N] - r.lo[N]; let lo = g(r.lo), hi = g(r.hi);
      if (hi - lo < full * 0.3) hi = lo + full * 0.3; if (!r.zero) { const f = r.bank ? Math.min(0.42, (Q.phone ? 27 : 36) / Math.max(1, r.h - r.pa.x - r.pb.x)) : 0.12; lo -= ((hi - lo) * f) / (1 - f); } r.gl = lo; r.gh = hi; if (r.kind !== "line") { lo = r.sl.x; hi = r.sh.x; }
      r.y1 = r.y + r.pa.x; r.y2 = r.y + r.h - r.pb.x; r.kk = (r.y2 - r.y1) / (hi - lo || 1); r.v0 = lo;
    }
    const Y = (r, v) => r.y2 - (v - r.v0) * r.kk;
    const mark = (r, t) => (r.bank ? Y(r, lev(r.bank.pl, t)) : Y(r, val(r, t - (r.kind === "line" ? 0 : 0.5))));

    /* ---------------------------------------------------------------- the white line, as a path in the order of the story. A fall counts as 75 days
       to the level of its theme and 75 more to the gap below; a run counts its days. `ln` runs along it, after its goal */
    const FALL = 75, RISE_ = 150;
    function path() {
      const o = O.x, P = [], rail = (i) => rows[i].y + rows[i].h + GAP(Math.min(i, rows.length - 2)) / 2, xn = X(AX.x), at0 = (k) => (k ? st[k].x : mix(st[0].m == null ? st[0].T : st[0].m, st[0].x, 1 - rows[st[0].r].f)), vx = (k) => { const a = X(at0(k)), c = (1 - ease(0, 9, AX.x - st[k].T)) * (1 - o); return mix(a, Math.max(a, X(Math.min(st[k].T, AX.x))), c); };
      let s = 0; const put = (p) => { p.s = s; s += p.u; P.push(p); };
      for (let k = 0; k < n; k++) {
        const r = rows[st[k].r]; st[k].s = s;
        if (loop && k === n - 1) { const xr = X(N) + mix(0, Q.phone ? 6 : 10, o), a = rail(st[k - 1].r), g = tags[k]; put({ k, u: 10, x0: X(N), y0: a, x1: xr, y1: a, back: 1 }); put({ k, u: RISE_, x0: xr, y0: a, x1: xr, y1: mix(mark(r, N), rows[0].y + (g.at ? g.at.y : 0) + 11, o), back: 1 }); break; }
        const x = vx(k), a = k ? rail(st[k - 1].r) : r.y, b = rail(st[k].r), l = mix(((k ? a : r.y) + b) / 2, mark(r, r.bank ? st[k].T : clamp(AX.x, 1, st[k].T)), r.w.x * (1 - o)), nx = st[k + 1], end = nx && !(loop && k + 1 === n - 1) ? nx : null;
        put({ k, u: FALL, x0: x, y0: k ? a : mix(a, l, r.f * ease(0, 9, AX.x - st[k].T)), x1: x, y1: l }); put({ k, u: FALL, x0: x, y0: l, x1: x, y1: b, gap: r.pb.x > 40 ? r : null });
        put({ k, u: Math.max(1, (end ? end.T : N) - st[k].x), x0: x, y0: b, x1: end ? Math.max(x, o > 0.5 || AX.x > end.T ? vx(k + 1) : X(end.T)) : X(N), y1: b });
      }
      P.all = s; P.xn = xn; return P;
    }
    function goal(P) {
      if (!n) return 0;
      const wall = fold > 0.5; let s = 0;
      for (let k = 0; k < n; k++) {
        const me = rows[st[k].r].T.x, T = wall ? st[k].x : st[k].T;
        if (me < T - 0.6) return s; if (loop && k === n - 1) return P.all; s += FALL; if (!wall && me < T + 0.9) return s; s += FALL;
        const nx = k + 1 < n && !(loop && k + 1 === n - 1) ? st[k + 1] : null, len = (nx ? nx.T : N) - st[k].x, r = clamp(AX.x - st[k].x, 0, len); if (r < len - 0.5 && !(wall && nx && AX.x >= nx.x)) return s + r; s += len;
      }
      return s;
    }

    /* ---------------------------------------------------------------- one frame */
    function step(dt) {
      let far = 0; const see = (x) => { far = Math.max(far, x); }, stage = fold < 0.5;
      rows.forEach((r, i) => {
        see(spring(r.T, L, mode === "in" ? 17 - i * 1.1 : tw ? 24 - i * 1.4 : 30 - i * 2, dt) * 0.6);
        see(spring(r.w, r.gw, 7.6, dt) * 4); see(spring(r.pa, r.ga, 8, dt) * 0.4); see(spring(r.pb, r.gb, 8, dt) * 0.4);
        if (r.month) r.cells.forEach((c) => { if (c.v != null) see(spring(c.g, r.T.x >= c.b - 1.5 ? 1 : 0, 13, dt) * 2); }); if (r.bars) r.bars.forEach((c, j) => { const up = r.gw && r.T.x >= c.b - 1.5; see(spring(c.g, up ? 1 : 0, up ? 9 - j : 13, dt) * 2); });
        if (r.gl != null && r.kind !== "line") { if (r.f < 0.03) { r.sl.x = r.gl; r.sh.x = r.gh; r.sl.v = r.sh.v = 0; } else { const u = r.hi[N] - r.lo[N] || 1; see((spring(r.sl, r.gl, 14, dt) / u) * 4); see((spring(r.sh, r.gh, 14, dt) / u) * 4); } }
      });
      see(spring(AX, L, mode === "in" ? 17 : tw ? 24 : 30, dt) * 0.6); see(spring(O, fold, fold > O.x ? 9 : 7.6, dt) * 6); see(spring(F, mode === "in" ? 0.4 : 0, 9, dt) * 4);
      see(spring(HV, hot >= 0 && !tw ? 1 : 0, 13, dt) * 4); if (HV.x < 0.02) { RD.x = hot >= 0 ? hot : L; RD.v = 0; } else if (hot >= 0) see(spring(RD, hot, 26, dt) * 0.6);
      if (VL.x !== VL.to) { VL.x = VL.to > VL.x ? Math.min(VL.to, VL.x + dt / 0.2) : Math.max(VL.to, VL.x - dt / 0.17); see(1); }
      { const to = tw ? 0 : 1; if (NT.x !== to) { NT.x = to ? Math.min(1, NT.x + dt / 0.24) : Math.max(0, NT.x - dt / 0.12); see(1); } }            // the values on the chart come once time has come to rest
      return far;
    }
    const tops = (r, k) => { const b = r.y2; return b - (b - Y(r, k.v)) * easeO(clamp(k.g.x, 0, 1)); };
    function paint(dt) {
      const { W, H, dpr } = Q, c = cx, o = O.x, R = (v) => Math.round(v * dpr) / dpr;
      lay(); rows.forEach(scale);
      const P = path(), g = goal(P); if (dt == null || still()) { ln.x = g; ln.v = 0; } else spring(ln, g, ln.x > g + 8 ? 36 : mode === "in" ? 15 : 11, dt); const lag = Math.abs(g - ln.x);
      if (cv.$a !== VL.x) { cv.$a = VL.x; cv.style.opacity = VL.x.toFixed(3); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H);
      c.save(); c.beginPath(); c.rect(0, 0, W, H - Q.ax + 2); c.clip();
      const rect = (x0, x1, y, y2, col, a) => { x0 = R(x0); x1 = R(x1); y = R(y); y2 = R(y2); if (x1 <= x0 || y2 <= y || a <= 0.003) return; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fillRect(x0, y, x1 - x0, y2 - y); };
      const rd = HV.x > 0.01 ? RD.x : null, LW = Q.lab + 2 * Q.pad - (Q.phone ? 6 : 8), inn = Q.phone ? 10 : 13;
      rows.forEach((r) => {
        const T = r.T.x, xt = X(T), f = r.f, v = r.T.v * sc, run = f < 0.004 ? clamp(Math.abs(v) * 0.17 - 6, 0, 300) * mix(0.5, 1, o) : 0, lx = r.x == null ? Infinity : r.x, y = r.y, y2 = r.y + r.h, sweepX = light && r.ls != null && light.x > r.ls ? X(lx) + (light.x - r.ls) * light.k : null;
        if (r.bars && f >= 0.004) {                                                         // its strip goes out as the bars of the quarters grow
          const a = 1 - ease(0, 0.5, f); r.cells.forEach((k) => { if (k.a < T) rect(X(k.a), Math.min(X(k.b), xt), y, y2, ink(k.q), a); });
          r.bars.forEach((b, i) => { const u = easeO(clamp(b.g.x, 0, 1)) * ease(0.1, 0.6, f), e = X(b.b) - (i === r.bars.length - 1 || r.bars[i + 1].b > T ? inn : 4) * f; if (u > 0) rect(X(b.a) + (i ? 4 * f : 0), Math.min(e, xt), r.y2 - (r.y2 - Y(r, b.v)) * u, r.y2, b.p < 0 ? OR : ink(0.8), 1); });
          return;
        }
        for (const k of r.cells) {
          const x0 = X(k.a), x1 = X(k.b);
          if (k.q == null) { if (k.gone && T > k.b + 20) rect(x0, x1, mix((y + y2) / 2, r.y2, f) - 0.5, mix((y + y2) / 2, r.y2, f) + 0.5, "rgb(255,255,255)", 0.34); if (x1 > xt && o > 0.5) rect(Math.max(x0, xt) + LW, Math.min(x1 + LW, Q.right), y, y2, gray(0.05), F.x); continue; }
          if (x0 < xt) {
            const e = Math.min(k.b, T), xe = Math.min(x1, xt), up = r.month ? easeO(clamp(k.g.x, 0, 1)) : run && v > 0 ? easeO(clamp((xt - x0) / run, 0, 1)) : 1, pale = f < 0.004 && up < 1 ? (1 - up) ** 1.4 * 0.5 * (0.25 + 0.75 * k.q) : 0;
            if (f < 0.004) { const yy = y2 - (y2 - y) * up; rect(x0, xe, yy, y2, ink(k.q), 1); if (pale) rect(x0, xe, yy, y2, PAPER, pale); if (sweepX != null && k.a >= lx - 20) { const m = 1 - Math.abs((x0 + x1) / 2 - sweepX) / 110; if (m > 0) rect(x0, xe, y, y2, PAPER, m * m * 0.42); } }
            else if (r.month) {                                                              // a month stands once it is counted: its block and its line share one top
              const tt = tops(r, k), z = Y(r, 0), last_ = !r.cells.some((q) => q.v != null && q.a > k.a && T >= q.b - 1.5), p = r.kind === "bars" ? 2.5 * f : 0, top_ = r.kind === "bars" ? z - (z - Y(r, k.v)) * up : tt, a_ = mix(y, Math.min(top_, z), f), b_ = mix(y2, Math.max(top_, z, r.kind === "bars" ? z + 1.5 : 0), f), mid = (1 - up) * (1 - f) * r.h;
              if (up > 0.01) rect(x0 + p, r.kind === "bars" ? Math.min(xe, X(k.b)) - (last_ ? inn * f : p) : xe, a_ + mid, b_, hot_(k.q, f), 1);
            } else {                                                                          // the stripes sink to the line; what is not on zero keeps a light fill only
              const bot = mix(y2, r.y2, r.pb.x > 40 ? ease(0, 0.7, f) : f), tp = (t) => bot - (bot - mix(y, Y(r, val(r, t)), f)), a0 = R(x0), a1 = R(xe); if (a1 <= a0) continue;
              c.globalAlpha = r.zero ? 1 : mix(1, 0.2, ease(0.2, 0.9, f)); c.fillStyle = hot_(k.q, f); c.beginPath(); c.moveTo(a0, R(bot)); c.lineTo(a0, tp(k.a));
              for (let i = Math.max(0, upTo(r.pl, k.a)) + 1; i < r.pl.length && r.pl[i][0] < e; i++) { const x = X(r.pl[i][0]); if (r.kind === "step") c.lineTo(x, tp(r.pl[i][0] - 0.01)); c.lineTo(x, tp(r.pl[i][0])); }
              c.lineTo(a1, tp(e - (r.kind === "step" ? 0.01 : 0))); c.lineTo(a1, R(bot)); c.closePath(); c.fill();
            }
          }
          if (x1 > xt && o > 0.5 && F.x > 0.003) rect(Math.max(x0, xt) + LW, Math.min(x1 + LW, Q.right), y, y2, gray(k.q), F.x);       // the opening: an empty year ahead
        }
        if (f > 0.02 && r.kind !== "bars") curve(r, T, xt, f, y);
      });
      if (rd != null) dimmed(rd, P, rect, o);
      const head = thread(P, rect);
      c.restore();
      const op = rows.reduce((m, r) => (r.w.x > m.w.x ? r : m), rows[0]); if (op.f > 0.86) notes(op, rect);
      if (head) ring(head, P);
      figures(rd); months(P); place(P);
      return lag;
    }
    /* its line, over its own stripes; and the rate of the central bank over the yield, in white */
    function curve(r, T, xt, f, y) {
      const c = cx; c.lineJoin = "round"; c.lineCap = "butt"; c.strokeStyle = OR; c.globalAlpha = f; c.lineWidth = (Q.phone ? 2.5 : 3.5) * f; c.beginPath(); let on_ = false; const to = (x, yy) => { if (on_) c.lineTo(x, yy); else c.moveTo(x, yy); on_ = true; };
      if (r.month) { let was = null; r.cells.forEach((k) => { if (k.v == null || k.g.x < 0.02 || X(k.a) > xt) { if (k.gone) on_ = false; return; } const yy = mix(y, tops(r, k), f) + (1 - easeO(clamp(k.g.x, 0, 1))) * (1 - f) * r.h, a = X(k.a), b = Math.min(X(k.b), xt); to(a, yy); to(b, yy); was = yy; }); if (was != null) c.stroke(); return; }
      const T1 = Math.min(T, N) - (r.kind === "step" ? 0.01 : 0), draw = (p, st_, w) => { on_ = false; c.beginPath(); for (let i = 0; i < p.length && p[i][0] <= T1; i++) { const x = X(p[i][0]); if (st_ && i) to(x, mix(y, Y(r, p[i - 1][1]), f)); to(x, mix(y, Y(r, p[i][1]), f)); } if (!on_) return; to(X(T1), mix(y, Y(r, lev(p, T1, !st_)), f)); c.lineWidth = w; c.stroke(); };
      draw(r.pl, r.kind === "step", (Q.phone ? 2.5 : 3.5) * f); if (r.bank) { c.strokeStyle = PAPER; c.globalAlpha = f * ease(0.5, 0.95, f); draw(r.bank.pl, true, Q.phone ? 2.25 : 3); }
    }
    /* the day under the pointer: a hair line, what came after it steps back. It never runs through words */
    function dimmed(rd, P, rect, o) {
      const x = X(rd), wall = o > 0.5; rect(x, wall ? X(N) + 1 : P.xn + 2, wall ? Q.top : 0, Q.H - Q.ax, GROUND, 0.55 * HV.x);
      rows.forEach((r) => { const g = wall ? [...tags, wave].find((t) => t && t.on && t.at && (t === wave ? also.r === r : rows[st[tags.indexOf(t)].r] === r) && x > t.at.x - 6 && x < t.at.x + t.at.w + 6) : null; if (g || (!wall && r.w.x < 0.5 && x > r.nx - 6 && x < r.nx + r.nw * Q.ss + 6)) return; rect(x - 0.5, x + 0.5, !wall && r.w.x > 0.5 ? level(r, rd) - 14 : r.y - 3, r.w.x > 0.5 ? r.y2 + 3 : r.y + r.h + 3, PAPER, 0.75 * HV.x); });
      const r = open(); if (!wall && r && r.kind === "line") { const y = Y(r, val(r, rd)); disc(x, y, 6 * HV.x, GROUND); disc(x, y, 3.75 * HV.x, PAPER); }
    }
    const level = (r, d) => { if (r.kind === "line") return Y(r, val(r, d)); if (r.bars) return Y(r, (r.bars.find((k) => d < k.b) || r.bars[0]).v); const c = r.cells.find((k) => d < k.b); return c && c.v != null ? Math.min(Y(r, c.v), Y(r, 0)) : Y(r, 0); };
    const disc = (x, y, r, col, a = 1) => { cx.globalAlpha = a; cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, Math.max(0, r), 0, 7); cx.fill(); };
    /* a few quiet values on the open chart, each a real reading: the first, the high, round levels where the scale does not start at zero */
    function notes(r, rect) {
      const c = cx, a = ease(0.86, 1, r.f) * VL.x * NT.x, T = Math.min(r.T.x + 0.05, N), xn = X(T), fs = Q.phone ? 13 : 14, taken = []; c.font = `400 ${fs}px ${SANS}`; c.textBaseline = "alphabetic";
      const label = (t, x, y, al = "center", col = GRAY, must) => { const w = c.measureText(t).width, x0 = clamp(al === "center" ? x - w / 2 : al === "right" ? x - w : x, Q.phone ? 6 : Q.left, xn - w - 12), b = [x0 - 8, x0 + w + 8, y - fs - 2, y + 5]; if (x0 + w > xn - 10 || x0 < Math.min(Q.left, 6) || taken.some((q) => b[0] < q[1] && b[1] > q[0] && b[2] < q[3] && b[3] > q[2])) { if (!must) return false; } taken.push(b); const t_ = tip.at, near_ = t_ && b[0] < t_[1] && b[1] > t_[0] && b[2] < t_[3] && b[3] > t_[2]; c.globalAlpha = a * (near_ ? 1 - HV.x : 1); c.fillStyle = col; c.textAlign = "left"; c.fillText(t, x0, y); return x0; };
      const crest = (x0, x1) => { let m = Infinity; for (let x = x0; x <= x1; x += 3) { const t = (x - xa) / sc; if (t >= 0 && t <= T) m = Math.min(m, Y(r, val(r, t))); } return m; }, clear = (x0, x1, y0, y1) => { for (let x = x0; x <= x1; x += 3) { const t = (x - xa) / sc; if (t < 0 || t > T) continue; const y = Y(r, val(r, t)); if (y > y0 && y < y1) return false; if (r.bank) { const z = Y(r, lev(r.bank.pl, t)); if (z > y0 && z < y1) return false; } } return true; };
      if (r.kind === "line") {
        let k = 0; for (let i = 1; i < r.pl.length && r.pl[i][0] <= T; i++) if (r.pl[i][1] > r.pl[k][1]) k = i;
        const [th, vh_] = r.pl[k], first = r.pl.find((p) => p[0] > 0) || r.pl[0], day = (t, fmt = FD) => fmt.format(dt_(Math.max(0, t - 1))), f2 = (v) => (r.g.base ? v.toFixed(0) : r.g.f2(v)), D_ = Q.phone ? FS : FD;
        if (!r.zero) {
          const lo = r.v0, hi = lo + (r.y2 - r.y1) / r.kk, sp = [0.25, 0.5, 1, 2, 5].find((s) => (hi - lo) / s < 3.4) || 10; for (let v = Math.ceil((lo + (hi - lo) * 0.06) / sp) * sp; v < hi - (hi - lo) * 0.06; v += sp) { const yy = Y(r, v); c.globalAlpha = 1; rect(Q.x0, xn - 12, yy - 0.5, yy + 0.5, "rgb(255,255,255)", 0.16 * a); const t = r.g.f2(v).replace(/\.?0+%/, "%"), w = c.measureText(t).width, y = [yy - 6, yy + fs + 3].find((q) => clear(Q.left - 6, Q.left + w + 6, q - fs - 4, q + 6)); if (y) label(t, Q.left, y, "left"); }
          if (r.bank) { const p = r.bank.pl, e = lev(p, Math.max(0, T - 1.5)), x = X(p[0][0]) + (Q.phone ? 6 : 0); label(`${r.bank.name} rate, ${r.g.f2(e)}`, Math.max(x, Q.left), Y(r, e) + fs + 8, "left", "rgb(238,237,233)"); }
          const t = `${Q.phone ? "10-year yield" : "US 10-year yield"}, ${r.g.f2(val(r, T))}`, w = c.measureText(t).width; if (r.bank) label(t, xn - 14, crest(xn - 26 - w, xn - 8) - 9, "right", OR);
          return;
        }
        if (xn - X(th) > (Q.phone ? 60 : 110)) label(`${f2(vh_)}, ${day(th, D_)}`, X(th), Y(r, vh_) - 9); else taken.push([xn - 60, xn, 0, r.y1 + 8]);
        const v0 = r.g.base ? "100" : f2(first[1]), x = Math.max(Q.left, X(first[0]) + (Q.x0 ? 0 : 6)), wall = K > 0 && st[0].r === r.i ? X(st[0].T) - 14 : xn; for (const t of [`${v0}, ${r.g.base ? D_.format(dt_(0)) : day(first[0], D_)}`, v0]) { const w = c.measureText(t).width; if (x + w < wall && crest(x, x) - crest(x - 4, x + w + 6) < (t === v0 ? 30 : 44)) { label(t, x, crest(x - 4, x + w + 6) - 10, "left"); break; } }
        if (also && also.r === r && T > also.at && !Q.phone) { const t1 = `${f2(also.v)}, ${D_.format(dt_(also.at - 1))}`, t2 = `${also.date}: ${also.title}`, w2 = c.measureText(t2).width; if (Y(r, also.v) - 9 > r.y1 - 26) { const y = Y(r, also.v) - 9; if (w2 < xn - X(th) - 90 && label(t2, X(also.at), y) !== false) return; label(t1, X(also.at), y); } }
        return;
      }
      const on_ = (r.bars || r.cells).filter((k) => k.v != null && k.b <= T + 1 && k.g.x > 0.9), few = on_.length < 7, hi = on_.reduce((m, k) => (k.v > m.v ? k : m), on_[0]), lo = on_.reduce((m, k) => (k.v < m.v ? k : m), on_[0]);
      on_.forEach((k, i) => { const end = i === on_.length - 1; if (r.kind === "step" ? end || !(few || i === 0 || k === hi) : !(r.bars || k === hi || k === lo || end)) return; const y = Y(r, k.v), t = k.t || r.at(k.b - 1)[0], x = (X(k.a) + X(k.b) - (end ? 10 : 0)) / 2; if (c.measureText(t).width > X(k.b) - X(k.a) + (few || Q.phone ? -4 : 30) && !(k === lo || end)) return; label(t, x, k.v < 0 ? Math.max(y, Y(r, 0) + 2) + fs + 5 : y - 8, "center", end ? "rgb(238,237,233)" : GRAY); });
    }
    function thread(P, rect) {
      const o = O.x, w = Q.phone ? 2.25 : mix(2.5, 3, o); let head = null;
      for (const casing of [true, false]) for (const p of P) {
        const u = clamp((ln.x - p.s) / p.u, 0, 1); if (u <= 0 || (!p.back && p.x0 > P.xn + 1.5)) break;                             // nothing of the line ahead of the present
        const x = mix(p.x0, p.x1, u), y = mix(p.y0, p.y1, u), t = p.back && p.x0 === p.x1 ? mix(w, Q.phone ? 1.5 : 2, o) : w, e = casing ? t / 2 + 1.5 : t / 2, col = casing ? GROUND : PAPER; if (casing && p.back) continue;
        if (p.x0 === p.x1) {
          const top_ = Math.min(p.y0, y) - (casing || u < 0.02 ? 0 : t / 2), low = Math.max(p.y0, y) + (casing ? 0 : t / 2), cut1 = p.gap ? Math.max(top_, p.gap.y2) : low;
          rect(x - e, x + e, top_, Math.min(low, cut1), col, 1); rect(x - e, x + e, cut1, low, col, 1 - ease(0, 0.4, p.gap ? p.gap.f : 0));                      // it passes behind a step's words
        } else rect(p.x0 - t / 2, p.back ? x + t / 2 : Math.min(x, P.xn), y - e, y + e, col, 1);
        head = { x: p.back ? x : Math.min(x, P.xn), y, p, u, a: p.gap && y > p.gap.y2 + 8 ? 1 - ease(0, 0.4, p.gap.f) : 1 };
      }
      if (light && light.x > 0) for (const p of P) {                                           // light down the staircase, once
        const a = clamp((light.x - 70 - p.s) / p.u, 0, 1), b = clamp((light.x - p.s) / p.u, 0, 1); if (b <= a) continue;
        const x0 = mix(p.x0, p.x1, a), x1 = mix(p.x0, p.x1, b), y0 = mix(p.y0, p.y1, a), y1 = mix(p.y0, p.y1, b), e = w / 2 + 1.5; rect(Math.min(x0, x1) - e, Math.max(x0, x1) + e, Math.min(y0, y1) - e, Math.max(y0, y1) + e, "rgb(255,255,255)", 1);
      }
      return head;
    }
    /* the ring is the head of the line: at a step it stands on the chart, today it stands beside what happened this week */
    function ring(t, P) {
      const o = O.x, big_ = Q.phone ? 7 : 9, done = t.p.back && t.u > 0.985, r = mix(big_, 5, o) * t.a, on_ = 1 - ease(0.3, 0.8, o), r_ = open(); if (r < 0.5) return; cx.globalAlpha = 1;
      if (r_ && on_ > 0.4) {                                                                 // where the story began, on its own curve; the yield beside the rate
        const a = r_.f * on_, first = st[0], xf = P[0].x0; if (r_ === rows[first.r] && K > 0 && AX.x > first.T + 9 && a > 0.02) { disc(xf, P[0].y0, 6, GROUND, a); disc(xf, P[0].y0, 4, PAPER, a); }
        if (r_.kind === "line") { const x = X(r_.T.x), y = Y(r_, val(r_, r_.T.x)), b = ease(14, 30, Math.hypot(x - t.x, y - t.y)) * a; if (b > 0.02) { disc(x, y, 6, GROUND, b); disc(x, y, 4, r_.bank ? OR : PAPER, b); } }
      }
      if (on_ > 0.01) { disc(t.x, t.y, r + 2.5, GROUND, on_); disc(t.x, t.y, r, OR, on_); disc(t.x, t.y, r * 0.42, PAPER, on_); }
      if (on_ < 0.99) { const a = 1 - on_; if (t.p.back) { disc(t.x, t.y, r, PAPER, a); if (done) disc(t.x, t.y, r - 2.25, GROUND, a); } else if (t.p.s + t.p.u * t.u < P.all - 1) disc(t.x, t.y, r, PAPER, a * ease(2, 40, Math.abs(ln.v))); }
    }
    const nowX = (P) => { const w = now.w_ || 60, s = st[K]; return mix(s && s.own && !Q.phone && mode !== "hand" ? P.xn + 28 : clamp(P.xn - w / 2, Q.left, Q.right - w), P.xn + Q.pad, O.x); };
    function months(P) {
      const c = cx, o = O.x, base = Q.H - (Q.phone ? 7 : 8), xn = P.xn, nx = nowX(P), nw = now.w_ || 60; c.font = `400 ${Q.phone ? 13 : 14}px ${SANS}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = GRAY; const each = sc * 30.4, by = each < 25 ? 3 : each < (Q.phone ? 30 : 36) ? 2 : 1;
      for (let m = 0; m < 12 && monthAt(m) < N; m++) {
        const a = monthAt(m), b = Math.min(N, monthAt(m + 1)), x = X((a + b) / 2), hw = Q.phone ? 13 : 16; if (m % by) continue;
        const far = o > 0.5 ? xn - x - hw : Math.max(nx - 8 - x - hw, x - hw - nx - nw - 8), ahead_ = o < 0.5 && x - 4 > xn; let al = ahead_ ? 0 : clamp(far / 10 + (o > 0.5 ? 1 : 0), 0, 1); if (calm) al = al >= 0.6 ? 1 : 0;
        if (al > 0 && x - hw > (Q.phone ? 4 : Q.x0 ? Q.x0 - 4 : 0)) { c.globalAlpha = al * VL.x; c.fillText(FMS.format(dt_(a)), x, base); } else if (x > xn && o > 0.5) { const s = F.x * 1.2, LW = Q.lab + 2 * Q.pad - 8; if (s > 0.01 && x + LW + hw < Q.right) { c.globalAlpha = Math.min(0.6, s) * clamp((x - hw - xn) / 12 + 1, 0, 1); c.fillText(FMS.format(dt_(a)), x + LW, base); } }
      }
      c.globalAlpha = 1;
    }
    /* the figures step through real readings only. Under the pointer the stage keeps its figure with its headline: only the strips are read */
    const dayOf = (T) => clamp(Math.floor(T - 0.01), 0, last), put = (el, x) => { if (el.textContent !== x) el.textContent = x; };
    function figures(rd) {
      const stage = O.x < 0.5;
      rows.forEach((r) => {
        const big_ = stage && r.w.x > 0.3, d = dayOf(rd != null && !(stage && r.gw) ? RD.x : r.T.x), miss = !stage && rd != null && rows[hrow] === r && r.cells.find((k) => RD.x < k.b && k.gone && RD.x >= k.a), key = `${d}${big_ ? "b" : ""}${miss ? "m" : ""}${r.bank ? r.bank.name : ""}`; if (key === r.key) return; r.key = key;
        const a = r.at(d), f = r.bank ? r.bank.at(d) : a.slice(3), v = big_ ? f[0] : miss ? "" : a[0]; put(r.vt, v); put(r.d, miss ? `No figure for ${miss.m}` : a[1]); put(r.k, a[2]); put(r.c1, f[1]); put(r.c2, f[2]); r.vw = widthOf(v); r.kw = null;
      });
      const s = st[K], wall = fold > 0.5, d = dayOf(wall && rd != null ? RD.x : AX.x), w = !wall && s && s.own && mode !== "hand" ? `Reported ${FD.format(T0(s.date))}` : (Q.phone && wall ? FS : FD).format(dt_(d)); if (now.textContent !== w) { now.textContent = w; now.w_ = now.offsetWidth; }
    }
    /* names, figures and words, where the springs have them */
    const set = (el, k, v) => { if (el[`$${k}`] !== v) { el[`$${k}`] = v; el.style[k] = v; } };
    function place(P) {
      const o = O.x, vl = VL.x, px = (v) => (calm ? Math.round(v) : v.toFixed(2)), move = (el, x, y, s) => set(el, "transform", `translate3d(${px(x)}px,${px(y)}px,0)${s == null ? "" : ` scale(${s.toFixed(4)})`}`), show = (el, a) => { a *= vl; set(el, "opacity", a < 0.004 ? "0" : a.toFixed(3)); set(el, "visibility", a < 0.004 ? "hidden" : "visible"); };
      const rest = ease(Q.phone ? 0.92 : 0.72, 1, o), gone = 1 - ease(0.02, 0.4, o), ph = Q.phone;
      rows.forEach((r) => {
        const xt = X(r.T.x), w = clamp(r.w.x, 0, 1), y0 = r.y + r.h / 2 - Q.lh / 2, on_ = w > 0.5 && o < 0.5;
        move(r.el, xt + Q.pad, y0); show(r.el, rest);
        /* a strip's name steps to the right of the white line where that would run through it; the open band's name comes once it stands over the chart */
        const ns = ph ? mix(15 / 28, 20 / 28, w) : mix(Q.ss, 1, w), in_ = Q.x0 ? 12 * (1 - w) : 0; let nx = Q.left + in_; if (w < 0.1 && o < 0.5) for (const p of P) if (p.x0 === p.x1 && ln.x > p.s && Math.min(p.y0, p.y1) < r.y + r.h - 2 && Math.max(p.y0, p.y1) > r.y + 2 && p.x0 > nx - 10 && p.x0 < nx + r.nw * Q.ss + 12) nx = p.x0 + 12; r.nx = nx;
        move(r.sn, nx, r.y + mix((r.h - 31 * ns) / 2, ph ? 5 : 8, w)); set(r.sb, "transform", `scale(${ns.toFixed(4)})`); /* over a bright stripe its letters turn to ink, exactly as far as the stripe goes */
        let k0 = 0, k1 = 0; if (w < 0.1 && o < 0.5) { const z = r.nw * ns; for (const c of r.cells) { if (c.q > 0.76 && c.a < r.T.x) { const a = Math.max(0, X(c.a) - nx), b = Math.min(z, X(Math.min(c.b, r.T.x)) - nx); if (b > a) { if (k1 <= k0) k0 = a; k1 = b; } } else if (k1 > k0) break; } } set(r.sk, "clipPath", k1 > k0 ? `inset(0 ${((r.nw * ns - k1) / ns).toFixed(1)}px 0 ${(k0 / ns).toFixed(1)}px)` : "inset(0 100% 0 0)");
        show(r.sn, gone * Math.max(1 - ease(0.03, 0.16, w), ease(0.88, 0.99, w))); set(r.sd, "opacity", ph ? "0" : ease(0.92, 1, w).toFixed(3));
        /* the figure: at the right on the wall, small beside its strip, huge at the point */
        const vw = r.vw || 0, sr = Q.fs / 28, sw = mix(Q.ss, Q.fig / 28, w); let s, x, y, al = 1;
        if (ph) {
          const huge = w > 0.5, wall = huge && o > 0.6, u = huge ? (wall ? 1 : 0) : o;                // the huge figure has its own place under the chart: it goes out here and comes in there
          s = mix(huge ? Q.fig / 28 : Q.ss, sr, u); x = mix(huge ? Q.left : Q.right - vw * Q.ss, xt + Q.pad, u); y = mix(huge ? (r.up ? r.y + 34 : r.y + r.h - r.pb.x + (r.kind === "bars" && !r.bars ? 32 : 10)) : r.y + (r.h - 31 * Q.ss) / 2, y0 + 16, u);
          al = huge ? (wall ? ease(0.9, 0.99, o) : ease(0.84, 0.99, w) * (1 - ease(0.04, 0.3, o))) : 1 - ease(0.04, 0.28, w);
        } else { s = mix(sw, sr, o); x = mix(Math.max(xt, nx + mix(r.nw * Q.ss, r.dw, ease(0, 0.5, w)) - 4) + 28, xt + Q.pad + Q.lab - vw * sr, o); y = mix(r.y + mix((r.h - 31 * Q.ss) / 2, 0, w), y0 - 1, o); }
        r.vx = x; r.vy = y; r.vs = s; move(r.v, x, y, s); show(r.v, held === r && w > 0.12 ? 0 : al);
        const ca = ease(0.8, 1, w) * (1 - ease(0, 0.2, o)) * (held === r ? 0 : al); if (ca > 0.004) { if (Q.slim) move(r.c, x, y + 31 * s * 0.9575 + 4); else move(r.c, x + vw * s + 14, y + 31 * s * 0.83 - (ph ? 36 : 40)); } show(r.c, ca);
        const kx = (ph ? xt + 28 : x) + Q.kc, ka = ph ? 0 : gone * (1 - ease(0.02, 0.14, w)); if (ka > 0.004) { if (r.kw == null) r.kw = measure(r.k.textContent, `400 14px ${SANS}`); move(r.k, kx, r.y + r.h / 2 - 10); } show(r.k, kx + (r.kw || 0) <= Q.right + 1 ? ka : 0);
        if (r.on !== on_) { r.on = on_; r.v.classList.toggle("is-on", on_); r.sn.classList.toggle("is-on", on_); } const q = o < 0.5 && !on_; if (r.quiet !== q) { r.quiet = q; r.v.classList.toggle("is-strip", q); }
        const inW = o > 0.5; if (r.inW !== inW) { r.inW = inW; r.el.inert = !inW; r.sn.inert = inW; }
      });
      calls.forEach((c, k) => { if (k !== words.k && !c.out) return; const r = rows[st[k].r]; if (ph) move(c, Q.left, r.vy + Q.fig * 1.06 + 4); else move(c, mix(X(r.T.x) + 28, r.vx, 0.5), r.vy + 31 * r.vs * 0.9575 + (Q.slim ? 38 : 12)); });
      move(now, nowX(P), 0); show(now, 1);
      const x_ = HV.x > 0.01 ? X(RD.x) : null, seen_ = (g, r, from) => { const ok_ = !!g.at && o > 0.965 && fold > 0.5 && VL.to > 0.5 && ln.x > from && X(r.T.x) > g.at.r - 6; if (g.on !== ok_) { g.on = ok_; g.classList.toggle("is-on", ok_); } if (!g.at || o < 0.5) return; move(g, g.at.x, r.y + g.at.y); const dim = x_ != null && hot >= 0 && x_ < g.at.x && g.at.r > 0; if (g.dim !== dim) { g.dim = dim; g.classList.toggle("is-dim", dim); } };
      tags.forEach((g, k) => { const lp = loop && k === n - 1; seen_(g, lp ? rows[0] : rows[st[k].r], lp ? P.all - 14 : (st[k].s || 0) + 20); }); if (wave) seen_(wave, also.r, (st[0].s || 0) + 20);
      told(P, move, show);
    }
    /* what the pointer reads on the open chart: the value and its day, at the hair line */
    function told(P, move, show) {
      const r = O.x < 0.5 ? open() : null, t = HV.x < 0.02 || !r ? null : r.tip(clamp(Math.floor(RD.x), 0, last)); if (!t) { tip.at = null; show(tip, 0); return; }
      const key = t.join("|"); if (tip.key !== key) { tip.key = key; tip.replaceChildren(...[t[0] ? h("b", {}, t[0]) : null, t[0] ? " " : null, h("span", {}, t[1])].filter(Boolean)); tip.w_ = tip.offsetWidth; }
      const x = clamp(X(RD.x) - tip.w_ / 2, Q.left, P.xn - 14 - tip.w_), y = Math.max(r.y1 - 26, level(r, RD.x) - 40); tip.at = [x, x + tip.w_, y, y + 26]; move(tip, x, y); show(tip, HV.x);
    }

    /* ---------------------------------------------------------------- the clock: it runs while something moves, and stops */
    function frame(t) {
      raf = 0; if (!Q || !pic.isConnected) return;
      const dt = Math.min(0.05, Math.max(0.001, (t - t0) / 1000)); t0 = t;
      if (tw) { tw.el += dt * 1000; const u = clamp(tw.el / tw.dur, 0, 1); L = tw.a + (tw.b - tw.a) * tw.e(u); if (u >= 1) { const f = tw.end; tw = null; if (f) f(); } }
      if (light) { light.el += dt * 1000; const u = clamp(light.el / 1150, 0, 1); light.x = (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2) * light.to; if (u >= 1) light = null; }
      calm = false; const a = step(dt), b = paint(dt);
      if (held && !tw && Math.abs(AX.x - L) < 1.2 && held.w.x > 0.7) release();
      if (tw || light || a > 0.03 || b > 0.3) raf = requestAnimationFrame(frame); else rest_();
    }
    function rest_() { if (held) release(); rows.forEach((r) => { if (r.month) r.cells.forEach((c) => { c.g.x = L >= c.b - 1.5 ? 1 : 0; c.g.v = 0; }); if (r.bars) r.bars.forEach((c) => { c.g.x = r.gw && L >= c.b - 1.5 ? 1 : 0; c.g.v = 0; }); r.T.x = L; r.T.v = 0; r.w.x = r.gw; r.pa.x = r.ga; r.pb.x = r.gb; if (r.gl != null) { r.sl.x = r.gl; r.sh.x = r.gh; } }); AX.x = L; AX.v = 0; O.x = fold; O.v = 0; HV.x = hot >= 0 ? 1 : 0; calm = true; paint(0.001); if (mode === "rest" && fold > 0.5 && shine) { shine = false; shine_(); } }
    function wake() { if (raf || !Q || !seen) return; if (still()) { settle(); return; } t0 = performance.now() - 16; raf = requestAnimationFrame(frame); }
    /* after a long trip the huge figure does not flicker through the year: it comes in with its headline */
    function release() { const r = held; held = null; r.key = null; if (still()) return; r.vt.animate([{ transform: "translateY(108%)" }, { transform: "none" }], { duration: 760, easing: RISE, fill: "backwards" }); [r.c1, r.c2].forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 160 + i * 40, fill: "backwards" })); }
    /* no motion asked for: the same picture, at rest */
    function settle() { if (!Q) return; if (tw) { L = tw.b; const f = tw.end; tw = null; if (f) f(); } light = null; shine = false; held = null; VL.x = VL.to = NT.x = 1; O.x = fold; O.v = 0; rows.forEach((r) => { r.w.x = r.gw; r.pa.x = r.ga; r.pb.x = r.gb; }); for (let i = 0; i < 60; i++) step(0.05); rows.forEach((x) => { x.T.x = L; x.T.v = 0; }); AX.x = L; AX.v = 0; calm = true; paint(null); for (let i = 0; i < 30; i++) step(0.05); paint(null); }
    let shine = false; const shine_ = () => { if (!n || still()) return; rows.forEach((r) => { const k = st.findIndex((s) => s.r === r.i); r.ls = k < 0 ? null : st[k].s; }); light = { x: 0, el: 0, to: ln.x + 90, k: 3.4 }; wake(); };
    const travel = (to, dur, e = sweep, end) => { tw = { a: L, b: to, dur, e, el: 0, end }; if (still()) settle(); else wake(); };

    /* the words on show: a step's, or the big picture's (n); they leave the way the story goes. -1: none, while the hand is on its way */
    const opened = (k) => { const s = st[k], on_ = s ? s.r : -1; rows.forEach((r, i) => { r.gw = i === on_ ? 1 : 0; }); if (s && Q) { const r = rows[on_], p = Q.pads[k], bank = s.bank ? r.banks[s.bank] : null; if (r.bank !== bank) { r.bank = bank; r.key = null; bounds(r, N, bank); } r.ga = p.pa; r.gb = p.pb; r.up = p.up; if (r.w.x * (1 - O.x) < 0.04) { r.pa.x = p.pa; r.pb.x = p.pb; r.pa.v = r.pb.v = 0; if (r.bars) r.bars.forEach((b) => { b.g.x = b.g.v = 0; }); } if (O.x > 0.99) rows.forEach((x) => { x.w.x = x.gw; x.w.v = 0; }); } };
    const free = () => { if (skip) skip(); cut(); hot = hrow = -1; light = null; shine = false; tw = null; if (VL.to < 1 || VL.x < 1) VL.to = 1; };
    /* to a step, one move: the words leave, time runs, one band closes while the next opens, the line falls into it, its words rise */
    function go(k, slow) {
      const was = K, wall = fold > 0.5, T = k >= n ? N : st[k].T, days = Math.abs(T - L), dir = slow && k === 0 ? 1 : T < L - 0.5 ? -1 : T > L + 0.5 ? 1 : k < was ? -1 : 1; free(); K = k; mode = "rest"; live.textContent = st[k] ? `${when(st[k])}: ${st[k].title}` : D.headline;
      if (!Q || still()) { L = T; fold = k >= n ? 1 : 0; if (Q) opened(k); words.show(k, dir, 0); settle(); return; }
      const far = k < n && (days > 120 || T < L - 3), dur = clamp(560 + days * 2.6, 520, far ? 860 : 1080); held = far ? rows[st[k].r] : null;
      if (slow && k === 0 && wall) { again_(); return; }
      words.show(k, dir, (k >= n ? 330 : far ? Math.max(420, dur - 40) : Math.max(wall ? 460 : 400, dur - 240)) + (Q.phone && k < n ? 130 : 0));
      const turn = () => { fold = k >= n ? 1 : 0; wake(); };
      if (k >= n) { shine = !!slow || was < n; turn(); } else if (wall) { opened(k); later(110, turn); } else later(Math.min(120, days * 3), () => { opened(k); turn(); });
      travel(T, dur);
    }
    /* Play from today: the wall goes out, and the year starts again on its first day, with the first theme open */
    function again_() {
      words.show(-1, 1, 0); VL.to = 0; held = null; wake();
      later(230, () => { L = 1; fold = 0; opened(0); O.x = 0; O.v = 0; rows.forEach((r) => { r.T.x = L; r.T.v = 0; r.w.x = r.gw; r.w.v = 0; r.cells.forEach((c) => { c.g.x = c.g.v = 0; }); }); AX.x = L; AX.v = 0; ln.x = ln.v = 0; VL.to = 1; travel(st[0].T, 1050, sweep); words.show(0, 1, 880); });
    }
    /* the hand on time: everything follows, a step's band opens when its day is passed; past today, the stage folds up again. The words
       wait: let go, and time comes to rest on the nearest step, so a headline never stands beside another day's figure */
    const OVER = 22; let hand = N + OVER;
    function scrub(raw) {
      const dir = raw < hand ? -1 : 1; free(); held = null; mode = "hand"; raw = clamp(raw, 1, N + OVER); L = Math.min(raw, N); hand = raw;
      let k = -1; st.forEach((s, i) => { if (L >= s.T - 0.5) k = i; }); const at = raw > N + OVER * 0.6 ? n : Math.max(k, 0); fold = raw > N ? ease(0, OVER, raw - N) : 0; if (still()) fold = Math.round(fold);
      words.show(-1, dir, 0, true); if (at !== K) { K = at; if (at < n) opened(at); ctl.mark(at); } else if (at < n && !open()) opened(at); if (at >= n) opened(n - 1); wake();
    }
    const nearest = (raw) => { const all = [...st.map((s) => s.T), N + OVER]; if (loop) all[n - 1] = N - 1; return all.reduce((m, t, i) => (Math.abs(t - raw) < Math.abs(all[m] - raw) ? i : m), 0); };

    /* ---------------------------------------------------------------- the player, the pointer, the finger, the keys */
    const nw = st.map((s) => `${s.title} ${s.text}`.split(/\s+/).length), wait = (k) => (k >= n ? 1200 : 2100 + 84 * nw[k] + (k ? 0 : 900));
    const ctl = player({ n: n + 1, label: "Play the year", short: "Play", count: (k) => (k >= n ? "Today, the whole year" : `${k + 1} of ${n}, ${when(st[k])}: ${st[k].title}`), go, words: "Step through the year", wait, state: (on_) => { playing = on_; },
      marks: [...st.map((s) => [G[s.theme].name, when(s)]), ["Today", FD.format(dt_(last))]] });
    let drag = null, moved = false;
    const at = (e) => { const b = pic.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, bandAt = (y) => rows.findIndex((r, i) => y >= r.y - 3 && y < r.y + r.h + (i === rows.length - 1 ? 4 : GAP(i) / 2 + 3));
    const stepsOf = (i, d) => st.map((s, k) => [k, Math.abs(s.x - d)]).filter(([k]) => st[k].r === i).sort((a, b) => a[1] - b[1])[0], cool = () => { if (hot >= 0) { hot = hrow = -1; wake(); } };
    pic.addEventListener("pointerdown", (e) => { if (!Q || e.button) return; const [x, y] = at(e); drag = { x, y, raw: K >= n ? N + OVER : L, k0: K, on: false, touch: e.pointerType === "touch", t: e.timeStamp, link: !!e.target.closest("a, button, .tm-call.is-on p"), lx: x, lt: e.timeStamp, v: 0 }; });
    pic.addEventListener("pointermove", (e) => {
      if (!Q) return; const [x, y] = at(e);
      if (drag) {
        if (!drag.on && Math.abs(x - drag.x) > 6 && Math.abs(x - drag.x) > Math.abs(y - drag.y)) { drag.on = true; drag.held = !drag.touch || e.timeStamp - drag.t > 260; ctl.stop(); hot = -1; pic.classList.add("is-drag"); try { pic.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } drag.k = N / ((Q.right - Q.left) * (Q.phone ? 1 : 0.8)); }
        if (drag.on) { drag.v = 0.7 * drag.v + 0.3 * ((x - drag.lx) / Math.max(1, e.timeStamp - drag.lt)); drag.lx = x; drag.lt = e.timeStamp; if (drag.held) scrub(drag.raw + (x - drag.x) * drag.k); }   // by touch a swipe is one step; hold first, then drag, to move time
        return;
      }
      if (e.pointerType === "touch" || playing || skip) return;
      const i = bandAt(y), end = O.x > 0.5 ? X(N) : X(AX.x) - 2, d = (x - xa) / sc, k = tags.indexOf(e.target.closest(".tm-tag")), still0 = (O.x > 0.99 || O.x < 0.02) && !tw;
      if (!still0 || i < 0 || x > end || x < Q.x0 || y > Q.H - Q.ax || e.target.closest(".tm-nm, .tm-sn, .tm-call")) cool(); else { hot = k >= 0 ? Math.min(st[k].T, N) - 0.5 : clamp(d, 0.6, O.x > 0.5 ? N : L); hrow = i; wake(); }
      pic.classList.toggle("is-strip", O.x < 0.5 && i >= 0 && !rows[i].gw && !!stepsOf(i, d) && x < X(AX.x));
    });
    const up = (e) => {
      if (!drag) return; const g = drag; drag = null; pic.classList.remove("is-drag");
      if (g.on) {
        moved = true; setTimeout(() => { moved = false; }, 0); if (!g.held) { if (e.type === "pointerup" && Math.abs(g.lx - g.x) > 16) ctl.set(clamp(g.k0 + (g.lx < g.x ? 1 : -1), 0, n)); return; }
        const v = e.timeStamp - g.lt > 90 ? 0 : g.v; ctl.set(nearest(clamp(hand + (g.touch ? 0 : v * 170 * g.k), 1, N + OVER))); return;                  // let go, it runs on a little and comes to rest on a step
      }
      if (e.type !== "pointerup" || g.link) return;
      const i = bandAt(g.y), s = i < 0 || g.x > X(O.x > 0.5 ? N : AX.x) ? null : stepsOf(i, (g.x - xa) / sc); if (s && s[0] !== K && (fold > 0.5 || !rows[i].gw)) ctl.set(s[0]);
    };
    pic.addEventListener("pointerup", up); pic.addEventListener("pointercancel", up); pic.addEventListener("dragstart", (e) => e.preventDefault());
    pic.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    pic.addEventListener("pointerleave", () => { if (!drag) cool(); });
    /* the keys read the picture as the pointer does: a hair line by the day, a week or a month */
    const say_ = () => { const d = dayOf(+rng.value); rng.setAttribute("aria-valuetext", `${FD.format(dt_(d))}: ${rows.map((r) => { const a = r.at(d); return `${r.g.name} ${a[0]} ${a[1]}`; }).join("; ")}`); };
    const point = (v) => { ctl.stop(); const m = fold > 0.5 ? N : L; rng.value = clamp(v, 1, m); hot = +rng.value - 0.5; hrow = -1; say_(); wake(); };
    rng.addEventListener("input", () => point(+rng.value)); rng.addEventListener("blur", cool); rng.addEventListener("focus", () => { rng.value = Math.round(L); say_(); });
    rng.addEventListener("keydown", (e) => { const s = { ArrowLeft: -7, ArrowDown: -7, ArrowRight: 7, ArrowUp: 7, PageDown: -30, PageUp: 30, Home: -1e4, End: 1e4 }[e.key]; if (!s) return; e.preventDefault(); point(+rng.value + s); });

    /* ---------------------------------------------------------------- the opening, once a visit: the present enters from the left with an empty
       year ahead of it and lights it week by week; the white line runs down after it, and light once more after that */
    let parked = null;
    function open_() {
      let once = false; try { once = !sessionStorage.getItem("sv-news-in"); sessionStorage.setItem("sv-news-in", "1"); } catch (_) { /* private */ }
      big.classList.add("is-on"); if (!once || still() || !n) return;
      mode = "in"; let over = false; const from = () => -(Q.lab + 2 * Q.pad + 40 + Q.x0) / ((Q.end - Q.x0) / N), ev = ["pointerdown", "keydown", "wheel", "touchstart"];
      const park = () => { L = from(); rows.forEach((r) => { r.T.x = L; r.T.v = 0; if (r.month) r.cells.forEach((c) => { c.g.x = 0; }); }); AX.x = L; AX.v = 0; F.x = 0; ln.x = 0; ln.v = 0; paint(0.001); };
      const done = () => { if (over) return; over = true; skip = null; mode = "rest"; shine = true; ev.forEach((x) => removeEventListener(x, hurry, true)); wake(); };
      const hurry = () => { if (over) return; still_(big); big.classList.add("is-on"); if (Q && L < 0) L = 0; done(); shine = false; if (Q) travel(N, 240, easeO); };
      skip = hurry; ev.forEach((x) => on(window, x, hurry, { capture: true, passive: true })); big.classList.remove("is-on");
      const start = () => { if (over || !pic.isConnected) return; if (!Q) { requestAnimationFrame(start); return; } park(); big.classList.add("is-on"); rise(big, 1, 40); later(40, () => { if (!over) travel(N, 1120, sweep, done); }); };
      if (document.documentElement.hasAttribute("data-loader")) { const w = new Promise((r) => { on(window, "sv:loader-done", r); setTimeout(r, 3200); }); w.then(start); } else requestAnimationFrame(start);
      parked = park;
    }

    const root = h("section", { class: "tm-year", "aria-label": "The year in six themes" }, pic, n ? ctl.el : null, live);
    open_();
    let w0 = 0, h0 = 0; const ro = new ResizeObserver(() => { const w = document.documentElement.clientWidth, hh = window.innerHeight; if (w === w0 && (hh === h0 || w < 760)) return; w0 = w; h0 = hh; const f = !Q; size(f); if (!f && K < n) { opened(K); rows.forEach((r) => { r.pa.x = r.ga; r.pb.x = r.gb; }); } if (skip && parked && !tw) parked(); else if (f && !skip) { calm = true; paint(null); } });
    ro.observe(document.documentElement); ro.observe(root); OFF.push(() => ro.disconnect());
    on(window, "resize", () => { if (pic.isConnected && document.documentElement.clientWidth >= 760 && window.innerHeight !== h0) { h0 = window.innerHeight; size(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (pic.isConnected && Q) size(); });
    const io = new IntersectionObserver((x) => { seen = x[x.length - 1].isIntersecting; if (!seen) { ctl.stop(); cancelAnimationFrame(raf); raf = 0; } else wake(); }); io.observe(pic); OFF.push(() => io.disconnect());
    on(document, "visibilitychange", () => { if (document.hidden) ctl.stop(); else wake(); });
    OFF.push(() => { cancelAnimationFrame(raf); raf = 0; Q = null; cut(); });
    /* where a theme's band stands on the screen, so that its own page can open from it */
    RECT = (id) => { const r = rows.find((x) => x.id === id); if (!r || !Q || !pic.isConnected) return null; const b = pic.getBoundingClientRect(); if (b.bottom < 80 || b.top > innerHeight) return null; return { x: b.left + Q.x0, w: X(O.x > 0.5 ? N : AX.x) - Q.x0, y: b.top + r.y, h: r.h }; };
    OFF.push(() => { RECT = null; });
    return root;
  }
  function watch(el, draw) {
    let w = 0, hh = 0;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w || el.clientHeight !== hh) { w = el.clientWidth; hh = el.clientHeight; draw(); } });
    ro.observe(el); OFF.push(() => ro.disconnect());
  }

  /* ================================================================ a section: its rule draws from left to right as it comes into view, its heading rises from behind it */
  function sect(cls, title, note, ...body) {
    const rl = h("i", { class: "rl", "aria-hidden": "true" }), hd = h("div", { class: "tm-hd" }, h("h2", {}, masked(title)), note ? h("p", { class: "f" }, tied(note)) : null), el = h("section", { class: `tm-s has-rl ${cls}` }, rl, title ? hd : null, body);
    seenOnce(el, () => { rl.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 1100, easing: RISE, fill: "backwards" }); if (title) rise(hd, 1, 140); });
    return el;
  }
  /* once, as it comes into view; until then, and without motion, it simply stands there */
  function seenOnce(el, f, o) {
    if (still() || typeof IntersectionObserver === "undefined") return false;
    const io = new IntersectionObserver((x) => { if (!x[x.length - 1].isIntersecting) return; io.disconnect(); f(); }, o);
    io.observe(el); OFF.push(() => io.disconnect()); return true;
  }
  /* a list that waits for the reader: just below the screen its bars go to zero and its line is taken back (`is-wait`); once a good part of it is in view they grow. Far from the screen, or without motion, it stands whole */
  function waits(el) {
    [...el.querySelectorAll("li")].forEach((li) => li.style.setProperty("--i", String([...li.parentNode.children].indexOf(li))));
    seenOnce(el, () => { if (el.getBoundingClientRect().top > innerHeight * 0.8) el.classList.add("is-wait"); }, { rootMargin: "0px 0px 15% 0px" }); seenOnce(el, () => el.classList.remove("is-wait"), { rootMargin: "0px 0px -7% 0px", threshold: 0.02 });
    return el;
  }
  /* a theme's year as one slim strip: its signature. Under the pointer it wakes: it grows, and light runs along it once */
  function strip(r, N, k) {
    const cv = h("canvas", { class: "tm-hs", "aria-hidden": "true" }), cx = cv.getContext("2d"), H = 16; let W = 0, raf = 0, was = 0, inn = 1, sw = 2, goal = 0; const P = S_(0);
    function paint() {
      const dpr = Math.min(3, window.devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); const hh = 10 + 6 * P.x, R = (v) => Math.round(v * dpr) / dpr;
      cx.globalAlpha = 0.05 * Math.min(1, inn * 3); cx.fillStyle = "rgb(255,255,255)"; cx.fillRect(0, H - hh, W, hh);
      r.cells.forEach((c) => {
        const x0 = R((c.a / N) * W), x1 = R((c.b / N) * W), u = easeO(clamp((inn * 1.35 - c.a / N) / 0.35, 0, 1)), m = 1 - Math.abs((c.a + c.b) / 2 / N - sw) / 0.13; if (c.q == null) return;
        const y = R(H - hh * u); cx.globalAlpha = 1; cx.fillStyle = ink(c.q); cx.fillRect(x0, y, x1 - x0, H - y); if (m > 0) { cx.globalAlpha = m * m * 0.45; cx.fillStyle = PAPER; cx.fillRect(x0, y, x1 - x0, H - y); }
      });
    }
    function tick(t) { raf = 0; const dt = Math.min(0.05, (t - was) / 1000); was = t; const far = spring(P, goal, 14, dt); if (inn < 1) inn = Math.min(1, inn + dt / 0.9); if (sw < 1.3) sw += dt / 0.6; paint(); if (cv.isConnected && (inn < 1 || sw < 1.3 || far > 0.004)) raf = requestAnimationFrame(tick); else { P.x = goal; P.v = 0; paint(); } }
    const go = () => { if (!raf && W) { was = performance.now() - 16; raf = requestAnimationFrame(tick); } };
    watch(cv, () => { W = cv.clientWidth; paint(); });
    seenOnce(cv, () => { inn = 0; setTimeout(() => { was = performance.now() - 16; go(); }, 120 + (k % 3) * 40); if (W) paint(); });
    OFF.push(() => cancelAnimationFrame(raf));
    return { el: cv, wake: (on_) => { goal = on_ ? 1 : 0; if (still()) { P.x = goal; paint(); return; } if (on_) sw = -0.15; go(); } };
  }
  function ahead(list, all) {
    const el = h("ol", { class: "tm-next" }, list.map((x) => h("li", {}, h("time", { datetime: x.date }, FD.format(T0(x.date))), h("b", {}, tied(x.what)), h("p", {}, tied(x.why)),
      h("p", { class: "src" }, all ? h("a", { href: `#/news?theme=${x.theme}` }, G[x.theme].name) : out(x.url, x.source)))));
    seenOnce(el, () => [...el.children].forEach((li, i) => {
      const o = { duration: 760, delay: 120 + i * 90, easing: RISE, fill: "backwards" }; li.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { ...o, pseudoElement: "::before" }); li.animate([{ transform: "scale(0)" }, { transform: "none" }], { ...o, duration: 420, pseudoElement: "::after" });
      [...li.children].forEach((x, j) => x.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { ...o, delay: o.delay + 80 + j * 40 }));
    }));
    return el;
  }
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  function nexts(id) { return D.themes.filter((t) => !id || t.id === id).flatMap((t) => (t.next || []).map((x) => ({ ...x, theme: t.id }))).filter((x) => x.date >= today()).sort((a, b) => (a.date < b.date ? -1 : 1)); }
  const story = (x) => h("li", {}, h("time", { datetime: x.day }, FS.format(T0(x.day))), out(x.url, x.title), h("span", { class: "sr" }, tied(x.source)));
  function home() {
    const M = model(), nx = []; nexts().forEach((x) => { if (nx.length < 4 && !nx.some((y) => y.what === x.what || (y.date === x.date && y.theme === x.theme))) nx.push(x); });
    const six = h("ul", { class: "tm-six" }, D.themes.map((t, i) => {
      const r = M.rows.find((x) => x.id === t.id), s = r ? strip(r, M.N, i) : null, on_ = (v) => () => { if (s) s.wake(v); };
      return h("li", {}, h("a", { href: `#/news?theme=${t.id}`, onpointerenter: on_(true), onpointerleave: on_(false), onfocus: on_(true), onblur: on_(false) }, s ? s.el : null, h("span", { class: "k" }, G[t.id].name), h("b", {}, bound(t.question)), h("span", { class: "tx" }, tied(t.stand))));
    }));
    const deals = M.rows.find((r) => r.id === "deals");
    return h("div", { class: "tm" }, year(M), sect("", "The six themes", null, six), nx.length ? sect("is-or", "Dates ahead", null, ahead(nx, true)) : null,
      foot(`Each stripe is one week, or one month for inflation and jobs, from its theme's calmest to its hardest of the year: higher oil prices, faster inflation, higher rates, fewer jobs and deals, shares further below their high. ${deals && deals.bars ? "Deals are worldwide totals by quarter; the first two are worked out from the half-year total. " : ""}A thin line means no figure was published. `));
  }
  const foot = (first) => h("p", { class: "tm-foot" }, first || null, "Words by Claude, an AI model, from the sources linked on each theme; charts from FRED and Lang & Schwarz prices. Educational, not investment advice.");

  /* ================================================================ a theme: its strip of heat opens into its chart. On the way in from the wall the
     strip leaves from where its band stood; on a direct visit it rises from the axis. Then the line draws and the turning points arrive
     in order. A step glides along the line to its day, and what came after it steps back. Lines on a canvas, turning points in the page */
  function chart(t) {
    const g = G[t.id], ch = (t.chapters || []).map((c) => ({ ...c, t: T0(c.date) })).filter((c) => c.t >= T0(Y0)).slice(-10), n = ch.length, M = model(), row = M.rows.find((r) => r.id === t.id), from = FROM && FROM.id === t.id ? FROM.rect : null; FROM = null;
    const cv = h("canvas", { class: "tm-cv", role: "img", "aria-label": `${g.name}: ${g.lines.map((l) => l[1]).join(", ") || g.what}` }), cx = cv.getContext("2d"), marks = h("div", { class: "tm-marks" }), plot = h("div", { class: "tm-plot" }, cv, g.deals ? marks : null), read = h("p", { class: "tm-read" });
    const dots = ch.map((c, i) => h("button", { type: "button", class: "tm-dot", tabindex: "-1", "aria-hidden": "true", title: c.title, onclick: () => ctl.set(i) }, h("i"))); plot.append(...dots);
    const panels = ch.map((c) => { const mv = (D.days || {})[c.date]; return h("div", {}, h("p", { class: "when f" }, FL.format(c.t)), h("h2", {}, masked(c.title)), (c.tickers || []).length ? h("p", { class: "lg f" }, c.tickers.map((x) => logo(x, x))) : null, h("p", { class: "tx f" }, tied(c.text)),
      ok(mv) ? h("p", { class: "mv f" }, "S&P 500 ETF that day ", h("b", { class: tone(mv) }, `${sg(mv * 100, 1)}%`)) : null, h("p", { class: "src f" }, "Source: ", out(c.url, c.source))); });
    const cards = h("div", { class: "tm-card" }, panels), words = speaker(panels, n - 1); panels.forEach((p, i) => { p.inert = i !== n - 1; p.classList.toggle("is-on", i === n - 1); });
    /* the lines, whole; the two frames of time they are seen in */
    const since = g.since || new Date(T0(Y0) - 17 * DAY).toISOString().slice(0, 10), ls = g.deals ? [] : g.lines.map(([k, nm, st]) => ({ nm, st, p: pts(t.id, k, since) })).filter((l) => l.p.length > 1), dp = g.deals ? dealPts() : null, main = dp || (ls[0] || { p: [[0, 0]] }).p;
    const to = Math.max(...(dp ? [T0(D.at)] : ls.map((l) => l.p[l.p.length - 1][0])), n ? ch[n - 1].t : 0) + 3 * DAY;
    const frameOf = (a) => { const f0 = T0(a), vs = dp ? dp.map((x) => x[1]) : ls.flatMap((l) => { const i = l.p.findIndex((x) => x[0] >= f0); return l.p.slice(Math.max(0, i - (g.bars || g.mid ? 0 : 1))).map((x) => x[1]); }); let lo = Math.min(...vs), hi = Math.max(...vs); if (g.bars) lo = Math.min(0, lo); else { const q = (hi - lo) * 0.08; lo -= q; hi += q; } return { f0, lo, hi }; };
    const VW = [frameOf(new Date(T0(Y0) - 17 * DAY).toISOString().slice(0, 10)), g.since ? frameOf(g.since) : null];
    const PD = S_(n ? ch[n - 1].t / DAY : 0), PY = S_(0), DM = S_(0); let Q = null, K = n - 1, all = 0, e = 0, ez = null, op = 1, rv = 1, raf = 0, was = 0, hx = null, fly = null, seen = true;
    function geo() {
      const v = VW[0], u = VW[1] || v, f0 = mix(v.f0, u.f0, e), lo = mix(v.lo, u.lo, e), hi = mix(v.hi, u.hi, e), { L, R, T, B, W, H } = Q;
      return { X: (d) => L + ((W - L - R) * (d - f0)) / (to - f0), Y: (y) => T + ((H - T - B) * (hi - y)) / (hi - lo || 1), f0 };
    }
    function size() {
      const W = plot.clientWidth, H = plot.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1); if (!W || !H) return; const phone = W < 620;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); Q = { W, H, dpr, phone, L: phone ? 42 : 52, R: g.bars ? 8 : phone ? 8 : 172, T: g.deals ? 64 : 16, B: 30 };
      if (dp) {
        const { X, Y } = geo(), put = []; marks.replaceChildren(...dp.slice().sort((p, q) => q[1] - p[1]).map(([d, v, x]) => { const s = phone ? 26 : 40, px = clamp(X(d), s / 2, W - s / 2), py = Y(v) - s / 2 - 6; if (put.some((q) => Math.abs(q[0] - px) < s * 0.75 + 4 || (Math.abs(q[0] - px) < s + 4 && Math.abs(q[1] - py) < s + 4))) return null; put.push([px, py]); return h("span", { style: `left:${px}px;top:${py}px;--d:${Math.round(((X(d) - Q.L) / W) * 800)}ms` }, logo(x.target_ticker || x.buyer_ticker, x.target, s)); }).filter(Boolean));
      }
      place0(); paint();
    }
    const at_ = (d) => (g.bars ? near(main, d)[1] : valueAt(main, d)), xOf = (d) => (g.bars ? near(main, d)[0] : d);
    const goalY = () => { const { Y } = geo(); return Y(at_(ch[K].t)); };
    function place0() { if (n && Q && !raf) { PD.x = xOf(ch[K].t) / DAY; PY.x = goalY(); } }
    /* the stripes of its year between the strip they were (A, on the screen or on the axis) and the space under the line; k from 0 to 1 */
    function columns(c, k, A, ox, oy, X, Y) {
      if (!row || k <= 0) return; const base = Q.H - Q.B, R = (v) => Math.round(v * Q.dpr) / Q.dpr, m = row.cells.length;
      row.cells.forEach((q, i) => {
        if (q.q == null) return; const u = easeO(clamp((k * 1.35 - (i / m) * 0.35) / 1, 0, 1)), ta = dt_(q.a), tb = Math.min(dt_(q.b), to), xa = clamp(X(ta), Q.L, Q.W - Q.R), xb = clamp(X(tb), Q.L, Q.W - Q.R), gone = g.bars, al = gone ? 1 - ease(0.45, 0.95, u) : mix(1, 0.2 * (1 - e), ease(0.4, 1, u));
        const a0 = A ? A.x + (A.w * q.a) / M.N : xa, a1 = A ? A.x + (A.w * q.b) / M.N : xb, x0 = R(ox + mix(a0, xa, u)), x1 = R(ox + mix(a1, xb, u)), ay = A ? A.y : base - 10, ah = A ? A.h : 10, bot = oy + mix(ay + ah, base, u); if (x1 <= x0 || al <= 0.004) return;
        const tp = (d) => oy + mix(ay, gone ? base - 6 : Y(valueAt(main, d)), u); c.globalAlpha = al * (DM.x > 0.01 && ta / DAY > PD.x ? 1 - 0.6 * DM.x : 1); c.fillStyle = ink(q.q); c.beginPath(); c.moveTo(x0, bot); c.lineTo(x0, tp(ta));
        if (!gone && u > 0.05) for (let j = 0; j < main.length; j++) { const d = main[j][0]; if (d > ta && d < tb) c.lineTo(ox + mix(a0 + ((a1 - a0) * (d - ta)) / (tb - ta || 1), X(d), u), tp(d)); }
        c.lineTo(x1, tp(tb)); c.lineTo(x1, bot); c.closePath(); c.fill();
      });
      c.globalAlpha = 1;
    }
    function paint() {
      if (!Q) return; const c = cx, { W, H, L, R, T, B, dpr, phone } = Q, { X, Y, f0 } = geo(), base = H - B, R_ = (v) => Math.round(v * dpr) / dpr, front = L + (W - L - R) * rv + (rv >= 1 ? 4 : 0), dim = DM.x, px = X(PD.x * DAY);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H); c.font = `400 14px ${SANS}`; c.textBaseline = "alphabetic"; const o = ease(0.15, 0.7, op);
      /* the axes of the frame in view, one fading into the other as the time opens */
      VW.forEach((v, i) => {
        const a = (i ? e : VW[1] ? 1 - e : 1) * o; if (!v || a < 0.01) return; const raw = (v.hi - v.lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw); c.textAlign = "left";
        for (let y = Math.ceil(v.lo / st) * st; y <= v.hi; y += st) { const yy = R_(Y(y)); if (yy < T - 14 || yy > base + 2) continue; c.globalAlpha = a; c.fillStyle = Math.abs(y) < 1e-9 ? "rgba(255,255,255,0.26)" : "rgba(255,255,255,0.08)"; c.fillRect(L, yy, W - L - R, 1); c.fillStyle = GRAY; c.fillText(g.f(y), 0, yy + 5); }
        const d0 = new Date(v.f0), each = i ? 12 : phone ? 3 : 2; let was_ = -99; c.textAlign = "center"; c.fillStyle = GRAY; c.globalAlpha = a;
        for (let m = d0.getUTCMonth() + 1; m < 90; m++) { const d = Date.UTC(d0.getUTCFullYear(), m, 1, 12); if (d > to) break; const mo = new Date(d).getUTCMonth(); if (mo % each || X(d) - was_ < 40) continue; was_ = X(d); if (was_ > L - 4 && was_ < W - 12) c.fillText(i || mo === 0 ? String(new Date(d).getUTCFullYear()) : FMS.format(d), was_, H - 6); }
      });
      c.globalAlpha = 1; if (!fly) { c.save(); c.beginPath(); c.rect(L, 0, W - L - R + 1, H); c.clip(); columns(c, op, null, 0, 0, X, Y); c.restore(); }
      c.save(); c.beginPath(); c.rect(L - 1, 0, Math.max(0, front - L + 1), H); c.clip();
      if (g.bars) {
        const p = dp || main, w = dp ? (phone ? 5 : 7) : clamp(X(p[p.length - 1][0]) - X(p[p.length - 2][0]) - 6, 2, 46), z = Y(0);
        p.forEach(([d, v]) => { const x = X(d); if (x < L - w || x > W) return; const f = (x - L) / (W - L - R), u = rv >= 1 ? 1 : easeO(clamp((rv * 1.3 - f) / 0.3, 0, 1)), y = z - (z - Y(v)) * u, a = Math.min(z, y), b = Math.max(z, y, z + 1.5 * u); c.globalAlpha = dim > 0.01 && x > px + w ? 1 - 0.6 * dim : 1; c.fillStyle = dp || v < 0 ? OR : ink(0.72); c.fillRect(R_(x - w / 2), R_(a), w, R_(b) - R_(a)); });
      } else ls.slice().reverse().forEach((l) => {
        const i = ls.indexOf(l), line = (x0, x1, al) => { if (x1 <= x0 || al < 0.01) return; c.save(); c.beginPath(); c.rect(x0, 0, x1 - x0, H); c.clip(); c.globalAlpha = al; c.strokeStyle = i ? (i === 1 ? "rgb(196,199,204)" : "rgb(122,126,134)") : OR; c.lineWidth = i ? 2 : 3.25; c.lineJoin = "round"; c.beginPath(); let on_ = false, last_ = 0, was_ = 0; const gaps = []; l.p.forEach(([d, v], j) => { const nx = l.p[j + 1]; if (nx && nx[0] < f0 - 20 * DAY) return; const x = X(d), y = Y(v); if (on_ && g.mid && d - was_ > 45 * DAY) { gaps.push([X(was_), last_, x, y]); on_ = false; } was_ = d; if (!on_) c.moveTo(x, y); else { if (l.st) c.lineTo(x, last_); c.lineTo(x, y); } on_ = true; last_ = y; }); c.stroke(); if (gaps.length) { c.setLineDash([2, 6]); c.beginPath(); gaps.forEach((q) => { c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); }); c.stroke(); c.setLineDash([]); } c.restore(); };                                  // dots over a month nobody published
        const cut = dim > 0.01 ? px : W; line(L, Math.min(cut, front), 1); line(cut, front, 1 - 0.65 * dim);
      });
      c.restore();
      /* the names and the last figures of the lines, at their ends */
      if (!phone && !g.bars) { const a = ease(0.86, 1, rv), ends = ls.map((l, i) => { const q = l.p[l.p.length - 1]; return { i, nm: l.nm, y: Y(q[1]), v: g.f2(q[1]) }; }).sort((p, q) => p.y - q.y); c.textAlign = "left"; ends.forEach((q, j) => { q.ty = j ? Math.max(q.y, ends[j - 1].ty + 40) : q.y; c.globalAlpha = a; c.fillStyle = q.i ? (q.i === 1 ? "rgb(196,199,204)" : "rgb(146,150,158)") : OR; c.font = `500 15px ${SANS}`; c.fillText(q.nm, W - R + 12, q.ty - 2); c.font = `700 19px ${SANS}`; try { c.fontStretch = "condensed"; } catch (_) { /* Safari keeps the normal width */ } c.fillText(q.v, W - R + 12, q.ty + 18); try { c.fontStretch = "normal"; } catch (_) { /* the same */ } }); }
      if (hx != null) { c.globalAlpha = 1; c.fillStyle = "rgba(255,255,255,0.4)"; c.fillRect(R_(hx) - 0.5, 0, 1, base); if (!g.bars) { const d = f0 + ((hx - L) / (W - L - R)) * (to - f0); disc(hx, Y(valueAt(main, d)), 5.5, GROUND); disc(hx, Y(valueAt(main, d)), 3.5, PAPER); } }
      /* the turning points, each as the line reaches it; the one on show is the marker that glides from day to day */
      ch.forEach((q, i) => { const d = xOf(q.t), x = X(d), y = Y(at_(q.t)), u = rv >= 1 ? 1 : ease(-4, 26, front - x), s = x < L - 2 ? 0 : u; dots[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`; });
      const k = rv >= 1 ? 1 : ease(-4, 26, front - px); if (n && k > 0) { const y = g.bars ? PY.x : Y(valueAt(main, PD.x * DAY)); disc(px, y, 11 * k, GROUND); disc(px, y, 8 * k, PAPER); }
    }
    const disc = (x, y, r, col) => { cx.globalAlpha = 1; cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, Math.max(0, r), 0, 7); cx.fill(); };
    function tick(now) {
      raf = 0; if (!Q || !plot.isConnected) { if (fly) { fly.remove(); fly = null; } return; } const dt = Math.min(0.05, Math.max(0.001, (now - was) / 1000)); was = now; let on_ = false;
      if (op < 1) { op = Math.min(1, op + dt / (from ? 0.95 : 0.85)); on_ = true; } if (rv < 1 && op > (from ? 0.42 : 0.3)) { rv = Math.min(1, rv + dt / 0.95); on_ = true; }
      if (ez) { ez.t += dt / 0.8; const u = clamp(ez.t, 0, 1); e = mix(ez.a, ez.b, easeIO(u)); on_ = true; if (u >= 1) ez = null; }
      if (n) { const far = spring(PD, xOf(ch[K].t) / DAY, 10, dt), gy = goalY(); if (ez) PY.x = gy; const fy = spring(PY, gy, 10, dt), fd = spring(DM, K === n - 1 ? 0 : 1, 9, dt); if (far > 0.3 || fy > 0.3 || fd > 0.01) on_ = true; else { PD.x = xOf(ch[K].t) / DAY; PY.x = gy; DM.x = K === n - 1 ? 0 : 1; PD.v = PY.v = DM.v = 0; } }
      if (fly) { const b = plot.getBoundingClientRect(), { X, Y } = geo(), d = Q.dpr, fc = fly.getContext("2d"); fc.setTransform(d, 0, 0, d, 0, 0); fc.clearRect(0, 0, innerWidth, innerHeight); columns(fc, op, { x: from.x - b.left, y: from.y - b.top, w: from.w, h: from.h }, b.left, b.top, X, Y); if (op >= 1) { fly.remove(); fly = null; } }
      paint(); if (on_ && seen) raf = requestAnimationFrame(tick);
    }
    const go = () => { if (still()) { if (n) { PD.x = xOf(ch[K].t) / DAY; DM.x = K === n - 1 ? 0 : 1; if (Q) PY.x = goalY(); } if (ez) { e = ez.b; ez = null; } paint(); return; } if (!raf) { was = performance.now() - 16; raf = requestAnimationFrame(tick); } };
    const show = (k) => { const dir = k < K ? -1 : 1; if (k === K) return; K = k; words.show(k, dir, 150); if (Q) go(); };
    const ctl = player({ n, label: "Play the story", count: (k) => `${k + 1} of ${n}`, go: show, words: `Step through ${g.name}` });
    const rest = () => { read.textContent = g.deals ? `The largest deals announced ${YEAR ? "this year" : "in twelve months"}, in billions of dollars` : t.id === "economy" ? "US jobs added or lost each month, in thousands" : t.id === "oil" ? "Dollars a barrel for immediate delivery; the news quotes futures" : t.id === "inflation" ? "Change in consumer prices over a year" : t.id === "ai" ? `${D.ai_n} chip makers and server builders in equal parts, ${G.ai.base_}` : "Percent a year"; };
    rest();
    plot.addEventListener("pointermove", (ev) => {
      if (!Q || ev.pointerType === "touch" || op < 1 || rv < 1) return;
      const x = ev.clientX - plot.getBoundingClientRect().left, { f0 } = geo();
      if (x < Q.L || x > Q.W - Q.R) { off(); return; }
      const d = f0 + ((x - Q.L) / (Q.W - Q.L - Q.R)) * (to - f0); hx = x;
      if (dp) { const q = near(dp, d)[2]; read.textContent = `${FD.format(T0(q.date))}: ${q.buyer} and ${q.target}, ${g.f2(q.value_usd_bn)}`; }
      else read.textContent = `${g.mid ? `${FM.format(near(ls[0].p, d)[0])} ${new Date(near(ls[0].p, d)[0]).getUTCFullYear()}` : FL.format(d)}: ${ls.map((l) => `${l.nm} ${g.f2(g.mid ? near(l.p, d)[1] : valueAt(l.p, d, l.st))}`).join(", ")}`;
      if (!raf) paint();
    });
    const off = () => { if (hx == null) return; hx = null; rest(); if (!raf) paint(); }; plot.addEventListener("pointerleave", off);
    const rng = g.since ? h("div", { class: "tm-rng", role: "group", "aria-label": "Time shown" }, [[YEAR ? "This year" : "Twelve months", 0], ["Since 2022", 1]].map(([w, v]) => h("button", { type: "button", "aria-pressed": String(v === all), onclick: (ev) => { if (v === all) return; all = v; [...ev.currentTarget.parentNode.children].forEach((b) => b.setAttribute("aria-pressed", String(b === ev.currentTarget))); ez = { a: e, b: v, t: 0 }; off(); go(); } }, w))) : null;
    watch(plot, size);
    const start = () => { if (!Q) { requestAnimationFrame(start); return; } was = performance.now() - 16; if (from) { const d = Q.dpr; fly = h("canvas", { class: "tm-fly", "aria-hidden": "true", width: Math.round(innerWidth * d), height: Math.round(innerHeight * d) }); document.body.append(fly); OFF.push(() => { if (fly) fly.remove(); }); } marks.classList.remove("is-wait"); go(); const s = plot.closest(".is-pre"); if (s) s.classList.remove("is-pre"); rise(panels[K], 1, 380); };
    if (seenOnce(plot, start)) { op = rv = 0; marks.classList.add("is-wait"); }
    const io = new IntersectionObserver((x) => { seen = x[x.length - 1].isIntersecting; if (seen) return; ctl.stop(); if (Q && op > 0 && (raf || rv < 1)) { op = rv = 1; if (fly) { fly.remove(); fly = null; } if (ez) { e = ez.b; ez = null; } cancelAnimationFrame(raf); raf = 0; place0(); DM.x = K === n - 1 ? 0 : 1; paint(); } }); io.observe(plot); OFF.push(() => { io.disconnect(); cancelAnimationFrame(raf); raf = 0; });
    on(document, "visibilitychange", () => { if (document.hidden) ctl.stop(); });
    return sect(`is-or tm-story${op < 1 ? " is-pre" : ""}`, null, null, h("div", { class: "l" }, h("div", { class: "tm-bar0" }, read, rng), ls.length > 1 ? h("ul", { class: "tm-key" }, ls.map((l) => h("li", {}, l.nm, " ", h("b", {}, g.f2(l.p[l.p.length - 1][1]))))) : null, plot, ctl.el), cards);
  }
  function effects(t) {
    const e = (D.effects || {})[t.id];
    if (!e || !e.sectors) return null;
    const m = Math.max(...e.sectors.map((x) => Math.abs(x[1]))), p = (x) => `${sg(x * 100, 1)}%`;
    const co = (title, l) => h("div", {}, h("h3", {}, title), waits(h("ul", { class: "tm-co" }, l.map((x) => h("li", {}, logo(x.t, x.name), h("b", {}, x.name), h("span", { class: tone(x.avg) }, p(x.avg)))))));
    return sect("is-or", "Sectors ahead and behind", `${G[t.id].eff(e.days)}, against the average S&P 500 company`,
      h("div", { class: "tm-eff" }, waits(h("ul", { class: "tm-sec" }, e.sectors.map(([k, v]) => h("li", {}, h("span", {}, k), h("i", { class: tone(v), style: `--w:${(Math.abs(v) / m * 100).toFixed(1)}%` }), h("b", {}, p(v)))))), co("Furthest ahead", e.best), co("Furthest behind", e.worst)));
  }
  function deals(t) {
    const l = (t.deals || []).filter((x) => x.date >= Y0).sort((a, b) => b.value_usd_bn - a.value_usd_bn).slice(0, 12);
    return l.length ? sect("is-or", "The largest deals of the year", "By value when they were announced", waits(h("ol", { class: "tm-deals" }, l.map((x) => h("li", {}, h("span", { class: "pr" }, logo(x.buyer_ticker, x.buyer), logo(x.target_ticker, x.target)), h("span", { class: "nm" }, out(x.url, `${x.buyer.replace(" and ", ", ")} and ${x.target}`), h("span", {}, `${FD.format(T0(x.date))}${x.status ? `, ${x.status.toLowerCase()}` : ""}`)), h("b", {}, G.deals.f2(x.value_usd_bn))))))) : null;
  }
  function page(t) {
    const g = G[t.id], i = ORDER.indexOf(t.id), nx = theme(ORDER[(i + 1) % ORDER.length]), log = D.log.filter((x) => x.theme === t.id), ns = nexts(t.id).slice(0, 4);
    const ul = waits(h("ul", { class: "tm-log" }, log.slice(0, 6).map(story)));
    const more = log.length > 6 ? h("button", { type: "button", class: "tm-more", onclick: () => { ul.append(...log.slice(6).map(story)); more.remove(); } }, `Show ${log.length - 6} more`) : null;
    const tabs = h("nav", { class: "tm-tabs", "aria-label": "Themes" }, h("a", { href: "#/news" }, "The big picture"), D.themes.map((x) => h("a", { href: `#/news?theme=${x.id}`, "aria-current": x.id === t.id ? "page" : null }, G[x.id].name)));
    const top = h("header", { class: `tm-top${still() ? "" : " is-pre"}` }, h("h1", {}, masked(bound(t.question))), h("p", { class: "f" }, tied(t.stand))); requestAnimationFrame(() => { const a = tabs.querySelector("[aria-current]"); if (a && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = a.offsetLeft - (tabs.clientWidth - a.offsetWidth) / 2; top.classList.remove("is-pre"); if (top.isConnected) rise(top, 1, 60); });
    return h("div", { class: "tm is-theme" }, tabs, top, chart(t),
      sect("", "How it affects share prices", null, waits(h("ol", { class: "tm-chain" }, t.chain.map((c) => h("li", {}, h("i", { "aria-hidden": "true" }), h("b", {}, c.head), h("p", {}, tied(c.text))))))),
      g.deals ? deals(t) : effects(t),
      sect("", "What to watch", null, ns.length ? ahead(ns) : null, h("div", { class: "tm-ways" }, [t.up, t.down].map((w) => h("p", {}, h("b", {}, tied(`If ${w.if}`)), h("span", {}, tied(w.then)))))),
      log.length ? sect("is-or", "News on this theme", null, ul, more) : null,
      nx ? sect("tm-nx", null, null, h("a", { href: `#/news?theme=${nx.id}` }, h("span", {}, `Next theme, ${G[nx.id].in}`), h("b", {}, bound(nx.question)))) : null,
      foot());
  }

  /* ================================================================ the page */
  function clean() { STOPS.forEach((f) => f()); STOPS = []; OFF.forEach((f) => f()); OFF = []; }
  /* the strip a theme's page opens from: the one that was pressed, or its band on the wall */
  function origin(id) {
    const a = document.activeElement && document.activeElement.closest(".tm-six a"), c = a && a.getAttribute("href") === `#/news?theme=${id}` ? a.querySelector("canvas") : null, b = c ? c.getBoundingClientRect() : null;
    return b && b.bottom > 60 && b.top < innerHeight ? { x: b.left, y: b.top + 6, w: b.width, h: 10 } : RECT ? RECT(id) : null;
  }
  function draw(params) {
    const t = D && D.state === "live" ? theme(params && params.get("theme")) : null, who = (document.querySelector('meta[name="author"]') || {}).content;
    document.title = `${t ? G[t.id].name : "Market Themes"}${who ? ` \u00b7 by ${who}` : ""}`; const rect = t && !still() ? origin(t.id) : null; FROM = rect ? { id: t.id, rect } : null;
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
