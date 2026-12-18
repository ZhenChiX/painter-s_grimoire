"""Exercise spotlight cards, dialog transitions and the unmodified collection."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url, touch):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 and
            not r.url.endswith(".zip") else None)
    page.set_default_timeout(5500)
    page.goto(url + "#spotlight", wait_until="networkidle")
    find = page.locator
    keys = find("#flip .spot-key")
    swatch = keys.nth(0)
    assert keys.count() == 5
    assert find("#flip .spot-caption").inner_text() == page.evaluate("t.spotTouch" if touch else "t.spotHint")
    assert find(".pager span").inner_text() == "1 / 80"

    def press(el):
        el.tap() if touch else el.click()

    def expect(index):
        page.wait_for_function("""i => {
            const layers = document.querySelectorAll('#flip .spot-layer');
            return layers[i].classList.contains('lit') &&
              [...layers].filter(l => l.classList.contains('lit')).length===1;
        }""", arg=index)
        assert find(".spot-row .role").inner_text() == keys.nth(index).get_attribute("aria-label")
        assert find("#flip .spot-caption").inner_text() == find(".spot-row .role").inner_text()

    if not touch:
        swatch.hover()
        expect(0)
        page.mouse.move(0, 0)
        assert find(".spot-row").count() == 0
        swatch.click()
        keys.nth(1).hover()
        expect(1)
        page.mouse.move(0, 0)
        expect(0)
        page.keyboard.press("Escape")
        assert find("#details[open]").count() and find(".spot-row").count() == 0
        page.keyboard.press("Tab")
        expect(1)
        page.keyboard.press("Space")
        assert keys.nth(1).get_attribute("aria-pressed") == "true"
        page.keyboard.press("Enter")
        assert find(".spot-row").count() == 0

    press(keys.last)
    expect(4)
    press(find('[data-brand="c"]'))
    expect(4)
    press(find("#zoom"))
    assert find("#artwork .spot-key.lit").get_attribute("data-spot") == "4"
    press(find("#artwork .spot-key").nth(2))
    expect(2)
    assert find("#artwork .spot-caption").inner_text() == "Leather"
    press(find("#artwork .close"))
    expect(2)
    press(keys.nth(2))
    assert find(".spot-row").count() == 0
    for sel in (".cardName", ".overline", ".spot-caption", ".face"):
        node = find("#flip " + sel).first
        if sel == ".face":
            node.tap(position={"x": 6, "y": 40}) if touch else node.click(position={"x": 6, "y": 40})
        else:
            press(node)
        assert not find("#flip.turned").count(), sel
    press(find("#flip img"))
    assert find("#flip.turned .face[inert]").count()
    assert page.evaluate("""() => {
        const text = document.querySelector('.recipe').innerText;
        return text.includes(byId(1).tip) && text.includes(byId(1).reason) && !text.includes('undefined');
    }""")
    study = find("#flip .study")
    assert study.get_attribute("aria-pressed") == "false"
    assert study.get_attribute("aria-describedby") == "study-description"
    press(study)
    assert study.get_attribute("aria-pressed") == "true"
    assert find(".detail-crop.mono").count() == 1
    if touch:
        press(study)
    else:
        page.keyboard.press("Space")
    assert study.get_attribute("aria-pressed") == "false"
    press(find(".recipe strong"))
    assert find("#flip.turned").count()
    press(find("#turn"))
    assert not find("#flip.turned").count()
    press(find(".sample").first)
    assert page.evaluate("navigator.clipboard.readText()") == "#0e355c"
    press(find("#showCompare"))
    assert find("#compare td a").count() == 15
    press(find("#compare .close"))

    for card in range(1, 4):
        assert find("#flip img").get_attribute("src") == f"art/{card}.webp"
        assert find("#flip [aria-pressed=true]").count() == 0
        assert page.evaluate("""async id => {
            const layers = document.querySelectorAll('#flip .spot-layer');
            for (const [i, layer] of [...layers].entries()) {
                const img = new Image();
                img.src = 'spotlights/' + id + '-' + (i + 1) + '.webp';
                await img.decode();
                if (!getComputedStyle(layer,'::after').maskImage.includes(img.src)) return false;
            }
            return layers.length === 5;
        }""", card)
        for i in range(5):
            press(keys.nth(i))
            expect(i)
        press(find("#next"))
    assert find(".pager span").inner_text() == "4 / 80"
    press(find("#details .close"))
    page.wait_for_url("**/#collection")
    assert find("article").count() == 80
    press(find('[data-show="11"]'))
    assert keys.count() == 5
    press(find("#zoom"))
    assert find("#artwork img").get_attribute("src") == "art/11.webp"
    assert find("#artwork .spot-controls").count() == 1
    press(find("#artwork .close"))
    press(find("#details .close"))

    for lang in ["de", "es", "fr", "it", "pl", "ko", "ja", "zh-Hant", "zh-Hans", "en"]:
        find("#language").select_option(lang)
        press(find('[data-show="3"]'))
        assert find(".spot-caption").inner_text() == page.evaluate("spotlightHint()")
        press(keys.nth(0))
        expect(0)
        assert page.evaluate("""() => ['.sheet','.spot-controls','.recipe'].every(sel=>{
            const el=document.querySelector(sel);
            return el.scrollWidth<=el.clientWidth + 1;
        })""")
        press(find("#details .close"))
    # Check the full tour via the real handlers, without input simulation delays.
    page.goto(url + "#spotlight")
    page.wait_for_selector("#details[open]")
    failures = page.evaluate("""async () => {
        const problems = [];
        for (let n=1; n<=80; n++) {
            const c=byId(n);
            const art=$('#flip img');
            const fail = msg => problems.push([n,msg]);
            if (art.getAttribute('src')!=='art/'+n+'.webp') fail('wrong artwork');
            const keys=[...details.querySelectorAll('.spot-key')];
            if (keys.length!==5 || $('#flip .lit')) fail('unexpected selection');
            const layers=[...details.querySelectorAll('.spot-layer')];
            await Promise.all(layers.map(async (layer,i)=>{
                const img=new Image();
                img.src='spotlights/'+n+'-'+(i+1)+'.webp';
                await img.decode();
                if(!getComputedStyle(layer,'::after').maskImage.includes(img.src))fail('mask '+i);
            }));
            await new Promise(resolve=>requestAnimationFrame(resolve));
            for (const [i,key] of keys.entries()){
                key.click();
                const row=$('.spot-row .role');
                if (!row || row.textContent!==key.getAttribute('aria-label') ||
                    !layers[i].classList.contains('lit') || $('#flip.turned'))fail('selection '+i);
            }
            art.click();
            if (!$('#flip.turned') || $('#flip .lit') || !$('.recipe').innerText.includes(c.tip)
                || !$('.recipe').innerText.includes(c.reason))fail('guide');
            const toggle=$('#flip .study');
            const before=toggle.innerHTML;
            toggle.click();
            if (toggle.innerHTML===before || !$('#flip.turned') || toggle.getAttribute('aria-pressed')!=='true')fail('study');
            toggle.click();
            if (toggle.innerHTML!==before)fail('restore');
            $('#turn').click();
            $('#next').click();
        }
        return problems;
    }""")
    assert not failures, failures
    assert find(".pager span").inner_text()=="1 / 80"
    assert not errors, errors


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        for touch, width, height in [(False, 1280, 800), (True, 375, 812), (True, 820, 1180)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch, reduced_motion="reduce",
                                    permissions=["clipboard-read", "clipboard-write"])
            check(page, f"http://127.0.0.1:{server.server_port}/", touch)
            page.close()
            print(f"Passed at {width}x{height}", flush=True)
        browser.close()
