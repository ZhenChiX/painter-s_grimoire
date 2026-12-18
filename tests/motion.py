"""Play the draw, shuffle and both sides of the reader with different motion preferences."""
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


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)
    # The deck should still move on engines without the Web Animations API.
    page.add_init_script("""
        Object.defineProperty(Element.prototype, 'animate', {value:undefined});
        Object.defineProperty(window, 'DOMMatrixReadOnly', {value:undefined});
        window.starts=[];
        document.addEventListener('animationstart', e=>starts.push(e.animationName));
    """)
    page.goto(url, wait_until="networkidle")
    find = page.locator

    def events():
        return page.evaluate("starts.splice(0)")

    def change(value):
        find("#help").click()
        find("#motion").select_option(value)
        find("#info .close").click()

    def draw(shuffle=False):
        events()
        if shuffle:
            find("#shuffle").click()
        else:
            find(".pick").nth(2).click()
        page.wait_for_selector("#details[open]:not(.revealing) .turn-hit")
        return events()

    def flip_both(enabled):
        for selector, target in [(".turn-hit", ".turned #turn"), ("#turn", ".turn-hit")]:
            events()
            find(selector).click()
            page.wait_for_selector(target)
            page.wait_for_selector("#flip:not([data-flipping])")
            actual = [name for name in events() if name.startswith("fold")]
            assert actual == (["foldAway", "foldOpen"] if enabled else []), actual

    # Automatic mode respects the OS. An explicit choice survives reload.
    assert find("#motion").input_value() == "auto"
    assert "moveCard" not in draw()
    flip_both(False)
    find("#details .enable-motion").click()
    flip_both(True)
    page.reload(wait_until="networkidle")
    assert find("#motion").input_value() == "on"
    actual = draw(shuffle=True)
    assert actual.count("shuffleSleeve") == 5 and actual.count("moveCard") == 2, actual
    assert "hideBack" in actual and "showFace" in actual, actual
    flip_both(True)
    find("#details .close").click()

    # Sample both halves before the controls return to the next hand.
    samples = page.evaluate("""() => {
        document.querySelectorAll('.pick')[1].click();
        const faces = [...document.querySelectorAll('.chosen .flight > *')];
        return [0.25, 0.75].map(fraction => faces.map(el=>{
            const anim=el.getAnimations()[0];
            anim.currentTime = fraction*anim.effect.getTiming().duration;
            const style = getComputedStyle(el);
            const m = style.transform;
            const scale = Number(m.slice(m.indexOf('(')+1).split(',')[0]);
            return [style.visibility, scale];
        }));
    }""")
    for visible, pair in enumerate(samples):
        state, scale = pair[visible]
        assert state == "visible" and 0 < scale < 1, samples
        assert pair[1-visible][0] == "hidden", samples
    page.wait_for_selector("#details[open]:not(.revealing)")
    find("#details .close").click()
    change("off")
    page.emulate_media(reduced_motion="no-preference")
    assert "moveCard" not in draw()
    flip_both(False)
    find("#details .close").click()
    change("auto")
    assert "moveCard" in draw()
    find("#details .close").click()
    page.emulate_media(reduced_motion="reduce")
    find("#enableMotion").click()
    assert "moveCard" in draw()
    assert not errors, errors


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("browser", choices=["chromium", "webkit", "firefox"], default="chromium", nargs="?")
    parser.add_argument("--executable", help="Browser binary, for example Edge or Brave with the Chromium engine")
    args = parser.parse_args()
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        engine = getattr(pw, args.browser)
        binary = args.executable or (which("chromium") if args.browser == "chromium" else engine.executable_path)
        browser = engine.launch(executable_path=binary)
        page = browser.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        exercise(page, f"http://127.0.0.1:{server.server_port}/")
        print(f"Passed {binary} {browser.version}", flush=True)
        browser.close()
