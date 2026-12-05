// Every chapter fits its place at every size: no text taller than its place (it would scroll under the fade), nothing
// over the chapter names, no sideways page scroll, no script error. Sizes are the page sizes a browser leaves (a phone's
// bars take height), a few with the notch's safe-area insets emulated.
// Run: node tests/fit.js [WxH,...] [--ref <git ref>] [--url <base>]
"use strict";
const { suite, phone, desktop, CHAPTERS, go, open } = require("./lib");

const SIZES = [
  // [label, width, height, touch, safe-area insets left/right/bottom]
  ["iPhone SE in Safari", 375, 548, true],
  ["iPhone 12-15 in Safari", 390, 664, true],
  ["iPhone Pro Max in Safari", 430, 740, true],
  ["Android in Chrome", 360, 640, true],
  ["oldest small iPhone", 320, 568, true],
  ["phone split screen", 412, 380, true],
  ["iPhone SE sideways", 667, 320, true],
  ["Android sideways", 780, 280, true],
  ["iPhone sideways, notch", 844, 340, true, [47, 47, 21]],
  ["Pro Max sideways, notch", 932, 380, true, [59, 59, 21]],
  ["tablet upright", 768, 1024, true],
  ["iPad Pro upright", 1024, 1366, true],
  ["square window", 800, 800, false],
  ["small laptop", 1280, 720, false],
  ["desktop", 1440, 900, false],
];

suite("fit", async ({ br, base, ok, only, declare }) => {
  for (const [label, w, h, touch, insets] of SIZES) {
    declare(`${w}x${h}`); if (only.length && !only.includes(`${w}x${h}`)) continue;
    const ctx = await br.newContext(touch ? phone(w, h) : desktop(w, h)), page = await ctx.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    if (insets) { const [left, right, bottom] = insets; await (await ctx.newCDPSession(page)).send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, left, right, bottom } }); }
    try { await open(page, base + "/"); } catch (e) { ok(`${w}x${h} ${label}: every chapter fits`, false, e.message.split("\n")[0]); await ctx.close(); continue; }
    const bad = [];
    try { for (const [i, id] of CHAPTERS.entries()) {
      if (i) await go(page, "#" + id);
      const r = await page.evaluate(() => {
        const ch = document.querySelector(".chapter.on"), steps = document.querySelector(".steps").getBoundingClientRect(), art = document.querySelector(".art").getBoundingClientRect();
        const cr = ch.getBoundingClientRect(), last = Math.max(...[...ch.children].map(k => k.getBoundingClientRect().bottom));
        const oneColumn = getComputedStyle(document.querySelector(".stage")).gridTemplateColumns.split(" ").length === 1;
        const rows = new Set([...document.querySelectorAll(".steps > [data-go]")].map(a => a.offsetTop)).size;
        return { id: ch.id, rows, over: ch.scrollHeight - ch.clientHeight, onNames: Math.round(Math.min(cr.bottom, last) - steps.top),
          artOver: Math.round(oneColumn ? art.bottom - cr.top : Math.min(art.bottom, steps.bottom) - steps.top) };
      });
      if (r.id !== id) bad.push(`${id}: not reached (${r.id})`);
      if (r.over > 0) bad.push(`${id}: text ${r.over}px taller than its place`);
      if (r.onNames > 0) bad.push(`${id}: text ${r.onNames}px over the chapter names`);
      if (r.artOver > 0) bad.push(`${id}: figure overlaps ${r.artOver}px`);
      if (r.rows > 1 && i === 0) bad.push(`the chapter numbers take ${r.rows} lines`);
    } } catch (e) { bad.push(e.message.split("\n")[0]); }
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (sideways > 0) bad.push(`page scrolls sideways by ${sideways}px`);
    if (errors.length) bad.push(`script errors: ${errors.join("; ")}`);
    ok(`${w}x${h} ${label}: every chapter fits`, !bad.length, bad.join("; "));
    await ctx.close();
  }
});
