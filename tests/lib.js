// Shared helpers for the page's browser tests: Playwright driving Chromium against the repository, served locally.
// Nothing is written to the repository. See README.md, "Testing".
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const CHAPTERS = ["home", "studio", "platformkit", "mobile", "infrastructure", "ai", "contact"];

// Playwright from the project or, failing that, from the global modules (npm install -g playwright).
function playwright() {
  try { return require("playwright"); }
  catch { return require(path.join(execFileSync("npm", ["root", "-g"]).toString().trim(), "playwright")); }
}

// Arguments: names of tests to run (comma- or space-separated; none means all), --ref <git ref> to test that
// version's index.html instead of the working tree's (so a test can be shown to fail before a fix), --url <base> to
// test a deployed site instead.
function args(argv = process.argv.slice(2)) {
  const o = { only: [], ref: null, url: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--ref") o.ref = argv[++i];
    else if (argv[i] === "--url") o.url = argv[++i].replace(/\/$/, "");
    else o.only.push(...argv[i].split(",").filter(Boolean));
  }
  o.run = name => !o.only.length || o.only.includes(name);
  return o;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".txt": "text/plain; charset=utf-8" };

// Serves the repository on 127.0.0.1, on a free port. With a git ref, index.html is that ref's; the rest (fonts, GSAP)
// is the working tree's.
function serve(ref) {
  const index = ref ? execFileSync("git", ["-C", ROOT, "show", `${ref}:index.html`]) : null;
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (p.endsWith("/")) p += "index.html";
    if (index && p === "/index.html") { res.writeHead(200, { "content-type": TYPES[".html"] }); return res.end(index); }
    const f = path.join(ROOT, path.normalize(p));
    if (!f.startsWith(ROOT + path.sep) || f.includes(`${path.sep}.git`) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

// Chromium: $CHROMIUM, else /usr/bin/chromium if present, else Playwright's own. The browser gets no DISPLAY: with an X
// display set, headless screenshots can hang.
function browser() {
  const env = { ...process.env }; delete env.DISPLAY;
  const exe = process.env.CHROMIUM || (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  return playwright().chromium.launch({ executablePath: exe, env });
}

// Runs a suite: serves the page (or uses --url), opens the browser, reports each test as it ends, exits 1 on a failure.
async function suite(name, body) {
  const o = args(), srv = o.url ? { base: o.url, close() {} } : await serve(o.ref), br = await browser();
  let passed = 0, failed = 0;
  const ok = (test, pass, info = "") => { pass ? passed++ : failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${test}${info ? `  (${info})` : ""}`); };
  console.log(`${name}: ${o.url || "local"}${o.ref ? ` at ${o.ref}` : ""}`);
  // a group that throws fails on its own; the others still run
  const group = async (g, fn) => { if (!o.run(g)) return; try { await fn(); } catch (e) { failed++; console.log(`FAIL  ${g} stopped: ${e.message.split("\n")[0]}`); } };
  try { await body({ br, base: srv.base, ok, run: o.run, only: o.only, group }); }
  catch (e) { failed++; console.log(`FAIL  ${name} stopped: ${e.message.split("\n")[0]}`); }
  finally { await br.close(); srv.close(); }
  console.log(`${name}: ${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

// Contexts: a phone (touch, mobile viewport) or a desktop window, at a browser page size.
const phone = (w, h, extra = {}) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, ...extra });
const desktop = (w, h, extra = {}) => ({ viewport: { width: w, height: h }, ...extra });

// Text at a larger size, as a phone's text-size setting gives: chapters then really are taller than their place.
const bigText = (ctx, pct = 170) => ctx.addInitScript(p => addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("style"); s.textContent = `html { font-size: ${p}% !important; }`; document.head.append(s);
}), pct);

// Real touch input (the page listens for touchstart/touchmove/touchend), through the DevTools protocol.
async function finger(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  return (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
}
// A slow drag: from (x, y) by dy pixels (negative is up), a few pixels a frame, and the finger lifted.
async function slowDrag(touch, page, x, y, dy, step = 3) {
  await touch("touchStart", [[x, y]]);
  for (let d = step; d <= Math.abs(dy); d += step) { await touch("touchMove", [[x, y + Math.sign(dy) * d]]); await page.waitForTimeout(16); }
  await touch("touchEnd", []);
}

const shown = page => page.evaluate(() => document.querySelector(".chapter.on").id);
const go = async (page, id, wait = 2700) => { await page.evaluate(h => { location.hash = h; }, id); await page.waitForTimeout(wait); };

// The chapters shown, in order, while something happens: a return to the one before last is a flip back.
const watch = page => page.evaluate(() => {
  window.__seq = []; const loop = () => { const id = document.querySelector(".chapter.on").id; if (window.__seq[window.__seq.length - 1] !== id) window.__seq.push(id); window.__raf = requestAnimationFrame(loop); }; loop();
});
const watched = page => page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__seq; });
const flipped = seq => seq.some((s, i) => i > 1 && s === seq[i - 2]);

// The figures at rest (reduced motion, each chapter loaded directly), to tell a figure from a film left between two.
async function figures(br, base, w, h, big = false) {
  const ctx = await br.newContext({ ...phone(w, h), reducedMotion: "reduce" }); if (big) await bigText(ctx);
  const page = await ctx.newPage(), refs = {};
  for (const id of CHAPTERS) { await page.goto(`${base}/#${id}`, { waitUntil: "load" }); await page.waitForTimeout(700); refs[id] = (await page.locator(".art").screenshot()).toString("base64"); }
  await ctx.close(); return refs;
}
// Pixels that differ by more than `by` (default 24) in a channel. The same figure reached from the other side differs by a
// few anti-aliased edge pixels; a film caught between two figures, by thousands.
const differ = (page, a, b, by = 24) => page.evaluate(async ([a, b, by]) => {
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = "data:image/png;base64," + s; });
  const [x, y] = await Promise.all([load(a), load(b)]); if (x.width !== y.width || x.height !== y.height) return 1e9;
  const px = i => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const d1 = px(x), d2 = px(y); let n = 0;
  for (let k = 0; k < d1.length; k += 4) if (Math.abs(d1[k] - d2[k]) > by || Math.abs(d1[k + 1] - d2[k + 1]) > by || Math.abs(d1[k + 2] - d2[k + 2]) > by) n++;
  return n;
}, [a, b, by]);
// Which figure the film rests on, or "between".
async function figure(page, refs) {
  const a = (await page.locator(".art").screenshot()).toString("base64");
  for (const id of CHAPTERS) if (await differ(page, refs[id], a) < 300) return id;
  return "between";
}

module.exports = { ROOT, CHAPTERS, args, serve, browser, suite, phone, desktop, bigText, finger, slowDrag, shown, go, watch, watched, flipped, figures, differ, figure };
