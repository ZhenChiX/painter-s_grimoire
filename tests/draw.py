"""Run with Python Playwright and Chromium installed, using python tests/draw.py."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


def check_draws(page, touch):
    page.wait_for_selector(".pick")
    # Find the exposed part of each overlapping button in the resting fan.
    points = page.locator("#fan").evaluate("""fan => {
      const box = fan.getBoundingClientRect();
      const y = box.top + box.height * .46;
      return [...fan.querySelectorAll('.pick')].map(button => {
        const hits = [];
        for (let x = 0; x < innerWidth; x++)
          if (document.elementFromPoint(x, y) === button) hits.push(x);
        return [hits[Math.floor(hits.length/2)], y];
      });
    }""")
    assert len(points) == 5
    for i, (x, y) in enumerate(points):
        slot = page.locator(".slot").nth(i)
        expected = slot.locator("img").get_attribute("src")
        if touch:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.move(x, y)
            assert slot.locator(".pick:hover").count() == 1
            page.mouse.click(x, y)
        slot.locator(".flight").wait_for(state="visible")
        duration = slot.locator(".flight .face").evaluate(
            "el => el.getAnimations()[0].effect.getTiming().duration"
        )
        assert 333 <= duration <= 500
        page.wait_for_selector("#details[open]:not(.revealing)")
        assert page.locator("#flip img").get_attribute("src") == expected
        page.keyboard.press("Escape")

    page.locator(".pick").first.focus()
    page.keyboard.press("Enter")
    page.wait_for_selector(".chosen .flight")
    page.keyboard.press("Escape")
    page.wait_for_selector(".chosen", state="detached")
    assert int(page.locator("#remaining strong").inner_text()) == page.evaluate("cards.length") - 5
    page.emulate_media(reduced_motion="reduce")
    page.locator("#shuffle").click()
    page.wait_for_selector("#details[open]")
    assert not page.locator(".chosen, .revealing, .shuffling").count()
    page.locator("#details .fav").click()
    page.keyboard.press("Escape")
    page.locator("#reset").click()
    page.reload()
    page.locator('nav a[href="#collection"]').click()
    page.locator('#saved').click()
    page.wait_for_selector("article")
    assert page.locator("article").count() == 1


def check_languages(page):
    saved = page.locator("article").get_attribute("data-id")
    picker = page.locator("#language")
    for lang in ("es", "fr", "it", "pl", "ko", "ja", "zh-Hant", "zh-Hans", "de"):
        picker.select_option(lang)
        assert page.locator("html").get_attribute("lang") == lang
        assert page.locator("article").get_attribute("data-id") == saved
    page.reload()
    assert picker.input_value() == "de"
    page.locator('a[href="#collection"]').click()
    page.wait_for_selector('[data-show="1"]')
    for term in ("Knochenweiß", "Bone White", "72.034"):
        page.locator("input").fill(term)
        assert page.locator('[data-show="1"]').count() == 1
    page.locator('[data-show="1"]').click()
    page.locator('[data-brand="v"]').click()
    assert "Knochenweiß" in page.locator(".bottles").inner_text()
    assert "Bone White" in page.locator(".bottles").inner_text()
    assert page.locator("#details .language-note").is_visible()
    page.keyboard.press("Escape")
    page.locator("input").fill("")
    for lang, title, role, paint in (
        ("it", "L’ultima sentinella", "Lanterna", "Bianco Osso"),
        ("pl", "Ostatnia warta", "Latarnia", "Bone White"),
        ("ko", "마지막 파수꾼", "등불", "Bone White"),
    ):
        picker.select_option(lang)
        if lang == "pl":
            page.locator("input").fill("Miedziany przyplyw")
            assert page.locator('[data-show="14"]').count() == 1
        if lang == "it":
            page.locator("input").fill("L'ultima sentinella")
            assert page.locator('[data-show="1"]').count() == 1
        for term in (title, role, paint):
            page.locator("input").fill(term)
            assert page.locator('[data-show="1"]').count() == 1
        page.locator('[data-show="1"]').click()
        assert page.locator("#card-title").inner_text() == title
        bottles = page.locator(".bottles")
        assert paint in bottles.inner_text() and "Bone White" in bottles.inner_text()
        assert page.locator("#details .language-note").is_visible()
        for key, region in (("v", "it" if lang == "it" else "en"),
                            ("ap", "en-" + lang if lang != "ko" else "")):
            page.locator(f'[data-brand="{key}"]').click()
            prefix = ("/" + region if region else "") + "/products/"
            links = bottles.locator("a").evaluate_all("els => els.map(a => a.pathname)")
            assert len(links) == 5 and all(link.startswith(prefix) for link in links), links
        page.locator('[data-brand="v"]').click()
        page.keyboard.press("Escape")
        page.locator("input").fill("")
    picker.select_option("ja")
    page.locator('[data-show="1"]').click()
    assert page.locator("#card-title").inner_text() == "最後の番人"
    assert "Bone White" in page.locator(".bottles").inner_text()
    assert "Knochenweiß" not in page.locator(".bottles").inner_text()


def check_collection(page):
    page.keyboard.press("Escape")
    page.locator("#language").select_option("en")
    assert page.locator("article").count() == 80
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    assert page.evaluate("""() => {
        const header = document.querySelector('header').getBoundingClientRect();
        const toolbar = document.querySelector('.dock').getBoundingClientRect();
        return header.top === 0 && Math.abs(toolbar.top - header.bottom) < 1
            && document.documentElement.scrollWidth === innerWidth;
    }""")
    if page.locator("#filters").is_visible():
        page.locator("#filters").click()
    page.locator("#theory").select_option("Aerial perspective")
    assert page.locator("article").count() == 4
    page.locator("#subject").select_option("Terrain")
    page.locator(".categories [data-text=Grimdark]").click()
    page.locator("#language").select_option("zh-Hant")
    assert page.locator("#theory").input_value() == "Aerial perspective"
    assert page.locator("article").count() == 2
    page.locator('[data-show="80"]').click()
    assert page.locator("#card-title").inner_text() == "最後錨地"
    page.locator("#flip img").click()
    assert page.locator("#flip.turned").count() == 1
    assert page.evaluate("document.querySelector('.recipe').textContent.includes(byId(80).tip)")


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        for touch, width, height in [(False, 1280, 720), (True, 375, 812)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch, reduced_motion="no-preference")
            page.set_default_timeout(5000)
            errors = []
            page.on("pageerror", lambda error: errors.append(error))
            page.goto(f"http://127.0.0.1:{server.server_port}/", wait_until="networkidle")
            check_draws(page, touch)
            check_languages(page)
            check_collection(page)
            assert not errors, errors
            page.close()
            print(f"Passed at {width}x{height}")
        browser.close()
        server.shutdown()
