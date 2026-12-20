import {decode} from './photo.mjs';
import {analyze,render} from './engine.mjs';
import {copy} from './copy.mjs';

if(window===window.top)location.replace('../#workshop-beta');
const $=selector=>document.querySelector(selector);
const file=$('#file'),canvas=$('canvas'),ctx=canvas.getContext('2d');
const picker=$('select'),protect=$('#protect');
let deck=[],t,session,pending,warning;
let cardId=14,tool=-1,mode='paint',generation=0;
const card=()=>deck[cardId-1];
const number=id=>String(id).padStart(2,'0');
const edits=new Map(),history=[];
for(let i=0;i<5;i++){
 const b=document.createElement('button');
 b.onclick=()=>selectTool(i);
 $('#inks').append(b);
 $('#chips').append(document.createElement('i'));
}

window.setDeck=(locale,strings,cards)=>{
 t={...strings,...copy[locale]};
 deck=cards;
 document.title=t.photoLab;
 document.documentElement.lang=locale;
 document.querySelectorAll('[data-key]').forEach(el=>el.textContent=t[el.dataset.key]);
 $('#drop').setAttribute('aria-label',t.choose);
 $('#chips').querySelectorAll('i').forEach((el,i)=>el.style.backgroundColor=cards[0].inks[i].hex);
 picker.setAttribute('aria-label',t.palette);
 for(const id of ['prev','next'])$('#'+id).setAttribute('aria-label',t[id]);
 picker.replaceChildren(...cards.map(c=>new Option((c.favorite?'♥ ':'')+number(c.id)+' · '+c.title,c.id)));
 if(warning)error(warning);
 describe();
 $('main').hidden=false;
};

function describe(){
 const c=card();
 $('.protect span').textContent=protect.disabled?t.missing:t.protect;
 canvas.setAttribute('aria-disabled',mode==='original');
 picker.value=c.id;
 $('.picker strong').textContent=c.title;
 $('#counter').textContent=number(c.id)+' / '+deck.length;
 $('#harmony').textContent=c.theory;
 canvas.setAttribute('aria-label',mode==='original'?t.originalArt:(mode==='map'?t.paintMap:t.repaint)+' · '+c.title);
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('#inks').querySelectorAll('button').forEach((b,i)=>{
  const ink=c.inks[i];
  b.title=ink.name+' · '+ink.code;
  b.setAttribute('aria-label',b.title);
  b.style.backgroundColor=ink.hex;
  b.setAttribute('aria-pressed',tool===i);
 });
 $('#keep').setAttribute('aria-pressed',tool===5);
 $('#undo').disabled=!history.length;
 $('#hint').textContent=tool===5?t.restoreHint:tool>=0?c.inks[tool].name+' · '+c.inks[tool].code:t.hint;
}

function error(key){
 warning=key;
 $('#error').hidden=!key;
 $('#error').textContent=key?t[key]:'';
 if(key)$('#error').scrollIntoView({block:'nearest'});
}
function show(image){
 ctx.putImageData(image,0,0);
 canvas.setAttribute('aria-busy','false');
}
function paint(){
 if(!session)return;
 describe();
 session.revision++;
 if(mode==='original'){show(session.image);return}
 canvas.setAttribute('aria-busy','true');
 if(session.inFlight)return;
 const options={mode,edits,protect:protect.checked,tonal:card().tonal};
 const colors=card().inks.map(p=>p.hex);
 if(session.worker){
  session.inFlight=true;
  session.worker.postMessage({revision:session.revision,options,colors});
 }else{
  const {data}=render(session.model,colors,options);
  show(new ImageData(data,canvas.width,canvas.height));
 }
}

function dispose(s){
 s?.worker?.terminate();
}
function commit(s,labels,hasBackdrop){
 dispose(session);
 session=s;pending=null;
 session.labels=labels;
 canvas.width=s.image.width;canvas.height=s.image.height;
 edits.clear();history.length=0;tool=-1;mode='paint';
 cursorX=Math.floor(canvas.width/2);cursorY=Math.floor(canvas.height/2);
 protect.checked=hasBackdrop;protect.disabled=!hasBackdrop;
 $('#welcome').hidden=true;$('#editor').hidden=false;$('#loading').hidden=true;
 window.scrollTo(0,0);
 paint();
}
function failed(key){
 dispose(pending);pending=null;
 $('#loading').hidden=true;
 error(key);
}
function useLocal(s){
 dispose(s);s.worker=null;s.inFlight=false;
 try{
  const {data,width,height}=s.image;
  s.model=analyze(data,width,height,{photo:true});
  if(pending===s)commit(s,s.model.labels,!!s.model.background);
  else if(session===s)paint();
 }catch{failed('invalid')}
}
async function load(files){
 if(!files.length)return;
 if(files.length!==1){error('one');return}
 const token=++generation;
 dispose(pending);pending=null;
 error();$('#loading').hidden=false;
 try{
  const limit=typeof Worker!=='function'?420:innerWidth<=600?640:900;
  const image=await decode(files[0],limit);
  if(token!==generation)return;
  const s=pending={image,revision:0};
  try{
   const worker=s.worker=new Worker(new URL('worker.mjs',import.meta.url),{type:'module'});
   worker.onerror=e=>{
    e.preventDefault();
    if(s.worker===worker&&(s===pending||s===session))useLocal(s);
   };
   worker.onmessage=({data})=>{
    if(s.worker!==worker)return;
    if(data.ready){
     if(s===pending)commit(s,data.labels,data.hasBackdrop);
    }else if(s===session){
     s.inFlight=false;
     if(mode==='original')return;
     if(data.revision!==s.revision){paint();return}
     show(new ImageData(data.pixels,canvas.width,canvas.height));
    }
   };
   worker.postMessage({source:image,guide:{photo:true}});
  }catch{useLocal(s)}
 }catch(e){
  if(token===generation)failed(e.message==='large'?'large':'invalid');
 }
}
function clear(){
 generation++;dispose(session);dispose(pending);
 session=pending=null;file.value='';
 edits.clear();history.length=0;
 canvas.width=canvas.height=1;
 error();$('#loading').hidden=true;
 $('#editor').hidden=true;$('#welcome').hidden=false;
 window.scrollTo(0,0);
 $('.choose').focus({preventScroll:true});
}
function selectTool(i){
 tool=tool===i?-1:i;
 if(mode==='original'){mode='paint';paint()}else describe();
}
function change(id){
 cardId=id;
 if(mode==='original')mode='paint';
 paint();
}
picker.onchange=()=>change(+picker.value);
$('#prev').onclick=()=>change(cardId===1?deck.length:cardId-1);
$('#next').onclick=()=>change(cardId%deck.length+1);
$('#shufflePalette').onclick=()=>change(1+(cardId+Math.floor(Math.random()*(deck.length-1)))%deck.length);
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;paint()});
$('#keep').onclick=()=>selectTool(5);
protect.onchange=paint;
$('#undo').onclick=()=>{
 const [id,old]=history.pop();
 if(old===undefined)edits.delete(id);else edits.set(id,old);
 if(mode==='original')mode='paint';
 paint();
};
let cursorX=0,cursorY=0;
function mark(){
 const cursor=$('#cursor');
 cursor.style.left=canvas.offsetLeft+(cursorX+.5)*canvas.clientWidth/canvas.width+'px';
 cursor.style.top=canvas.offsetTop+(cursorY+.5)*canvas.clientHeight/canvas.height+'px';
}
canvas.onfocus=mark;
canvas.onkeydown=e=>{
 const step=e.shiftKey?1:Math.max(1,Math.round(Math.min(canvas.width,canvas.height)/40));
 switch(e.key){
  case 'ArrowRight':cursorX+=step;break;
  case 'ArrowLeft':cursorX-=step;break;
  case 'ArrowDown':cursorY+=step;break;
  case 'ArrowUp':cursorY-=step;break;
  case 'Enter':case ' ':applyTool(cursorX,cursorY);break;
  default:return;
 }
 e.preventDefault();
 cursorX=Math.min(canvas.width-1,Math.max(0,cursorX));
 cursorY=Math.min(canvas.height-1,Math.max(0,cursorY));
 mark();
};
canvas.onclick=e=>{
 const box=canvas.getBoundingClientRect();
 cursorX=Math.floor((e.clientX-box.left)*canvas.width/box.width);
 cursorY=Math.floor((e.clientY-box.top)*canvas.height/box.height);
 mark();applyTool(cursorX,cursorY);
};
function applyTool(x,y){
 if(!session||mode==='original')return;
 if(tool<0){$('#hint').textContent=t.correct;return}
 if(x<0||x>=canvas.width||y<0||y>=canvas.height)return;
 const id=session.labels[y*canvas.width+x];
 if(!id||edits.get(id)===tool)return;
 history.push([id,edits.get(id)]);
 edits.set(id,tool);
 paint();
}
$('#remove').onclick=clear;
document.querySelectorAll('.choose').forEach(b=>b.onclick=()=>file.click());
file.onchange=()=>{const files=[...file.files];file.value='';load(files)};
document.ondragover=e=>{e.preventDefault();document.body.classList.add('over')};
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('over')};
document.ondrop=e=>{
 e.preventDefault();document.body.classList.remove('over');
 load([...e.dataTransfer.files]);
};
