"""Check the animated card reader with Playwright in Chromium or WebKit."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_front(page):
    page.wait_for_selector("#flip:not(.turned):not([data-flipping]) .turn-hit")
    issues = page.evaluate("""() => {
        const bad = [];
        const box = el => el.getBoundingClientRect();
        const sheet = box($('.sheet')), card = box($('#flip'));
        if (sheet.right > innerWidth + 1 || sheet.bottom > innerHeight + 1 ||
            $('.sheet').scrollWidth > $('.sheet').clientWidth + 1) bad.push('sheet');
        if ((innerWidth <= 430 && card.width < innerWidth * .92) ||
            (innerWidth >= 1280 && card.width < 400)) bad.push('width');
        const keys = document.querySelectorAll('#flip .spot-key');
        if (keys.length !== 5 || [...keys].some(k => box(k).height < 44 || box(k).width < 44))
            bad.push('swatches');
        const art = box($('.turn-hit'));
        if (Math.abs(art.width - art.height) > 1) bad.push('aspect');
        const controls = '#flip .face, .turn-hit, .turn-hint, #flip .cardName, #flip .spot-key, #flip .spot-caption';
        for (const el of document.querySelectorAll(controls)) {
            const r = box(el);
            if (r.top < sheet.top - 1 || r.bottom > sheet.bottom + 1 || r.left < sheet.left - 1 ||
                r.right > sheet.right + 1 || el.scrollWidth > el.clientWidth + 1)
                bad.push(el.className);
        }
        if ($('.recipe').getClientRects().length) bad.push('back still rendered');
        return bad;
    }""")
    assert not issues, (page.viewport_size, page.locator('html').get_attribute('lang'), issues)


def check_reader(page, url, touch):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(15000)
    page.goto(url + "#spotlight/14", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    find = page.locator

    def press(selector):
        item = find(selector)
        item.tap() if touch else item.click()

    assert find("#card-title").inner_text() == "Copper Tide"
    check_front(page)
    press('#flip [data-spot="4"]')
    page.wait_for_selector("#flip .spot-layer.lit")
    caption = find("#flip .spot-caption").inner_text().strip()
    assert caption == "Reflections", caption
    # Sample the actual animation. A negative horizontal scale mirrors the text.
    page.evaluate("""() => {
        window.mirrored = false;
        const turn = $('.turn');
        turn.addEventListener('click', () => {
            function sample(){
                const matrix = getComputedStyle(turn).transform;
                if (matrix !== 'none' && new DOMMatrixReadOnly(matrix).m11 < -0.001)
                    window.mirrored = true;
                if ($('#flip').hasAttribute('data-flipping')) requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
        });
    }""")
    press("#flip img")
    page.wait_for_selector("#flip.turned:not([data-flipping]) #turn")
    assert not find("#flip .spot-caption").is_visible()
    assert not find("#flip .spot-palette").is_visible()
    assert "Warm–cool contrast" in find(".recipe").inner_text()
    assert page.evaluate("""() => {
        const b = $('#turn').getBoundingClientRect();
        return b.bottom <= $('.sheet').getBoundingClientRect().bottom &&
            !!document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('#turn');
    }""")
    press("#turn")
    check_front(page)
    assert not page.evaluate("window.mirrored")
    assert not find("#flip .lit").count()

    if touch:
        # Keep the same open card while the browser chrome changes and the phone rotates.
        se = page.viewport_size["width"] == 375
        for width, height in ([(375, 667), (667, 314), (375, 490)] if se else [(568, 260), (320, 416)]):
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_function("w => innerWidth === w", arg=width)
            check_front(page)
        assert find(".artBtns #next").count() == 1
    press("#next")
    assert page.url.endswith("#spotlight/15")
    check_front(page)
    press("#details .close")
    page.wait_for_url("**/#collection")
    if touch and page.viewport_size["width"] == 320:
        page.emulate_media(reduced_motion="reduce")
        for lang in ("de", "fr", "es", "it", "pl", "ko", "ja", "zh-Hant", "zh-Hans"):
            find("#language").select_option(lang)
            press('[data-show="1"]')
            check_front(page)
            press("#flip img")
            assert find(".recipe").is_visible() and not find("#flip .spot-caption").is_visible()
            press("#turn")
            check_front(page)
            press("#details .close")
    assert not errors, errors


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("browser", choices=["chromium", "webkit"], default="chromium", nargs="?")
    name = parser.parse_args().browser
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        engine = getattr(pw, name)
        browser = engine.launch(executable_path=which("chromium") if name == "chromium" else engine.executable_path)
        for touch, width, height in [(True, 375, 490), (True, 320, 416), (False, 1366, 768)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1,
                                    locale="en-US", reduced_motion="no-preference")
            check_reader(page, f"http://127.0.0.1:{server.server_port}/", touch)
            page.close()
            print(f"Passed {name} {browser.version} at {width}x{height}", flush=True)
        browser.close()
