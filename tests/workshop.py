"""Browser smoke tests and optional full sample × palette benchmark."""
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


def benchmark(page):
    # Same engine as the worker, isolated from frame and network latency.
    agreement=0
    for n in page.locator('[data-sample]').evaluate_all('bs=>bs.map(b=>+b.dataset.sample)'):
        results = page.evaluate("""async id=>{
            const {analyze,render}=await import('./workshop/engine.mjs');
            const canvas=document.createElement('canvas');
            const w=canvas.width=canvas.height=512;
            const ctx=canvas.getContext('2d');
            const img=new Image();img.src='art/'+id+'.webp';await img.decode();
            ctx.drawImage(img,0,0,w,w);
            const source=ctx.getImageData(0,0,w,w).data;
            const stats=[];
            for(const gray of [false,true]){
                if(gray)for(let i=0;i<source.length;i+=4){
                    source[i]=source[i+1]=source[i+2]=Math.round(.2126*source[i]+.7152*source[i+1]+.0722*source[i+2]);
                }
                const before=source.slice();
                const start=performance.now();
                const m=analyze(source,w,w,{sample:id,colors:paintList(byId(id)).map(p=>p.hex)});
                const analysis=Math.round(performance.now()-start);
                if(gray&&!m.mono)throw Error('Monochrome detection');
                if(m.centers.length!==5||!m.sizes.every(n=>n>0))throw Error('Empty zone');
                if(!gray&&id===13){
                    const at=(x,y)=>Math.floor(y*w/200)*w+Math.floor(x*w/200);
                    // Fixed landmarks from the original art, independent of the paint map.
                    const hull=at(165,62),track=at(101,127);
                    const scenery=[at(10,12),at(135,27),at(25,153),at(122,175)];
                    if(m.zones[hull]!==0||m.zones[track]!==2||
                       scenery.some(p=>m.zones[p]!==255))throw Error('Tank landmark misplaced');
                    const one=paintList(byId(id)).map(p=>p.hex);
                    one[0]='#ca191d';
                    const changed=render(m,one).data;
                    const same=p=>[0,1,2,3].every(c=>changed[p*4+c]===before[p*4+c]);
                    if(same(hull)||!same(track)||!scenery.every(same))throw Error('Hull repaint leaked');
                }
                const hashes=new Set(),times=[];
                for(const card of cards){
                    const colors=paintList(card).map(p=>p.hex);
                    const t=performance.now();
                    const {data,slots}=render(m,colors,{tonal:!!studies[card.number].tonal});
                    times.push(performance.now()-t);
                    if(card.number===id&&data.some((v,k)=>before[k]!==v))throw Error('Source palette drift');
                    for(let k=0;k<data.length;k+=4){
                        if(m.zones[k/4]===255 && (data[k]!==before[k]||data[k+1]!==before[k+1]||
                            data[k+2]!==before[k+2]||data[k+3]!==before[k+3]))throw Error('Background drift');
                    }
                    if(slots.slice().sort().join()!=='0,1,2,3,4')throw Error('Invalid mapping');
                    let hash=0;
                    for(let i=0;i<data.length;i+=212)hash=Math.imul(hash,31)+data[i]+257*data[i+1]+65537*data[i+2]|0;
                    hashes.add(hash);
                }
                if(hashes.size!==cards.length||before.some((v,k)=>source[k]!==v))throw Error('Missing variation or mutated source');
                // A separate paint placement check. Read spotlight marks only
                // after fitting the groups and rendering all the destination cards.
                let hits=0;
                if(!gray){
                    const sourceCard=byId(id);
                    const {slots}=render(m,paintList(sourceCard).map(p=>p.hex),{tonal:!!studies[id].tonal});
                    for(let i=0;i<5;i++){
                        const mask=new Image();
                        mask.src='spotlights/'+id+'-'+(i+1)+'.webp';
                        await mask.decode();
                        ctx.clearRect(0,0,w,w);
                        ctx.drawImage(mask,0,0,w,w);
                        const pixels=ctx.getImageData(0,0,w,w).data;
                        const votes=[0,0,0,0,0];
                        for(let k=0;k<m.zones.length;k++)if(m.zones[k]!==255)votes[slots[m.zones[k]]]+=pixels[k*4+3];
                        if(votes[i] && votes.indexOf(Math.max(...votes))===i)hits++;
                    }
                }
                stats.push({gray,analysis,hits,swaps:hashes.size,p95:Math.round(times.sort((a,b)=>a-b)[75]),
                    smallest:Math.round(1000*Math.min(...m.sizes)/(w*w))/10});
            }
            return stats
        }""", n)
        agreement+=results[0]['hits']
        print(n, results, flush=True)
    print('Most frequent swatch matches the reference in',agreement,'of 50 marked areas')


def exercise(browser, url, full):
    page = browser.new_page(viewport={"width": 375, "height": 550}, has_touch=True, locale="en-US")
    page.set_default_timeout(15000)
    requests, errors = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: requests.append(req.url))
    page.goto(url)
    assert not any('/workshop/' in r for r in requests)
    storage = page.evaluate("JSON.stringify(localStorage)")
    page.locator('a[href="#workshop"]').tap()
    done = '#workshop canvas[aria-busy=false]'
    page.wait_for_selector(done)
    assert page.locator('[data-mode=original]').inner_text() == 'Original'
    assert page.locator('[data-sample]').count() == 10
    assert page.locator('.ws-picker option').count() == 80
    assert page.locator('[data-mode=paint]').get_attribute('aria-pressed') == 'true'
    assert page.locator('canvas').bounding_box()['y'] >= page.locator('header').bounding_box()['height']
    if full:
        benchmark(page)

    def pixels():
        page.wait_for_selector(done)
        return page.locator('canvas').evaluate('c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.reduce((h,v)=>Math.imul(h,31)+v|0,0)')

    initial = pixels()
    page.locator('[data-mode=original]').tap()
    original = pixels()
    assert original != initial
    page.locator('.ws-reset').tap()
    assert page.locator('.ws-picker select').input_value() == '13'
    assert pixels() == original
    page.locator('.ws-picker select').select_option('19')
    assert pixels() == initial
    page.locator('[data-mode=map]').tap()
    assert pixels() != initial
    page.locator('[data-mode=paint]').tap()
    assert pixels() == initial
    page.locator('canvas').tap()
    page.wait_for_selector('[data-paint][aria-pressed=true]')
    page.locator('canvas').tap()
    assert pixels() == initial
    page.locator('[data-paint="2"]').tap()
    assert pixels() != initial
    page.locator('.ws-actions .primary').tap()
    assert pixels() != initial
    assert page.locator('.ws-picker select').input_value() != '19'
    page.locator('.ws-picker select').select_option('19')
    assert pixels() == initial
    page.locator('[data-step="1"]').press('Enter')
    page.wait_for_selector(done)
    assert page.locator('.ws-picker select').input_value() == '20'
    page.evaluate("""() => {
        for(const b of document.querySelectorAll('[data-sample]'))b.click();
        for(let i=0;i<8;i++)document.querySelector('.ws-actions .primary').click();
    }""")
    page.wait_for_selector(done)
    assert page.locator('#workshop h1').inner_text() == 'Copper Tide'
    assert page.evaluate("JSON.stringify(localStorage)") == storage
    assert all(r.startswith(url) for r in requests)
    for width in (320,375,800,820,1024,1366):
        page.set_viewport_size({"width":width, "height":550 if width<500 else 800})
        for lang in page.locator('#language option').evaluate_all('opts=>opts.map(o=>o.value)'):
            page.select_option('#language',lang)
            assert page.evaluate("""() => {
                const box=s=>document.querySelector(s).getBoundingClientRect();
                return document.documentElement.scrollWidth<=innerWidth &&
                    box('nav').right<=innerWidth && !document.querySelector('#workshop').innerText.includes('undefined') &&
                    (innerWidth<=800 || box('nav').right<=box('.utilities').left+1)
            }"""), (width,lang)
    page.locator('nav a[href="#collection"]').click()
    page.locator('#saved').click()
    page.wait_for_selector('#workshop canvas',state='detached')
    assert not errors, errors
    page.close()
    # Verify a device without workers and interruption during decoding.
    page = browser.new_page()
    page.add_init_script('window.Worker=undefined')
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url+'#workshop')
    page.wait_for_selector(done)
    page.locator('[data-sample="9"]').click()
    page.locator('a[href="#collection"]').click()
    page.wait_for_selector('#library')
    assert not errors,errors
    page.close()


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--browser',default='chromium',choices=['chromium','webkit','firefox'])
    parser.add_argument('--full',action='store_true')
    args = parser.parse_args()
    handler=partial(Quiet,directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        engine=getattr(pw,args.browser)
        browser=engine.launch(executable_path=which('chromium') if args.browser=='chromium' else engine.executable_path)
        exercise(browser,f'http://127.0.0.1:{server.server_port}/',args.full)
        print('Passed Workshop',args.browser,browser.version)
        browser.close()
