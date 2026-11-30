# Game pages and store redirect — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate `/g/` (game list) and `/g/<slug>/` (store redirect + details) as static pages from the game folders in `~/Dev/Games`.

**Architecture:** One stdlib-only Python script, `_dev/build_games.py`, reads `_dev/games.json` plus each game's `store/` folder, converts images with ImageMagick, and writes `g/**`, `games/index.html` and `sitemap.xml`. Each game page carries a small inline script that sends phones to their store.

**Tech Stack:** Python 3.14 stdlib (`unittest`, `json`, `html`, `subprocess`), ImageMagick `magick`, Node (only to execute the redirect script in tests), plain HTML/CSS.

**Spec:** `_dev/specs/2026-11-30-game-pages-design.md`

## Global Constraints

- Output is static; tooling stays under `_dev/` (not published by GitHub Pages' Jekyll step).
- No pip packages. Images via `magick` only.
- Store URLs exactly: `https://play.google.com/store/apps/details?id=<package>` and `https://apps.apple.com/app/id<id>`.
- A platform is linked only if listed in the game's `live` array in `games.json`.
- Slug default = last dot-segment of the Android package id.
- Generated pages use root-absolute paths (`/assets/style.css`), like `404.html`.
- Read only the `APP_STORE_ID=` line from `keys/game.env`; never copy anything else from it.

## Review Focus

1. Titles/descriptions with `&`, `<`, quotes ("Stack & Twist") → escaped in HTML text and attributes.
2. iPadOS Safari (UA says "Macintosh", `maxTouchPoints > 1`) → App Store, not the desktop page.
3. Game live on one platform only → phone on the other platform stays on the page and sees the live store's button plus "Coming soon".
4. Game missing feature graphic / screenshots / `store/icon_512.png` → page still renders with no broken `<img>`; `og:image` falls back to the icon.
5. `?stay` in the URL → no redirect on any device.

---

### Task 1: Data layer (parsers, game loading, games.json)

**Files:**
- Create: `_dev/build_games.py`, `_dev/games.json`, `_dev/test_build_games.py`

**Interfaces:**
- Produces:
  - `parse_store_text(md: str) -> dict` with keys `title`, `short`, `full` (title = H1 minus ` — store text (English)`; `short`/`full` = body of `## Google Play — Short description …` / `## Google Play — Full description …`, ``` fence lines dropped, stripped).
  - `read_package_id(export_presets: str) -> str | None` (first `package/unique_name="…"`).
  - `read_app_store_id(env: str) -> str | None` (digits after `APP_STORE_ID=`, else None).
  - `find_icon(folder: Path) -> Path | None`, search order: `store/icon_512.png`, `store/android/icon_512.png`, `store/android/icon.png`, `assets/icon/icon_512.png`, `app_icon/icon.png`, `icon.svg`.
  - `load_game(entry: dict, games_root: Path) -> Game`; `Game` dataclass: `slug, folder, title, short, full, package, app_store_id, live (set[str]), hidden (bool), icon, feature, screenshots (list[Path])`, property `links -> dict` with keys `android`/`ios` → URL or None.
  - `games.json`: `[{"folder": "ColorMixerAndPainter", "live": []}, …]`; optional `slug`, `package`, `app_store_id`, `hidden`.

- [ ] Step 1: Tests: `test_parse_store_text` (title "Colorville: Paint Shop", short and full extracted, fence lines dropped), `test_read_package_id`, `test_read_app_store_id_empty_is_none`, `test_links_only_for_live_platforms` (live `["android"]` → ios None, android URL exact), `test_slug_from_package` (`com.pionachi.colorville` → `colorville`; `slug` override wins).
- [ ] Step 2: Run `cd _dev && python3 -m unittest -v` → fail.
- [ ] Step 3: Implement. Write `games.json` with the 30 games from `../STORE_TEXT.md`'s index (Drifter folder `drifter/Drifter`; no GlassBattle, no `-lane-*`, no `VB-wt`), all `"live": []`.
- [ ] Step 4: Run tests → pass. Smoke: every entry in `games.json` loads without exception.

### Task 2: Rendering (list page, game page, redirect script)

**Files:**
- Modify: `_dev/build_games.py`, `_dev/test_build_games.py`

**Interfaces:**
- Consumes: `Game`, `Game.links`.
- Produces: `redirect_script(links: dict) -> str` ("" when no live link), `description_html(text: str) -> str`, `render_game_page(game: Game, assets: dict) -> str`, `render_list_page(games: list[Game], assets: dict) -> str`. `assets[slug]` = `{"icon": "/g/<slug>/icon.webp" | None, "og": url | None, "shots": [urls]}`.

Redirect logic (inline, runs first in `<head>`):

```js
(function(){
  if (/[?&]stay\b/.test(location.search)) return;
  var ua = navigator.userAgent, url = null;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) url = IOS_URL_OR_NULL; else if (/Android/.test(ua)) url = ANDROID_URL_OR_NULL;
  if (url) location.replace(url);
})();
```

`description_html`: blank-line-separated blocks; consecutive `•` lines → `<ul><li>`; a short non-bullet line (< 60 chars, no final period) directly before bullets → `<h3>`; other lines → `<p>`. All text escaped.

- [ ] Step 1: Tests: `test_redirect_*` run the script in Node with a fake `navigator`/`location` (iPhone UA → ios URL; iPad "Macintosh" + touch 5 → ios URL; Mac desktop touch 0 → no redirect; Android UA → play URL; Android with only ios live → no redirect; `?stay` → no redirect). `test_page_escapes_title` ("Stack & Twist" → `Stack &amp; Twist`, no raw `<script>` injected from description). `test_coming_soon_when_not_live`. `test_page_without_images_has_no_img_src_none`. `test_list_orders_live_first_then_title`; hidden games excluded.
- [ ] Step 2: Run → fail.
- [ ] Step 3: Implement. Game page: site header (nav: Games, Privacy, Say hello), hero (icon, h1, short, store buttons or "Coming soon on Google Play / the App Store"), screenshot strip, "About the game" description, "← All games" link, site footer; `<title>`, description, canonical, `og:*` (image absolute `https://pionachi.com/...`). List page: intro + card grid linking `/g/<slug>/`, each card with icon, title, short, platform badges.
- [ ] Step 4: Run → pass.

### Task 3: Images, build entry point, site wiring, styles

**Files:**
- Modify: `_dev/build_games.py` (add `convert_images`, `build`, `main`), `assets/style.css` (add `/* Games */` section + mobile rules), `index.html`, `privacy/index.html` (nav + footer "Games" link)
- Create (generated): `g/index.html`, `g/<slug>/{index.html,icon.webp,shot-N.webp,og.jpg}`, `games/index.html`, `sitemap.xml`

**Interfaces:**
- Produces: `python3 _dev/build_games.py [--games-root ../]` → writes output, prints a per-game report of missing pieces, removes `g/<slug>/` dirs no longer in `games.json`.

Image rules: icon → 256×256 WebP q85; screenshots (`store/screenshots/play/*.png`, sorted, max 8) → 540 px wide WebP q80; feature graphic → `og.jpg` q85. Skip conversion when the output is newer than the source. `games/index.html`: meta refresh + `location.replace('/g/')` + canonical `/g/`. Sitemap: `/`, `/privacy/`, `/g/`, each non-hidden game.

- [ ] Step 1: Run build; expect 30 game dirs, report lists the games missing assets.
- [ ] Step 2: Serve locally (`python3 -m http.server`) and screenshot `/g/` and two game pages at desktop and phone widths; check layout against the existing site style.
- [ ] Step 3: Re-run all unit tests; re-run build to confirm it is idempotent (no diff on second run).
