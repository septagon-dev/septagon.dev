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
  Pages to serve the files as they are. `404.html` is the not-found page and `og.jpg` the link preview.
- **DNS:** septagon.dev is in Cloudflare. The bare domain and `www` point at GitHub Pages; the home services moved to
  `home.septagon.dev`.
- **Nothing third-party:** the font (Instrument Sans, SIL Open Font License 1.1, `fonts/OFL.txt`) and GSAP
  (`vendor/gsap/`, GreenSock's standard "no charge" licence) are served from this site, so a visitor's browser
  contacts no other server.
- **Contact:** the envelope and the "Write to us" buttons open an email to the studio's address, which Cloudflare
  Email Routing delivers.

## Changing the page

Edit `index.html`, then preview it locally:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Every change goes through a pull request and a review before `main`, which is what visitors see.
