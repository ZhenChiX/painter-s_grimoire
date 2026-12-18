import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
let t;
const {cards, paints, messages, cardTranslations, studies, histograms, studyPlate, lightness, neutral} =
  runInNewContext(['deck.js','translations.js','studies.js'].map(read).join('\n') +
    '\n({cards,paints,messages,cardTranslations,studies,histograms,studyPlate,lightness,neutral})', {
      get t(){return t}
    });

test('All 20 topics have reversible studies with localized controls and role descriptions', () => {
  assert.equal(new Set(cards.map(c=>c.harmony)).size, 20);
  assert.equal(Object.keys(studies).length, cards.length);
  for(const [lang,strings] of Object.entries(messages)){
    t=strings;
    const views=new Set();
    for(const card of cards){
      const c={...card,...cardTranslations[lang]?.[card.number]};
      const first=studyPlate(c,false), second=studyPlate(c,true);
      assert.notEqual(first,second,c.title);
      assert.equal(first,studyPlate(c,false));
      assert.ok(first.includes('art/'+c.number+'.webp'));
      assert.doesNotMatch(first+second,/undefined|NaN|Infinity/);
      assert.ok((c.roles || c.paints.map(pair=>pair[1])).some(label=>(first+second).includes(label)),c.title);
      views.add(first);
    }
    assert.equal(views.size, cards.length);
  }
});

test('Harmony markers use valid paints and traditional 12-step relationships',()=>{
  for(const c of cards){
    const {wheel,swap,mute,focus}=studies[c.number];
    assert.ok(focus.every(n=>n>0 && n<=100));
    const keys=wheel?.map(pair=>pair[0]) ?? swap ?? (mute?[mute]:[]);
    assert.ok(keys.every(id=>c.paints[id-1]), c.title);
    if(!wheel) continue;
    const sectors=wheel.map(pair=>pair[1]);
    assert.ok(sectors.every(n=>Number.isInteger(n)&&n>=0&&n<12));
    const gap=(a,b)=>Math.min(Math.abs(a-b),12-Math.abs(a-b));
    if(c.harmony==='Triadic') assert.ok(sectors.every((s,i)=>gap(s,sectors[(i+1)%3])===4));
    if(['Complementary','Double complementary'].includes(c.harmony)){
      for(let i=0;i<sectors.length;i+=2)assert.equal(gap(sectors[i],sectors[i+1]),6);
    }
    if(c.harmony==='Split-complementary'){
      assert.equal(gap(sectors[0],sectors[1]),5);
      assert.equal(gap(sectors[0],sectors[2]),5);
    }
  }
});

test('Grayscale keeps estimated CIE lightness within 8-bit rounding error',()=>{
  assert.equal(lightness('#000000'),0);
  assert.equal(lightness('#ffffff'),100);
  assert.equal(neutral(0),'#000000');
  assert.equal(neutral(100),'#ffffff');
  for(const L of [7.99,8,8.01])assert.ok(Math.abs(lightness(neutral(L))-L)<.26);
  assert.ok(Math.abs(lightness('#ff0000')-53.24)<.01);
  for(const paint of Object.values(paints)){
    const l=lightness(paint.hex);
    assert.ok(Math.abs(lightness(neutral(l))-l)<.26,paint.hex);
  }
});

test('High and low key graphs count every pixel and favor the expected half',()=>{
  for(const c of cards.filter(c=>['High key','Low key'].includes(c.harmony))){
    const counts=histograms[c.number];
    assert.equal(counts.length,20);
    // The deck's VP8 WebP frames store 14-bit dimensions after the start code.
    const bytes=readFileSync(new URL('../art/'+c.number+'.webp',import.meta.url));
    assert.equal(bytes.toString('ascii',12,16),'VP8 ');
    const pixels=(bytes.readUInt16LE(26) & 0x3fff)*(bytes.readUInt16LE(28) & 0x3fff);
    assert.equal(counts.reduce((a,b)=>a+b),pixels);
    const dark=counts.slice(0,10).reduce((a,b)=>a+b);
    assert.equal(dark>pixels/2,c.harmony==='Low key',c.title);
  }
});

test('A comparison leaves the reference palette unchanged across repeat toggles',()=>{
  t=messages.en;
  const original=JSON.stringify({cards,paints,studies});
  for(const c of cards){
    const chart=studyPlate(c,true);
    studyPlate(c,false);
    assert.equal(studyPlate(c,true),chart,c.title);
  }
  assert.equal(JSON.stringify({cards,paints,studies}),original);
});

test('Only the production hostname loads the analytics module',()=>{
  const html=read('index.html');
  const source=html.match(/<!-- Cloudflare Web Analytics[^]*?<script>([^]*?)<\/script>/)[1];
  for(const hostname of ['localhost','zhenchix.github.io','test-painters-grimoire.techdemo.workers.dev','painters-grimoire.techdemo.workers.dev']){
    const scripts=[];
    runInNewContext(source,{location:{hostname},document:{
      createElement(tag){return {tag,dataset:{}}},
      body:{appendChild(node){scripts.push(node)}}
    }});
    if(hostname==='painters-grimoire.techdemo.workers.dev'){
      assert.equal(scripts.length,1);
      assert.equal(scripts[0].type,'module');
      assert.equal(scripts[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
      assert.match(JSON.parse(scripts[0].dataset.cfBeacon).token,/^[0-9a-f]{32}$/);
    }else assert.equal(scripts.length,0);
  }
});
