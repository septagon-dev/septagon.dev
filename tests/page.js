// The page around the film: failures that degrade, focus, copying, the text's scrolling, targets for a finger, hover,
// the hint, loading. Groups: failures ai focus copy scroll targets hover hint loading.
// Run: node tests/page.js [group ...] [--ref <git ref>] [--url <base>]
"use strict";
const { suite, phone, desktop, bigText, finger, slowDrag, shown, settled, go, open } = require("./lib");

const stillColoured = page => page.evaluate(() => [...document.querySelectorAll("#mark-still .blade")].map(g => getComputedStyle(g).fill).every(f => f !== "rgb(0, 0, 0)"));

suite("page", async ({ br, base, ok, group }) => {
  await group("failures", async () => {
    { // a font that fails to load leaves the film running (the head guard reacts only to scripts)
      const ctx = await br.newContext(phone(390, 664)); await ctx.route(/\.woff2$/, r => r.abort()); const page = await ctx.newPage();
      await page.goto(base + "/", { waitUntil: "load" }); await page.waitForTimeout(1500);
      const s = await page.evaluate(() => ({ js: document.documentElement.classList.contains("js"), film: document.documentElement.classList.contains("film") }));
      ok("a font that fails to load: the film still runs", s.js && s.film, JSON.stringify(s)); await ctx.close();
    }
    { // GSAP failing leaves the plain page: every chapter, and the still logo in its blues
      const ctx = await br.newContext(phone(390, 664)); await ctx.route(/gsap\.min\.js$/, r => r.abort()); const page = await ctx.newPage();
      await page.goto(base + "/", { waitUntil: "load" }); await page.waitForTimeout(1500);
      const visible = await page.evaluate(() => [...document.querySelectorAll(".chapter")].filter(c => getComputedStyle(c).visibility !== "hidden").length);
      ok("GSAP fails to load: every chapter shown, the still logo coloured", visible === 7 && await stillColoured(page), `${visible} chapters`); await ctx.close();
    }
    // The film's plain fallback, reached two ways: GSAP loads but defines nothing; or the film throws once it has started
    // changing the page (the stub accepts everything until the first tween, then throws), so the fallback's clean-up must
    // undo the film. A chapter left opens at its heading when returned to.
    const late = `const chain = new Proxy(function () {}, { get: (t, k) => k === "then" ? undefined : k === Symbol.toPrimitive ? () => 0 : chain, apply: () => chain });
      window.gsap = new Proxy({}, { get: (t, k) => k === "to" ? () => { window.__reached = true; throw new Error("broken"); } : k === "registerPlugin" ? () => {} : chain });`;
    for (const [how, gsap, morph] of [["GSAP empty", "", null], ["the film throws once started", late, "window.MorphSVGPlugin = {};"]]) {
      const ctx = await br.newContext(phone(360, 640)); await bigText(ctx);
      await ctx.route(/gsap\.min\.js$/, r => r.fulfill({ status: 200, contentType: "text/javascript", body: gsap }));
      if (morph !== null) await ctx.route(/MorphSVGPlugin\.min\.js$/, r => r.fulfill({ status: 200, contentType: "text/javascript", body: morph }));
      const page = await ctx.newPage(); await page.goto(base + "/#platformkit", { waitUntil: "load" }); await page.waitForTimeout(1200);
      const set = await page.evaluate(() => { const c = document.querySelector("#platformkit"); c.scrollTop = 60;
        return { top: c.scrollTop, film: document.documentElement.classList.contains("film"), on: c.classList.contains("on"), reached: !!window.__reached,
          origami: getComputedStyle(document.getElementById("origami")).display, still: getComputedStyle(document.getElementById("mark-still")).display,
          inline: [...document.querySelectorAll(".chapter *")].some(n => n.style.opacity || n.style.transform) }; });
      await page.locator('.steps [data-go="3"]').click(); await page.waitForTimeout(300); await page.locator('.steps [data-go="2"]').click(); await page.waitForTimeout(300);
      const top = await page.evaluate(() => document.querySelector("#platformkit").scrollTop);
      const clean = !set.film && set.origami === "none" && set.still !== "none" && !set.inline && (how === "GSAP empty" || set.reached);
      ok(`plain fallback (${how}): the still logo, plain text, a chapter returned to opens at its heading`, set.top === 60 && set.on && clean && top === 0, JSON.stringify({ ...set, then: top })); await ctx.close();
    }
    { // without JavaScript: a plain stacked page that scrolls, no sideways scroll, the still logo coloured
      const ctx = await br.newContext(phone(390, 664, { javaScriptEnabled: false })), page = await ctx.newPage(); await page.goto(base + "/", { waitUntil: "load" });
      const s = await page.evaluate(() => ({ scrolls: document.documentElement.scrollHeight > innerHeight, chapters: [...document.querySelectorAll(".chapter")].filter(c => c.offsetHeight > 0).length, sideways: document.documentElement.scrollWidth > innerWidth }));
      ok("no JavaScript: a stacked page, every chapter, no sideways scroll, the logo coloured", s.scrolls && s.chapters === 7 && !s.sideways && await stillColoured(page), JSON.stringify(s)); await ctx.close();
    }
  });
  await group("ai", async () => { // the AI heading's name stays "on your terms" while its last word turns
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(); await page.goto(base + "/#ai", { waitUntil: "load" });
    const names = new Set(), words = new Set();
    for (let i = 0; i < 24; i++) { await page.waitForTimeout(500); const r = await page.evaluate(() => { const h = document.querySelector("#ai h2"); return [h.getAttribute("aria-label") || h.textContent, document.querySelector("#ai .swap").textContent]; }); names.add(r[0]); words.add(r[1]); }
    ok("the AI heading: one name while the word turns", names.size === 1 && [...names][0].includes("your terms") && words.size > 1, `names ${JSON.stringify([...names])}, ${words.size} words seen`); await ctx.close();
  });
  await group("focus", async () => {
    { const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await open(page, base + "/");
      await page.keyboard.press("ArrowDown"); await page.waitForTimeout(2500); const a = await shown(page);
      await page.focus('.steps a[data-go="5"]'); await page.keyboard.press("Enter"); await page.waitForTimeout(4000);
      const b = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, focus: document.activeElement.id }));
      ok("keys and chapter links move the film; focus lands on the chapter reached", a === "studio" && b.on === "ai" && b.focus === "t-ai", `ArrowDown → ${a}; link 06 → ${b.on}, focus #${b.focus}`);
      // focus that leaves with a chapter lands on the heading of the one the film rests on, even when it turns back
      await open(page, base + "/");
      await page.focus("#home .actions a"); await page.keyboard.press("ArrowDown"); await page.waitForTimeout(60); await page.keyboard.press("ArrowDown"); await page.waitForTimeout(800); await page.keyboard.press("ArrowUp"); await page.waitForTimeout(3500);
      const c = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, in: document.activeElement.closest(".chapter")?.id, tag: document.activeElement.tagName }));
      ok("down, down, up: focus on the shown chapter's heading, not the page", /^H[12]$/.test(c.tag) && c.in === c.on, JSON.stringify(c));
      // focus the visitor puts elsewhere mid-glide stays there
      await open(page, base + "/");
      await page.focus("#home .actions a"); await page.keyboard.press("ArrowDown"); await page.waitForTimeout(60); await page.keyboard.press("ArrowDown"); await page.waitForTimeout(800);
      await page.focus("header nav a"); await page.keyboard.press("ArrowUp"); await page.waitForTimeout(3500);
      const d = await page.evaluate(() => !!document.activeElement.closest("header")); ok("focus moved to the header mid-glide stays there", d);
      await open(page, base + "/");
      await page.focus("#home .actions a"); await page.keyboard.press("End");
      // only once the film has left the first chapter (its focus then falls to the page) does the visitor move it
      const fell = await page.waitForFunction(() => document.querySelector(".chapter.on").id !== "home" && document.activeElement === document.body, null, { timeout: 5000 }).then(() => true, () => false);
      const at = fell ? await page.evaluate(() => { document.querySelector("header nav a").focus(); return document.querySelector(".chapter.on").id; }) : null;
      if (fell) await settled(page, "contact");
      const e = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, header: !!document.activeElement.closest("header") }));
      ok("End, then focus moved to the header mid-glide (after it fell to the page): it stays there", fell && at !== "contact" && e.on === "contact" && e.header, JSON.stringify({ fell, movedAt: at, ...e })); await ctx.close(); }
    { // tap Contact, then Copy as it arrives: focus stays on Copy
      const ctx = await br.newContext(phone(390, 664)); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); const page = await ctx.newPage();
      await open(page, base + "/");
      await page.locator("header nav a").first().tap(); await page.waitForTimeout(1900); await page.locator("#copy").tap(); await page.waitForTimeout(3500);
      const f = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, focus: document.activeElement.id }));
      ok("tap Contact, then Copy as it arrives: focus stays on Copy", f.on === "contact" && f.focus === "copy", JSON.stringify(f)); await ctx.close(); }
  });
  await group("copy", async () => { // the thanks never wraps the line (that grew the chapter and moved the figure)
    const res = [];
    for (const w of [320, 344, 352, 360, 366, 375, 390, 430]) {
      const ctx = await br.newContext(phone(w, 664)); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); const page = await ctx.newPage();
      await open(page, base + "/#contact");
      const h0 = await page.evaluate(() => document.querySelector("#contact .actions").offsetHeight); await page.locator("#copy").tap(); await page.waitForTimeout(300);
      const [h, label] = await page.evaluate(() => [document.querySelector("#contact .actions").offsetHeight, document.getElementById("copy").textContent]);
      res.push(`${w}: "${label}"${h === h0 ? "" : ` grew ${h0}→${h}px`}`); await ctx.close();
    }
    ok("copying at eight phone widths: the line never grows", !res.some(s => s.includes("grew")), res.join("; "));
    // a copy that fails, a second after one that worked (the blue still showing): blue gone, the line unchanged, the
    // address selected, and "Selected" (or "Copy" where it would wrap; never a success label)
    const fails = [];
    for (const w of [320, 344, 352, 360, 375, 430]) {
      const ctx = await br.newContext(phone(w, 664)), page = await ctx.newPage();
      await page.addInitScript(() => { window.__deny = false; Object.defineProperty(navigator, "clipboard", { value: { writeText: () => window.__deny ? Promise.reject(new Error("denied")) : Promise.resolve() } }); });
      await open(page, base + "/#contact"); const h0 = await page.evaluate(() => document.querySelector("#contact .actions").offsetHeight);
      await page.locator("#copy").tap(); await page.waitForTimeout(300);
      const first = await page.evaluate(() => document.getElementById("copy").classList.contains("done"));
      await page.evaluate(() => { window.__deny = true; }); await page.locator("#copy").tap(); await page.waitForTimeout(300);
      const r = await page.evaluate(() => ({ h: document.querySelector("#contact .actions").offsetHeight, label: document.getElementById("copy").textContent, done: document.getElementById("copy").classList.contains("done"), selected: String(getSelection()).includes("@") }));
      const bad = !first || r.done || r.h !== h0 || !r.selected || !["Selected", "Copy"].includes(r.label) || (w >= 375 && r.label !== "Selected");
      fails.push(`${w}: "${r.label}"${first ? "" : " (the first copy showed no blue)"}${r.h === h0 ? "" : ` grew ${h0}→${r.h}px`}${r.done ? " blue" : ""}${r.selected ? "" : " not selected"}${bad ? " BAD" : ""}`); await ctx.close();
    }
    ok("a copy that fails after one that worked: no blue, the line unchanged, the address selected, \"Selected\" where it fits", !fails.some(f => f.includes("BAD")), fails.join("; "));
  });
  await group("scroll", async () => {
    const big = async (dev = phone(360, 640)) => { const ctx = await br.newContext(dev); await bigText(ctx); return [ctx, await ctx.newPage()]; };
    { const [ctx, page] = await big(); await open(page, base + "/#platformkit");
      const a = await page.evaluate(() => document.querySelector("#platformkit").classList.contains("more"));
      await page.evaluate(() => { const c = document.querySelector("#platformkit"); c.scrollTop = c.scrollHeight; }); await page.waitForTimeout(300);
      const b = await page.evaluate(() => document.querySelector("#platformkit").classList.contains("more"));
      ok("the fade: on while there is more text, off at its end", a && !b, `top ${a}, end ${b}`);
      await page.evaluate(() => { document.querySelector("#platformkit").scrollTop = 60; }); await go(page, "#mobile"); await go(page, "#platformkit");
      const top = await page.evaluate(() => document.querySelector("#platformkit").scrollTop); ok("a chapter returned to opens at its heading", top === 0, "scrollTop " + top); await ctx.close(); }
    { const [ctx, page] = await big(desktop(1280, 640)); await open(page, base + "/#platformkit");
      const t = await page.evaluate(() => { const b = document.querySelector(".chapter.on .lede").getBoundingClientRect(); return [b.left + 30, b.top + 10]; });
      await page.mouse.move(t[0], t[1]); await page.mouse.wheel(0, 120); await page.waitForTimeout(1500);
      const a = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, top: document.querySelector(".chapter.on").scrollTop }));
      const b = await page.locator(".art").boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.wheel(0, 120); await page.waitForTimeout(2500);
      const on = await shown(page); ok("the wheel over text that scrolls scrolls it; over the figure it moves the film", a.on === "platformkit" && a.top > 0 && on === "mobile", `over text: ${a.on}, scrolled ${a.top}px; over the figure → ${on}`); await ctx.close(); }
  });
  await group("targets", async () => { // each small control takes a tap about 44 px across, without moving anything
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(); await open(page, base + "/#contact");
    const r = await page.evaluate(() => [...document.querySelectorAll(".steps [data-go]"), document.querySelector("header nav a"), document.getElementById("copy")].map(el => {
      const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      const reach = [[-18, 0], [18, 0], [0, -20], [0, 20]].every(([dx, dy]) => { const t = document.elementFromPoint(x + dx, y + dy); return t && (t === el || el.contains(t)); });
      return `${el.textContent.trim().slice(0, 8)}${reach ? "" : " (small)"}`; }));
    ok("the chapter numbers, the header's Contact and Copy take a tap about 44 px across", !r.some(s => s.includes("small")), r.join(", ")); await ctx.close();
    const bad = [];
    for (const [w, h] of [[844, 340], [412, 380], [780, 280], [390, 664]]) {
      const c = await br.newContext(phone(w, h)), p = await c.newPage(); await open(p, base + "/#ai");
      const s = await p.evaluate(() => ({ top: document.scrollingElement.scrollTop, over: document.scrollingElement.scrollHeight - innerHeight }));
      if (s.top || s.over > 0) bad.push(`${w}x${h}: page scrolls ${s.over}px, at ${s.top}`); await c.close();
    }
    for (const w of [344, 352, 375]) {
      const c = await br.newContext(phone(w, 664)), p = await c.newPage(); await open(p, base + "/#contact");
      const o = await p.evaluate(() => { const c = document.querySelector("#contact"); return c.scrollWidth - c.clientWidth; }); if (o > 0) bad.push(`${w}: Contact pans ${o}px sideways`); await c.close();
    }
    ok("the margins never scroll the page or pan Contact sideways", !bad.length, bad.join("; "));
  });
  await group("hover", async () => { // a tap leaves no hover behind: after tapping 03 and swiping on, only the current number is ink
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), touch = await finger(ctx, page);
    await open(page, base + "/");
    await page.locator('.steps [data-go="2"]').tap(); await page.waitForTimeout(3200); await slowDrag(touch, page, 370, 560, -200); await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, tapped: getComputedStyle(document.querySelector('.steps [data-go="2"]')).color, current: getComputedStyle(document.querySelector('.steps [aria-current="step"]')).color }));
    ok("no hover left by a tap: only the current chapter number is ink", r.on === "mobile" && r.tapped !== r.current, JSON.stringify(r)); await ctx.close();
    const c2 = await br.newContext(desktop(1024, 768, { hasTouch: true })), p2 = await c2.newPage();
    await (await c2.newCDPSession(p2)).send("Emulation.setEmulatedMedia", { features: [{ name: "hover", value: "none" }, { name: "pointer", value: "coarse" }] });
    await open(p2, base + "/");
    const b = await p2.locator('.steps [data-go="2"]').boundingBox(); await p2.mouse.move(10, 10); await p2.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p2.waitForTimeout(400);
    const h = await p2.evaluate(() => ({ hover: matchMedia("(hover: hover)").matches, three: getComputedStyle(document.querySelector('.steps [data-go="2"]')).color, current: getComputedStyle(document.querySelector('.steps [aria-current="step"]')).color }));
    ok("a mouse on a touch-first device (an iPad with a trackpad) still gets hover", !h.hover && h.three === h.current, JSON.stringify(h)); await c2.close();
    // without JavaScript: a desktop mouse gets hover; a tap on a touch screen leaves none behind
    const c3 = await br.newContext(desktop(1280, 800, { javaScriptEnabled: false })), p3 = await c3.newPage(); await p3.goto(base + "/", { waitUntil: "load" });
    const nav = p3.locator("header nav a"), before = await nav.evaluate(a => getComputedStyle(a).color); await nav.hover(); await p3.waitForTimeout(400);
    const after = await nav.evaluate(a => getComputedStyle(a).color); await c3.close();
    const c4 = await br.newContext(phone(390, 664, { javaScriptEnabled: false })), p4 = await c4.newPage(); await p4.goto(base + "/", { waitUntil: "load" });
    const link = p4.locator("#studio .link").first(), muted = await link.evaluate(a => getComputedStyle(a).color); await link.tap(); await p4.waitForTimeout(400);
    const tapped = await link.evaluate(a => getComputedStyle(a).color); await c4.close();
    ok("without JavaScript: a mouse gets hover, a tap on a touch screen leaves none", before !== after && tapped === muted, `mouse ${before} → ${after}; tap ${muted} → ${tapped}`);
  });
  await group("hint", async () => { // the swipe hint is for the first step only: gone after a deep link, and after a reduced-motion swipe
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(); await open(page, base + "/#contact");
    const a = await page.evaluate(() => document.getElementById("hint").classList.contains("gone")); await ctx.close();
    const ctx2 = await br.newContext(phone(390, 664, { reducedMotion: "reduce" })), page2 = await ctx2.newPage(), touch = await finger(ctx2, page2);
    await open(page2, base + "/");
    await touch("touchStart", [[370, 560]]); for (let d = 10; d <= 120; d += 10) await touch("touchMove", [[370, 560 - d]]); await touch("touchEnd", []); await page2.waitForTimeout(1200);
    const b = await page2.evaluate(() => ({ on: document.querySelector(".chapter.on").id, gone: document.getElementById("hint").classList.contains("gone") }));
    ok("the hint goes after a deep link and after a reduced-motion swipe", a && b.gone && b.on === "studio", `deep link: ${a}; reduced motion: ${JSON.stringify(b)}`); await ctx2.close();
  });
  await group("loading", async () => { // on a slow phone (CPU 4x, slow 4G) nothing jumps while the page loads
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => { window.__shifts = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shifts.push(+e.value.toFixed(4)); }).observe({ type: "layout-shift", buffered: true }); });
    await page.goto(base + "/", { waitUntil: "load", timeout: 60000 }); await page.waitForTimeout(5000);
    const shifts = await page.evaluate(() => window.__shifts), total = shifts.reduce((s, v) => s + v, 0);
    ok("loading on a slow phone: layout shift under 0.05", total < 0.05, `total ${total.toFixed(3)} ${JSON.stringify(shifts)}`); await ctx.close();
  });
});
