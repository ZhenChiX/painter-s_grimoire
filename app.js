'use strict';
const $=s=>document.querySelector(s);
const paths={
 expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 deck:'<rect x="7" y="3" width="13" height="17" rx="2" transform="rotate(12 13 11)"/><path d="M6 6 2 8l5 13 3-1M13 8l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 heart:'<path d="M12 21 3.5 12.4C-2 6.4 6.5-1 12 5.5 17.5-1 26 6.4 20.5 12.4Z"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.5 2.5C12.5 12 12 12.5 12 14M12 17h.01"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 shuffle:'<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-3.5M14 9q2-3 4-3h3m-3-3 3 3-3 3"/>',
 stack:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
 move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
 x:'<path d="M5 5l14 14M19 5 5 19"/>',
 next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5v-2H3v12h2"/>',
 external:'<path d="M8 16 20 4M10 4h10v10M5 4H3v17h18v-2"/>',
 flip:'<path d="M6 8V3h12v5M6 16v5h12v-5M5 10q-9 5 7 5t7-5M5 7v4H1"/>'
};
function icon(k){return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[k]}</svg>`}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const ids=cards.map(c=>c.number),byId=n=>cards[n-1], num=n=>String(n).padStart(2,'0');
const details=$('#details'),info=$('#info'),grid=$('#grid'),query=$('input'),fan=$('#fan');
function read(key,fallback){
 try{return JSON.parse(localStorage.getItem('grimoire.'+key))??fallback}catch{return fallback}
}
function save(key,val){try{localStorage.setItem('grimoire.'+key,JSON.stringify(val))}catch{}}
let order=read('order',ids.slice()),favs=new Set(read('favorites',[])),drawn=read('drawn',[]),audio=read('audio',false);
// Keep the reader’s saved arrangement when a new volume arrives.
order=[...new Set([...order.filter(i=>ids.includes(i)),...ids])];
drawn=[...new Set(drawn.filter(i=>ids.includes(i)))];
const brands={ap:'Army Painter',v:'Vallejo',c:'Citadel'};
let brand=read('brand','ap');
if(!Object.hasOwn(brands,brand))brand='ap';
const subject=$('#subject'), comparison=$('#compare');
const paintList=(card,key=brand)=>card.paints.map(([id,role])=>{
 const [name,code,series,source]=paints[id][key];
 return {role,name,code,series,source,hex:paints[id].hex,brand:brands[key]};
});
const searchIndex=cards.map(c=>[c.title,c.scene,c.harmony,c.genre,c.subject,
 ...Object.keys(brands).flatMap(k=>paintList(c,k).flatMap(p=>[p.name,p.code,p.brand,p.series,p.role]))
].join(' ').toLowerCase());

let page,category='All',arranging=false,visible=[],busy=false,current,source,toastTimeout,synth;
function message(text){
 const el=$('#toast');
 (document.querySelector('dialog[open]')||document.body).append(el);
 el.textContent=text;el.classList.add('visible');
 clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.classList.remove('visible'),2200);
}
function soundState(){
 $('#sound').innerHTML=icon(audio?'sound':'mute');
 $('#sound').title=audio?'Mute sound':'Turn on sound';
 $('#sound').setAttribute('aria-pressed',audio);
}
function chime(){
 if(!audio || !window.AudioContext)return;
 synth??=new AudioContext();
 if(synth.state==='suspended')synth.resume();
 [392,587,784].forEach((hz,i)=>{
   const o=synth.createOscillator(),g=synth.createGain(),t=synth.currentTime+i*.105;
   o.frequency.value=hz;o.connect(g);g.connect(synth.destination);
   g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.05,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.65);o.start(t);o.stop(t+.66);
 });
}
$('#sound').onclick=()=>{audio=!audio;save('audio',audio);soundState();chime()};
soundState();
const artwork=$('#artwork');
$('#artwork .close').onclick=()=>artwork.close();
if(location.hostname.endsWith('.preview.chatgpt.site')||location.hostname.endsWith('--preview.chatgpt.site')||location.hostname==='localhost'||location.hostname==='127.0.0.1'){
 fetch('painters-grimoire.zip',{method:'HEAD'}).then(r=>{$('#download').hidden=!r.ok||r.headers.get('content-type')?.includes('text/html')}).catch(()=>{});
}
$('#help').onclick=()=>{if(!busy)info.showModal()};
$('#info .close').onclick=()=>info.close();
for(const d of [details,info,artwork,comparison])d.addEventListener('click',e=>{
 const b=d.getBoundingClientRect();
 if(e.target===d && (e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom))d.close()
});
function remaining(){
 const n=ids.length-drawn.length;
 $('#remaining').innerHTML=icon('stack')+`<strong>${n}</strong> of ${ids.length} cards remaining`;
 $('#shuffle').innerHTML=icon('shuffle')+(n?'Shuffle & Draw':'Shuffle Again');
}
function reset(){
 if(busy)return;
 drawn=[];save('drawn',drawn);remaining();message('All '+ids.length+' cards are back in the deck');
}
$('#reset').onclick=reset;
remaining();
const glints=[[0,35],[6,14],[20,8],[77,7],[84,12],[95,30],[98,66],[61,94],[21,93],[1,65],[13,79],[94,86],[67,1],[30,1]];
$('.sparkles').innerHTML=glints.map(([l,t],i)=>`<span class="glint" style="--l:${l}%;--t:${t}%;--size:${i%3===1?14:7}px;--d:-${i*.75}s"></span>`).join('');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sleeves = [...fan.querySelectorAll('.sleeve')];

async function shuffleDeck(){
 if(reduced.matches || !fan.animate)return;
 // Move only composited transforms. Preserve the fan angles even if the pointer moves.
 const turns=sleeves.map((card,i)=>{
  const side=i%2===0?-1:1, outer=i<2;
  const rest=getComputedStyle(card).transform;
  const motion=i===4?[
   {transform:rest},
   {transform:'translate3d(0, 4%, 0) scale(.96)',offset:.35},
   {transform:'translate3d(-38%,-5%,0) rotate(-10deg)',offset:.7},
   {transform:'translate3d(0,-10%,0) scale(1.09)'}
  ]:[
   {transform:rest},
   {transform:`translate3d(${side*(outer?115:74)}%,6%,0) rotate(${side*14}deg)`,offset:.31},
   {transform:`translate3d(${-side*(outer?18:8)}%,1%,0) rotate(${-side*5}deg)`,offset:.76},
   {transform:`translate3d(${side*(outer?14:7)}%,2%,0) rotate(${side*4}deg)`}
  ];
  return card.animate(motion,{duration:300,fill:'forwards',easing:'linear'});
 });
 await Promise.allSettled(turns.map(a=>a.finished));
 const origin=sleeves[4].getBoundingClientRect();
 turns.forEach(a=>a.cancel());
 return origin;
}

function turnOver(origin){
 const target=$('#flip'), rect=target.getBoundingClientRect();
 const dx=origin.left+origin.width/2-rect.left-rect.width/2;
 const dy=origin.top+origin.height/2-rect.top-rect.height/2;
 const start=origin.width/rect.width;
 const back=document.createElement('span');
 back.className='flying-back';
 target.append(back);
 const opts={duration:320,easing:'cubic-bezier(.37,.14,.24,.98)'};
 const from='translate3d('+dx+'px,'+dy+'px,0) scale('+start+')';
 const end='translate3d(0,0,0) scale(1)';
 target.animate([{transform:from},{transform:end}],opts);
 back.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(180deg)'}],{...opts,fill:'both'})
     .finished.finally(()=>back.remove());
 target.querySelector('.turn').animate([{transform:'rotateY(-180deg)'},{transform:'rotateY(0deg)'}],opts);
}
async function draw(){
 if(busy)return;
 busy=true;
 try{
  if(details.open)details.close();
  const pool=drawn.length===ids.length?ids:ids.filter(x=>!drawn.includes(x));
  const id=pool[Math.floor(Math.random()*pool.length)];
  const picture=new Image();
  picture.src='art/'+id+'.webp';
  picture.decode().catch(()=>{});
  chime();
  const origin=await shuffleDeck();
  if(page!=='draw'||info.open)return;
  if(drawn.length===ids.length)drawn=[];
  drawn.push(id);save('drawn',drawn);remaining();
  inspect(id,'draw');
  if(origin)turnOver(origin);
 }finally{busy=false}
}
fan.onclick=$('#shuffle').onclick=draw;

function favoriteButton(id){
 const selected=favs.has(id);
 return `<button class="fav" data-fav="${id}" aria-label="Favorite ${byId(id).title}" aria-pressed="${selected}" title="${selected?'Remove from favorites':'Add to favorites'}">${icon('heart')}</button>`;
}
function toggle(id){
 if(favs.has(id))favs.delete(id);else favs.add(id);
 save('favorites',[...favs]);
 document.querySelectorAll('[data-fav="'+id+'"]').forEach(btn=>{
  btn.setAttribute('aria-pressed',favs.has(id));btn.title=favs.has(id)?'Remove from favorites':'Add to favorites';
 });
 if(page==='favorites'&&!details.open)render();
}
function swatches(c){
 return `<span class="swatches">${paintList(c).map(p=>`<i style="background:${p.hex}" title="${p.role} · ${p.hex}"></i>`).join('')}</span>`
}
function art(c){return `<img class="art" src="art/${c.number}.webp" alt="${c.scene}" width="610" height="610" draggable="false">`}
function face(c){return `${art(c)}<span class="overline">${c.genre} &nbsp; ✦ &nbsp; ${num(c.number)}</span><span class="cardName">${c.title}</span>${swatches(c)}`}
function render(){
 const term=query.value.trim().toLowerCase();
 visible=order.filter(id=>{
  const c=byId(id);
  const match=searchIndex[id-1];
  return (page!=='favorites'||favs.has(id))&&(category==='All'||category===c.genre)&&(!subject.value||subject.value===c.subject)&&match.includes(term)
 });
 $('#heading').textContent=page==='favorites'?'Favorites':'Collection';
 $('.categories').hidden=$('.search').hidden=subject.hidden=arranging;
 $('#sort').hidden=page!=='collection';$('#sort').innerHTML=icon('move')+(arranging?'Done':'Arrange');
 $('#reorder').hidden=!arranging;
 document.querySelectorAll('.categories button').forEach(btn=>btn.setAttribute('aria-pressed',btn.textContent===category));
 grid.classList.toggle('arrange',arranging);
 grid.innerHTML=visible.map((id,index)=>`<article draggable="${arranging}" data-id="${id}">
 <button class="face" data-show="${id}" ${arranging?'disabled':''}>${face(byId(id))}</button>
 ${arranging?`<div class="moveRow"><button class="action" data-dir="-1" aria-label="Move earlier" ${index===0?'disabled':''}>${icon('prev')}</button>${icon('move')}<button class="action" data-dir="1" aria-label="Move later" ${index===visible.length-1?'disabled':''}>${icon('next')}</button></div>`:favoriteButton(id)}</article>`).join('');
 if(!visible.length){
  let none=page==='favorites'&&!favs.size;
  grid.innerHTML=`<div class="empty"><h2>${none?'No favorites yet':'No matching cards'}</h2><p>${none?'Use the heart on a card to save it here.':'Try a different paint, card name or category.'}</p>${none?'<a class="action" href="#collection">Browse collection</a>':'<button class="action" id="clear">Clear filters</button>'}</div>`;
 }
}
function clearFilters(){category='All';query.value='';subject.value=''}
function route(){
 const target=location.hash.slice(1);
 page=['collection','favorites'].includes(target)?target:'draw';
 if(comparison.open)comparison.close();
 if(artwork.open)artwork.close();
 if(details.open)details.close();
 if(info.open)info.close();
 arranging=false;clearFilters();
 document.body.classList.toggle('browsing',page!=='draw');
 $('#draw').hidden=page!=='draw';$('#library').hidden=page==='draw';
 for(const a of document.querySelectorAll('nav a')){
  if(a.hash==='#'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 }
 if(page!=='draw')render();
 window.scrollTo(0,0);
}
addEventListener('hashchange',route);
route();
$('.categories').onclick=e=>{if(e.target.tagName==='BUTTON'){category=e.target.textContent;render()}};
query.oninput=render;subject.onchange=render;
$('#sort').onclick=()=>{arranging=!arranging;clearFilters();render()};
$('#original').onclick=()=>{order=ids.slice();save('order',order);render()};
function move(id,to){
 order.splice(order.indexOf(id),1);order.splice(to,0,id);save('order',order);render()
}
let moving=null;
grid.ondragstart=e=>{
 if(!arranging)return e.preventDefault();
 moving=+e.target.closest('article').dataset.id;e.dataTransfer.setData('text/plain',String(moving))
};
grid.ondragover=e=>{
 if(!moving)return;
 e.preventDefault();const el=e.target.closest('article');
 for(const a of grid.children)a.classList.toggle('drop',a===el)
};
grid.ondragend=()=>{moving=null;grid.querySelector('.drop')?.classList.remove('drop')};
grid.ondrop=e=>{
 e.preventDefault();const el=e.target.closest('article');
 if(moving&&el&&arranging)move(moving,order.indexOf(+el.dataset.id));
 moving=null
};
grid.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='clear'){clearFilters();render()}
 if(b.dataset.show)inspect(+b.dataset.show,'collection');
 if(b.dataset.fav)toggle(+b.dataset.fav);
 if(b.dataset.dir){
  const id=+b.closest('article').dataset.id;move(id,order.indexOf(id)+Number(b.dataset.dir));
  const row=grid.querySelector('[data-id="'+id+'"]');
  (row.querySelector('[data-dir="'+b.dataset.dir+'"]:enabled')||row.querySelector('[data-dir]:enabled')).focus()
 }
};

function rows(c){
 return paintList(c).map(p=>`<div class="row">
  <button class="sample" data-hex="${p.hex}" style="background:${p.hex}" title="Copy target color ${p.hex}" aria-label="Copy ${p.role} target color ${p.hex}">${icon('copy')}</button>
  <a target="_blank" rel="noopener noreferrer" href="${p.source}" title="${p.brand} · ${p.series} · ${p.code}">
  <div>${p.name} ${icon('external')}</div><small>${p.series} · ${p.code}</small></a>
  <span class="role">${p.role}</span></div>`).join('');
}
function selectBrand(key){
 brand=key;
 save('brand',brand);
 document.querySelectorAll('[data-brand]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.brand===key));
 $('.bottles').innerHTML=rows(byId(current));
 $('#listType').textContent=key==='ap'?'Reference paints':'Approximate alternatives';
}
function compare(){
 const card=byId(current);
 comparison.innerHTML=`<button class="close" aria-label="Close comparison">${icon('x')}</button>
 <div class="overline">Five-color comparison</div><h2 id="compare-title">${card.title}</h2>
 <p>Read down one brand for a complete set. Vallejo and Citadel are approximate matches to the Army Painter palette.</p>
 <table><thead><tr><th scope="col">Target</th>${Object.values(brands).map(b=>`<th scope="col">${b}</th>`).join('')}</tr></thead>
 <tbody>${paintList(card).map((p,i)=>`<tr><th scope="row"><i style="background:${p.hex}"></i>${p.role}</th>${Object.keys(brands).map(k=>{
 const alt=paintList(card,k)[i];
 return `<td><a target="_blank" rel="noopener noreferrer" href="${alt.source}">${alt.name}<small>${alt.series}</small><small>${alt.code}</small></a></td>`
 }).join('')}</tr>`).join('')}</tbody></table>`;
 $('#compare .close').onclick=()=>comparison.close();
 comparison.showModal();comparison.scrollTop=0;
}
function inspect(id,from){
 const toast=$('#toast');document.body.append(toast);toast.classList.remove('visible');
 current=id; source=from;
 details.classList.toggle('dealt',from==='draw');
 const c=byId(id), i=visible.indexOf(id);
 const next=from==='draw'?`<button class="primary" id="again">${icon('shuffle')}${drawn.length===ids.length?'New deck':'Draw again'}</button>`:visible.length===1?'':`<button class="action" id="prev" aria-label="Previous card">${icon('prev')}</button><span>${i+1} / ${visible.length}</span><button class="action" id="next" aria-label="Next card">${icon('next')}</button>`;
 details.innerHTML=`<button class="close" aria-label="Close">${icon('x')}</button>
 <div class="detail-body">
 <div class="left-panel">
 <button id="flip" aria-label="Flip card for painting guide" aria-pressed="false">
   <span class="turn"><span class="face">${face(c)}</span>
   <span class="recipe"><span class="overline">Color theory</span>
   <strong>${c.harmony}</strong><span>${c.reason}</span>
   <span class="overline">Painting tip</span><span>${c.tip}</span>${swatches(c)}</span></span>
 </button>
 <div class="artBtns"><button class="text-btn" id="zoom" aria-label="View full artwork" title="View full artwork">${icon('expand')} Artwork</button><button class="text-btn" id="turn">${icon('flip')}<span>Flip for tips</span></button></div>
 </div>
 <div class="right-panel">
 <div class="overline">${c.genre} &nbsp; ✦ &nbsp; Card ${num(c.number)}</div>
 <h2 id="card-title">${c.title}</h2>
 <div class="harmony">${c.harmony}</div>
 <div class="brands" role="group" aria-label="Paint brand">${Object.entries(brands).map(([k,name])=>`<button data-brand="${k}" aria-pressed="${brand===k}">${name}</button>`).join('')}</div>
 <div class="matcher"><span id="listType">${brand==='ap'?'Reference paints':'Approximate alternatives'}</span><button id="showCompare">Compare brands</button></div>
 <div class="bottles" aria-live="polite">${rows(c)}</div>
 <div class="row-actions">${favoriteButton(id)}<button class="action" id="copy">${icon('copy')}Copy paints</button><div class="pager">${next}</div></div>
 </div></div>`;
 if(!details.open)details.showModal();

 details.scrollTop=0;
}
function flip(){
 const btn=$('#flip'),turned=btn.getAttribute('aria-pressed')!=='true';
 btn.setAttribute('aria-pressed',turned);
 btn.setAttribute('aria-label',turned?'Show card artwork':'Flip card for painting guide');
 $('#turn span').textContent=turned?'Show front':'Flip for tips'
}
function step(dir){
 const n=visible.length;if(n<2)return;
 inspect(visible[(visible.indexOf(current)+dir+n)%n],source);
 $(dir>0?'#next':'#prev').focus({preventScroll:true})
}
async function copy(value,notice){
 try{await navigator.clipboard.writeText(value);message(notice)}
 catch{
  const field=document.createElement('textarea');field.value=value;details.append(field);
  field.select();const success=document.execCommand('copy');field.remove();
  if(success)message(notice);else prompt('Copy this text',value)
 }
}
details.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('close'))details.close();
 if(b.dataset.fav){toggle(current);message(favs.has(current)?'Saved to favorites':'Removed from favorites')}
 if(b.dataset.hex)copy(b.dataset.hex,'Copied '+b.dataset.hex);
 if(b.id==='flip'||b.id==='turn')flip();
 if(b.id==='next'||b.id==='prev')step(b.id==='next'?1:-1);
 if(b.id==='zoom'){
  const img=$('#artwork img');img.src='art/'+current+'.webp';img.alt=byId(current).scene;
  artwork.showModal()
 }
 if(b.dataset.brand)selectBrand(b.dataset.brand);
 if(b.id==='showCompare')compare();
 if(b.id==='again')draw();
 if(b.id==='copy'){
  const c=byId(current);copy([c.title,...paintList(c).map(p=>p.name+' — '+p.brand+' '+p.series+' '+p.code+' ('+p.role+')')].join('\n'),'Five paints copied')
 }
});
details.onclose=()=>{if(page==='favorites')render()};
details.onkeydown=e=>{
 if(source==='collection'&&visible.length>1&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
};
