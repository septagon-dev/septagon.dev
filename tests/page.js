// The page around the film: failures that degrade, focus, copying, the text's scrolling, targets for a finger, hover,
// the hint, loading; and for visitors who don't swipe or don't see the page: headings' names, keys, what a screen reader
// is told, large text, forced colours; and what search engines read. Groups: failures ai names focus told keys wide
// forced copy scroll targets hover hint loading seo.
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
      ok(`plain fallback (${how}): the still logo, plain text, a chapter returned to opens at its heading`, set.top === 60 && set.on && clean && top === 0, JSON.stringify({ ...set, then: top }));
      // only the links work: the hint (scroll, swipe) is gone, and a chapter link takes focus to the chapter's heading
      const f = await page.evaluate(() => ({ focus: document.activeElement.id, hintGone: document.getElementById("hint").classList.contains("gone") }));
      ok(`plain fallback (${how}): no hint; a chapter link moves focus to the chapter's heading`, f.focus === "t-pk" && f.hintGone, JSON.stringify(f)); await ctx.close();
    }
    { // without JavaScript: a plain stacked page that scrolls, no sideways scroll, the still logo coloured
      const ctx = await br.newContext(phone(390, 664, { javaScriptEnabled: false })), page = await ctx.newPage(); await page.goto(base + "/", { waitUntil: "load" });
      const s = await page.evaluate(() => ({ scrolls: document.documentElement.scrollHeight > innerHeight, chapters: [...document.querySelectorAll(".chapter")].filter(c => c.offsetHeight > 0).length, sideways: document.documentElement.scrollWidth > innerWidth }));
      ok("no JavaScript: a stacked page, every chapter, no sideways scroll, the logo coloured", s.scrolls && s.chapters === 7 && !s.sideways && await stillColoured(page), JSON.stringify(s)); await ctx.close();
    }
    { // the plain fallback on the first chapter: no hint to scroll or swipe, which would do nothing (only the links work)
      const ctx = await br.newContext(phone(390, 664)); await ctx.route(/gsap\.min\.js$/, r => r.fulfill({ status: 200, contentType: "text/javascript", body: "" })); const page = await ctx.newPage();
      await page.goto(base + "/", { waitUntil: "load" }); await page.waitForTimeout(800);
      const h = await page.evaluate(() => ({ film: document.documentElement.classList.contains("film"), hintGone: document.getElementById("hint").classList.contains("gone") }));
      ok("plain fallback on the first chapter: no hint", !h.film && h.hintGone, JSON.stringify(h)); await ctx.close();
    }
    { // without JavaScript, or when a script fails, there is no Copy button: it would do nothing
      const got = [];
      for (const [how, o, block] of [["no JavaScript", { javaScriptEnabled: false }, false], ["GSAP fails to load", {}, true]]) {
        const ctx = await br.newContext(phone(390, 664, o)); if (block) await ctx.route(/gsap\.min\.js$/, r => r.abort()); const page = await ctx.newPage();
        await page.goto(base + "/#contact", { waitUntil: "load" }); await page.waitForTimeout(800);
        got.push(`${how}: Copy ${await page.locator("#copy").isVisible() ? "shown" : "hidden"}`); await ctx.close();
      }
      ok("no JavaScript, or GSAP failing: no Copy button", got.every(g => g.endsWith("hidden")), got.join("; "));
    }
  });
  await group("ai", async () => { // the AI heading's name, as a screen reader gets it, stays "on your terms" while its last word turns
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(); await open(page, base + "/#ai");   // shown: a hidden chapter has no name
    const names = new Set(), words = new Set();
    for (let i = 0; i < 24; i++) { await page.waitForTimeout(500); names.add(await page.locator("#ai h2").ariaSnapshot()); words.add(await page.evaluate(() => document.querySelector("#ai .swap").textContent)); }
    ok("the AI heading: one name while the word turns", names.size === 1 && [...names][0].includes("your terms") && words.size > 1, `names ${JSON.stringify([...names])}, ${words.size} words seen`); await ctx.close();
  });
  await group("names", async () => { // each heading is named by its text, as the page has it without the script, with no aria-label
    const plain = await br.newContext(desktop(1280, 800, { javaScriptEnabled: false })), pp = await plain.newPage(); await pp.goto(base + "/", { waitUntil: "load" });
    const want = await pp.evaluate(() => Object.fromEntries([...document.querySelectorAll(".chapter")].map(c => [c.id, c.querySelector("h1, h2").textContent.replace(/\s+/g, " ").trim()]))); await plain.close();
    const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); const bad = [];
    for (const [id, text] of Object.entries(want)) {
      await open(page, base + "/#" + id); const h = page.locator(`#${id} :is(h1, h2)`);
      const snap = await h.ariaSnapshot(), label = await h.getAttribute("aria-label");
      if (!snap.includes(`heading "${text}"`) || label !== null) bad.push(`${id}: ${snap.split("\n")[0]}${label !== null ? " (aria-label)" : ""}`);
    }
    // its copy for screen readers is never copied: dragging from a heading into its text, or Ctrl+A, takes the heading once
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); await open(page, base + "/#studio");
    const hb = await page.locator("#t-studio").boundingBox(), lb = await page.locator("#studio .lede").boundingBox();
    await page.mouse.move(hb.x + 2, hb.y + 10); await page.mouse.down(); await page.mouse.move(lb.x + 60, lb.y + 10, { steps: 8 }); await page.mouse.up();
    await page.keyboard.press("Control+C"); await page.waitForTimeout(200); const drag = await page.evaluate(() => navigator.clipboard.readText());
    await page.keyboard.press("Control+A"); await page.keyboard.press("Control+C"); await page.waitForTimeout(200); const all = await page.evaluate(() => navigator.clipboard.readText());
    const times = t => t.split("built to last").length - 1;
    ok("a heading copies once: dragged into its text, and with Ctrl+A", times(drag) === 1 && times(all) === 1, `drag ×${times(drag)}, Ctrl+A ×${times(all)}`);
    ok("every heading is named by its own text, without aria-label", bad.length === 0, bad.join("; ") || "7 headings"); await ctx.close();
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
    for (const reduced of [false, true]) { // focus on the envelope, then a key that leaves Contact: focus goes to the new chapter's heading
      const ctx = await br.newContext(desktop(1280, 800, reduced ? { reducedMotion: "reduce" } : {})), page = await ctx.newPage(); await open(page, base + "/#contact");
      await page.focus("a.t-mail"); const was = await page.evaluate(() => document.activeElement.classList.contains("t-mail"));
      await page.keyboard.press("ArrowUp"); await page.waitForTimeout(reduced ? 600 : 3500);
      const f = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, focus: document.activeElement.id || document.activeElement.tagName }));
      ok(`focus on the envelope, then ArrowUp${reduced ? " (reduced motion)" : ""}: focus on AI's heading, not the page`, was && f.on === "ai" && f.focus === "t-ai", JSON.stringify(f)); await ctx.close();
    }
    { // focus on the envelope, then the pointer on a chapter name (the film peeks, and the envelope folds) and off it: focus
      // comes back to the envelope with the film
      const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await open(page, base + "/#contact");
      await page.focus("a.t-mail"); await page.locator('.steps a[data-go="5"]').hover(); await page.waitForTimeout(500);
      const mid = await page.evaluate(() => document.activeElement === document.body ? "page" : document.activeElement.getAttribute("class"));
      await page.mouse.move(640, 130); await page.waitForTimeout(1200);
      const f = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, focus: document.activeElement === document.body ? "page" : document.activeElement.getAttribute("class") || document.activeElement.id }));
      ok("focus on the envelope, a peek at AI and back: focus back on the envelope", f.on === "contact" && f.focus === "t-mail", JSON.stringify({ during: mid, ...f })); await ctx.close();
    }
    { // focus on the envelope, then a small wheel nudge over the figure that settles back: focus comes back to the envelope
      const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await open(page, base + "/#contact");
      await page.focus("a.t-mail"); await page.evaluate(() => { window.__left = false; document.querySelector("a.t-mail").addEventListener("focusout", () => { window.__left = true; }); });
      const b = await page.locator("#origami").boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.wheel(0, -29); await page.waitForTimeout(2000);
      const f = await page.evaluate(() => ({ folded: window.__left, on: document.querySelector(".chapter.on").id, focus: document.activeElement === document.body ? "page" : document.activeElement.getAttribute("class") || document.activeElement.id }));
      ok("focus on the envelope, a wheel nudge that settles back: focus back on the envelope", f.folded && f.on === "contact" && f.focus === "t-mail", JSON.stringify(f)); await ctx.close();
    }
    { // a control at the chapter's edge shows its whole focus ring (2 px, 4 px out): the chapter, which clips, leaves room
      const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await open(page, base + "/");
      const r = await page.evaluate(() => { const c = document.querySelector("#home").getBoundingClientRect(), b = document.querySelector("#home .button").getBoundingClientRect(); return { room: Math.round(b.left - c.left) }; });
      ok("the focus ring of a control at the chapter's edge is not cut off", r.room >= 6, `${r.room} px between the chapter's edge and the button`); await ctx.close();
    }
    { // tap Contact, then Copy as it arrives: focus stays on Copy
      const ctx = await br.newContext(phone(390, 664)); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); const page = await ctx.newPage();
      await open(page, base + "/");
      await page.locator("header nav a").first().tap(); await page.waitForTimeout(1900); await page.locator("#copy").tap(); await page.waitForTimeout(3500);
      const f = await page.evaluate(() => ({ on: document.querySelector(".chapter.on").id, focus: document.activeElement.id }));
      ok("tap Contact, then Copy as it arrives: focus stays on Copy", f.on === "contact" && f.focus === "copy", JSON.stringify(f)); await ctx.close(); }
  });
  await group("told", async () => { // a chapter reached without a link is said, politely; one reached by a link moves focus instead
    const said = page => page.evaluate(() => document.getElementById("said")?.textContent ?? "(no region)");
    const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); const got = {};
    await open(page, base + "/"); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("ArrowDown"); await settled(page, "studio"); got.key = await said(page);
    await page.locator("#origami").click(); await settled(page, "platformkit"); got.figure = await said(page);
    await page.mouse.move(640, 400); await page.mouse.wheel(0, 150); await settled(page, "mobile"); got.wheel = await said(page);
    await page.focus('.steps a[data-go="5"]'); await page.keyboard.press("Enter"); await settled(page, "ai"); got.link = [await said(page), await page.evaluate(() => document.activeElement.id)];
    await open(page, base + "/#contact"); got.deep = await said(page);
    await open(page, base + "/"); await page.waitForTimeout(1500); got.load = await said(page); await ctx.close();
    const ctx2 = await br.newContext(desktop(1280, 800, { reducedMotion: "reduce" })), page2 = await ctx2.newPage(); await open(page2, base + "/");
    await page2.evaluate(() => document.activeElement.blur()); await page2.keyboard.press("ArrowDown"); await page2.waitForTimeout(500); got.reduced = await said(page2); await ctx2.close();
    ok("said: a key, the figure, the wheel and a deep link; not a link (focus moves), nor the first chapter on load",
      got.key === "Chapter 2 of 7: Studio" && got.figure === "Chapter 3 of 7: PlatformKit" && got.wheel === "Chapter 4 of 7: Mobile" && got.link[0] === "" && got.link[1] === "t-ai"
      && got.deep === "Chapter 7 of 7: Contact" && got.load === "" && got.reduced === "Chapter 2 of 7: Studio", JSON.stringify(got));
  });
  await group("keys", async () => { // enlarged text: up and down read the chapter before they turn the page, as the wheel does
    for (const reduced of [false, true]) {
      const ctx = await br.newContext(desktop(1280, 800, reduced ? { reducedMotion: "reduce" } : {})); await bigText(ctx, 200); const page = await ctx.newPage();
      await open(page, base + "/#studio"); await page.focus("#t-studio");
      const top = () => page.evaluate(() => Math.round(document.querySelector("#studio").scrollTop));
      const at = async () => { let a = -1; for (let b = await top(); b !== a; b = await top()) { a = b; await page.waitForTimeout(200); } return [await shown(page), a]; }, r = {};   // once the scroll stops
      await page.keyboard.press("ArrowDown"); r.down = await at();
      await page.keyboard.press("ArrowUp"); r.up = await at();
      await page.keyboard.press("Space"); r.space = await at();
      await page.keyboard.press("PageDown"); await page.waitForTimeout(2500); r.pageDown = await at();
      const good = r.down[0] === "studio" && r.down[1] > 0 && r.up[0] === "studio" && r.up[1] === 0 && r.space[0] === "studio" && r.space[1] > r.down[1] && r.pageDown[0] === "platformkit";
      ok(`text at 200%${reduced ? ", reduced motion" : ""}: ↓ and ↑ scroll the text, Space reads on, at its end Page Down turns the page`, good, JSON.stringify(r)); await ctx.close();
    }
    { // Shift: Shift+Space goes back; Shift and an arrow is left to the browser (selecting)
      const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await open(page, base + "/#studio"); await page.focus("#t-studio");
      await page.keyboard.press("Shift+ArrowDown"); await page.waitForTimeout(1500); const a = await shown(page);
      await page.keyboard.press("Shift+Space"); await page.waitForTimeout(2500); const b = await shown(page);
      await page.keyboard.press("Shift+PageDown"); await page.waitForTimeout(2500); const c = await shown(page);
      ok("Shift+ArrowDown stays; Shift+Space goes back; Shift+PageDown goes on", a === "studio" && b === "home" && c === "studio", `${a}, then ${b}, then ${c}`); await ctx.close();
    }
    { // the first and last chapters, text at 200%
      const ctx = await br.newContext(desktop(1280, 800)); await bigText(ctx, 200); const page = await ctx.newPage();
      const top = id => page.evaluate(i => Math.round(document.getElementById(i).scrollTop), id);
      const rest = async id => { let a = -1; for (let b = await top(id); b !== a; b = await top(id)) { a = b; await page.waitForTimeout(200); } return a; };
      // End on the last chapter takes its text to the end
      await open(page, base + "/#contact"); await page.focus("#t-contact"); await page.keyboard.press("End"); const end = [await shown(page), await rest("contact")];
      ok("text at 200%: End on the last chapter reads to its end", end[0] === "contact" && end[1] > 0, JSON.stringify(end));
      // at the end of the last chapter's text, ↓ moves nothing and starts no glide, so ↑ at once scrolls back up
      await open(page, base + "/#contact"); await page.focus("#t-contact");
      const bottom = await page.evaluate(() => { const c = document.getElementById("contact"); c.scrollTop = c.scrollHeight; return Math.round(c.scrollTop); });
      await page.keyboard.press("ArrowDown"); await page.waitForTimeout(60); await page.keyboard.press("ArrowUp"); await page.waitForTimeout(1500);
      const after = [await shown(page), await rest("contact")];
      ok("text at 200%, at the end of the last chapter: ↓ then ↑ at once scrolls back up", bottom > 0 && after[0] === "contact" && after[1] < bottom, JSON.stringify({ bottom, after }));
      // Home on the first chapter takes its text back to the top
      await open(page, base + "/"); await page.focus("#t-home"); await page.keyboard.press("PageDown"); const down = await rest("home");
      await page.keyboard.press("Home"); await page.waitForTimeout(300); const home = [await shown(page), await rest("home")];
      ok("text at 200%: Home on the first chapter goes to its top", down > 0 && home[0] === "home" && home[1] === 0, JSON.stringify({ down, home })); await ctx.close();
    }
    { // a deep link, and a key that moves nothing before its glide starts (Home on the first chapter): the film stays
      const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage();
      await page.goto(base + "/#contact", { waitUntil: "load" }); await page.waitForTimeout(300);
      const before = await page.evaluate(() => performance.now()); await page.keyboard.press("Home"); await page.waitForTimeout(3500);
      const on = await shown(page);
      ok("a deep link, then Home before its glide: the film stays on the first chapter", before < 1050 && on === "home", `key at ${Math.round(before)} ms, then on ${on}`); await ctx.close();
    }
    { // the same with text at 200%: ↓ before the glide reads the first chapter's text, and the film stays there
      const ctx = await br.newContext(desktop(1280, 800)); await bigText(ctx, 200); const page = await ctx.newPage();
      await page.goto(base + "/#contact", { waitUntil: "load" }); await page.waitForTimeout(300);
      const before = await page.evaluate(() => performance.now()); await page.keyboard.press("ArrowDown"); await page.waitForTimeout(3500);
      const r = await page.evaluate(() => [document.querySelector(".chapter.on").id, Math.round(document.getElementById("home").scrollTop)]);
      ok("a deep link, text at 200%, then ↓ before its glide: the first chapter's text scrolls and the film stays", before < 1050 && r[0] === "home" && r[1] > 0, `key at ${Math.round(before)} ms, then on ${r[0]}, text at ${r[1]} px`); await ctx.close();
    }
    { // a held key: ↓ on a chapter that fits turns the page once; its repeats leave the next chapter's text where it starts
      const ctx = await br.newContext(desktop(1280, 800)); await bigText(ctx, 200); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
      await open(page, base + "/#mobile");
      const fits = await page.evaluate(() => { const c = document.getElementById("mobile"), n = document.getElementById("infrastructure"); return [c.scrollHeight - c.clientHeight <= 2, n.scrollHeight - n.clientHeight > 20]; });
      const k = { key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 };
      await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...k });
      for (let i = 0; i < 50; i++) { await page.waitForTimeout(50); await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", autoRepeat: true, ...k }); }
      await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...k }); await page.waitForTimeout(800);
      const r = await page.evaluate(() => [document.querySelector(".chapter.on").id, Math.round(document.getElementById("infrastructure").scrollTop)]);
      ok("text at 200%, ↓ held for 2.5 s on Mobile: one chapter on, Infrastructure's text at its top", fits[0] && fits[1] && r[0] === "infrastructure" && r[1] === 0, JSON.stringify({ mobileFits: fits[0], nextTall: fits[1], on: r[0], scrollTop: r[1] })); await ctx.close();
    }
    { // pinch-zoomed in (the visual viewport scaled): the wheel and the keys pan the page, not the film
      const ctx = await br.newContext(desktop(1280, 800)); await ctx.addInitScript(() => Object.defineProperty(VisualViewport.prototype, "scale", { get: () => 2 }));
      const page = await ctx.newPage(); await open(page, base + "/#studio");
      await page.mouse.move(640, 400); await page.mouse.wheel(0, 150); await page.waitForTimeout(1500); const a = await shown(page);
      await page.keyboard.press("ArrowDown"); await page.waitForTimeout(1500); const b = await shown(page);
      ok("zoomed in: the wheel and ArrowDown leave the chapter as it is", a === "studio" && b === "studio", `wheel → ${a}, ArrowDown → ${b}`); await ctx.close();
    }
  });
  await group("wide", async () => { // large text on phones: no word runs past the chapter's edge (it would be cut off)
    const res = [];
    for (const [w, h, pct] of [[390, 664, 170], [390, 664, 200], [360, 640, 150], [360, 640, 200], [320, 568, 200]]) {
      const ctx = await br.newContext(phone(w, h)); await bigText(ctx, pct); const page = await ctx.newPage(); const cut = [];
      for (const id of ["home", "studio", "platformkit", "mobile", "infrastructure", "ai", "contact"]) {
        await open(page, base + "/#" + id);
        cut.push(...await page.evaluate(i => {
          const c = document.getElementById(i), edge = c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight), out = [], r = document.createRange();
          const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
          for (let t; (t = walk.nextNode());) {
            if (t.parentElement.closest(".sr, svg")) continue;
            for (const m of t.textContent.matchAll(/\S+/g)) { r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); const b = r.getBoundingClientRect(); if (b.width && b.right > edge + 0.5) out.push(`${i}: "${m[0]}" ${Math.round(b.right - edge)} px`); }
          }
          return out;
        }, id));
      }
      res.push(`${w}x${h} at ${pct}%: ${cut.length ? cut.join(", ") : "fits"}`); await ctx.close();
    }
    ok("text at 150-200% on phones 320-390 px wide: no word past the chapter's edge", res.every(r => r.endsWith("fits")), res.join("; "));
  });
  await group("forced", async () => { // forced colours (Windows high contrast): the current chapter is still marked
    const ctx = await br.newContext(desktop(1280, 800, { forcedColors: "active" })), page = await ctx.newPage(); await open(page, base + "/#studio");
    const r = await page.evaluate(() => { const bar = document.querySelector(".steps .underline"), cur = document.querySelector('.steps a[aria-current="step"]');
      return { bar: getComputedStyle(bar).backgroundColor, page: getComputedStyle(document.body).backgroundColor, line: getComputedStyle(cur).textDecorationLine }; });
    ok("forced colours: the playhead under the current chapter shows, and its name is underlined", r.bar !== r.page && r.line === "underline", JSON.stringify(r)); await ctx.close();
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
    { // what a screen reader was told goes when the button goes back to "Copy"
      const ctx = await br.newContext(phone(390, 664)); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); const page = await ctx.newPage(); await open(page, base + "/#contact");
      await page.locator("#copy").tap(); await page.waitForTimeout(300); const a = await page.evaluate(() => document.getElementById("copy-status").textContent);
      await page.waitForTimeout(3000); const b = await page.evaluate(() => [document.getElementById("copy").textContent, document.getElementById("copy-status").textContent]);
      ok("the copy status clears when the button says Copy again", a !== "" && b[0] === "Copy" && b[1] === "", `"${a}", then "${b[0]}" / "${b[1]}"`); await ctx.close();
    }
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
    // a key that moves nothing (Home on the first chapter) leaves the hint; a wheel nudge after it, which settles back, takes it away
    const ctx3 = await br.newContext(desktop(1280, 800)), page3 = await ctx3.newPage(); await open(page3, base + "/");
    await page3.keyboard.press("Home"); await page3.waitForTimeout(300); const c = await page3.evaluate(() => document.getElementById("hint").classList.contains("gone"));
    const fig = await page3.locator("#origami").boundingBox(); await page3.mouse.move(fig.x + fig.width / 2, fig.y + fig.height / 2); await page3.mouse.wheel(0, 29); await page3.waitForTimeout(1500);
    const d = await page3.evaluate(() => ({ on: document.querySelector(".chapter.on").id, gone: document.getElementById("hint").classList.contains("gone") }));
    ok("Home on the first chapter leaves the hint; a wheel nudge after it takes it away", !c && d.on === "home" && d.gone, JSON.stringify({ afterHome: c ? "gone" : "shown", ...d })); await ctx3.close();
  });
  await group("loading", async () => { // on a slow phone (CPU 4x, slow 4G) nothing jumps while the page loads
    const ctx = await br.newContext(phone(390, 664)), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => { window.__shifts = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shifts.push(+e.value.toFixed(4)); }).observe({ type: "layout-shift", buffered: true }); });
    await page.goto(base + "/", { waitUntil: "load", timeout: 60000 }); await page.waitForTimeout(5000);
    const shifts = await page.evaluate(() => window.__shifts), total = shifts.reduce((s, v) => s + v, 0);
    ok("loading on a slow phone: layout shift under 0.05", total < 0.05, `total ${total.toFixed(3)} ${JSON.stringify(shifts)}`); await ctx.close();
  });
  await group("seo", async () => { // what search engines and AI answers read: which Septagon this is, the site's name, the sitemap
    const ctx = await br.newContext(desktop(1280, 800)), page = await ctx.newPage(); await page.goto(base + "/", { waitUntil: "load" });
    const d = await page.evaluate(() => {
      const graph = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(s => { const j = JSON.parse(s.textContent); return j["@graph"] || [j]; });
      return { org: graph.find(x => x["@type"] === "Organization"), site: graph.find(x => x["@type"] === "WebSite"),
        siteName: document.querySelector('meta[property="og:site_name"]')?.content, canonical: document.querySelector('link[rel="canonical"]').href,
        mail: document.getElementById("mail").href.replace(/^mailto:|\?.*$/g, "") };
    });
    // each part by name, so a failure says which
    const o = d.org || {}, want = {
      name: o.name === "Septagon", url: o.url === d.canonical, email: o.email === d.mail,
      founder: o.founder?.name === "João Rufino" && o.founder?.url === "https://joao.septagon.dev",
      address: o.address?.addressLocality === "Aveiro" && o.address?.addressCountry === "PT",
      location: o.location?.name === "COMUM Cowork" && o.location?.url === "https://comumcowork.com/" && o.location?.address?.addressLocality === "Aveiro",
      sameAs: ["https://github.com/septagon-oss", "https://www.linkedin.com/company/septagondev"].every(u => (o.sameAs || []).includes(u)) };
    const wrong = d.org ? Object.keys(want).filter(k => !want[k]) : ["no Organization"];
    ok("the studio's data: Septagon at its address, with its email, founder and CV, place (COMUM Cowork, Aveiro) and profiles", !wrong.length, wrong.length ? `wrong: ${wrong.join(", ")}` : "");
    // fetched as the browser would (its user agent and proxy), so --url against the live site sees what a visitor gets
    const get = async p => { const r = await ctx.request.get(base + p, { timeout: 15000 }); return { status: r.status(), ok: r.ok(), body: r.ok() ? await r.body() : Buffer.alloc(0) }; };
    // the logo: an absolute URL on this site (a URL or an ImageObject), served here, a PNG at least 112 px square (Google's
    // minimum for a logo)
    const src = typeof o.logo === "string" ? o.logo : o.logo?.url; let at = null; try { at = new URL(src); } catch {}
    const logo = at && at.origin === new URL(d.canonical).origin ? await get(at.pathname) : null, buf = logo?.body;
    const size = buf && buf.length > 24 && buf.toString("ascii", 1, 4) === "PNG" ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : null;
    ok("the studio's logo: served, a PNG of at least 112 px", !!size && size[0] >= 112 && size[1] >= 112, JSON.stringify({ logo: src || null, size }));
    ok("the site's name: Septagon, in its data and its link preview, the domain as its fallback", d.site?.name === "Septagon" && d.siteName === "Septagon" && d.site?.url === d.canonical
      && [].concat(d.site?.alternateName || []).includes("septagon.dev"), JSON.stringify({ site: d.site?.name, alternate: d.site?.alternateName, url: d.site?.url, siteName: d.siteName }));
    // robots.txt, rule by rule (each within its line): every crawler, only tests/ left out, no content signal saying no
    // (as a CDN might add), the sitemap named
    const robots = await get("/robots.txt"), rt = robots.body.toString("utf8");
    const rules = [...rt.matchAll(/^[ \t\uFEFF]*(user-agent|allow|disallow)[ \t]*:[ \t]*(\S*)/gim)].map(m => `${m[1].toLowerCase()}: ${m[2]}`);
    ok("robots.txt: every crawler welcome (only tests/ left out), the sitemap named", robots.ok && JSON.stringify(rules) === JSON.stringify(["user-agent: *", "disallow: /tests/"])
      && /^[ \t\uFEFF]*sitemap[ \t]*:[ \t]*https:\/\/septagon\.dev\/sitemap\.xml[ \t]*\r?$/im.test(rt) && !/^[ \t]*content-signal[ \t]*:.*=[ \t]*no\b/im.test(rt),
      JSON.stringify({ status: robots.status, rules, start: rt.slice(0, 200) }));
    // the sitemap parses as XML in the sitemaps namespace and lists the canonical address alone
    const map = await get("/sitemap.xml"), sm = await page.evaluate(x => { const doc = new DOMParser().parseFromString(x, "application/xml");
      return { error: !!doc.querySelector("parsererror"), root: doc.documentElement.localName, locs: [...doc.getElementsByTagNameNS("http://www.sitemaps.org/schemas/sitemap/0.9", "loc")].map(l => l.textContent.trim()) }; }, map.body.toString("utf8"));
    ok("sitemap.xml: valid, the canonical address", map.ok && !sm.error && sm.root === "urlset" && sm.locs.length === 1 && sm.locs[0] === d.canonical, JSON.stringify({ status: map.status, ...sm }));
    await ctx.close();
  });
});
