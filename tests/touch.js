// The film under a finger: drags, taps and swipes on a phone always end on a figure, on the chapter they meant.
// Groups: drags reading backward glides deeplink gestures mail reduced.
// Run: node tests/touch.js [group ...] [--ref <git ref>] [--url <base>]
"use strict";
const { suite, phone, desktop, bigText, finger, slowDrag, shown, go, watch, watched, flipped, figures, figure, CHAPTERS, open } = require("./lib");

// Clicks on mail links, after every handler has run: "held" (default prevented) or "opened".
const mailSpy = () => document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest('a[href^="mailto:"]');
  if (a) setTimeout(() => { (window.__mail = window.__mail || []).push(e.defaultPrevented ? "held" : "opened"); }, 0);
}, true);

// a thumb's arc around its base, at 390×664: points on a circle (r 336) about a pivot 86 px below a bottom corner
const arc = (px, a0, a1) => { const pts = [], n = Math.round(Math.abs(a1 - a0)); for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push([px + 336 * Math.cos(a), 750 + 336 * Math.sin(a)]); } return pts; };
const ARCS = [   // [label, pivot x, from°, to°, from studio]
  ["right thumb, to the right (starts 53° up)", 390, 216.5, 259.7, "home"], ["right thumb, to the left", 390, 259.7, 216.5, "platformkit"],
  ["left thumb, to the left (starts 53° up)", 0, 323.5, 280.3, "platformkit"], ["left thumb, to the right", 0, 280.3, 323.5, "home"]];
const stroke = async (touch, page, pts) => { await touch("touchStart", [pts[0]]); for (const q of pts.slice(1)) { await touch("touchMove", [q]); await page.waitForTimeout(16); } await touch("touchEnd", []); };

suite("touch", async ({ br, base, ok, group }) => {
  // A slow drag that starts on a chapter's text used to flip back at the halfway point, and one let go just past it left
  // the film between two figures (the text-scroll test counted lines still sliding in).
  await group("drags", async () => {
    const refs = await figures(br, base, 375, 548), ctx = await br.newContext(phone(375, 548)), page = await ctx.newPage(), touch = await finger(ctx, page), bad = [];
    for (const frac of [0.8, 0.62]) for (let k = 0; k < 6; k++) {
      await open(page, `${base}/${k ? "#" + CHAPTERS[k] : ""}`);
      const [x, y] = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [Math.round(b.left + 30), Math.round(b.top + b.height / 2)]; });
      await watch(page); await slowDrag(touch, page, x, y, -Math.round(548 * 0.45 * frac)); await page.waitForTimeout(2500);
      const seq = await watched(page), on = await shown(page), fig = await figure(page, refs);
      if (on !== CHAPTERS[k + 1] || fig !== on || flipped(seq)) bad.push(`${frac} of a chapter from ${CHAPTERS[k]}: on ${on}, figure ${fig}${flipped(seq) ? ", flipped " + seq.join(">") : ""}`);
    }
    ok("slow drags on the text, from each chapter: the next figure, no flip back (375x548)", !bad.length, bad.join("; "));
    await ctx.close();
  });
  // With larger text every chapter is taller than its place: one swipe reads to the end of the text (the film stays),
  // the next moves on, and never flips back when the next chapter is also taller than its place.
  await group("reading", async () => {
    const refs = await figures(br, base, 360, 640, true), ctx = await br.newContext(phone(360, 640)); await bigText(ctx);
    const page = await ctx.newPage(), touch = await finger(ctx, page), bad = [];
    for (let k = 0; k < 6; k++) {
      await open(page, `${base}/#${CHAPTERS[k]}`);
      const [x, y, over] = await page.evaluate(() => { const c = document.querySelector(".chapter.on"), r = c.getBoundingClientRect(); return [r.left + 30, Math.round(r.bottom - 40), c.scrollHeight - c.clientHeight]; });
      await slowDrag(touch, page, x, y, -Math.min(over + 30, y - 30), 6); await page.waitForTimeout(900);
      await page.evaluate(() => { const c = document.querySelector(".chapter.on"); c.scrollTop = c.scrollHeight; }); await page.waitForTimeout(300);
      const still = await shown(page);
      await watch(page); await slowDrag(touch, page, x, y, -Math.round(640 * 0.45 * 0.8)); await page.waitForTimeout(2600);
      const seq = await watched(page), on = await shown(page), fig = await figure(page, refs);
      if (over <= 0) bad.push(`${CHAPTERS[k]} not taller than its place`);
      if (still !== CHAPTERS[k] || on !== CHAPTERS[k + 1] || fig !== on || flipped(seq)) bad.push(`${CHAPTERS[k]}: reading left it on ${still}, then on ${on}, figure ${fig}${flipped(seq) ? ", flipped " + seq.join(">") : ""}`);
    }
    ok("text at 170%: a swipe reads to the end, the next moves on, no flip back (360x640)", !bad.length, bad.join("; "));
    await ctx.close();
  });
  await group("backward", async () => {
    const refs = await figures(br, base, 390, 664), ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page), bad = [];
    for (let k = 6; k >= 1; k--) {
      await open(page, `${base}/#${CHAPTERS[k]}`);
      const [x, y] = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.left + 20, b.top + 6]; });
      await watch(page); await slowDrag(touch, page, x, y, Math.round(664 * 0.45 * 0.62)); await page.waitForTimeout(2500);
      const seq = await watched(page), on = await shown(page), fig = await figure(page, refs);
      if (on !== CHAPTERS[k - 1] || fig !== on || flipped(seq)) bad.push(`from ${CHAPTERS[k]}: on ${on}, figure ${fig}`);
    }
    ok("slow drags down on the text: the previous figure", !bad.length, bad.join("; "));
    await ctx.close();
  });
  await group("glides", async () => {
    const refs = await figures(br, base, 390, 664), dev = phone(390, 664);
    { // a tap during a glide lets it carry on
      const ctx = await br.newContext(dev), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/"); await go(page, "#mobile", 450);
      await touch("touchStart", [[370, 600]]); await page.waitForTimeout(120); await touch("touchEnd", []); await page.waitForTimeout(4000);
      const on = await shown(page), fig = await figure(page, refs); ok("a tap during a glide: it carries on", on === "mobile" && fig === "mobile", `on ${on}, figure ${fig}`); await ctx.close();
    }
    { // a tap on the figure during a glide steps on from where the glide was heading
      const ctx = await br.newContext(dev), page = await ctx.newPage();
      await open(page, base + "/"); await go(page, "#mobile", 500);
      const b = await page.locator(".art").boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(4500);
      const on = await shown(page); ok("a tap on the figure mid-glide: one past the destination", on === "infrastructure", "gliding to mobile, tapped → " + on); await ctx.close();
    }
    { // a drag that starts mid-glide and comes back to where it began still ends on a figure
      const ctx = await br.newContext(dev), page = await ctx.newPage(), touch = await finger(ctx, page), got = [];
      for (const across of [false, true]) for (const wait of [300, 600, 900]) {
        await open(page, base + "/"); await go(page, "#platformkit", wait);
        await touch("touchStart", [[370, 600]]);
        for (const d of [10, 20, 30, 20, 10, 0]) { await touch("touchMove", [across ? [370 - d, 600] : [370, 600 - d]]); await page.waitForTimeout(16); }
        await touch("touchEnd", []); await page.waitForTimeout(3500); got.push(`${across ? "across" : "up"} ${wait} ms: ${await figure(page, refs)}`);
      }
      ok("a drag from mid-glide, out and back, up or across: the glide carries on to its figure", got.every(g => g.endsWith("platformkit")), got.join("; ")); await ctx.close();
    }
    { // a drag out 40 px and back to within 2 px, from rest, rests on its figure
      const ctx = await br.newContext(dev), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio");
      await touch("touchStart", [[370, 500]]); for (const y of [490, 480, 470, 460, 470, 480, 490, 498]) { await touch("touchMove", [[370, y]]); await page.waitForTimeout(16); }
      await touch("touchEnd", []); await page.waitForTimeout(2000);
      const fig = await figure(page, refs); ok("a drag out 40 px and back: rests on its figure", fig === "studio", "figure " + fig); await ctx.close();
    }
    { // a tap that wobbles 1 px on text that scrolls, during a glide, still lets it carry on
      const ctx = await br.newContext(phone(360, 640)); await bigText(ctx); const page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/"); await go(page, "#mobile", 1300);
      const p = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.left + 20, b.top + 6]; });
      await touch("touchStart", [p]); await touch("touchMove", [[p[0], p[1] - 1]]); await touch("touchEnd", []); await page.waitForTimeout(4000);
      const on = await shown(page); ok("a 1 px wobble on scrollable text mid-glide: carries on", on === "mobile", "→ " + on); await ctx.close();
    }
  });
  await group("deeplink", async () => {
    const refs = await figures(br, base, 390, 664), dev = phone(390, 664);
    { // a finger resting on the screen when a deep link's glide starts does not stop it
      const ctx = await br.newContext(dev), page = await ctx.newPage(), touch = await finger(ctx, page);
      await page.goto(base + "/#ai", { waitUntil: "load" }); await page.waitForTimeout(600);
      const t = await page.evaluate(() => performance.now());              // the glide starts 1.1 s after the script ran
      await touch("touchStart", [[370, 600]]); await page.waitForTimeout(1100); await touch("touchEnd", []); await page.waitForTimeout(4000);
      const on = await shown(page); ok("a deep link with a finger resting from before its glide: arrives", t < 1050 && on === "ai", `finger down at ${Math.round(t)} ms, → ${on}`); await ctx.close();
    }
    { // a resting finger from before a deep link's glide that the system then cancels: the glide carries on at its pace
      const ctx = await br.newContext(dev), page = await ctx.newPage(), touch = await finger(ctx, page);
      await page.goto(base + "/#ai", { waitUntil: "load" }); await page.waitForTimeout(600);
      const t = await page.evaluate(() => performance.now());
      await touch("touchStart", [[370, 600]]); await page.waitForTimeout(1100); await touch("touchCancel", []); await page.waitForTimeout(600);
      const mid = await shown(page); await page.waitForTimeout(4000); const on = await shown(page);
      ok("a deep link with a resting finger, then cancelled: the glide carries on at its pace", t < 1050 && mid !== "ai" && on === "ai", `finger down at ${Math.round(t)} ms, 0.6 s after the cancel on ${mid}, then ${on}`); await ctx.close();
    }
    { // a finger that then moves takes the film from where it is, and lets go on a figure
      const ctx = await br.newContext(dev), page = await ctx.newPage(), touch = await finger(ctx, page);
      await page.goto(base + "/#ai", { waitUntil: "load" }); await page.waitForTimeout(600); const t = await page.evaluate(() => performance.now()); await touch("touchStart", [[370, 600]]); await page.waitForTimeout(800);
      const grabbed = await shown(page);
      for (let d = 3; d <= 30; d += 3) { await touch("touchMove", [[370, 600 - d]]); await page.waitForTimeout(16); }
      await touch("touchEnd", []); await page.waitForTimeout(3000);
      const on = await shown(page), fig = await figure(page, refs), i0 = CHAPTERS.indexOf(grabbed), i1 = CHAPTERS.indexOf(on);
      ok("a deep link grabbed mid-glide: rests on a figure near where it was grabbed", t < 1050 && fig === on && i1 >= i0 && i1 <= i0 + 2, `grabbed at ${grabbed}, rests on ${on}, figure ${fig}`); await ctx.close();
    }
  });
  await group("gestures", async () => {
    { // across turns the page: to the left moves on, to the right goes back; a thumb's arc that ends vertical is up and down
      const out = [];
      for (const [label, side, dx0, dy0] of [["left, 270 px with 45 px up", -1], ["right, 270 px with 45 px up", 1], ["45° start", 0, 9, 9], ["60° start", 0, 14, 8]]) {
        const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
        await open(page, base + "/#studio");
        if (side) { const x0 = side < 0 ? 350 : 40; await touch("touchStart", [[x0, 500]]); for (let i = 1; i <= 18; i++) { await touch("touchMove", [[x0 + side * i * 15, 500 - i * 2.5]]); await page.waitForTimeout(16); } }
        else { await touch("touchStart", [[300, 560]]); await touch("touchMove", [[300 - dx0, 560 - dy0]]); for (let d = dy0; d <= 200; d += 4) { await touch("touchMove", [[300 - dx0, 560 - d]]); await page.waitForTimeout(16); } }
        await touch("touchEnd", []); await page.waitForTimeout(2500); out.push(`${label} → ${await shown(page)}`); await ctx.close();
      }
      ok("swipes across: left moves on, right goes back; diagonal starts that turn vertical move on", out[0].endsWith("platformkit") && out[1].endsWith("home") && out[2].endsWith("platformkit") && out[3].endsWith("platformkit"), out.join("; "));
    }
    { // a stroke goes the way it mostly went: an arc that starts steeply up but goes mostly across turns the page
      const got = [];
      for (const [label, px, a0, a1, want] of ARCS) {
        const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
        await open(page, base + "/#studio"); await stroke(touch, page, arc(px, a0, a1)); await page.waitForTimeout(2500);
        const on = await shown(page); got.push(`${label} → ${on}${on === want ? "" : " (want " + want + ")"}`); await ctx.close();
      }
      ok("thumb arcs: each thumb, each way, turns the page the way the swipe mostly went", got.every(g => !g.includes("want")), got.join("; "));
    }
    { // a right thumb's arc from 62° up (near the steepest that is still loose): while the stroke is undecided the film peeks
      // no further than just short of the next chapter's text, so that text never shows, frame by frame, on the way back
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio");
      await page.evaluate(() => { window.__next = 0; const pk = document.getElementById("platformkit"); const loop = () => { if (pk.style.visibility === "visible") window.__next++; window.__raf2 = requestAnimationFrame(loop); }; loop(); });
      await stroke(touch, page, arc(390, 208, 260)); await page.waitForTimeout(2500);
      const frames = await page.evaluate(() => { cancelAnimationFrame(window.__raf2); return window.__next; }), on = await shown(page);
      ok("a right thumb's arc to the right from 62° up: goes back; the next chapter's text never shows on the way", on === "home" && frames === 0, `→ ${on}, Platformkit's text shown in ${frames} frames`); await ctx.close();
    }
    { // two right-thumb arcs back in quick succession: the second lands while the first's glide is still near halfway; it
      // must not be pinned behind where it picked the film up (and so go forward); tried at several gaps after the lift
      const got = [];
      for (const gap of [40, 70, 100, 130, 160]) {
        const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page), pts = arc(390, 216.5, 259.7);
        await open(page, base + "/#platformkit");
        await touch("touchStart", [pts[0]]); for (const q of pts.slice(1)) { await touch("touchMove", [q]); await page.waitForTimeout(16); }
        await page.waitForTimeout(500); await touch("touchEnd", []); await page.waitForTimeout(gap);
        await touch("touchStart", [pts[0]]); for (const q of pts.slice(1)) { await touch("touchMove", [q]); await page.waitForTimeout(16); }
        await touch("touchEnd", []); await page.waitForTimeout(3000); got.push(`${gap} ms: ${await shown(page)}`); await ctx.close();
      }
      ok("two right-thumb arcs back in quick succession: never forward", got.every(g => !g.endsWith("platformkit") && !g.endsWith("mobile")), got.join("; "));
    }
    { // a long L: 40 px right (past the 36 px that would turn the page), then 240 px up: up wins, by far
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio");
      await touch("touchStart", [[150, 560]]); for (let d = 4; d <= 40; d += 4) { await touch("touchMove", [[150 + d, 560]]); await page.waitForTimeout(16); }
      for (let d = 4; d <= 240; d += 4) { await touch("touchMove", [[190, 560 - d]]); await page.waitForTimeout(16); }
      await touch("touchEnd", []); await page.waitForTimeout(2500);
      const on = await shown(page); ok("a long L (40 px right, then 240 px up): moves on", on === "platformkit", "studio → " + on); await ctx.close();
    }
    { // a thumb's first sample can be diagonal (a coarse first touchmove); a swipe that then goes clearly across still turns the page
      const out = [];
      for (const [label, dx0, dy0, side] of [["8 left 6 down", -8, 6, -1], ["9 left 9 up", -9, -9, -1], ["8 right 6 up", 8, -6, 1], ["9 right 9 down", 9, 9, 1]]) {
        const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page), x0 = side < 0 ? 300 : 90;
        await open(page, base + "/#studio");
        await touch("touchStart", [[x0, 400]]); await touch("touchMove", [[x0 + dx0, 400 + dy0]]);
        for (let d = 4; d <= 200; d += 4) { await touch("touchMove", [[x0 + dx0 + side * d, 400 + dy0]]); await page.waitForTimeout(16); }
        await touch("touchEnd", []); await page.waitForTimeout(2500); out.push(`${label}, then 200 px across → ${await shown(page)}`); await ctx.close();
      }
      ok("a diagonal first step, then across: left moves on, right goes back", out[0].endsWith("platformkit") && out[1].endsWith("platformkit") && out[2].endsWith("home") && out[3].endsWith("home"), out.join("; "));
    }
    { // reading tall text with a thumb that drifts sideways (a third as far across as up) reads; it does not turn the page
      const ctx = await br.newContext(phone(360, 640)); await bigText(ctx); const page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#platformkit");
      const p = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.right - 20, b.top + 120]; });
      await touch("touchStart", [p]); for (let i = 1; i <= 30; i++) { await touch("touchMove", [[p[0] - i, p[1] - i * 3]]); await page.waitForTimeout(16); }
      for (let i = 1; i <= 15; i++) { await touch("touchMove", [[p[0] - 30 - i * 4, p[1] - 90]]); await page.waitForTimeout(16); }   // then 60 px straight across
      await touch("touchEnd", []); await page.waitForTimeout(2500);
      const r = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, top: document.querySelector(".chapter.on").scrollTop }));
      ok("text at 170%: reading with a drifting thumb scrolls the text and stays", r.on === "platformkit" && r.top > 0, `on ${r.on}, scrolled ${r.top}px`); await ctx.close();
    }
    { // On tall text Safari may scroll the text with a stroke's up and down part, one to one with the finger; done that way
      // here (Chromium locks a stroke that starts across to across, so the test scrolls the text itself, on every move).
      // Tall text changes nothing about which way a stroke goes: a swipe across that drifts turns the page; a right thumb's
      // arc and the straight stroke with the same ends both go back; a sloppy start then straight up reads; a clear start
      // across then a diagonal turns the page.
      const got = [], rightArc = arc(390, 216.5, 259.7), arcMoves = rightArc.slice(1).map((q, i) => [q[0] - rightArc[i][0], q[1] - rightArc[i][1]]);
      for (const [label, moves, want, fromLeft] of [
        ["150 px left, 15 up", Array.from({ length: 30 }, () => [-5, -0.5]), "mobile"],
        ["a right thumb's arc to the right (210 across, 131 up)", arcMoves, "studio", true],
        ["the straight stroke with the same ends", Array.from({ length: 30 }, () => [7, -131 / 30]), "studio", true],
        ["12 px left, then straight up 90", [[-12, -2], ...Array.from({ length: 15 }, () => [0, -6])], "platformkit"],
        ["40 px left, then 30 left and 60 up", [...Array.from({ length: 10 }, () => [-4, 0]), ...Array.from({ length: 15 }, () => [-2, -4])], "mobile"],
      ]) {
        const ctx = await br.newContext(phone(360, 640)); await bigText(ctx); const page = await ctx.newPage(), touch = await finger(ctx, page);
        await open(page, base + "/#platformkit");
        const p = await page.evaluate(left => { const c = document.querySelector(".chapter.on"), b = c.querySelector(".lede").getBoundingClientRect(); c.scrollTop = 100; return [left ? b.left + 10 : b.right - 20, Math.max(b.top + 20, 200)]; }, !!fromLeft);
        await page.waitForTimeout(100); let [x, y] = p;
        await touch("touchStart", [p]);
        for (const [dx, dy] of moves) {
          x += dx; y += dy; await touch("touchMove", [[x, y]]);
          await page.evaluate(v => { document.querySelector(".chapter.on").scrollTop = v; }, 100 + (p[1] - y)); await page.waitForTimeout(16);
        }
        await touch("touchEnd", []); await page.waitForTimeout(2500); const on = await shown(page);
        got.push(`${label} → ${on}${on === want ? "" : " (want " + want + ")"}`); await ctx.close();
      }
      ok("text at 170%, scrolled with the finger as Safari may: strokes go the way they would on text that fits", got.every(g => !g.includes("want")), got.join("; "));
    }
    { // a swipe that has gone far enough to turn the page keeps its way when it hooks: up then right, left then down
      const got = [];
      for (const moves of [[[0, -50], [110, 0]], [[-60, 0], [0, 130]]]) {
        const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page); let x = 200, y = 450;
        await open(page, base + "/#studio"); await touch("touchStart", [[x, y]]);
        for (const [dx, dy] of moves) { const n = Math.max(Math.abs(dx), Math.abs(dy)) / 5; for (let i = 0; i < n; i++) { x += dx / n; y += dy / n; await touch("touchMove", [[x, y]]); await page.waitForTimeout(16); } }
        await touch("touchEnd", []); await page.waitForTimeout(2500); got.push(await shown(page)); await ctx.close();
      }
      ok("hooks: 50 px up then 110 px right moves on; 60 px left then 130 px down moves on", got.join() === "platformkit,platformkit", got.join(", "));
    }
    { // a touch the system takes (touchcancel, as an edge swipe gives) goes back to where it began, even past halfway
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio");
      await touch("touchStart", [[300, 400]]); for (let i = 1; i <= 30; i++) { await touch("touchMove", [[300 - i * 4, 400]]); await page.waitForTimeout(16); }
      await touch("touchCancel", []); await page.waitForTimeout(2500);
      const on = await shown(page); ok("a swipe across 120 px, then cancelled by the system: stays", on === "studio", "studio → " + on); await ctx.close();
    }
    { // zoomed in, a finger pans the page: swipes across leave the film, with or without reduced motion
      const got = [];
      for (const reducedMotion of ["no-preference", "reduce"]) {
        const ctx = await br.newContext(phone(390, 664, { reducedMotion })); await ctx.addInitScript(() => Object.defineProperty(VisualViewport.prototype, "scale", { get: () => 2 }));
        const page = await ctx.newPage(), touch = await finger(ctx, page); await open(page, base + "/#studio");
        await touch("touchStart", [[300, 400]]); for (let i = 1; i <= 40; i++) { await touch("touchMove", [[300 - i * 5, 400]]); await page.waitForTimeout(16); }
        await touch("touchEnd", []); await page.waitForTimeout(2500); got.push(await shown(page)); await ctx.close();
      }
      ok("zoomed in: a swipe across leaves the film (with and without reduced motion)", got.join() === "studio,studio", got.join(", "));
    }
    { // a second finger during a swipe past halfway (a pinch starting, a palm): back to where it began, as a cancel does;
      // a tap mid-glide that the system cancels (a long press, say) lets the glide arrive
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page), got = [];
      await open(page, base + "/#studio");
      await touch("touchStart", [[300, 400]]); for (let i = 1; i <= 30; i++) { await touch("touchMove", [[300 - i * 4, 400]]); await page.waitForTimeout(16); }
      await touch("touchStart", [[180, 400], [100, 200]]); await touch("touchEnd", []); await page.waitForTimeout(2500); got.push(await shown(page));
      await open(page, base + "/"); await go(page, "#mobile", 450);
      await touch("touchStart", [[370, 600]]); await page.waitForTimeout(100); await touch("touchCancel", []); await page.waitForTimeout(4000); got.push(await shown(page));
      ok("a second finger mid-swipe: stays; a cancelled tap mid-glide: the glide arrives", got.join() === "studio,mobile", got.join(", ")); await ctx.close();
    }
    { // across, as up and down: a 20 px swipe does not commit, 60 px does, also as a quick flick
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page), got = [];
      await open(page, base + "/#studio");
      const across = async (dx, moves, ms) => { await touch("touchStart", [[200, 400]]); for (let i = 1; i <= moves; i++) { await page.waitForTimeout(ms / moves); await touch("touchMove", [[200 + dx * i / moves, 400 + (i % 2)]]); } await touch("touchEnd", []); await page.waitForTimeout(2500); got.push(await shown(page)); };
      await across(-20, 10, 160); await across(-60, 20, 320); await across(120, 3, 60);
      ok("390x664 across: 20 px stays, 60 px moves on, a quick 120 px flick to the right goes back", got.join() === "studio,platformkit,studio", got.join(" → "));
      await ctx.close();
    }
    { // on text taller than its place, a swipe across still turns the page (the text scrolls only up and down), wobble or not
      const ctx = await br.newContext(phone(360, 640)); await bigText(ctx); const page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#platformkit");
      const r = await page.evaluate(() => { const c = document.querySelector(".chapter.on"), b = c.querySelector(".lede").getBoundingClientRect(); return { p: [b.right - 20, b.top + 10], tall: c.scrollHeight - c.clientHeight }; });
      await touch("touchStart", [r.p]); for (let i = 1; i <= 16; i++) { await touch("touchMove", [[r.p[0] - i * 12, r.p[1] - (i % 3)]]); await page.waitForTimeout(16); }
      await touch("touchEnd", []); await page.waitForTimeout(2500);
      const on = await shown(page); ok("text at 170%: a swipe left on the text moves on", r.tall > 0 && on === "mobile", `text ${r.tall}px taller than its place, → ${on}`); await ctx.close();
    }
    { // on a short sideways screen a 20 px drag does not commit; 60 px does
      const ctx = await br.newContext(phone(667, 320)), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio");
      await slowDrag(touch, page, 600, 200, -20, 2); await page.waitForTimeout(2500); const a = await shown(page);
      await slowDrag(touch, page, 600, 250, -60); await page.waitForTimeout(2500); const b = await shown(page);
      ok("667x320: a 20 px drag stays, a 60 px drag moves on", a === "studio" && b === "platformkit", `20 px → ${a}, 60 px → ${b}`); await ctx.close();
    }
    { // a swipe that starts sideways and then goes clearly up moves on, once up takes over
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio");
      await touch("touchStart", [[300, 560]]); for (let d = 3; d <= 30; d += 3) { await touch("touchMove", [[300 - d, 560]]); await page.waitForTimeout(16); }
      for (let d = 4; d <= 240; d += 4) { await touch("touchMove", [[270, 560 - d]]); await page.waitForTimeout(16); }
      await touch("touchEnd", []); await page.waitForTimeout(2500);
      const on = await shown(page); ok("an L-shaped swipe (30 px across, then up): moves on", on === "platformkit", "studio → " + on); await ctx.close();
    }
    { // quick mouse clicks on the figure each step (the double-tap rule is for touch)
      const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await open(page, base + "/");
      const b = await page.locator(".art").boundingBox(); for (let i = 0; i < 4; i++) { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); }
      await page.waitForTimeout(4000); const on = await shown(page); ok("four quick mouse clicks on the figure: four steps", on === "infrastructure", "home → " + on); await ctx.close();
    }
    { // a double tap on the figure steps once
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage();
      await open(page, base + "/#studio");
      const b = await page.locator(".art").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.touchscreen.tap(x, y); await page.waitForTimeout(120); await page.touchscreen.tap(x, y); await page.waitForTimeout(3500);
      const on = await shown(page); ok("a double tap on the figure: one step", on === "platformkit", "studio → " + on); await ctx.close();
    }
  });
  // The envelope is the email link. Tapping through the figures reaches it mid-rhythm: the first tap on it is held
  // once, the next opens the mail app; the keyboard is never held.
  await group("mail", async () => {
    for (const pace of [1300, 2500]) {
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(); await page.addInitScript(mailSpy);
      await open(page, base + "/");
      const b = await page.locator(".art").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      for (let i = 0; i < 7; i++) { await page.touchscreen.tap(x, y); await page.waitForTimeout(pace); }
      const seventh = await page.evaluate(() => [document.querySelector(".chapter.on").id, ...(window.__mail || [])]);
      await page.touchscreen.tap(x, y); await page.waitForTimeout(300); const eighth = await page.evaluate(() => window.__mail || []);
      ok(`taps on the figure every ${pace} ms: Contact, the first envelope tap held, the next opens mail`, seventh[0] === "contact" && seventh[1] === "held" && eighth[eighth.length - 1] === "opened", `${JSON.stringify(seventh)}, then ${JSON.stringify(eighth)}`);
      await ctx.close();
    }
    { // a burst of quick taps: the glide to the envelope is long, and the hold still counts from the arrival
      const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(); await page.addInitScript(mailSpy);
      await open(page, base + "/");
      const b = await page.locator(".art").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      for (let i = 0; i < 6; i++) { await page.touchscreen.tap(x, y); await page.waitForTimeout(400); }
      for (let i = 0; i < 40 && await shown(page) !== "contact"; i++) await page.waitForTimeout(100);
      await page.waitForTimeout(1200); await page.touchscreen.tap(x, y); await page.waitForTimeout(400); await page.touchscreen.tap(x, y); await page.waitForTimeout(300);
      const m = await page.evaluate(() => window.__mail || []);
      ok("a burst of taps to Contact: the envelope tap a second after arriving is held, the next opens mail", m[0] === "held" && m[1] === "opened", JSON.stringify(m)); await ctx.close();
    }
    const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await page.addInitScript(mailSpy);
    await open(page, base + "/#ai");
    const b = await page.locator(".art").boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForFunction(() => document.getElementById("origami").classList.contains("mail"), null, { timeout: 6000 }); await page.waitForTimeout(200);
    await page.focus(".t-mail"); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    const m = await page.evaluate(() => window.__mail || []); ok("Enter on the envelope link right after arriving: opens mail", m[m.length - 1] === "opened", JSON.stringify(m)); await ctx.close();
  });
  await group("reduced", async () => {
    { const ctx = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/");
      await touch("touchStart", [[370, 600]]); for (let y = 590; y >= 460; y -= 10) await touch("touchMove", [[370, y]]); await touch("touchEnd", []); await page.waitForTimeout(1500);
      const on = await shown(page); ok("reduced motion: a swipe changes chapter", on === "studio", "→ " + on); await ctx.close(); }
    { const ctx = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page = await ctx.newPage(), touch = await finger(ctx, page), got = [];
      await open(page, base + "/");
      for (const [x0, dx, dy] of [[360, -15, 2.5], [360, -15, 2.5], [30, 15, 2.5], [200, -1.5, 0]]) {   // 20 moves: left, left, right (300 px across, 50 px up), 30 px left
        await touch("touchStart", [[x0, 560]]); for (let i = 1; i <= 20; i++) await touch("touchMove", [[x0 + i * dx, 560 - i * dy]]);
        await touch("touchEnd", []); await page.waitForTimeout(1500); got.push(await shown(page));
      }
      ok("reduced motion: swipes across turn the page (left on, right back); 30 px stays", got.join() === "studio,platformkit,studio,studio", got.join(" → ")); await ctx.close(); }
    { // reduced motion changes the chapter as far as motion does (36 px): 40 px right, then 70 px up, goes back, as with motion
      const ctx = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio"); let x = 150, y = 450; await touch("touchStart", [[x, y]]);
      for (let i = 0; i < 10; i++) { x += 4; await touch("touchMove", [[x, y]]); } for (let i = 0; i < 14; i++) { y -= 5; await touch("touchMove", [[x, y]]); }
      await touch("touchEnd", []); await page.waitForTimeout(1500);
      const on = await shown(page); ok("reduced motion: 40 px right, then 70 px up, goes back, as with motion", on === "home", "studio → " + on); await ctx.close(); }
    { // at the first chapter there is nothing back to go to, as the film cannot go below it: 60 px right, then 130 px up, moves on
      const ctx = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/"); let x = 150, y = 500; await touch("touchStart", [[x, y]]);
      for (let i = 0; i < 12; i++) { x += 5; await touch("touchMove", [[x, y]]); } for (let i = 0; i < 26; i++) { y -= 5; await touch("touchMove", [[x, y]]); }
      await touch("touchEnd", []); await page.waitForTimeout(1500);
      const on = await shown(page); ok("reduced motion at Home: 60 px right, then 130 px up, moves on, as with motion", on === "studio", "home → " + on); await ctx.close(); }
    { // reduced motion: a hook keeps its way (60 px up, then 90 px right moves on), as with motion
      const ctx = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio"); let x = 200, y = 450; await touch("touchStart", [[x, y]]);
      for (let i = 0; i < 12; i++) { y -= 5; await touch("touchMove", [[x, y]]); } for (let i = 0; i < 18; i++) { x += 5; await touch("touchMove", [[x, y]]); }
      await touch("touchEnd", []); await page.waitForTimeout(1500);
      const on = await shown(page); ok("reduced motion: a hook (60 px up, then 90 px right) moves on", on === "platformkit", "studio → " + on); await ctx.close();
    }
    { // reduced motion: a right thumb's arc to the right goes back, as with motion
      const ctx = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page = await ctx.newPage(), touch = await finger(ctx, page);
      await open(page, base + "/#studio"); await stroke(touch, page, arc(390, 216.5, 259.7)); await page.waitForTimeout(1500);
      const on = await shown(page); ok("reduced motion: a right thumb's arc to the right goes back", on === "home", "studio → " + on); await ctx.close();
    }
    const big = async () => { const ctx = await br.newContext(phone(360, 640, { reducedMotion: "reduce" })); await bigText(ctx); const page = await ctx.newPage(); return [ctx, page, await finger(ctx, page)]; };
    { // reading 60 px up the tall text, then 150 px left: the text held the film (with motion it would not have moved), so
      // across needs only twice as far as up, and the page turns, as with motion
      const [ctx, page, touch] = await big(); await open(page, base + "/#platformkit");
      const p = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.right - 20, Math.max(b.top + 60, 260)]; });
      let [x, y] = p; await touch("touchStart", [p]);
      for (let i = 0; i < 12; i++) { y -= 5; await touch("touchMove", [[x, y]]); await page.waitForTimeout(16); }
      for (let i = 0; i < 30; i++) { x -= 5; await touch("touchMove", [[x, y]]); await page.waitForTimeout(16); }
      await touch("touchEnd", []); await page.waitForTimeout(1200);
      const on = await shown(page); ok("reduced motion, text at 170%: reading 60 px up, then 150 px left, turns the page", on === "mobile", "platformkit → " + on); await ctx.close(); }
    { const [ctx, page, touch] = await big(); await open(page, base + "/#platformkit");
      const p = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.left + 20, b.top + 10]; });
      await touch("touchStart", [p]); for (let d = 10; d <= 90; d += 10) await touch("touchMove", [[p[0], p[1] - d]]); await touch("touchEnd", []); await page.waitForTimeout(1200);
      const r = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, top: document.querySelector(".chapter.on").scrollTop }));
      ok("reduced motion, text taller than its place: a swipe scrolls it and stays", r.on === "platformkit" && r.top > 0, `on ${r.on}, scrolled ${r.top}px`); await ctx.close(); }
    { const [ctx, page, touch] = await big(); await open(page, base + "/#platformkit");
      await page.evaluate(() => { const c = document.querySelector(".chapter.on"); c.scrollTop = c.scrollHeight; }); await page.waitForTimeout(200);
      const p = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.left + 20, Math.max(80, Math.min(b.bottom - 10, innerHeight - 120))]; });
      await touch("touchStart", [p]); for (let d = 10; d <= 90; d += 10) await touch("touchMove", [[p[0], p[1] - d]]); await touch("touchEnd", []); await page.waitForTimeout(1200);
      const on = await shown(page); ok("reduced motion, at the end of the text: a swipe changes chapter", on === "mobile", "→ " + on); await ctx.close(); }
  });
});
