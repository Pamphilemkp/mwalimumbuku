// Shared by the responsive and public-page specs.
export const VIEWPORTS = [
  { name: "phone-320", width: 320, height: 568, mobile: true },
  { name: "phone-360", width: 360, height: 740, mobile: true },
  { name: "phone-390", width: 390, height: 844, mobile: true },
  { name: "phone-430", width: 430, height: 932, mobile: true },
  { name: "phone-landscape-844", width: 844, height: 390, mobile: true },
  { name: "tablet-600", width: 600, height: 960, mobile: true },
  { name: "tablet-768", width: 768, height: 1024, mobile: true },
  { name: "tablet-landscape-1024", width: 1024, height: 768, mobile: true },
  { name: "desktop-1280", width: 1280, height: 800, mobile: false },
];


export const MEASURE = () => {
  const vw = window.innerWidth;
  const inInert = (el) => !!el.closest("[inert]") || (!!el.closest("details:not([open])") && !el.closest("summary"));
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !inInert(el);
  };
  const offenders = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right <= vw + 1 && r.left >= -1) continue;
    let p = el.parentElement;
    let contained = false;
    while (p && p !== document.body) {
      const o = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(o.overflowX)) {
        const pr = p.getBoundingClientRect();
        if (pr.right <= vw + 1 && pr.left >= -1) { contained = true; break; }
      }
      p = p.parentElement;
    }
    if (!contained) offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} [${Math.round(r.left)},${Math.round(r.right)}]`);
  }
  const targets = [];
  const sel = "button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=switch], [role=checkbox], [role=combobox]";
  for (const el of document.querySelectorAll(sel)) {
    if (!visible(el)) continue;
    if (el.classList.contains("sr-only") || el.closest(".sr-only") || el.closest("[aria-hidden=true]")) continue;
    const r = el.getBoundingClientRect();
    if (r.top > innerHeight * 6) continue;
    // Inline links inside running text are exempt (WCAG 2.5.8); standalone links and controls are not.
    const inlineLink = el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement && getComputedStyle(el.parentElement).display !== "flex" && getComputedStyle(el.parentElement).display !== "grid";
    const small = Math.min(r.width, r.height) < 43 && !inlineLink;
    if (small) targets.push({ tag: el.tagName.toLowerCase(), text: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height), shell: !!el.closest("[data-shell]") });
  }
  // Basic accessibility checks: every control has a name, every field a label, every image alt text.
  const labelFor = (el) => (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest("label");
  const nameOf = (el) => (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || el.textContent || "").trim() || el.querySelector("img[alt]:not([alt=''])") || labelFor(el);
  const a11y = [];
  for (const el of document.querySelectorAll("button, a[href], [role=button], [role=tab]")) {
    if (!visible(el) || el.closest(".sr-only")) continue;
    if (!nameOf(el)) a11y.push(`${el.tagName.toLowerCase()} without an accessible name: ${String(el.className).slice(0, 40)}`);
  }
  for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea")) {
    // Radix renders a hidden native <select> that assistive technology skips (aria-hidden).
    if (!visible(el) || el.closest("[aria-hidden=true]")) continue;
    const labelled = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest("label") || el.getAttribute("placeholder");
    if (!labelled) a11y.push(`${el.tagName.toLowerCase()} without a label: ${el.getAttribute("name") || el.className.slice(0, 30)}`);
  }
  for (const el of document.querySelectorAll("img")) {
    if (visible(el) && !el.hasAttribute("alt")) a11y.push("img without alt");
  }
  if (!document.documentElement.lang) a11y.push("html has no lang attribute");
  const h1 = document.querySelectorAll("h1").length;
  if (h1 === 0 && !document.querySelector("main h2, main h3")) a11y.push("no heading in the page");
  const bottomNav = document.querySelector("[data-bottom-nav]");
  const main = document.querySelector("main");
  // The floating support button must never sit on top of the navigation bar.
  let fabOverlapsNav = false;
  const fab = document.querySelector('button[aria-label="Contactez-nous"]');
  if (bottomNav && fab && visible(bottomNav) && visible(fab)) {
    const a = bottomNav.getBoundingClientRect();
    const b = fab.getBoundingClientRect();
    fabOverlapsNav = !(b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom);
  }
  let hiddenBehindNav = false;
  if (bottomNav && main) {
    const nb = bottomNav.getBoundingClientRect();
    const pb = parseFloat(getComputedStyle(main).paddingBottom);
    hiddenBehindNav = pb < nb.height - 1;
  }
  const smallText = [...document.querySelectorAll("main *")].filter((el) => visible(el) && el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 11).length;
  return {
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    offenders: offenders.slice(0, 6), offenderCount: offenders.length,
    smallTargets: targets, hiddenBehindNav, fabOverlapsNav, smallText,
    hasNav: !!document.querySelector("nav, [data-bottom-nav]"),
    a11y: a11y.slice(0, 8), a11yCount: a11y.length,
  };
};

