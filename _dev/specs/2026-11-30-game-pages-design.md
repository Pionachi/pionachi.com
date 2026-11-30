# Game pages and store redirect — design

Date: 2026-11-30 · Status: approved in conversation ("go")

## Intent

One short link per game, `pionachi.com/g/<slug>`, that sends a phone straight to the
right store (App Store on iPhone/iPad, Google Play on Android), and a portfolio list of
every Pionachi mobile game at `pionachi.com/g/`. On a computer the game link shows a
details page instead: logo, screenshots, description and both store buttons.

## Goals

- `/g/` lists every game (icon, name, one-line pitch). `/games/` sends people to `/g/`.
- `/g/<slug>/` redirects phones to the store for their platform when the game is live
  there; otherwise (computer, or not live on that platform yet) it shows the details page.
- Pages are real static files, so link previews (WhatsApp, X, Slack) show the game's
  name and image and ad platforms accept the link.
- Adding or updating a game = edit one list file, rerun one script.

## Non-goals

- No translations (English only, like the rest of the site).
- No analytics, QR codes or per-campaign tracking parameters.
- No changes to the game repos; the script only reads them.

## Constraints

- GitHub Pages, static only, built by its default Jekyll step. Folders starting with `_`
  are not published, so tooling lives in `_dev/`.
- No Python packages installed (no Pillow, no pip). ImageMagick (`magick`) is available.
- Match the existing look: `assets/style.css`, Nunito Sans, coral/mint/lavender palette.

## Approaches

1. **Generator script → static pages (chosen).** A list file plus a script that reads each
   game's `store/` folder and writes `/g/index.html` and `/g/<slug>/index.html`.
   Real pages, instant redirect, good previews; the cost is rerunning the script.
2. One client-rendered page via the 404 trick. Rejected: every game URL returns HTTP 404,
   which breaks link previews and can get ad destinations rejected; the redirect is slower.
3. Hand-written pages. Rejected: 30 pages that drift out of sync.

## Decisions

- **Slug** = last part of the Android package id (`com.pionachi.colorville` → `colorville`),
  so links match store names, not folder names. Overridable per game.
- **Source of truth for which games exist:** `_dev/games.json`, one entry per game:
  folder, optional slug override, which platforms are live (`"live": ["android", "ios"]`),
  optional `hidden`. Excluded: duplicate/working folders (`FirstFlight-lane-a/b`, `VB-wt`)
  and non-games (`Build`, `Builds`, `addons`, `output`, `Website`, `GlassBattle`, ...).
- **Read from each game folder:**
  - Android package id from `export_presets.cfg`; App Store numeric id from the
    `APP_STORE_ID=` line of `keys/game.env` (only that line is read).
  - Title, short description and full description from `store/STORE_TEXT.md`
    (H1 title, "Google Play — Short description", "Google Play — Full description").
  - Icon `store/icon_512.png` (fallbacks searched in the project; a lettered tile if none),
    feature graphic `store/feature_graphic_1024x500.png`, screenshots `store/screenshots/play/*.png`.
- **Store links:** `https://play.google.com/store/apps/details?id=<package>` and
  `https://apps.apple.com/app/id<id>`. A platform gets a link only if it is in `live`.
  Not live → "Coming soon on Google Play / the App Store" in place of that button.
- **Redirect:** a small inline script at the top of `<head>`: iPhone/iPod, iPad (including
  iPadOS that reports "Macintosh" with touch) → App Store; Android → Play. Uses
  `location.replace` so the back button doesn't loop. `?stay` in the URL skips the redirect
  (for checking a page on a phone). Crawlers don't run it, so they see the page.
- **Images:** converted with ImageMagick into `g/<slug>/`: icon 256 px WebP, screenshots
  540 px wide WebP, feature graphic (1024×500) as JPEG for `og:image` (WebP previews are not
  supported everywhere). Generated output is committed to the site repo.
- **List order:** games live somewhere first, then the rest; alphabetical within each group.
- **Site links:** "Games" added to the header nav on existing pages; `/g/` pages added to
  `sitemap.xml`.

## Left to the builder

- Exact page layout within the existing style (screenshot strip, card grid).
- Icon fallback search order for games without `store/icon_512.png`
  (FirstFlight, SnowPark, WobbleRiders, VaultBreaker) and Drifter's different layout
  (`drifter/Drifter/store/`).
- Whether the script prints a short report of missing assets per game (it should).
