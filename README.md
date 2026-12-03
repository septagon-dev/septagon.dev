# septagon.dev

The Septagon studio's site, served by GitHub Pages at [septagon.dev](https://septagon.dev).

- **What it is:** one static page with no build step. `index.html` holds the page, its styles and its script. The
  heptagon iris is drawn live by a WebGL fragment shader, and falls back to a static SVG without WebGL.
- **How it is served:** GitHub Pages from `main`, at the root. `CNAME` names the custom domain, and `.nojekyll`
  tells Pages to serve the files as they are.
- **DNS:** septagon.dev is in Cloudflare. The bare domain and `www` point at GitHub Pages; other names are
  unaffected.
- **Fonts:** Unbounded, Instrument Sans and JetBrains Mono are kept in `fonts/` (SIL Open Font License 1.1,
  `fonts/OFL.txt`), so no visitor's browser contacts a font CDN.
- **Contact:** the page's "Book a call" opens an email to the studio's address, which Cloudflare Email Routing
  delivers.

## Changing the page

Edit `index.html`, then preview it locally (add `?gl=any` to let a browser without a GPU, such as a headless one,
run the shader):

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Every change goes through a pull request and a review before `main`, which is what visitors see.
