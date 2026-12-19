#!/usr/bin/env python3
"""
Make responsive AVIF copies of the site's photos and wire them into the pages.

    python tools/build_images.py            make missing sizes, upgrade new <img> tags
    python tools/build_images.py --check    report what would change, write nothing
    python tools/build_images.py --force    re-encode every size
    python tools/build_images.py --prune    also delete sizes whose original is gone

What it does
------------
1. Every JPEG under assets/images/ gets AVIF copies 800, 1200, 1600 and 2000px
   wide (never wider than the original) in an opt/ folder beside it:
       assets/images/ju/moon.jpg  ->  assets/images/ju/opt/moon-800.avif, ...
   A size is re-made only when it is missing or older than its JPEG.

2. In every page, a plain <img> that points at assets/images/*.jpg and is not
   already inside a <picture> is wrapped in one. The browser then picks the
   smallest AVIF that is still sharp on that screen; the JPEG stays as the
   fallback for browsers without AVIF. The `sizes` value (how wide the photo is
   drawn) comes from, in order:
     - a sizes="" attribute already on the <img>
     - the nearest layout class around it, see SIZES below
     - DEFAULT_SIZES
   An <img class="hero-media"> is a header photo: it fills the header's height,
   so its `sizes` is worked out from the photo's shape and the header's height.

3. Every gallery <picture> gets a tiny blurred preview of its photo (a 24px
   WebP of about 300 bytes, written into the page as --lqip). It shows at once
   while the real photo loads, then the photo fades in over it. Header photos
   and project cards are skipped. Re-running the script keeps these up to date.

To add a photo
--------------
Put the JPEG in assets/images/<folder>/, add a normal tag to the page, e.g.
    <img src="../assets/images/ju/new.jpg" width="2000" height="1333"
         alt="What the photo shows" loading="lazy" decoding="async">
then run this script. To redo a <picture>, replace it with a plain <img>.

Needs Pillow 11.2 or newer (for AVIF):  python -m pip install --upgrade pillow
"""
from __future__ import annotations

import argparse
import base64
import io
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from urllib.parse import quote, unquote

try:
    from PIL import Image, ImageOps, features
except ImportError:
    sys.exit("Pillow is not installed. Run: python -m pip install --upgrade pillow")

ROOT = Path(__file__).resolve().parent.parent
IMAGES = ROOT / "assets" / "images"
CSS = ROOT / "assets" / "css" / "style.css"

WIDTHS = (800, 1200, 1600, 2000)
QUALITY = 64  # 55 smooths away the grain in dark shadows; 64 keeps it
SPEED = 6

# How wide a gallery photo is drawn, by the layout class it sits in.
# 90vw is the page width minus the side gutters; 1180px is the content width.
SIZES = {
    "projcard-bg": "(max-width: 660px) 90vw, (max-width: 1000px) 45vw, 400px",
    "ipscontainerver1": "(max-width: 1310px) 90vw, 1180px",
    "ipscontainerleftnowr": "(max-width: 720px) 90vw, (max-width: 1310px) 45vw, 580px",
    "ipscontainerrightnowr": "(max-width: 720px) 90vw, (max-width: 1310px) 45vw, 580px",
    "ipsdoubleimgleft": "(max-width: 720px) 90vw, (max-width: 1310px) 45vw, 580px",
    "ipsdoubleimgright": "(max-width: 720px) 90vw, (max-width: 1310px) 45vw, 580px",
    "ipsverticalcontainertop": "(max-width: 956px) 90vw, 860px",
    "ipsverticalcontainerbottom": "(max-width: 956px) 90vw, 860px",
    "ipscontainerbottomleft": "(max-width: 720px) 90vw, (max-width: 1310px) 28vw, 360px",
    "ipscontainerbottomright": "(max-width: 720px) 90vw, (max-width: 1310px) 62vw, 800px",
    "singleorizimg": "(max-width: 1000px) 90vw, 900px",
    "esclusionicontainerleft": "(max-width: 720px) 90vw, (max-width: 1310px) 45vw, 560px",
    "ieee-gallery": "(max-width: 560px) 90vw, (max-width: 1024px) 45vw, (max-width: 1310px) 30vw, 380px",
}
DEFAULT_SIZES = "(max-width: 1310px) 90vw, 1180px"

# Share of the screen height each kind of header takes (see style.css).
HERO_HEIGHT = {
    "homeheader": 1.0,
    "aboutheader": 1.0,
    "contactheader": 1.0,
    "projheader": 0.92,
    "insideprojheader": 0.72,
}

IMG_TAG = re.compile(r"<img\b[^>]*>", re.I)
CLASS_ATTR = re.compile(r'class="([^"]*)"')
HEADER_TAG = re.compile(r"<header\b[^>]*>", re.I)


# ---------------------------------------------------------------- images ----

def slug(stem: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "-", stem).strip("-")


def originals() -> list[Path]:
    return sorted(
        p for p in IMAGES.rglob("*")
        if p.suffix.lower() in (".jpg", ".jpeg")
        and not {"opt", "og"} & set(p.relative_to(IMAGES).parts)  # og/: link-preview images, served as JPEG
    )


_size_cache: dict[Path, tuple[int, int]] = {}


def image_size(path: Path) -> tuple[int, int]:
    if path not in _size_cache:
        with Image.open(path) as im:
            _size_cache[path] = ImageOps.exif_transpose(im).size
    return _size_cache[path]


def variant_widths(width: int) -> list[int]:
    widths = [w for w in WIDTHS if w < width]
    top = min(width, WIDTHS[-1])
    if top not in widths:
        widths.append(top)
    return widths


def variant_path(src: Path, width: int) -> Path:
    return src.parent / "opt" / f"{slug(src.stem)}-{width}.avif"


def encode(job: tuple[Path, int, Path]) -> Path:
    src, width, dst = job
    with Image.open(src) as im:
        icc = im.info.get("icc_profile")
        im = ImageOps.exif_transpose(im).convert("RGB")
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        dst.parent.mkdir(exist_ok=True)
        extra = {"icc_profile": icc} if icc else {}
        tmp = dst.with_suffix(".tmp")
        im.save(tmp, "AVIF", quality=QUALITY, speed=SPEED, **extra)
        os.replace(tmp, dst)
    return dst


def build_images(force: bool, check: bool, prune: bool) -> None:
    jobs, expected = [], set()
    for src in originals():
        for w in variant_widths(image_size(src)[0]):
            dst = variant_path(src, w)
            expected.add(dst)
            if force or not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime:
                jobs.append((src, w, dst))

    orphans = [p for p in IMAGES.rglob("opt/*.avif") if p not in expected]
    print(f"Images: {len(expected)} sizes, {len(jobs)} to make, {len(orphans)} without an original")
    for p in orphans:
        print(f"  no original: {p.relative_to(ROOT).as_posix()}" + ("  (deleting)" if prune and not check else ""))
        if prune and not check:
            p.unlink()
    if check or not jobs:
        return
    with ProcessPoolExecutor() as pool:
        for i, dst in enumerate(pool.map(encode, jobs, chunksize=4), 1):
            if i % 25 == 0 or i == len(jobs):
                print(f"  {i}/{len(jobs)}  {dst.relative_to(ROOT).as_posix()}")


# ----------------------------------------------------------------- pages ----

def resolve(src: str) -> tuple[str, Path] | None:
    """'../assets/images/ju/moon.jpg' -> ('../', <path of moon.jpg>)."""
    i = src.find("assets/images/")
    if i < 0 or not src.lower().endswith((".jpg", ".jpeg")):
        return None
    return src[:i], IMAGES / unquote(src[i + len("assets/images/"):])


def srcset_for(prefix: str, file: Path) -> str:
    parts = []
    for w in variant_widths(image_size(file)[0]):
        rel = variant_path(file, w).relative_to(IMAGES).as_posix()
        parts.append(f"{prefix}assets/images/{quote(rel)} {w}w")
    return ", ".join(parts)


def layout_sizes(html: str, pos: int, own: list[str]) -> str:
    for c in own:
        if c in SIZES:
            return SIZES[c]
    for m in reversed(list(CLASS_ATTR.finditer(html, 0, pos))):
        for c in m.group(1).split():
            if c in SIZES:
                return SIZES[c]
    return DEFAULT_SIZES


def hero_sizes(html: str, pos: int, file: Path) -> str:
    share = 1.0
    headers = list(HEADER_TAG.finditer(html, 0, pos))
    if headers:
        m = CLASS_ATTR.search(headers[-1].group(0))
        for c in (m.group(1).split() if m else []):
            share = HERO_HEIGHT.get(c, share)
    w, h = image_size(file)
    ratio = round(w / h * share * 100)
    # On screens narrower than the photo's drawn shape, the photo is as wide as
    # the header is tall times its aspect ratio; otherwise it is the screen width.
    return f"(max-aspect-ratio: {ratio}/100) {ratio}vh, 100vw"


def attr(tag: str, name: str) -> str | None:
    m = re.search(rf'\s{name}="([^"]*)"', tag)
    return m.group(1) if m else None


def drop_attr(tag: str, name: str) -> str:
    return re.sub(rf'\s{name}="[^"]*"', "", tag)


def upgrade_page(path: Path, check: bool) -> int:
    html = path.read_text(encoding="utf-8")
    out, last, count = [], 0, 0
    for m in IMG_TAG.finditer(html):
        tag, pos = m.group(0), m.start()
        if html.rfind("<picture", 0, pos) > html.rfind("</picture>", 0, pos):
            continue  # already inside a <picture>
        src = attr(tag, "src")
        found = resolve(src) if src else None
        if not found:
            continue
        prefix, file = found
        if not file.exists():
            print(f"  missing photo in {path.name}: {src}")
            continue

        classes = (attr(tag, "class") or "").split()
        hero = "hero-media" in classes
        if hero:
            sizes = hero_sizes(html, pos, file)
            classes.remove("hero-media")
            img = drop_attr(drop_attr(tag, "class"), "loading")
            if classes:
                img = img.replace("<img", f'<img class="{" ".join(classes)}"', 1)
            if "fetchpriority=" not in img:
                img = img.replace("<img", '<img fetchpriority="high"', 1)
        else:
            sizes = attr(tag, "sizes") or layout_sizes(html, pos, classes)
            img = tag
        img = drop_attr(drop_attr(img, "srcset"), "sizes")

        line_start = html.rfind("\n", 0, pos) + 1
        indent = html[line_start:pos] if html[line_start:pos].strip() == "" else ""
        open_tag = '<picture class="hero-media">' if hero else "<picture>"
        new = (
            f"{open_tag}\n"
            f'{indent}    <source type="image/avif" srcset="{srcset_for(prefix, file)}" sizes="{sizes}">\n'
            f"{indent}    {img}\n"
            f"{indent}</picture>"
        )
        out.append(html[last:pos])
        out.append(new)
        last = m.end()
        count += 1

    if count and not check:
        out.append(html[last:])
        path.write_text("".join(out), encoding="utf-8", newline="\n")
    return count


PICTURE = re.compile(r'<picture\b([^>]*)>(.*?)</picture>', re.S)
_lqip_cache: dict[Path, str] = {}


def placeholder(file: Path) -> str:
    """A tiny WebP of the photo as a data URI, blurred by the browser when shown."""
    if file not in _lqip_cache:
        with Image.open(file) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((24, 24))
            buf = io.BytesIO()
            im.save(buf, "WEBP", quality=40)
        _lqip_cache[file] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    return _lqip_cache[file]


def add_placeholders(path: Path, check: bool) -> int:
    html = path.read_text(encoding="utf-8")
    changed = 0

    def fix(m: re.Match) -> str:
        nonlocal changed
        attrs, body = m.group(1), m.group(2)
        img = IMG_TAG.search(body)
        src = attr(img.group(0), "src") if img else None
        found = resolve(src) if src else None
        skip = 'hero-media' in attrs or 'projcard-bg' in (img.group(0) if img else "")
        if skip or not found or not found[1].exists():
            return m.group(0)
        new_attrs = drop_attr(attrs, "style") + f' style="--lqip: url({placeholder(found[1])})"'
        if new_attrs != attrs:
            changed += 1
        return f"<picture{new_attrs}>{body}</picture>"

    new_html = PICTURE.sub(fix, html)
    if changed and not check:
        path.write_text(new_html, encoding="utf-8", newline="\n")
    return changed


def check_css() -> None:
    if not CSS.exists():
        return
    for url in re.findall(r"url\(['\"]?([^'\")]+\.avif)['\"]?\)", CSS.read_text(encoding="utf-8")):
        if not (CSS.parent / unquote(url)).resolve().exists():
            print(f"  style.css points at a missing size: {url}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--check", action="store_true", help="report only, write nothing")
    ap.add_argument("--force", action="store_true", help="re-encode every size")
    ap.add_argument("--prune", action="store_true", help="delete sizes whose original is gone")
    args = ap.parse_args()

    if not features.check("avif"):
        sys.exit("This Pillow cannot write AVIF. Run: python -m pip install --upgrade pillow")

    build_images(args.force, args.check, args.prune)

    pages = [ROOT / "index.html", ROOT / "404.html", *sorted((ROOT / "pages").glob("*.html"))]
    total = 0
    for page in pages:
        if page.exists():
            n = upgrade_page(page, args.check)
            if n:
                print(f"  {page.relative_to(ROOT).as_posix()}: {n} <img> tag(s) {'to upgrade' if args.check else 'upgraded'}")
            total += n
    print(f"Pages: {total} <img> tag(s) {'to upgrade' if args.check else 'upgraded'}")
    previews = sum(add_placeholders(page, args.check) for page in pages if page.exists())
    print(f"Previews: {previews} blurred placeholder(s) {'to add or update' if args.check else 'added or updated'}")
    check_css()


if __name__ == "__main__":
    main()
