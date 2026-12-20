"""Exercise local-only uploads, corrections and the combined collection."""
from argparse import ArgumentParser
from base64 import b64decode
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from workshop import Quiet


def exercise(browser, url, extras):
    page = browser.new_page(viewport={"width":375,"height":550}, has_touch=True, locale="en-US")
    page.set_default_timeout(15000)
    errors, requests = [], []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append((r.method,r.url)))
    page.goto(url+'#collection')
    assert not any('/workshop/' in u for _,u in requests)
    page.locator('[data-fav="1"]').tap()
    page.locator('[data-fav="13"]').tap()
    page.locator('.search input').fill("Iron Battalion")
    page.locator('#saved').tap()
    page.wait_for_url('**/#favorites')
    assert page.locator('#saved b').inner_text()=='2'
    assert page.locator('nav [aria-current]').get_attribute('href')=='#collection'
    assert page.locator('article').count()==1
    page.locator('.search input').fill('')
    assert page.locator('article').count()==2
    page.locator('[data-fav="13"]').tap()
    assert page.locator('article').count()==1
    page.reload()
    page.wait_for_selector('[data-show="1"]')
    assert page.locator('article').count()==1
    page.locator('#saved').tap()
    page.wait_for_selector('[data-show="80"]',state='attached')
    page.locator('nav [href="#workshop-beta"]').tap()
    frame=page.frame_locator('#photoLab iframe')
    frame.locator('#welcome').wait_for()
    assert frame.locator('select option').count()==80
    assert '♥' in frame.locator('option').first.text_content()
    # Make a rectangular test image. Multiple materials, gray border, alpha.
    image=page.evaluate("""()=>{
        const c=document.createElement('canvas');c.width=220;c.height=300;
        const ctx=c.getContext('2d');
        ctx.fillStyle='#bbb';ctx.fillRect(0,0,220,300);
        ctx.fillStyle='#bd5423';ctx.fillRect(33,25,133,215);
        ctx.fillStyle='#104e86';ctx.fillRect(50,68,110,93);
        ctx.clearRect(0,0,5,5);
        return c.toDataURL().split(',')[1];
    }""")
    name='private-photo-name.png'
    upload={'name':name,'mimeType':'image/png','buffer':b64decode(image)}
    source=frame.locator('#file')
    snapshot=page.evaluate('JSON.stringify(localStorage)')
    source.set_input_files(upload)
    canvas=frame.locator('canvas')
    def ready():
        frame.locator('canvas[aria-busy=false]').wait_for()
    def pixels():
        ready()
        return canvas.evaluate("""c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data
           .reduce((h,v)=>Math.imul(h,31)+v|0,0)""")
    result=pixels()
    assert canvas.evaluate('c=>c.width===220&&c.height===300')
    assert frame.locator('#protect').is_checked()
    frame.locator('[data-mode=original]').tap()
    original=pixels()
    assert original!=result
    frame.locator('[data-mode=map]').tap()
    assert pixels() not in (original,result)
    frame.locator('[data-mode=paint]').tap()
    assert pixels()==result
    frame.locator('#protect').uncheck()
    assert pixels()!=result
    frame.locator('#protect').check()
    assert pixels()==result
    frame.locator('#keep').tap()
    canvas.tap()
    corrected=pixels()
    assert corrected not in (result,original)
    frame.locator('#inks button').first.tap()
    canvas.tap()
    assert pixels()!=corrected
    frame.locator('#undo').tap()
    assert pixels()==corrected
    frame.locator('#undo').tap()
    assert pixels()==result
    frame.locator('#keep').tap()
    canvas.press('ArrowLeft')
    canvas.press('Enter')
    assert pixels()==corrected
    frame.locator('#undo').tap()
    assert pixels()==result
    source.set_input_files({'name':'bad.jpg','mimeType':'image/jpeg','buffer':b'invalid'})
    frame.locator('#error').wait_for()
    assert pixels()==result
    assert page.evaluate('JSON.stringify(localStorage)')==snapshot
    page.locator('nav [href="#collection"]').tap()
    page.locator('nav [href="#workshop-beta"]').tap()
    assert pixels()==result
    for width in (320,375,800,820,1024,1366):
        page.set_viewport_size({'width':width,'height':550 if width<500 else 800})
        for lang in page.locator('#language option').evaluate_all('a=>a.map(el=>el.value)'):
            page.select_option('#language',lang)
            assert page.evaluate("""()=>{
                const f=document.querySelector('iframe').contentDocument;
                const nav=document.querySelector('nav').getBoundingClientRect();
                return document.documentElement.scrollWidth<=innerWidth &&
                    f.documentElement.scrollWidth<=f.documentElement.clientWidth+1 &&
                    !f.body.innerText.includes('undefined') &&
                    (innerWidth<=800 || nav.right<=document.querySelector('.utilities').getBoundingClientRect().left+1)
            }"""),(width,lang)
    page.select_option('#language','en')
    for path in extras:
        source.set_input_files(path)
        frame.locator('#loading').wait_for(state='hidden')
        assert not frame.locator('#error').is_visible()
        recolored=pixels()
        frame.locator('[data-mode=original]').click()
        assert pixels()!=recolored
        print('Repainted',path.name,flush=True)
    assert not any(name in u or (u.startswith("http") and
        (not u.startswith(url) or method not in ('GET','HEAD'))) for method,u in requests)
    # Existing worker must let the editor keep working with networking disabled.
    page.context.set_offline(True)
    frame.locator('select').select_option("14")
    frame.locator('[data-mode=paint]').click()
    changed=pixels()
    frame.locator('#shufflePalette').click()
    assert pixels()!=changed
    frame.locator('#remove').click()
    frame.locator('#welcome').wait_for()
    assert canvas.evaluate('c=>c.width===1&&c.height===1')
    page.context.set_offline(False)
    page.reload()
    frame.locator('#welcome').wait_for()
    assert not errors,errors
    page.close()

    page=browser.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script('window.Worker=undefined')
    page.goto(url+'#workshop-beta')
    frame=page.frame_locator('iframe')
    frame.locator('#welcome').wait_for()
    frame.locator('#file').set_input_files(upload)
    ready()
    assert not errors,errors
    page.close()


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--browser',choices=['chromium','webkit','firefox'],default='chromium')
    parser.add_argument('--url')
    parser.add_argument('photos',nargs='*',type=Path)
    args=parser.parse_args()
    handler=partial(Quiet,directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        engine=getattr(pw,args.browser)
        browser=engine.launch(executable_path=which('chromium') if args.browser=='chromium' else engine.executable_path)
        exercise(browser,args.url or f'http://127.0.0.1:{server.server_port}/',args.photos)
        print('Passed Workshop Beta',args.browser,browser.version)
        browser.close()
