// Desktop against a baseline: every chapter at three window sizes, with reduced motion (each chapter at rest),
// compared pixel by pixel with the same page at a git ref. For changes meant for phones only: desktop should not move.
// A failure is a report, not necessarily a bug: if the change was meant for desktop, look at what moved.
// Run: node tests/visual.js [--against <git ref>, default origin/main] [--ref <git ref> to test instead of the working tree]
"use strict";
const { suite, serve, desktop, CHAPTERS, differ } = require("./lib");

const argv = process.argv.slice(2), at = argv.indexOf("--against"), against = at >= 0 ? argv[at + 1] : "origin/main";
if (!against || against.startsWith("--")) { console.error("--against needs a git ref"); process.exit(2); }
if (at >= 0) argv.splice(at, 2); process.argv.splice(2, Infinity, ...argv);

suite(`visual (against ${against})`, async ({ br, base, ok }) => {
  const baseline = await serve(against);
  try {
    for (const [w, h] of [[1024, 768], [1280, 720], [1440, 900]]) {
      const shots = {};
      for (const [name, url] of [["now", base], ["then", baseline.base]]) {
        const ctx = await br.newContext(desktop(w, h, { reducedMotion: "reduce" })), page = await ctx.newPage(); shots[name] = [];
        for (const id of CHAPTERS) { await page.goto(`${url}/#${id}`, { waitUntil: "load" }); await page.waitForTimeout(900); shots[name].push((await page.screenshot()).toString("base64")); }
        await ctx.close();
      }
      const ctx = await br.newContext(desktop(320, 200)), page = await ctx.newPage(), moved = [];
      for (const [i, id] of CHAPTERS.entries()) { const n = await differ(page, shots.then[i], shots.now[i], 8); if (n > 20) moved.push(`${id}: ${n} px`); }
      ok(`${w}x${h}: every chapter as at ${against}`, !moved.length, moved.join(", ")); await ctx.close();
    }
  } finally { baseline.close(); }
});
