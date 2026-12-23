/* Market Maps (#/markets), 29 Nov 2026; drawn anew 23 Dec 2026. The owner: "mi crei un altra pagina del sito e la dedichi solo
   a S&P e Nasdaq con le mappe", "effetti per fare tutto molto HIGH END DESIGN", "un po' piu' clean".
     the line     one sentence says the day, its second half in orange; the two choices (which index, which view) and one
                  reading line for whatever the pointer, the finger or the keyboard is on;
     the picture  one canvas, one object a company (picture()): its area is its market value, its color the day's move. By the
                  day's move the companies are discs, each standing at its move on the axis, the fund's move an orange line
                  through them; by sector the same objects are the boxes of a map. Only companies there is room to name are drawn;
                  the counts are of all of them. A change of view, of index or of sector never redraws: each object folds into a
                  small disc, flies, and opens where it lands, sector after sector, on critically damped springs;
     the moves    the session's five biggest falls and rises among the 200 largest;
     the close    every market the edition carries; "All the figures" with their days and sources.
   The marks are flat white ink on the company's color, from one sheet (tools/sym_sheet.py); a company with no mark that reads is
   written as its ticker. The address says the picture: ?map=ndx the Nasdaq 100, ?view=sector&sector=Energy a sector's map, ?map=cp
   the Claude Portfolio's holdings alone, ?co= a company's card; an older #/news?map= link lands here (news.js). The data: GET
   /api/news/digest (newsroom.py). Words and numbers, dialogs and a company's card are news.js's kit (SVKit). Nodes are built with
   h() only. Styles: css/skin.css (.mm-, .mk-). */

(function () {
  "use strict";
  const K = window.SVKit;
  if (!K || typeof Pages === "undefined") return;
  const { S, still, clamp, ok, LEGAL, weekday, pct, toneOf, money, plural, cap1, cleanName, rowOf, boardOf, mapKeys, hasCard,
    moverOf, surface, show, closeDlg, eyebrow, anyDialog, syncURL, openCompany, extLink } = K;
  const M = { el: null, key: "spx", view: "move", zoom: null, lit: null, T: null };     // the page: its element, the index, the view, the sector or the set alone, the picture
  const GROUND = "rgb(11, 12, 14)", CL = "rgb(217, 119, 87)", WHITE = "rgb(255, 255, 255)", SOFT = "rgb(163, 168, 175)", UP = "rgb(47, 209, 122)", DOWN = "rgb(255, 77, 79)";
  const mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, x) => clamp((x - a) / (b - a), 0, 1);
  const EASE = "cubic-bezier(.16, 1, .3, 1)", AWAY = "cubic-bezier(.5, 0, .8, .4)";

  /* ---------------------------------------------------------------- words and numbers of the markets */
  const FUNDS_NOTE = "Funds, commodities and Brent crude: Lang & Schwarz quotes, indicative and for personal use (Brent from FRED, with its date, when there is no recent quote). US 10-year yield: FRED. A fund's move can differ from its index's.";
  const MAP_SOURCE = "Lang & Schwarz closes in US dollars, 23:00 Berlin; market values from shares in SEC filings.";
  /* a day, written the American way */
  const usDay = (o) => { const f = new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: "UTC" }, o)); return (s) => { const d = new Date(`${String(s || "").slice(0, 10)}T12:00:00Z`); return isNaN(d) ? "" : f.format(d); }; };
  const longDay = usDay({ weekday: "long", month: "long", day: "numeric", year: "numeric" }), dayOf = usDay({ month: "long", day: "numeric" }), dayYear = usDay({ month: "long", day: "numeric", year: "numeric" });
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
    const f = tileFigures(b);                                       // a yield that rises is not a gain: its change has no color
    return h("span", { class: [cls, ok(b.change_bp) ? null : f.tone].filter(Boolean).join(" ") || null, title: ok(b.change_bp) ? "basis points" : null }, f.chg);
  };
  const mapName = (key) => { const b = boardOf(key), mp = mapOf(key); return (b && b.label) || (mp && mp.index) || (key === "spx" ? "S&P 500" : key.toUpperCase()); };
  /* green or red only when the figure as printed has a sign: "0.0%" stays white */
  const signOf = (x) => (/[1-9]/.test(pct(x)) ? Math.sign(x) : 0);
  const tone1 = (x) => (signOf(x) ? toneOf(x) : null);
  /* the day most figures share; a figure of another day says its own */
  const commonOf = (items) => {
    const n = new Map();
    items.forEach((b) => { if (b.as_of) n.set(b.as_of, (n.get(b.as_of) || 0) + 1); });
    return [...n.entries()].sort((a, b) => b[1] - a[1] || (b[0] > a[0] ? 1 : -1)).map((x) => x[0])[0] || "";
  };
  /* weekdays from one date to a later one (a figure's age against the day most figures share) */
  const bdays = (from, to) => {
    let d = K.dateOf(from), n = 0;
    const e = K.dateOf(to);
    if (isNaN(d) || isNaN(e)) return 0;
    while (d < e && n < 40) { d = new Date(d.getTime() + 864e5); if (d.getUTCDay() % 6 !== 0) n += 1; }
    return n;
  };
  /* the figures on the strip: none more than three weekdays older than the rest (FRED's Brent can lag a week); every
     figure stays in "All the figures" with its day */
  const fresh = (board) => { const c = commonOf(board); return board.filter((b) => !b.as_of || !c || bdays(b.as_of, c) <= 3); };
  const staleOf = (board) => { const f = fresh(board); return board.filter((b) => !f.includes(b)); };

  /* one name for a sector, everywhere on the page; the shorter ones where the whole one has no room (always, on a phone). Two small
     sectors that share a place on the map go by both names ("Energy+Financials") */
  const SEC_SHORT = { "Communication Services": "Comms", "Consumer Discretionary": "Discretionary", "Consumer Staples": "Staples", "Health Care": "Health", "Information Technology": "Tech" };
  const inWords = (id, f) => { const l = id.split("+").map(f), end = l.pop(); return l.length ? `${l.join(", ")} and ${end}` : end; }, secSay = (id) => inWords(id, (n) => (n === "Information Technology" ? "Technology" : n)), secShort = (id) => inWords(id, (n) => SEC_SHORT[n] || n);
  const NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  const count = (n) => NUM[n] || String(n);
  /* a company in a sentence: "Micron", not "Micron Technology"; "Deere", not "Deere &" */
  const brand = (n) => cleanName(n).replace(/\s*\((Class [A-Z]|[A-Z])\)$/, "").replace(/^(\S+) \((\S+)\)$/, "$2 $1").replace(/^The /, "")
    .replace(/(,?\s+(&\s+(Company|Companies|Co)|Corp|Corporation|Company|Companies|Inc|plc|Limited|Ltd|Group|Holdings|Platforms|Technologies|Technology|Design Systems|Sciences|Pharmaceuticals|International)\.?)+$/i, "").replace(/[\s&,]+$/, "");
  const gained = (r) => (r.c * r.m) / (1 + r.m);              // the day's change in a company's market value, $ billion: its close less its close before
  const abs1 = (x) => fmt.p1.format(Math.abs(x)), did = (x) => (x < 0 ? "fell" : "rose");
  const share = (x) => `${x >= 0.1 ? Math.round(100 * x) : (100 * x).toFixed(1)}%`;
  const capOf = (rows) => rows.reduce((a, r) => a + r.c, 0), moveIn = (rows) => rows.reduce((a, r) => a + r.c * r.m, 0) / (capOf(rows) || 1);
  const large = (rows) => rows.slice().sort((a, b) => b.c - a.c);
  /* an index's map as this page draws it: the companies whose market value holds (K.sized), and who was left out */
  const MAPS = new WeakMap();
  function mapOf(key) {
    const mp = K.mapOf(key);
    if (!mp) return null;
    if (!MAPS.has(mp)) { const rows = mp.rows.filter((r) => K.sized(r, mp.as_of)); MAPS.set(mp, Object.assign({}, mp, { rows, n: rows.length, out: large(mp.rows.filter((r) => !rows.includes(r))) })); }
    return MAPS.get(mp);
  }
  const secFrom = (rows, name) => ({ name, rows, cap: capOf(rows), move: moveIn(rows) });
  const sectorsOf = (mp) => [...new Set(mp.rows.map((r) => r.s))].map((s) => secFrom(mp.rows.filter((r) => r.s === s), s)).sort((a, b) => b.cap - a.cap);
  const secOf = (mp, id) => { const rows = mp && id ? mp.rows.filter((r) => id.split("+").includes(r.s)) : []; return rows.length ? secFrom(rows, id) : null; };
  /* how many went each way, by the move itself: the same count in the sentence and in the two figures of the picture */
  const ways = (rows) => ({ n: rows.length, up: rows.filter((r) => r.m > 0).length, down: rows.filter((r) => r.m < 0).length });
  /* the day in one sentence, by rule from the figures on the page: how many rose and, in orange like its line in the picture,
     what the index's fund did; then who moved the most value the fund's way */
  function storyOf(mp, b) {
    const { n, up, down } = ways(mp.rows), x = b && ok(b.change) && signOf(b.change) ? b.change : null;
    const most = Math.sign(up - down), lead = !most ? "As many rose as fell" : Math.max(up, down) / n < 0.55 ? `More ${most > 0 ? "rose than fell" : "fell than rose"}` : `Most companies ${most > 0 ? "rose" : "fell"}`;
    const way = x == null ? most || 1 : Math.sign(x), top = mp.rows.slice().sort((p, q) => way * (gained(q) - gained(p)))[0], big = top && way * gained(top) > 0.5;
    const alone = big ? `${brand(top.n)} alone ${way < 0 ? "lost" : "added"} ${money(Math.abs(gained(top)))} of market value.` : "";
    return { head: x == null ? [lead] : [`${lead},`, `${!most ? "and" : Math.sign(x) === most ? "and" : "yet"} the ${labelOf(b)} ${did(x)}${Math.sign(x) === most ? " too" : ""}`],
      line: [`${up} of the ${n} companies gained on ${weekday(mp.as_of)}. ${alone}`, alone || `${up} of ${n} companies gained.`, big ? `${brand(top.n)} ${way < 0 ? "lost" : "added"} ${money(Math.abs(gained(top)))} of value.` : ""] };
  }
  /* by sector: how many went one way, and the sector whose value times move weighs the most the index's way */
  function mapStory(mp, b) {
    const secs = sectorsOf(mp), all = capOf(mp.rows), sum = moveIn(mp.rows), dir = signOf(b && ok(b.change) ? b.change : sum) || 1;
    const up = secs.filter((s) => signOf(s.move) > 0).length, down = secs.filter((s) => signOf(s.move) < 0).length, n = secs.length;
    const top = secs.slice().sort((x, y) => (y.cap * y.move - x.cap * x.move) * dir)[0], other = dir < 0 ? up : down, same = dir < 0 ? down : up, against = other > same && Math.sign(sum) === dir;
    return { head: [`${count(against ? other : same)} of ${n} sectors ${(against ? -dir : dir) < 0 ? "fell" : "rose"},`, against ? `yet ${secSay(top.name)} outweighed them` : `and ${secSay(top.name)} ${dir < 0 ? "weighed" : "added"} the most`],
      line: [`${secSay(top.name)} is ${Math.round((100 * top.cap) / all)}% of the value and ${did(top.move)} ${abs1(top.move)}.`] };
  }
  function sectorStory(mp, s) {
    const dir = signOf(s.move), { n, up, down } = ways(s.rows), same = n - up - down;
    const top = s.rows.slice().sort((x, y) => (y.c * y.m - x.c * x.m) * (dir || 1))[0], part = `${share(s.cap / capOf(mp.rows))} of the value`;
    const how = n === 1 ? "One company" : up === n || down === n ? `All ${n} companies ${up ? "rose" : "fell"}` : `${up} of its ${n} companies rose, ${down} fell${same ? `, ${same} unchanged` : ""}`;
    return { head: dir ? [`${secSay(s.name)} ${did(s.move)} ${abs1(s.move)},`, n > 1 ? `and ${brand(top.n)} ${dir < 0 ? "weighed" : "added"} the most` : "with one company on the map"] : [`${secSay(s.name)} hardly moved`], line: [`${how}. ${part}.`, `${how}.`, `${up} of ${n} rose.`] };
  }

  /* ================================================================ the color of a move */
  /* made in OKLCH, so equal steps look equal: graphite at zero, then one clean hue each way, its chroma ahead of its light so a
     small move is already a calm green or red and never brown. From 3% on the color is full; white type reads on all of it */
  const FULL = 0.03, LUT = [], STEPS = 600;
  function heat(m) {
    const i = Math.round((clamp((m || 0) / FULL, -1, 1) * 0.5 + 0.5) * STEPS);
    if (LUT[i]) return LUT[i];
    const v = (i / STEPS) * 2 - 1, t = Math.abs(v), down = v < 0, H = ((down ? 13 + 8 * Math.min(1, t * 1.4) : 156) * Math.PI) / 180;
    const L = 0.262 + ((down ? 0.53 : 0.525) - 0.262) * t ** 0.85, gray = 1 - t ** 0.5, near = Math.min(1, t / 0.085);
    let C = (down ? 0.195 : 0.14) * t ** 0.56 * (0.3 + 0.7 * near * near * (3 - 2 * near)), lin;             // under a quarter of a point: almost graphite
    for (;;) {                                                      // in gamut, by giving up chroma only
      const a = C * Math.cos(H) - 0.001 * gray, b = C * Math.sin(H) - 0.007 * gray;
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, k = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      lin = [4.0767416621 * l - 3.3077115913 * k + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * k - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * k + 1.707614701 * s];
      if (C <= 0 || lin.every((x) => x >= -0.0005 && x <= 1.0005)) break;
      C -= 0.004;
    }
    return (LUT[i] = `rgb(${lin.map((x) => Math.round(255 * clamp(x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055, 0, 1))).join(", ")})`);
  }

  /* ================================================================ the marks */
  /* one picture holds every company's mark in white, cut and halved beforehand (tools/sym_sheet.py). Should it not come, the
     single files stand in, for the symbols whose outline is enough; any other company is written as its ticker */
  const SYM = { at: new Map(), pic: null, wait: null };
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.decoding = "async"; i.onload = () => (i.decode ? i.decode().then(() => res(i), () => res(i)) : res(i)); i.onerror = rej; i.src = src; });
  const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
  function marks() {
    if (!SYM.wait) SYM.wait = Promise.all([json("logos/sym/sheet.json"), loadImg("logos/sym/sheet.webp").then((i) => (window.createImageBitmap ? createImageBitmap(i).catch(() => i) : i))]).then(([at, pic]) => {
      Object.entries(at).forEach(([t, k]) => SYM.at.set(t, Object.assign(k, { pic })));
    }).catch(() => json("logos/sym/index.json").then((all) => Promise.all(Object.entries(all).filter(([, k]) => k.mono).map(([t]) => loadImg(`logos/sym/${t.replace(/\./g, "_")}.png`).then((i) => {
      const pic = h("canvas", { width: i.naturalWidth, height: i.naturalHeight }), g = pic.getContext("2d");
      g.drawImage(i, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = WHITE; g.fillRect(0, 0, pic.width, pic.height);
      SYM.at.set(t, { r: pic.width / pic.height, m: 14, pic, l: [[0, 0, pic.width, pic.height]] });
    }).catch(() => {})))).catch(() => {}));
    return SYM.wait;
  }
  function drawMark(g, k, x, y, w, hgt, dpr) {
    let m = k.l[0];
    for (let i = 1; i < k.l.length && k.l[i][2] >= w * dpr * 0.98; i++) m = k.l[i];
    g.drawImage(k.pic, m[0], m[1], m[2], m[3], x, y, w, hgt);
  }
  /* a mark's size for a side of `s`: the same weight of ink whatever its proportions, inside w × hgt */
  function inkSize(ar, s, w, hgt) {
    const lh = ar > 1.9 ? (1.5 * s) / Math.sqrt(ar) : s / Math.sqrt(clamp(ar, 0.72, 1.35)), k = Math.min(1, w / (lh * ar), hgt / lh);
    return [lh * ar * k, lh * k];
  }

  /* ---------------------------------------------------------------- type on the canvas */
  let CX = null;
  const FONTS = new Map(), WIDTHS = new Map();
  const font = (weight, px) => { const q = Math.round(px * 4), key = weight * 10000 + q; let f = FONTS.get(key); if (!f) { f = `${weight} condensed ${q / 4}px "Instrument Sans", system-ui, sans-serif`; FONTS.set(key, f); } return f; };
  /* a text's width for each px of its size, condensed */
  function em(s, weight) {
    const key = `${weight}${s}`;
    let v = WIDTHS.get(key);
    if (v == null) {
      if (!CX) CX = document.createElement("canvas").getContext("2d");
      CX.font = font(weight, 100);
      WIDTHS.set(key, v = CX.measureText(s).width / 100);
    }
    return v;
  }

  /* ================================================================ what an object says at rest */
  /* a disc or a box of w × h, everything from its middle. Three layouts, by the size alone. Large: the mark, the ticker, the move (a
     disc has them in the middle; a box has the mark at the top left and the words at the bottom left). Medium: the mark over the
     ticker, in the middle. Small: one of the two, in the middle; the mark, unless it is a lone letter that would read as someone
     else's ticker (k.s) or too fine to read there. `sure`: what it says can be read. Never under `min` px. `bare`: the mark only */
  const bareLay = (w, hgt) => ({ W: w, H: hgt, al: 0, lx: 0, ly: 0, lw: 0, lh: 0, at: 0, tx: 0, ty: 0, ft: 0, am: 0, mx: 0, my: 0, fm: 0, sure: true });
  function fitBox(w, hgt, round, n, min, bare) {
    const o = bareLay(w, hgt), k = SYM.at.get(n.t), s = Math.min(w, hgt), reads = (z) => z && Math.max(z[0], z[1]) >= k.m - 0.01 && Math.min(z[0], z[1]) >= 4;
    const mark = (z, x, y) => { o.al = 1; o.lw = z[0]; o.lh = z[1]; o.lx = x; o.ly = y; }, tick = (ft, x, y) => { o.at = 1; o.ft = ft; o.tx = x; o.ty = y; }, move = (fm, x, y) => { o.am = 1; o.fm = fm; o.mx = x; o.my = y; };
    if (s < 9) { o.sure = false; return o; }
    if (!round && !bare && w >= 4.1 * min && hgt >= 4.5 * min) {
      const m = Math.sqrt(w * hgt), p = clamp(2.6 + 0.045 * m, 5, 16), iw = w - 2 * p, ih = hgt - 2 * p, L = -w / 2, T = -hgt / 2, air = clamp(0.05 * m, 4, 14);
      const fm = Math.max(min, Math.min(3 + 0.158 * m, 66, iw / n.mw, ih * 0.42)), ft = Math.max(min, Math.min(0.62 * fm, iw / n.tw)), two = 0.7 * ft + 3 + 0.3 * ft + 0.7 * fm;
      tick(ft, L + p, -T - p - 0.7 * fm - 3 - 0.3 * ft); move(fm, L + p - 0.03 * fm, -T - p);
      const z = k && inkSize(k.r, clamp(0.2 * m, 13, 54), iw, ih - two - air);
      if (z && Math.max(z[0], z[1]) >= Math.min(k.m, 28) && Math.min(z[0], z[1]) >= 5) mark(z, L + p + z[0] / 2, T + p + z[1] / 2);
      return o;
    }
    const wide = (y) => (round ? 2 * Math.sqrt(Math.max(0, (s * s) / 4 - y * y)) - 2.5 : w - 7), T1 = !bare && s >= (round ? 3.9 : 2.75) * min, M1 = round && !bare && s >= 6.2 * min;
    const ft = clamp((M1 ? 0.13 : 0.2) * s, min, M1 ? 30 : 18), fm = clamp(0.15 * s, min, 34);
    let z = k ? inkSize(k.r, (M1 ? 0.33 : T1 ? 0.38 : 0.54) * s, (T1 ? 0.62 : k.r > 3 ? 0.84 : 0.74) * (round ? s : w - 2), 0.6 * s) : null;
    if (z && !T1) { const up = k.m / Math.max(z[0], z[1]); if (up > 1 && up < 1.3 && up * Math.hypot(z[0], z[1]) < 0.94 * s) z = [z[0] * up, z[1] * up]; }     // a little larger, when that is all it needs to read
    if (z && T1 && reads(z)) {
      const g1 = 0.05 * s + 1, g2 = 0.034 * s + 2, tall = z[1] + g1 + 0.71 * ft + (M1 ? g2 + 0.71 * fm : 0), y0 = -tall / 2 - (M1 ? 0.012 * s : 0), yt = y0 + z[1] + g1 + 0.71 * ft;
      if (n.tw * ft <= wide(yt)) { mark(z, 0, y0 + z[1] / 2); tick(ft, -n.tw * ft / 2, yt); if (M1) move(fm, -n.mw * fm / 2, y0 + tall); return o; }
      z = k.s ? null : z;
    }
    if (z && reads(z) && (!k.s || bare) && !T1) { mark(z, 0, 0); return o; }
    const f = clamp(0.28 * s, min, 34), two = round && (M1 || s >= 5 * min);
    if (!bare && n.tw * f <= wide(0.36 * f) && 0.72 * f <= hgt - 5) { if (two) { tick(f, -n.tw * f / 2, -0.02 * s); move(fm, -n.mw * fm / 2, 0.06 * s + 0.72 * fm); } else tick(f, -n.tw * f / 2, 0.355 * f); return o; }
    o.sure = false;
    if (z || (z = k ? inkSize(k.r, 0.54 * s, 0.74 * s, 0.6 * s) : null)) mark(z, 0, 0);
    return o;
  }
  /* in flight an object is a small disc with its mark alone */
  function foldLay(d, n) { const o = bareLay(d, d), k = SYM.at.get(n.t); if (k) { const z = inkSize(k.r, 0.56 * d, 0.76 * d, 0.62 * d); if (z[0] >= 6) { o.al = 1; o.lw = z[0]; o.lh = z[1]; } } return o; }

  /* between two of these, on an object that is now w × h: the mark travels and resizes with it, a word it has in both moves, a
     word it has in one comes or goes */
  const PARTS = [["al", "lx", "ly", "lw", "lh"], ["at", "tx", "ty", "ft"], ["am", "mx", "my", "fm"]];
  function blend(a, b, t, w, hgt, o) {
    const sa = Math.sqrt((w * hgt) / (a.W * a.H)), sb = Math.sqrt((w * hgt) / (b.W * b.H)), at = [w / a.W, hgt / a.H, sa, sa], bt = [w / b.W, hgt / b.H, sb, sb];
    o.W = w; o.H = hgt;
    for (const p of PARTS) {
      const A = a[p[0]], B = b[p[0]];
      o[p[0]] = mix(A, B, t);
      for (let i = 1; i < p.length; i++) o[p[i]] = A < 0.02 ? b[p[i]] * bt[i - 1] : B < 0.02 ? a[p[i]] * at[i - 1] : mix(a[p[i]] * at[i - 1], b[p[i]] * bt[i - 1], t);
    }
    return o;
  }
  /* the shape: a disc (q 1), a box with 2px corners (q 0), anything between */
  function outline(g, x, y, w, hgt, q, grow = 0) {
    const r = Math.min(w, hgt) / 2, c = Math.max(0, mix(Math.min(2, r), r, clamp(q, 0, 1)) + grow);
    g.beginPath();
    if (q > 0.999 && Math.abs(w - hgt) < 0.5) g.arc(x, y, r + grow, 0, 6.2832); else g.roundRect(x - w / 2 - grow, y - hgt / 2 - grow, w + 2 * grow, hgt + 2 * grow, c);
  }
  /* one object: lay, what it says; alpha, how far it stands back (it dims toward the ground, it never turns to glass); words, how
     much of its words shows; ring, a line of ground round it, so what crosses stays apart */
  function paintOne(g, dpr, n, x, y, w, hgt, q, lay, color, alpha, words, ring) {
    if (w < 0.7 || hgt < 0.7) return;
    if (ring || alpha < 0.995) { g.globalAlpha = 1; g.fillStyle = GROUND; outline(g, x, y, w, hgt, q, ring); g.fill(); }
    g.globalAlpha = alpha; g.fillStyle = color; outline(g, x, y, w, hgt, q); g.fill();
    const k = SYM.at.get(n.t);
    if (k && lay.al > 0.02 && lay.lw > 2) { g.globalAlpha = alpha * lay.al; drawMark(g, k, x + lay.lx - lay.lw / 2, y + lay.ly - lay.lh / 2, lay.lw, lay.lh, dpr); }
    g.fillStyle = WHITE;
    if (lay.at * words > 0.02) { g.globalAlpha = alpha * lay.at * words; g.font = font(600, lay.ft); g.fillText(n.t, x + lay.tx, y + lay.ty); }
    if (lay.am * words > 0.02) { g.globalAlpha = alpha * lay.am * words; g.font = font(700, lay.fm); g.fillText((n.f || n).mv, x + lay.mx, y + lay.my); }
    g.globalAlpha = 1;
  }
  const facts = (t, m) => { const mv = pct(m); return { t, m, mv, tw: em(t, 600), mw: em(mv, 700), color: heat(m) }; };
  /* a company's disc by itself (the lists, its card), in the picture's own ink */
  const moveOf = (t) => { const r = rowOf(t), m = moverOf(t); return r ? r.r.m : m ? m.move : 0; };
  function face(t, m = moveOf(t), cls = "") {
    const cv = h("canvas", { class: `mk-face${cls ? ` ${cls}` : ""}`, "aria-hidden": "true" });
    cv.draw = () => {
      const px = cv.offsetWidth, dpr = Math.min(3, window.devicePixelRatio || 1);
      if (!px) return;
      cv.width = cv.height = Math.round(px * dpr);
      const g = cv.getContext("2d"), n = facts(t, m);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = "high";
      paintOne(g, dpr, n, px / 2, px / 2, px, px, 1, fitBox(px, px, true, n, 13, true), n.color, 1, 1, 0);
    };
    return cv;
  }

  /* ================================================================ springs */
  /* critically damped and solved exactly: no overshoot, the same at any frame rate, turned at any moment without a jolt */
  function glide(s, v, to, w, dt, tol) {
    let on = false;
    for (let i = 0; i < s.length; i++) {
      const d = s[i] - to[i];
      if (!d && !v[i]) continue;
      const wi = w[i], e = Math.exp(-wi * dt), c = v[i] + wi * d, u = tol[i];
      s[i] = to[i] + (d + c * dt) * e; v[i] = (v[i] - wi * c * dt) * e;
      if (Math.abs(s[i] - to[i]) < u && Math.abs(v[i]) < 25 * u) { s[i] = to[i]; v[i] = 0; } else on = true;
    }
    return on;
  }
  const TOL = [0.04, 0.04, 0.04, 0.04, 0.002, 0.002];
  class Sp {
    constructor(x, w = 10) { this.x = this.t = x; this.v = 0; this.w = w; }
    set(x) { this.x = this.t = x; this.v = 0; }
    step(dt) {
      const d = this.x - this.t;
      if (!d && !this.v) return false;
      const e = Math.exp(-this.w * dt), c = this.v + this.w * d;
      this.x = this.t + (d + c * dt) * e; this.v = (this.v - this.w * c * dt) * e;
      if (Math.abs(this.x - this.t) < 0.0004 && Math.abs(this.v) < 0.01) { this.x = this.t; this.v = 0; return false; }
      return true;
    }
  }

  /* ================================================================ where everyone stands: by the day's move */
  /* the axis: an inverse hyperbolic sine, near even under m0, then slower, so the many small moves have room; past 5% slower again, so a
     fall of 13% still shows and does not stand alone. `even` (a few companies alone in the picture): no stretch of the axis where
     none of them stands takes more than a sixth of it */
  function scaleOf(ms, m0, even) {
    const k5 = Math.asinh(0.05 / m0), raw = (m) => { const y = Math.asinh(Math.abs(m) / m0); return Math.sign(m) * (y > k5 ? k5 + 0.5 * (y - k5) : y); };
    const back = (y) => { const a = Math.abs(y); return Math.sign(y) * m0 * Math.sinh(a > k5 ? k5 + 2 * (a - k5) : a); };
    if (!even) return { f: raw, inv: back };
    const xs = [...new Set([0, ...ms].map(raw))].sort((a, b) => a - b), cap = (xs[xs.length - 1] - xs[0]) / 6, at = xs.map(() => 0);
    for (let i = 1; i < xs.length; i++) at[i] = at[i - 1] + Math.min(cap, xs[i] - xs[i - 1]);
    const via = (a, b, x) => { let i = 1; while (i < a.length - 1 && x > a[i]) i++; if (a.length < 2 || x < a[0]) return b[0] + x - a[0]; if (x > a[a.length - 1]) return b[b.length - 1] + x - a[a.length - 1]; return b[i - 1] + ((x - a[i - 1]) * (b[i] - b[i - 1])) / (a[i] - a[i - 1] || 1); };
    return { f: (m) => via(xs, at, raw(m)), inv: (y) => back(via(at, xs, y)) };
  }
  /* every company at its move along the axis (length L), piled round the middle of the breadth B, none over another, none over a text
     (obs), on the side of the middle it has in the other index (o.side), so the ones in both barely stir; the largest scale that fits.
     A disc may stand at most 0.1 points (the precision of the printed moves) and `tol` px from its exact place, never across zero.
     o.least: under it a disc says nothing, so none is smaller */
  function swarm(rows, L, B, o) {
    const { f, inv } = scaleOf(o.dom, o.m0, o.even), lo = f(Math.min(-0.002, ...o.dom)), hi = f(Math.max(0.002, ...o.dom)), order = large(rows), g = o.gap;
    const run = (k, tol) => {
      const rad = (r) => Math.max(o.least(r) / 2, k * Math.sqrt(r.c)), end = (at) => Math.max(8, ...rows.filter((r) => Math.abs(f(r.m) - at) < 0.3).map(rad));
      const a = o.a + end(lo), b = L - o.b - end(hi);
      if (b - a < 40) return null;
      const U = (m) => a + ((b - a) * (f(m) - lo)) / (hi - lo), z = U(0), P = [], obs = o.obs.map((q) => (q.m == null ? q : Object.assign({}, q, { u0: U(q.m) + q.d0, u1: U(q.m) + q.d1 })));
      for (const d of order) {
        const r = rad(d), u = U(d.m), c0 = Math.min(B - o.v1 - r, Math.max(o.v0 + r, o.mid)), us = [u], side = o.side ? o.side(d.t) : 0;
        if (tol) {
          const u0 = Math.max(d.m > 0 ? z + 1 : -1e9, U(d.m - 0.001), u - tol), u1 = Math.min(d.m < 0 ? z - 1 : 1e9, U(d.m + 0.001), u + tol);
          for (const q of [0.33, 0.66, 1]) us.push(u + (u0 - u) * q, u + (u1 - u) * q);
        }
        let best = 1e9, bu = 0, bv = 0;
        for (const x of us) {
          const near = P.filter((p) => Math.abs(p.u - x) < p.r + r + g), cs = [c0], du = 0.6 * Math.abs(x - u);
          for (const p of near) { const s = p.r + r + g, dv = Math.sqrt(Math.max(0, s * s - (p.u - x) * (p.u - x))); cs.push(p.v + dv, p.v - dv); }
          for (const q of obs) if (x + r > q.u0 && x - r < q.u1) cs.push(q.v0 - r, q.v1 + r);
          for (const v of cs) {
            const cost = Math.abs(v - c0) + du + (side && (v - o.mid) * side < 0 ? 0.6 * r + 12 : 0);
            if (cost >= best || v - r < o.v0 - 0.01 || v + r > B - o.v1 + 0.01) continue;
            if (near.some((p) => { const e = p.r + r + g; return (p.u - x) * (p.u - x) + (p.v - v) * (p.v - v) < e * e - 0.01; })) continue;
            if (obs.some((q) => { const dx = Math.max(q.u0 - x, 0, x - q.u1), dy = Math.max(q.v0 - v, 0, v - q.v1); return dx * dx + dy * dy < r * r - 0.01; })) continue;
            best = cost; bu = x; bv = v;
          }
        }
        if (best === 1e9) return null;
        P.push({ u: bu, v: bv, r, t: d.t });
      }
      return { P, U, z, a, b, k, inv: (u) => inv(lo + ((u - a) / (b - a)) * (hi - lo)) };
    };
    let k0 = 0.1, k1 = Math.min(o.kMax, o.rMax / Math.sqrt(order[0].c)), got = run(k0, o.tol);     // the largest at most rMax: the scale stops there
    for (let i = 0; i < 11; i++) { const k = i === 0 ? k1 : (k0 + k1) / 2, x = run(k, o.tol); if (x) { got = x; k0 = k; } else k1 = k; if (k1 - k0 < 0.008 * k1) break; }
    return got;
  }
  /* the largest companies, in tens, that this room can name: each has at least `need` px² when they share it (and at least `few`) */
  function most(rows, room, need, few = 0) {
    const l = large(rows);
    let sum = 0, n = 0;
    l.forEach((r, i) => { sum += r.c; if ((r.c * room) / sum >= need || i < few) n = i + 1; });
    return l.length - n < 6 ? l : l.slice(0, Math.max(few, n - (n % 10)));
  }

  /* ================================================================ where everyone stands: by sector */
  /* a squarified treemap in two steps: cut() chooses the strips for a shape, place() lays them out for any weights */
  function cut(items, w, hgt, tail) {
    const rows = [], rest = items.filter((it) => it.v > 0).sort((a, b) => b.v - a.v), total = rest.reduce((a, b) => a + b.v, 0);
    if (!total || w <= 0 || hgt <= 0) return rows;
    const k = (w * hgt) / total, worst = (sum, mx, mn, side) => { const s = sum * k; return Math.max((side * side * mx * k) / (s * s), (s * s) / (side * side * mn * k)); };
    for (let i = 0; i < rest.length;) {
      if (tail && rest.length - i <= 6) return [...rows, ...cutTail(rest.slice(i), w, hgt, k, tail).rows];
      const side = Math.min(w, hgt), keys = [rest[i].k], mx = rest[i].v, v = w >= hgt;
      let sum = mx, mn = mx, j = i + 1;
      while (j < rest.length && worst(sum + rest[j].v, mx, rest[j].v, side) <= worst(sum, mx, mn, side)) { mn = rest[j].v; sum += mn; keys.push(rest[j].k); j++; }
      rows.push({ v, keys });
      if (v) w -= (sum * k) / hgt; else hgt -= (sum * k) / w;
      i = j;
    }
    return rows;
  }
  /* the last sectors, the small ones, every way they can be cut: the one whose boxes are the best shaped and wide enough for their
     names. need: [a name's width, a header's height, a sector's height] */
  function cutTail(list, w, hgt, k, need) {
    let best = { c: list.length ? Infinity : 0, rows: [] };
    if (!list.length || w <= 0 || hgt <= 0) return best;
    for (const v of [true, false]) for (let n = 1, sum = 0; n <= list.length; n++) {
      sum += list[n - 1].v;
      const thick = (sum * k) / (v ? hgt : w);
      let c = 0;
      for (let i = 0; i < n; i++) { const len = (list[i].v * k) / thick, bw = v ? thick : len, full = v ? len : thick, bh = Math.max(1, full - need[1]); c += Math.max(bw / bh, bh / bw) + Math.max(0, need[0] - bw) / 3 + Math.max(0, need[2] - full) / 3 + (bw < 0.62 * need[0] ? 9 : 0); }
      if (c >= best.c) continue;
      const sub = cutTail(list.slice(n), v ? w - thick : w, v ? hgt : hgt - thick, k, need);
      if (c + sub.c < best.c) best = { c: c + sub.c, rows: [{ v, keys: list.slice(0, n).map((it) => it.k) }, ...sub.rows] };
    }
    return best;
  }
  /* the same strips as another map's, for as long as its boxes stay well shaped, then the best ones for what is left: so the
     large companies keep their neighbors from one index to the other */
  function cutLike(rows0, items, w, hgt, limit, tail) {
    const v = new Map(items.filter((it) => it.v > 0).map((it) => [it.k, it.v])), old = new Set(rows0.flatMap((r) => r.keys)), out = [], done = new Set();
    const total = [...v.values()].reduce((a, b) => a + b, 0), k = total ? (w * hgt) / total : 0, fresh0 = items.filter((it) => it.v > 0 && !old.has(it.k)).sort((a, b) => b.v - a.v);
    for (const r of rows0) {
      const keys = r.keys.filter((x) => v.has(x));
      if (!keys.length) continue;
      const least = Math.min(...keys.map((x) => v.get(x)));
      fresh0.filter((it) => it.v >= least && !done.has(it.k)).forEach((it) => { const i = keys.findIndex((x) => v.get(x) < it.v); keys.splice(i < 0 ? keys.length : i, 0, it.k); });
      const thick = (keys.reduce((a, x) => a + v.get(x), 0) * k) / (r.v ? hgt : w);
      if (keys.some((x) => { const len = (v.get(x) * k) / thick; return Math.max(len / thick, thick / len) > limit; })) break;
      out.push({ v: r.v, keys });
      keys.forEach((x) => done.add(x));
      if (r.v) w -= thick; else hgt -= thick;
    }
    return [...out, ...cut(items.filter((it) => !done.has(it.k)), w, hgt, tail)];
  }
  function place(rows, val, x, y, w, hgt, each) {
    let left = 0;
    rows.forEach((r) => r.keys.forEach((k) => { left += val(k); }));
    rows.forEach((r) => {
      const s = r.keys.reduce((a, k) => a + val(k), 0), part = left > 1e-9 ? Math.min(1, s / left) : 0, thick = (r.v ? w : hgt) * part;
      let at = r.v ? y : x;
      r.keys.forEach((k) => { const len = s > 1e-9 ? ((r.v ? hgt : w) * val(k)) / s : 0; if (r.v) each(k, x, at, thick, len); else each(k, at, y, len, thick); at += len; });
      if (r.v) { x += thick; w -= thick; } else { y += thick; hgt -= thick; }
      left -= s;
    });
  }

  /* the map of these sectors in W × H: its sectors (zones) and its companies' boxes, from the middle. The headers and channels are paid
     for by the whole map, so a box is as large as its value in every sector. secs: [{ name, rows (the ones drawn), all }] */
  function treemap(secs, W, H, phone, like) {
    const G = phone ? { ch: 6, hMin: 14, hMax: 20, hK: 0.05, need: [96, 20, 50], gap: 1.5 } : { ch: 10, hMin: 15, hMax: 26, hK: 0.06, need: [124, 24, 62], gap: 2 };
    const L = { zones: [], box: new Map(), sTopo: null, bTopo: new Map(), G, W, H, zoneOf: new Map() }, val = new Map(), dem = new Map(), over = new Map(secs.map((s) => [s.name, 0])), capD = new Map(secs.map((s) => [s.name, capOf(s.rows)])), tot = [...capD.values()].reduce((a, b) => a + b, 0), R = new Map();
    secs.forEach((s) => s.rows.forEach((r) => { val.set(r.t, r.c); L.zoneOf.set(r.t, s.name); }));
    for (let i = 0; i < 6; i++) {
      const free = (W + G.ch) * H - [...over.values()].reduce((a, b) => a + b, 0), its = secs.map((s) => { dem.set(s.name, (free * capD.get(s.name)) / tot + over.get(s.name)); return { k: s.name, v: dem.get(s.name) }; }).sort((a, b) => b.v - a.v);
      L.sTopo = like ? cutLike(like.sTopo, its, W + G.ch, H, 3.2, G.need) : cut(its, W + G.ch, H, G.need);
      place(L.sTopo, (n) => dem.get(n), 0, 0, W + G.ch, H, (n, x, y, w, hh) => { const z = head({ x, y, w: w - G.ch, h: hh }, G); over.set(n, mix(over.get(n), G.ch * hh + z.band * z.w, i ? 0.7 : 1)); R.set(n, z); });
    }
    secs.forEach((s) => {
      const z = Object.assign(R.get(s.name), { name: s.name, s: s.all }), its = s.rows.map((r) => ({ k: r.t, v: r.c })), w = z.w + G.gap, hh = z.h - z.band + G.gap, was = like && like.bTopo.get(s.name);
      const topo = was ? cutLike(was, its, w, hh, 3.3) : cut(its, w, hh);
      L.zones.push(z); L.bTopo.set(s.name, topo);
      place(topo, (t) => val.get(t), z.x, z.y + z.band, w, hh, (t, x, y, bw, bh) => { const a = Math.max(0.5, bw - G.gap), b = Math.max(0.5, bh - G.gap); L.box.set(t, { x: x + a / 2, y: y + b / 2, w: a, h: b, q: 0 }); });
      /* its name and move: the whole name where there is room, the short one else, a little smaller before anything is dropped */
      z.mv = pct(z.s.move);
      const at = (f) => [...(phone ? [] : [secSay(s.name)]), secShort(s.name), ...(s.name.includes("+") ? [`${NUM[s.name.split("+").length]} others`] : [])].find((x) => (em(x, 700) + 0.32 + em(z.mv, 700)) * f <= z.w + 1);
      z.f0 = z.f;
      while (!(z.say = at(z.f)) && z.f > 13) z.f = Math.max(13, z.f - 0.5);
    });
    if (phone) L.zones.forEach((z) => { z.f = Math.min(...L.zones.filter((q) => Math.abs(q.y - z.y) < 2).map((q) => q.f)); });     // one size a row
    return L;
  }
  /* a sector's header: its size from the sector's own, its air over it only under another sector */
  function head(z, G) {
    const f = clamp(5 + G.hK * Math.sqrt(Math.max(0, z.w * z.h)), G.hMin, G.hMax), pad = (G.ch + 1) * clamp(z.y / 12, 0, 1), band = Math.min(pad + 1.14 * f + 4, 0.66 * z.h);
    return Object.assign(z, { f, base: z.y + band - 0.28 * f - 4, band });
  }
  /* the map of a state: the sectors with the companies that have room to be named, and the largest of each in any case; two sectors too
     small for a name of their own share one. Another index keeps the strips of the first, or its first strip, or none: whichever names
     the most sectors and companies */
  function sectorMap(mp, zoom, W, H, phone, like) {
    const all = zoom ? secOf(mp, zoom).rows : mp.rows, tops = like ? [like.sTopo, like.sTopo.slice(0, 1), []] : [null], least = phone ? 18 : 19;
    let best = null;
    tops.forEach((top) => {
      const on = new Set(most(all, 0.88 * W * H, phone ? 640 : 960).map((r) => r.t)), from = top && Object.assign({}, like, { sTopo: top });
      let ids = zoom ? [zoom] : sectorsOf(mp).map((s) => s.name), map = null;
      for (let i = 0; i < 16; i++) {
        map = treemap(ids.map((id) => { const s = secOf(mp, id), rows = s.rows.filter((r) => on.has(r.t)); return { name: id, all: s, rows: rows.length ? rows : large(s.rows).slice(0, 1) }; }), W, H, phone, from);
        const bad = map.zones.filter((z) => !z.say || !z.s.rows.some((r) => on.has(r.t))).sort((p, q) => p.s.cap - q.s.cap), thin = [...on].filter((t) => { const b = map.box.get(t); return !b || Math.min(b.w, b.h) < least; });
        if (bad.length && ids.length > 3) {
          const a = bad[0], b = map.zones.filter((z) => z !== a).sort((p, q) => p.s.cap - q.s.cap)[0];
          ids = [...ids.filter((x) => x !== a.name && x !== b.name), `${a.name}+${b.name}`.split("+").sort().join("+")];
        } else if (thin.length) thin.forEach((t) => on.delete(t));         // no room to be named after all
        else break;
      }
      const score = map.box.size + 8 * map.zones.filter((z) => z.say && !z.name.includes("+")).length;
      if (!best || score > best.score) best = { map, score };
    });
    return best.map;
  }

  /* ================================================================ the picture */
  const TICKS = [-0.1, -0.05, -0.03, -0.02, -0.01, -0.005, 0, 0.005, 0.01, 0.02, 0.03, 0.05, 0.1], TICK_RANK = [0, -0.01, 0.01, -0.03, 0.03, -0.1, 0.1, -0.02, 0.02, -0.05, 0.05, -0.005, 0.005];
  const tickText = (m) => (m === 0 ? "0%" : `${m > 0 ? "+" : MINUS}${+(Math.abs(m) * 100).toFixed(1)}%`);
  const FLY = [9, 8.4, 17, 17, 17, 17], OPEN = [9.4, 9, 11, 11, 11, 11], SLIDE = [8.4, 8.4, 8.4, 8.4, 8.4, 8.4], HAND = [13, 13, 13, 13, 13, 13];     // springs: x, y, w, h, corner, words
  /* o: onRead(what is in hand or null), onBox(ticker), onSector(name) */
  function picture(o) {
    const T = { o, st: null, goal: null, by: new Map(), ds: [], W: 0, H: 0, phone: false, dpr: 1, hot: null, pick: null, sec: null, mu: null, over: false, key: false, titles: [], notes: { list: [], note: "" }, tally: null,
      live: false, raf: 0, last: 0, seen: true, cache: new Map(), clock: 0 };
    T.cv = h("canvas", { class: "mk-cv", "aria-hidden": "true" });
    const num = (side) => { const f = h("b", {}), w = h("span", {}), s = h("small", {}); return { el: h("p", { class: `mk-n is-${side}` }, h("span", { class: "in" }, f, w, s)), f, w, s }; };
    T.nL = num("down"); T.nR = num("up");
    T.keys = h("div", { class: "mk-keys" });
    T.el = h("div", { class: "mk-pic", role: "group" }, T.cv, T.nL.el, T.nR.el, T.keys);
    /* what is not a company: the axis's two ends and how far it stands upright (phones), its colors and figures, the fund's line, the
       zero line, the names */
    T.ax = { x0: new Sp(0, 8), y0: new Sp(0, 8), x1: new Sp(0, 8), y1: new Sp(0, 8), up: new Sp(0, 8), a: new Sp(0, 9), k: new Sp(1, 8) };
    T.th = { u: new Sp(0, 9), len: new Sp(0, 9), a: new Sp(0, 10) };
    T.z = new Sp(0, 9); T.zu = new Sp(0, 9); T.na = new Sp(0, 9); T.fig = new Sp(0, 9);
    T.tick = new Map(TICKS.map((m) => [m, { a: new Sp(0, 10), p: new Sp(0, 9) }]));
    T.ring = { s: [0, 0, 1, 1, 1], v: [0, 0, 0, 0, 0], a: new Sp(0, 14) };

    T.size = () => {
      const W = T.el.clientWidth, H = T.el.clientHeight;
      if (!W || !H) return false;
      T.W = W; T.H = H; T.phone = W < 600; T.min = T.phone ? 13 : 14; T.dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      const w = Math.round(W * T.dpr), hh = Math.round(H * T.dpr);
      if (T.cv.width !== w || T.cv.height !== hh) { T.cv.width = w; T.cv.height = hh; }
      T.g = T.cv.getContext("2d");
      return true;
    };

    /* ---- the arrangement a state asks for: pure geometry, kept */
    const idOf = (st) => `${st.key}|${st.view}|${st.zoom || ""}|${st.focus ? st.focus.id : ""}|${T.W}|${T.H}`;
    T.plan = (st) => {
      const id = idOf(st);
      let g = T.cache.get(id);
      if (!g) { g = st.view === "sector" ? bySector(st) : byMove(st); if (T.cache.size > 30) T.cache.clear(); T.cache.set(id, g); }
      return g;
    };
    const FOOT = 28, ENDS = ["x0", "y0", "x1", "y1"], whole = (st, view) => Object.assign({}, st, { view, zoom: null, focus: null });
    function byMove(st) {
      const { W, H, phone, min } = T, alone = !!st.focus, rows = alone ? st.mp.rows.filter((r) => st.focus.set.has(r.t)) : st.mp.rows, all = capOf(rows) || 1, ix = st.index;
      const down = rows.filter((r) => r.m < 0), up = rows.filter((r) => r.m > 0), flat = rows.length - down.length - up.length, by = rows.slice().sort((a, b) => a.m - b.m);
      const top = phone ? 62 : 0, L = phone ? H - top - 6 : W, B = phone ? W - (alone ? 30 : 0) : H - FOOT - (alone ? 40 : 4), yb = H - 6, obs = [], texts = [];
      /* who is drawn: the largest there is room to name, and the day's five biggest falls and rises; the counts are of all of them */
      const five = [...by.slice(0, 5).filter((r) => r.m < 0), ...by.slice(-5).filter((r) => r.m > 0)], top1 = alone ? rows : most(rows, 0.3 * L * B, phone ? 420 : 470, phone ? 40 : 60), drawn = [...new Set([...top1, ...five])];
      if (!phone) [down, up].forEach((list, i) => {
        const w = Math.max(em(String(list.length), 700) * 80, 112) + 14, y = H - FOOT - (alone ? 34 : 14) - 118 - 14, t = { x: i ? W - w : 0, y, w, h: 132 };
        texts.push(t); obs.push({ u0: t.x - 6, u1: t.x + t.w + 6, v0: t.y, v1: t.y + t.h + 20 });
      });
      if (phone && ix) obs.push({ m: ix.m, d0: -24, d1: 24, v0: 0, v1: em(ix.label, 600) * min + 18 });
      const note = flat && !alone ? `${flat} unchanged` : "";
      if (phone && note) obs.push({ m: 0, d0: 0, d1: 21, v0: B - em(note, 500) * min - 8, v1: B });
      const small = phone ? 24 : 26, least = new Map(drawn.map((r) => { const n = facts(r.t, r.m); let d = small; while (d < 38 && !fitBox(d, d, true, n, min).sure) d += 1; return [r.t, d]; }));
      const base = st.key === "spx" || alone ? null : T.plan({ key: "spx", mp: mapOf("spx"), index: null, view: "move" }), mid = phone ? (B + 34) / 2 : B / 2;
      const op = { dom: [...(alone ? rows : drawn), ...(ix ? [ix] : [])].map((r) => r.m), even: alone, m0: phone ? 0.006 : 0.009, a: 6, b: 6, gap: phone ? 2 : 3, tol: phone ? 10 : 14, least: (r) => least.get(r.t), kMax: alone ? 16 : 7,
        rMax: phone ? (alone ? 66 : 60) : alone ? 0.23 * B : 118, v0: phone ? 40 : 2, v1: phone ? 0 : 2, mid, obs, side: base ? (t) => { const p = base.pos.get(t); return p ? Math.sign((phone ? p.x : p.y) - mid) : 0; } : null };
      const s = swarm(drawn, L, B, op) || swarm(drawn, L, B, Object.assign(op, { obs: [], least: () => 10 })), g = { st, s, L, B, yb, note, rows, drawn, texts, pos: new Map(), notes: [], zones: [] };
      const disc = (u, v, r, rug) => ({ x: phone ? v : u, y: phone ? yb - u : v, w: 2 * r, h: 2 * r, q: 1, rug });
      s.P.forEach((p) => g.pos.set(p.t, disc(p.u, p.v, p.r)));
      if (alone) {
        const step = phone ? 6 : 7, col = new Map();                  // the others wait as points on the axis, piled where they closed
        st.mp.rows.filter((r) => !g.pos.has(r.t) && s.U(r.m) > 0 && s.U(r.m) < L).sort((p, q) => p.m - q.m).forEach((r) => {
          const i = Math.round(clamp(s.U(r.m), 4, L - 4) / step), n = col.get(i) || 0;
          col.set(i, n + 1);
          if (n < (phone ? 6 : 5)) g.pos.set(r.t, disc(clamp(i * step, 3, L - 3), phone ? W - 4 - n * step : H - FOOT - 10 - n * step, phone ? 2.2 : 2.6, true));
        });
      }
      g.axis = phone ? { x0: 1.5, y0: yb, x1: 1.5, y1: yb - L, up: 1 } : { x0: 0, y0: H - FOOT, x1: W, y1: H - FOOT, up: 0 };
      g.len = phone ? W : H - FOOT - 4; g.zero = 1;
      g.notes = notesFor(g, alone && rows.length <= 24 ? rows : five);
      g.says = alone ? "" : `The ${top1.length < rows.length ? `${top1.length} largest of ${rows.length} companies and the day's biggest moves` : `${rows.length} companies`}`;
      return ticks(g);
    }
    function bySector(st) {
      const { W, H, phone } = T, hh = H - FOOT - (phone ? 16 : 24), like = st.zoom || st.key === "spx" ? null : T.plan({ key: "spx", mp: mapOf("spx"), index: null, view: "sector" }).map;
      const move = T.plan(whole(st, "move")), map = sectorMap(st.mp, st.zoom, W, hh, phone, like), all = st.zoom ? secOf(st.mp, st.zoom).rows : st.mp.rows, n = map.box.size;
      const g = { st, s: move.s, L: move.L, B: hh, yb: move.yb, note: "", rows: all, drawn: all.filter((r) => map.box.has(r.t)), texts: [], pos: map.box, notes: [], zones: map.zones, map,
        axis: { x0: 0, y0: H - FOOT, x1: W, y1: H - FOOT, up: 0 }, len: 12, zero: 0, says: `The ${n < all.length ? `${n} largest of ${all.length}` : n} companies${st.zoom ? " of the sector" : ""}` };
      if (st.zoom) {                                                 // where its neighbors go: pushed off the picture, as if one drew near
        const from = T.plan(whole(st, "sector")), id = st.zoom, r = from.map.zones.find((z) => z.name === id) || from.map.zones.find((z) => z.name.split("+").includes(id)), sx = W / r.w, sy = hh / r.h;
        g.from = r; g.push = new Map();
        from.pos.forEach((b, t) => { if (!map.box.has(t)) g.push.set(t, { x: (b.x - r.x) * sx, y: (b.y - r.y) * sy, w: b.w * sx, h: b.h * sy, q: 0, keep: true }); });
      }
      return ticks(g);
    }
    /* the figures of the axis that fit, zero first (with its note, when it has one) */
    function ticks(g) {
      const { s, axis } = g, len = Math.hypot(axis.x1 - axis.x0, axis.y1 - axis.y0), kept = [];
      g.ticks = new Set();
      TICK_RANK.forEach((m) => {
        const p = (s.U(m) / g.L) * len, w = axis.up ? 20 : em(tickText(m), 500) * 14 + 26, a = p - w / 2, b = p + w / 2 + (m === 0 && g.note && !axis.up ? em(g.note, 500) * T.min + 12 : 0);
        if (p < w / 2 - 6 || p > len - w / 2 + 6 || kept.some((q) => a < q.b && q.a < b)) return;
        kept.push({ a, b }); g.ticks.add(m);
      });
      return g;
    }
    /* the names of these companies (the day's biggest moves, or the few alone in the picture) whose discs are too small to say it: beside
       the disc, where nothing else stands and no line passes; on a computer farther out, on a hairline, when the place next to it is taken */
    function notesFor(g, rows) {
      const { phone, H, W, min: fs } = T, out = [], discs = [...g.pos.values()].filter((p) => phone || !p.rug), floor = phone ? H : H - FOOT - 6, top = phone ? g.yb - g.L : 0;
      const lines = [g.s.z, ...(g.st.index ? [g.s.U(g.st.index.m)] : [])];
      rows.slice().sort((a, b) => Math.abs(b.m) - Math.abs(a.m)).filter((r) => !fitBox(g.pos.get(r.t).w, g.pos.get(r.t).h, true, facts(r.t, r.m), fs).am).forEach((r) => {
        const p = g.pos.get(r.t), R = p.w / 2, mv = pct(r.m), said = !!fitBox(p.w, p.h, true, facts(r.t, r.m), fs).at, wt = said ? -5 : em(r.t, 600) * fs, w = wt + 5 + em(mv, 700) * fs, hh = fs + 1, c = [];
        if (phone) [1, -1].forEach((sx) => [0, -1, 1].forEach((sy) => c.push({ x: sx > 0 ? p.x + R + 6 : p.x - R - 6 - w, y: p.y - hh / 2 + sy * 9 }))), c.push({ x: p.x - w / 2, y: p.y + R + 4 }, { x: p.x - w / 2, y: p.y - R - 4 - hh });
        else {
          for (let l = 0; l < 6; l++) [1, -1].forEach((sy) => [0, sy, -sy].forEach((sx) => c.push({ x: sx === 0 ? p.x - w / 2 : sx > 0 ? p.x - 3 : p.x - w + 3, y: sy > 0 ? p.y + R + 5 + l * 21 : p.y - R - 5 - hh - l * 21, lead: l > 0 ? sy : 0 })));
          c.splice(6, 0, { x: p.x + R + 7, y: p.y - hh / 2 }, { x: p.x - R - 7 - w, y: p.y - hh / 2 });
        }
        const hit = (x, y, ww, h2, e) => discs.some((d) => { const dx = Math.max(x - d.x, 0, d.x - x - ww), dy = Math.max(y - d.y, 0, d.y - y - h2); return d !== p && dx * dx + dy * dy < (d.w / 2 + e) * (d.w / 2 + e); })
          || g.texts.some((t) => x < t.x + t.w && t.x < x + ww && y < t.y + t.h && t.y < y + h2);
        const at = c.find((q) => {
          if (q.x < (phone ? 40 : 0) || q.x + w > W || q.y < top || q.y + hh > floor) return false;
          if (lines.some((u) => (phone ? g.yb - u > q.y - 4 && g.yb - u < q.y + hh + 4 : u > q.x - 4 && u < q.x + w + 4))) return false;
          if (hit(q.x, q.y, w, hh, 3) || out.some((t) => q.x < t.x + t.w + 6 && t.x < q.x + w + 6 && q.y < t.y + t.h + 3 && t.y < q.y + hh + 3)) return false;
          if (out.some((t) => t.l && t.l.x > q.x - 3 && t.l.x < q.x + w + 3 && t.l.y0 < q.y + hh && t.l.y1 > q.y)) return false;
          if (!q.lead) return true;
          const y0 = q.lead > 0 ? p.y + R + 2 : q.y + hh + 1, y1 = q.lead > 0 ? q.y - 1 : p.y - R - 2;
          q.l = { x: p.x, y0, y1 };
          return !hit(p.x - 1, y0, 2, y1 - y0, 1) && !out.some((t) => p.x > t.x - 3 && p.x < t.x + t.w + 3 && y0 < t.y + t.h && y1 > t.y);
        });
        if (at) out.push({ t: r.t, say: said ? "" : r.t, mv, c: r.m > 0 ? UP : DOWN, x: at.x, y: at.y, w, h: hh, wt, fs, l: at.l || null });
      });
      return out;
    }

    /* ---- from one arrangement to the next: the same objects, on their way. One that crosses folds into a small disc with its mark
       alone, flies, and opens over the last third of its path into what it is there; one that keeps its place among its neighbors
       only slides and resizes. Everything is a spring, so a change of mind turns them round wherever they are */
    const newNode = (r, p) => { const n = { t: r.t, r, s: [p.x, p.y, 0, 0, p.q, 1], v: [0, 0, 0, 0, 0, 0], to: [p.x, p.y, 0, 0, p.q, 1], A: null, B: null, C: null, w: SLIDE, k: new Sp(0, 15), a: new Sp(1, 11), wd: 0, wait: 0, fly: 0, age: 0, far: 0, end: null, gone: false, out: false, rug: false, hush: false, away: false }; n.f = facts(r.t, r.m); n.B = bareLay(1, 1); T.by.set(r.t, n); return n; };
    const said = (n) => Object.assign({}, n.s[5] >= 1 ? n.B : blend(n.A, n.B, n.s[5], n.s[2], n.s[3], bareLay(1, 1)), { W: Math.max(0.5, n.s[2]), H: Math.max(0.5, n.s[3]) });
    const layAt = (n, p) => (p.w > 1 && !p.rug ? fitBox(p.w, p.h, p.q === 1, n.f, T.min) : bareLay(1, 1));
    /* one leg of a way: to this size and these words, from whatever is drawn now */
    function leg(n, x, y, w, hh, q, lay, speed) {
      n.A = n.s[2] > 0.5 ? said(n) : Object.assign({}, lay); n.B = lay; n.C = null; n.w = speed;
      [x, y, w, hh, q, 1].forEach((v, i) => { n.to[i] = v; });
      n.s[5] = 0; n.v[5] = 0;
    }
    /* how: "jump" (there at once), "slide", or by itself: it flies when it has far to go */
    function send(n, p, wait, how) {
      const s = n.s, e = n.end;
      n.gone = p.w < 0.01; n.rug = !!p.rug; n.wait = 0;
      if (how === "jump") { [p.x, p.y, p.w, p.h, p.q, 1].forEach((v, i) => { s[i] = n.to[i] = v; n.v[i] = 0; }); n.A = n.B = layAt(n, p); n.C = null; n.fly = 0; n.wd = 1; n.hush = false; n.end = p; return; }
      if (e && !n.fly && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) + Math.abs(e.w - p.w) + Math.abs(e.h - p.h) < 0.01 && e.q === p.q && Math.abs(s[2] - p.w) < 1) { n.end = p; return; }
      const far = Math.hypot(s[0] - p.x, s[1] - p.y), side = Math.min(s[2], s[3]), size = Math.min(p.w, p.h);
      n.end = p; n.age = 0; n.far = far; n.wait = wait;
      if (how !== "slide" && !n.gone && side > 1 && (far > 0.6 * Math.max(side, size) || s[4] !== p.q)) {
        const d = clamp(0.58 * Math.min(side, size), Math.min(side, size, T.phone ? 10 : 14), T.phone ? 60 : 110);
        n.fly = 1; n.hush = true;
        leg(n, p.x, p.y, d, d, 1, foldLay(d, n), FLY);
      } else { n.fly = 0; n.hush = far > 0.2 * size || side < 1 || n.gone || how === "slide"; leg(n, p.x, p.y, p.w, p.h, p.q, n.gone || p.keep ? said(n) : layAt(n, p), n.gone ? FLY : SLIDE); }
    }
    T.flow = (kind) => {
      const { st, goal } = T, jump = kind === "jump" || still(), was = T.was, rows = new Map(st.mp.rows.map((r) => [r.t, r]));
      /* the order they leave in: sector by sector, left to right, whichever of the two arrangements is a map; else along the axis */
      const map = goal.map && !st.zoom ? goal.map : was && was.map && !was.st.zoom ? was.map : null, zs = map ? map.zones.slice().sort((a, b) => a.x + 0.3 * a.y - b.x - 0.3 * b.y).map((z) => z.name) : [];
      const turn = (t, p) => (map ? 42 * Math.max(0, zs.indexOf(map.zoneOf.get(t))) : 160 * clamp((T.phone ? T.H - p.y : p.x) / (T.phone ? T.H : T.W), 0, 1)), rank = new Map(goal.drawn.map((r, i) => [r.t, i]));
      goal.pos.forEach((p, t) => { if (!T.by.has(t) && rows.has(t)) newNode(rows.get(t), p); });
      /* a sector opening, or closing: its companies that keep their place in it slide, the others hop */
      const near = goal.map && was && was.map && was.st.mp === st.mp && !!was.st.zoom !== !!st.zoom ? { one: st.zoom ? goal : was, all: st.zoom ? was : goal } : null, z0 = near && near.one.from;
      const keeps = (t) => { const a = near && near.all.pos.get(t), b = near && near.one.pos.get(t); return !!a && !!b && Math.abs((a.x - z0.x) / z0.w - b.x / T.W) < 0.6 * Math.max(a.w / z0.w, b.w / T.W) && Math.abs((a.y - z0.y - z0.band) / (z0.h - z0.band) - (b.y - 24) / (T.goal.B - 24)) < 0.6 * Math.max(a.h / z0.h, b.h / T.goal.B); };
      T.by.forEach((n) => {
        const p = goal.pos.get(n.t), push = !p && goal.push && was && was.map ? goal.push.get(n.t) : null;
        if (rows.has(n.t)) { n.r = rows.get(n.t); n.f = facts(n.t, n.r.m); }
        if (n.out && !jump && !push && !(near && !st.zoom)) { n.s = p ? [p.x, p.y, 0, 0, p.q, 1] : [n.s[0], n.s[1], 0, 0, 0, 1]; n.v.fill(0); n.B = bareLay(1, 1); n.end = null; }     // it was pushed off the picture: it grows in its new place
        const how = jump ? "jump" : push || (near && (n.out || keeps(n.t))) ? "slide" : "";
        n.out = !!push;
        if (p) send(n, p, n.s[2] < 0.5 ? turn(n.t, p) + 300 : near ? (how ? 0 : 5 * Math.min(30, rank.get(n.t) || 0)) : turn(n.t, p), how);
        else if (push) send(n, push, 0, how);
        else send(n, { x: n.s[0], y: n.s[1], w: 0, h: 0, q: n.s[4] }, 0, jump ? "jump" : "");
      });
      T.ds = [...T.by.values()].sort((a, b) => b.r.c - a.r.c);           // the small ones pass in front of the large ones
      const A = T.ax, set = (s, v) => { if (jump) s.set(v); else s.t = v; };
      T.turn = 0;
      if (jump || A.up.x === goal.axis.up) { ENDS.forEach((k) => { A[k].w = 8; set(A[k], goal.axis[k]); }); A.up.set(goal.axis.up); set(A.a, 1); }
      else {                                                         // upright one view, flat the other (phones): it folds into its zero and opens the other way
        const q = was ? was.s.z / was.L : 0.5, at = [mix(A.x0.x, A.x1.x, q), mix(A.y0.x, A.y1.x, q)];
        ENDS.forEach((k) => { A[k].w = 17; A[k].t = at[k[0] === "x" ? 0 : 1]; });
        A.a.w = 20; A.a.t = 0; T.turn = 240;
      }
      /* the axis itself: its colors and its figures move to their new places */
      T.scale0 = !jump && was ? was : null; A.k.set(T.scale0 ? 0 : 1); A.k.t = 1;
      set(T.z, goal.zero); set(T.zu, goal.s.z / goal.L); set(T.th.len, goal.len);
      T.tick.forEach((q, m) => { const on = goal.ticks.has(m), p = goal.s.U(m) / goal.L; if (jump || q.a.x < 0.02) q.p.set(p); else q.p.t = p; set(q.a, on ? 1 : 0); });
      /* the names beside the small ones leave first; the new ones come when everything has landed */
      if (jump) { T.notes = { list: goal.notes, note: goal.note }; T.na.set(1); T.naWait = 0; } else { T.na.w = 32; T.na.t = 0; T.naWait = 820; }
      /* the sectors' names leave at once, the next ones rise as soon as their companies have landed */
      T.titles = jump ? [] : T.titles.filter((z) => z.a.x > 0.02).map((z) => { z.a.t = 0; z.a.w = 34; z.out = true; return z; });
      goal.zones.forEach((z) => { const a = new Sp(jump ? 1 : 0, 9); T.titles.push({ z, a, hot: new Sp(0, 16), of: jump ? null : [...goal.map.zoneOf].filter(([, q]) => q === z.name).map(([t]) => T.by.get(t)) }); });
      /* the two counts: the old ones stand a moment, then roll to the new */
      const now = T.tally && T.tally.now;
      T.tally = { from: now && !jump && was && !was.map ? now : null, now, t: 0 };
      T.aim(jump);
      counts();
      if (jump) { place2(true); paint(); } else { place2(false); T.kick(); }
    };

    /* ---- the opening: yesterday's close, every company on the zero line. The fund's line leaves first and reads its way to the
       day's move; then the day pulls each company to its own, coloring it on the way, and the counts are read off the picture */
    T.enter = () => {
      T.flow("enter");
      const g = T.goal, { s, yb } = g, phone = T.phone, zero = s.z, q = zero / g.L, P = g.axis, A = T.ax, list = T.ds.filter((n) => g.pos.has(n.t)), lo = phone ? 40 : 8, hi = phone ? T.W - 4 : g.B - 4;
      list.slice().sort((a, b) => (phone ? a.end.x - b.end.x : a.end.y - b.end.y)).forEach((n, i) => { const v = lo + ((hi - lo) * (i + 0.5)) / list.length, p = n.end; n.s = [phone ? v : zero, phone ? yb - zero : v, 0, 0, 1, 1]; n.to = [p.x, p.y, p.w, p.h, 1, 1]; n.v.fill(0); n.B = layAt(n, p); n.A = n.B; n.fly = 0; n.hush = true; n.wd = 0; });
      list.forEach((n, i) => { n.wait = 400 + 400 * (i / list.length) ** 0.75; const w = mix(8.8, 6.6, Math.sqrt(n.to[2] / list[0].to[2])); n.w = [w, 0.9 * w, w, w, w, w]; });
      /* the axis stands in its place, upright or flat, before the first picture; only its length grows, out of the zero */
      T.turn = 0; A.up.set(P.up); A.a.set(1);
      ENDS.forEach((k) => { A[k].w = 8; A[k].set(k[0] === "x" ? mix(P.x0, P.x1, q) : mix(P.y0, P.y1, q)); A[k].t = P[k]; });
      T.zu.set(q); T.th.u.x = q; T.th.u.v = 0; T.th.len.x = 0; T.th.a.x = 1; T.thWait = 200; T.z.x = 0; T.naWait = 1350; T.fig.x = 1; T.fig.t = 1; T.figWait = phone ? 480 : 820;
      if (T.st.index) {                                              // the largest figure that stands on the axis clear of every disc's place
        const side = (T.figSide = T.st.index.m <= 0 ? -1 : 1), u = s.U(T.st.index.m), w = em(pct(T.st.index.m, fmt.p2), 700);
        T.figBig = [132, 116, 100, 84, 68, 52].find((z) => { const x0 = side < 0 ? u - 28 - w * z : u + 28, x1 = x0 + w * z, y0 = g.B - 18 - 0.76 * z; return [...g.pos.values()].every((d) => Math.hypot(Math.max(x0 - d.x, 0, d.x - x1), Math.max(y0 - d.y, 0)) > d.w / 2 + 6) && g.texts.every((t) => x0 > t.x + t.w || x1 < t.x); }) || 52;
      }
      T.tick.forEach((t) => { t.a.x = 0; });
      /* a company that is not drawn arrives with the drawn one whose move is nearest its own */
      T.with = new Map(g.rows.map((r) => [r.t, g.pos.has(r.t) ? r.t : g.drawn.filter((d) => d.m * r.m > 0).reduce((a, d) => (!a || Math.abs(d.m - r.m) < Math.abs(a.m - r.m) ? d : a), null)]).map(([t, d]) => [t, d && d.t ? d.t : d]));
      T.live = true; T.clock = 0;
      counts();
      const skip = (e) => { if (e.type !== "keydown" || !["Shift", "Control", "Alt", "Meta"].includes(e.key)) T.finish(); };
      ["pointerdown", "keydown", "wheel"].forEach((e) => addEventListener(e, skip, { capture: true, passive: true }));
      T.unskip = () => { ["pointerdown", "keydown", "wheel"].forEach((e) => removeEventListener(e, skip, true)); T.unskip = null; };
      T.kick();
    };
    const over = () => { T.live = false; T.fig.set(0); T.thWait = T.figWait = 0; if (T.unskip) T.unskip(); };
    T.finish = () => { if (!T.live) return; over(); T.flow("jump"); if (o.onOpen) o.onOpen(); };

    /* ---- what is in hand: a company (the pointer's nearest, the focused one, the picked one) or a sector's name */
    const inHand = () => { const n = T.by.get(T.hot || T.pick); return n && !n.gone && !n.rug && !n.out && T.goal.pos.has(n.t) ? n : null; };
    const zoneOf = (n) => (T.goal.map ? T.goal.map.zoneOf.get(n.t) : n.r.s);
    const busy = () => T.live || T.ds.some((n) => !n.gone && !n.out && (n.fly || (n.wait > 0 && n.s[2] < 1) || (n.hush && n.s[5] < 0.6)));
    /* the company in hand opens until it can be read: a disc at its place, a box inside its sector */
    function openAt(n) {
      const p = T.goal.pos.get(n.t);
      if (p.q === 1) {
        const R = Math.max(p.w * 1.07, T.phone ? 96 : 112) / 2, x0 = T.phone ? 40 : 0, floor = T.phone ? T.H : T.goal.B;
        let x = clamp(p.x, x0 + R + 4, T.W - R - 4), y = clamp(p.y, (T.phone ? 58 : 4) + R, floor - R - 4);
        T.goal.texts.forEach((r) => { const cx = clamp(x, r.x, r.x + r.w), cy = clamp(y, r.y, r.y + r.h), dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy); if (l < R) { if (l) { x = cx + (dx / l) * R; y = cy + (dy / l) * R; } else y = r.y - R; } });
        return { x, y, w: 2 * R, h: 2 * R, q: 1 };
      }
      const z = T.goal.zones.find((q) => q.name === zoneOf(n)) || { x: 0, y: 0, w: T.W, h: T.goal.B, band: 0 }, w = Math.max(p.w, Math.min(T.W, 112)), hh = Math.max(p.h, 88), wide = w <= z.w, tall = hh <= z.h - z.band;
      return { x: clamp(p.x, (wide ? z.x : 0) + w / 2 + (z.x < 4 ? 4 : 0), (wide ? z.x + z.w : T.W) - w / 2 - (z.x + z.w > T.W - 4 ? 4 : 0)), y: clamp(p.y, (tall ? z.y + z.band : 0) + hh / 2, (tall ? z.y + z.h : T.goal.B) - hh / 2), w, h: hh, q: 0 };
    }
    /* and its neighbors make room: where they go is found once, the springs do the rest */
    function makeRoom(n, c) {
      const ds = T.ds.filter((d) => !d.gone && !d.rug && T.goal.pos.has(d.t)).map((d) => { const p = T.goal.pos.get(d.t); return { d, x: p.x, y: p.y, r: d === n ? c.w / 2 : p.w / 2, me: d === n }; }), x0 = T.phone ? 40 : 0, y0 = T.phone ? 58 : 0, floor = T.phone ? T.H : T.goal.B;
      ds.forEach((a) => { if (a.me) { a.x = c.x; a.y = c.y; } });
      for (let it = 0; it < 36; it++) {
        let hit = false;
        for (let i = 0; i < ds.length; i++) {
          const a = ds[i];
          for (let j = i + 1; j < ds.length; j++) {
            const b = ds[j], s = a.r + b.r + 2, dx = b.x - a.x;
            if (dx > s || dx < -s) continue;
            const dy = b.y - a.y, l2 = dx * dx + dy * dy;
            if (l2 >= s * s - 0.05 || !l2) continue;
            const l = Math.sqrt(l2), f = (s - l) / l, wa = a.me ? 0 : 1 / (a.r * a.r), wb = b.me ? 0 : 1 / (b.r * b.r), k = f / (wa + wb);
            a.x -= dx * k * wa; a.y -= dy * k * wa; b.x += dx * k * wb; b.y += dy * k * wb; hit = true;
          }
        }
        if (!hit) break;
        ds.forEach((a) => {
          if (a.me) return;
          T.goal.texts.forEach((r) => { const cx = clamp(a.x, r.x, r.x + r.w), cy = clamp(a.y, r.y, r.y + r.h), dx = a.x - cx, dy = a.y - cy, l = Math.hypot(dx, dy); if (l && l < a.r) { a.x = cx + (dx / l) * a.r; a.y = cy + (dy / l) * a.r; } });
          a.x = clamp(a.x, x0 + a.r, T.W - a.r); a.y = clamp(a.y, y0 + a.r, floor - a.r);
        });
      }
      ds.forEach((a) => { if (!a.me) { a.d.to[0] = a.x; a.d.to[1] = a.y; } });
    }
    T.aim = (jump) => {
      const g = T.goal, n = inHand(), ix = T.st.index, moveView = !g.map;
      let u = null;
      if (n) u = g.s.U(n.r.m); else if (T.over && moveView && T.mu != null) u = clamp(T.mu, g.s.a - 4, g.s.b + 4); else if (ix) u = clamp(g.s.U(ix.m), 0, g.L);
      T.split = moveView && (!!n || (T.over && T.mu != null));
      T.th.a.t = u == null ? 0 : 1;
      if (u != null) T.th.u.t = u / g.L;
      if (jump) { T.th.a.set(T.th.a.t); T.th.u.set(T.th.u.t); }
      T.ds.forEach((d) => {
        const on = n ? d === n : T.sec ? zoneOf(d) === T.sec : true, kin = n && d.r.s === n.r.s;
        d.k.t = d === n ? 1 : 0;
        d.a.t = on || d.rug ? 1 : kin ? 0.86 : n ? 0.42 : 0.3;
        const p = !d.gone && g.pos.get(d.t);
        if (p) { d.to[0] = p.x; d.to[1] = p.y; if (moveView && n !== T.wasHot && !busy()) d.w = HAND; }
        if (jump) { d.k.set(d.k.t); d.a.set(d.a.t); }
      });
      if (n) {
        const c = openAt(n);
        n.C = Object.assign(c, { lay: fitBox(c.w, c.h, c.q === 1, n.f, T.min) });
        if (moveView && !busy()) makeRoom(n, c);
        if (!T.wasHot || T.ring.a.x < 0.05) { const r = shapeOf(n); T.ring.s = r.slice(0, 5); T.ring.v.fill(0); }
      }
      if (jump) { T.ds.forEach((d) => { if (!d.gone) { d.s[0] = d.to[0]; d.s[1] = d.to[1]; } }); if (n) T.ring.s = [n.C.x, n.C.y, n.C.w, n.C.h, n.C.q]; }
      T.ring.a.t = n ? 1 : 0;
      if (jump) T.ring.a.set(T.ring.a.t);
      T.titles.forEach((z) => { z.hot.t = T.sec === z.z.name ? 1 : 0; });
      T.wasHot = n;
    };
    /* where n is drawn now: its place, opened as far as it is in hand */
    function shapeOf(n) {
      const [x, y, w, hh, q] = n.s, k = clamp(n.k.x, 0, 1), c = n.C;
      return k < 0.002 || !c ? [x, y, w, hh, q] : [mix(x, c.x, k), mix(y, c.y, k), mix(w, c.w, k), mix(hh, c.h, k), mix(q, c.q, k)];
    }
    T.take = (t) => { if (T.hot === t) return; T.hot = t; T.aim(still()); o.onRead(t ? { t } : T.sec ? { s: T.sec } : null); T.kick(); };
    T.setPick = (t) => { T.pick = t || null; if (!T.goal) return; T.aim(still()); T.kick(); };

    /* ---- the state from outside, and its size */
    T.show = (st, kind) => {
      const was = T.goal;
      T.st = st; T.hot = T.sec = null; T.over = false; T.mu = null; T.key = false; T.wasHot = null;
      if (T.unskip) over();
      if (!T.size()) return;
      T.goal = T.plan(st); T.was = was;
      T.el.classList.toggle("is-alone", !!st.focus);
      T.el.setAttribute("aria-label", st.aria);
      buttons();
      if (kind === "enter" && !still()) T.enter(); else T.flow(!was ? "jump" : kind || "view");
    };
    /* a new size, or the letters or the marks arriving: measured again, in place */
    T.draw = () => { if (!T.st || !T.size()) return; if (T.live) over(); WIDTHS.clear(); T.cache.clear(); T.goal = T.plan(T.st); T.was = null; buttons(); T.flow("jump"); if (o.onDraw) o.onDraw(); };
    /* the other arrangements, worked out while nothing moves, so a click finds them ready */
    T.ahead = (list) => { clearTimeout(T.aheadT); const next = () => { if (!T.st || !T.el.isConnected) return; if (T.raf || document.hidden) { T.aheadT = setTimeout(next, 400); return; } const st = list.find((x) => !T.cache.has(idOf(x))); if (!st) return; T.plan(st); T.aheadT = setTimeout(next, 120); }; T.aheadT = setTimeout(next, 700); };

    /* the buttons over the picture (the keyboard, screen readers): one a company, and one a sector in the map; a phone's whole map has
       one a sector only */
    function buttons() {
      const a = document.activeElement, held = T.keys.contains(a) ? a.dataset.k : null, g = T.goal, nodes = [];
      const btn = (k, label, x, y, w, hh, run) => { const b = h("button", { type: "button", class: "mk-b", "data-k": k, tabindex: "-1", "aria-label": label, style: `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${hh.toFixed(1)}px`, onclick: (e) => { e.stopPropagation(); run(); } }); b.at = [x + w / 2, y + hh / 2]; nodes.push(b); };
      const co = (r) => { const p = g.pos.get(r.t); if (p && !p.rug) btn(`t:${r.t}`, `${r.n} (${r.t}), ${pct(r.m)}`, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, () => o.onBox(r.t)); };
      if (g.map) g.zones.forEach((z) => {
        const whole = T.phone && !T.st.zoom;
        if (!T.st.zoom) btn(`s:${z.name}`, `${secSay(z.name)}, ${pct(z.s.move)}: open its ${plural(z.s.rows.length, "company", "companies")}`, z.x, z.y, z.w, whole ? z.h : z.band, () => o.onSector(z.name));
        if (!whole) large(z.s.rows).forEach(co);
      }); else large(g.drawn).forEach(co);
      T.keys.replaceChildren(...nodes);
      const cur = nodes.find((b) => b.dataset.k === held) || nodes[0];
      if (cur) cur.tabIndex = 0;
      if (held && cur && cur.dataset.k === held) cur.focus({ preventScroll: true });
    }
    T.focusOn = (k) => { const b = [...T.keys.children].find((x) => x.dataset.k === k); if (b) b.focus({ preventScroll: true }); };
    /* the two counts come and go behind their masks */
    function place2(jump) {
      const on = !T.goal.map;
      [T.nL.el, T.nR.el].forEach((el, i) => {
        if (el._on === on && !jump) return;
        el._on = on; el.style.visibility = "visible";
        const inn = el.firstElementChild, end = () => { if (!el._on) el.style.visibility = "hidden"; };
        inn.getAnimations().forEach((a) => a.cancel());
        if (jump) { end(); return; }
        const an = inn.animate(on ? [{ transform: "translateY(108%)" }, { transform: "none" }] : [{ transform: "none" }, { transform: "translateY(108%)" }], { duration: on ? 760 : 230, delay: on ? 420 + 80 * i : 0, easing: on ? EASE : AWAY, fill: "both" });
        an.onfinish = () => { end(); an.cancel(); };
      });
    }
    /* the two counts: read off the objects while they arrive; by sign at rest; with the line in hand, on either side of it, in white:
       only "fell" is red and only "rose" is green */
    function counts() {
      const g = T.goal, set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
      if (g.map) return;
      const all = capOf(g.rows) || 1, n = T.split && inHand();
      let m = null, l = [], r = [];
      if (T.split) { m = n && Math.abs(T.th.u.x - T.th.u.t) < 0.002 ? n.r.m : g.s.inv(T.th.u.x * g.L); l = g.rows.filter((x) => x.m < m); r = g.rows.filter((x) => x.m > m); }
      else g.rows.forEach((x) => { const d = T.by.get(x.t); if (d && d.s[2] >= 0.12 * d.to[2] && x.m) (x.m < 0 ? l : r).push(x); });
      [[T.nL, l, "fell", "below"], [T.nR, r, "rose", "above"]].forEach(([c, list, w, side]) => {
        set(c.f, String(list.length)); set(c.w, m == null ? w : `${side} ${pct(m)}`); set(c.s, `${Math.round((100 * capOf(list)) / all)}% of ${T.W < 345 ? "" : "the "}value`);
        c.el.classList.toggle("is-split", m != null);
      });
    }

    /* the two counts: read off the objects while they arrive in the opening; otherwise the day's, rolling from the last picture's; with
       the line in hand, on either side of it, in white: only "fell" is red and only "rose" is green */
    function counts() {
      const g = T.goal, set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
      if (g.map) return;
      const all = capOf(g.rows) || 1, n = T.split && inHand(), side = (test) => { const l = g.rows.filter(test); return [l.length, capOf(l) / all]; };
      let m = null, l, r;
      if (T.split) { m = n && Math.abs(T.th.u.x - T.th.u.t) < 0.002 ? n.r.m : g.s.inv(T.th.u.x * g.L); l = side((x) => x.m < m); r = side((x) => x.m > m); }
      else if (T.live) { const here = (x) => { const d = T.by.get(T.with.get(x.t)); return !!d && d.s[2] >= 0.12 * d.to[2]; }; l = side((x) => x.m < 0 && here(x)); r = side((x) => x.m > 0 && here(x)); }
      else {
        l = side((x) => x.m < 0); r = side((x) => x.m > 0);
        const y = T.tally, k = y && y.from ? ramp(200, 700, y.t) : 1, e = k * k * (3 - 2 * k);
        if (e < 1) [l, r] = [l, r].map((x, i) => [Math.round(mix(y.from[i][0], x[0], e)), mix(y.from[i][1], x[1], e)]);
      }
      if (T.tally) T.tally.now = [l, r];
      [[T.nL, l, "fell", "below"], [T.nR, r, "rose", "above"]].forEach(([c, [much, part], w, where]) => {
        set(c.f, String(much)); set(c.w, m == null ? w : `${where} ${pct(m)}`); set(c.s, `${part > 0 && part < 0.005 ? "under 1" : Math.round(100 * part)}% of ${T.W < 345 ? "" : "the "}value`);
        c.el.classList.toggle("is-split", m != null);
      });
    }

    /* ---- time */
    T.kick = () => { if (!T.raf && T.seen && T.goal) { T.last = 0; T.raf = requestAnimationFrame(T.frame); } };
    T.frame = (now) => {
      T.raf = 0;
      if (!T.seen || !T.el.isConnected) return;
      const dt = T.last ? clamp((now - T.last) / 1000, 0.001, 0.1) : 1 / 60;
      T.last = now;
      const on = step(dt);
      paint();
      if (on) T.raf = requestAnimationFrame(T.frame); else T.last = 0;
    };
    const after = (key, ms) => { if (T[key] > 0) { T[key] -= ms; return false; } return true; };
    const landed = (n) => !n || n.gone || (!n.fly && n.wait <= 0 && n.s[5] > 0.985);
    function step(dt) {
      const ms = dt * 1000, A = T.ax;
      let on = false, dead = false;
      T.clock += ms;
      for (const n of T.ds) {
        if (n.wait > 0) { n.wait -= ms; on = true; } else {
          n.age += ms;
          if (n.fly && n.age > 150 && Math.hypot(n.to[0] - n.s[0], n.to[1] - n.s[1]) < 0.3 * n.far) { const p = n.end; n.fly = 0; leg(n, p.x, p.y, p.w, p.h, p.q, layAt(n, p), OPEN); }     // the last third of the way: it opens
          if (glide(n.s, n.v, n.to, n.w, dt, TOL)) on = true;
          if (n.gone && n.s[2] < 3) dead = true;
        }
        if (n.k.step(dt)) on = true;
        if (n.a.step(dt)) on = true;
        const w = n.hush && !landed(n) ? 0 : 1, d = w - n.wd;         // its words are off while it crosses, back when it has landed
        if (Math.abs(d) < 0.01) n.wd = w; else { n.wd += d * (1 - Math.exp(-ms / (w ? 80 : 34))); on = true; }
      }
      if (dead) { T.ds = T.ds.filter((n) => { const gone = n.gone && n.s[2] < 3 && !n.away; if (gone) T.by.delete(n.t); return !gone; }); }
      if (T.live && !after("figWait", ms)) on = true; else if (T.live) T.fig.t = 0;
      if (T.fig.step(dt)) on = true;
      if (!T.live || after("thWait", ms)) { if (T.th.u.step(dt)) on = true; } else on = true;
      if (T.turn > 0) {
        on = true;
        if ((T.turn -= ms) <= 0) { const g = T.goal.axis, q = T.goal.s.z / T.goal.L, at = [mix(g.x0, g.x1, q), mix(g.y0, g.y1, q)]; A.up.set(g.up); A.k.set(1); A.a.w = 9; A.a.t = 1; ENDS.forEach((k) => { A[k].w = 8; A[k].set(at[k[0] === "x" ? 0 : 1]); A[k].t = g[k]; }); T.th.len.x = 0; }
      }
      for (const s of [T.th.len, T.th.a, T.z, T.zu, A.x0, A.y0, A.x1, A.y1, A.a, A.k, T.ring.a]) if (s.step(dt)) on = true;
      T.tick.forEach((q) => { if (q.a.step(dt)) on = true; if (q.p.step(dt)) on = true; });
      if (T.na.step(dt)) on = true;
      if (!after("naWait", ms)) on = true; else if (T.na.t < 1) { T.notes = { list: T.goal.notes, note: T.goal.note }; T.na.set(0); T.na.w = 9; T.na.t = 1; on = true; }
      T.titles = T.titles.filter((t) => {
        if (t.of && t.of.every(landed)) t.of = null;
        if (t.of) on = true; else { if (!t.out) t.a.t = 1; if (t.a.step(dt)) on = true; }
        if (t.hot.step(dt)) on = true;
        return !(t.out && t.a.x < 0.02);
      });
      if (T.tally && T.tally.from) { on = true; if ((T.tally.t += ms) > 720) T.tally.from = null; }
      const n = inHand();
      if (n && n.C) { if (glide(T.ring.s, T.ring.v, shapeOf(n).slice(0, 5), 24, dt, TOL)) on = true; }
      if (T.live && (T.clock > 1960 || !on)) { over(); if (o.onOpen) o.onOpen(); T.ds.forEach((d) => { if (!d.gone) { d.to.forEach((x, i) => { d.s[i] = x; d.v[i] = 0; }); d.wd = 1; } }); on = true; }
      counts();
      return on;
    }

    /* where the line's label stands under the axis: centered on its line, or pushed off the zero's, as far as it still touches its line */
    function beside(x, w, z) {
      const mid = clamp(x - w / 2, 0, Math.max(0, T.W - w)), w0 = em("0%", 500) * T.min, note = T.notes.note ? em(T.notes.note, 500) * T.min + 8 : 0, off = x < z ? z - w0 / 2 - 14 - w : z + w0 / 2 + note + 14;
      return T.split || (x < z ? off > mid : off < mid) || Math.abs(off - mid) > w / 2 + 6 ? mid : clamp(off, 0, Math.max(0, T.W - w));
    }
    const OUT = bareLay(1, 1), OUT2 = bareLay(1, 1);
    function paint() {
      const { g, dpr, W, H, goal, phone, min } = T, s = goal.s, A = T.ax, n1 = inHand();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.textBaseline = "alphabetic"; g.textAlign = "left"; g.imageSmoothingQuality = "high";
      const x0 = A.x0.x, y0 = A.y0.x, x1 = A.x1.x, y1 = A.y1.x, up = A.up.x, P = (q) => [mix(x0, x1, q), mix(y0, y1, q)], px = (v) => Math.round(v * dpr) / dpr;
      /* a line across the picture at q of the axis */
      const across = (q, len, from, wide, color, a) => {
        const [x, y] = P(q), ax = wide % 2 && !up ? px(x) + 0.5 / dpr : x;
        g.strokeStyle = color; g.globalAlpha = a; g.lineWidth = wide;
        g.beginPath();
        const t = !up && len > 60 && goal.texts.find((q) => x > q.x - 5 && x < q.x + q.w + 5), segs = t ? [[y - t.y - t.h, from], [len, y - t.y]] : [[len, from]];     // broken round a count: a line never runs through words
        segs.forEach(([l, f0]) => { if (l > f0) { g.moveTo(ax + up * f0, px(y) + (up - 1) * f0); g.lineTo(ax + up * l, px(y) + (up - 1) * l); } });
        g.stroke();
      };
      /* the move at a place of the axis: between two pictures its scale goes from the one to the other */
      const w0 = T.scale0, mk = A.k.x, invAt = (q) => { const m = s.inv(q * goal.L); return !w0 || mk > 0.995 ? m : mix(w0.s.inv(q * w0.L), m, mk); };
      const zq = T.zu.x, th = T.th.u.x, [tx, ty] = P(th), [zx, zy] = P(zq), near = up > 0.5 && Math.abs(ty - zy) < 20;
      if (T.z.x > 0.01) across(zq, T.z.x * goal.len, up ? (near ? 70 : 36) : 0, 1, WHITE, 0.32 * T.z.x * A.a.x);
      if (T.th.a.x > 0.01) across(th, T.th.len.x, 0, 2, CL, T.th.a.x * A.a.x);
      /* the axis carries the colors of the moves: it is the key too */
      const long = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(2, Math.round(long / 7));
      g.lineWidth = 3; g.globalAlpha = A.a.x;
      for (let i = 0; i < steps; i++) { const [ax, ay] = P(i / steps), [bx, by] = P((i + 1) / steps); g.strokeStyle = heat(invAt((i + 0.5) / steps)); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx + (1 - up) * 0.4, by - up * 0.4); g.stroke(); }
      /* the line's own words, first, for the figures of the axis make way for them: the fund, or the company in hand; while it is on its
         way, the move it is passing */
      const ix = T.st.index, there = Math.abs(th - T.th.u.t) < 0.0035 && Math.abs(T.th.u.v) < 0.04, live = pct(invAt(th), fmt.p2);
      const name = !there && !T.fig.x ? null : n1 ? n1.t : T.split ? null : ix ? ix.label : null, val = n1 && there ? pct(n1.r.m, fmt.p2) : T.split ? pct(invAt(th)) : ix && there ? pct(ix.m, fmt.p2) : live;
      const fs = up > 0.5 ? min : 15, f = clamp(T.fig.x, 0, 1), wn = name ? em(name, 600) * fs + 5 : 0, wv = em(val, 700) * fs, shown = T.th.a.x * A.a.x;
      const lx = beside(tx, wn + wv, zx);
      const open = ramp(0.5, 0.85, long / Math.max(1, Math.hypot(goal.axis.x1 - goal.axis.x0, goal.axis.y1 - goal.axis.y0)));
      const fig = up > 0.5 ? fs * Math.exp(f * Math.log(84 / fs)) : fs;
      g.font = font(500, min);
      T.tick.forEach((sp, m) => {
        if (sp.a.x * open < 0.02) return;
        const [ax, ay] = P(sp.p.x), t = tickText(m), w = em(t, 500) * min, x = ax - ((1 - up) * w) / 2 + up * 9, note = m === 0 && !T.split && up < 0.5 ? T.notes.note : "";
        const gapOf = (l, r) => (up > 0.5 ? (ay < ty ? ty - ay - 24 : ay - ty - 15 - 0.71 * fig) : Math.max(l - lx - wn - wv, lx - r)), a = A.a.x * sp.a.x * open, clear = (l, r) => (shown < 0.5 || (f > 0.98 && up < 0.5) ? 1 : up > 0.5 ? ramp(0, 5, gapOf(l, r)) : ramp(4, 14, gapOf(l, r)));
        g.fillStyle = m === 0 ? "rgb(236, 237, 239)" : SOFT; g.globalAlpha = a * clear(x, x + w);
        g.fillText(t, px(x), px(ay + (1 - up) * 20 + up * 5));
        if (note) { g.fillStyle = SOFT; g.globalAlpha = a * T.na.x * clear(x, x + w + 8 + em(note, 500) * min); g.fillText(note, px(x + w + 8), px(ay + 20)); }
      });
      if (up > 0.5 && T.notes.note && !T.split) { g.fillStyle = SOFT; g.globalAlpha = A.a.x * T.na.x * T.z.x; g.fillText(T.notes.note, W - em(T.notes.note, 500) * min, px(zy - 6)); }
      if (shown > 0.02 && val) {
        g.fillStyle = CL; g.globalAlpha = shown;
        if (f > 0.004 && up > 0.5) {                                 // the opening, a phone: the fund's figure large under its line, then small
          g.font = font(700, fig); g.globalAlpha = shown * ramp(0, 160, T.clock); g.fillText(val, 9 - 0.05 * f * fig, ty + 7.8 + 0.71 * fig);
          g.font = font(600, fs); g.globalAlpha = shown * ramp(0.2, 0.02, f); if (name) g.fillText(name, 9, px(ty - 7));
        } else if (f > 0.004) {                                      // a computer: large on the axis, beside its line; then it sinks behind the axis and comes out under it, small
          const size = T.figBig, wb = em(val, 700) * size, half = (y0, h2) => { g.save(); g.beginPath(); g.rect(0, y0, W, h2); g.clip(); };
          half(0, ty - 2); g.font = font(700, size); g.globalAlpha = shown * ramp(0, 160, T.clock); g.fillText(val, T.figSide < 0 ? tx - 28 - wb : tx + 28, ty - 18 + (1 - f) * (18 + 0.76 * size)); g.restore();
          half(ty + 3, 40); g.globalAlpha = shown; g.font = font(600, fs); if (name) g.fillText(name, lx, ty + 20 - 22 * f); g.font = font(700, fs); if (name) g.fillText(val, lx + wn, ty + 20 - 22 * f); g.restore();
        } else if (up > 0.5) { g.font = font(600, fs); if (name) g.fillText(name, 9, px(ty - 7)); g.font = font(700, fs); g.fillText(val, 9, px(ty + 17)); }
        else { g.font = font(600, fs); if (name) g.fillText(name, px(lx), px(ty + 20)); g.font = font(700, fs); g.fillText(val, px(lx + wn), px(ty + 20)); }
      }
      /* the sectors' names; under the pointer a name is orange: it opens the sector */
      for (const t of T.titles) if (t.a.x > 0.01) title(g, t);
      /* the companies: the small ones over the large ones while they cross, the one in hand over all */
      const lifted = [];
      const cut = goal.map && T.ds.some((n) => n.out || (n.w === SLIDE && !landed(n)));     // what a sector pushes away leaves by the picture's edge, not over the axis
      if (cut) { g.save(); g.beginPath(); g.rect(0, 0, W, goal.map.H + 1); g.clip(); }
      for (const n of T.ds) if (n.k.x > 0.01) lifted.push(n); else one(n);
      if (cut) g.restore();
      lifted.sort((a, b) => a.k.x - b.k.x).forEach(one);
      if (T.ring.a.x > 0.02) { const [x, y, w, hh, q] = T.ring.s; g.globalAlpha = T.ring.a.x; g.strokeStyle = CL; g.lineWidth = 2.5; outline(g, x, y, w, hh, q, 2.25); g.stroke(); }
      /* the names beside the small ones */
      if (T.na.x > 0.01) {
        const dim = n1 ? 0.2 : 1;
        T.dim = T.dim == null || still() ? dim : mix(T.dim, dim, 0.2);
        T.notes.list.forEach((q, i) => {
          const c = n1 && n1.C, under = c && Math.hypot(Math.max(q.x - c.x, 0, c.x - q.x - q.w), Math.max(q.y - c.y, 0, c.y - q.y - q.h)) < c.w / 2 + 4;
          const a = ramp(0, 1, T.na.x * (T.na.t ? 1 + T.notes.list.length * 0.12 : 1) - (T.na.t ? i * 0.12 : 0)) * (under || (n1 && q.t === n1.t) ? 0 : T.dim);
          if (a < 0.02) return;
          g.globalAlpha = 1; g.fillStyle = GROUND; g.fillRect(q.x - 3, q.y - 1, q.w + 6, q.h + 2);     // the line in hand passes behind it
          g.globalAlpha = a;
          if (q.l) { g.strokeStyle = "rgb(94, 98, 105)"; g.lineWidth = 1; g.beginPath(); g.moveTo(px(q.l.x) + 0.5, q.l.y0); g.lineTo(px(q.l.x) + 0.5, q.l.y1); g.stroke(); }
          g.font = font(600, q.fs); g.fillStyle = WHITE; if (q.say) g.fillText(q.say, px(q.x), px(q.y + q.fs - 2));
          g.font = font(700, q.fs); g.fillStyle = q.c; g.fillText(q.mv, px(q.x + q.wt + 5), px(q.y + q.fs - 2));
        });
      }
      g.globalAlpha = 1;
    }
    function one(n) {
      const g = T.g, sh = shapeOf(n), k = clamp(n.k.x, 0, 1), p = n.s[5], moving = p < 1 || n.fly || n.v[0] !== 0 || n.v[1] !== 0;
      let [x, y, w, hh, q] = sh;
      if (T.live && n.wait > 0 && n.s[2] < 0.5) { g.globalAlpha = 0.85 * ramp(0, 260, T.clock); g.fillStyle = WHITE; g.beginPath(); g.arc(x, y, T.phone ? 1 : 1.4, 0, 6.2832); g.fill(); return; }     // yesterday's close: a point on the zero line
      if (n.away || !(w >= 0.7) || x + w / 2 < 0 || y + hh / 2 < 0 || x - w / 2 > T.W || y - hh / 2 > T.H) return;
      let lay = p >= 1 ? n.B : blend(n.A, n.B, p, n.s[2], n.s[3], OUT), color = n.f.color, words = n.wd;
      if (p >= 1 && (Math.abs(n.s[2] - n.B.W) > 0.01 || Math.abs(n.s[3] - n.B.H) > 0.01)) lay = blend(n.B, n.B, 1, n.s[2], n.s[3], OUT);
      if (k > 0.002 && n.C) { lay = blend(lay, n.C.lay, k, w, hh, OUT2); words = Math.max(words, k); }
      if (T.live) color = heat(clamp(T.goal.s.inv(T.phone ? T.goal.yb - y : x), -0.2, 0.2) * ramp(0, 1, 1.2));
      if (!moving && k < 0.002 && q === 0) { const a = Math.round((x - w / 2) * T.dpr) / T.dpr, b = Math.round((y - hh / 2) * T.dpr) / T.dpr, c = Math.round((x + w / 2) * T.dpr) / T.dpr, d = Math.round((y + hh / 2) * T.dpr) / T.dpr; x = (a + c) / 2; y = (b + d) / 2; w = c - a; hh = d - b; }
      paintOne(g, T.dpr, n, x, y, w, hh, q, lay, color, clamp(n.a.x, 0, 1), words, k > 0.002 ? 3 : moving && !n.out && n.w !== SLIDE ? 1.75 : 0);
    }
    function title(g, t) {
      const z = t.z, up = t.out ? 1 : 1 - (1 - t.a.x) ** 2, f = z.f, nm = z.say || secShort(z.name), wn = em(nm, 700) * f;
      if (!z.say && wn > z.w + 1) return;
      const n1 = inHand(), dim = (n1 && zoneOf(n1) !== z.name) || (T.sec && T.sec !== z.name) ? 0.4 : 1;
      t.d = t.d == null || still() ? dim : mix(t.d, dim, 0.16);
      const y = z.base + (t.out ? 0 : (1 - up) * f), q = t.hot.x;
      if (up < 0.995) { g.save(); g.beginPath(); g.rect(z.x - 2, z.base - 1.05 * f, z.w + 4, 1.35 * f); g.clip(); }
      g.globalAlpha = (t.out ? t.a.x : Math.min(1, 2 * t.a.x)) * t.d; g.font = font(700, f);
      g.fillStyle = `rgb(${Math.round(mix(242, 217, q))}, ${Math.round(mix(243, 119, q))}, ${Math.round(mix(245, 87, q))})`; g.fillText(nm, z.x, y);
      if (z.say) { const sg = signOf(z.s.move); g.fillStyle = sg > 0 ? UP : sg < 0 ? DOWN : SOFT; g.fillText(z.mv, z.x + wn + 0.32 * f, y); }
      if (up < 0.995) g.restore();
    }

    /* where a company is on the screen now: for its card */
    T.spot = (t) => { const n = T.by.get(t), r = T.cv.getBoundingClientRect(); if (!n || n.gone || n.rug || !T.goal.pos.has(t)) return null; const s = shapeOf(n); return { s: [s[0] + r.left, s[1] + r.top, s[2], s[3], s[4]], lay: n.C && n.k.x > 0.5 ? n.C.lay : n.B, n }; };
    T.home = (t) => { const p = T.goal && T.goal.pos.get(t), r = T.cv.getBoundingClientRect(), n = T.by.get(t); return p && n && !p.rug ? { s: [p.x + r.left, p.y + r.top, p.w, p.h, p.q], lay: n.B, n } : null; };

    /* ---- the hand on it: pointer, finger, keys */
    const at = (e) => { const r = T.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const inside = (z, x, y) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h;
    /* what is under a point, in the resting picture: what stepped aside keeps its place under the pointer */
    function under(x, y, reach) {
      const g = T.goal;
      if (g.map) {
        const z = g.zones.find((q) => inside(q, x, y));
        if (!z) return null;
        if ((T.phone && !T.st.zoom) || y < z.y + z.band) return T.st.zoom ? null : { s: z.name };
        const r = z.s.rows.find((c) => { const p = g.pos.get(c.t); return !!p && Math.abs(x - p.x) <= p.w / 2 + 1 && Math.abs(y - p.y) <= p.h / 2 + 1; });
        return r ? { t: r.t } : null;
      }
      let best = reach, t = null;
      g.pos.forEach((p, k) => { if (p.rug) return; const q = Math.hypot(p.x - x, p.y - y) - p.w / 2; if (q < best) { best = q; t = k; } });
      return t ? { t } : null;
    }
        function go(x, y, reach) {
      if (!T.goal || busy()) return;
      const w = under(x, y, reach), t = w && w.t ? w.t : null, s = w && w.s ? w.s : null;
      T.mu = T.phone ? T.goal.yb - y : x; T.over = !T.goal.map; T.key = false;
      T.cv.style.cursor = w ? "pointer" : "";
      if (t === T.hot && s === T.sec && (t || T.goal.map)) return;
      const told = t !== T.hot || s !== T.sec;
      T.hot = t; T.sec = s;
      T.aim(still()); if (told) o.onRead(t ? { t } : s ? { s } : null); T.kick();
    }
    function out() { if (!T.over && !T.hot && !T.sec) return; T.over = false; T.hot = T.sec = T.mu = null; T.cv.style.cursor = ""; if (!T.goal) return; T.aim(still()); o.onRead(null); T.kick(); }
    T.cv.addEventListener("pointermove", (e) => {
      const [x, y] = at(e), d = T.touch;
      if (e.pointerType === "mouse") { go(x, y, 7); return; }
      if (!d || d.off) return;
      /* a finger reads only once it clearly runs across; a scroll, up or down, never touches the picture */
      const dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y);
      if (!d.on) { if (dy > 10 && dy >= dx) d.off = true; else if (dx > 10 && dx > 1.4 * dy) { d.on = true; clearTimeout(T.letGo); } if (!d.on) return; }
      go(x, y, 30);
    });
    T.cv.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { if (T.hot) out(); T.touch = { x: e.clientX, y: e.clientY, on: false, off: false }; } });
    T.cv.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse" && T.touch) { T.read = T.touch.on; T.touch = null; if (T.read) T.letGo = setTimeout(out, 900); } });
    T.cv.addEventListener("pointercancel", () => { T.touch = null; clearTimeout(T.letGo); out(); });
    T.cv.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") out(); });
    T.cv.addEventListener("click", (e) => {
      if (T.read) { T.read = false; return; }
      if (e.detail > 1 || !T.goal || T.live) return;
      const [x, y] = at(e), w = under(x, y, T.phone ? 12 : 7);
      if (w && w.t) o.onBox(w.t); else if (w && w.s) o.onSector(w.s);
    });
    T.keys.addEventListener("focusin", (e) => { const b = e.target.closest(".mk-b"); if (!b || !b.matches(":focus-visible") || !T.goal) return; [...T.keys.children].forEach((x) => { x.tabIndex = x === b ? 0 : -1; }); const [k, v] = [b.dataset.k[0], b.dataset.k.slice(2)]; T.key = true; T.sec = k === "s" ? v : null; T.hot = null; if (k === "t") T.take(v); else { T.aim(still()); o.onRead({ s: v }); T.kick(); } });
    T.keys.addEventListener("focusout", () => { if (T.key) { T.key = false; T.over = true; out(); } });
    /* one tab stop: the arrow keys go to the nearest that way, Home and End to the first and the last */
    T.keys.addEventListener("keydown", (e) => {
      const b = e.target.closest(".mk-b"), dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      if (!b || e.altKey || e.ctrlKey || e.metaKey || (!dir && e.key !== "Home" && e.key !== "End")) return;
      const all = [...T.keys.children];
      let to = e.key === "Home" ? all[0] : e.key === "End" ? all[all.length - 1] : null, best = Infinity;
      if (dir) all.forEach((el) => { if (el === b) return; const dx = el.at[0] - b.at[0], dy = el.at[1] - b.at[1], along = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1] + dy * dir[0]); if (along > 1 && along + 2 * off < best) { best = along + 2 * off; to = el; } });
      e.preventDefault(); e.stopPropagation();
      if (to) to.focus({ preventScroll: true });
    });
    T.stop = () => { (T.stops || []).forEach((f) => f()); cancelAnimationFrame(T.raf); clearTimeout(T.letGo); clearTimeout(T.aheadT); if (T.unskip) T.unskip(); };
    T.watch = () => {
      T.stops = [];
      if (!("ResizeObserver" in window)) return;
      /* a new size: drawn again at once, then at most ten times a second while the window is still moving */
      let t = 0, last = 0;
      const again = () => { last = performance.now(); T.draw(); }, ro = new ResizeObserver(() => { if (!T.goal || (T.el.clientWidth === T.W && T.el.clientHeight === T.H)) return; clearTimeout(t); if (performance.now() - last > 100) again(); else t = setTimeout(again, 100); });
      const io = new IntersectionObserver((en) => { T.seen = en[en.length - 1].isIntersecting; if (T.seen) T.kick(); else if (T.live) T.finish(); });
      ro.observe(T.el); io.observe(T.el);
      T.stops.push(() => { ro.disconnect(); io.disconnect(); clearTimeout(t); });
    };
    return T;
  }

  /* ================================================================ the words over the picture */
  /* a headline of one or two clauses, the second in orange: one line on a computer, a line each on a phone, its type as large as the
     line allows. The old words leave the way the reader is going, the new ones rise word by word from behind their masks; where they
     share two lines (phones) the new ones wait until the old ones are out */
  const wide = () => innerWidth >= 1000;
  /* the largest type that keeps each clause on its line, for the room there is now */
  function fitHead(el) {
    const room = el.parentNode.clientWidth;
    if (!el._s || !room) return;
    const max = parseFloat(getComputedStyle(el).fontSize) || 40, size = (segs) => { const ems = segs.map((s) => em(s, 700)), need = (wide() ? ems.reduce((a, b) => a + b + 0.24, -0.24) : Math.max(...ems)) * 0.99; return `${Math.max(20, Math.min(max, (room - 4) / need)).toFixed(2)}px`; };
    [...el.children].forEach((b) => { b.style.fontSize = size(b._s || el._s); });
  }
  function headline(el, segs, now, dir = 1, delay = 0) {
    const key = segs.join("|");
    if (el._k === key && !now) return;
    const old = el._k != null && el._k !== key && !now && !still() ? el.lastElementChild : null, quick = (now || still()) && now !== "in";
    el._k = key; el._s = segs;
    const ws = segs.map((s, i) => s.split(" ").map((w) => h("span", { class: `wd${i ? " is-cl" : ""}` }, h("span", {}, w))));
    const box = h("span", { class: "hl" }, ws.map((l, i) => [i ? " " : null, h("span", { class: "cl" }, l.flatMap((w, j) => (j ? [" ", w] : [w])))]));
    box._s = segs;
    [...el.children].forEach((x) => { if (x !== old) x.remove(); });
    el.append(box);
    fitHead(el);
    if (quick) return;
    let i = 0;
    ws.forEach((l, k) => l.forEach((w) => { w.firstChild.animate([{ transform: `translateY(${112 * dir}%)` }, { transform: "none" }], { duration: 760, delay: delay + (old ? (wide() ? 90 : 250) : 0) + 16 * i++ + 80 * k, easing: EASE, fill: "backwards" }); }));
    if (!old) return;
    old.classList.add("was"); old.setAttribute("aria-hidden", "true");
    const out = [...old.querySelectorAll(".wd > span")], from = out.map((w) => getComputedStyle(w).transform);
    out.forEach((w, j) => { w.getAnimations().forEach((a) => a.cancel()); const a = w.animate([{ transform: from[j] }, { transform: `translateY(${-112 * dir}%)` }], { duration: 230, delay: wide() ? 5 * j : 0, easing: AWAY, fill: "both" }); if (j === out.length - 1) a.onfinish = () => old.remove(); });
  }
  /* the reading line: a name and its move, then the longest wording that fits; the old words leave by the top, the new ones come from
     under the line. Quick changes (a hand crossing the picture) do not roll */
  let saidAt = 0;
  const textW = (s, px) => K.textW(s, px, 400);
  function reading(x, now) {
    const el = M.sub, room = el.clientWidth, px = parseFloat(getComputedStyle(el).fontSize) || 16, lead = x.who ? em(x.who, 700) * px * 1.2 + em(x.mv, 700) * px * 1.2 + 22 : 0;
    const text = x.line.filter(Boolean).find((s, i, l) => i === l.length - 1 || !room || textW(s, px) + lead <= room) || "", key = `${x.who || ""}|${x.mv || ""}|${text}`, quick = now === true || still() || performance.now() - saidAt < 180;
    el._x = x;
    if (el._k === key && now !== "in") return;
    saidAt = performance.now(); el._k = key;
    const old = quick || now === "in" ? null : el.querySelector("span:not(.was)");
    const inn = h("span", {}, x.who ? [h("b", {}, x.who), " ", h("b", { class: tone1(x.m) }, x.mv), " "] : null, room && textW(text, px) + lead > room + 2 && x.who ? "" : text);
    [...el.children].forEach((c) => { if (c !== old) c.remove(); });
    el.append(inn);
    if (quick) return;
    if (old) { old.className = "was"; old.setAttribute("aria-hidden", "true"); old.animate([{ transform: "none" }, { transform: "translateY(-105%)" }], { duration: 160, easing: AWAY, fill: "both" }).onfinish = () => old.remove(); }
    inn.animate([{ transform: "translateY(105%)" }, { transform: "none" }], { duration: old ? 300 : 520, delay: now === "in" ? 900 : 130, easing: EASE, fill: "backwards" });
  }
  /* one row of words, one of them chosen: the orange rule under it slides to the next */
  function tabs(cls, buttons) {
    const rule = h("i", { "aria-hidden": "true" }), el = h("div", { class: `mm-tabs ${cls}` }, buttons, rule);
    el.mark = (b, now) => { el._b = b || el._b; const x = el._b; if (!x || !x.offsetWidth) return; rule.style.transitionDuration = now || still() ? "0ms" : ""; rule.style.transform = `translateX(${x.offsetLeft}px) scaleX(${x.offsetWidth / 100})`; };
    return el;
  }
  const words = () => {
    const mp = mapOf(M.key), b = boardOf(M.key), s = M.zoom && secOf(mp, M.zoom);
    return s ? sectorStory(mp, s) : M.lit ? M.lit.words : M.view === "sector" ? mapStory(mp, b) : storyOf(mp, b);
  };
  /* another width: the headline, the two rules and the reading line are measured again in the same frame */
  function refit() { if (!M.T || !M.h2.firstChild) return; fitHead(M.h2); [M.ix, M.vw].forEach((x) => { if (x) x.mark(null, true); }); if (M.sub._x) reading(M.sub._x, true); }
  /* what the picture is made of: how many are drawn, what their size and color mean, whom the counts are of, who is left out */
  function footnote() {
    const mp = mapOf(M.key), g = M.T && M.T.goal, day = weekday(mp.as_of), move = M.view === "move", part = g && g.drawn.length < g.rows.length;
    if (!g) return;
    const n = g.rows.length, says = M.zoom && move ? `The ${plural(n, "company", "companies")} of the sector` : M.lit ? plural(n, "company", "companies") : g.says, all = part && !M.lit;
    M.enc.textContent = `${says}. Size: market value${move ? ", small discs enlarged" : ""}. Color: ${day}'s move.${all ? ` The ${move ? "counts" : "sectors' moves"} cover all ${n}${move ? "; the" : "."}` : move ? " The" : ""}${move ? " scale is wider near zero." : ""}`;
    const out = mp.out.map((r) => brand(r.n)), left = out.length > 3 ? [...out.slice(0, 2), `${out.length - 2} more`] : out, last = left.pop();
    M.src.textContent = `${MAP_SOURCE}${last ? ` ${left.length ? `${left.join(", ")} and ${last}` : last} left out: share counts out of date.` : ""}`;
  }
  function onRead(what) {
    clearTimeout(M.backT);
    if (!what) { M.backT = setTimeout(() => { if (M.T) reading(words()); }, 60); return; }
    const mp = mapOf(M.key), r = what.t && mp.rows.find((x) => x.t === what.t), s = what.s && secOf(mp, what.s);
    if (r) { const d = Math.abs(gained(r)) >= 0.5 ? `, the day ${r.m < 0 ? "took" : "added"} ${money(Math.abs(gained(r)))}` : ""; reading({ who: brand(r.n), m: r.m, mv: pct(r.m), line: [`${money(r.c)} of market value${d}`, `${money(r.c)}${d}`, money(r.c)] }); }
    else if (s) reading({ who: secSay(s.name), m: s.move, mv: pct(s.move), line: [`${plural(s.rows.length, "company", "companies")}, ${share(s.cap / capOf(mp.rows))} of the value`, plural(s.rows.length, "company", "companies"), ""] });
  }

  /* ================================================================ the close and the moves */
  /* the close: every fresh figure (22 Dec 2026), first the products whose price is not their index's level (their move alone), then
     the rates and prices that have a level of their own; one of an earlier day says its day beside its name; one more than three
     weekdays old is left out here (named in the note) and stays in "All the figures" */
  const GROUPS = [["Stocks", ["spx", "ndx", "sx5e", "dax", "ftsemib", "nikkei"]], ["Rates and currencies", ["us10y", "eurusd"]]];
  const grouped = (board) => {
    const named = new Set(GROUPS.flatMap((g) => g[1]));
    return [...GROUPS.map(([title, keys]) => ({ title, items: board.filter((b) => keys.includes(b.key)) })),
      { title: "Commodities and crypto", items: board.filter((b) => !named.has(b.key)) }].filter((g) => g.items.length);
  };
  const nameIn = (b) => (b.key === "us10y" ? "US 10-year yield" : labelOf(b)), rise = (...kids) => h("span", { class: "rv" }, h("span", {}, kids));
  function closeStrip(board) {
    const shown = fresh(board), out = staleOf(board), common = commonOf(shown);
    const table = (title, items, level) => (items.length ? h("table", { class: "mm-ct" },
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, title), level ? h("th", { scope: "col", class: "lv" }, "Level") : null, h("th", { scope: "col", class: "c" }, "Move"))),
      h("tbody", {}, items.map((b, i) => {
        const f = tileFigures(b), other = b.as_of && b.as_of !== common;
        return h("tr", { class: "mm-c", style: `--i:${i}`, title: `${b.what || labelOf(b)}, ${b.source}${b.as_of ? `, ${dayOf(b.as_of)}` : ""}` },
          h("th", { scope: "row" }, nameIn(b), other ? [" ", h("small", { class: "nw-nb" }, dayOf(b.as_of))] : null),
          level ? h("td", { class: "lv" }, rise(f.level || "")) : null, h("td", { class: "c" }, rise(chgEl(b))));
      }))) : null);
    const rows = grouped(shown).flatMap((g) => g.items);
    return h("section", { class: "mm-close", id: "mk-close", "aria-labelledby": "mk-close-h" },
      h("div", { class: "mm-h" }, h("h2", { id: "mk-close-h", tabindex: "-1" }, "The close"), common ? h("p", {}, dayOf(common)) : null),
      h("div", { class: "mm-cts" }, table("Exchange-traded products", rows.filter((b) => !b.show_last), false),
        h("div", { class: "mm-cb" }, table("Rates and prices", rows.filter((b) => b.show_last), true),
          h("p", { class: "mm-note" }, "A fund's move can differ from its index's.",
            out.length ? ` Left out as out of date: ${out.map((b) => `${labelOf(b)} (last quote ${dayOf(b.as_of)})`).join(", ")}.` : "", " ",
            h("button", { type: "button", class: "mm-go", onclick: () => openMarkets() }, "All the figures and their sources")))));
  }
  /* the biggest moves: the falls and the rises. Each is its disc from the picture, its name, its move, and under it a line as long as
     the move, one scale for both lists. Every row has the same shape: the reasons the desks wrote are here, linked to their source, when
     most of the moves have one; otherwise in the company's card */
  function moversBlock(mv) {
    const five = (list) => (list || []).slice(0, 5), down = five(mv.down), up = five(mv.up), top = Math.max(0, ...[...down, ...up].map((x) => Math.abs(x.move) || 0));
    const said = [...down, ...up].filter((x) => x.why).length * 2 >= down.length + up.length;
    const row = (x, i) => {
      const card = hasCard(x.ticker), pic = face(x.ticker, x.move), r = rowOf(x.ticker);
      (M.faces || (M.faces = [])).push(pic);
      return h("li", { class: `mm-mv${x.move < 0 ? " is-down" : ""}`, style: `--i:${i};--k:${top > 0 ? ((Math.abs(x.move) || 0) / top).toFixed(4) : 0}` },
        h(card ? "button" : "div", { type: card ? "button" : null, class: "mm-mv-l", onclick: card ? () => openFrom(x.ticker, pic) : null, "aria-label": card ? `${cleanName(x.name)} (${x.ticker}), ${pct(x.move)}: its card` : null },
          pic, h("span", { class: "id" }, h("b", {}, cleanName(x.name)), h("small", {}, x.ticker, r ? `, ${secSay(r.r.s)}` : null)), h("span", { class: `mv ${tone1(x.move) || ""}`.trim() }, rise(pct(x.move)))),
        x.why && said ? h("p", { class: "why" }, x.url ? extLink(x.url, cap1(x.why)) : cap1(x.why)) : null, h("span", { class: "gauge", "aria-hidden": "true" }, h("i", {})));
    };
    const group = (title, list) => (list.length ? h("div", { class: "mm-mg" }, h("h3", {}, title), h("ul", {}, list.map(row))) : null);
    return [group("Falls", down), group("Rises", up)];
  }
  /* "All the figures": groups in a grid, each figure with its day and source when they differ from its group's */
  function openMarkets() {
    const d = surface("markets", "modal"), board = S.D.board || [];
    const blocks = grouped(board).map((g) => {
      const tally = new Map();
      g.items.forEach((b) => { const k = `${b.as_of}|${b.source}`; tally.set(k, (tally.get(k) || 0) + 1); });
      const common = [...tally.entries()].sort((a, b) => b[1] - a[1] || (b[0] > a[0] ? 1 : -1))[0][0], [cDay, cSrc] = common.split("|");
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
  /* the lists come on as they come into view: ready as their first line enters (a page read without scrolling keeps them whole), then
     the discs open, the lines draw and the figures rise, row by row */
  function reveal(root) {
    if (still() || !("IntersectionObserver" in window)) return null;
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      near.unobserve(e.target);
      if (e.boundingClientRect.top < innerHeight * 0.86) return;     // already in view: left as it is
      e.target.classList.add("is-armed"); on.observe(e.target);
    })), on = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { on.unobserve(e.target); e.target.classList.remove("is-armed"); } }), { rootMargin: "0px 0px -10% 0px" });
    root.querySelectorAll(".mm-mg, .mm-ct").forEach((x) => near.observe(x));
    return () => { near.disconnect(); on.disconnect(); };
  }

  /* ================================================================ a company's card opens from its disc */
  /* the object itself crosses to the card and becomes its logo, along a low arc: across first, under the headline, then up into the card,
     where it arrives with it. It travels on a canvas over the dialog (a popover: without them the card simply opens) */
  function travel(from, to, ms, home, done) {
    const cv = h("canvas", { class: "mk-fly", popover: "manual", "aria-hidden": "true" });
    if (still() || !cv.showPopover) { done(); return; }
    document.body.append(cv);
    cv.showPopover();
    const dpr = Math.min(2, window.devicePixelRatio || 1), g = cv.getContext("2d"), o = bareLay(1, 1), A = Object.assign({}, from.lay);
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = "high";
    let t0 = 0;
    const run = (now) => {
      if (!t0) t0 = now - 16;
      const t = clamp((now - t0) / ms, 0, 1), fast = 1 - (1 - t) ** 3, late = t * t * (3 - 2 * t), late2 = late * late, k = home ? [fast, fast] : [fast, late2], s = from.s.map((v, i) => mix(v, to.s[i], i === 0 ? k[0] : i === 1 ? k[1] : late));
      g.clearRect(0, 0, innerWidth, innerHeight);
      paintOne(g, dpr, from.n, s[0], s[1], s[2], s[3], s[4], blend(A, to.lay, late, s[2], s[3], o), from.n.f.color, 1, home ? ramp(0.75, 1, t) : ramp(0.25, 0, t), 2);
      if (t < 1 && cv.isConnected) requestAnimationFrame(run); else { done(); requestAnimationFrame(() => cv.remove()); }
    };
    requestAnimationFrame(run);
  }
  /* the card's disc: where it will be when the card has slid in */
  function landing() {
    const d = document.querySelector("dialog.nw-d-company[open]"), pic = d && d.querySelector(".mk-face");
    if (!pic) return null;
    d.style.animation = "none";
    const r = pic.getBoundingClientRect();
    d.style.animation = "";
    pic.draw();
    return { pic, s: [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, 1] };
  }
  function flyIn(from, back) {
    const to = landing();
    if (!to || !from || still() || !("showPopover" in HTMLElement.prototype)) return;
    const n = from.n;
    M.flown = { t: n.t, back, to: to.s };
    to.pic.style.visibility = "hidden";
    if (back) n.away = true;
    travel(from, { s: to.s, lay: fitBox(to.s[2], to.s[3], true, n.f, 13, true) }, 380, false, () => { to.pic.style.visibility = ""; });
  }
  /* from the picture, or from a disc of the lists */
  function openBox(t) { const from = M.T.spot(t); M.T.setPick(t); openCompany(t, "map"); flyIn(from, true); }
  function openFrom(t, pic) {
    const r = pic.getBoundingClientRect(), n = { t, f: facts(t, moveOf(t)) };
    openCompany(t);
    flyIn({ s: [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, 1], lay: fitBox(r.width, r.height, true, n.f, 13, true), n }, false);
  }
  /* the card goes the way it came, whole, in 200 ms; when it is out its object comes home from that edge */
  const low = () => innerWidth < 700;
  function cardLeaves(d) {
    if (d.name !== "company") return 0;
    const a = d.el.animate([{ transform: "none" }, { transform: low() ? "translateY(100%)" : "translateX(100%)" }], { duration: 200, easing: "cubic-bezier(.4, 0, 1, .7)", fill: "forwards" });
    setTimeout(() => a.cancel(), 280);
    return 200;
  }
  function cardClosed(t) {
    const T = M.T, f = M.flown, n = T && T.by.get(t);
    M.flown = null;
    if (!T) return;
    const home = f && f.back && n && n.away ? T.home(t) : null, land = () => { if (n) { n.away = false; T.kick(); } };
    if (T.pick === t) T.setPick(null);
    if (!home) { land(); return; }
    const [x, y, w] = f.to, s = [low() ? x : innerWidth + w, low() ? innerHeight + w : y, w, w, 1];
    travel({ s, lay: fitBox(w, w, true, n.f, 13, true), n }, home, 420, true, land);
  }

  /* ================================================================ the page */
  const ready = () => window.dispatchEvent(new Event("sv:ready"));   // the page is on screen: the brand loader may lift
  const quiet = (status, ...kids) => h("div", { class: "bf mk-page is-quiet" }, h("header", { class: "mm-mast bf-w" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Market Maps"), h("p", { role: status ? "status" : null }, ...kids)));
  const VIEWS = [["move", "By the day's move", "By move"], ["sector", "By sector", "By sector"]];
  function pageView(D) {
    const keys = mapKeys(), mp = mapOf("spx");
    M.keys = keys; M.faces = [];
    M.h2 = h("h2", { id: "mk-map-h", class: "mm-t", tabindex: "-1" });
    M.sub = h("p", { class: "mm-sub" });
    M.back = h("button", { type: "button", class: "mm-go", hidden: true, onclick: () => goBack() });
    M.extra = h("div", { class: "mk-also", hidden: true });
    M.enc = h("p", {}); M.src = h("p", {}, MAP_SOURCE);
    M.ix = keys.length > 1 ? tabs("is-ix", keys.map((k) => h("button", { type: "button", "aria-pressed": "false", onclick: () => { if (k !== M.key || M.lit || M.zoom) pick(k); } }, mapName(k)))) : null;
    /* two views, one choice: the arrow keys move it, as in any radio group */
    M.vw = tabs("is-vw", VIEWS.map(([v, long, short]) => h("button", { type: "button", role: "radio", "aria-checked": "false", tabindex: "-1", "data-v": v, onclick: () => setView(v) }, h("span", { class: "is-long" }, long), h("span", { class: "is-short", "aria-hidden": "true" }, short))));
    M.vw.setAttribute("role", "radiogroup"); M.vw.setAttribute("aria-label", "How the companies are arranged");
    if (M.ix) { M.ix.setAttribute("role", "group"); M.ix.setAttribute("aria-label", "Index"); }
    M.vw.addEventListener("keydown", (e) => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); const v = M.view === "move" ? "sector" : "move"; setView(v); [...M.vw.children].find((b) => b.dataset.v === v).focus(); });
    M.T = picture({ onRead, onBox: openBox, onSector: (n) => zoom(n), onDraw: footnote });
    const mapSec = M.sec = h("section", { class: "mm-map", id: "mk-map", "aria-labelledby": "mk-map-h" }, M.h2, h("div", { class: "mm-row" }, M.ix, h("div", { class: "mm-read" }, M.back, M.sub), M.vw), M.T.el, M.extra, h("div", { class: "mm-foot" }, M.enc, M.src));
    mapSec.addEventListener("keydown", (e) => { if (e.key === "Escape" && (M.zoom || M.lit) && !anyDialog()) { e.preventDefault(); goBack(); } });
    const mv = D.moves || {};
    const moves = (mv.down || []).length || (mv.up || []).length ? h("section", { class: "mm-moves", id: "mk-moves", "aria-labelledby": "mk-moves-h" },
      h("div", { class: "mm-h is-or" }, h("h2", { id: "mk-moves-h", tabindex: "-1" }, "The biggest moves"), h("p", {}, `Among the ${(D.map || {}).n || 200} largest S&P 500 companies`)),
      h("div", { class: `mm-mgs${(mv.down || []).length && (mv.up || []).length ? " is-two" : ""}` }, moversBlock(mv),
        h("p", { class: "mm-note" }, h("button", { type: "button", class: "mm-go", onclick: () => { toMap(); litMoves(); } }, "See them alone in the picture"),
          mv.source && !MAP_SOURCE.startsWith(mv.source.replace(/\s*\(.*$/, "")) ? h("span", {}, `${mv.source}.`) : null))) : null;     // the picture's source line says it
    const board = D.board || [], day = longDay(mp && mp.as_of);
    return h("div", { class: "bf mk-page" },
      h("header", { class: "mm-mast bf-w" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Market Maps"), h("p", {}, day ? `${day} close` : "The last close")),
      h("div", { class: "bf-w" }, mapSec, h("div", { class: "mm-two" }, moves, board.length ? closeStrip(board) : null),
        h("footer", { class: "bf-foot" }, h("p", {}, LEGAL, " What drives these moves is in ", h("a", { href: "#/news" }, "Market Themes"), "."))));
  }
  /* the page as its state says: an index by move or by sector, a sector alone, or a set of companies alone. dir: the way the reader is
     going (1 onward, -1 back) */
  const stateOf = (key, view, name = null, lit = null) => {
    const mp = mapOf(key), b = boardOf(key), s = name && view === "move" ? secOf(mp, name) : null;
    return { key, view, mp, zoom: name, index: b && ok(b.change) ? { m: b.change, label: labelOf(b) } : null, focus: s ? { id: name, set: new Set(s.rows.map((r) => r.t)) } : lit ? { id: lit.id, set: lit.set } : null };
  };
  function draw(kind, dir = 1) {
    const T = M.T, mp = mapOf(M.key), now = kind === "jump";
    if (!T || !mp) return;
    if (M.ix) { [...M.ix.children].forEach((x, i) => { if (M.keys[i]) x.setAttribute("aria-pressed", String(M.keys[i] === M.key)); }); M.ix.mark(M.ix.children[M.keys.indexOf(M.key)], now || kind === "enter"); }
    [...M.vw.children].forEach((x) => { if (!x.dataset.v) return; const on = x.dataset.v === M.view; x.setAttribute("aria-checked", String(on)); x.tabIndex = on ? 0 : -1; if (on) M.vw.mark(x, now || kind === "enter"); });
    M.back.hidden = !(M.zoom || M.lit);
    M.back.textContent = M.zoom ? "All sectors" : "Every company";
    M.extra.hidden = !(M.lit && M.lit.line && !M.zoom);
    M.sec.classList.toggle("has-also", !M.extra.hidden);
    M.extra.replaceChildren(...(M.extra.hidden ? [] : [M.lit.line]));
    M.extra.querySelectorAll(".mk-face").forEach((c) => c.draw());
    const w = words();
    headline(M.h2, w.head, kind === "enter" ? "in" : now, dir, kind === "enter" ? 60 : 0);
    reading(w, kind === "enter" ? "in" : now);
    T.show(Object.assign(stateOf(M.key, M.view, M.zoom, M.lit), { aria: `The ${mapName(M.key)}: ${plural(mp.rows.length, "company", "companies")} by market value and by ${weekday(mp.as_of)}'s move. ${sectorsOf(mp).map((s) => `${secSay(s.name)} ${pct(s.move)}`).join(", ")}` }), kind);
    footnote();
    /* the address says what is on show: an index, a view, a sector */
    Object.assign(S.url, { map: M.lit && M.lit.url ? M.lit.url : M.key === "spx" ? null : M.key, view: M.view === "sector" ? "sector" : null, sector: M.zoom });
    syncURL();
    if (!M.lit) T.ahead([...M.keys.flatMap((k) => VIEWS.map(([v]) => stateOf(k, v))), ...(M.zoom ? [stateOf(M.key, M.view === "move" ? "sector" : "move", M.zoom)] : [])]);
  }
  function setView(v) {
    if (M.view === v && !M.lit) { if (M.zoom) zoom(null); return; }
    const dir = v === "sector" ? 1 : -1;
    M.view = v; M.lit = null;
    draw("view", dir);
  }
  /* a sector alone, or all of them again */
  function zoom(name) {
    const was = M.zoom, a = document.activeElement, held = !a || a === document.body || a === M.back || (M.T && M.T.keys.contains(a));
    M.zoom = name;
    draw("zoom", name ? 1 : -1);
    if (held) { if (name) M.back.focus({ preventScroll: true }); else if (M.view === "sector") M.T.focusOn(`s:${was}`); }
  }
  const goBack = () => { if (M.zoom) zoom(null); else if (M.lit) pick(M.key, null, "view", -1); };
  /* the index `k`, whole, or a set of its companies alone (the Claude Portfolio's holdings, the biggest moves) */
  function pick(k, lit = null, kind = "view", dir = null) {
    if (!mapOf(k)) return;
    const way = dir || (M.keys.indexOf(k) < M.keys.indexOf(M.key) ? -1 : 1);
    M.key = k; M.lit = lit; M.zoom = null;
    if (lit) M.view = "move";
    draw(kind, way);
  }
  const toMap = () => scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });     // the whole picture stands in the first screen
  /* the five biggest falls and rises, alone in the picture */
  function litMoves() {
    const m = S.D.moves || {}, down = (m.down || []).slice(0, 5), up = (m.up || []).slice(0, 5), both = down.length && up.length, n = count(down.length).toLowerCase();
    pick("spx", { id: "moves", set: new Set([...down, ...up].map((x) => x.ticker)), words: { head: both ? [`The ${n} biggest falls`, `and the ${count(up.length).toLowerCase()} biggest rises`] : ["The biggest moves"], line: ["The small points on the axis are the other companies.", "Small points: the other companies."] } });
  }
  /* the Claude Portfolio's holdings, alone in the S&P 500 picture (the Portfolio's "See them on the S&P 500 map": ?map=cp) */
  async function litPortfolio(kind) {
    let held = [];
    try { held = ((await api("/api/cp/holdings")).rows || []).map((r) => r.ticker).filter(Boolean); } catch (_) { held = []; }
    const mp = mapOf("spx");
    if (!mp || !M.el || S.route !== "markets") return;
    const rows = mp.rows.filter((r) => held.includes(r.t)), off = held.filter((t) => !rows.some((r) => r.t === t)), up = rows.filter((r) => signOf(r.m) > 0).length;
    if (!rows.length) { pick("spx", null, kind); return; }
    pick("spx", { id: "cp", set: new Set(rows.map((r) => r.t)), url: "cp", words: { head: ["The Claude Portfolio's holdings,", `${up} of ${rows.length} on the map rose`], line: [`${rows.length} of its ${plural(held.length, "holding", "holdings")} are on the map. The points on the axis are the other companies.`, `${rows.length} of ${plural(held.length, "holding", "holdings")} are on the map.`] },
      line: off.length ? h("p", {}, h("span", {}, "Also held"), off.map((t) => (hasCard(t) ? h("button", { type: "button", onclick: (e) => openFrom(t, e.currentTarget.firstChild) }, face(t), t) : h("span", { class: "is-co" }, face(t), t)))) : null }, kind);
  }
  const onStage = (t) => { const p = M.T && M.T.goal && M.T.goal.pos.get(t); return !!p && !p.rug; };
  /* a company's card asked to show it (from the moves, "Also held" or a link): in hand, in view */
  function showOnMap(t, key) {
    if (key !== M.key || !onStage(t)) pick(key);
    if (!onStage(t)) zoom(rowOf(t).r.s);                              // not among the ones drawn: its sector alone has room for all of them
    M.T.setPick(t);
    onRead({ t });
    toMap();
    M.T.focusOn(`t:${t}`);
  }
  /* ?co=: the card, its company in hand when it is on the picture */
  function openCard(t) { if (!hasCard(t)) return; const on = onStage(t); if (on) M.T.setPick(t); openCompany(t, on ? "map" : null); const to = landing(); if (to) to.pic.style.visibility = ""; }
  function apply(params, kind) {
    const get = (k) => params && params.get(k), want = get("map"), co = get("co");
    if (want === "cp") { litPortfolio(kind).then(() => { if (co) openCard(co); }); return; }
    const k = want && mapOf(want) ? want : "spx", v = get("view") === "sector" ? "sector" : "move", s = secOf(mapOf(k), get("sector")) ? get("sector") : null;
    if (k !== M.key || v !== M.view || s !== M.zoom || M.lit || kind) { M.key = k; M.view = v; M.zoom = s; M.lit = null; draw(kind || "view"); }
    if (co) openCard(co);
  }
  /* the opening plays once a visit, after the brand loader; never on a link to a company */
  const SEEN = "sv-maps-in";
  function opening(params) {
    const seen = K.keep("session", SEEN) === "1" || K.keep("session", "sv-news-in") === "1";
    K.keep("session", SEEN, "1");
    return !seen && !still() && !(params && (["co", "view", "sector"].some((k) => params.get(k)) || params.get("map") === "cp"));
  }

  Pages.markets = {
    title: "Market Maps",
    async render(el, params) {
      M.el = el; M.T = null;
      el.replaceChildren(quiet(true, "Loading the maps…"));
      const inks = marks(), got = await K.load(() => { if (M.el === el && el.isConnected && M.T) { M.T.draw(); refit(); (M.faces || []).forEach((c) => c.draw()); } });
      if (!el.isConnected || Router.current !== "markets" || M.el !== el) return;
      K.mount("markets", el, got.D, { map: { show: showOnMap, closed: cardClosed }, sector: secSay, leave: cardLeaves, day: (s, year) => (year ? dayYear : dayOf)(s), face: (t) => { const c = face(t); requestAnimationFrame(() => c.draw()); return c; }, fonts: () => { if (M.T) { M.T.draw(); refit(); } } });
      const who = (document.querySelector('meta[name="author"]') || {}).content, D = S.D;
      document.title = who ? `Market Maps · by ${who}` : "Market Maps";
      if (!D || D.state !== "live" || !mapOf("spx")) {
        el.replaceChildren(quiet(false, got.failed ? "The maps could not load." : "New maps come every weekday night, after the US close."));
        ready();
        return;
      }
      M.key = "spx"; M.lit = null; M.zoom = null; M.view = "move";
      el.replaceChildren(pageView(D));
      M.T.watch();
      const ro = "ResizeObserver" in window ? new ResizeObserver(refit) : null, off = reveal(el);
      if (ro) ro.observe(M.sec);
      M.off = () => { if (ro) ro.disconnect(); if (off) off(); };
      const play = opening(params), here = () => M.el === el && el.isConnected && M.T && !M.T.goal;
      let drawn = false;
      const start = () => { if (here()) { drawn = true; apply(params, play ? "enter" : "jump"); } };
      const dress = () => { (M.faces || []).forEach((c) => c.draw()); document.querySelectorAll("dialog[open] .mk-face").forEach((c) => c.draw()); };
      inks.then(() => { if (M.el !== el) return; dress(); if (drawn && M.T) M.T.draw(); });
      ready();
      /* it opens when the brand loader has lifted and the marks are in hand (a second at most) */
      const most = new Promise((res) => { setTimeout(res, play ? 1000 : 250); });
      const lifted = play && document.documentElement.hasAttribute("data-loader") ? new Promise((res) => { addEventListener("sv:loader-done", res, { once: true }); setTimeout(res, 3200); }) : null;
      Promise.all([lifted, Promise.race([inks, most])]).then(start);
    },
    update(params) {
      if (!M.el || S.route !== "markets" || !M.T) return false;
      apply(params);
      return true;
    },
    leave() {
      if (M.T) M.T.stop();
      if (M.off) M.off();
      clearTimeout(M.backT);
      document.querySelectorAll(".mk-fly").forEach((x) => x.remove());
      M.T = M.el = M.off = M.flown = M.sec = null;
      K.unmount();
    },
  };
})();
