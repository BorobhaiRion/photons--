# photons — Rion Khan Photography Portfolio

A static, multi-page photography portfolio built with hand-written HTML, CSS, and vanilla JavaScript. It was originally a learning project and remains a curated representation of the photographs I have taken.

## Project structure

```
.
├── index.html                 # Home page (hero + full portfolio gallery)
├── favicon.ico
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
│   ├── js/script.js           # Navigation + scroll-reveal behavior
│   └── images/
│       ├── site/              # Hero / about / contact backgrounds
│       ├── portfolio/         # Home gallery (full + small variants)
│       ├── aiub/
│       ├── cat/
│       ├── color/
│       ├── ju/
│       ├── portraits/
│       ├── projects/          # Project hub hero
│       └── ieee/              # IEEE header + event galleries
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
- Images are optimized (resized, metadata stripped, progressive JPEG). The home
  gallery also ships `small/` variants via `srcset` so phones download less.
- All photography is © Rion Khan.

## Local development

No build step is required. Open `index.html` directly, or serve the folder:

```powershell
python -m http.server 8000
```

Then visit <http://localhost:8000>.
