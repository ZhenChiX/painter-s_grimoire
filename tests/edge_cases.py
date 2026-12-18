"""Browser tests for saved state, deck boundaries and interrupted navigation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url):
    errors = []
    page = browser.new_page(reduced_motion="reduce", locale="en-US")
    page.set_default_timeout(15000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(url)
    page.evaluate("""() => {
        const old = {order: {}, favorites: 42, drawn: false, audio: 'false',
                     language: ['fr'], brand: ['v'], motion: 'invalid'};
        for (const [key,value] of Object.entries(old))
            localStorage.setItem('grimoire.' + key, JSON.stringify(value));
    }""")
    page.reload()
    assert not errors, errors
    assert page.evaluate("""() => order.length===80 && !favs.size && !drawn.length &&
        !audio && language==='en' && brand==='ap' && motionPicker.value==='auto'""")

    page.evaluate("""() => {
        localStorage.setItem('grimoire.order', '[7,2,7,999,null,"1"]');
        localStorage.setItem('grimoire.favorites', '[7,7,2,0,999,"3"]');
        localStorage.setItem('grimoire.drawn', JSON.stringify([...ids.slice(1),80,81]));
        localStorage.setItem('grimoire.language', '{broken');
    }""")
    page.reload()
    assert page.evaluate("""() => order.length===80 && order.slice(0,3).join()==='7,2,1' &&
        [...favs].join()==='7,2' && drawn.length===79 && hand.every(c=>c.id===1)""")
    page.locator(".pick").last.press("Enter")
    assert page.locator("#remaining strong").inner_text() == "0"
    page.locator("#again").click()
    assert page.locator("#remaining strong").inner_text() == "79"
    page.locator("#details .close").click()
    page.locator("#reset").click()
    assert page.evaluate("!drawn.length && favs.size===2 && order[0]===7")

    # Play a whole deck using alternating positions, including the last partial hand.
    sequence = page.evaluate("""async () => {
        const results = [];
        for (let i=0; i<cards.length; i++){
            await draw(i % slots.length);
            results.push(current);
        }
        details.close();
        reset();
        return results;
    }""")
    assert sorted(sequence) == list(range(1, 81)), sequence
    for n in (0, 81, 99999):
        page.goto(url + "#spotlight/" + str(n))
        page.wait_for_function("page==='collection' && !details.open")
    page.goto(url + "#spotlight/80")
    page.wait_for_function("details.open && current===80")
    page.locator("#next").click()
    page.wait_for_url("**/#spotlight/1")
    page.locator("#prev").click()
    page.wait_for_url("**/#spotlight/80")
    page.locator("#details .close").click()
    page.wait_for_url("**/#collection")
    page.locator('nav a[href="#draw"]').click()
    page.wait_for_function("page==='draw'")
    # Enable through the UI so a delayed media query change cannot skip the reveal.
    page.locator("#enableMotion").click()
    assert page.evaluate("motionEnabled() && !document.documentElement.classList.contains('no-motion')")
    # A hash change in the middle of a reveal must release the draw lock.
    started = page.evaluate("""() => {
        $('.pick').click();
        $('.pick').click();
        const revealing = busy && document.querySelectorAll('.chosen').length === 1;
        location.hash='favorites';
        return revealing;
    }""")
    assert started, "Expected a single animated draw before navigation"
    page.wait_for_function("page==='favorites' && !busy")
    assert page.evaluate("!details.open && !drawn.length && !$('.chosen') && visible.length===2")

    # If CSS suppresses the animation, the reveal can resolve before hashchange.
    page.locator('nav a[href="#draw"]').click()
    page.wait_for_function("page==='draw'")
    page.add_style_tag(content=".flight { animation: none !important }")
    page.evaluate("""() => {
        $('.pick').click();
        location.hash='favorites';
    }""")
    page.wait_for_function("page==='favorites' && !busy")
    assert page.evaluate("!details.open && !drawn.length && !$('.chosen')")
    assert not errors, errors
    page.close()

    page = browser.new_page(reduced_motion="reduce")
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("""Object.defineProperty(window, 'localStorage', {
        get(){throw new DOMException('Storage unavailable','SecurityError')}
    });""")
    page.goto(url + "#spotlight/14")
    page.locator("#details .fav").click()
    page.locator("#flip img").click()
    page.locator(".study").click()
    assert page.locator(".study").get_attribute("aria-pressed") == "true"
    assert page.evaluate("favs.has(14)")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        exercise(browser, f"http://127.0.0.1:{server.server_port}/")
        browser.close()
        print("Passed saved state, deck boundaries, deep links and cancelled draws")
