// Deck data, translations, icons and paint references come from the existing reader.
const samples=[1,3,9,54,50,18,32,73,13,14];
const modes={original:'originalArt',paint:'repaint',map:'paintMap'};
let sample=13,palette=19;

export function mount(root){
 const find=s=>root.querySelector(s);
 if(!document.querySelector('#workshop-css')){
  const css=document.createElement('link');
  css.id='workshop-css';css.rel='stylesheet';
  css.href=new URL('workshop.css',import.meta.url).href;
  document.head.append(css);
 }
 root.innerHTML=`
  <div class="ws-stage">
   <div class="ws-frame"><canvas role="img"></canvas><span role="status"></span></div>
   <div class="ws-modes">
    ${Object.keys(modes).map(k=>`<button data-mode="${k}"></button>`).join('')}
   </div>
  </div>
  <div class="ws-sources">
   <div class="ws-label"><span></span><small></small></div>
   <h1></h1>
   <div class="ws-thumbs">${samples.map(id=>`<button data-sample="${id}"><img src="art/${id}.webp" alt=""></button>`).join('')}</div>
   <button class="ws-reset"><span></span><i aria-hidden="true"></i></button>
  </div>
  <div class="ws-palette">
   <div class="ws-label"><span></span><small></small></div>
   <label class="ws-picker"><b></b>${icon('next')}<select></select></label>
   <div class="ws-theory"></div>
   <div class="ws-chips">${Array.from({length:5},(_,i)=>`<button data-paint="${i}">${icon('spotlight')}</button>`).join('')}</div>
   <div class="ws-hint" aria-live="polite"></div>
   <div class="ws-actions">
    <button data-step="-1">${icon('prev')}</button>
    <button class="primary">${icon('shuffle')}<span></span></button>
    <button data-step="1">${icon('next')}</button>
   </div>
  </div>`;
 const canvas=find('canvas'),ctx=canvas.getContext('2d');
 const status=find('[role=status]'),picker=find('select');
 let mode='paint',focus=-1,point=-1,revision=0,source,worker,fallback,generation=0;
 let ready=false,inFlight=false,scheduled=0;
 const all=(sel,fn)=>root.querySelectorAll(sel).forEach(fn);
 function translate(){
  find('.ws-sources span').textContent=t.examples;
  find('.ws-reset span').textContent=t.originalPalette;
  find('.ws-palette span').textContent=t.palette;
  picker.setAttribute('aria-label',t.palette);
  picker.replaceChildren(...localCards.map(c=>new Option(num(c.number)+' · '+c.title,c.number)));
  all('[data-sample]',b=>{
   b.title=byId(+b.dataset.sample).title;
   b.setAttribute('aria-label',b.title);
  });
  all('[data-mode]',b=>b.textContent=t[modes[b.dataset.mode]]);
  all('[data-step]',b=>b.setAttribute('aria-label',+b.dataset.step>0?t.next:t.prev));
  find('.primary span').textContent=t.shufflePalette;
  if(point>=0)redraw();else describe();
 }
 function sourceGuide(){
  return {sample,colors:paintList(byId(sample)).map(p=>p.hex)};
 }
 let mapping=[];
 function describe(selected=focus){
  const card=byId(palette),list=paintList(card);
  const title=byId(sample).title;
  find('h1').textContent=title;
  const reset=find('.ws-reset');
  reset.setAttribute('aria-label',t.originalPalette+' · '+title);
  reset.querySelector('i').style.background='linear-gradient(to right,'+
   sourceGuide().colors.map((hex,i)=>hex+' '+i*20+'% '+(i+1)*20+'%').join(',')+')';
  find('.ws-sources small').textContent=num(samples.indexOf(sample)+1)+' / '+samples.length;
  find('.ws-palette small').textContent=num(palette)+' / '+cards.length;
  picker.value=palette;
  find('.ws-picker b').textContent=card.title;
  find('.ws-theory').textContent=t[card.harmony];
  canvas.setAttribute('aria-label',[title,t[modes[mode]],mode==='original'?'':card.title].join(' '));
  all('[data-sample]',b=>b.setAttribute('aria-pressed',+b.dataset.sample===sample));
  all('[data-mode]',b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  all('[data-paint]',(b,i)=>{
   b.style.backgroundColor=list[i].hex;
   b.setAttribute('aria-label',list[i].name);
   b.setAttribute('aria-pressed',selected===i);
  });
  const material=paintList(byId(sample))[mapping.indexOf(selected)]?.role;
  find('.ws-hint').textContent=selected<0?t.probeHint:
   [material,list[selected].name,list[selected].code].filter(Boolean).join(' · ');
 }
 function finish(pixels,selected,slots){
  mapping=slots;
  if(point>=0&&selected<0)point=-1;
  describe(selected);
  show(new ImageData(pixels,source.width,source.height));
 }
 function show(image){
  ctx.putImageData(image,0,0);
  status.hidden=true;
  canvas.style.opacity=1;
  canvas.setAttribute('aria-busy','false');
 }
 function redraw(){
  revision++;
  describe();
  if(!source)return;
  canvas.setAttribute('aria-busy','true');
  if(mode==='original'){show(source);return}
  if(!ready||inFlight||scheduled)return;
  // Keep just the latest request while rapidly changing palettes.
  scheduled=requestAnimationFrame(()=>{
   scheduled=0;
   if(!ready||mode==='original')return;
   const c=byId(palette);
   const colors=paintList(c).map(p=>p.hex);
   const options={mode,focus,point,tonal:!!studies[palette].tonal};
   if(worker){
    inFlight=true;
    worker.postMessage({colors,options,revision});
   }else{
    const {data:pixels,selected,slots}=fallback.render(fallback.model,colors,options);
    finish(pixels,selected,slots);
   }
  });
 }
 function fail(){
  status.textContent=t.sampleError;status.hidden=false;
  canvas.setAttribute('aria-busy','false');
 }
 async function local(token){
  worker?.terminate();worker=null;inFlight=false;ready=false;
  try{
   const engine=await import('./engine.mjs');
   if(token!==generation)return;
   fallback={render:engine.render,model:engine.analyze(source.data,source.width,source.height,sourceGuide())};
   ready=true;redraw();
  }catch{if(token===generation)fail()}
 }
 async function load(){
  const token=++generation;
  worker?.terminate();worker=null;source=null;fallback=null;
  ready=false;inFlight=false;focus=point=-1;
  status.textContent='✦';status.hidden=false;
  canvas.setAttribute('aria-busy','true');
  canvas.style.opacity=.25;
  describe();
  const im=new Image();
  im.src='art/'+sample+'.webp';
  try{
   await im.decode();
   if(token!==generation)return;
   const limit=typeof Worker!=='function'?384:matchMedia('(max-width:600px)').matches?512:768;
   canvas.width=canvas.height=Math.min(limit,im.naturalWidth);
   ctx.drawImage(im,0,0,canvas.width,canvas.height);
   source=ctx.getImageData(0,0,canvas.width,canvas.height);
   if(mode==='original')show(source);
  }catch{if(token===generation)fail();return}
  try{
   worker=new Worker(new URL('worker.mjs',import.meta.url),{type:'module'});
   worker.onerror=event=>{
    event.preventDefault();
    if(token===generation)local(token);
   };
   worker.onmessage=({data})=>{
    if(token!==generation)return;
    if(data.ready){ready=true;redraw();return}
    inFlight=false;
    if(data.revision!==revision){redraw();return}
    finish(data.pixels,data.selected,data.slots);
   };
   worker.postMessage({source,guide:sourceGuide()});
  }catch{local(token)}
 }
 function change(id){
  palette=id;focus=point=-1;
  if(mode==='original')mode='paint';
  redraw();
 }
 canvas.onclick=e=>{
  if(!ready)return;
  const box=canvas.getBoundingClientRect();
  const x=Math.min(canvas.width-1,Math.floor((e.clientX-box.left)*canvas.width/box.width));
  const y=Math.min(canvas.height-1,Math.floor((e.clientY-box.top)*canvas.height/box.height));
  point=point===-1?y*canvas.width+x:-1;
  focus=-1;
  if(mode==='original')mode='paint';
  redraw();
 };
 find('.ws-reset').onclick=()=>{
  mode='paint';change(sample);
  if(matchMedia('(max-width:800px)').matches)window.scrollTo(0,0);
 };
 picker.onchange=()=>change(+picker.value);
 all('[data-step]',b=>b.onclick=()=>change(1+(palette-1+cards.length+Number(b.dataset.step))%cards.length));
 find('.primary').onclick=()=>change(1+(palette+Math.floor(Math.random()*(cards.length-1)))%cards.length);
 all('[data-mode]',b=>b.onclick=()=>{mode=b.dataset.mode;focus=point=-1;redraw()});
 all('[data-paint]',(b,i)=>b.onclick=()=>{
  if(mode==='original')mode='paint';
  point=-1;focus=focus===i?-1:i;redraw();
 });
 all('[data-sample]',b=>b.onclick=()=>{
  if(+b.dataset.sample!==sample||!ready){sample=+b.dataset.sample;
   if(matchMedia('(max-width:800px)').matches)window.scrollTo(0,0);
   load()}
 });
 translate();load();
 return {translate,dispose(){
  generation++;cancelAnimationFrame(scheduled);
  worker?.terminate();root.replaceChildren();
 }};
}
