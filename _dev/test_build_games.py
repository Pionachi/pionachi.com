import tempfile
import unittest
from unittest import mock
from pathlib import Path

import build_games as bg

STORE_TEXT = """# Colorville: Paint Shop — store text (English)

## App Store — Promotional text (170)
Promo text.

## Google Play — Short description (80)
```text
Mix paints, paint toys and bring color back to town.
```

## Google Play — Full description (4000)
Colorville has gone gray.

Mix the perfect shade
• Colors blend like real paint
• Tip paint into the cup

## Facts checked
- nothing
"""


def make_game_folder(root: Path, folder: str, package: str, app_store_id: str = "") -> Path:
    d = root / folder
    (d / "store").mkdir(parents=True)
    (d / "keys").mkdir()
    (d / "store" / "STORE_TEXT.md").write_text(STORE_TEXT)
    (d / "export_presets.cfg").write_text(
        f'[preset.0]\nname="Android"\n[preset.0.options]\npackage/unique_name="{package}"\n'
    )
    (d / "keys" / "game.env").write_text(f"GA_KEY=secret\nAPP_STORE_ID={app_store_id}\n")
    return d


class ParseStoreText(unittest.TestCase):
    def test_parse_store_text(self):
        t = bg.parse_store_text(STORE_TEXT)
        self.assertEqual(t["title"], "Colorville: Paint Shop")
        self.assertEqual(t["short"], "Mix paints, paint toys and bring color back to town.")
        self.assertTrue(t["full"].startswith("Colorville has gone gray."))
        self.assertIn("• Tip paint into the cup", t["full"])
        self.assertNotIn("```", t["short"] + t["full"])
        self.assertNotIn("Facts checked", t["full"])


class ReadIds(unittest.TestCase):
    def test_read_package_id(self):
        cfg = 'name="Android"\npackage/unique_name="com.pionachi.colorville"\npackage/name="X"\n'
        self.assertEqual(bg.read_package_id(cfg), "com.pionachi.colorville")

    def test_read_package_id_missing_is_none(self):
        self.assertIsNone(bg.read_package_id('name="iOS"\n'))

    def test_read_app_store_id(self):
        self.assertEqual(bg.read_app_store_id("A=1\nAPP_STORE_ID=6829566912\n"), "6829566912")

    def test_read_app_store_id_empty_is_none(self):
        self.assertIsNone(bg.read_app_store_id("APP_STORE_ID=\nOTHER=2\n"))


class LoadGame(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        make_game_folder(self.root, "ColorMixerAndPainter", "com.pionachi.colorville", "6829566912")

    def tearDown(self):
        self.tmp.cleanup()

    def test_slug_from_package(self):
        g = bg.load_game({"folder": "ColorMixerAndPainter", "live": []}, self.root)
        self.assertEqual(g.slug, "colorville")
        self.assertEqual(g.title, "Colorville: Paint Shop")

    def test_slug_override_wins(self):
        g = bg.load_game({"folder": "ColorMixerAndPainter", "slug": "paint", "live": []}, self.root)
        self.assertEqual(g.slug, "paint")

    def test_links_only_for_live_platforms(self):
        g = bg.load_game({"folder": "ColorMixerAndPainter", "live": ["android"]}, self.root)
        self.assertEqual(
            g.links["android"], "https://play.google.com/store/apps/details?id=com.pionachi.colorville"
        )
        self.assertIsNone(g.links["ios"])

    def test_ios_link_uses_app_store_id(self):
        g = bg.load_game({"folder": "ColorMixerAndPainter", "live": ["ios"]}, self.root)
        self.assertEqual(g.links["ios"], "https://apps.apple.com/app/id6829566912")
        self.assertIsNone(g.links["android"])

    def test_live_ios_without_id_has_no_link(self):
        make_game_folder(self.root, "NoId", "com.pionachi.noid", "")
        g = bg.load_game({"folder": "NoId", "live": ["ios"]}, self.root)
        self.assertIsNone(g.links["ios"])

    def test_icon_fallback_order(self):
        d = self.root / "ColorMixerAndPainter"
        (d / "app_icon").mkdir()
        (d / "app_icon" / "icon.png").write_bytes(b"x")
        (d / "store" / "android").mkdir()
        (d / "store" / "android" / "icon.png").write_bytes(b"x")
        self.assertEqual(bg.find_icon(d), d / "store" / "android" / "icon.png")

    def test_google_play_export_prefers_phone_over_tablet_and_old_assets(self):
        folder = self.root / "ColorMixerAndPainter" / "store"
        export = folder / "google-play"
        for file in ["google-play/phone/02-treasure.png", "google-play/phone/01-dial.png",
                     "google-play/tablet-10/01-dial.png", "google-play/feature-graphic.png",
                     "google-play/icon-512.png", "screenshots/play/phone_01.png", "icon_512.png"]:
            target = folder / file
            target.parent.mkdir(exist_ok=True, parents=True)
            target.touch()
        game = bg.load_game({"folder": "ColorMixerAndPainter", "live": []}, self.root)
        self.assertEqual(game.icon, export / "icon-512.png")
        self.assertEqual(game.feature, export / "feature-graphic.png")
        self.assertEqual([p.name for p in game.screenshots], ["01-dial.png", "02-treasure.png"])

    def test_screenshots_sorted_from_play_folder(self):
        shots = self.root / "ColorMixerAndPainter" / "store" / "screenshots" / "play"
        shots.mkdir(parents=True)
        for name in ["phone_02.png", "phone_01.png", "notes.txt"]:
            (shots / name).write_bytes(b"x")
        g = bg.load_game({"folder": "ColorMixerAndPainter", "live": []}, self.root)
        self.assertEqual([p.name for p in g.screenshots], ["phone_01.png", "phone_02.png"])

    def test_screenshots_fall_back_to_android_jpgs(self):
        android = self.root / "ColorMixerAndPainter" / "store" / "android"
        android.mkdir(parents=True)
        for name in ["02.jpg", "01.jpg", "feature_graphic.jpg"]:
            (android / name).write_bytes(b"x")
        g = bg.load_game({"folder": "ColorMixerAndPainter", "live": []}, self.root)
        self.assertEqual([p.name for p in g.screenshots], ["01.jpg", "02.jpg"])
        self.assertEqual(g.feature.name, "feature_graphic.jpg")

    def test_screenshots_fall_back_to_iphone_shots(self):
        ios = self.root / "ColorMixerAndPainter" / "store" / "screenshots" / "ios"
        ios.mkdir(parents=True)
        for name in ["ipad13_01.png", "iphone63_01.png"]:
            (ios / name).write_bytes(b"x")
        g = bg.load_game({"folder": "ColorMixerAndPainter", "live": []}, self.root)
        self.assertEqual([p.name for p in g.screenshots], ["iphone63_01.png"])


class GamesJson(unittest.TestCase):
    def test_every_listed_game_loads(self):
        here = Path(__file__).parent
        games_root = here.resolve().parents[2] / "Games"
        if not (games_root / "STORE_TEXT.md").exists():
            self.skipTest("game folders not available")
        entries = bg.load_entries(here / "games.json")
        self.assertGreaterEqual(len(entries), 25)
        slugs = [bg.load_game(e, games_root).slug for e in entries]
        self.assertEqual(len(slugs), len(set(slugs)), "slugs must be unique")


if __name__ == "__main__":
    unittest.main()


# ---------------------------------------------------------------- rendering

import json as _json
import shutil
import subprocess

IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"
IPAD_DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15"
ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"
WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"

PLAY = "https://play.google.com/store/apps/details?id=com.pionachi.stacktwist"
APPLE = "https://apps.apple.com/app/id123"


def run_redirect(script: str, ua: str, touch: int = 0, search: str = "") -> str | None:
    """Execute the inline redirect script in Node with a fake browser; return the URL it replaced to."""
    js = (
        "var loc = {search: %s, to: null, replace: function(u){ this.to = u; }};"
        "(function(navigator, location){ %s })({userAgent: %s, maxTouchPoints: %d}, loc);"
        "console.log(JSON.stringify(loc.to));"
    ) % (_json.dumps(search), script, _json.dumps(ua), touch)
    out = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True)
    return _json.loads(out.stdout)


def make_game(**kw) -> "bg.Game":
    base = dict(
        slug="stacktwist", folder="StackTwist", title="Stack & Twist", short="Spin rings <fast>.",
        full="Spin falling rings.", package="com.pionachi.stacktwist", app_store_id="123",
        live={"android", "ios"},
    )
    base.update(kw)
    return bg.Game(**base)


NO_ASSETS = {"icon": None, "og": None, "shots": []}


@unittest.skipUnless(shutil.which("node"), "node not installed")
class RedirectScript(unittest.TestCase):
    both = {"android": PLAY, "ios": APPLE}

    def test_no_script_when_nothing_live(self):
        self.assertEqual(bg.redirect_script({"android": None, "ios": None}), "")

    def test_iphone_goes_to_app_store(self):
        self.assertEqual(run_redirect(bg.redirect_script(self.both), IPHONE), APPLE)

    def test_ipad_with_desktop_ua_goes_to_app_store(self):
        self.assertEqual(run_redirect(bg.redirect_script(self.both), IPAD_DESKTOP, touch=5), APPLE)

    def test_mac_desktop_stays(self):
        self.assertIsNone(run_redirect(bg.redirect_script(self.both), IPAD_DESKTOP, touch=0))

    def test_windows_stays(self):
        self.assertIsNone(run_redirect(bg.redirect_script(self.both), WINDOWS))

    def test_android_goes_to_play(self):
        self.assertEqual(run_redirect(bg.redirect_script(self.both), ANDROID), PLAY)

    def test_android_stays_when_only_ios_live(self):
        script = bg.redirect_script({"android": None, "ios": APPLE})
        self.assertIsNone(run_redirect(script, ANDROID))

    def test_stay_param_skips_redirect(self):
        self.assertIsNone(run_redirect(bg.redirect_script(self.both), IPHONE, search="?stay"))
        self.assertIsNone(run_redirect(bg.redirect_script(self.both), ANDROID, search="?a=1&stay"))


class DescriptionHtml(unittest.TestCase):
    def test_bullets_heading_and_paragraphs(self):
        html = bg.description_html("Intro line here.\n\nMix the perfect shade\n• One & two\n• Three\n\nLast words.")
        self.assertIn("<p>Intro line here.</p>", html)
        self.assertIn("<h3>Mix the perfect shade</h3>", html)
        self.assertIn("<ul><li>One &amp; two</li><li>Three</li></ul>", html)
        self.assertIn("<p>Last words.</p>", html)

    def test_escapes_markup(self):
        self.assertNotIn("<script>", bg.description_html("<script>alert(1)</script>"))


class GamePage(unittest.TestCase):
    def test_studio_toys_follow_the_homepage_lineup(self):
        import re
        home = (Path(__file__).resolve().parents[1] / "index.html").read_text()
        toys = re.findall(r'data-toy="([a-z]+)"', home)
        self.assertEqual(len(toys), 9)
        self.assertEqual(set(toys), bg.TOY_GAMES)
        for slug in [*toys, "stacktwist"]:
            with self.subTest(slug=slug):
                html = bg.render_game_page(make_game(slug=slug), {slug: NO_ASSETS})
                for asset in ("toys.js", "toys.css", "previews.js"):
                    self.assertEqual(f"/assets/{asset}" in html, slug in toys)
                self.assertIn(f'href="{PLAY}"', html)

    def test_featured_shelf_links_match_their_toy_artwork(self):
        import re
        root = Path(__file__).resolve().parents[1]
        home = (root / "index.html").read_text()
        shelf = home.split('<ul class="shelf">')[1].split("</ul>")[0]
        covers = re.findall(r'<a href="/g/([a-z]+)/[?]stay"><img src="g/([a-z]+)/icon.webp"', shelf)
        self.assertEqual(len(covers), shelf.count("<li>"))
        self.assertEqual(len(covers), len(set(covers)))
        self.assertTrue(bg.TOY_GAMES.issubset({slug for slug, _ in covers}))
        for slug, icon in covers:
            self.assertEqual(slug, icon)
            self.assertTrue((root / "g" / slug / "icon.webp").is_file())

    def test_featured_previews_have_media(self):
        import re
        root = Path(__file__).resolve().parents[1]
        home = (root / "index.html").read_text()
        shelf = home.split('<ul class="shelf">')[1].split("</ul>")[0]
        covers = set(re.findall(r'href="/g/([a-z]+)/', shelf))
        media = root / "assets" / "studio"
        for slug in bg.TOY_GAMES:
            with self.subTest(slug=slug):
                if slug == "drifter":
                    self.assertTrue((root / "g/drifter/shot-2.webp").is_file())
                    continue
                self.assertTrue((media / (slug + ".mp4")).is_file())
                self.assertTrue((media / (slug + "-poster.webp")).is_file())
                if slug in covers:
                    self.assertTrue((media / (slug + "-peek.mp4")).is_file())

    def test_related_games_keep_visitors_on_the_site(self):
        catalog = {slug: make_game(slug=slug, icon=Path("icon.png")) for slug in bg.TOY_GAMES}
        for slug, game in catalog.items():
            with self.subTest(slug=slug):
                html = bg.render_game_page(game, {}, catalog)
                self.assertEqual(html.count("?stay"), 2)
                self.assertNotIn(f'href="/g/{slug}/?stay"', html)
                self.assertEqual(len({other for other, _ in bg.NEXT_STOPS[slug]}), 2)
                for other, _ in bg.NEXT_STOPS[slug]:
                    self.assertIn(f'href="/g/{other}/?stay"', html)
                self.assertIn("<strong>Stack &amp; Twist</strong>", html)

    def test_related_games_omit_missing_and_unlisted_destinations(self):
        flight = make_game(slug="firstflight")
        other = make_game(slug="paperflock", hidden=True, icon=Path("icon.png"))
        catalog = {other.slug: other}
        self.assertNotIn("next-stops", bg.render_game_page(flight, {}, catalog))
        other.hidden = False
        self.assertEqual(bg.render_game_page(flight, {}, catalog).count("?stay"), 1)
        with mock.patch.object(bg, "LIST_GAMES", False):
            self.assertNotIn("next-stops", bg.render_game_page(flight, {}, catalog))

    def test_village_stops_link_to_published_games(self):
        import re
        root = Path(__file__).resolve().parents[1]
        home = (root / "index.html").read_text()
        stops = re.findall(r'data-stop="([a-z]+)"', home)
        self.assertEqual(set(stops), {"colorville", "foldport", "cast"})
        for stop in stops:
            self.assertTrue((root / "g" / stop / "index.html").is_file())
        for art in ("street.webp", "street-night.webp", "winter.webp", "winter-night.webp"):
            self.assertTrue((root / "assets" / "studio" / art).is_file())

    def test_audition_candidates_have_pose_sheets(self):
        import re
        root = Path(__file__).resolve().parents[1]
        actors = re.findall(r'<button data-actor="([a-z]+)"', (root / "index.html").read_text())
        self.assertEqual(actors, ["snail", "pawn", "chick"])
        css = (root / "assets/studio.css").read_text()
        for actor in actors:
            with self.subTest(actor=actor):
                sheet = f"studio/{actor}-poses.webp"
                self.assertIn(f"url({sheet})", css)
                self.assertTrue((root / "assets" / sheet).is_file())

    def test_page_escapes_title_and_text(self):
        html = bg.render_game_page(make_game(full="<script>alert(1)</script>"), {"stacktwist": NO_ASSETS})
        self.assertIn("<h1>Stack &amp; Twist</h1>", html)
        self.assertIn("Spin rings &lt;fast&gt;.", html)
        self.assertNotIn("<script>alert", html)

    def test_store_buttons_link_live_stores(self):
        html = bg.render_game_page(make_game(), {"stacktwist": NO_ASSETS})
        self.assertIn(f'href="{PLAY}"', html)
        self.assertIn(f'href="{APPLE}"', html)
        self.assertIn("location.replace", html)

    def test_coming_soon_when_not_live(self):
        html = bg.render_game_page(make_game(live={"android"}), {"stacktwist": NO_ASSETS})
        self.assertIn(f'href="{PLAY}"', html)
        self.assertNotIn(APPLE, html)
        self.assertIn("Coming soon on the App Store", html)

    def test_no_redirect_script_when_nothing_live(self):
        html = bg.render_game_page(make_game(live=set()), {"stacktwist": NO_ASSETS})
        self.assertNotIn("location.replace", html)
        self.assertIn("Coming soon on Google Play", html)

    def test_page_without_images_has_no_img(self):
        html = bg.render_game_page(make_game(), {"stacktwist": NO_ASSETS})
        self.assertNotIn("None", html)
        self.assertNotIn("og:image", html)
        self.assertNotIn('class="shot', html)

    def test_page_with_images(self):
        assets = {"stacktwist": {"icon": "/g/stacktwist/icon.webp", "og": "/g/stacktwist/og.jpg",
                                 "shots": ["/g/stacktwist/shot-1.webp"]}}
        html = bg.render_game_page(make_game(), assets)
        self.assertIn('src="/g/stacktwist/icon.webp"', html)
        self.assertIn('src="/g/stacktwist/shot-1.webp"', html)
        self.assertIn('content="https://pionachi.com/g/stacktwist/og.jpg"', html)
        self.assertIn('href="https://pionachi.com/g/stacktwist/"', html)  # canonical


class GamesListing(unittest.TestCase):
    SHOTS = {"stacktwist": {"icon": None, "og": None, "shots": ["/g/stacktwist/shot-1.webp"]}}

    def test_unlisted_pages_have_no_games_links(self):
        with mock.patch.object(bg, "LIST_GAMES", False):
            html = bg.render_game_page(make_game(), self.SHOTS)
        self.assertNotIn('href="/g/"', html)
        self.assertIn('<a class="back-link" href="/">', html)

    def test_listed_pages_link_the_games_list(self):
        with mock.patch.object(bg, "LIST_GAMES", True):
            html = bg.render_game_page(make_game(), self.SHOTS)
        self.assertEqual(html.count('href="/g/"'), 3)  # menu, back link, footer

    def test_screenshot_strip_has_slider_controls(self):
        html = bg.render_game_page(make_game(), self.SHOTS)
        self.assertIn('class="shot-nav shot-prev"', html)
        self.assertIn('class="shot-nav shot-next"', html)
        self.assertIn('src="/assets/shots.js"', html)


class ListPage(unittest.TestCase):
    def test_catalog_filters_only_include_available_stores(self):
        for game, platforms in [
            (make_game(), "android ios"),
            (make_game(app_store_id=None), "android"),
            (make_game(live=set()), ""),
        ]:
            with self.subTest(platforms=platforms):
                page = bg.render_list_page([game], {game.slug: NO_ASSETS})
                self.assertIn(f'data-platforms="{platforms}"', page)
                self.assertIn('src="/assets/site.js"', page)
                self.assertIn('aria-label="Search games"', page)
                self.assertIn('aria-label="Filter by platform"', page)

    def test_list_orders_live_first_then_title_and_skips_hidden(self):
        games = [
            make_game(slug="b", title="Bravo", live=set()),
            make_game(slug="a", title="Alpha", live=set()),
            make_game(slug="z", title="Zulu", live={"android"}),
            make_game(slug="h", title="Hidden", live={"android"}, hidden=True),
        ]
        html = bg.render_list_page(games, {g.slug: NO_ASSETS for g in games})
        self.assertLess(html.index('href="/g/z/"'), html.index('href="/g/a/"'))
        self.assertLess(html.index('href="/g/a/"'), html.index('href="/g/b/"'))
        self.assertNotIn('href="/g/h/"', html)
        self.assertIn("Stack &amp; Twist", bg.render_list_page([make_game()], {"stacktwist": NO_ASSETS}))


# ---------------------------------------------------------------- build

SITEMAP = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://pionachi.com/</loc><lastmod>2026-11-02</lastmod></url>
  <!-- games:start -->
  <url><loc>https://pionachi.com/g/old/</loc></url>
  <!-- games:end -->
</urlset>
"""


def magick_png(path: Path, size: str, color: str = "#e97854") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["magick", "-size", size, f"xc:{color}", str(path)], check=True)


def dominant_channel(path: Path) -> str:
    out = subprocess.run(["magick", str(path), "-format", "%[fx:r],%[fx:g],%[fx:b]", "info:"],
                         capture_output=True, text=True, check=True).stdout
    r, g, b = (float(v) for v in out.split(","))
    return max(("r", r), ("g", g), ("b", b), key=lambda t: t[1])[0]


@unittest.skipUnless(shutil.which("magick"), "ImageMagick not installed")
class Build(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.games = root / "Games"
        self.out = root / "site"
        self.out.mkdir()
        (self.out / "sitemap.xml").write_text(SITEMAP)
        (self.out / "g" / "old").mkdir(parents=True)
        (self.out / "g" / "old" / "index.html").write_text("stale")
        d = make_game_folder(self.games, "StackTwist", "com.pionachi.stacktwist", "123")
        magick_png(d / "store" / "icon_512.png", "512x512")
        magick_png(d / "store" / "feature_graphic_1024x500.png", "1024x500")
        for i in (1, 2):
            magick_png(d / "store" / "screenshots" / "play" / f"phone_0{i}.png", "1080x1920")
        make_game_folder(self.games, "Secret", "com.pionachi.secret")
        self.entries = [{"folder": "StackTwist", "live": ["android"]},
                        {"folder": "Secret", "live": [], "hidden": True}]

    def tearDown(self):
        self.tmp.cleanup()

    def test_build_writes_pages_and_images(self):
        bg.build(self.entries, self.games, self.out)
        g = self.out / "g" / "stacktwist"
        self.assertTrue((self.out / "g" / "index.html").is_file())
        self.assertEqual(sorted(p.name for p in g.iterdir()),
                         ["icon.webp", "index.html", "og.jpg", "shot-1.webp", "shot-2.webp"])
        out = subprocess.run(["magick", "identify", "-format", "%w %h", str(g / "icon.webp")],
                             capture_output=True, text=True, check=True).stdout
        self.assertEqual(out, "256 256")
        out = subprocess.run(["magick", "identify", "-format", "%w", str(g / "shot-1.webp")],
                             capture_output=True, text=True, check=True).stdout
        self.assertEqual(out, "540")
        page = (g / "index.html").read_text()
        self.assertIn('src="/g/stacktwist/shot-2.webp"', page)
        self.assertIn("https://pionachi.com/g/stacktwist/og.jpg", page)

    def test_hidden_game_has_page_but_is_not_listed(self):
        bg.build(self.entries, self.games, self.out)
        self.assertTrue((self.out / "g" / "secret" / "index.html").is_file())
        self.assertNotIn('href="/g/secret/"', (self.out / "g" / "index.html").read_text())
        self.assertNotIn("/g/secret/", (self.out / "sitemap.xml").read_text())

    def test_stale_game_dir_removed(self):
        bg.build(self.entries, self.games, self.out)
        self.assertFalse((self.out / "g" / "old").exists())

    def test_sitemap_region_replaced_rest_kept(self):
        bg.build(self.entries, self.games, self.out)
        sm = (self.out / "sitemap.xml").read_text()
        self.assertIn("<loc>https://pionachi.com/</loc><lastmod>2026-11-02</lastmod>", sm)
        if bg.LIST_GAMES:
            self.assertIn("<loc>https://pionachi.com/g/</loc>", sm)
        else:
            self.assertNotIn("<loc>https://pionachi.com/g/</loc>", sm)
        self.assertIn("<loc>https://pionachi.com/g/stacktwist/</loc>", sm)
        self.assertNotIn("/g/old/", sm)
        self.assertEqual(sm.count("<!-- games:start -->"), 1)

    def test_og_falls_back_to_icon_when_no_feature_graphic(self):
        (self.games / "StackTwist" / "store" / "feature_graphic_1024x500.png").unlink()
        bg.build(self.entries, self.games, self.out)
        self.assertTrue((self.out / "g" / "stacktwist" / "og.jpg").is_file())

    def test_fewer_screenshots_removes_old_ones(self):
        bg.build(self.entries, self.games, self.out)
        (self.games / "StackTwist" / "store" / "screenshots" / "play" / "phone_02.png").unlink()
        bg.build(self.entries, self.games, self.out)
        self.assertFalse((self.out / "g" / "stacktwist" / "shot-2.webp").exists())

    def test_second_build_is_identical(self):
        bg.build(self.entries, self.games, self.out)
        first = {p: p.read_bytes() for p in self.out.rglob("*") if p.is_file()}
        bg.build(self.entries, self.games, self.out)
        second = {p: p.read_bytes() for p in self.out.rglob("*") if p.is_file()}
        self.assertEqual(first, second)

    # ---- review fixes

    def test_deleting_middle_screenshot_updates_later_shots(self):
        shots = self.games / "StackTwist" / "store" / "screenshots" / "play"
        magick_png(shots / "phone_01.png", "1080x1920", "red")
        magick_png(shots / "phone_02.png", "1080x1920", "lime")
        magick_png(shots / "phone_03.png", "1080x1920", "blue")
        bg.build(self.entries, self.games, self.out)
        (shots / "phone_02.png").unlink()
        bg.build(self.entries, self.games, self.out)
        self.assertEqual(dominant_channel(self.out / "g" / "stacktwist" / "shot-2.webp"), "b")

    def test_missing_game_folder_fails_and_keeps_output(self):
        with self.assertRaises(ValueError):
            bg.build([{"folder": "Nope", "live": []}], self.games, self.out)
        self.assertTrue((self.out / "g" / "old" / "index.html").is_file())

    def test_missing_store_text_fails(self):
        (self.games / "StackTwist" / "store" / "STORE_TEXT.md").unlink()
        with self.assertRaises(ValueError):
            bg.build(self.entries, self.games, self.out)

    def test_bad_slug_fails(self):
        with self.assertRaises(ValueError):
            bg.build([{"folder": "StackTwist", "slug": "stack/twist", "live": []}], self.games, self.out)

    def test_duplicate_slug_fails(self):
        with self.assertRaises(ValueError):
            bg.build([{"folder": "StackTwist", "live": []},
                      {"folder": "Secret", "slug": "stacktwist", "live": []}], self.games, self.out)

    def test_unknown_live_value_fails(self):
        with self.assertRaises(ValueError):
            bg.build([{"folder": "StackTwist", "live": ["iOS"]}], self.games, self.out)

    def test_live_platform_without_link_is_reported(self):
        report = bg.build([{"folder": "Secret", "live": ["ios"]}], self.games, self.out)
        self.assertTrue(any("secret" in line and "ios" in line for line in report), report)
