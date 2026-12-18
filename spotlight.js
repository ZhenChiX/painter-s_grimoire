'use strict';

// Each mask follows a painting role. The order is common to all brands and languages.
function hasSpotlight(id){
 return Number.isInteger(id) && id>=1 && id<=cards.length &&
  (CSS.supports('mask-image','url("")') || CSS.supports('-webkit-mask-image','url("")'));
}

function canHover(){
 return matchMedia('(hover:hover) and (pointer:fine)').matches;
}

function spotlightHint(){return canHover() ? t.spotHint : t.spotTouch}

function spotlightControls(paints){
 return `<span class="spot-controls" role="group" aria-label="${t.spotlight}">
  <span class="spot-palette">${paints.map((p,i)=>`<button class="spot-key" style="--color:${p.hex}"
    data-spot="${i}" aria-label="${p.role}" aria-pressed="false"><span></span></button>`).join('')}</span>
  <span class="spot-caption">${icon('spotlight')}<span aria-live="polite">${spotlightHint()}</span></span>
 </span>`;
}

// Touch browsers can retarget a tap just outside a button onto its edge.
// The original pointer coordinates still tell us where the tap began.
function insideArtwork(rect,x,y){
 return x>=rect.left && x<rect.right && y>=rect.top && y<rect.bottom;
}

function bindArtwork(button){
 let startedInside=false;
 button.onpointerdown=e=>{
  startedInside=insideArtwork(button.getBoundingClientRect(),e.clientX,e.clientY);
 };
 button.onpointercancel=()=>{startedInside=false};
 button.onclick=e=>{
  const allow=e.detail===0 || (startedInside && insideArtwork(button.getBoundingClientRect(),e.clientX,e.clientY));
  startedInside=false;
  if(allow && !busy)flip(true);
 };
}

// The hit area for turning the card and the five swatches are sibling buttons.
function spotlightCard(c){
 return `<div id="flip" class="interactive">
  <div class="turn">
   <div class="face">
    <button class="spot-art turn-hit" aria-label="${t.turn} · ${c.scene}">
     ${art(c,false)}
     <span class="turn-hint">${icon('flip')}${t.turn}</span>
    </button>
    ${faceTitle(c)}
    ${hasSpotlight(c.number)?spotlightControls(paintList(c)):swatches(c)}
   </div>
   <div class="recipe" inert>
    <span class="overline">${t.theory}</span>
    <strong>${t[c.harmony]}</strong>
    <button class="study" aria-pressed="false" aria-describedby="study-description">${studyPlate(c,false)}</button>
    <span class="reason">${c.reason}</span>
    <span class="overline bench">${t.tip}</span><span class="tip">${c.tip}</span>
    <button id="turn" class="action" aria-label="${t.front}" title="${t.front}">${icon('flip')}<span>${t.front}</span></button>
   </div>
  </div>
 </div>`;
}

function createSpotlight(c){
 const paints=paintList(c);
 const card=$('#flip');
 let pinned=null, preview=null;
 const masks=paints.map((_,i)=>{
  const img=new Image();
  img.src=`spotlights/${c.number}-${i+1}.webp`;
  img.addEventListener('load',renderSpot,{once:true});
  return img;
 });

 function renderSpot(){
  if(!card.isConnected)return;
  const selected=preview ?? pinned;
  const ready=!!masks[selected]?.naturalWidth;
  for(const root of artwork.open ? [card,artwork] : [card]){
   root.querySelector('.spot-art').classList.toggle('dim',ready);
   root.querySelectorAll('.spot-layer').forEach((layer,i)=>{
    layer.classList.toggle('lit',ready && selected===i);
   });
   root.querySelectorAll('.spot-key').forEach((btn,i)=>{
    btn.classList.toggle('lit',selected===i);
    btn.setAttribute('aria-pressed',String(pinned===i));
   });
   const label=root.querySelector('.spot-caption span');
   const caption=paints[selected]?.role ?? spotlightHint();
   if(label.textContent!==caption)label.textContent=caption;
  }
  details.querySelectorAll('.bottles .row').forEach((row,i)=>row.classList.toggle('spot-row',i===selected));
 }
 function bind(root){
  const frame=root.querySelector('.spot-art');
  frame.style.setProperty('--picture',`url("art/${c.number}.webp")`);
  masks.forEach((img,i)=>{
   const layer=document.createElement('span');
   layer.className='spot-layer';
   layer.style.setProperty('--mask',`url("${img.src}")`);
   layer.style.setProperty('--tint',paints[i].hex);
   frame.append(layer);
  });
  const palette=root.querySelector('.spot-palette');
  palette.onpointerleave=()=>{preview=null;renderSpot()};
  palette.onfocusout=()=>{preview=null;renderSpot()};
  palette.querySelectorAll('button').forEach((btn,i)=>{
   // A flip can put a swatch under a stationary cursor and fire pointerenter.
   btn.onpointermove=e=>{
    if(e.pointerType==='mouse' && canHover() && !card.hasAttribute('data-flipping') && preview!==i){
     preview=i;renderSpot();
    }
   };
   btn.onfocus=()=>{
    if(btn.matches(':focus-visible')){preview=i;renderSpot()}
   };
   btn.onclick=()=>{
    if(busy)return;
    pinned=pinned===i ? null : i;
    preview=null;
    renderSpot();
   };
  });
  renderSpot();
 }
 function clear(){
  if(preview===null && pinned===null)return false;
  preview=pinned=null;
  renderSpot();
  return true;
 }
 function zoom(){
  preview=null;
  artwork.querySelector('.viewer').innerHTML=`<div class="spot-art">${art(c,false)}</div>${spotlightControls(paints)}`;
  artwork.showModal();
  bind(artwork);
 }
 bind(card);
 return {clear,zoom,renderSpot,leaveZoom(){preview=null;renderSpot()}};
}
