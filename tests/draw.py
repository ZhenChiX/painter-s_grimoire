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
    assert page.locator("#remaining strong").inner_text() == "35"
    page.emulate_media(reduced_motion="reduce")
    page.locator("#shuffle").click()
    page.wait_for_selector("#details[open]")
    assert not page.locator(".chosen, .revealing, .shuffling").count()
    page.locator("#details .fav").click()
    page.keyboard.press("Escape")
    page.locator("#reset").click()
    page.reload()
    page.locator('a[href="#favorites"]').click()
    page.wait_for_selector("article")
    assert page.locator("article").count() == 1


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
            assert not errors, errors
            page.close()
            print(f"Passed at {width}x{height}")
        browser.close()
        server.shutdown()
