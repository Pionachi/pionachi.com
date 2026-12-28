#!/usr/bin/env python3
"""Generate pionachi.com/g/ (game list) and /g/<slug>/ (store redirect + details).

Reads _dev/games.json and each game's store/ folder in the Games directory.
Run from anywhere:  python3 _dev/build_games.py [--games-root PATH]
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

SITE = "https://pionachi.com"
# False: no "Games" link in the menus and /g/ redirects home; each /g/<slug>/ page still opens by URL.
# Set True to list the games again.
LIST_GAMES = True
PLATFORMS = {"android", "ios"}
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
PLAY_URL = "https://play.google.com/store/apps/details?id={}"
APP_STORE_URL = "https://apps.apple.com/app/id{}"

ICON_CANDIDATES = [
    "store/google-play/icon-512.png",
    "store/icon_512.png",
    "store/android/icon_512.png",
    "store/android/icon.png",
    "assets/icon/icon_512.png",
    "app_icon/icon.png",
    "icon.svg",
]

# First pattern that matches anything wins.
SCREENSHOT_GLOBS = [
    "store/google-play/phone/[0-9]*.png",
    "store/screenshots/play/*.png",
    "store/android/[0-9]*.jpg",
    "store/screenshots/en/*.png",
    "store/screenshots/ios/iphone69_*.png",
    "store/screenshots/ios/iphone63_*.png",
]

FEATURE_CANDIDATES = [
    "store/google-play/feature-graphic.png",
    "store/feature_graphic_1024x500.png",
    "store/android/feature_graphic.jpg",
    "store/cover_wide.jpg",
]


# ---------------------------------------------------------------- parsing

def parse_store_text(md: str) -> dict:
    """Title, Play short description and Play full description from store/STORE_TEXT.md."""
    title = ""
    sections: dict[str, list[str]] = {}
    current = None
    for line in md.splitlines():
        if line.startswith("# ") and not title:
            title = re.sub(r"\s+—\s+store text.*$", "", line[2:]).strip()
            continue
        if line.startswith("## "):
            current = re.sub(r"\s*\(.*\)\s*$", "", line[3:]).strip()
            sections[current] = []
            continue
        if current is not None and not line.strip().startswith("```"):
            sections[current].append(line)

    def body(name: str) -> str:
        return "\n".join(sections.get(name, [])).strip()

    return {
        "title": title,
        "short": body("Google Play — Short description"),
        "full": body("Google Play — Full description"),
    }


def read_package_id(export_presets: str) -> str | None:
    m = re.search(r'^package/unique_name="([^"]+)"', export_presets, re.M)
    return m.group(1) if m else None


def read_app_store_id(env: str) -> str | None:
    m = re.search(r"^APP_STORE_ID=(\d+)\s*$", env, re.M)
    return m.group(1) if m else None


def _first_file(folder: Path, candidates: list[str]) -> Path | None:
    for rel in candidates:
        p = folder / rel
        if p.is_file():
            return p
    return None


def find_icon(folder: Path) -> Path | None:
    return _first_file(folder, ICON_CANDIDATES)


def find_screenshots(folder: Path) -> list[Path]:
    for pattern in SCREENSHOT_GLOBS:
        found = sorted(p for p in folder.glob(pattern) if p.is_file())
        if found:
            return found
    return []


# ---------------------------------------------------------------- model

@dataclass
class Game:
    slug: str
    folder: str
    title: str
    short: str
    full: str
    package: str | None
    app_store_id: str | None
    live: set[str] = field(default_factory=set)
    hidden: bool = False
    icon: Path | None = None
    feature: Path | None = None
    screenshots: list[Path] = field(default_factory=list)

    @property
    def links(self) -> dict:
        android = PLAY_URL.format(self.package) if "android" in self.live and self.package else None
        ios = APP_STORE_URL.format(self.app_store_id) if "ios" in self.live and self.app_store_id else None
        return {"android": android, "ios": ios}


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.is_file() else ""


def load_entries(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding="utf-8"))


def load_game(entry: dict, games_root: Path) -> Game:
    """Load one games.json entry. Raises ValueError on anything that would publish a broken page."""
    name = entry["folder"]
    folder = games_root / name
    if not folder.is_dir():
        raise ValueError(f"{name}: game folder not found under {games_root}")
    store_text = folder / "store" / "STORE_TEXT.md"
    if not store_text.is_file():
        raise ValueError(f"{name}: missing store/STORE_TEXT.md")
    unknown = set(entry.get("live", [])) - PLATFORMS
    if unknown:
        raise ValueError(f"{name}: unknown live platform(s) {sorted(unknown)}; use 'android' and/or 'ios'")
    text = parse_store_text(_read(store_text))
    package = entry.get("package") or read_package_id(_read(folder / "export_presets.cfg"))
    app_store_id = entry.get("app_store_id") or read_app_store_id(_read(folder / "keys" / "game.env"))
    slug = entry.get("slug") or (package.rsplit(".", 1)[-1] if package else name.lower())
    if not SLUG_RE.match(slug):
        raise ValueError(f"{name}: slug {slug!r} must match {SLUG_RE.pattern}")
    return Game(
        slug=slug,
        folder=entry["folder"],
        title=text["title"] or entry["folder"],
        short=text["short"],
        full=text["full"],
        package=package,
        app_store_id=app_store_id,
        live=set(entry.get("live", [])),
        hidden=bool(entry.get("hidden", False)),
        icon=find_icon(folder),
        feature=_first_file(folder, FEATURE_CANDIDATES),
        screenshots=find_screenshots(folder),
    )


# ---------------------------------------------------------------- rendering

def esc(text: str) -> str:
    return html.escape(text, quote=True)


REDIRECT_JS = (
    "(function(){"
    "if(/[?&]stay\\b/.test(location.search))return;"
    "var ua=navigator.userAgent,url=null;"
    "var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);"
    "if(ios)url=%s;else if(/Android/.test(ua))url=%s;"
    "if(url)location.replace(url);"
    "})();"
)


def redirect_script(links: dict) -> str:
    """Inline JS that sends phones to their live store; "" when no store is live."""
    if not links.get("android") and not links.get("ios"):
        return ""
    js = REDIRECT_JS % (json.dumps(links.get("ios")), json.dumps(links.get("android")))
    return js.replace("</", "<\\/")


def _is_bullet(line: str) -> bool:
    return line.startswith("•")


def description_html(text: str) -> str:
    out: list[str] = []
    for block in re.split(r"\n\s*\n", text.strip()):
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        bullets: list[str] = []
        for i, line in enumerate(lines):
            if _is_bullet(line):
                bullets.append(f"<li>{esc(line.lstrip('•').strip())}</li>")
                continue
            if bullets:
                out.append("<ul>" + "".join(bullets) + "</ul>")
                bullets = []
            next_is_bullet = i + 1 < len(lines) and _is_bullet(lines[i + 1])
            if next_is_bullet and len(line) < 60 and not line.endswith((".", "!", "?")):
                out.append(f"<h3>{esc(line)}</h3>")
            else:
                out.append(f"<p>{esc(line)}</p>")
        if bullets:
            out.append("<ul>" + "".join(bullets) + "</ul>")
    return "\n".join(out)


# Two ways to keep exploring each of the studio's featured games.
NEXT_STOPS = {
    "firstflight": (("paperflock", "Trade feathers for folds."), ("wobbleriders", "Fly with two wheels instead.")),
    "drifter": (("snowpark", "Swap asphalt for snow."), ("wobbleriders", "Lose two wheels. Keep the speed.")),
    "foldport": (("paperflock", "Give those folds wings."), ("cast", "Make a bridge out of a shadow.")),
    "cast": (("foldport", "Fold a city to find a shortcut."), ("vaultbreaker", "Put those puzzle skills to work.")),
    "wobbleriders": (("drifter", "Try four wheels for a change."), ("firstflight", "Leave the bike. Keep flying.")),
    "snowpark": (("drifter", "Take those turns on asphalt."), ("firstflight", "Stay in the air a little longer.")),
    "vaultbreaker": (("cast", "Trade lasers for stage lights."), ("foldport", "Deliver a parcel. No questions asked.")),
    "colorville": (("paperflock", "Try paper instead of paint."), ("foldport", "Turn the art table into a city.")),
    "paperflock": (("firstflight", "See what feathers can do."), ("colorville", "Bring a little color to a toy shop.")),
}
TOY_GAMES = set(NEXT_STOPS)


def _head(title: str, description: str, path: str, og_image: str | None, script: str = "") -> str:
    url = SITE + path
    toys = ""
    if path.rstrip("/").split("/")[-1] in TOY_GAMES:
        toys = """
  <link rel="stylesheet" href="/assets/toys.css">
  <script defer src="/assets/previews.js"></script>
  <script defer src="/assets/toys.js"></script>"""
    og = ""
    if og_image:
        og = (f'\n  <meta property="og:image" content="{esc(SITE + og_image)}">'
              '\n  <meta name="twitter:card" content="summary_large_image">')
    js = f"\n  <script>{script}</script>" if script else ""
    current = ' aria-current="page"' if path.startswith("/g/") else ""
    games_link = f'\n      <a href="/g/"{current}>Games</a>' if LIST_GAMES else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">{js}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(description)}">
  <meta name="theme-color" content="#f8f6ef">
  <link rel="canonical" href="{esc(url)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{esc(title)}">
  <meta property="og:description" content="{esc(description)}">
  <meta property="og:url" content="{esc(url)}">{og}
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/style.css">
  <script defer src="/assets/site.js"></script>{toys}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>

  <header class="site-header wrap">
    <a class="brand" href="/" aria-label="Pionachi home"><img src="/assets/logo-lockup.svg" width="182" height="40" alt=""></a>
    <button type="button" class="menu-toggle" aria-label="Menu" aria-controls="main-nav" aria-expanded="false" hidden><span></span></button>
    <nav id="main-nav" aria-label="Main">
      <a href="/">Home</a>{games_link}
      <a href="/#studio">Studio</a>
    </nav>
    <a class="nav-contact" href="/#contact">Say hello <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg></a>
  </header>
"""


def _footer() -> str:
    games_link = '\n        <a href="/g/">Games</a>' if LIST_GAMES else ""
    return f"""
  <footer class="site-footer">
    <div class="wrap">
      <span>© 2026 Pionachi. Little pieces. Big possibilities.</span>
      <nav aria-label="Footer">{games_link}
        <a href="/privacy/">Privacy policy</a>
        <a href="mailto:support@pionachi.com">support@pionachi.com</a>
      </nav>
    </div>
  </footer>
</body>
</html>
"""


STORES = [
    ("android", "Get it on Google Play", "Coming soon on Google Play", "Google Play"),
    ("ios", "Download on the App Store", "Coming soon on the App Store", "App Store"),
]


def _icon_html(game: Game, icon: str | None, cls: str, size: int) -> str:
    if icon:
        return f'<img class="{cls}" src="{esc(icon)}" width="{size}" height="{size}" alt="">'
    letter = esc(game.title[:1].upper() or "?")
    return f'<span class="{cls} game-icon-letter" aria-hidden="true">{letter}</span>'


def next_stops(slug: str, catalog: dict[str, Game]) -> str:
    cards = []
    for other, invitation in NEXT_STOPS.get(slug, ()):
        game = catalog.get(other)
        if not game or game.hidden or not game.icon:
            continue
        cards.append(f'''        <a href="/g/{other}/?stay">
          <img src="/g/{other}/icon.webp" width="78" height="78" loading="lazy" alt="">
          <span><strong>{esc(game.title)}</strong>{esc(invitation)}</span>
          <span aria-hidden="true">→</span>
        </a>''')
    if not cards:
        return ""
    return f'''
    <nav class="next-stops" aria-label="Related games">
      <h2>Where to next<span>?</span></h2>
      <div>
{chr(10).join(cards)}
      </div>
    </nav>
'''


def render_game_page(game: Game, assets: dict, catalog: dict[str, Game] | None = None) -> str:
    a = assets.get(game.slug, {})
    links = game.links
    buttons = []
    for key, label, soon, _ in STORES:
        if links[key]:
            buttons.append(f'<a class="button store-button" href="{esc(links[key])}">{label}</a>')
        else:
            buttons.append(f'<span class="store-soon">{soon}</span>')
    shots = ""
    if a.get("shots"):
        imgs = "\n".join(
            f'        <img class="shot" src="{esc(u)}" alt="{esc(game.title)} screenshot {i}" loading="lazy">'
            for i, u in enumerate(a["shots"], 1)
        )
        shots = f"""
    <section class="shots" aria-label="Screenshots">
      <div class="shot-strip" tabindex="0">
{imgs}
      </div>
      <button class="shot-nav shot-prev" type="button" aria-label="Previous screenshots" hidden>←</button>
      <button class="shot-nav shot-next" type="button" aria-label="Next screenshots" hidden>→</button>
    </section>
    <script src="/assets/shots.js" defer></script>
"""
    about = ""
    if game.full:
        about = f"""
    <section class="doc game-about">
      <h2>About the game</h2>
      {description_html(game.full)}
    </section>
"""
    head = _head(f"{game.title} — Pionachi", game.short or game.title, f"/g/{game.slug}/",
                 a.get("og"), redirect_script(links))
    return head + f"""
  <main id="main" class="wrap">
    {'<a class="back-link" href="/g/">← All games</a>' if LIST_GAMES else '<a class="back-link" href="/">← Home</a>'}
    <section class="game-hero">
      {_icon_html(game, a.get("icon"), "game-icon", 128)}
      <div>
        <h1>{esc(game.title)}</h1>
        <p class="game-tagline">{esc(game.short)}</p>
        <div class="store-buttons">
          {chr(10).join("          " + b for b in buttons).lstrip()}
        </div>
      </div>
    </section>
{shots}{about}{next_stops(game.slug, catalog or {}) if LIST_GAMES else ""}  </main>
""" + _footer()


def _sort_key(game: Game):
    live = any(game.links.values())
    return (0 if live else 1, game.title.lower())


def render_list_page(games: list[Game], assets: dict) -> str:
    cards = []
    for g in sorted((g for g in games if not g.hidden), key=_sort_key):
        links = g.links
        badges = [f'<span class="badge">{name}</span>' for key, _, _, name in STORES if links[key]]
        if not badges:
            badges = ['<span class="badge badge-soon">Coming soon</span>']
        platforms = " ".join(key for key in links if links[key])
        cards.append(f"""      <li data-platforms="{platforms}">
        <a class="game-card" href="/g/{esc(g.slug)}/">
          {_icon_html(g, assets.get(g.slug, {}).get("icon"), "game-card-icon", 88)}
          <span class="game-card-title">{esc(g.title)}</span>
          <span class="game-card-text">{esc(g.short)}</span>
          <span class="badges">{"".join(badges)}</span>
        </a>
      </li>""")
    head = _head("Games — Pionachi", "Puzzle and casual mobile games by Pionachi.", "/g/", None)
    return head + f"""
  <main id="main" class="wrap">
    <section class="doc-intro games-intro">
      <h1>Our games<span class="coral">.</span></h1>
      <div class="game-tools" hidden>
        <input type="search" aria-label="Search games" placeholder="Search games" maxlength="80">
        <select aria-label="Filter by platform">
          <option value="">All platforms</option>
          <option value="android">Android</option>
          <option value="ios">iOS</option>
        </select>
        <button type="button" class="surprise">Surprise me</button>
      </div>
      <p role="status"></p>
    </section>
    <ul class="game-grid">
{chr(10).join(cards)}
    </ul>
  </main>
""" + _footer()


UNLISTED_PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <script>location.replace("/");</script>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Pionachi</title>
  <meta name="robots" content="noindex">
  <meta http-equiv="refresh" content="0; url=/">
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
</head>
<body>
  <p><a href="/">Pionachi home</a></p>
</body>
</html>
"""


# ---------------------------------------------------------------- build

MAX_SHOTS = 8


def _convert(src: Path, dest: Path, *args: str) -> None:
    """ImageMagick convert. The output takes the source's mtime, and conversion is skipped only
    while the two still match, so a replaced, reordered or swapped source is always reconverted."""
    src_stat = src.stat()
    if dest.is_file() and dest.stat().st_mtime_ns == src_stat.st_mtime_ns:
        return
    pre = ["-background", "none", "-density", "384"] if src.suffix == ".svg" else []
    subprocess.run(["magick", *pre, str(src), "-strip", *args, str(dest)], check=True)
    os.utime(dest, ns=(src_stat.st_atime_ns, src_stat.st_mtime_ns))


def convert_images(game: Game, dest: Path) -> dict:
    """Write icon.webp, og.jpg and shot-N.webp into dest; return their site URLs."""
    base = f"/g/{game.slug}/"
    assets = {"icon": None, "og": None, "shots": []}
    if game.icon:
        _convert(game.icon, dest / "icon.webp", "-resize", "256x256", "-quality", "85")
        assets["icon"] = base + "icon.webp"
    og_src = game.feature or game.icon
    if og_src:
        _convert(og_src, dest / "og.jpg", "-background", "#f8f6ef", "-flatten",
                 "-resize", "1200x1200>", "-quality", "85")
        assets["og"] = base + "og.jpg"
    for i, shot in enumerate(game.screenshots[:MAX_SHOTS], 1):
        _convert(shot, dest / f"shot-{i}.webp", "-resize", "960x960", "-quality", "80")
        assets["shots"].append(base + f"shot-{i}.webp")
    return assets


def _write(path: Path, text: str) -> None:
    if not path.is_file() or path.read_text(encoding="utf-8") != text:
        path.write_text(text, encoding="utf-8")


def update_sitemap(path: Path, games: list[Game]) -> None:
    urls = (["/g/"] if LIST_GAMES else []) + [f"/g/{g.slug}/" for g in sorted(games, key=_sort_key) if not g.hidden]
    region = "<!-- games:start -->\n" + "".join(
        f"  <url><loc>{SITE}{u}</loc></url>\n" for u in urls) + "  <!-- games:end -->"
    text = path.read_text(encoding="utf-8") if path.is_file() else (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n')
    if "<!-- games:start -->" in text:
        text = re.sub(r"<!-- games:start -->.*?<!-- games:end -->", lambda _: region, text, flags=re.S)
    else:
        text = text.replace("</urlset>", f"  {region}\n</urlset>")
    _write(path, text)


def build(entries: list[dict], games_root: Path, out_root: Path) -> list[str]:
    """Generate g/ pages, images and the sitemap region. Returns a report of missing pieces."""
    games = [load_game(e, games_root) for e in entries]  # raises before any output is touched
    slugs = [g.slug for g in games]
    dupes = sorted({s for s in slugs if slugs.count(s) > 1})
    if dupes:
        raise ValueError(f"duplicate slugs: {dupes}")
    g_root = out_root / "g"
    g_root.mkdir(exist_ok=True)

    report, assets = [], {}
    catalog = {g.slug: g for g in games}
    for game in games:
        dest = g_root / game.slug
        dest.mkdir(exist_ok=True)
        assets[game.slug] = convert_images(game, dest)
        keep = {"index.html"} | {u.rsplit("/", 1)[1] for u in
                                 [assets[game.slug]["icon"], assets[game.slug]["og"], *assets[game.slug]["shots"]] if u}
        for f in dest.iterdir():
            if f.name not in keep:
                f.unlink()
        _write(dest / "index.html", render_game_page(game, assets, catalog))
        missing = [name for name, ok in [
            ("store text", game.full), ("icon", game.icon), ("feature graphic", game.feature),
            ("screenshots", game.screenshots), ("Android package", game.package),
        ] if not ok]
        if missing:
            report.append(f"{game.slug}: missing {', '.join(missing)}")
        for platform in sorted(game.live):
            if not game.links[platform]:
                need = "Android package" if platform == "android" else "APP_STORE_ID in keys/game.env"
                report.append(f"{game.slug}: marked live on {platform} but has no {need}; showing 'Coming soon'")

    _write(g_root / "index.html", render_list_page(games, assets) if LIST_GAMES else UNLISTED_PAGE)
    update_sitemap(out_root / "sitemap.xml", games)
    for d in g_root.iterdir():  # only after every page is written
        if d.is_dir() and d.name not in slugs:
            shutil.rmtree(d)
    return report


def main(argv: list[str] | None = None) -> int:
    here = Path(__file__).resolve().parent
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--games-root", type=Path, default=here.parents[2] / "Games",
                    help="folder that holds the game projects (default: Games alongside Pionachi)")
    args = ap.parse_args(argv)
    entries = load_entries(here / "games.json")
    try:
        report = build(entries, args.games_root, here.parent)
    except ValueError as err:
        print(f"error: {err}", file=sys.stderr)
        return 1
    games = [load_game(e, args.games_root) for e in entries]
    live = [g.slug for g in games if any(g.links.values())]
    print(f"Built {len(entries)} game pages ({len(live)} live in a store) into g/.")
    for line in report:
        print("  " + line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
