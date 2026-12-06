# septagon.dev

The Septagon studio's site, served by GitHub Pages at [septagon.dev](https://septagon.dev).

- **What it is:** one static page with no build step. `index.html` holds the page, its styles and its script.
- **The idea:** the logo's seven blades are seven pieces of paper. The page has seven chapters, one per blade, and the
  pieces fold into a figure for each: the logo, a house (the studio), a platform (PlatformKit), a phone (PlatformKit
  Mobile), a server rack (infrastructure), a spark (AI) and an envelope (contact), which opens an email. The small
  logo in the header lights the blade of the chapter the visitor is in.
- **How it moves:** one paused [GSAP](https://gsap.com) timeline holds the whole film, drawn in SVG, with MorphSVG
  reshaping the pieces. Scrolling, dragging, the arrow keys, the chapter links and clicks on the figure move its
  playhead, so everything plays forwards and backwards. The timing follows 19/7, the convergent of e with seven in it.
- **Without motion:** with `prefers-reduced-motion`, the chapters change without animation. Without JavaScript, or if
  the script fails, the page shows the logo still and the chapters as plain text.
- **How it is served:** GitHub Pages from `main`, at the root. `CNAME` names the custom domain, and `.nojekyll` tells
  Pages to serve the files as they are. `404.html` is the not-found page, `og.jpg` the link preview, and `robots.txt`
  and `sitemap.xml` are for crawlers.
- **DNS:** septagon.dev is in Cloudflare; the bare domain and `www` point at GitHub Pages.
- **Nothing third-party:** the font (Instrument Sans, SIL Open Font License 1.1, `fonts/OFL.txt`) and GSAP
  (`vendor/gsap/`, GreenSock's standard "no charge" licence) are served from this site, so a visitor's browser
  contacts no other server.
- **Contact:** the envelope and the "Write to us" buttons open an email to the studio's address, which Cloudflare
  Email Routing delivers.
- **Search engines and AI answers:**
  - Every chapter's text is in the HTML, so crawlers that run no script read all of it.
  - A JSON-LD block in the head says which Septagon this is, since the name is shared. It gives the address, email,
    logo, profiles, the founder with their CV (joao.septagon.dev), and where the studio works (COMUM Cowork, Aveiro).
    Most of it isn't shown on the page. The site's name is Septagon, with septagon.dev as the fallback.
  - `robots.txt` lets every crawler in, AI ones included, and names `sitemap.xml`.
  - Google says its AI answers need nothing more
    ([its guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)), so there is no
    `llms.txt`.

## Changing the page

Edit `index.html`, then preview it locally:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Every change goes through a pull request and a review before `main`, which is what visitors see.

## Testing

`tests/` drives the page in headless Chromium with [Playwright](https://playwright.dev), at the page sizes phones'
browsers really leave, with touch, as well as desktop windows:

```sh
npm install -g playwright          # once; then `npx playwright install chromium`, unless /usr/bin/chromium is there
node tests/run.js                  # every suite, about 15 minutes; exits 1 if anything fails
node tests/touch.js drags,mail     # one suite, some of its groups (a name that matches nothing fails)
node tests/page.js focus --ref 1eda31c    # against another version: a fix's test fails on the commit before it
```

- `fit.js`: every chapter fits at 15 sizes, from an iPhone SE in Safari to desktop. That includes phones held
  sideways with the notch emulated, a split screen and tablets. Nothing runs under the chapter names, and nothing
  scrolls sideways.
- `touch.js`: the film under a finger. Groups:
  - `drags` and `reading`: slow drags on the text, also with text at 170%;
  - `backward`, `glides` and `deeplink`: taps and drags during a glide, and deep links;
  - `gestures`: sideways swipes, short drags and double taps;
  - `mail`: the envelope's email link;
  - `reduced`: reduced motion.
- `page.js`: everything around the film. Groups:
  - `failures`: a missing font, GSAP missing or broken, no JavaScript;
  - `ai`, `names`, `focus` and `copy`: headings' names for screen readers, where focus goes, copying the address;
  - `told`: what a screen reader is told when the chapter changes without a link;
  - `keys`: on enlarged text, up and down read the chapter first; Shift; pinch-zoomed in;
  - `wide`: text at 150–200% on phones never runs past the edge;
  - `forced`: Windows high contrast still marks the current chapter;
  - `scroll`: the fade and the wheel;
  - `targets`, `hover` and `hint`: tap targets, hover after a tap, the swipe hint;
  - `loading`: layout shift on a slow phone;
  - `seo`: the studio's data for search engines, the site's name, `robots.txt` and `sitemap.xml`.
- `visual.js`: desktop, every chapter, compared pixel by pixel with a git ref (`--against`, default `origin/main`).
  It is for changes meant only for phones.

The tests serve the working tree on 127.0.0.1 and write nothing into the repository. Chromium is `$CHROMIUM`,
`/usr/bin/chromium` if present, or Playwright's own. They prove nothing about Safari or a real phone. Pages serves
`tests/` too, like every file here.
