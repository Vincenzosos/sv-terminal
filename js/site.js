"use strict";
/* The site's shell, shared by every page (1 Dec 2026, the owner: "migliora di tanto il sito ... il design di tutto il
   sito"). Two parts of the bar that index.html leaves empty:
     the tape     one quiet line under the site bar with the last close of every figure on the markets board
                  (/api/news/digest "board", the same figures as Market Maps' "The close"): honest labels (a fund's move
                  reads "ETF"), the day they share, a figure of another day says its own, one more than three weekdays
                  old is left out. It moves slowly when it does not fit (never under reduced motion, where it scrolls by
                  hand) and stops under the pointer or the keyboard's focus. It is one link to Market Maps' "The close".
     the byline   "by <author>" at the right of the bar on Markets Briefing and Market Maps (the Claude Portfolio says
                  it under its question): publish.py's meta author and link rel=author on the public site, AUTHOR in
                  the local app (the same as cp.js AUTHOR; keep the two in step).
   Nodes are built with h() only. Styles: css/skin.css. */
(function () {
  const AUTHOR = { name: "Vincenzo Silvestri", url: "https://www.linkedin.com/in/vincenzopiosilvestri" };
  const ok = (x) => x != null && Number.isFinite(x);
  const MINUS = "−";
  const signed = (x, d) => `${x > 0 ? "+" : x < 0 ? MINUS : ""}${Math.abs(x).toFixed(d)}`;
  const tone = (x) => (!ok(x) || Math.abs(x) < 5e-5 ? "" : x > 0 ? "up" : "down");
  const dateOf = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
  const F_DAY = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
  const dayOf = (iso) => { const d = dateOf(iso); return isNaN(d) ? "" : F_DAY.format(d).replace(",", ""); };
  /* short names for one line; a fund's move still reads "ETF" (the board's own words otherwise) */
  const SHORT = { us10y: "US 10-year yield", brent: "Brent", eurusd: "EUR/USD" };
  const labelOf = (b) => SHORT[b.key] || `${b.label}${/ETF/.test(b.what || "") && !/ETF/.test(b.label) ? " ETF" : ""}`;
  /* the day most figures share */
  function commonOf(items) {
    const n = new Map();
    items.forEach((b) => { if (b.as_of) n.set(b.as_of, (n.get(b.as_of) || 0) + 1); });
    return [...n.entries()].sort((a, b) => b[1] - a[1] || (b[0] > a[0] ? 1 : -1)).map((x) => x[0])[0] || "";
  }
  function bdays(from, to) {
    let d = dateOf(from), n = 0;
    const e = dateOf(to);
    if (isNaN(d) || isNaN(e)) return 0;
    while (d < e && n < 40) { d = new Date(d.getTime() + 864e5); if (d.getUTCDay() % 6 !== 0) n += 1; }
    return n;
  }
  function figures(b) {
    const bp = ok(b.change_bp);
    const chg = bp ? `${signed(b.change_bp, 0)} bp` : ok(b.change) ? `${signed(b.change * 100, 2)}%` : null;
    let level = null;
    if (b.show_last && ok(b.last)) level = b.unit === "%" ? `${b.last.toFixed(2)}%` : b.unit === "$" ? `$${b.last.toFixed(2)}` : b.last.toFixed(4);
    return { chg, level, tone: tone(bp ? b.change_bp : b.change) };
  }
  function item(b, common) {
    const f = figures(b);
    if (!f.chg && !f.level) return null;
    const other = b.as_of && common && b.as_of !== common;
    return h("li", { class: `site-tape-i${other ? " is-late" : ""}` },
      h("span", { class: "k" }, labelOf(b)),
      f.level ? h("span", { class: "lv" }, f.level) : null,
      f.chg ? h("span", { class: `c ${f.tone}`.trim() }, f.chg) : null,
      other ? h("span", { class: "d" }, dayOf(b.as_of)) : null);
  }
  function words(b, common) {                            // the same line for a screen reader
    const f = figures(b);
    return `${labelOf(b)} ${[f.level, f.chg].filter(Boolean).join(" ")}${b.as_of && common && b.as_of !== common ? ` (${dayOf(b.as_of)})` : ""}`;
  }

  let DONE = false;
  async function tape() {
    const el = document.getElementById("site-tape");
    if (!el || DONE) return;
    DONE = true;
    let board = [];
    try { board = ((await api("/api/news/digest")) || {}).board || []; } catch (_) { board = []; }
    const common = commonOf(board);
    const shown = board.filter((b) => !b.as_of || !common || bdays(b.as_of, common) <= 3);
    const items = () => shown.map((b) => item(b, common)).filter(Boolean);
    if (!common || items().length < 3) {                               // no board in this snapshot: the line is given back
      DONE = false; el.hidden = true;
      document.documentElement.classList.remove("has-tape");
      window.dispatchEvent(new Event("resize"));
      return;
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const track = h("div", { class: "site-tape-t" }, h("ul", { class: "site-tape-l" }, items()),
      still ? null : h("ul", { class: "site-tape-l", "aria-hidden": "true" }, items()));
    el.replaceChildren(h("a", { class: "site-tape-a", href: "#/markets",
      "aria-label": `The close, ${dayOf(common)}: ${shown.map((b) => words(b, common)).join("; ")}. Open Market Maps` },
    h("span", { class: "site-tape-h", "aria-hidden": "true" }, h("i", {}), h("b", {}, "Close"), h("span", { class: "wd" }, ` ${dayOf(common).split(" ")[0]}`), ` ${dayOf(common).split(" ").slice(1).join(" ")}`),
    h("span", { class: "site-tape-w", "aria-hidden": "true" }, track)));
    el.hidden = false;
    document.documentElement.classList.add("has-tape");
    window.dispatchEvent(new Event("resize"));           // the room measures its stage again (it starts under the tape)
    /* it moves only when the figures do not fit; the speed is the same at every width (about 26px a second) */
    const fit = () => {
      const one = track.firstElementChild, w = el.querySelector(".site-tape-w");
      if (!one || !w) return;
      w.style.maxWidth = "";
      w.style.removeProperty("--tape-fade");
      const over = !still && one.scrollWidth > w.clientWidth + 2;
      el.classList.toggle("is-run", over);
      track.style.setProperty("--tape-s", `${Math.max(30, Math.round(one.scrollWidth / 26))}s`);
      /* standing still (reduced motion) it ends after a whole figure, never in the middle of one: the window closes where
         the next figure would start and fades over the gap between the two (the rest by hand, or on Market Maps) */
      if (still && one.scrollWidth > w.clientWidth + 2) {
        const x0 = one.getBoundingClientRect().left, pad = parseFloat(getComputedStyle(one.firstElementChild).paddingRight) || 0;
        let end = 0;
        for (const li of one.children) { const r = li.getBoundingClientRect().right - x0; if (r + pad > w.clientWidth) break; end = r; }
        if (end) { w.style.maxWidth = `${Math.ceil(end + pad)}px`; w.style.setProperty("--tape-fade", `${2 * pad}px`); }
      }
    };
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit).catch(() => {});
    window.addEventListener("resize", fit, { passive: true });
    /* the room hides the tape on a phone (skin.css): it measures itself again when it comes back */
    if (window.ResizeObserver) new ResizeObserver(fit).observe(el);
  }

  function byline() {
    const el = document.getElementById("site-by");
    if (!el) return;
    const meta = document.querySelector('meta[name="author"]');
    const link = document.querySelector('link[rel="author"]');
    const who = meta ? { name: meta.content || null, url: link && /^https:\/\//.test(link.href) ? link.href : null } : AUTHOR;
    if (!who.name) return;
    el.replaceChildren(h("span", { class: "k" }, "by "), who.url
      ? h("a", { href: who.url, rel: "author noopener", target: "_blank" }, who.name, h("span", { class: "sr-only" }, " (opens in a new tab)"))
      : h("span", {}, who.name));
    el.hidden = false;
  }

  /* the tape's line is kept from the first paint (empty until its figures arrive), so nothing under it shifts later */
  const line = document.getElementById("site-tape");
  if (line) { line.hidden = false; document.documentElement.classList.add("has-tape"); }

  /* after the page's own first render, so the tape never delays it (the digest is then in the browser's cache on
     Markets Briefing and Market Maps) */
  let started = false;
  const start = () => { if (started) return; started = true; byline(); tape(); };
  window.addEventListener("sv:ready", () => setTimeout(start, 120), { once: true });
  window.addEventListener("load", () => setTimeout(start, 900), { once: true });
  if (document.readyState === "complete") setTimeout(start, 900);
})();
