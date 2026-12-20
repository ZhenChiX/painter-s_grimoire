'use strict';
const $=s=>document.querySelector(s);
const paths={
 photo:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 17 5-5 4 4 3-3 7 6"/><circle cx="15" cy="9" r="1.6"/>',
 brush:'<path d="M10 14c1-3 8-12 11-12 2 2-7 12-9 13M9 13c-6-1-3 6-7 7 6 3 12-1 10-5Z"/>',
 play:'<path d="M6 4l13 8-13 8z"/>',
 spotlight:'<circle cx="12" cy="12" r="7.6"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>',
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

const ids=cards.map(c=>c.number),byId=n=>localCards[n-1], num=n=>String(n).padStart(2,'0');
const details=$('#details'),info=$('#info'),grid=$('#grid'),query=$('.search input'),fan=$('#fan');
function read(key,fallback){
 try{
  const value=JSON.parse(localStorage.getItem('grimoire.'+key));
  if(Array.isArray(fallback))return Array.isArray(value) ? value : fallback;
  return typeof value===typeof fallback ? value : fallback;
 }catch{return fallback}
}
function save(key,val){try{localStorage.setItem('grimoire.'+key,JSON.stringify(val))}catch{}}
// Retain valid card IDs from older decks, ignoring duplicates and stale entries.
function savedCards(key){
 return new Set(read(key,[]).filter(id=>ids.includes(id)));
}
let order=[...new Set([...savedCards('order'),...ids])];
let favs=savedCards('favorites'),drawn=[...savedCards('drawn')],audio=read('audio',false);
const brands={ap:'Army Painter',v:'Vallejo',c:'Citadel'};
let brand=read('brand','ap');
if(!Object.hasOwn(brands,brand))brand='ap';
const subject=$('#subject'), comparison=$('#compare');
const theory=$('#theory'), filters=$('#filters'), dock=$('.dock');
for(const key of new Set(cards.map(c=>c.harmony))){
 const option=new Option(key,key);
 option.dataset.text=key;
 theory.add(option);
}
const languagePicker = $('#language');
const compactSearch=matchMedia('(max-width:570px)');
function searchPrompt(){query.placeholder=compactSearch.matches?t.shortSearch:t.search}
compactSearch.addEventListener('change',searchPrompt);
const supported = lang => Object.hasOwn(messages,lang);
function preferredLanguage(){
 const saved=read('language','');
 if(supported(saved))return saved;
 for(const tag of navigator.languages){
  const base=tag.split('-')[0];
  if(base==='zh')return /Hant|TW|HK|MO/i.test(tag)?'zh-Hant':'zh-Hans';
  if(supported(base))return base;
 }
 return 'en';
}
let language=preferredLanguage();
let t=messages[language];
let localCards,searchIndex;
const regions={es:'es-ES',de:'de-DE',fr:'fr-FR',it:'it-IT',pl:'en-PL',ja:'en-JP'};
function product(key,record){
 const [english,code,series,link]=record;
 let name=english,source=link;
 if(key==='v' && vallejoNames[language]?.[code]){
  name=vallejoNames[language][code];
  source=link.replace('/en/',language==='es'?'/':'/'+language+'/');
 }
 if(key==='ap' && ['es','de','fr','it','pl'].includes(language)){
  source=link.replace('/products/','/en-'+language+'/products/');
 }
 if(key==='c' && regions[language] && citadelPages[code] &&
    (!citadelRegionalCodes[language] || citadelRegionalCodes[language].includes(code))){
  source='https://www.warhammer.com/'+regions[language]+'/shop/'+citadelPages[code];
 }
 return {name,english,code,series,source};
}
function paintList(card,key=brand){
 return card.paints.map(([id,role],index)=>({
  ...product(key,paints[id][key]),
  role:card.roles?.[index] || role,
  hex:paints[id].hex,
  brand:brands[key]
 }));
}
function normalize(text){
 return text.normalize('NFKC').toLowerCase()
  .replaceAll('ß','ss').replaceAll('ł','l').replaceAll('’',"'")
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC');
}
function updateLanguage(){
 t=messages[language];
 document.documentElement.lang=language;
 document.title='Painter’s Grimoire · '+t.title;
 $('meta[name="description"]').content=t.intro;
 languagePicker.value=language;
 const guideLocale = {es:'es/',de:'de/',fr:'fr/',it:'it/',ja:'ja/','zh-Hans':'zh-hans/'};
 $('#tutorials').href='https://paint.warhammer.com/'+(guideLocale[language]||'');
 $('#languageCode').textContent=({'zh-Hans':'简','zh-Hant':'繁'})[language]||language.toUpperCase();
 for(const el of document.querySelectorAll('[data-text]')){
  el.textContent=t[el.dataset.text];
  if(el.dataset.icon)el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
 }
 for(const el of document.querySelectorAll('[data-label]')){
  const label=t[el.dataset.label];
  el.setAttribute('aria-label',label);
  if(el.hasAttribute('title'))el.title=label;
 }
 searchPrompt();
 const selected=theory.value;
 const topics=Array.from(theory.options).slice(1);
 topics.sort((a,b)=>a.text.localeCompare(b.text,language));
 theory.append(...topics);
 theory.value=selected;
 document.querySelectorAll('.pick').forEach((button,i)=>{
  button.setAttribute('aria-label',t.position.replace('{i}',i+1));
 });
 localCards=cards.map(card=>({...card,...cardTranslations[language]?.[card.number]}));
 searchIndex=localCards.map((card,i)=>normalize([
  cards[i].title,cards[i].scene,card.title,card.scene,card.harmony,t[card.harmony],
  card.genre,t[card.genre],card.subject,t[card.subject],...card.paints.map(pair=>pair[1]),
  ...Object.keys(brands).flatMap(k=>paintList(card,k).flatMap(p=>[p.name,p.english,p.code,p.brand,p.series,p.role]))
 ].join(' ')));
}
function languageNote(){
 return language==='en'?'':'<p class="language-note">'+t.fallback+'</p>';
}
document.querySelectorAll('[data-icon]:not([data-text])').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
updateLanguage();
languagePicker.onchange=()=>{
 if(busy){languagePicker.value=language;return}
 language=languagePicker.value;
 save('language',language);
 updateLanguage();
 soundState();
 remaining();
 hand.forEach(({id,flight})=>flight.querySelector('.face').innerHTML=face(byId(id)));
 if(page==='workshop-beta')syncLab();
 else if(page==='workshop')workshop?.translate();
 else if(page!=='draw')render();
};
let page,category='All',arranging=false,visible=[],busy=false,current,source,toastTimeout,synth;
function message(text){
 const el=$('#toast');
 (document.querySelector('dialog[open]')||document.body).append(el);
 el.textContent=text;el.classList.add('visible');
 clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.classList.remove('visible'),2200);
}
function soundState(){
 $('#sound').innerHTML=icon(audio?'sound':'mute');
 $('#sound').title=audio?t.mute:t.unmute;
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
let spotlight=null;
for(const dialog of [details,artwork]){
 dialog.addEventListener('cancel',e=>{
  if(spotlight?.clear())e.preventDefault();
 });
}
artwork.addEventListener('close',()=>{
 artwork.querySelector('.viewer').replaceChildren();
 spotlight?.leaveZoom();
});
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
 $('#remaining').innerHTML=icon('stack')+t.remaining.replace('{n}',`<strong>${n}</strong>`).replace('{total}',ids.length);
 $('#shuffle').innerHTML=icon('shuffle')+(n?t.shuffle:t.reshuffle);
}
function reset(){
 if(busy)return;
 drawn=[];save('drawn',drawn);deal();remaining();message(t.restored.replace('{total}',ids.length));
}
$('#reset').onclick=reset;
remaining();
const glints=[[0,35],[6,14],[20,8],[77,7],[84,12],[95,30],[98,66],[61,94],[21,93],[1,65],[13,79],[94,86],[67,1],[30,1]];
$('.sparkles').innerHTML=glints.map(([l,t],i)=>`<span class="glint" style="--l:${l}%;--t:${t}%;--size:${i%3===1?14:7}px;--d:-${i*.75}s"></span>`).join('');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motionPicker=$('#motion');
const savedMotion=read('motion','auto');
motionPicker.value=['on','off'].includes(savedMotion)?savedMotion:'auto';
function motionEnabled(){
 return motionPicker.value==='on' || (motionPicker.value==='auto' && !reduced.matches);
}
function syncMotion(){
 document.documentElement.classList.toggle('no-motion',!motionEnabled());
}
function chooseMotion(value){
 motionPicker.value=value;
 save('motion',value);
 syncMotion();
}
motionPicker.onchange=()=>chooseMotion(motionPicker.value);
$('#enableMotion').onclick=()=>{chooseMotion('on');$('#shuffle').focus({preventScroll:true})};
reduced.addEventListener('change',syncMotion);
syncMotion();

// CSS drives the same motion in every browser. A cancelled or suppressed animation
// must always release the controls, even if the browser drops the end event.
function playMotion(node,name,ms,easing,signal){
 return new Promise(resolve=>{
  const end=e=>{if(e.target===node && e.animationName===name)finish()};
  const cancel=()=>finish(false);
  function finish(completed=true){
   clearTimeout(timeout);
   node.removeEventListener('animationend',end);
   node.removeEventListener('animationcancel',end);
   signal?.removeEventListener('abort',cancel);
   node.style.removeProperty('animation');
   resolve(completed);
  }
  const timeout=setTimeout(finish,ms+1000);
  signal?.addEventListener('abort',cancel,{once:true});
  node.addEventListener('animationend',end);
  node.addEventListener('animationcancel',end);
  node.style.animation=name+' '+ms+'ms '+easing+' both';
  if(getComputedStyle(node).animationName==='none')finish();
 });
}
const slots = [...fan.querySelectorAll('.slot')];
const sleeves = slots.map(slot=>slot.querySelector('.sleeve'));
let hand = [];

// Deal before the click so each position has a real face ready for the turn.
function deal(){
 const available = drawn.length===ids.length ? ids : ids.filter(id=>!drawn.includes(id));
 const pool = available.slice();
 hand = slots.map((slot)=>{
  // With fewer than five remaining, keep all positions playable.
  if(!pool.length)pool.push(...available);
  const [id] = pool.splice(Math.floor(Math.random()*pool.length),1);
  const flight=document.createElement('span');
  flight.className='flight';
  flight.setAttribute('aria-hidden','true');
  flight.innerHTML=`<span class="card-back"></span><span class="face">${face(byId(id))}</span>`;
  slot.querySelector('.flight')?.remove();
  slot.append(flight);
  flight.querySelector('img').decode().catch(()=>{});
  return {id,flight};
 });
}
deal();

async function shuffleDeck(){
 fan.classList.add('shuffling');
 try{
  await Promise.all(sleeves.map((sleeve,i)=>{
   sleeve.style.setProperty('--scatter',(i%2?-1:1)*(30+i*8)+'%');
   sleeve.style.setProperty('--tilt',(i%2?-9:9)+'deg');
   return playMotion(sleeve,'shuffleSleeve',280,'ease-in-out');
  }));
 }finally{fan.classList.remove('shuffling')}
}

function pose(sleeve){
 const rect=sleeve.getBoundingClientRect();
 // The first two components carry scale and rotation for both matrix formats.
 const transform=getComputedStyle(sleeve).transform;
 const [a,b]=transform==='none'?[1,0]:transform.slice(transform.indexOf('(')+1,-1).split(',').map(Number);
 const scale=Math.hypot(a,b);
 return {x:rect.left+rect.width/2, y:rect.top+rect.height/2,
  width:sleeve.offsetWidth*scale,height:sleeve.offsetHeight*scale,
  angle:Math.atan2(b,a)*180/Math.PI};
}

function at(x,y,angle,sx,sy=sx){
 return 'translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+sx+','+sy+')';
}

// Only transform the two preloaded sides of the chosen card. The paint
// sheet is created after the flip, so laying out its rows cannot stall it.
async function reveal(index){
 const slot=slots[index], start=pose(sleeves[index]);
 const {flight}=hand[index];
 slot.classList.add('chosen');
 const w=flight.offsetWidth,h=flight.offsetHeight;
 const scale=Math.min(start.width*1.22/w,innerHeight*.65/h);
 const mx=Math.max(w*scale*.54,Math.min(innerWidth-w*scale*.54,start.x));
 const my=Math.max(h*scale*.53,Math.min(innerHeight-h*scale*.53,start.y-start.height*.06));
 const raised=at(mx-w/2,my-h/2,0,scale);
 flight.style.setProperty('--from',at(start.x-w/2,start.y-h/2,start.angle,start.width/w,start.height/h));
 flight.style.setProperty('--to',raised);
 const controller=new AbortController();
 const cancel=()=>controller.abort();
 const escape=e=>{if(e.key==='Escape')cancel()};
 window.addEventListener('keydown',escape);
 window.addEventListener('hashchange',cancel);
 try{
  const done=await playMotion(flight,'moveCard',420,'cubic-bezier(.2,.65,.24,1)',controller.signal);
  return done && page==='draw' ? {mx,my,width:w*scale,height:h*scale} : null;
 }finally{
  window.removeEventListener('keydown',escape);
  window.removeEventListener('hashchange',cancel);
  slot.classList.remove('chosen');
 }
}

// Move the actual face to its reading position, outside the sheet's scroll area.
async function settle(slot,from){
 const flip=$('#flip'), target=flip.getBoundingClientRect();
 const {width:w,height:h}=target;
 const flight=document.createElement('div');
 flight.className='flight';
 flight.setAttribute('aria-hidden','true');
 flight.inert=true;
 flight.style.width=w+'px';
 flight.style.height=h+'px';
 flight.append(flip.querySelector('.face').cloneNode(true));
 details.append(flight);
 slot.classList.add('empty-slot');
 details.classList.add('revealing');
 flight.style.setProperty('--from',at(from.mx-w/2,from.my-h/2,0,from.width/w,from.height/h));
 flight.style.setProperty('--to',at(target.left,target.top,0,1));
 const controller=new AbortController();
 const cancel=()=>controller.abort();
 details.addEventListener('close',cancel);
 try{
  await playMotion(flight,'moveCard',235,'cubic-bezier(.28,.05,.18,1)',controller.signal);
 }finally{
  details.removeEventListener('close',cancel);
  flight.remove();
  details.classList.remove('revealing');
  slot.classList.remove('empty-slot');
 }
}
async function draw(index){
 if(busy || page!=='draw')return;
 const startHash=location.hash;
 busy=true;
 try{
  if(details.open)details.close();
  chime();
  const animate=motionEnabled();
  if(index===undefined){
   if(animate)await shuffleDeck();
   index=Math.floor(Math.random()*slots.length);
  }
  if(page!=='draw'||location.hash!==startHash||info.open)return;
  const raised=animate ? await reveal(index) : null;
  // A suppressed animation can finish before the browser dispatches hashchange.
  if(location.hash!==startHash || (animate&&!raised))return;
  const {id}=hand[index];
  if(drawn.length===ids.length)drawn=[];
  drawn.push(id);save('drawn',drawn);remaining();
  inspect(id,'draw');
  if(raised)await settle(slots[index],raised);
  deal();
 }finally{busy=false}
}
slots.forEach((slot,index)=>slot.querySelector('.pick').onclick=()=>draw(index));
$('#shuffle').onclick=()=>draw();

function favoriteButton(id){
 const selected=favs.has(id);
 return `<button class="fav" data-fav="${id}" aria-label="${t.favorites} · ${byId(id).title}" aria-pressed="${selected}" title="${selected?t.remove:t.add}">${icon('heart')}</button>`;
}
function toggle(id){
 if(favs.has(id))favs.delete(id);else favs.add(id);
 save('favorites',[...favs]);
 updateSaved();
 document.querySelectorAll('[data-fav="'+id+'"]').forEach(btn=>{
  btn.setAttribute('aria-pressed',favs.has(id));btn.title=favs.has(id)?t.remove:t.add;
 });
 if(page==='favorites'&&!details.open){
  const index=visible.indexOf(id);
  render();
  const next=grid.querySelectorAll('.fav');
  (next[index]||next[index-1]||$('#saved')).focus({preventScroll:true});
 }
}
function swatches(c){
 return `<span class="swatches">${paintList(c).map(p=>`<i style="background:${p.hex}" title="${p.role} · ${p.hex}"></i>`).join('')}</span>`
}
function art(c,lazy){return `<img class="art" loading="${lazy?'lazy':'eager'}" src="art/${c.number}.webp" alt="${c.scene}" width="610" height="610" draggable="false">`}
function faceTitle(c){return `<span class="overline">${t[c.genre]} &nbsp; ✦ &nbsp; ${num(c.number)}</span><span class="cardName">${c.title}</span>`}
function face(c,lazy=false){return `${art(c,lazy)}${faceTitle(c)}${swatches(c)}`}
$('#saved').onclick=()=>{location.hash=page==='favorites'?'collection':'favorites'};
function updateSaved(){
 const saved=$('#saved');
 saved.hidden=arranging;
 saved.setAttribute('aria-pressed',page==='favorites'?'true':'false');
 saved.setAttribute('aria-label',t.favorites+' · '+favs.size);
 saved.querySelector('b').textContent=favs.size;
}
function render(){
 const term=normalize(query.value.trim());
 visible=order.filter(id=>{
  const c=byId(id);
  const match=searchIndex[id-1];
  return (page!=='favorites'||favs.has(id))&&(category==='All'||category===c.genre)&&(!subject.value||subject.value===c.subject)&&(!theory.value||theory.value===c.harmony)&&match.includes(term)
 });
 $('#heading').textContent=t.collection;
 updateSaved();
 dock.classList.toggle('editing',arranging);
 const active=[category!=='All',subject.value,theory.value].filter(Boolean).length;
 filters.querySelector('b').textContent=active||'';
 for(const select of [subject,theory]){
  select.classList.toggle('filtered',!!select.value);
  select.title=select.selectedOptions[0].textContent;
 }
 $('.search').hidden=$('#facets').hidden=filters.hidden=arranging;
 $('#sort').hidden=page!=='collection';
 const sortLabel=arranging?t.done:t.arrange;
 $('#sort').title=sortLabel;
 $('#sort').setAttribute('aria-label',sortLabel);
 $('#sort').innerHTML=icon('move')+'<span>'+sortLabel+'</span>';
 $('#reorder').hidden=!arranging;
 document.querySelectorAll('.categories button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.text===category));
 grid.classList.toggle('arrange',arranging);
 grid.innerHTML=visible.map((id,index)=>`<article draggable="${arranging}" data-id="${id}">
 <button class="face" data-show="${id}" ${arranging?'disabled':''}>${face(byId(id),true)}</button>
 ${arranging?`<div class="moveRow"><button class="action" data-dir="-1" aria-label="${t.earlier}" ${index===0?'disabled':''}>${icon('prev')}</button>${icon('move')}<button class="action" data-dir="1" aria-label="${t.later}" ${index===visible.length-1?'disabled':''}>${icon('next')}</button></div>`:favoriteButton(id)}</article>`).join('');
 if(!visible.length){
  let none=page==='favorites'&&!favs.size;
  grid.innerHTML=`<div class="empty"><h2>${none?t.none:t.noMatch}</h2><p>${none?t.heart:t.retry}</p>${none?'<a class="action" href="#collection">' + t.browse + '</a>':'<button class="action" id="clear">' + t.clear + '</button>'}</div>`;
 }
}
function clearFilters(){category='All';query.value='';subject.value=theory.value='';filters.setAttribute('aria-expanded','false')}
const tourHash=/^#spotlight(?:\/(\d+))?$/;
const compactReader=matchMedia('(max-width:800px), (max-height:490px)');
// Keep the previous and next controls near the art in a single-column reader.
function placePager(){
 const pager=details.querySelector('.pager');
 if(pager?.querySelector('#next')){
  details.querySelector(compactReader.matches?'.artBtns':'.row-actions').append(pager);
 }
}
compactReader.addEventListener('change',placePager);
let workshop;
async function openWorkshop(){
 const root=$('#workshop');
 root.textContent='…';
 try{
  const {mount}=await import('./workshop/ui.mjs');
  if(page==='workshop'&&!workshop)workshop=mount(root);
 }catch(error){
  root.textContent=t.sampleError;
  console.error(error);
 }
}
// Keep the local editor mounted across tab switches, so painters can
// look up a recipe without losing their photo. Only deck data enters it.
let labFrame;
function syncLab(){
 if(!labFrame){
  labFrame=document.createElement('iframe');
  labFrame.src='workshop/beta.html';
  labFrame.onload=syncLab;
  $('#photoLab').append(labFrame);
 }
 labFrame.title=t.photoLab;
 const editor=labFrame.contentWindow;
 if(!editor?.setDeck)return;
 editor.setDeck(language,t,localCards.map(c=>({
  id:c.number,title:c.title,theory:t[c.harmony],tonal:!!studies[c.number].tonal,
  favorite:favs.has(c.number),inks:paintList(c).map(({name,code,hex})=>({name,code,hex}))
 })));
}
function route(){
 const tour=location.hash.match(tourHash);
 const demo=tour && Number(tour[1] || 1);
 const target=tour?'collection':location.hash.slice(1);
 const inLibrary=name=>name==='collection'||name==='favorites';
 const previous=page;
 page=['collection','favorites','workshop','workshop-beta'].includes(target)?target:'draw';
 if(comparison.open)comparison.close();
 if(artwork.open)artwork.close();
 if(details.open)details.close();
 if(info.open)info.close();
 arranging=false;
 if(!inLibrary(previous)||!inLibrary(page)||tour)clearFilters();
 document.body.classList.toggle('browsing',page!=='draw');
 $('#draw').hidden=page!=='draw';$('#library').hidden=!inLibrary(page);
 $('#photoLab').hidden=page!=='workshop-beta';
 if(page==='workshop-beta')syncLab();
 $('#workshop').hidden=page!=='workshop';
 if(page==='workshop'){
  if(!workshop)openWorkshop();
 }else if(workshop){
  workshop.dispose();
  workshop=null;
 }
 for(const a of document.querySelectorAll('nav a')){
  if(a.hash==='#'+(inLibrary(page)?'collection':page))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 }
 if(inLibrary(page))render();
 if(inLibrary(page)&&inLibrary(previous)&&!tour&&dock.getBoundingClientRect().top<=$('header').offsetHeight+1){
  window.scrollTo(0,scrollY+grid.getBoundingClientRect().top-dock.offsetHeight-$('header').offsetHeight-16);
 }else window.scrollTo(0,0);
 if(hasSpotlight(demo))inspect(demo,'spotlight');
}
addEventListener('hashchange',route);
route();
// Keep the first result visible when a filter narrows a long collection.
function refine(){
 const headerHeight=$('header').offsetHeight;
 if(dock.getBoundingClientRect().top<=headerHeight+1){
  window.scrollTo(0,scrollY+grid.getBoundingClientRect().top-dock.offsetHeight-headerHeight-16);
 }
 render();
}
filters.onclick=()=>filters.setAttribute('aria-expanded',filters.getAttribute('aria-expanded')!=='true');
dock.onkeydown=e=>{
 if(e.key==='Escape'&&filters.getAttribute('aria-expanded')==='true'){
  filters.setAttribute('aria-expanded','false');filters.focus();
 }
};
$('.categories').onclick=e=>{if(e.target.tagName==='BUTTON'){category=e.target.dataset.text;refine()}};
query.oninput=subject.onchange=theory.onchange=refine;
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
  <button class="sample" data-hex="${p.hex}" style="background:${p.hex}" title="${t.copyHex} ${p.hex}" aria-label="${t.copyHex} · ${p.role} ${p.hex}">${icon('copy')}</button>
  <a target="_blank" rel="noopener noreferrer" href="${p.source}" title="${p.english} · ${p.brand} · ${p.series} · ${p.code}">
  <div>${p.name} ${icon('external')}</div><small>${p.english!==p.name?p.english+' · ':''}${p.series} · ${p.code}</small></a>
  <span class="role">${p.role}</span></div>`).join('');
}
function selectBrand(key){
 brand=key;
 save('brand',brand);
 document.querySelectorAll('[data-brand]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.brand===key));
 $('.bottles').innerHTML=rows(byId(current));
 $('#listType').textContent=key==='ap'?t.ref:t.alt;
 spotlight?.renderSpot();
}
function compare(){
 const card=byId(current);
 comparison.innerHTML=`<button class="close" aria-label="${t.close}">${icon('x')}</button>
 <div class="overline">${t.comparison}</div><h2 id="compare-title">${card.title}</h2>
 <p>${t.explain}</p>${languageNote()}
 <table><thead><tr><th scope="col">${t.target}</th>${Object.values(brands).map(b=>`<th scope="col">${b}</th>`).join('')}</tr></thead>
 <tbody>${paintList(card).map((p,i)=>`<tr><th scope="row"><i style="background:${p.hex}"></i>${p.role}</th>${Object.keys(brands).map(k=>{
 const alt=paintList(card,k)[i];
 return `<td><a target="_blank" rel="noopener noreferrer" title="${alt.english}" href="${alt.source}">${alt.name}<small>${alt.series}</small><small>${alt.code}</small></a></td>`
 }).join('')}</tr>`).join('')}</tbody></table>`;
 $('#compare .close').onclick=()=>comparison.close();
 comparison.showModal();comparison.scrollTop=0;
}
function readingOrder(){
 return source==='spotlight' ? ids.filter(hasSpotlight) : visible;
}
function inspect(id,from){
 const toast=$('#toast');document.body.append(toast);toast.classList.remove('visible');
 current=id; source=from;
 details.classList.toggle('dealt',from==='draw');
 const c=byId(id), sequence=readingOrder(), i=sequence.indexOf(id);
 const next=from==='draw'?`<button class="primary" id="again">${icon('shuffle')}${drawn.length===ids.length?t.newDeck:t.again}</button>`:sequence.length===1?'':`<button class="action" id="prev" aria-label="${t.prev}">${icon('prev')}</button><span>${i+1} / ${sequence.length}</span><button class="action" id="next" aria-label="${t.next}">${icon('next')}</button>`;
 details.innerHTML=`<div class="sheet"><button class="close" aria-label="${t.close}">${icon('x')}</button>
 <div class="detail-body">
 <div class="left-panel">
 ${spotlightCard(c)}
 <div class="artBtns"><button class="text-btn" id="zoom" aria-label="${t.full}" title="${t.full}">${icon('expand')} ${t.art}</button>
 <button class="enable-motion">${icon('play')}${t.enableMotion}</button></div>
 </div>
 <div class="right-panel">
 <div class="overline">${t[c.genre]} &nbsp; ✦ &nbsp; ${t.card} ${num(c.number)}</div>
 <h2 id="card-title">${c.title}</h2>
 <div class="harmony">${t[c.harmony]}</div>
 <div class="brands" role="group" aria-label="${t.brand}">${Object.entries(brands).map(([k,name])=>`<button data-brand="${k}" aria-pressed="${brand===k}">${name}</button>`).join('')}</div>
 <div class="matcher"><span id="listType">${brand==='ap'?t.ref:t.alt}</span><button id="showCompare">${t.compare}</button></div>
 <div class="bottles" aria-live="polite">${rows(c)}</div>
 ${languageNote()}
 <div class="row-actions">${favoriteButton(id)}<button class="action" id="copy">${icon('copy')}${t.copy}</button><div class="pager">${next}</div></div>
 </div></div></div>`;
 placePager();
 bindArtwork($('#flip .turn-hit'));
 spotlight=hasSpotlight(id)?createSpotlight(c):null;
 if(!details.open)details.showModal();

 $('.sheet').scrollTop=0;
}
async function flip(turned){
 const card=$('#flip'), turn=card.querySelector('.turn');
 if(card.hasAttribute('data-flipping') || card.classList.contains('turned')===turned)return;
 card.setAttribute('data-flipping','');
 spotlight?.clear();
 // Swap at the edge. No text or composited child ever rotates past 90 degrees.
 const animate=motionEnabled();
 turn.style.setProperty('--edge',turned?'90deg':'-90deg');
 try{
  if(animate)await playMotion(turn,'foldAway',160,'ease-in');
  if(!card.isConnected || !details.open)return;
  card.classList.toggle('turned',turned);
  card.querySelector('.face').toggleAttribute('inert',turned);
  card.querySelector('.recipe').toggleAttribute('inert',!turned);
  $('.sheet').scrollTop=0;
  card.querySelector(turned?'.study':'.turn-hit').focus({preventScroll:true});
  if(animate)await playMotion(turn,'foldOpen',180,'ease-out');
 }finally{
  card.removeAttribute('data-flipping');
 }
}
function step(dir){
 const sequence=readingOrder(),n=sequence.length;if(n<2)return;
 inspect(sequence[(sequence.indexOf(current)+dir+n)%n],source);
 if(source==='spotlight')history.replaceState(null,'','#spotlight/'+current);
 $(dir>0?'#next':'#prev').focus({preventScroll:true})
}
async function copy(value,notice){
 try{await navigator.clipboard.writeText(value);message(notice)}
 catch{
  const field=document.createElement('textarea');field.value=value;details.append(field);
  field.select();const success=document.execCommand('copy');field.remove();
  if(success)message(notice);else prompt(t.manual,value)
 }
}
details.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('close'))details.close();
 if(busy)return;
 if(b.dataset.fav){toggle(current);message(favs.has(current)?t.saved:t.removed)}
 if(b.dataset.hex)copy(b.dataset.hex,t.hexDone+' '+b.dataset.hex);
 if(b.classList.contains('enable-motion')){
  chooseMotion('on');
  $('#flip.turned #turn, #flip:not(.turned) .turn-hit').focus({preventScroll:true});
 }
 if(b.classList.contains('study')){
  const changed=b.getAttribute('aria-pressed')!=='true';
  b.innerHTML=studyPlate(byId(current),changed);
  b.setAttribute('aria-pressed',String(changed));
 }
 if(b.id==='turn')flip(false);
 if(b.id==='next'||b.id==='prev')step(b.id==='next'?1:-1);
 if(b.id==='zoom'){
  if(spotlight)spotlight.zoom();
  else{
   artwork.querySelector('.viewer').innerHTML=art(byId(current),false);
   artwork.showModal();
  }
 }
 if(b.dataset.brand)selectBrand(b.dataset.brand);
 if(b.id==='showCompare')compare();
 if(b.id==='again')draw();
 if(b.id==='copy'){
  const c=byId(current);copy([c.title,...paintList(c).map(p=>p.name+(p.name===p.english?'':' ('+p.english+')')+' — '+p.brand+' '+p.series+' '+p.code+' ('+p.role+')')].join('\n'),t.copied)
 }
});
details.onclose=()=>{
 if(!details.open && tourHash.test(location.hash))history.replaceState(null,'','#collection');
 if(page==='favorites')render();
};
details.onkeydown=e=>{
 if(source!=='draw'&&readingOrder().length>1&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
};
