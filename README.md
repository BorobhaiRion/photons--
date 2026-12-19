# photons — Rion Khan Photography Portfolio

A static, multi-page photography portfolio built with hand-written HTML, CSS, and vanilla JavaScript. It was originally a learning project and remains a curated representation of the photographs I have taken.

## Project structure

```
.
├── index.html                 # Home page (hero + full portfolio gallery)
├── 404.html                   # Shown by Netlify for any missing address
├── netlify.toml               # Cache and security headers for Netlify
├── sitemap.xml  robots.txt    # For search engines
├── favicon.ico                # Also assets/images/favicon.svg + apple-touch-icon.png
├── pages/                     # All secondary pages
│   ├── projects.html          # Project hub / redirect page
│   ├── about.html             # About, education, experience, skills
│   ├── contact.html
│   ├── ieee.html              # IEEE portfolio + "My Work at IEEE"
│   ├── aiub.html
│   ├── cat.html
│   ├── color.html
│   ├── esclusioni.html        # Portraits
│   ├── Ips_Typographus.html   # JU
│   └── panorami_dal_93.html   # Familia (coming soon)
├── assets/                    # Everything the website loads
│   ├── css/style.css          # Design system and all page styles
│   ├── js/script.js           # Navigation, menus, film strips, motion, lightbox, analytics
│   ├── fonts/                 # Cormorant Garamond + Montserrat (WOFF2, SIL OFL)
│   └── images/                # Each folder has an opt/ folder of AVIF sizes
│       ├── site/              # Hero / about / contact photos
│       ├── portfolio/         # Home gallery
│       ├── aiub/
│       ├── cat/
│       ├── color/
│       ├── ju/
│       ├── portraits/
│       ├── projects/          # Project hub hero
│       ├── og/                # 1200×630 link-preview images, one per page
│       └── ieee/              # IEEE header + event galleries
├── tools/build_images.py      # Makes the AVIF sizes and <picture> tags
└── source/                    # Original masters (not loaded by the site)
    ├── aiub/  cat/  color/  ieee/  ju/  portfolio/
    ├── portraits/  selected/  besst/  site/
    └── ...
```

### Conventions

- **`assets/` is the only folder the website references.** Every image in
  `assets/images/` is used by at least one page; there are no orphans or
  duplicate assets.
- **`source/` holds original high-resolution masters** kept for future edits.
  It is not linked from any page and can be moved or excluded before deploying.
- Every photo is a JPEG (at most 2200px, metadata stripped) plus AVIF copies
  800, 1200, 1600 and 2000px wide in an `opt/` folder beside it. Pages load
  them through `<picture>` tags, so each screen downloads the smallest size
  that is still sharp; the JPEG is the fallback for browsers without AVIF.
- Header photos are real `<img class="hero-media">` elements (not CSS
  backgrounds), so they get the same treatment and load first.
- Fonts are served from `assets/fonts/` (Latin subset only), and Google
  Analytics loads after the page has finished loading.
- Gallery photos carry a tiny blurred preview in the page (`--lqip`), so
  something shows at once while the photo loads. The image script writes it.
- Every gallery photo opens in a full-screen viewer (arrows, swipe, Esc).
  Motion respects the "reduce motion" setting, and the tilt and View cursor
  only appear with a mouse.
- Each project page ends with previous / next links in the hub's order
  (The Portraits → Jahangirnagar → AIUB → Cats → Colors → IEEE) and three
  footer cards. Familia stays out of both until it is ready.
- Every page has a description, a canonical link and Open Graph / Twitter
  tags for link previews, pointing at <https://ggbororbhai.netlify.app>.
- All photography is © Rion Khan.

## Adding or changing a photo

1. Put the JPEG in the right folder under `assets/images/`.
2. Add a normal tag to the page, inside the layout you want, for example:
   ```html
   <img src="../assets/images/ju/new.jpg" width="2000" height="1333"
        alt="What the photo shows" loading="lazy" decoding="async">
   ```
3. Run the image script (needs Pillow 11.2 or newer: `python -m pip install --upgrade pillow`):
   ```powershell
   python tools/build_images.py
   ```
   It makes the AVIF sizes, wraps the new `<img>` in a `<picture>` and adds
   its blurred preview. Write a real `alt` that says what the photo shows:
   it is read aloud to blind visitors and shown as the caption in the viewer.
   `--check` shows what it would do, `--prune` deletes sizes whose JPEG is
   gone, and `--force` re-encodes everything.

Netlify tells browsers to keep photos for 30 days (see `netlify.toml`). If you
replace a photo but keep its file name, returning visitors may see the old one
for a while; a new file name updates at once.

## Adding a page

Copy a project page, then add it to `sitemap.xml`, give it a link-preview image
in `assets/images/og/` (1200×630 JPEG), and update the previous / next links
and footer cards of its neighbours.

## Local development

No build step is required. Open `index.html` directly, or serve the folder:

```powershell
python -m http.server 8000
```

Then visit <http://localhost:8000>.
