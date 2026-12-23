/* Markets Briefing (#/news), "The Night Gallery" (21 Nov 2026). The owner's references: websites as pictures on a curved
   wall around the viewer under a starry sky with an aurora, one lifted toward you, a label at the bottom left with "Step
   inside" and a quiet list on the right; and a tunnel of cards (now the entrance, once a session). His verdicts: "exceptional
   AND CLEAN, no extra stuff", no boxed tiles or sparklines, the phone like the PC, a scroll that works.
     Room   one circular room at night: one WebGL fragment shader draws the sky, the wall and the floor (half resolution,
            at most 30 frames a second, paused when hidden or under a dialog); one row of plates of the same size; the
            focal plate sits on the screen plane at its CSS size, so its text and logos are crisp. All reading text lives
            in one label at the bottom left, with a quiet guide on the right (desktops) or a Contents sheet (tablets,
            phones), and one legal line. The page never scrolls: one controller owns the position for the wheel, the
            trackpad, touch, a mouse drag and the keys, and an exact critically damped spring draws it.
     Page   the same edition as a front page (24 Nov 2026; 22 Dec: the top story, told once, with the lede), a sticky row of
            the sections, each section with its stories, the concept, the week ahead and the wire. Reduced motion, no
            WebGL, or the reader's choice (this browser only; stored as "list", the view's first name).
   29 Nov 2026, the owner: the daily news "deve essere clean, deve essere fatta per settori tipo economia, politica, tech
   ... e ogni sezione deve avere un colore", and the S&P 500 and Nasdaq 100 maps on a page of their own (Market Maps,
   #/markets, markets.js). The briefing is the daily news only, by section (newsroom.py TOPICS: Markets, Economy, Central
   banks, Politics and policy, Tech, Companies, Energy and commodities), each in its own color (SEC_RGB). The room walks
   "Today" (the lede, the sections and their counts), one plate per section (its color, its first headlines, the key
   figure of its lesson), the concept of the day and "All of today's news"; a lesson (newsroom.py's editor) is read
   inside its story's sheet: why it matters, what it moves, what to watch. The interview question is gone ("non mi piace
   questo toglilo"): an older edition's question is never shown.
   Every story and wire line keeps its source, time and link; every ticker gets its logo or a monogram; a company card says
   where the company is listed. The data: GET /api/news/digest (newsroom.py). Nodes are built with h() only. Styles:
   css/site.css. Market Maps borrows this page's kit (SVKit at the end): the words and numbers, the logo tiles, the
   dialogs and a company's card. */
(function () {
  "use strict";

  /* ================================================================ basics */
  const ok = (x) => x != null && Number.isFinite(x);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (t) => t * t * (3 - 2 * t);
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
  const narrow = () => innerWidth < 700;
  const LEGAL = "Summaries by Claude, an AI model. Educational, not investment advice. The portfolio on this site is paper money.";
  const PREF = "sv-news-view", HINT = "sv-news-hint", AT = "sv-news-at", SEEN = "sv-news-in";
  const ONCE = { hint: false, entrance: false };          // without storage: once per page load
  function keep(where, key, v) {
    try {
      const s = where === "session" ? sessionStorage : localStorage;
      if (v === undefined) return s.getItem(key);
      s.setItem(key, v);
    } catch (_) { /* a private window or blocked site data: the page works without it */ }
    return null;
  }
  /* the reader's view, remembered in this browser: "room" or "list" (v2's "tunnel" is the entrance now, so it reads as the room) */
  function pref(v) {
    if (v !== undefined) { keep("local", PREF, v); return v; }
    const p = keep("local", PREF);
    return p === "tunnel" ? "room" : p === "room" || p === "list" ? p : null;
  }
  /* WebGL, probed once a session (a cold probe can hold the main thread for long on a software renderer), and only when
     the room is the answer: the Page never waits for it */
  let GL_OK = null;
  const GLKEY = "sv-news-gl";
  const glKnown = () => GL_OK !== null || keep("session", GLKEY) === "1" || keep("session", GLKEY) === "0";
  function glOk() {
    if (GL_OK !== null) return GL_OK;
    const was = keep("session", GLKEY);
    if (was === "1" || was === "0") { GL_OK = was === "1"; return GL_OK; }
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      GL_OK = !!gl;
      const lose = gl && gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
    } catch (_) { GL_OK = false; }
    keep("session", GLKEY, GL_OK ? "1" : "0");
    return GL_OK;
  }
  /* the room needs WebGL; reduced motion opens the Page unless the reader chose the room */
  const wantRoom = () => { const p = pref(); return p ? p === "room" : !still(); };
  const view = () => (wantRoom() && glOk() ? "room" : "list");

  /* ---------------------------------------------------------------- words and numbers */
  const newTab = () => h("span", { class: "sr-only" }, " (opens in a new tab)");
  const fmtTZ = (o) => new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: "Europe/Berlin", hourCycle: "h23" }, o));
  const F_TIME = fmtTZ({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const F_DAY = fmtTZ({ weekday: "short", day: "numeric", month: "short" });
  const F_YEAR = fmtTZ({ weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const F_LONG = fmtTZ({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const F_WEEKDAY = fmtTZ({ weekday: "long" });
  const F_HM = fmtTZ({ hour: "2-digit", minute: "2-digit" });
  const parts = (f, d) => Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const dateOf = (iso) => new Date(/^\d{4}-\d\d-\d\d$/.test(iso || "") ? `${iso}T12:00:00Z` : iso);
  function when(iso, dateOnly) {
    const d = dateOf(iso);
    if (isNaN(d)) return "";
    if (dateOnly) { const p = parts(F_DAY, d); return `${p.weekday} ${p.day} ${p.month}`; }
    const p = parts(F_TIME, d);
    return `${p.weekday} ${p.day} ${p.month}, ${p.hour}:${p.minute}`;
  }
  const dayOf = (s) => when(s, true);
  const dayNum = (s) => { const d = dateOf(s); if (isNaN(d)) return ""; const p = parts(F_DAY, d); return `${p.weekday} ${p.day}`; };
  const weekday = (s) => { const d = dateOf(s); return isNaN(d) ? "the day" : F_WEEKDAY.format(d); };
  function edition(D, short) {
    const d = new Date(D && D.generated_at);
    if (isNaN(d)) return "";
    const p = parts(short ? F_YEAR : F_LONG, d), t = parts(F_HM, d);
    return `${p.weekday} ${p.day} ${p.month} ${p.year}, ${t.hour}:${t.minute} Berlin`;
  }
  const pct = (x, f = fmt.p1) => (ok(x) ? sign(x, f) : "—");
  const toneOf = (x) => (x > 0.00005 ? "nw-up" : x < -0.00005 ? "nw-down" : null);
  const pad = (n) => String(n).padStart(2, "0");
  const bp = (x) => `${x > 0 ? "+" : x < 0 ? MINUS : ""}${Math.abs(x)} bp`;
  const money = (bn) => (bn >= 1000 ? `$${(bn / 1000).toFixed(2)} trillion` : `$${Math.round(bn)} billion`);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const cap1 = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (_) { return ""; } };
  const sentences = (s) => String(s || "").trim().split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);

  /* ---------------------------------------------------------------- the edition */
  const S = { D: null, stories: [], lessons: [], secs: [], stops: [], el: null, mode: null, route: "news", hooks: {}, off: [], on: false,
    url: {}, plates: [], focal: -1, pos: 0, vel: 0, target: 0, walk: "idle", raf: 0, tPrev: 0, dirty: false, drag: null, anims: [], entering: false };
  function listen(target, type, fn, opt) {
    target.addEventListener(type, fn, opt);
    S.off.push(() => target.removeEventListener(type, fn, opt));
  }
  /* The sections and their colors (29 Nov 2026, newsroom.py TOPICS), in the page's order. Each color reads as text on a
     plate's lighter corner, rgb(26, 33, 54), at 8:1 or more (and on the page and the sheets), is never green or red (the
     signed moves keep those), and two neighbors stay apart for the three common kinds of color blindness; the name is
     always written beside it. */
  const SEC_RGB = { markets: [113, 191, 255], economy: [237, 207, 111], central_banks: [203, 170, 255], policy: [249, 155, 209],
    tech: [105, 227, 240], companies: [231, 204, 174], energy: [255, 164, 96] };
  const SEC_NAMES = { markets: "Markets", economy: "Economy", central_banks: "Central banks", policy: "Politics and policy",
    tech: "Tech", companies: "Companies", energy: "Energy and commodities" };
  const SEC_ORDER = Object.keys(SEC_NAMES);
  const SEC_SHORT = { policy: "Politics", energy: "Energy" };               // on a small plate
  const tint = (c, k = 0.3) => c.map((x) => Math.round(x + (255 - x) * k));
  const ecStyle = (c) => `--ec:${c.join(", ")};--ec-t:rgb(${tint(c).join(", ")})`;
  /* the concept of the day has a look of its own everywhere: paper white, never a section's color */
  const PAPER = [238, 237, 233];
  /* an older edition's sections were the desks' beats (Markets, What moved, Companies, Central banks, Economy, Policy and
     regulation): the server files them already (newsroom.normalize); the page's own fallback puts a company story in its
     company's section by the map's sector (technology and communication: Tech; energy, metals and mining: Energy and
     commodities) */
  const TECH_SECTORS = ["Information Technology", "Communication Services"];
  const COMMODITY_SUBS = /gold|silver|copper|steel|alumin|metals|mining|coal|fertilizer/i;
  function topicOf(it, sid) {
    const s = sid || (it && it.section);
    if (SEC_NAMES[s] && s !== "companies") return s;
    for (const t of (it && it.tickers) || []) {
      const x = rowOf(t);
      if (!x) continue;
      if (TECH_SECTORS.includes(x.r.s)) return "tech";
      if (x.r.s === "Energy" || (x.r.s === "Materials" && COMMODITY_SUBS.test(((x.mp.profiles || {})[t] || {}).sub || ""))) return "energy";
      return "companies";
    }
    return "companies";
  }
  /* the lessons (newsroom.py's editor: up to five, ranked): each one is read inside the story it stands on, its first source */
  function lessonsOf(D) {
    return (D && Array.isArray(D.lessons) ? D.lessons : []).filter((L) => L && typeof L === "object" && L.id && L.title)
      .map((L, i) => ({ L, i })).sort((a, b) => (Number(a.L.rank) || 99) - (Number(b.L.rank) || 99) || a.i - b.i).slice(0, 5).map((x) => x.L);
  }
  const firstUrl = (L) => { const s = (Array.isArray(L.sources) ? L.sources : [])[0]; return s && s.url ? String(s.url) : ""; };
  /* the story each lesson stands on: its first source; when two stories cite that page, the one in the lesson's own
     section (the close and a What moved story can cite one market report). Map: story -> the lesson's rank index */
  function standOn(stories, lessons) {
    const at = new Map();
    lessons.forEach((L, k) => {
      const u = firstUrl(L), own = topicOf(L), its = stories.filter((x) => x.url && x.url === u && !at.has(x));
      const it = its.find((x) => x.secId === own) || its[0];
      if (it) at.set(it, k);
    });
    return at;
  }
  /* every story, section by section in the page's order; in a section the stories a lesson stands on first (by rank) */
  function flatten(D) {
    const all = [];
    (D.sections || []).forEach((s) => (s && Array.isArray(s.items) ? s.items : []).forEach((it) => {
      if (!it || typeof it !== "object" || !it.title) return;
      const id = topicOf(it, s.id);
      all.push(Object.assign({}, it, { secId: id, sec: SEC_NAMES[id], move: !!(it.move || s.id === "movers") }));
    }));
    const at = standOn(all, lessonsOf(D)), rank = (it) => (at.has(it) ? at.get(it) : 99);
    const out = [];
    SEC_ORDER.forEach((id) => all.map((it, k) => ({ it, k })).filter((x) => x.it.secId === id)
      .sort((a, b) => rank(a.it) - rank(b.it) || a.k - b.k).forEach((x) => out.push(x.it)));
    out.forEach((it, i) => { it.n = i + 1; });
    return out;
  }
  const listOf = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter((y) => y != null && String(y).trim()).map(String);
  const conceptOf = (D) => { const c = S.lessons.length && D && D.concept; return c && c.title && listOf(c.body).length ? c : null; };
  const lessonById = (id) => S.lessons.find((L) => L.id === id) || null;
  /* the lesson a story carries (standOn), and a lesson's story and section */
  const lessonOf = (it) => (it && S.lessonAt && S.lessonAt.has(it) ? S.lessons[S.lessonAt.get(it)] || null : null);
  const storyOf = (L) => { for (const [it, k] of S.lessonAt || []) if (S.lessons[k] === L) return it; return null; };
  const lessonSec = (L) => { const it = storyOf(L); return it ? it.secId : topicOf(L); };
  const secOf = (id) => ({ id, name: SEC_NAMES[id] || "Today", rgb: SEC_RGB[id] || SEC_RGB.markets });
  /* the sections with stories, in the page's order: id, name, color, its stories and its best-ranked lesson */
  function sectionsOf() {
    return SEC_ORDER.map((id) => Object.assign(secOf(id), { list: S.stories.filter((it) => it.secId === id), L: S.lessons.find((L) => lessonSec(L) === id) || null }))
      .filter((x) => x.list.length);
  }
  const several = (x) => (x.list.length > 1 ? plural(x.list.length, "story", "stories") : "");   // a count only where there is more than one
  /* a section's name in its color, with its dot (eyebrows, sheets) */
  const secTag = (x, cls) => h("span", { class: `nw-stag${cls ? ` ${cls}` : ""}`, style: ecStyle(x.rgb) }, h("i", { "aria-hidden": "true" }), x.name);
  const meta = (it) => `${it.source}, ${when(it.published, it.date_only)}`;
  const tickersOf = (it) => (it.tickers && it.tickers.length ? it.tickers : it.spark && it.spark.ticker ? [it.spark.ticker] : []);
  const mapOf = (key) => (!S.D ? null : key === "spx" ? S.D.map || null : (S.D.maps || {})[key] || null);
  const boardOf = (key) => ((S.D && S.D.board) || []).find((b) => b.key === key) || null;
  function mapKeys() {
    const keys = mapOf("spx") ? ["spx"] : [];
    ((S.D && S.D.board) || []).forEach((b) => { if (b.key !== "spx" && mapOf(b.key)) keys.push(b.key); });
    Object.keys((S.D && S.D.maps) || {}).forEach((k) => { if (!keys.includes(k) && mapOf(k)) keys.push(k); });
    return keys;
  }
  function rowOf(t) {
    if (!S.D || !t) return null;
    for (const mp of [S.D.map, ...Object.values(S.D.maps || {})]) {
      if (!mp || !Array.isArray(mp.rows)) continue;
      const r = mp.rows.find((x) => x.t === t);
      if (r) return { r, mp };
    }
    return null;
  }
  /* a market value holds only with a recent share count: at most fifteen months old. A map's row says the day of its count (sd); while
     an edition does not, these are the ones whose count was found older on 23 Dec 2026 (MA and V of 2010, CMCSA of 2009, WDAY and DDOG
     of 2018...): their value is not shown and the maps leave them out (newsroom.py, market_map(), takes the last count at any age) */
  const OLD_COUNT = new Set(["ACN", "BLK", "CMCSA", "DDOG", "MA", "REGN", "SPG", "UPS", "V", "WDAY"]);
  const sized = (r, asOf) => (r.sd ? Date.parse(asOf) - Date.parse(r.sd) < 460 * 864e5 : !OLD_COUNT.has(r.t));
  const wireOf = (t) => ((S.D && S.D.wire) || []).filter((w) => t && w.ticker === t);
  const moverOf = (t) => (S.D && S.D.moves ? [...(S.D.moves.up || []), ...(S.D.moves.down || [])].find((y) => y.ticker === t) || null : null);
  /* a company has a card when the page knows it: on a map, on the wire or among the movers */
  const hasCard = (t) => !!t && (!!rowOf(t) || wireOf(t).length > 0 || !!moverOf(t));
  /* a company's name as people write it: "The Coca-Cola Company", not "Coca-Cola Company (The)"; "Workday", not
     "Workday, Inc." (the SEC's and the index's spellings) */
  const cleanName = (n) => String(n || "").trim().replace(/^(.*?)\s*\(The\)$/, "The $1").replace(/,?\s+Inc\.?(?=\s*\(|$)/, "").trim();
  const nameOf = (t) => {
    const x = rowOf(t);
    if (x) return cleanName(x.r.n);
    const mv = moverOf(t);
    if (mv) return cleanName(mv.name);
    const w = wireOf(t).find((y) => y.title.includes(":"));
    return w ? cleanName(w.title.slice(0, w.title.indexOf(":"))) : t;
  };
  /* a share class the page does not carry under that ticker (GOOGL in a story, GOOG on the map): the one it carries */
  const CLASS_ALIAS = { GOOGL: "GOOG", GOOG: "GOOGL", FOXA: "FOX", FOX: "FOXA", NWSA: "NWS", NWS: "NWSA", "BRK.B": "BRK-B", "BRK-B": "BRK.B", "BF.B": "BF-B", "BF-B": "BF.B" };
  const carried = (t) => (hasCard(t) || !CLASS_ALIAS[t] || !hasCard(CLASS_ALIAS[t]) ? t : CLASS_ALIAS[t]);
  const bare = (s) => String(s || "").trim().replace(/[.!?]+$/, "");
  const stop1 = (x) => (/[.!?]["”’)]?$/.test(String(x).trim()) ? String(x).trim() : `${String(x).trim()}.`);
  /* a guide row's words (desktops): the stop's label; a concept whose name is too long for the row, "Concept of the day" */
  const GUIDE_MAX = 40, GUIDE_PX = 270;
  const inkOf = (s) => (s.sec ? s.sec.rgb : s.kind === "concept" ? PAPER : null);       // a stop's color in the guide and the contents
  const guideLabel = (s) => (s.kind !== "concept" || s.label.length <= GUIDE_MAX || textW(s.label, 13, 500) <= GUIDE_PX ? s.label : "Concept of the day");

  /* ---------------------------------------------------------------- logo tiles: one component everywhere */
  let LOGOS = new Set();
  const initials = (s) => String(s || "").split(/[\s,]+/).filter((w) => /^[A-Z]/.test(w) && !/^(Of|The|For|And|In)$/.test(w)).map((w) => w[0]).join("").slice(0, 4);
  /* Some PNGs are upscaled favicons or wordmarks (21 Nov 2026): above 28px they blur (NVDA dithers) or cannot be read.
     Until the owner approves sharper files of 128px or more: a logo on a light ground is drawn at 28px, centered on its
     tile (still a logo, and crisp); a logo that fills its square or is a wordmark gives way to its monogram. */
  const SOFT_INSET = new Set(["NVDA", "AMD", "UNH", "HCA", "STX", "COHR"]);
  const SOFT_MONO = new Set(["EL", "TSN", "MS", "CPAY"]);
  const hasLogo = (t, px = 28) => !!t && LOGOS.has(t) && !(SOFT_MONO.has(t) && px > 28);
  /* a square at most 48px (the PNGs are 64px): the logo on a light plate once it loads, or the ticker as a monogram */
  function tile(t, px, o = {}) {
    const fs = Math.max(o.floor || 11, 0.3 * px);
    const most = clamp(Math.floor((0.92 * px) / (0.7 * fs)), 1, 4);
    const inset = (SOFT_INSET.has(t) || SOFT_MONO.has(t)) && px > 28;   // 22 Dec 2026: on a tile every company with a file shows its logo
    const el = h("span", { class: `nw-lt${o.cls ? ` ${o.cls}` : ""}${inset ? " is-inset" : ""}`, style: `--lt:${px.toFixed(1)}px;--lf:${fs.toFixed(1)}px`, "aria-hidden": "true" });
    const mono = (text) => { el.classList.remove("is-inset"); el.classList.add("is-mono"); el.replaceChildren(text); };
    if (o.more) { mono(o.more); return el; }
    if (hasLogo(t)) {
      const img = h("img", { src: `logos/${t.replace(".", "_")}.png`, alt: "", width: 64, height: 64, decoding: "async", draggable: "false" });
      img.addEventListener("load", () => el.classList.add("is-in"), { once: true });
      img.addEventListener("error", () => mono(String(t).replace(/\..*$/, "").slice(0, most)), { once: true });
      el.append(img);
      if (img.complete && img.naturalWidth) el.classList.add("is-in");
    } else mono(String(t || "").replace(/\..*$/, "").slice(0, most));
    return el;
  }
  /* a share class without a file of its own (NWSA): the other class's logo */
  const logoOf = (t) => (LOGOS.has(t) || !LOGOS.has(CLASS_ALIAS[t]) ? t : CLASS_ALIAS[t]);

  let CTX = null;
  function textW(s, px, weight = 700, track = 0) {
    if (!CTX) CTX = document.createElement("canvas").getContext("2d");
    CTX.font = `${weight} ${px}px "Instrument Sans", system-ui, sans-serif`;
    return CTX.measureText(s).width + track * px * String(s).length;
  }

  /* ---------------------------------------------------------------- the sources' marks */
  /* [the source's name, its site icon in logos/inst/ (logos.py INST) or null, its short name, its full name when the
     source writes it short] */
  const INST_MARKS = [
    [/European Central Bank|\bECB\b/, "ECB", "ECB"],
    [/Federal Reserve/, "FED", "Fed"],
    [/Bank of England/, "BOE", "BoE"],
    [/Bank of Japan/, null, "BoJ"],
    [/Eurostat/, null, "Eurostat"],
    [/\bINSEE\b/, "INSEE", "INSEE", "INSEE, France's statistics office"],
    [/National Statistics Institute|\(INE\)/, "INE", "INE"],
    [/Office for National Statistics/, "ONS", "ONS"],
    [/Bureau of Economic Analysis/, "BEA", "BEA"],
    [/Bureau of Labor Statistics/, "BLS", "BLS"],
    [/Department of Labor/, "DOL", "DOL"],
    [/Census Bureau/, "CENSUS", "Census"],
    [/\bCNBC\b/, "CNBC", "CNBC"],
    [/Bloomberg/, "BLOOMBERG", "Bloomberg"],
    [/Reuters/, "REUTERS", "Reuters"],
    [/Financial Times/, null, "FT"],
    [/\bNPR\b/, "NPR", "NPR"],
    [/\bMLex\b/, null, "MLex"],                                                       // its site icon is its parent's (Law360)
  ];
  const markOf = (src) => { const m = INST_MARKS.find(([re]) => re.test(String(src || ""))); return m ? { key: m[1], short: m[2], name: m[3] } : null; };
  /* the source without its role: "Viatris (SEC filing)" is Viatris */
  const srcName = (src) => String(src || "").replace(/\s*\((?:SEC filing|press release[^)]*)\)$/i, "").trim();
  /* a source's mark: its site icon on a light tile, else its short name as a monogram */
  function markTile(m, src, px) {
    const short = m ? m.short : initials(srcName(src)) || "·", text = short.length <= (px < 26 ? 3 : 6) ? short : short.slice(0, 1);
    const fs = Math.max(9, Math.min(0.36 * px, (1.55 * px) / Math.max(2.4, text.length)));
    const mono = h("span", { class: "nw-lt is-mono is-mark", style: `--lt:${px.toFixed(1)}px;--lf:${fs.toFixed(1)}px`, "aria-hidden": "true" }, text);
    if (!m || !m.key) return mono;
    const el = h("span", { class: "nw-lt nw-mk-t", style: `--lt:${px.toFixed(1)}px`, "aria-hidden": "true" });
    const img = h("img", { src: `logos/inst/${m.key}.png`, alt: "", width: 64, height: 64, decoding: "async", draggable: "false" });
    img.addEventListener("load", () => el.classList.add("is-in"), { once: true });
    img.addEventListener("error", () => el.replaceWith(mono), { once: true });
    el.append(img);
    if (img.complete && img.naturalWidth) el.classList.add("is-in");
    return el;
  }
  /* a story's mark: its first company's logo, else its source's */
  const itemMark = (it, px) => { const t = tickersOf(it)[0]; return t ? tile(carried(t), px, { floor: 9 }) : markTile(markOf(it.source), it.source, px); };
  const kfig = (v, k, cls) => h("span", { class: "nw-ps-kf" }, h("b", { class: cls || null }, v), h("span", {}, k));

  /* ---------------------------------------------------------------- a lesson's parts (newsroom.py's editor)
     The figure against its reference and the value before it; why it matters; what it moves (arrows in neutral colors:
     up is neither good nor bad); what to watch; its sources; what it means for the Claude Portfolio. */
  const DIRS = { up: ["↑", "Rises"], down: ["↓", "Falls"], mixed: ["↕", "Mixed"] };
  const dirOf = (d) => DIRS[d] || DIRS.mixed;
  /* the arrows drawn, not typed (Inter has no two-way arrow): up, down, or both for a mixed effect */
  const ARROW = { up: "M5 8.6V1.6M2 4.4l3-3 3 3", down: "M5 1.4v7M2 5.6l3 3 3-3", mixed: "M3.3 8.4V1.8M1.2 3.8l2.1-2.1 2.1 2.1M6.7 1.6v6.6M4.6 6.2l2.1 2.1 2.1-2.1" };
  const arrowEl = (d) => h("svg", { class: "nw-arw", viewBox: "0 0 10 10", fill: "none", stroke: "currentColor", "stroke-width": 1.5,
    "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, h("path", { d: ARROW[DIRS[d] ? d : "mixed"] }));
  const httpsOf = (u) => (/^https:\/\/[^\s]+$/i.test(String(u || "")) ? String(u) : "");     // the editor's fields link out over https only
  const srcsOf = (L) => (Array.isArray(L.sources) ? L.sources : []).filter((x) => x && (x.source || httpsOf(x.url)));
  const movesOf = (L) => (Array.isArray(L.moves) ? L.moves : []).filter((m) => m && m.what).slice(0, 4);
  const nextOf = (L) => (Array.isArray(L.next) ? L.next : []).filter((x) => x && x.what).slice(0, 3);
  const figOf = (L) => (L && L.figure && L.figure.value != null && String(L.figure.value).trim() ? L.figure : null);
  const refOf = (F) => (F && F.ref && F.ref.value != null && String(F.ref.value).trim() ? F.ref : null);
  /* a time a source gives: midnight UTC is a date only */
  const whenSrc = (iso) => when(iso, /T00:00:00(?:\.0+)?(?:Z|\+00:00)$/.test(String(iso || "")) || /^\d{4}-\d\d-\d\d$/.test(String(iso || "")));

  /* ================================================================ the plates: posters (22 Dec 2026)
     The owner: "ogni sezione deve avere un colore". A section's plate is a poster printed on its color, and it carries the
     picture only: the section, its figure as large as the paper takes it and what it measures, then the other stories'
     headlines; the first story's own headline is the label's, once. The figure is the lesson's, else the one the first
     story's title states; without any, the section's name fills the paper. "Today" is printed on paper: the day, then a row
     a section (its color, its name, its first headline). The concept is all paper; all of today's news on gray. Black ink on
     every color (7:1 or more). Sizes are in cqw, a hundredth of the plate's width; the paper is 90 by 57.3 inside its
     margins. */
  const shortSec = (x) => SEC_SHORT[x.id] || x.name;
  /* a text's width in em, measured in its own face (about 0.47em a letter when it cannot be) */
  function emW(s, head) {
    try {
      textW("", 10);                                         // the shared canvas
      CTX.font = `${head ? "700 condensed" : "500"} 100px "Instrument Sans", system-ui, sans-serif`;
      return 1.02 * (CTX.measureText(s).width / 100 - (head ? 0.026 * s.length : 0));
    } catch (_) { return (head ? 0.47 : 0.52) * String(s).length; }
  }
  const linesOf = (s, size, width) => Math.max(1, Math.ceil((1.05 * size * emW(s)) / width));
  const type = (w, px, c) => Math.max((100 * px) / w, c);    // a size in cqw that never falls under px on a plate w wide
  /* the first figure a title states, as it is written there: a percentage or an amount of money, with the words that
     qualify it ("more than"); a figure something comes from ("from 3%") is not the story's */
  const N_ = "\\d(?:[\\d,.]*\\d)?";
  const STATED = new RegExp(`((?:more than|less than|over|under|nearly|almost|about|around|up to|at least|as much as|roughly)\\s+)?`
    + `((?:US|C|A|HK)?[$€£¥]\\s?${N_}(?:\\s?(?:trillion|billion|million|bn|tn|m)\\b)?|[+\u2212-]?${N_}(?:%?\\s?[\u2013-]\\s?${N_})?\\s?%)`, "gi");
  function statedFig(it) {
    const t = String(it.title), m = [...t.matchAll(STATED)].find((x) => !/\bfrom\s+$/i.test(t.slice(0, x.index)));
    if (!m) return null;
    /* what it is about: the first company (both, when the title names two before the figure), else the source */
    const before = t.slice(0, m.index).toLowerCase(), names = tickersOf(it).map((k) => nameOf(carried(k)));
    const said = names.filter((n) => before.includes(n.split(/\s/)[0].toLowerCase())).slice(0, 2);
    return { v: m[2], q: (m[1] || "").trim(), text: said.length > 1 ? said.join(" and ") : names[0] || srcName(it.source) };
  }
  function posterFig(x) {
    const F = x.L ? figOf(x.L) : null;
    if (!F) return statedFig(x.list[0]);
    const ref = refOf(F), prev = F.prev && F.prev.value ? F.prev : null;
    const sub = ref ? `against ${ref.value}${ref.label ? `, ${ref.label}` : ""}` : prev ? `before, ${prev.value}${prev.label ? ` in ${prev.label}` : ""}` : "";
    return { v: String(F.value), q: "", text: [F.label, sub].filter(Boolean).join("; ") };
  }
  /* the figure and its words: as large as the paper leaves it, its unit ("billion") smaller on the same line; the words under
     it, or beside it when it is short and other headlines follow */
  function figPart(F, room, w, solo) {
    const m = /^(.*?\d[\d,.]*)\s+([A-Za-z]{3,}.*)$/.exec(F.v), num = m ? m[1] : F.v, unit = m ? ` ${m[2]}` : "";
    const wide = emW(num, true) + (unit ? 0.46 * emW(unit, true) : 0), q = F.q ? type(w, 14, 5.4) * 1.15 : 0;
    /* one story: its words large, unless they take more than a line (then the figure keeps the room) */
    let fk = solo ? type(w, 14, 4.6) : type(w, 11, 3.2);
    if (solo && linesOf(F.text, fk, 89) > 1) fk = type(w, 12, 3.5);
    const under = (width) => linesOf(F.text, fk, width) * fk * 1.25;
    /* the larger of the two: beside its words (up to 52 of the 89 wide), or over them */
    const low = Math.min(89 / wide, (room - q - under(89) - (solo ? 7 : 3)) / 0.8, 46), by = Math.min(52 / wide, (room - q) / 0.8);
    const beside = !solo && by * 1.1 > low && under(85 - by * wide) <= room, s = beside ? by : low;
    return h("span", { class: `po-fig${solo ? " is-solo" : beside ? " is-beside" : ""}` },
      h("span", { class: "po-v" }, F.q ? h("span", { class: "po-q" }, `${F.q} `) : null,
        h("b", { style: `font-size:${Math.max(8, s).toFixed(2)}cqw` }, num, unit ? h("span", { class: "u" }, unit) : null)),
      F.text ? h("span", { class: "po-fk", style: `font-size:${fk.toFixed(2)}cqw` }, F.text) : null);
  }
  function coverPoster(w = 533) {
    const D = S.D, d = new Date(D.generated_at), p = isNaN(d) ? null : parts(F_LONG, d), n = S.secs.length;
    /* the headlines whole: their type steps down until every row fits; where it would fall under 11px, the names alone */
    const room = 57.3 - type(w, 24, w < 420 ? 8 : 10.8) * 0.95 - 3.4, name = type(w, 13, 3.9), low = (100 * 11) / w;
    const col = 90 - type(w, 9, 2.2) - type(w, 74, 20) - 3 * type(w, 8, 2) - 3;
    const need = (f) => S.secs.reduce((a, x) => a + Math.max(name, linesOf(bare(x.list[0].title), f, col) * f * 1.12) + 0.7, 0);
    let f = Math.max(low, 4);
    while (f > low && need(f) > room) f = Math.max(low, f - 0.1);
    const heads = need(f) <= room;
    return h("span", { class: `po po-cover${heads ? "" : " is-names"}` },
      h("span", { class: "po-day" }, p ? `${p.weekday} ${p.day} ${p.month}` : "Today"),
      h("span", { class: "po-idx", style: `--t:${f.toFixed(2)}cqw;--b:${Math.min(8, (0.66 * room) / Math.max(1, n)).toFixed(2)}cqw` },
        S.secs.map((x) => h("span", { class: "po-row", style: ecStyle(x.rgb) }, h("i", {}), h("b", {}, shortSec(x)),
          heads ? h("span", { class: "t" }, bare(x.list[0].title)) : null, x.list.length > 1 ? h("span", { class: "n" }, String(x.list.length)) : null))));
  }
  /* a section: the stories a lesson stands on first; the label tells the first one */
  function sectionPoster(x, w = 533) {
    const F = posterFig(x), others = x.list.slice(1), name = shortSec(x), hf = type(w, 12, 3.6);
    const tall = (k) => others.slice(0, k).reduce((a, it) => a + Math.min(3, linesOf(bare(it.title), hf, 89)) * hf * 1.18 + 3.2, 0) + (others.length > k ? type(w, 11, 3) * 1.2 + 1.4 : 0);
    /* the others' headlines, two at most; fewer where a very small plate would leave the figure no room (its count says how many) */
    const fk = type(w, 11, 3.2), high = (width) => linesOf(F.text, fk, width) * fk * 1.25, least = Math.max(14, F ? Math.min(high(40), high(89) + 11) : 0);
    let k = Math.min(2, others.length);
    while (k && 57.3 - type(w, 15, 5) - 6 - tall(k) < least) k -= 1;
    const heads = others.slice(0, k), more = others.length - k, solo = !k, rest = tall(k);
    const list = solo ? null : h("span", { class: "po-hs" }, heads.map((it) => h("span", { class: "po-h", style: `font-size:${hf.toFixed(2)}cqw` }, bare(it.title))),
      more > 0 ? h("span", { class: "po-more" }, `and ${more} more`) : null);
    if (F) {
      const top = solo ? type(w, 15, 9) + 1 : type(w, 15, 5);
      return h("span", { class: `po po-sec has-fig${solo ? " is-solo" : ""}`, style: ecStyle(x.rgb) },
        h("span", { class: "po-top" }, h("b", { class: "po-k" }, x.name), several(x) ? h("span", { class: "po-n" }, several(x)) : null),
        figPart(F, 57.3 - top - (solo ? 0 : 3.4 + rest + 2.6), w, solo), list);
    }
    /* no figure: the name as wide as the paper (two words on two lines when they fit), then the other headlines, or whose
       story it is */
    const it = x.list[0], t = tickersOf(it)[0], room = (57.3 - (solo ? 24 : rest + 5)) / 0.9, words = name.split(" ");
    const one = Math.min(room, 89 / emW(name, true)), two = Math.min(room / words.length, 89 / Math.max(...words.map((y) => emW(y, true))));
    return h("span", { class: `po po-sec${solo ? " is-solo" : ""}`, style: ecStyle(x.rgb) },
      h("b", { class: "po-k is-big", style: `font-size:${Math.max(one, two).toFixed(2)}cqw` }, name),
      list || h("span", { class: "po-who" }, itemMark(it, clamp(0.1 * w, 24, 46)), h("span", {}, t ? nameOf(carried(t)) : srcName(it.source))));
  }
  function conceptPoster(c) {
    const t = String(c.title);
    return h("span", { class: "po po-cpt" }, h("span", { class: "po-top" }, h("b", { class: "po-k" }, "Concept of the day")),
      h("b", { class: "po-ttl", style: `font-size:${(t.length > 60 ? 8.4 : t.length > 34 ? 10.4 : 13.5).toFixed(1)}cqw` }, t),
      h("span", { class: "po-p" }, sentences(listOf(c.body)[0])[0] || ""));
  }
  /* "All of today's news": the marks of its stories' companies and sources, and the counts */
  function newsPoster(w) {
    const D = S.D, ts = clamp(0.086 * w, 24, 46), most = Math.min(7, Math.floor((0.92 * w) / (ts + 0.02 * w))), seen = new Set(), marks = [];
    S.stories.forEach((it) => {
      const t = tickersOf(it)[0], key = t || (markOf(it.source) || {}).short || srcName(it.source);
      if (seen.has(key) || marks.length >= most) return;
      seen.add(key);
      marks.push(itemMark(it, ts));
    });
    const wire = (D.wire || []).length, watch = (D.watch || []).length;
    const row = (n, one, many) => h("span", { class: "po-c" }, h("b", {}, String(n)), ` ${n === 1 ? one : many}`);
    return h("span", { class: "po po-news" }, h("span", { class: "po-top" }, h("b", { class: "po-k" }, "All of today's news")),
      h("span", { class: "po-cs" }, row(S.stories.length, "story", "stories"), watch ? row(watch, "date ahead", "dates ahead") : null,
        wire ? row(wire, "release or filing", "releases and filings") : null),
      h("span", { class: "po-ids" }, marks));
  }

  /* ================================================================ the stops of the room */
  function buildStops(D) {
    S.secs = sectionsOf();
    const st = [{ kind: "cover", label: "Today" }];
    S.secs.forEach((x) => st.push({ kind: "section", sec: x, label: x.name }));
    const c = conceptOf(D);
    if (c) st.push({ kind: "concept", c, label: `Concept: ${c.title}` });
    st.push({ kind: "news", label: "All of today's news" });
    return st;
  }
  const stopOfStory = (it) => S.stops.findIndex((s) => s.kind === "section" && s.sec.id === it.secId);
  const stopOfKind = (kind) => S.stops.findIndex((s) => s.kind === kind);
  function plateBody(s, G) {
    if (s.kind === "cover") return coverPoster(G.w);
    if (s.kind === "section") return sectionPoster(s.sec, G.w);
    if (s.kind === "concept") return conceptPoster(s.c);
    return newsPoster(G.w);
  }
  /* what a screen reader hears for a plate */
  function plateLabel(s, i) {
    const n = S.stops.length, D = S.D, head = `${i + 1} of ${n}.`;
    if (s.kind === "cover") return `${head} Today, ${edition(D)}: ${S.secs.map((x) => [x.name, several(x)].filter(Boolean).join(", ")).join("; ")}.`;
    if (s.kind === "section") {
      const x = s.sec, F = posterFig(x), fig = F ? ` ${F.q ? `${F.q} ` : ""}${F.v}${F.text ? `, ${F.text}` : ""}.` : "";
      return `${head} ${[x.name, several(x)].filter(Boolean).join(", ")}.${fig} ${x.list.slice(0, F ? 2 : 3).map((it) => `${bare(it.title)}.`).join(" ")}`;
    }
    if (s.kind === "concept") return `${head} Concept of the day: ${s.c.title}. ${listOf(s.c.body)[0]}`;
    return `${head} All of today's news: ${plural(S.stories.length, "story", "stories")}${(D.watch || []).length ? `, ${plural(D.watch.length, "date", "dates")} ahead` : ""}${(D.wire || []).length ? `, ${plural(D.wire.length, "release or filing", "releases and filings")}` : ""}.`;
  }
  /* the label's words for a stop: eyebrow (and its section's color), title, deck, meta, actions */
  function words(i) {
    const s = S.stops[i], D = S.D;
    /* the Page as an action only where the Room / Page switch is hidden (phones, tablets) */
    const page = G && G.mode !== "desk" ? { label: "Read as a page", run: () => toPage(null) } : null;
    switch (s.kind) {
      case "cover": {
        const [first, ...rest] = sentences(D.lede);
        return { sec: "Today", title: first || "The day in markets", deck: rest.slice(0, 2).join(" "),
          note: S.lessons.length && D.portfolio_note ? String(D.portfolio_note) : null,
          acts: [{ label: "Step inside", main: true, run: () => go(i + 1) }, page] };
      }
      case "section": {
        const x = s.sec, it = x.list[0], L = lessonOf(it);
        return { sec: x.name, rgb: x.rgb, title: it.title, deck: (L && L.why ? sentences(L.why)[0] : "") || it.why || "", meta: meta(it), compact: true,
          acts: [{ label: "Read the story", main: true, run: () => openStory(it) },
            x.list.length > 1 ? { label: `All ${x.list.length} stories`, run: () => openSection(x) } : it.url ? { label: "Source", href: it.url } : null] };
      }
      case "concept": {
        const c = s.c, body = listOf(c.body);
        return { sec: "Concept of the day", rgb: PAPER, title: c.title,
          deck: body[1] || (c.example && c.example.title ? `Worked example: ${c.example.title}.` : ""),
          meta: [...new Set(srcsOf(c).map((y) => srcName(y.source || host(y.url))).filter(Boolean))].join(", "), compact: true, keepDeck: true,
          acts: [{ label: "Read the concept", main: true, run: () => openConcept(c) }] };
      }
      default:                                                 // the counts are on its poster
        return { sec: "All of today's news", title: "The whole edition", acts: [{ label: "Open the list", main: true, run: openAllNews }, page] };
    }
  }
  /* the Page view from the room, at a section */
  function toPage(id) {
    pref("list");
    rerender();
    if (id) requestAnimationFrame(() => jumpTo(id));
  }
  /* an action: one line of words (a link opens its source in a new tab) */
  function act(a) {
    if (!a) return null;
    const cls = `nw-act${a.main ? " is-main" : ""}${a.cls ? ` ${a.cls}` : ""}`;
    if (a.href) return h("a", { class: cls, href: a.href, target: "_blank", rel: "noopener" }, h("span", {}, a.label), newTab());
    return h("button", { type: "button", class: cls, onclick: a.run }, h("span", {}, a.label));
  }
  /* the stop a plate opens: the next stop from "Today", a section's stories (its story when it has one), the concept, the list */
  function primary(i) {
    const s = S.stops[i];
    if (!s) return;
    if (s.kind === "cover") go(i + 1);
    else if (s.kind === "section") { if (s.sec.list.length > 1) openSection(s.sec); else openStory(s.sec.list[0]); }
    else if (s.kind === "concept") openConcept(s.c);
    else openAllNews();
  }

  /* ================================================================ the room: geometry (one row of plates on a ring) */
  let G = null;
  function geo(W, H, N, legalH = 17) {
    const mode = W < 1200 && H < 520 && W > 1.3 * H ? "side" : W >= 1200 ? "desk" : W >= 700 ? "tablet" : "phone";
    const small = mode === "phone" || mode === "side";
    /* a short desktop window (1280x720): the plate takes the room above it and between it and the label */
    const low = mode === "desk" && H < 700, under = mode === "phone" ? 48 : mode === "tablet" ? 52 : low ? 34 : 56;
    const topHud = small ? 64 : low ? 74 : 84;
    const WORDS = mode === "side" ? 0 : mode === "desk" ? (low ? 172 : H < 760 ? 200 : 226) : mode === "tablet" ? 196 : 240;
    /* the bottom, measured: the legal line (two or three lines on a phone) and, on phones and tablets, the next stop's line
       8px over it; a phone shorter than 560px keeps that room for the label (a swipe and the Contents walk on) */
    const legalB = mode === "phone" ? 12 : 22, next = mode === "tablet" || (mode === "phone" && H >= 560);
    const nextB = next ? Math.max(mode === "phone" ? 52 : 56, legalB + legalH + 8) : 0;
    const Lfree = mode === "phone" ? legalB + legalH + 16 : low ? 54 : 64;
    const L = next ? nextB + 44 + (mode === "phone" ? 12 : 14) : Lfree, gap = small ? 20 : low ? 16 : 24;
    const zTop = topHud + gap, zBot = mode === "side" ? H - 24 : H - L - WORDS - (low ? under : gap);
    const w0 = mode === "desk" ? clamp(0.37 * W, 440, 620) : mode === "tablet" ? (H > W ? clamp(0.7 * W, 400, 600) : clamp(0.56 * W, 400, 560))
      : mode === "phone" ? Math.min(0.86 * W, 340) : 0.46 * W;
    const w = Math.round(Math.max(200, Math.min(w0, 1.5 * (zBot - zTop))));
    const hgt = Math.round((2 * w) / 3);
    const P = Math.round((mode === "desk" ? 0.75 : mode === "tablet" ? 0.95 : mode === "phone" ? 1.8 : 1.1) * W);
    const g = Math.round(0.07 * w);
    const closed = N >= 14 && N <= 22;
    let R, step;
    if (closed) { step = (2 * Math.PI) / N; R = Math.max(P / 0.74, (w + g) / (2 * Math.sin(Math.PI / N))); }
    else { R = P / (N < 14 ? 0.74 : 0.52); step = 2 * Math.asin(Math.min(1, (w + g) / (2 * R))); }
    /* never under the top row: the plate starts 12px under its 40px buttons (a small phone's plate keeps its 200px) */
    const yc = Math.max(Math.round((zTop + zBot) / 2), Math.round((mode === "tablet" ? 62 : small ? 56 : 66) + 12 + hgt / 2));
    /* the label hangs from the plate: its top 48 / 52 / 56px (34 in a short window) under the plate's bottom, so the eyebrow sits at the same
       height on every stop; it may grow down to the next stop's line, or to the legal line where that line is off (the
       cover, short phones) */
    const wordsTop = Math.round(yc + hgt / 2 + under);
    const wordsMax = Math.max(120, H - L - wordsTop), wordsFree = Math.max(wordsMax, H - Lfree - wordsTop);
    return { W, H, N, mode, low, WORDS, L, gut: mode === "desk" ? 40 : mode === "tablet" ? 32 : 20, w, h: hgt, g, r: Math.round(0.026 * w),
      yc, xc: Math.round(mode === "side" ? 0.29 * W : W / 2), P, R, step, closed, zf: R - P, wordsTop, wordsMax, wordsFree, next, nextB };
  }
  const nStops = () => S.stops.length;
  const norm = (t) => (G.closed ? t : clamp(t, 0, nStops() - 1));
  const wrapD = (d) => { const n = nStops(); return G.closed ? ((((d % n) + n + n / 2) % n) - n / 2) : d; };

  /* ---------------------------------------------------------------- the room: building it */
  function viewSwitch() {
    const b = (v, label) => h("button", { type: "button", "aria-pressed": String(S.mode === v), onclick: () => { if (S.mode !== v) { pref(v); rerender(); } } }, label);
    return h("div", { class: "nw-views", role: "group", "aria-label": "View" }, b("room", "Room"), b("list", "Page"));
  }
  const aboutBtn = (cls) => h("button", { type: "button", class: cls || "nw-link", onclick: openAbout }, "Sources and method");
  function roomView(D) {
    S.canvas = h("canvas", { class: "nw-sky", "aria-hidden": "true" });
    S.ring = h("div", { class: "nw-ring" });
    S.world = h("div", { class: "nw-world" }, S.ring);
    S.words = h("div", { class: "nw-words" });
    S.count = h("span", { class: "nw-count", "aria-hidden": "true" });
    S.toc = h("button", { type: "button", class: "nw-toc", "aria-haspopup": "dialog", onclick: openContents },
      h("svg", { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "aria-hidden": "true" },
        h("path", { d: "M2.5 4h11M2.5 8h11M2.5 12h11" })));
    /* the guide (desktops): short words for each stop, one tab stop (the current row), the arrow keys move inside it */
    S.guideRows = S.stops.map((s, i) => h("button", { type: "button", tabindex: "-1", class: inkOf(s) ? "is-sec" : null, style: inkOf(s) ? ecStyle(inkOf(s)) : null,
      title: guideLabel(s) !== s.label ? s.label : null, onclick: () => go(i), onfocus: () => guideShow(i) },
    h("span", { class: "l" }, guideLabel(s))));
    S.guideList = h("ol", {}, S.guideRows.map((b) => h("li", {}, b)));
    S.guide = h("nav", { class: "nw-guide", "aria-label": "Contents", onfocusout: (e) => { if (!S.guide.contains(e.relatedTarget)) guideShow(S.focal); },
      onkeydown: (e) => {
        const k = S.guideRows.indexOf(e.target);
        if (k < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
        const n = S.guideRows.length;
        const to = e.key === "ArrowDown" ? Math.min(n - 1, k + 1) : e.key === "ArrowUp" ? Math.max(0, k - 1) : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
        if (to < 0) return;
        e.preventDefault();
        e.stopPropagation();                                   // the room's own keys stay out of the list
        S.guideRows.forEach((b, j) => { b.tabIndex = j === to ? 0 : -1; });
        S.guideRows[to].focus({ preventScroll: true });
      } }, S.guideList);
    S.hint = h("p", { class: "nw-hint", "aria-hidden": "true" }, finePointer() ? "Scroll, swipe or use the arrow keys to walk the room" : "Swipe to walk the room",
      h("svg", { viewBox: "0 0 10 10", width: 10, height: 10, fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round" },
        h("path", { d: "M3.5 1.5L7 5L3.5 8.5" })));
    S.live = h("p", { class: "sr-only", "aria-live": "polite" });
    S.next = h("button", { type: "button", class: "nw-next", onclick: () => { if (S.entering) endEntrance(); if (S.focal >= nStops() - 1) go(0); else step(1); } });
    S.top = h("div", { class: "nw-top" },
      h("div", { class: "nw-top-l" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Markets Briefing"),
        h("p", { class: "nw-edition" }, h("span", { class: "is-long" }, edition(D)), h("span", { class: "is-short" }, edition(D, true)))),
      h("div", { class: "nw-top-r" }, viewSwitch(), S.count, S.toc));
    S.legal = h("p", { class: "nw-legal" }, LEGAL, " ", aboutBtn());
    S.stage = h("div", { class: "nw-stage", role: "region", "aria-roledescription": "gallery", "aria-label": "Markets Briefing, room view", tabindex: "-1" },
      S.canvas, S.top, S.world, h("div", { class: "nw-veil", "aria-hidden": "true" }), S.hint, S.words, S.guide, S.next, S.legal, S.live);
    return h("div", { class: "nw-room" }, S.stage);
  }
  function buildPlates() {
    const keepFocus = S.plates.includes(document.activeElement);
    S.plates = S.stops.map((s, i) => h("button", { type: "button", class: `nw-pl nw-pl-${s.kind}`, tabindex: "-1", "aria-label": plateLabel(s, i), hidden: true,
      style: `left:${-G.w / 2}px;top:${-G.h / 2}px;width:${G.w}px;height:${G.h}px;--pr:${G.r}px`, onclick: () => onPlate(i) },
    h("span", { class: "nw-pl-in", "aria-hidden": "true" }, plateBody(s, G))));
    S.ring.replaceChildren(...S.plates);
    S.focal = -1;
    S.dirty = true;
    if (keepFocus) S.refocus = true;
  }
  /* the geometry to the page: the perspective, the ring's center, the HUD's room */
  function relayout() {
    const W = S.stage.clientWidth || innerWidth, H = S.stage.clientHeight || innerHeight - 48;
    const was = G;
    /* the mode and the gutter first (they set the legal line's size), then the geometry around its measured height */
    const g0 = geo(W, H, nStops());
    S.stage.dataset.mode = g0.mode;
    S.stage.style.setProperty("--g", `${g0.gut}px`);
    G = geo(W, H, nStops(), S.legal.offsetHeight || 17);
    S.stage.style.setProperty("--next-b", `${G.nextB}px`);
    S.world.style.perspective = `${G.P}px`;
    S.world.style.perspectiveOrigin = `${G.xc}px ${G.yc}px`;
    S.ring.style.left = `${G.xc}px`;
    S.ring.style.top = `${G.yc}px`;
    S.stage.style.setProperty("--g", `${G.gut}px`);
    S.stage.style.setProperty("--words", `${G.wordsMax}px`);
    S.stage.style.setProperty("--words-top", `${G.wordsTop}px`);
    S.stage.style.setProperty("--L", `${G.L}px`);
    if (G.mode === "side") S.stage.style.setProperty("--legal-h", `${S.legal.offsetHeight}px`);
    /* the guide: every stop when there is free height. It runs from the label's top to the stage's foot (over the legal line
       only where that line reaches it), starts a little higher when it must, and its rows tighten from 26 to 22px before
       any row is hidden */
    const n = nStops(), txt = document.createRange();
    txt.selectNodeContents(S.legal);
    const clear = txt.getBoundingClientRect().right < S.guide.getBoundingClientRect().left - 24;
    const foot = G.H - 22 - (clear ? 0 : (S.legal.offsetHeight || 17) + 18), up = clamp(22 * n - (foot - G.wordsTop), 0, G.wordsTop - (G.yc + G.h / 2) - 14);
    const room = foot - G.wordsTop + up;
    S.gRow = clamp(Math.floor(room / n), 22, 26);
    S.gRows = clamp(Math.floor(room / S.gRow), 4, n);
    S.stage.classList.toggle("is-low", G.low);
    S.stage.style.setProperty("--guide-top", `${G.wordsTop - up}px`);
    S.stage.style.setProperty("--guide-row", `${S.gRow}px`);
    S.stage.style.setProperty("--guide-h", `${S.gRow * S.gRows}px`);
    if (!was || was.w !== G.w || was.h !== G.h) buildPlates();
    S.dirty = true;
    S.skyDirty = true;
    if (S.focal >= 0) { fillWords(S.focal); guideShow(S.focal); }
    if (S.hint.classList.contains("is-on") && !placeHint()) hideHint();
  }
  /* the hint: centered on the plate, up to 16px under it; never over the label (no room: no hint) */
  function placeHint() {
    if (!G || G.mode === "side") return false;
    const below = G.yc + G.h / 2, hh = S.hint.offsetHeight || 17, hw = S.hint.offsetWidth || 360;
    const w = S.words, apart = G.xc + hw / 2 < w.offsetLeft || G.xc - hw / 2 > w.offsetLeft + w.offsetWidth;
    const room = (apart ? G.H : w.offsetTop) - below - hh;
    if (room < 12) return false;
    S.hint.style.left = `${G.xc}px`;
    S.hint.style.top = `${Math.round(below + Math.min(16, room / 2))}px`;
    return true;
  }

  /* ---------------------------------------------------------------- the room: placement (only while the walk moves) */
  /* the light on a plate: the lit one in full; its neighbors dimmed (0.70 at one stop) and half desaturated, so the eye
     goes to one plate (no filter at all on the lit plate, which stays crisp) */
  function shade(el, pull, ad) {
    el.style.setProperty("--lit", pull.toFixed(3));
    el.style.setProperty("--dim", (0.56 * (1 - pull) + 0.2 * clamp(ad - 1, 0, 1.2)).toFixed(3));
    const sat = 1 - 0.25 * (1 - pull);
    el.style.filter = sat < 0.995 ? `saturate(${sat.toFixed(3)})` : "";
  }
  function place() {
    const n = S.plates.length, pos = S.pos;
    if (!n) return;
    S.ring.style.transform = `translateZ(${G.P}px) rotateY(${(pos * G.step).toFixed(5)}rad)`;
    for (let i = 0; i < n && !S.entering; i++) {             // the entrance owns the plates while it plays
      const el = S.plates[i];
      const d = G.closed ? wrapD(i - pos) : i - pos, ad = Math.abs(d);
      const hide = ad >= 2.5;                                   // at most five plates are drawn
      if (el.hidden !== hide) el.hidden = hide;
      if (hide) continue;
      const pull = ad < 1 ? 1 - smooth(ad) : 0;
      el.style.transform = `rotateY(${(-(pos + d) * G.step).toFixed(5)}rad) translateZ(${(-G.R + pull * G.zf).toFixed(2)}px)`;
      shade(el, pull, ad);
      el.style.zIndex = String(100 - Math.round(10 * ad));
    }
    S.skyDirty = true;
    const f = ((Math.round(pos) % n) + n) % n;
    if (f !== S.focal) setFocal(f);
  }
  function setFocal(f) {
    const old = S.plates[S.focal];
    const hadFocus = (old && document.activeElement === old) || S.refocus;
    if (old) old.tabIndex = -1;
    S.focal = f;
    const cur = S.plates[f];
    cur.tabIndex = 0;
    if (hadFocus) { S.refocus = false; cur.focus({ preventScroll: true }); }
    const inGuide = S.guide.contains(document.activeElement);
    guideShow(f);
    S.guideRows.forEach((b, k) => {
      if (k === f) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      if (!inGuide) b.tabIndex = k === f ? 0 : -1;             // the guide's one tab stop is the current row
    });
    const n = nStops();
    S.count.textContent = `${pad(f + 1)} / ${pad(n)}`;
    S.toc.setAttribute("aria-label", `Contents, stop ${f + 1} of ${n}`);
    swapWords(f);
    const last = f >= n - 1, to = S.stops[last ? 0 : f + 1];
    S.next.replaceChildren(h("span", { class: "k" }, last ? "From the top" : "Next"), h("span", { class: "l" }, to ? guideLabel(to) : ""),
      h("svg", { viewBox: "0 0 10 10", width: 10, height: 10, fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
        h("path", { d: "M3.5 1.5L7 5L3.5 8.5" })));
    if (S.walked) hideHint();
  }
  /* the rows that fit (S.gRows), the current one in the middle, clamped at both ends (the list does not wrap); the fade
     only where rows go on */
  function guideShow(i) {
    if (!S.guideList) return;
    const k = S.gRows || 7, r = S.gRow || 26, mid = Math.floor((k - 1) / 2), n = S.guideRows.length, y = clamp((mid - i) * r, Math.min(0, (k - n) * r), 0);
    S.guideList.style.transform = `translateY(${y}px)`;
    S.guide.classList.toggle("is-top", y === 0);
    S.guide.classList.toggle("is-end", y === Math.min(0, (k - n) * r));
  }

  /* ---------------------------------------------------------------- the label: one at a time, out and in */
  function swapWords(i) {
    S.wordsWant = i;
    if (still() || !S.words.childElementCount || S.entering) { clearTimeout(S.wordsT); S.wordsT = 0; fillWords(i); return; }
    S.words.classList.add("is-out");
    clearTimeout(S.wordsT);                                    // a fast walk keeps it out; it comes back once, on the last stop
    S.wordsT = setTimeout(() => { S.wordsT = 0; fillWords(S.wordsWant); }, 120);
  }
  function fillWords(i) {
    const w = words(i), n = nStops(), cover = S.stops[i].kind === "cover";
    const had = S.words.contains(document.activeElement);    // a reader on an action keeps a place in the label
    /* the next stop's line: off on the cover (its "Step inside" is that step) and on short phones */
    const nextOn = G.next && !cover;
    S.next.hidden = !nextOn;
    const ttl = h("h2", { class: `nw-ttl${S.stops[i].kind === "concept" ? " sr-only" : ""}` }, w.title);   // the concept's poster is its title
    const deck = w.deck && G.mode !== "side" ? h("p", { class: "nw-deck" }, w.deck) : null;
    const metaEl = w.meta && (!Array.isArray(w.meta) || w.meta.length) ? h("p", { class: "nw-meta" }, w.meta) : null;
    /* the lessons' edition: one quiet line under the lede on what the day means for the Claude Portfolio */
    const noteEl = w.note && G.mode !== "side" ? h("p", { class: "nw-pnote" }, w.note, " ", h("a", { href: "#/cp" }, "Open the Claude Portfolio")) : null;
    /* the stop's name and place, for a screen reader: on screen the poster says the first and the guide the second */
    const eye = h("p", { class: "nw-eye sr-only" }, `${w.sec}, ${i + 1} of ${n}`);
    S.words.replaceChildren(...[eye, ttl, deck, metaEl, noteEl,
      h("div", { class: "nw-acts" }, w.acts.map(act))].filter(Boolean));
    const long = String(w.title).length > 90;
    /* a section and the concept: their plate carries the words too, so the label's title is smaller */
    const sizes = (w.compact ? { desk: [42, 36, 26], tablet: [38, 32, 24], phone: [29, 25, 19], side: [25, 23, 18] }
      : { desk: [48, 40, 26], tablet: [40, 34, 24], phone: [31, 26, cover ? 17 : 19], side: [26, 24, 18] })[G.mode];
    let fs = long ? sizes[1] : sizes[0];
    ttl.style.fontSize = `${fs}px`;
    S.words.classList.remove("is-out");
    /* the fit, measured without the max-height cap (a capped box would hide the overflow under it) against the real room
       (down to the next stop's line, or to the legal line): first the deck goes (in the side column, the meta line; a story's why only after its source line and a smaller title), then
       the title steps down 2px at a time to its floor, then the meta line; the cover's sentence is never cut: its index
       figures go before it would be */
    const side = G.mode === "side";
    const room = side ? S.words.clientHeight : nextOn ? G.wordsMax : G.wordsFree;
    if (!side) S.words.style.maxHeight = "none";
    const tall = () => (side ? S.words.scrollHeight > room + 1 : S.words.offsetHeight > room);
    if (w.compact && deck && !w.keepDeck && tall()) {          // a story's why stays before its source line and a larger title
      const big = fs, least = G.low ? 30 : sizes[1];
      if (metaEl) metaEl.remove();
      while (tall() && fs > least) { fs -= 2; ttl.style.fontSize = `${Math.max(fs, least)}px`; }
      if (tall()) { deck.remove(); fs = big; ttl.style.fontSize = `${fs}px`; }
    }
    if (tall() && deck && deck.isConnected && !w.keepDeck) deck.remove();
    if ((side || cover) && tall() && metaEl) metaEl.remove();
    while (tall() && fs > sizes[2]) { fs -= 2; ttl.style.fontSize = `${Math.max(fs, sizes[2])}px`; }
    if (!side && tall() && metaEl && metaEl.isConnected) metaEl.remove();
    if (tall() && deck && deck.isConnected) deck.remove();
    if (tall() && noteEl) {                                  // the portfolio's line goes, and the title takes its room back
      noteEl.remove();
      fs = long ? sizes[1] : sizes[0];
      ttl.style.fontSize = `${fs}px`;
      while (tall() && fs > sizes[2]) { fs -= 2; ttl.style.fontSize = `${Math.max(fs, sizes[2])}px`; }
    }
    /* the last resort: the title cut to the lines that fit (never fewer than two) */
    if (!side && tall()) {
      const lh = parseFloat(getComputedStyle(ttl).lineHeight) || 1.15 * fs;
      ttl.style.webkitLineClamp = String(Math.max(2, Math.floor((room - (S.words.offsetHeight - ttl.offsetHeight)) / lh)));
      ttl.classList.add("is-clamp");
    }
    /* room to spare after the title stepped down: the meta line, then the deck, come back where they fit */
    if (!side && !tall()) {
      const acts = S.words.querySelector(".nw-acts");
      for (const el of [metaEl, deck, noteEl]) {
        if (!el || el.isConnected) continue;
        const at = el === deck ? [metaEl, noteEl].find((x) => x && x.isConnected) : el === metaEl && noteEl && noteEl.isConnected ? noteEl : null;
        S.words.insertBefore(el, at || acts);
        if (tall()) el.remove();
      }
    }
    S.words.style.maxHeight = side ? "" : `${Math.max(room, 120)}px`;
    if (had) {
      const m = S.words.querySelector(".nw-act.is-main") || S.words.querySelector(".nw-act");
      if (m) m.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------------- the walk: one owner of the position */
  function wake() { if (!S.raf && S.on) S.raf = requestAnimationFrame(frame); }
  function settle() {
    S.walk = "settle";
    if (still()) { S.pos = S.target; S.vel = 0; }
    wake();
  }
  function go(i) {
    if (!G || !S.on) return;
    const r = Math.round(S.pos);
    S.target = norm(r + wrapD(i - r));
    S.walked = true;
    settle();
  }
  /* where the spring is at this moment (the last frame can be late on a busy machine): the exact solution, not drawn */
  function posNow() {
    if ((S.walk !== "follow" && S.walk !== "settle") || !S.tPrev) return S.pos;
    const w = S.walk === "follow" ? 28 : 14, dt = clamp((performance.now() - S.tPrev) / 1000, 0, 0.25);
    const y = S.pos - S.target, c = S.vel + w * y;
    return S.target + (y + c * dt) * Math.exp(-w * dt);
  }
  function step(dir) {
    const t = norm(Math.round(S.target) + dir);
    if (Math.abs(t - posNow()) > 4) return;                  // at most four stops queued ahead
    S.walked = true;
    if (!G.closed && t === Math.round(S.target)) { nudge(dir); return; }
    S.target = t;
    settle();
  }
  function nudge(dir) {                                      // the end of the edition: a small push and back
    if (still()) return;
    const end = Math.round(S.target);
    S.target = end + 0.06 * dir;
    settle();
    clearTimeout(S.nudgeT);
    S.nudgeT = setTimeout(() => { S.target = end; settle(); }, 140);
  }
  function frame(now) {
    S.raf = 0;
    if (!S.on) return;
    const dt = Math.min(64, S.tPrev ? now - S.tPrev : 16) / 1000;
    /* the frame time, smoothed: on a slow machine (software WebGL) wheel events come as far apart as the frames, so the
       wheel's quiet gap grows with it; ten slow frames in a row stop the sky's own motion for the visit */
    if (S.tPrev) {
      const ms = Math.min(1000, now - S.tPrev);
      S.fms = S.fms ? 0.9 * S.fms + 0.1 * ms : ms;
      S.slowN = ms > 60 ? (S.slowN || 0) + 1 : 0;
      S.crawlN = ms > 200 ? (S.crawlN || 0) + 1 : 0;
      if ((S.slowN >= 10 || S.crawlN >= 3) && !S.lowFps) { S.lowFps = true; S.skyDirty = true; }
    }
    S.tPrev = now;
    if (S.walk === "follow" || S.walk === "settle") {
      if (still()) { S.pos = S.target; S.vel = 0; S.walk = "idle"; }
      else {
        const w = S.walk === "follow" ? 28 : 14;               // per second: an exact critically damped spring
        const y = S.pos - S.target, c = S.vel + w * y, e = Math.exp(-w * dt);
        S.pos = S.target + (y + c * dt) * e;
        S.vel = (S.vel - w * c * dt) * e;
        if (Math.abs(S.pos - S.target) < 0.0005 && Math.abs(S.vel) < 0.002) { S.pos = S.target; S.vel = 0; S.walk = "idle"; }
      }
      S.dirty = true;
    }
    const moving = S.walk !== "idle";
    if (moving && !S.stage.classList.contains("is-moving")) S.stage.classList.add("is-moving");
    if (S.dirty) { S.dirty = false; place(); if (!moving) rest(); }
    const sky = S.sky && !document.hidden && !anyDialog(), alive = sky && !still() && !S.lowFps;
    /* a slow machine: the sky follows the walk at most five times a second, and at once when it settles */
    const due = !S.lowFps || !moving || now - (S.skyT || 0) >= 200;
    if (sky && due && (S.skyDirty || (alive && now - (S.skyT || 0) >= 33))) {
      S.sky.draw(still() ? 42 : S.lowFps ? (S.skyFrozen = S.skyFrozen || (now - S.t0) / 1000) : (now - S.t0) / 1000);
      S.skyT = now;
      S.skyDirty = false;
    }
    if (moving || alive) S.raf = requestAnimationFrame(frame);
    else S.tPrev = 0;
  }
  /* the walk has settled on a stop */
  function rest() {
    if (S.drag || WH.active || !Number.isInteger(S.target) || S.entering) return;
    const n = nStops();
    if (G.closed && (S.target < 0 || S.target >= n)) { S.target = S.pos = ((S.target % n) + n) % n; place(); }
    S.stage.classList.remove("is-moving");
    const f = S.focal;
    if (S.stage.dataset.stop !== String(f)) {
      if (S.stage.dataset.stop !== undefined) {
        clearTimeout(S.annT);
        S.annT = setTimeout(() => {
          const s = S.stops[f], w = words(f);
          S.live.textContent = `${f + 1} of ${n}. ${w.sec.split(" · ")[0]}. ${typeof w.title === "string" ? w.title : s.label}.`;
        }, 400);
      }
      S.stage.dataset.stop = String(f);
      S.stage.dataset.n = String(n);
      keep("session", AT, String(f));
    }
  }

  /* ---------------------------------------------------------------- the wheel: notches are stops, a trackpad follows */
  const QUIET = 150, STREAM = 30, TICK = 50, TRACK = 220;
  const WH = { active: false, kind: "steps", start: 0, origin: 0, acc: 0, sum: 0, dir: 0, n: 0, fast: 0, peak: 0, low: Infinity,
    decayed: false, small: 0, prev: 0, last: -Infinity, swallow: false, timer: 0, endT: -Infinity };
  /* the quiet gap that ends a gesture: 150ms, longer when the frames are slow (the events come as far apart as they) */
  const quietGap = () => Math.max(QUIET, 2.2 * (S.fms || 16));
  function onWheel(e) {
    if (!S.on || !G) return;
    if (e.ctrlKey) return;                                   // a pinch or ctrl + wheel: the browser zooms
    if (anyDialog()) return;                                 // the dialog scrolls natively
    e.preventDefault();
    if (S.entering) endEntrance();
    let d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.deltaMode === 1) d *= 40; else if (e.deltaMode === 2) d *= G.H;
    if (!d) return;
    const t = e.timeStamp, gap = t - WH.last, quiet = quietGap();
    WH.last = t;
    const mag = Math.abs(d), dir = Math.sign(d);
    /* the gesture's quiet timer is late (a busy machine, not a pause): the same push goes on; anything else ends it */
    const late = WH.active && gap >= quiet;
    const goesOn = late && WH.kind === "follow" && dir === WH.dir && !(mag >= 8 && mag > 1.8 * Math.max(WH.prev, 1));
    if (late && !goesOn) wheelEnd();
    /* the end of an inertia tail is a tail, however late it comes (a slow machine spaces it out): the same way, no harder
       than the tail so far, within four quiet gaps of the gesture's end */
    if (WH.swallow && !WH.active && dir === WH.dir && mag <= Math.max(8, 1.2 * WH.low) && t - WH.endT < Math.max(1000, 4 * quiet)) {
      WH.low = Math.min(WH.low, mag);
      WH.endT = t;
      return;
    }
    const impulse = (gap >= quiet && !goesOn)
      || (WH.dir !== 0 && dir !== WH.dir && mag > 6)                                        // a reversal
      || (WH.active && WH.kind === "follow" && WH.decayed && mag > 10 && mag > 1.8 * WH.low)  // a new flick inside a tail
      || (WH.swallow && mag >= 8 && mag > 1.8 * WH.low);                                     // a new push after a tail
    if (WH.swallow && !impulse) { WH.low = Math.min(WH.low, mag); return; }                // the rest of an inertia tail
    if (!WH.active || impulse) wheelBegin(e, mag, dir);
    else {
      WH.fast = gap < STREAM ? WH.fast + 1 : 0;
      /* slow mouse ticks (macOS, about 4px each and alike), each a stop; a trackpad's events vary (they ramp up and
         decay), and on a slow machine they come as far apart as ticks, so only alike ones count */
      if (WH.kind === "follow" && WH.n === 1 && gap >= TICK && mag >= 4 && alike(mag, WH.peak)) wheelSteps();
      else if (WH.kind === "steps" && WH.ticks && !alike(mag, WH.peak)) wheelFollow();        // not ticks after all
      else if (WH.kind === "steps" && WH.fast >= 3) wheelFollow();                     // a coalesced trackpad stream after all
      else if (WH.kind === "steps" && e.deltaMode === 0 && mag < 0.6 * WH.peak) wheelFollow();   // a decaying stream: a trackpad
    }
    if (WH.kind === "steps") { if (WH.n === 0 || gap >= STREAM) step(dir); }
    else {
      if (!impulse) { WH.peak = Math.max(WH.peak, mag); if (mag < 0.6 * WH.peak) { WH.decayed = true; WH.low = Math.min(WH.low, mag); } }
      WH.acc += d;
      S.target = norm(WH.origin + clamp(WH.acc / TRACK, -3, 3));
      S.walk = "follow";
      S.walked = true;
      if (still()) S.pos = S.target;
      WH.small = mag < 1.5 ? WH.small + 1 : 0;
      wake();
    }
    WH.n += 1; WH.sum += d; WH.prev = mag;
    clearTimeout(WH.timer);
    /* a trackpad's push ends after the (frame-scaled) quiet gap; notches and ticks after 150ms: each is a stop already */
    WH.timer = setTimeout(wheelEnd, WH.kind === "follow" ? (WH.small >= 4 && WH.peak >= 8 ? 0 : quiet) : QUIET);   // tiny events end a push only as its tail
  }
  function wheelBegin(e, mag, dir) {
    wheelEnd();
    Object.assign(WH, { swallow: false, active: true, dir, n: 0, fast: 0, sum: 0, acc: 0, peak: mag, low: Infinity, decayed: false, small: 0, ticks: false });
    /* a push that stopped short of a stop and goes on the same way within 400ms is the same push (a slow scroll in bursts) */
    const carry = WH.carry && WH.carry.dir === dir && e.timeStamp - WH.carry.t < 400 ? WH.carry.acc : 0;
    WH.carry = null;
    WH.acc = WH.sum = carry;
    WH.start = WH.origin = Math.round(S.target);
    /* a notch: lines or pages, or a big pixel step; when the frames are slow a trackpad's events pile up into big ones too,
       so then only a whole multiple of 100 or 120 (a wheel's own step) counts */
    const slow = (S.fms || 16) >= 34, whole = (k) => mag >= k && Math.abs(mag / k - Math.round(mag / k)) < 0.01;
    WH.kind = e.deltaMode !== 0 || (mag >= 50 && (!slow || whole(100) || whole(120))) ? "steps" : "follow";
  }
  const alike = (a, b) => Math.abs(a - b) <= Math.max(2, 0.5 * b);
  function wheelSteps() { WH.kind = "steps"; WH.ticks = true; S.target = norm(WH.start); step(WH.dir); }
  function wheelFollow() { Object.assign(WH, { kind: "follow", ticks: false, origin: WH.start, acc: WH.sum, peak: 0, low: Infinity, decayed: false }); }
  function wheelEnd() {
    if (!WH.active) return;
    WH.active = false;
    clearTimeout(WH.timer);
    if (WH.kind === "follow") {
      /* a trackpad moves a stop from 24px (a stall in a slow stream must not count as a push); one lone small event is a
         mouse tick, and a tick is a stop */
      const a = Math.abs(WH.acc), tick = WH.n === 1 && a >= 4, moved = a >= 24 || tick;
      S.target = !moved ? WH.origin : norm(WH.origin + Math.sign(WH.acc) * Math.min(4, Math.max(1, Math.round(a / TRACK))));
      /* a push that moved: ignore its tail until a real new push; one that did not is no tail (it may go on) */
      WH.swallow = moved;
      WH.carry = moved ? null : { acc: WH.acc, dir: Math.sign(WH.acc) || WH.dir, t: WH.last };
      WH.low = WH.prev;
      WH.endT = WH.last;
    } else WH.swallow = false;                               // notches and ticks never swallow
    settle();
  }

  /* ---------------------------------------------------------------- touch, pen and a mouse drag */
  function onDown(e) {
    if (e.button !== 0 || anyDialog()) return;
    if (S.entering) endEntrance();
    const t = e.target;
    if (t.closest && t.closest("a, button:not(.nw-pl), [role='button'], .nw-guide, input, select, textarea")) return;
    S.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, origin: S.pos, axis: null, type: e.pointerType, moved: 0, samples: [{ t: e.timeStamp, m: 0 }] };
  }
  function onMove(e) {
    const g = S.drag;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      g.axis = g.type === "mouse" || Math.abs(dx) >= Math.abs(dy) ? "x" : "y";   // a mouse takes x only
      try { S.stage.setPointerCapture(e.pointerId); } catch (_) { /* a synthetic pointer */ }
      S.stage.classList.add("is-drag", "is-moving");
      S.walk = "drag";
      S.vel = 0;
      S.walked = true;
      wheelEnd();
    }
    const moved = g.axis === "x" ? -dx / (0.9 * G.w) : -dy / (0.5 * G.H);
    let p = g.origin + moved;
    if (!G.closed) {
      const hi = nStops() - 1;
      if (p < 0) p *= 0.35; else if (p > hi) p = hi + (p - hi) * 0.35;   // a rubber band past the ends
    }
    g.moved = moved;
    S.pos = S.target = p;
    g.samples.push({ t: e.timeStamp, m: moved });
    while (g.samples.length > 2 && e.timeStamp - g.samples[0].t > 100) g.samples.shift();
    S.dirty = true;
    wake();
  }
  function onUp(e, cancel) {
    const g = S.drag;
    if (!g || e.pointerId !== g.id) return;
    S.drag = null;
    S.stage.classList.remove("is-drag");
    if (!g.axis) return;                                     // under 8px: a tap, and the click passes
    const a = g.samples[0], b = g.samples[g.samples.length - 1];
    let vel = b.t > a.t ? (b.m - a.m) / ((b.t - a.t) / 1000) : 0;   // stops a second, from the last 100ms
    if (e.timeStamp - b.t > 80) vel = 0;                     // the finger rested before letting go
    let n = Math.round(g.moved + clamp(0.22 * vel, -2, 2));
    if (n === 0 && (Math.abs(g.moved) >= 0.12 || Math.abs(vel) >= 1.2)) n = Math.sign(g.moved || vel);
    n = clamp(n, -3, 3);
    S.target = norm(Math.round(g.origin) + n);
    S.vel = clamp(vel, -8, 8);                               // the spring takes the finger's speed
    settle();
    if (!cancel) {                                           // a drag that moved swallows the next click
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      S.stage.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => S.stage && S.stage.removeEventListener("click", swallow, { capture: true }), 0);
    }
  }
  function onPlate(i) {
    if (S.entering) endEntrance();
    if (i !== S.focal) go(i); else primary(i);
  }

  /* ---------------------------------------------------------------- keys */
  function onKey(e) {
    if (!S.on || anyDialog() || e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target;
    if (tg.closest && tg.closest("input, textarea, select, [contenteditable]")) return;
    if (S.entering) endEntrance();                           // any key ends the entrance
    const k = e.key, onCtl = !!(tg.closest && tg.closest("a, button"));
    let dir = 0;
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || k === "j" || k === "J") dir = 1;
    else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "k" || k === "K") dir = -1;
    else if (k === " " && !onCtl) dir = e.shiftKey ? -1 : 1;
    if (dir) {
      e.preventDefault();
      if (e.repeat && e.timeStamp - (S.keyT || 0) < 160) return;   // auto-repeat: at most a step every 160ms
      S.keyT = e.timeStamp;
      step(dir);
      return;
    }
    if (k === "Home" || k === "End") { e.preventDefault(); go(k === "Home" ? 0 : nStops() - 1); return; }
    /* Enter opens the focal plate, unless a link or a button has the focus (it keeps its own Enter) */
    if (k === "Enter" && !onCtl && !(tg.closest && tg.closest("[role='button'], summary"))) { e.preventDefault(); primary(S.focal); }
  }

  /* ---------------------------------------------------------------- the hint, once */
  function showHint() {
    if (G.mode === "side" || ONCE.hint || keep("local", HINT) === "1") return;
    ONCE.hint = true;
    keep("local", HINT, "1");
    S.hintT = setTimeout(() => { if (!S.walked && placeHint()) S.hint.classList.add("is-on"); }, S.entering ? 1500 : 1200);
    S.hintT2 = setTimeout(hideHint, 7200);
  }
  function hideHint() { if (S.hint) S.hint.classList.remove("is-on"); clearTimeout(S.hintT); }

  /* the site's brand loader (index.html): while it is on screen (html[data-loader]) the entrance waits for it to lift
     ("sv:loader-done"), so the tunnel plays as the night opens; a loader that has not lifted within 5s (its own failsafe)
     means no entrance at all */
  function afterLoader(fn) {
    if (!document.documentElement.hasAttribute("data-loader")) { fn(); return; }
    let late = null;
    const go = () => { clearTimeout(late); if (S.on && S.mode === "room") fn(); };
    addEventListener("sv:loader-done", go, { once: true });
    late = setTimeout(() => removeEventListener("sv:loader-done", go), 5000);
  }

  /* ---------------------------------------------------------------- the entrance: the tunnel, once a session */
  function entrance() {
    S.entering = true;
    S.stage.classList.add("is-entering");
    /* a tunnel of cards around the axis, the focal plate straight ahead on it; the ring reads at once (the cards around
       start half lit) and every card flies to its place on the wall */
    const rx = (G.mode === "phone" ? 0.62 : 0.42) * G.W, ry = 0.62 * rx;
    const ease = "cubic-bezier(.22, .61, .36, 1)", DUR = 1500;
    const list = S.plates.map((el, i) => ({ el, d: G.closed ? wrapD(i - S.pos) : i - S.pos }))
      .sort((a, b) => Math.abs(a.d) - Math.abs(b.d) || a.d - b.d);
    S.anims = [];
    let last = 0;
    list.forEach((p, rank) => {
      const r1 = rank - 1, k = Math.floor(Math.max(0, r1) / 6), j = Math.max(0, r1) % 6, phi = ((j * 60 + k * 30 + 30) * Math.PI) / 180;
      const ad = Math.abs(p.d), pull = ad < 1 ? 1 - smooth(ad) : 0, far = ad >= 2.5;
      const a0 = (-S.pos * G.step).toFixed(5), a1 = (-(S.pos + p.d) * G.step).toFixed(5);
      const from = rank === 0 ? `rotateY(${a0}rad) translate3d(0px, 0px, ${-(G.P + 700)}px)`
        : `rotateY(${a0}rad) translate3d(${(rx * Math.cos(phi)).toFixed(1)}px, ${(ry * Math.sin(phi)).toFixed(1)}px, ${-(G.P + 700 + 650 * k)}px)`;
      const to = `rotateY(${a1}rad) translate3d(0px, 0px, ${(-G.R + pull * G.zf).toFixed(2)}px)`;
      p.el.hidden = false;
      shade(p.el, pull, ad);
      p.el.style.zIndex = String(100 - Math.round(10 * ad));
      const delay = 80 + 60 * Math.min(rank, 4), o0 = rank >= 1 && rank <= 11 ? 0.45 : 0;
      last = Math.max(last, delay + DUR);
      S.anims.push(p.el.animate([{ transform: from }, { transform: to }], { duration: DUR, delay, easing: ease, fill: "both" }));
      S.anims.push(p.el.animate(far ? [{ opacity: o0 }, { opacity: Math.max(o0, 0.8), offset: 0.35 }, { opacity: 0 }] : [{ opacity: o0 }, { opacity: 1 }],
        { duration: far ? DUR : 600, delay, easing: "ease", fill: "both" }));
    });
    const rise = (el, at, dy) => S.anims.push(el.animate([{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: "none" }],
      { duration: 500, delay: at, easing: "cubic-bezier(.2, .7, .2, 1)", fill: "both" }));
    rise(S.words, 900, 16);
    if (G.mode === "desk") rise(S.guide, 1100, 0);
    else { rise(S.count, 1100, 0); rise(S.toc, 1100, 0); rise(S.next, 1200, 0); }
    S.entT = setTimeout(endEntrance, last + 40);
  }
  function endEntrance() {
    if (!S.entering) return;
    S.entering = false;
    clearTimeout(S.entT);
    S.anims.forEach((a) => { try { a.cancel(); } catch (_) { /* gone */ } });   // every plate jumps to its place
    S.anims = [];
    if (S.stage) S.stage.classList.remove("is-entering");
    S.dirty = true;
    wake();
    if (S.fontsLate) { S.fontsLate = false; fontsArrived(); }
  }

  /* ================================================================ the sky, the wall and the floor: one shader */
  const VERT = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";
  /* 22 Dec 2026: a gallery, not a glow: a plaster wall and a polished floor under the open night (stars, a faint aurora). The
     lamp over the lit poster takes the color of its paper, and the floor mirrors it; walking on, the light changes with the
     poster. Edges are blended over three pixels (no steps at half resolution), and a grain of one level hides the bands. */
  const FRAG = `precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uYaw; uniform float uYc; uniform float uP; uniform float uTop; uniform float uBase;
uniform float uStep; uniform vec2 uPlate; uniform float uXc; uniform vec3 uTint;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec2 fc = gl_FragCoord.xy;
  float x = fc.x - uXc;
  float y = (uRes.y - fc.y) - uYc;
  float s = sqrt(1.0 + (x / uP) * (x / uP));
  float top = -uTop * s;
  float base = uBase * s;
  float th = atan(x, uP) + uYaw;
  vec3 lamp = mix(vec3(1.0), uTint, 0.7);
  vec3 col = vec3(0.0);
  if (y < top + 2.0) {
    float hgt = max(0.0, top - y) / uRes.y;
    col = mix(vec3(0.050, 0.058, 0.078), vec3(0.026, 0.029, 0.040), smoothstep(0.0, 0.4, hgt));
    vec2 sp = vec2(th * 110.0, hgt * 95.0);
    vec2 cell = floor(sp); vec2 fcl = fract(sp) - 0.5; float hs = hash(cell);
    float tw = 0.7 + 0.3 * sin(uTime * (0.5 + hs * 1.5) + hs * 40.0);
    col += step(0.985, hs) * (1.0 - smoothstep(0.0, 0.12, length(fcl))) * tw * vec3(0.80, 0.84, 0.90) * smoothstep(0.02, 0.16, hgt);
    float ax = th * 1.7, a = 0.0;
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      float wave = 0.045 * sin(ax * (0.85 + 0.35 * fk) + uTime * (0.03 + 0.02 * fk) + fk * 2.1) + 0.04 * (fbm(vec2(ax * 1.1 + fk * 7.0, uTime * 0.02)) - 0.5);
      float d = hgt - (0.08 + 0.07 * fk + wave);
      a += smoothstep(-0.03, 0.02, d) * exp(-max(d, 0.0) * (6.0 + 2.4 * fk)) * (0.35 + 0.65 * fbm(vec2(ax * 6.0 + fk * 13.0, uTime * 0.05))) * (0.7 - 0.2 * fk);
    }
    col += vec3(0.20, 0.36, 0.42) * a * 0.55 * smoothstep(0.0, 0.05, hgt);
  }
  float t = clamp((y - top) / max(1.0, base - top), 0.0, 1.0);
  vec3 wall = mix(vec3(0.098, 0.100, 0.106), vec3(0.070, 0.072, 0.077), t);
  float seam = abs(fract(th / uStep + 0.5) - 0.5) * uStep * uP / s;
  wall -= (1.0 - smoothstep(0.0, 1.6, seam)) * 0.016;
  vec2 q = vec2(x / (uPlate.x * 0.98), (y + uPlate.y * 0.22) / (uPlate.y * 0.92));
  wall += lamp * exp(-dot(q, q) * 1.25) * 0.17;
  wall += vec3(1.0) * exp(-max(0.0, y - top) / (uRes.y * 0.003)) * 0.05;
  col = mix(col, wall, smoothstep(top - 1.5, top + 1.5, y));
  float ft = max(0.0, y - base);
  vec3 flo = mix(vec3(0.058, 0.060, 0.065), vec3(0.040, 0.042, 0.046), smoothstep(0.0, 1.0, ft / max(1.0, uRes.y - uYc - base)));
  flo *= 1.0 - 0.45 * exp(-ft / (uRes.y * 0.010));
  float foot = uPlate.y * 0.53, dn = max(0.0, y - foot);
  float blur = 3.0 + dn * 0.30;
  float mx = 1.0 - smoothstep(uPlate.x * 0.5 - blur, uPlate.x * 0.5 + blur, abs(x));
  flo += uTint * mx * smoothstep(0.0, 1.0 + 0.04 * uPlate.y, y - foot) * exp(-dn / (uPlate.y * 0.20)) * 0.20;
  vec2 g = vec2(x / (uPlate.x * 1.15), (y - foot) / (uPlate.y * 0.42));
  flo += lamp * exp(-dot(g, g) * 1.3) * 0.055;
  col = mix(col, flo, smoothstep(base - 1.5, base + 1.5, y));
  col += (hash(fc + fract(uTime)) - 0.5) / 200.0;
  gl_FragColor = vec4(col, 1.0);
}`;
  /* a poster's paper, 0 to 1 a channel: the color its lamp and its mirror on the floor take; between two stops, between the two */
  const GRAY = [92, 96, 104];
  const paperOf = (st) => (!st ? PAPER : st.kind === "section" ? st.sec.rgb : st.kind === "news" ? GRAY : PAPER);
  function tintAt(pos) {
    const n = nStops(), i = Math.floor(pos), f = pos - i, at = (k) => paperOf(S.stops[((k % n) + n) % n]);
    const a = at(clamp(i, G.closed ? i : 0, G.closed ? i : n - 1)), b = at(G.closed ? i + 1 : Math.min(n - 1, i + 1));
    return a.map((v, k) => (v + (b[k] - v) * smooth(clamp(f, 0, 1))) / 255);
  }
  function makeSky(canvas) {
    let gl;
    try { gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" }); } catch (_) { gl = null; }
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      return s;
    };
    try {
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = {};
      ["uRes", "uTime", "uYaw", "uYc", "uP", "uTop", "uBase", "uStep", "uPlate", "uXc", "uTint"].forEach((n) => { u[n] = gl.getUniformLocation(prog, n); });
      return {
        draw(t) {
          const k = (S.lowFps ? 0.35 : 0.5) * Math.min(2, devicePixelRatio || 1);
          const w = Math.max(2, Math.round(canvas.clientWidth * k)), hh = Math.max(2, Math.round(canvas.clientHeight * k));
          if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; gl.viewport(0, 0, w, hh); }
          const wall = G.P / G.R;
          gl.uniform2f(u.uRes, w, hh);
          gl.uniform1f(u.uTime, t);
          gl.uniform1f(u.uYaw, S.pos * G.step);
          gl.uniform1f(u.uXc, G.xc * k);
          gl.uniform1f(u.uYc, G.yc * k);
          gl.uniform1f(u.uP, G.P * k);
          gl.uniform1f(u.uTop, wall * 0.84 * G.h * k);
          gl.uniform1f(u.uBase, wall * 0.62 * G.h * k);
          gl.uniform3fv(u.uTint, tintAt(S.pos));
          gl.uniform1f(u.uStep, G.step);
          gl.uniform2f(u.uPlate, G.w * k, G.h * k);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (!canvas.classList.contains("is-on")) canvas.classList.add("is-on");
        },
        drop() { const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); },
      };
    } catch (e) {
      console.warn("Markets Briefing: the 3D sky is off", e && e.message);
      return null;
    }
  }

  /* ---------------------------------------------------------------- the room: start and stop */
  function startRoom(q) {
    document.documentElement.classList.add("nw-room");
    S.on = true;
    S.walked = false;
    G = null;
    relayout();
    const n = nStops();
    let at = 0;
    const it = q.story ? S.stories.find((x) => x.id === q.story) : null;
    if (it) at = stopOfStory(it);
    else { const v = parseInt(keep("session", AT), 10); if (v >= 0 && v < n) at = v; }
    S.pos = S.target = Math.max(0, at);
    S.vel = 0;
    S.walk = "idle";
    place();
    rest();
    listen(window, "wheel", onWheel, { passive: false });       // the whole window walks, the site bar too
    listen(S.stage, "pointerdown", onDown);
    listen(S.stage, "pointermove", onMove);
    listen(S.stage, "pointerup", (e) => onUp(e, false));
    listen(S.stage, "pointercancel", (e) => onUp(e, true));
    listen(window, "keydown", onKey);
    listen(window, "resize", () => { clearTimeout(S.resizeT); S.resizeT = setTimeout(() => { if (!S.on) return; endEntrance(); relayout(); wake(); }, 150); });
    listen(document, "visibilitychange", () => { if (!document.hidden) wake(); });
    const deep = !!(q.story || q.map || q.co);
    if (!deep && !still() && !ONCE.entrance && keep("session", SEEN) !== "1") afterLoader(entrance);
    ONCE.entrance = true;
    keep("session", SEEN, "1");
    showHint();
    S.t0 = performance.now();
    S.skyFrozen = 0;
    /* the plates and the label paint first; the sky's shader compiles after that paint (it can take long on a cold GPU) */
    const canvas = S.canvas;
    requestAnimationFrame(() => setTimeout(() => {
      if (!S.on || S.mode !== "room" || S.canvas !== canvas) return;
      S.sky = makeSky(canvas);
      if (!S.sky) { GL_OK = false; keep("session", GLKEY, "0"); draw(q); return; }   // the shader did not start: the Page, for this visit
      S.skyDirty = true;
      wake();
    }, 0));
  }
  /* Inter arrived after the first drawing (a cold visit does not wait for it): measure and draw the words again */
  function fontsArrived() {
    if (!S.on || !S.el) return;
    if (S.entering) { S.fontsLate = true; return; }          // after the entrance: its cards stay as they fly
    if (S.mode === "room" && S.stage && G) { buildPlates(); place(); }
    if (S.hooks.fonts) S.hooks.fonts();                     // Market Maps: its map measures again
  }
  function stop() {
    S.on = false;
    S.quiet = true;                                          // closing everything: no URL and no focus changes
    if (S.raf) cancelAnimationFrame(S.raf);
    S.raf = 0;
    S.tPrev = 0;
    S.off.forEach((f) => f());
    S.off = [];
    if (S.sky) S.sky.drop();
    S.sky = null;
    clearTimeout(WH.timer);
    Object.assign(WH, { active: false, swallow: false, last: -Infinity, dir: 0 });
    [S.wordsT, S.annT, S.entT, S.hintT, S.hintT2, S.nudgeT, S.resizeT].forEach(clearTimeout);
    S.anims.forEach((a) => { try { a.cancel(); } catch (_) { /* gone */ } });
    S.anims = [];
    S.entering = false;
    DLG.forEach((d) => { d.dead = true; if (d.T && d.T.stop) d.T.stop(); if (d.io) d.io.disconnect(); if (d.el.open) d.el.close(); });
    DLG.clear();
    STACK.length = 0;
    G = null;
    S.hooks = {};
    S.url = {};
    S.quiet = false;
    document.documentElement.classList.remove("nw-room", "nw-lock");
    S.drag = null;
    S.walk = "idle";
    S.stage = null;
    S.plates = [];
    S.focal = -1;
    S.mode = null;
  }

  /* ================================================================ what opens: one dialog per surface */
  const DLG = new Map();
  const STACK = [];                                          // the open dialogs, the top one last
  const anyDialog = () => { for (const d of DLG.values()) if (d.el.open) return true; return false; };
  const topDlg = () => { for (let i = STACK.length - 1; i >= 0; i--) if (STACK[i].el.open && !STACK[i].closing) return STACK[i]; return null; };
  /* Escape closes one layer at a time, the top one (a step back inside it first: the map's sector zoom). It is handled on
     the keydown itself: the browser lets a page cancel only the first of two Escape presses in a row, and it would close
     two dialogs opened together by a link (?map=spx&co=AAPL) with one press */
  function escape(e) {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const d = topDlg();
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    d.escT = e.timeStamp;
    if (d.onEsc && d.onEsc()) return;
    closeDlg(d);
  }
  function surface(name, kind) {
    let d = DLG.get(name);
    if (d && d.el.isConnected) return d;
    d = { name, kind };
    d.head = h("div", { class: "nw-dlg-head" });
    d.body = h("div", { class: "nw-dlg-body" });
    d.inner = h("div", { class: "nw-dlg-in" }, h("span", { class: "nw-grab", "aria-hidden": "true" }), d.head, d.body);
    d.el = h("dialog", { class: `nw-dlg is-${kind} nw-d-${name}`, "aria-labelledby": `nw-${name}-h` }, d.inner);
    /* a hairline under the header once the body scrolls (a sentinel at the body's top, watched, not a scroll listener) */
    d.top = h("span", { class: "nw-dlg-top", "aria-hidden": "true" });
    if ("IntersectionObserver" in window) {
      d.io = new IntersectionObserver((en) => { const x = en[en.length - 1]; d.el.classList.toggle("is-scrolled", !x.isIntersecting); }, { root: d.body });
      d.io.observe(d.top);
    }
    d.el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { escape(e); return; }
      if (d.onKey) d.onKey(e);
    });
    d.el.addEventListener("cancel", (e) => {
      e.preventDefault();
      if (e.timeStamp - (d.escT || -1e9) < 100) return;      // the keydown above already handled it
      if (topDlg() === d) closeDlg(d);
    });
    d.el.addEventListener("close", () => closed(d));
    /* a click on the backdrop closes the dialog, but not the second click of the one that opened it (a double click);
       over the site bar the click also follows the link under it */
    d.el.addEventListener("click", (e) => {
      if (e.target !== d.el || e.detail > 1 || performance.now() - (d.openedAt || 0) < 400) return;
      const link = [...document.querySelectorAll("#site-bar a")].find((a) => {
        const r = a.getBoundingClientRect();
        return e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 12 && e.clientY <= r.bottom + 12;
      });
      closeDlg(d);
      const to = link && link.getAttribute("href");
      if (to && to.replace(/\?.*$/, "") !== `#/${S.route}`) location.hash = to;
    });
    grabToClose(d);
    S.el.append(d.el);
    DLG.set(name, d);
    return d;
  }
  const closeBtn = (d) => h("button", { type: "button", class: "nw-x", "aria-label": "Close", onclick: () => closeDlg(d) }, icon("close", 16));
  function show(d, head, body, focusEl) {
    if (d.closing) { clearTimeout(d.closeT); d.closing = false; }      // opened again while it was closing: it stays
    if (!d.el.open) {
      /* the focus returns where the reader was; a button inside a dialog that is closing hands over that dialog's own */
      let back = document.activeElement;
      DLG.forEach((x) => { if (x !== d && x.closing && x.el.contains(back)) back = x.back; });
      d.back = back;
      d.seq = (d.seq || 0) + 1;
      d.openedAt = performance.now();
    }
    d.head.replaceChildren(...[head].flat(9).filter(Boolean), closeBtn(d));
    d.body.replaceChildren(d.top, ...[body].flat(9).filter(Boolean));
    d.body.scrollTop = 0;
    d.el.classList.remove("is-closing", "is-under", "is-scrolled");
    d.el.style.transform = "";
    if (!d.el.open) d.el.showModal();
    document.documentElement.classList.add("nw-lock");      // the page under a dialog holds still (css/site.css)
    const i = STACK.indexOf(d);
    if (i >= 0) STACK.splice(i, 1);
    STACK.push(d);
    STACK.forEach((x) => x.el.classList.toggle("is-under", x !== d && x.el.open));   // phones: the sheet under it steps back
    d.el.classList.toggle("is-over", STACK.some((x) => x !== d && x.el.open));
    const f = focusEl || d.head.querySelector(".nw-x");
    if (f) f.focus({ preventScroll: true });
    syncURL();
  }
  /* the page's own close: a 180ms fade, or the way out the page gives it (S.hooks.leave(d): its ms), then closed at once (the close
     event may come a frame later; see closed) */
  function closeDlg(d) {
    if (!d || !d.el.open || d.closing) return;
    const done = () => { d.closing = false; if (d.el.open) { d.el.close(); closed(d); } };
    if (still()) { done(); return; }
    d.closing = true;
    d.el.classList.add("is-closing");
    d.closeT = setTimeout(done, (S.hooks && S.hooks.leave && S.hooks.leave(d)) || 180);
  }
  function closed(d) {
    if (d.el.open || d.closedSeq === d.seq) return;          // a late event: already handled, or the dialog was opened again
    d.closedSeq = d.seq;
    clearTimeout(d.closeT);
    d.closing = false;
    d.el.classList.remove("is-closing");
    d.el.style.transform = "";
    const f = d.onClose;
    d.onClose = null;
    const i = STACK.indexOf(d);
    if (i >= 0) STACK.splice(i, 1);
    if (!anyDialog()) document.documentElement.classList.remove("nw-lock");
    d.el.classList.remove("is-under", "is-over");
    const top = topDlg();
    if (top) top.el.classList.remove("is-under");
    if (d.dead || S.quiet) return;                           // the page closed it on its way out (the event comes later)
    if (f) f();
    syncURL();
    let back = d.back;
    d.back = null;
    /* the opener may be gone: a plate that the walk hid, a label drawn again, a chip of a story drawn again, a button in a
       dialog that has closed; then the dialog still open under this one, or the room's lit plate, or the page's title */
    const gone = (el) => !el || !el.isConnected || !el.focus || !!el.closest("[hidden]") || (el.closest("dialog") && !el.closest("dialog").open);
    if (back && back.classList && back.classList.contains("nw-pl")) back = S.plates[S.focal] || back;
    if (gone(back)) {
      back = top ? top.head.querySelector(".nw-x")
        : S.mode === "room" && S.plates[S.focal] ? (S.words && S.words.querySelector(".nw-act.is-main")) || S.plates[S.focal]
          : document.getElementById("nw-h1");
    }
    if (back && !gone(back)) back.focus({ preventScroll: true });
    S.skyDirty = true;
    wake();                                                  // the sky resumes
  }
  /* the page's parameters while their dialog or view is open, written with replaceState: ?story= and ?co= here; ?map=,
     ?view=, ?sector= and ?co= on Market Maps */
  function syncURL() {
    const route = S.route || "news";
    if (S.quiet || !S.on || Router.current !== route || location.hash.replace(/\?.*$/, "") !== `#/${route}`) return;
    const q = (route === "markets" ? ["map", "view", "sector", "co"] : ["story", "co"]).filter((k) => S.url[k]).map((k) => `${k}=${encodeURIComponent(S.url[k])}`).join("&");
    const want = `#/${route}${q ? `?${q}` : ""}`;
    if (location.hash !== want) history.replaceState(history.state, "", `${location.pathname}${location.search}${want}`);
  }
  /* phones: a swipe down on the grabber or the header closes the sheet */
  function grabToClose(d) {
    let g = null;
    d.inner.addEventListener("pointerdown", (e) => {
      if (!narrow() || e.button !== 0) return;
      const t = e.target;
      if (!(t.closest && t.closest(".nw-grab, .nw-dlg-head")) || t.closest("button, a, [role='button']")) return;
      g = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0 };
      try { d.inner.setPointerCapture(e.pointerId); } catch (_) { /* a synthetic pointer */ }
    });
    d.inner.addEventListener("pointermove", (e) => {
      if (!g || e.pointerId !== g.id) return;
      g.dy = Math.max(0, e.clientY - g.y);
      d.el.style.transform = `translateY(${g.dy}px)`;
    });
    const up = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const v = g.dy / Math.max(1, e.timeStamp - g.t);
      const shut = g.dy > 90 || (g.dy > 24 && v > 0.5);
      g = null;
      d.el.style.transform = "";
      if (shut) closeDlg(d);
    };
    d.inner.addEventListener("pointerup", up);
    d.inner.addEventListener("pointercancel", up);
  }
  const eyebrow = (...kids) => h("p", { class: "nw-dlg-eye" }, kids);
  const stopNum = (k) => (k >= 0 ? `${k + 1} of ${nStops()}. ` : "");


  /* ---------------------------------------------------------------- a story */
  /* a company's chip: a button when the company has a card (on a map, on the wire or among the movers), else plain */
  function companyChip(t, size, cls) {
    /* another share class on the maps (GOOGL in the story, GOOG on the map): its name and card; no name at all: the ticker once */
    const k = carried(t), nm = nameOf(k), named = !!nm && nm !== k && nm !== t;
    const kids = [tile(LOGOS.has(t) ? t : k, size), named ? h("span", { class: "nm" }, k !== t ? nm.replace(/\s*\(Class [A-Z]\)$/, "") : nm) : null,
      h("span", { class: named ? "tk" : "nm" }, t)];
    return hasCard(k) ? h("button", { type: "button", class: cls, onclick: () => openCompany(k) }, kids) : h("span", { class: `${cls} is-plain` }, kids);
  }
  /* a dialog in a section's color (its top rule and its tag) */
  const setEc = (el, rgb) => { el.style.setProperty("--ec", rgb.join(", ")); el.style.setProperty("--ec-t", `rgb(${tint(rgb).join(", ")})`); };
  /* a lesson's figure: the value, against its reference, the value before it */
  function lessonFig(L) {
    const F = figOf(L), ref = refOf(F);
    if (!F) return null;
    return h("div", { class: "nw-lx-figs" },
      h("div", { class: "nw-lx-f is-now" }, h("b", {}, String(F.value)), F.label ? h("span", { class: "k" }, F.label) : null),
      ref ? h("div", { class: "nw-lx-f is-ref" }, h("b", {}, h("span", { class: "vs" }, "Against"), " ", String(ref.value)),
        ref.label ? h("span", { class: "k" }, httpsOf(ref.url) ? extLink(httpsOf(ref.url), ref.label) : ref.label) : null) : null,
      F.prev && F.prev.value ? h("div", { class: "nw-lx-f is-prev" }, h("b", {}, h("span", { class: "vs" }, "Before"), " ", String(F.prev.value)),
        F.prev.label ? h("span", { class: "k" }, F.prev.label) : null) : null);
  }
  /* a lesson's explanation inside its story: why it matters, what it moves, what to watch, its sources when it stands on
     more than this story, and what it means for the Claude Portfolio. hx: the parts' heading level. */
  function lessonParts(L, hx, it) {
    const mv = movesOf(L), nx = nextOf(L), srcs = srcsOf(L);
    const part = (title, cls, ...kids) => h("section", { class: `nw-lx${cls ? ` ${cls}` : ""}` }, h(hx, { class: "nw-lx-h" }, title), kids);
    const others = srcs.length > 1 || (srcs[0] && httpsOf(srcs[0].url) && srcs[0].url !== (it && it.url));
    return [h("div", { class: "nw-lx-g" },
      L.why ? part("Why it matters", null, h("p", {}, L.why)) : null,
      mv.length ? part("What it moves", null, h("ul", { class: "nw-lx-mv" }, mv.map((m) => h("li", {},
        h("span", { class: `nw-lx-ar is-${DIRS[m.dir] ? m.dir : "mixed"}`, "aria-hidden": "true" }, arrowEl(m.dir)),
        h("span", { class: "t" }, h("span", { class: "sr-only" }, `${dirOf(m.dir)[1]}: `), h("b", {}, m.what), m.how ? h("span", { class: "how" }, m.how) : null))))) : null,
      nx.length ? part("What to watch", null, h("ul", { class: "nw-lx-nx" }, nx.map((x) => h("li", {},
        h("span", { class: "d" }, x.date && dayOf(x.date) ? dayOf(x.date) : "Date to come"), h("span", { class: "w" }, x.what))))) : null),
    others ? part("Sources", "is-src", h("ul", { class: "nw-lx-src" }, srcs.map((x) => h("li", {}, httpsOf(x.url) ? extLink(httpsOf(x.url), x.source || host(x.url)) : x.source,
      x.published && whenSrc(x.published) ? h("span", { class: "t" }, `, ${whenSrc(x.published)}`) : null)))) : null,
    L.portfolio ? part("For the Claude Portfolio", "is-cp", h("p", {}, L.portfolio, " ", h("a", { href: "#/cp" }, "Open the Claude Portfolio"))) : null];
  }
  /* a story: its section and time, the title, its lesson's figure, its companies, its facts; then why it matters (its
     lesson's explanation when the editor wrote one, with what it moves and what to watch; else the desk's line), and
     the source */
  function openStory(it, o = {}) {
    if (!it) return;
    const d = surface("story", "modal");
    const n = S.stories.length, tks = tickersOf(it), L = lessonOf(it), x = secOf(it.secId);
    const walk = (dir, from) => {
      const nx = S.stories[(it.n - 1 + dir + n) % n], j = stopOfStory(nx);
      if (S.mode === "room" && S.on && G && j >= 0) go(j);
      openStory(nx, { focusAct: from });
    };
    d.onKey = (e) => {
      if (e.target.closest && e.target.closest("input, textarea")) return;
      if (n > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        const a = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.act : null;
        walk(e.key === "ArrowLeft" ? -1 : 1, a || null);
      }
    };
    /* Previous and Next keep the focus on themselves as the sheet changes story */
    const prev = n > 1 ? h("button", { type: "button", class: "nw-act", "data-act": "prev", onclick: () => walk(-1, "prev") }, "Previous") : null;
    const next = n > 1 ? h("button", { type: "button", class: "nw-act", "data-act": "next", onclick: () => walk(1, "next") }, "Next") : null;
    setEc(d.el, x.rgb);
    show(d, eyebrow(secTag(x), ` ${when(it.published, it.date_only)}`), [
      h("h2", { id: "nw-story-h", class: "nw-st-ttl" }, it.title),
      L ? lessonFig(L) : null,
      tks.length ? h("div", { class: "nw-chips" }, tks.map((t) => companyChip(t, 24, "nw-chip"))) : null,
      (it.facts || []).length ? h("p", { class: "nw-prose nw-fx" }, it.facts.map(stop1).join(" ")) : null,
      L ? lessonParts(L, "h3", it) : it.why ? [h("h3", { class: "nw-why-h" }, "Why it matters"), h("p", { class: "nw-why" }, it.why)] : null,
      h("div", { class: "nw-srcrow" }, h("p", { class: "nw-srcline" }, `${it.source}, ${when(it.published, it.date_only)}${host(it.url) ? `, ${host(it.url)}` : ""}`),
        h("div", { class: "nw-acts" }, it.url ? act({ label: "Read the source", href: it.url, main: true }) : null, prev, next)),
    ], o.focusAct === "prev" ? prev : o.focusAct === "next" ? next : null);
    S.url.story = it.id;
    d.onClose = () => { S.url.story = null; d.onKey = null; };
    syncURL();
  }

  /* ---------------------------------------------------------------- the concept, a section, all of today's news */
  /* the concept's parts: its paragraphs, the worked example as numbered steps, the terms as a small glossary, the sources */
  function conceptBody(c, hx) {
    const ex = c.example && (c.example.title || listOf(c.example.steps).length) ? c.example : null, steps = ex ? listOf(ex.steps) : [];
    const terms = (Array.isArray(c.terms) ? c.terms : []).filter((t) => t && t.term && t.means), srcs = srcsOf(c);
    const part = (title, cls, ...kids) => h("section", { class: `nw-lx${cls ? ` ${cls}` : ""}` }, h(hx, { class: "nw-lx-h" }, title), kids);
    return [h("div", { class: "nw-cx-body" }, listOf(c.body).map((x) => h("p", { class: "nw-prose" }, x))),
      ex ? part("Worked example", "is-ex", ex.title ? h("p", { class: "nw-cx-ex" }, ex.title) : null,
        steps.length ? h("ol", { class: "nw-facts nw-cx-steps" }, steps.map((x) => h("li", {}, x))) : null) : null,
      terms.length ? part("Terms", null, h("dl", { class: "nw-cx-terms" }, terms.map((t) => h("div", {}, h("dt", {}, t.term), h("dd", {}, t.means))))) : null,
      srcs.length ? part("Sources", "is-src", h("ul", { class: "nw-lx-src" }, srcs.map((x) => h("li", {}, httpsOf(x.url) ? extLink(httpsOf(x.url), x.source || host(x.url)) : x.source)))) : null];
  }
  /* the story a concept belongs to, as a way to it */
  const conceptStory = (c) => { const L = lessonById(c.lesson_id); return L ? storyOf(L) : null; };
  function openConcept(c) {
    if (!c) return;
    const d = surface("concept", "modal"), it = conceptStory(c);
    setEc(d.el, PAPER);
    show(d, eyebrow(h("b", {}, "Concept of the day")), [
      h("h2", { id: "nw-concept-h", class: "nw-st-ttl" }, c.title),
      conceptBody(c, "h3"),
      it ? h("div", { class: "nw-srcrow" }, h("div", { class: "nw-acts" },
        act({ label: `The story: ${bare(it.title)}`, cls: "is-wrap", run: () => { closeDlg(d); openStory(it); } }))) : null,
    ]);
  }
  /* a story as a line: its mark, its title and its source and time; it opens the story */
  const newsRow = (it) => h("li", { class: "nw-an-r" }, itemMark(it, 32),
    h("button", { type: "button", class: "nw-an-go", onclick: () => openStory(it) }, h("span", { class: "it" }, it.title), h("span", { class: "m" }, meta(it))));
  /* a section's stories, the ones a lesson stands on first */
  function openSection(x) {
    if (!x) return;
    const d = surface("section", "side");
    setEc(d.el, x.rgb);
    show(d, eyebrow(secTag(x), S.D.edition ? ` ${dayOf(S.D.edition)}` : ""), [
      h("h2", { id: "nw-section-h", class: "nw-dlg-ttl is-26" }, x.name),
      h("p", { class: "nw-help" }, `${plural(x.list.length, "story", "stories")}, the most important first. Each line opens its story.`),
      h("ul", { class: "nw-wl nw-an-l" }, x.list.map(newsRow))]);
  }
  /* "All of today's news": every story by section in its color, the week ahead and the wire */
  function openAllNews() {
    const D = S.D, d = surface("news", "side");
    const watch = D.watch || [], wire = D.wire || [];
    show(d, eyebrow(h("b", {}, "All of today's news"), D.edition ? ` ${dayOf(D.edition)}` : ""), [
      h("h2", { id: "nw-news-h", class: "nw-dlg-ttl is-26" }, "Every story, date and filing"),
      h("p", { class: "nw-help" }, `${plural(S.stories.length, "story", "stories")} by section, then the week ahead and the wire. Each line opens its story or its source.`),
      S.secs.map((x) => h("section", { class: "nw-wg", style: ecStyle(x.rgb) }, h("h3", { class: "nw-wg-h is-sec" }, h("i", { "aria-hidden": "true" }), x.name,
        x.list.length > 1 ? h("span", { class: "nw-an-hs" }, ` ${x.list.length}`) : null), h("ul", { class: "nw-wl nw-an-l" }, x.list.map(newsRow)))),
      watch.length ? h("section", { class: "nw-wg" }, h("h3", { class: "nw-wg-h" }, "Week ahead", h("span", { class: "nw-an-hs" }, " Times in Berlin")), weekAhead(watch)) : null,
      wire.length ? wireGroups(wire, "The wire: ") : null,
    ]);
  }

  /* ---------------------------------------------------------------- a company's card: where it is listed */
  /* Every company the page names has a card: on a map (its listing, its figures), or on the wire or among the movers only
     (its logo, its name, its SEC filings by the CIK in the wire's link, the day's move when it is a mover); never a price
     the page does not have. On Market Maps the card shows the company on that page's map (S.hooks.map), under its disc from the
     picture (S.hooks.face), its day as that page writes days (S.hooks.day); on the briefing a
     link takes the reader there. */
  function openCompany(t, from) {
    if (!hasCard(t)) return;
    const x = rowOf(t), r = x ? x.r : null, mp = x ? x.mp : null, p = (mp && (mp.profiles || {})[t]) || {}, ex = p.x || [];
    const mover = moverOf(t), wires = wireOf(t), stories = S.stories.filter((it) => tickersOf(it).includes(t));
    const cikM = wires.map((w) => /\/edgar\/data\/(\d+)\//.exec(w.url || "")).find(Boolean);
    const cik = p.cik || (cikM ? cikM[1] : null);
    const d = surface("company", "side"), hook = S.hooks.map || null;
    const onMap = from === "map" && !!r;
    d.el.classList.toggle("from-map", onMap);
    const kv = (k, v) => (v ? h("div", { class: "nw-kv" }, h("dt", {}, k), h("dd", {}, v)) : null);
    const big = (v, lbl, cls) => h("div", { class: "nw-co-f" }, h("b", { class: cls || null }, v), h("span", {}, lbl));
    const filings = r ? [p.pe ? big(p.pe.toFixed(1), "price to earnings") : null, ok(p.rg) ? big(pct(p.rg), "revenue growth", toneOf(p.rg)) : null,
      ok(p.nm) ? big(unsigned(p.nm, fmt.p1), "net margin") : null].filter(Boolean) : [];
    const closeOf = (asOf) => ["Lang & Schwarz close, ", h("span", { class: "nw-nb" }, (S.hooks.day || dayOf)(asOf))];
    const worth = !!r && sized(r, mp.as_of);
    const figs = r ? h("div", { class: `nw-co-figs${worth ? "" : " is-one"}` }, big(pct(r.m), closeOf(mp.as_of), toneOf(r.m)), worth ? big(money(r.c), "market value") : null)
      : mover ? h("div", { class: "nw-co-figs is-one" }, big(pct(mover.move), closeOf((S.D.moves || {}).as_of), toneOf(mover.move))) : null;
    const where = r ? [h("h3", { class: "nw-co-h" }, "Where it is listed"),
      h("dl", { class: "nw-kvs" }, kv("Listing", ex.length ? `${ex.join(" and ")}, United States` : null),
        kv("Also traded", "Lang & Schwarz, Germany (this page's closes, in US dollars)"), kv("ISIN", p.isin)),
      h("h3", { class: "nw-co-h" }, "The company"),
      h("dl", { class: "nw-kvs" }, kv("Headquarters", p.hq), kv("Incorporated", p.inc), kv("Sector", S.hooks.sector ? S.hooks.sector(r.s) : r.s), kv("Industry", p.sub), kv("Fiscal year ends", p.fy))] : null;
    /* a story named here: the story sheet (already open on it: the card just closes) */
    const toStory = (it) => () => { const s = DLG.get("story"); closeDlg(d); if (!(s && s.el.open && S.url.story === it.id)) openStory(it); };
    const mapKey = worth ? (mapOf("spx") && mapOf("spx").rows.some((y) => y.t === t) ? "spx" : mapKeys().find((k) => mapOf(k).rows.some((y) => y.t === t))) : null;
    let shown = false;                                       // shown on the map: its box stays picked when the card closes
    const toMap = !mapKey ? null : onMap ? act({ label: "Back to the map", run: () => closeDlg(d) })
      : hook ? act({ label: "Show on the map", run: () => { shown = true; closeDlg(d); hook.show(t, mapKey); } })
        : h("a", { class: "nw-act", href: `#/markets?map=${mapKey}&co=${encodeURIComponent(t)}` }, h("span", {}, "See it on Market Maps ", h("span", { "aria-hidden": "true" }, "→")));
    show(d, h("div", { class: "nw-co-id" }, S.hooks.face ? S.hooks.face(t) : tile(t, 48), h("div", {}, h("h2", { id: "nw-company-h" }, nameOf(t)), h("p", {}, `${t}${ex.length ? `, ${ex.join(", ")}` : ""}`))), [
      figs,
      mover && mover.why && S.hooks.face ? h("p", { class: "nw-co-why" }, "Why it moved: ", mover.url ? extLink(mover.url, mover.why) : mover.why, ".") : null,
      where,
      filings.length ? h("h3", { class: "nw-co-h" }, "From its filings", p.period ? [", twelve months to ", h("span", { class: "nw-nb" }, S.hooks.day ? S.hooks.day(p.period, true) : day(p.period))] : null) : null,
      filings.length ? h("div", { class: "nw-co-trio" }, filings) : null,
      stories.length || wires.length ? h("h3", { class: "nw-co-h" }, "In today's briefing") : null,
      stories.length || wires.length ? h("ul", { class: "nw-co-today" },
        stories.map((it) => h("li", {}, h("button", { type: "button", class: "nw-link", onclick: toStory(it) }, it.title))),
        wires.map((w) => h("li", {}, h("a", { href: w.url, target: "_blank", rel: "noopener" }, w.title, newTab())))) : null,
      h("div", { class: "nw-acts nw-co-acts" },
        cik ? act({ label: "SEC filings", main: true, href: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=&dateb=&owner=include&count=40` }) : null,
        toMap),
      h("p", { class: "nw-foot-note" }, r ? "Listing, headquarters and fiscal year: the company's SEC submissions. Figures: its own filings, as reported. Prices: Lang & Schwarz."
        : `Not among the ${(S.D.map || {}).n || 200} largest S&P 500 companies on the S&P 500 map: no listing details or market value here.${mover ? " Its move: Lang & Schwarz." : ""}`),
    ]);
    S.url.co = t;
    d.onClose = () => { S.url.co = null; if (hook && hook.closed && !shown) hook.closed(t); };
    syncURL();
  }

  /* ---------------------------------------------------------------- the wire */
  /* a wire line: the sender (its card, when there is one) and the link to the source with the item and its time. The day is
     the eyebrow's (or the day's subhead when the window spans several days), so a line shows only its time, or nothing
     for a filing dated to the day */
  function wireRow(w) {
    const bank = w.kind !== "filing";
    const who = bank ? String(w.source || "").replace(/^Federal Reserve Board$/, "Federal Reserve") : cleanName(w.title.split(":")[0]);
    const item = bank ? w.title : w.title.includes(":") ? w.title.slice(w.title.indexOf(":") + 1).trim() : w.title;
    const card = !bank && w.ticker && hasCard(w.ticker);
    const d = dateOf(w.time), tm = w.date_only || isNaN(d) ? "" : (({ hour, minute }) => `${hour}:${minute}`)(parts(F_HM, d));
    return h("li", { class: "nw-wr" }, bank ? markTile(markOf(w.source), w.source, 28) : tile(w.ticker ? logoOf(w.ticker) : initials(who), 28),
      card ? h("button", { type: "button", class: "nw-wr-who", onclick: () => openCompany(w.ticker) }, who) : h("span", { class: "nw-wr-who" }, who),
      h("a", { class: "nw-wr-go", href: w.url, target: "_blank", rel: "noopener" }, h("span", { class: "it" }, item), tm ? h("span", { class: "tm" }, tm) : null, newTab()));
  }
  function wireGroups(wire, pre = "") {
    const newest = (a, b) => dateOf(b.time) - dateOf(a.time);
    const days = new Set(wire.map((w) => dayOf(w.time)));
    const ul = (list) => h("ul", { class: `nw-wl${list.length >= 4 ? " is-many" : ""}` }, list.map(wireRow));
    const lists = (list) => {
      const sorted = list.slice().sort(newest);
      if (days.size < 2) return ul(sorted);
      const by = new Map();
      sorted.forEach((w) => { const dd = dayOf(w.time); if (!by.has(dd)) by.set(dd, []); by.get(dd).push(w); });
      return [...by.entries()].map(([dd, ws]) => [h("p", { class: "nw-wday" }, dd), ul(ws)]);
    };
    return [["Central banks", wire.filter((w) => w.kind !== "filing")], ["Company filings", wire.filter((w) => w.kind === "filing")]]
      .filter((g) => g[1].length).map(([title, list]) => h("section", { class: "nw-wg" }, h("h3", { class: "nw-wg-h" }, `${pre}${title}`), lists(list)));
  }

  /* ---------------------------------------------------------------- the method, the contents */
  function openAbout() {
    const d = surface("about", "modal");
    show(d, eyebrow(h("b", {}, "Markets Briefing")), [h("h2", { id: "nw-about-h", class: "nw-dlg-ttl" }, "Sources and method"),
      h("p", { class: "nw-prose" }, "Every weekday night, after the US close, three Claude desks, one for markets, one for companies and one for macro and policy, read candidates from primary sources: the Federal Reserve, the European Central Bank and the Bank of England, the current reports (8-K) that S&P 500 companies file with the SEC, and web searches for official statistics and for government and company releases. They write each story in their own words, with its source, time and link, under one of seven sections: Markets, Economy, Central banks, Politics and policy, Tech, Companies, and Energy and commodities (a company's story goes to its company's sector). Fixed rules then drop any story without an https link, from an aggregator or a blog, outside the time window, with a quotation, or with a summary its stories do not support. A news outlet is cited only when no primary page states the facts; GDELT headlines only help to find stories and are never cited."),
      h("p", { class: "nw-prose" }, "An editor, Claude again, then explains the stories that matter most for markets, inside each story: why it matters, what it moves and what to watch, with one concept of the day; fixed rules check every figure against the stories. The wire lists every central bank release and S&P 500 current report of the window, unedited. The maps, the close and the day's biggest moves are on Market Maps."),
      h("p", { class: "nw-foot-note" }, `${LEGAL}. Not affiliated with Anthropic, the sources or the companies named; check the source before relying on any figure.`)]);
  }
  function openContents() {
    if (!S.on || S.mode !== "room") return;
    const d = surface("contents", "sheet");
    const rows = S.stops.map((s, i) => h("li", {}, h("button", { type: "button", class: `nw-cr${inkOf(s) ? " is-sec" : ""}`, style: inkOf(s) ? ecStyle(inkOf(s)) : null,
      "aria-current": i === S.focal ? "true" : null, onclick: () => { closeDlg(d); go(i); } },
    h("span", { class: "l" }, s.label), s.sec && s.sec.list.length > 1 ? h("span", { class: "c" }, String(s.sec.list.length)) : null)));
    show(d, h("h2", { id: "nw-contents-h", class: "nw-c-ttl" }, "Contents"),
      [h("ol", { class: "nw-cl" }, rows), h("div", { class: "nw-c-foot" }, viewSwitch(), aboutBtn("nw-act"))]);
    const cur = d.body.querySelector("[aria-current='true']");
    if (cur) d.body.scrollTop = Math.max(0, cur.offsetTop - d.body.clientHeight / 2 + cur.offsetHeight / 2);
  }

  /* ================================================================ the Page: the edition as a front page
     24 Nov 2026, the owner: "devi migliorare tutto, specialmente nei markets briefing"; 29 Nov 2026: "clean", by section,
     each in its color. The reading view (reduced motion, no WebGL, or the reader's choice): the masthead with the lede and
     the sections with their counts, a sticky row of the sections (the one in view lit by an IntersectionObserver, never
     a scroll listener), then each section: its header in its color, its stories as cards (the first across the page, the
     others two by two on wide screens): the source and time, the title (it opens the story's sheet), the key figure of
     its lesson, the facts, why it matters, its companies; then the concept, the week ahead day by day and the wire. Every
     story keeps its source, time and link; a company's chip opens its card.
     1 Dec 2026, "Night Desk" (css/skin-news.css): the masthead in two columns, the lede as the statement beside "In this
     edition" (a row a section: its color, count and first headline; then the concept, the week ahead and the wire, each a
     way to its part); a card in two parts, the story (source, time, title, facts) and its reading (the key figure, why it
     matters, the companies, the way to its lesson), side by side on a section's first card. */
  const hm = (iso) => { const d = dateOf(iso); if (isNaN(d)) return ""; const p = parts(F_HM, d); return `${p.hour}:${p.minute}`; };
  const F_KEY = fmtTZ({ year: "numeric", month: "2-digit", day: "2-digit" });
  const dayKey = (iso) => { const d = dateOf(iso); if (isNaN(d)) return ""; const p = parts(F_KEY, d); return `${p.year}-${p.month}-${p.day}`; };
  const extLink = (href, ...kids) => h("a", { href, target: "_blank", rel: "noopener" }, kids, newTab());
  /* the week ahead: a row a date (its day, its time in Berlin, what, the source) */
  function weekAhead(list) {
    let last = "";
    return h("ol", { class: "bf-wk" }, list.slice().sort((a, b) => dateOf(a.when) - dateOf(b.when)).map((w) => {
      const d = dateOf(w.when), p = isNaN(d) ? null : parts(F_DAY, d), day = p ? `${p.weekday} ${p.day} ${p.month}` : "Later", same = day === last;
      last = day;
      return h("li", { class: same ? "is-same" : null }, h("p", { class: "d" }, h("b", { class: same ? "sr-only" : null }, day), w.date_only ? null : h("span", {}, hm(w.when))),
        h("p", { class: "w" }, w.what, w.source || w.url ? [" ", h("span", { class: "s" }, w.url ? extLink(w.url, w.source || host(w.url)) : w.source)] : null));
    }));
  }
  /* 22 Dec 2026: the page as a paper. Its front is the day's top story, told once; then a part a section: its name, the
     story, what it means. A story: the title, which opens its sheet; its mark, source (the link) and time; its facts as
     running text. Beside it: its lesson's key figure on the section's color, why it matters, its companies and the way to
     its lesson. */
  function meansOf(it) {
    const tks = tickersOf(it), L = lessonOf(it), F = L ? figOf(L) : null;
    return [F ? h("p", { class: "bf-fig" }, h("b", { style: `--n:${Math.max(4, String(F.value).length)}` }, String(F.value)), F.label ? h("span", {}, F.label) : null) : null,
      it.why ? h("p", { class: "bf-why" }, h("b", {}, "Why it matters."), " ", stop1(it.why)) : null,
      tks.length ? h("p", { class: "bf-co" }, tks.map((t) => companyChip(t, 22, "bf-chip"))) : null,
      L ? h("p", { class: "bf-more" }, act({ label: "What it moves and what to watch", run: () => openStory(it) })) : null].filter(Boolean);
  }
  const srcLine = (it) => h("p", { class: "bf-src" }, itemMark(it, 20), h("span", { class: "s" }, it.url ? extLink(it.url, it.source) : it.source),
    h("span", { class: "t" }, when(it.published, it.date_only)));
  const titleBtn = (it) => h("button", { type: "button", onclick: () => openStory(it) }, it.title);
  function storyRow(it, lead) {
    const side = meansOf(it);
    return h("article", { class: `bf-st${lead ? " is-lead" : ""}${side.length ? "" : " is-solo"}`, id: `nw-${it.id}`, "aria-labelledby": `nw-${it.id}-h` },
      h("div", { class: "bf-l" }, h("h3", { id: `nw-${it.id}-h`, class: "bf-h" }, titleBtn(it)), srcLine(it),
        (it.facts || []).length ? h("p", { class: "bf-f" }, it.facts.map(stop1).join(" ")) : null),
      side.length ? h("div", { class: "bf-r" }, side) : null);
  }
  const part = (id, cls, rgb, name, small, ...kids) => h("section", { class: `bf-sec${cls ? ` ${cls}` : ""}`, id, "aria-labelledby": `${id}-h`, style: rgb ? ecStyle(rgb) : null },
    h("div", { class: "bf-sec-h" }, h("h2", { id: `${id}-h`, tabindex: "-1" }, name), small ? h("p", {}, small) : null), h("div", { class: "bf-b" }, kids));
  /* a section without the front's story; the count stays the edition's */
  function sectionBlock(x, top) {
    const list = x.list.filter((it) => it !== top), n = several(x);
    if (!list.length) return null;
    return part(`nw-l-${x.id}`, "is-sec", x.rgb, x.name, n && list.length < x.list.length ? `${n}, one of them the top story` : n, list.map((it, i) => storyRow(it, i === 0)));
  }

  /* the names and figures a text states. `every`: its dates, times and places too (is a fact already told?); else only
     what tells one story from another */
  const PLAIN = new Set(("A An The At On In Of For From By To As And But Or Its It This That These Those He She They We After Before While When With "
    + "Under Over New York US USA EU CNBC Bloomberg Reuters MLex").split(" "));
  const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";
  const DATES = new RegExp(`\\b(?:${MONTHS})\\b(?:\\s+\\d{1,2}\\b)?(?:,?\\s+\\d{4})?|\\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\\b|\\b\\d{1,2}:\\d\\d\\b`, "g");
  function saidIn(text, every) {
    const t = every ? String(text || "") : String(text || "").replace(DATES, " ");
    return new Set((t.match(/[$€£¥]?\d[\d.,:]*%?|\p{Lu}[\p{L}\d&'’.-]*/gu) || []).map((x) => x.replace(/['’]s?$/, "").replace(/[.,:'’-]+$/, ""))
      .filter((x) => x && (/\d/.test(x) || !PLAIN.has(x) || (every && x.length > 4))));
  }
  /* the front's story: the one that shares the most names and figures with the lede's first sentence (a tie: the better
     ranked), else the best-ranked lesson's, else the first */
  function topStory(D) {
    const said = [...saidIn(sentences(D.lede)[0])], rank = (it) => (S.lessonAt.has(it) ? S.lessonAt.get(it) : 99);
    let best = null, most = 0;
    S.stories.forEach((it) => {
      const has = saidIn([it.title, ...(it.facts || [])].join(" ")), n = said.filter((x) => has.has(x)).length;
      if (n > most || (n && n === most && rank(it) < rank(best))) { best = it; most = n; }
    });
    return best || S.lessons.map(storyOf).find(Boolean) || S.stories[0];
  }
  /* the week ahead: the first five dates, the rest behind a button */
  function weekBlock(watch) {
    const most = matchMedia("(min-width: 700px) and (max-width: 1199px)").matches ? 6 : 5;       // six fill two columns or three
    const list = weekAhead(watch), rows = [...list.childNodes].slice(most);
    rows.forEach((r) => { r.hidden = true; });
    const more = rows.length ? h("button", { type: "button", class: "nw-link", onclick: () => {
      rows.forEach((r) => { r.hidden = false; });
      more.remove();
      rows[0].tabIndex = -1;
      rows[0].focus({ preventScroll: true });
    } }, `All ${watch.length} dates`) : null;
    return h("aside", { class: "bf-watch", "aria-labelledby": "nw-l-watch-h" }, h("h2", { id: "nw-l-watch-h" }, "The week ahead"), list, more,
      h("p", { class: "bf-tz" }, "Times in Berlin"));
  }
  /* the front: the story (its section, headline and source, the edition's lede, and a fact of its own that neither tells: a
     fifth or more of its names, figures and dates are new);
     beside it what it means and the week ahead; under it the other sections' first headlines. One column under 1200px, in
     the order it reads: the story, what it means, the rest, the week. */
  function frontBlock(D, it) {
    const x = S.secs.find((y) => y.id === it.secId), alone = x.list.length < 2, id = alone ? `nw-l-${x.id}` : "nw-front";
    const told = saidIn(`${it.title} ${D.lede || ""}`, true), fresh = (it.facts || []).filter((f) => { const own = [...saidIn(f, true)]; return own.filter((m) => !told.has(m)).length >= 0.2 * own.length; });
    const also = S.secs.filter((y) => y !== x), means = meansOf(it), watch = D.watch || [];
    const story = h("div", { class: "bf-top", id: `nw-${it.id}` }, h("p", { class: "bf-kick" }, x.name),
      h("h2", { id: `${id}-h`, class: "bf-head", tabindex: "-1" }, titleBtn(it)), srcLine(it),
      D.lede ? h("p", { class: "bf-run" }, String(D.lede)) : null, fresh.length ? h("p", { class: "bf-run" }, fresh.map(stop1).join(" ")) : null);
    const aside = means.length ? h("div", { class: "bf-means" }, means) : null;
    const rest = h("div", { class: "bf-rest" },
      S.lessons.length && D.portfolio_note ? h("p", { class: "bf-note" }, String(D.portfolio_note), " ", h("a", { href: "#/cp" }, "Open the Claude Portfolio")) : null,
      also.length ? h("ul", { class: "bf-also", "aria-label": "Also in this edition" }, also.map((y) => h("li", { style: ecStyle(y.rgb) },
        h("button", { type: "button", onclick: () => jumpTo(`nw-l-${y.id}`) }, h("b", {}, shortSec(y)), itemMark(y.list[0], 24), h("span", { class: "t" }, bare(y.list[0].title)))))) : null,
      h("p", { class: "bf-note" }, "Written each weekday night by Claude from primary sources. ", aboutBtn()));
    const week = watch.length ? weekBlock(watch) : null;
    const el = h("section", { class: `bf-front bf-w${aside || week ? "" : " is-one"}`, id, "aria-labelledby": `${id}-h`, style: ecStyle(x.rgb) });
    const wide = matchMedia("(min-width: 1200px)");
    const lay = () => el.replaceChildren(...(wide.matches ? [h("div", { class: "bf-a" }, story, rest), aside || week ? h("div", { class: "bf-c" }, aside, week) : null]
      : [story, aside, rest, week]).filter(Boolean));
    lay();
    listen(wide, "change", lay);
    return el;
  }
  /* the concept: what it is, then the worked example and the terms beside it */
  function conceptBlock(c) {
    const ex = c.example && (c.example.title || listOf(c.example.steps).length) ? c.example : null, steps = ex ? listOf(ex.steps) : [];
    const terms = (Array.isArray(c.terms) ? c.terms : []).filter((t) => t && t.term && t.means), srcs = srcsOf(c);
    return part("nw-l-concept", "is-concept", PAPER, "Concept of the day", null,
      h("div", { class: "bf-st is-lead" }, h("div", { class: "bf-l" }, h("h3", { class: "bf-h" }, c.title), listOf(c.body).map((t) => h("p", { class: "bf-f" }, t)),
        terms.length ? h("dl", { class: "bf-terms" }, terms.map((t) => h("div", {}, h("dt", {}, t.term), h("dd", {}, t.means)))) : null,
        srcs.length ? h("p", { class: "bf-src" }, "Source: ", srcs.map((y, i) => [i ? ", " : "", httpsOf(y.url) ? extLink(httpsOf(y.url), y.source || host(y.url)) : y.source])) : null),
      ex ? h("div", { class: "bf-r bf-ex" }, h("h4", {}, ex.title || "Worked example"), steps.length ? h("ol", {}, steps.map((t) => h("li", {}, t))) : null) : null));
  }
  function listView(D) {
    const wireL = D.wire || [], top = topStory(D);
    const cpt = conceptOf(D);
    const wdays = [...new Set(wireL.map((x) => (x.time || "").slice(0, 10)))].sort();
    const wire = wireL.length ? part("nw-l-wire", "is-wire", null, "The wire", `Every central bank release and S&P 500 current report (Form 8-K)${wdays.length === 1 ? ` of ${dayOf(wdays[0])}` : ""}, unedited. Each line opens its source.`,
      h("div", { class: "nw-wire-g" }, wireGroups(wireL))) : null;
    /* the sections' row: each section in its color, then the concept and the wire; a section whose only story is the front's
       leads there (the front carries its id) */
    const toc = [...S.secs.map((x) => [`nw-l-${x.id}`, x.name, x.rgb]), cpt ? ["nw-l-concept", "Concept", PAPER] : null, wire ? ["nw-l-wire", "Wire"] : null].filter(Boolean);
    const snav = toc.length > 1 ? h("nav", { class: "nw-snav", "aria-label": "Sections" }, h("ul", { class: "nw-snav-l bf-w" }, toc.map(([id, label, rgb]) => h("li", {},
      h("button", { type: "button", "data-to": id, class: rgb ? "is-sec" : null, style: rgb ? ecStyle(rgb) : null, onclick: () => jumpTo(id) }, label))))) : null;
    /* the Room / Page switch needs the WebGL probe: drawn now when this session knows the answer, else once the page is idle */
    const sw = h("div", { class: "bf-sw" });
    const fillSw = () => { if (!sw.firstChild && S.mode === "list" && glOk()) sw.append(viewSwitch()); };
    if (glKnown()) fillSw();
    else (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => { if (sw.isConnected) fillSw(); }, { timeout: 2500 });
    const ed = edition(D);
    return h("div", { class: `bf${snav ? " has-snav" : ""}` },
      h("header", { class: "bf-mast bf-w" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Markets Briefing"),
        ed ? h("p", { class: "bf-ed" }, h("span", { class: "is-long" }, ed), h("span", { class: "is-short" }, edition(D, true))) : null, sw),
      frontBlock(D, top),
      snav,
      h("div", { class: "bf-w" }, S.secs.map((x) => sectionBlock(x, top)), cpt ? conceptBlock(cpt) : null, wire, h("footer", { class: "bf-foot" }, h("p", {}, LEGAL, " ", aboutBtn()))));
  }
  /* a section from the row: scrolled to under the bars, its heading focused (no second scroll) */
  function jumpTo(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
    const t = el.querySelector("h2");
    if (t) t.focus({ preventScroll: true });
  }
  /* the row lights the section in view: the last one whose top has passed the bars */
  function spy() {
    const nav = S.el && S.el.querySelector(".nw-snav");
    if (!nav || !("IntersectionObserver" in window)) return;
    const btns = [...nav.querySelectorAll("button[data-to]")];
    const secs = btns.map((b) => document.getElementById(b.dataset.to)).filter(Boolean);
    const seen = new Map();
    const top = 48 + (nav.offsetHeight || 48) + 8;
    let last = null;
    const light = () => {
      /* only the buttons shown at this width ("Map and moves", or "Map" and "Moves") */
      const vis = secs.filter((s) => { const b = btns.find((x) => x.dataset.to === s.id); return b && b.getClientRects().length > 0; });
      let cur = null;
      vis.forEach((s) => { if (seen.get(s)) cur = cur || s; });
      if (!cur && vis.length && vis[0].getBoundingClientRect().top > top) cur = null;   // above the first section: none
      else cur = cur || (vis.includes(last) ? last : null);    // between two sections: the last one stays lit
      last = cur;
      btns.forEach((b) => { if (cur && b.dataset.to === cur.id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
      const on = cur && btns.find((b) => b.dataset.to === cur.id), row = nav.querySelector(".nw-snav-l");
      if (on && row && row.scrollWidth > row.clientWidth + 1) {        // the lit section stays in sight in a row that scrolls sideways
        const l = on.offsetLeft - 20, r = on.offsetLeft + on.offsetWidth + 20;
        if (l < row.scrollLeft || r > row.scrollLeft + row.clientWidth) row.scrollTo({ left: Math.max(0, l), behavior: still() ? "auto" : "smooth" });
      }
    };
    const io = new IntersectionObserver((en) => { en.forEach((e) => seen.set(e.target, e.isIntersecting)); light(); },
      { rootMargin: `-${top}px 0px -55% 0px`, threshold: 0 });
    secs.forEach((s) => io.observe(s));
    S.off.push(() => io.disconnect());
  }

  function startList(q) {
    S.on = true;
    spy();
    const card = q.story && document.getElementById(`nw-${q.story}`);
    if (card) {
      setTimeout(() => {
        card.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" });
        card.classList.add("is-ring");
        setTimeout(() => card.classList.remove("is-ring"), 1200);
      }, 60);
    }
  }

  /* ================================================================ the page */
  const quietPage = (cls, ...kids) => h("div", { class: `bf is-quiet${cls ? ` ${cls}` : ""}` }, h("header", { class: "bf-mast bf-w" }, kids));
  /* while the edition loads: the masthead and the shapes of the lede and the close (still under reduced motion) */
  function loadingView() {
    const bar = (cls) => h("span", { class: `nw-sk ${cls}` });
    /* the room is coming: its night, one plate's outline and the label's lines (no WebGL yet) */
    if (wantRoom() && GL_OK !== false && keep("session", GLKEY) !== "0") {
      const mode = innerWidth >= 1200 ? "desk" : innerWidth >= 700 ? "tablet" : "phone";
      return h("div", { class: "nw-room is-loading" }, h("div", { class: "nw-stage nw-skroom", "data-mode": mode },
        h("div", { class: "nw-top" }, h("div", { class: "nw-top-l" }, h("h1", { id: "nw-h1", tabindex: "-1" }, "Markets Briefing"),
          h("p", { class: "nw-edition", role: "status" }, "Loading the latest edition…"))),
        h("span", { class: "nw-skr-pl", "aria-hidden": "true" }),
        h("span", { class: "nw-skr-w", "aria-hidden": "true" }, bar("is-eye"), bar("is-l1"), bar("is-l2"), bar("is-d1"))));
    }
    return quietPage(null, h("h1", { id: "nw-h1", tabindex: "-1" }, "Markets Briefing"), h("p", { class: "bf-ed", role: "status" }, "Loading the latest edition…"));
  }
  /* no edition yet, or a failed load (then a way to try again without leaving the page) */
  function emptyView() {
    return quietPage("is-state", h("h1", { id: "nw-h1", tabindex: "-1" }, "Markets Briefing"),
      h("p", { class: "bf-ed" }, S.failed ? "This edition could not load." : "The first edition is on its way: a new one every weekday night, after the US close."),
      S.failed ? h("div", { class: "bf-sw" }, act({ label: "Try again", main: true, run: () => { if (S.el && S.params !== undefined) Pages.news.render(S.el, S.params); } })) : null);
  }
  const query = (params) => ({ story: params && params.get("story"), co: params && params.get("co") });
  /* 29 Nov 2026: the maps have a page of their own; an older link to a map here (#/news?map=spx, the Claude Portfolio's
     ?map=cp, with ?co=) lands there */
  function toMaps(params) {
    const m = params && params.get("map");
    if (!m) return false;
    const q = new URLSearchParams({ map: m });
    if (params.get("co")) q.set("co", params.get("co"));
    location.replace(`${location.pathname}${location.search}#/markets?${q}`);
    return true;
  }
  /* ?story= and ?co= open their dialogs (the card on top); then the URL is written again from what opened, so an unknown
     id leaves no trace */
  function openFromQuery(q) {
    if (q.story && S.mode === "room") { const it = S.stories.find((x) => x.id === q.story); if (it) openStory(it); }
    if (!S.on) return;
    if (q.co && hasCard(q.co)) openCompany(q.co);
    syncURL();
  }
  const escKey = (e) => { if (e.key === "Escape" && anyDialog() && !(e.target.closest && e.target.closest("dialog[open]"))) escape(e); };
  function draw(q = {}) {
    stop();
    const D = S.D;
    if (!D || D.state !== "live" || !S.stories.length) { S.el.replaceChildren(emptyView()); return; }
    S.mode = view();
    if (S.mode === "list") { S.el.replaceChildren(listView(D)); startList(q); }
    else {
      S.el.replaceChildren(roomView(D));
      startRoom(q);
      if (S.mode !== "room") return;                           // no WebGL after all: the List took over
    }
    openFromQuery(q);
    window.dispatchEvent(new Event("sv:ready"));               // the edition is on screen: the brand loader may lift
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const was = S.mode;
    const onMq = () => { if (view() !== was) draw(); };
    if (mq.addEventListener) { mq.addEventListener("change", onMq); S.off.push(() => mq.removeEventListener("change", onMq)); }
    listen(window, "keydown", escKey, true);
  }
  function rerender() {
    window.scrollTo(0, 0);
    S.url = {};
    if (/^#\/news\?/.test(location.hash)) history.replaceState(history.state, "", `${location.pathname}${location.search}#/news`);
    draw({});
    const t = document.getElementById("nw-h1");
    if (t) t.focus({ preventScroll: true });
  }

  /* ================================================================ the kit Market Maps borrows (markets.js)
     The two pages share the words and numbers, the logo tiles, the dialogs and a company's card, and one state S: one page
     at a time owns it (the router leaves one before it renders the other). load(): the edition and the logos' index, and
     Inter if it comes within 300ms (onFonts when it comes later). mount(): the page's element, edition and hooks. */
  async function load(onFonts) {
    const [dg, lg] = await Promise.allSettled([api("/api/news/digest"), fetch("logos/index.json").then((r) => (r.ok ? r.json() : []))]);
    let fontsIn = false;
    try {
      await Promise.race([Promise.all(['700 16px "Instrument Sans"', '600 16px "Instrument Sans"', '500 16px "Instrument Sans"'].map((f) => document.fonts.load(f))).then(() => { fontsIn = true; }),
        new Promise((r) => setTimeout(r, 300))]);
    } catch (_) { /* the fallback font measures close enough */ }
    if (!fontsIn && onFonts && document.fonts && document.fonts.ready) document.fonts.ready.then(onFonts);
    LOGOS = new Set(lg.status === "fulfilled" && Array.isArray(lg.value) ? lg.value : []);
    return { D: dg.status === "fulfilled" ? dg.value : null, failed: dg.status !== "fulfilled" };
  }
  function adopt(D) {
    S.D = D;
    S.stories = D ? flatten(D) : [];
    S.lessons = D ? lessonsOf(D) : [];
    S.lessonAt = standOn(S.stories, S.lessons);
    S.stops = D && D.state === "live" && S.stories.length ? buildStops(D) : [];
  }
  function mount(route, el, D, hooks) {
    stop();
    S.route = route;
    S.el = el;
    adopt(D);
    S.mode = route;
    S.hooks = hooks || {};
    S.on = true;
    listen(window, "keydown", escKey, true);
  }
  function unmount() { stop(); S.el = null; }

  Pages.news = {
    title: "Markets Briefing",
    async render(el, params) {
      if (toMaps(params)) return;
      stop();
      S.route = "news";
      S.el = el;
      S.params = params || null;
      el.replaceChildren(loadingView());
      const got = await load(() => { if (S.el === el && el.isConnected) fontsArrived(); });
      if (!el.isConnected || Router.current !== "news" || S.el !== el) return;
      S.failed = got.failed;
      adopt(got.D);
      /* the same pattern as the Claude Portfolio's title ("Claude Portfolio · by <author>", publish.py) */
      const who = (document.querySelector('meta[name="author"]') || {}).content;
      document.title = who ? `Markets Briefing · by ${who}` : "Markets Briefing";
      draw(query(params));
    },
    update(params) {
      if (toMaps(params)) return true;
      if (!S.D || !S.mode) return true;
      const q = query(params);
      if (q.story && S.mode === "room") { const it = S.stories.find((x) => x.id === q.story); if (it && stopOfStory(it) >= 0) go(stopOfStory(it)); }
      if (q.story && S.mode === "list") startList(q);
      openFromQuery(q);
      return true;
    },
    leave() {
      stop();
      S.el = null;
    },
  };

  window.SVKit = Object.freeze({
    S, load, mount, unmount, listen, still, narrow, keep, clamp, ok, LEGAL, when, dayOf, dayNum, weekday, edition, dateOf, parts, F_LONG,
    pct, toneOf, money, plural, cap1, host, cleanName, nameOf, rowOf, mapOf, boardOf, mapKeys, hasCard, moverOf, sized, tile, hasLogo,
    SOFT_MONO, textW, act, extLink, newTab, surface, show, closeDlg, eyebrow, anyDialog, syncURL, openCompany,
  });
})();
