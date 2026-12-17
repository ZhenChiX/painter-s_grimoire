import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const api = runInNewContext(
  ['deck.js','translations.js','spotlight.js'].map(read).join('\n') +
  '\n({cards,messages,cardTranslations,spotlightCard,spotlightHint,insideArtwork,hasSpotlight})',
  {
    CSS: {supports:()=>true}, matchMedia:()=>({matches:true}),
    art:c=>`<img src="${c.number}.webp">`, faceTitle:c=>c.title,
    paintList:c=>c.paints.map(([,role],i)=>({role:c.roles?.[i]||role,hex:'#fff'})),
    icon:()=>'', swatches:()=>'',
    get t(){return strings}
  }
);
let strings;
for(const [language,labels] of Object.entries(api.messages)){
  test(language+' renders the actual guide and five independent roles',()=>{
    strings=labels;
    assert.equal(api.spotlightHint(),labels.spotHint);
    for(const card of api.cards){
      const c={...card,...api.cardTranslations[language]?.[card.number]};
      const html=api.spotlightCard(c);
      assert.ok(!html.includes('undefined'),c.title);
      for(const text of [c.reason,c.tip,labels[c.harmony],labels.front]){
        assert.ok(html.includes(text),c.title+' missing '+text);
      }
      assert.equal(html.match(/class="spot-art turn-hit"/g).length,1);
      if(!api.hasSpotlight(c.number))continue;
      const keys=[...html.matchAll(/data-spot="(\d)" aria-label="([^"]+)"/g)];
      assert.equal(keys.length,5);
      for(let i=0;i<5;i++){
        assert.equal(+keys[i][1],i);
        assert.equal(keys[i][2],c.roles?.[i]||c.paints[i][1]);
      }
    }
  });
}

test('image boundaries reject taps redirected from outside the artwork',()=>{
  const rect={left:58.5,right:316.5,top:66.8,bottom:324.8};
  for(const [x,y,valid] of [[50,92,false],[59,92,true],[60,65,false],
      [316.5,92,false],[125,325,false],[58.5,66.8,true]]){
    assert.equal(api.insideArtwork(rect,x,y),valid);
  }
});
