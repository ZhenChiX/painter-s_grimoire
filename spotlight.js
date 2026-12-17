'use strict';

// Each mask follows a painting role. The order is common to all brands and languages.
function hasSpotlight(id){
 return id>=1 && id<=10 && CSS.supports('mask-image','url("")');
}

function spotlightControls(paints){
 return `<span class="spot-controls" role="group" aria-label="${t.spotlight}">
  <span class="spot-palette">${paints.map((p,i)=>`<button class="spot-key" style="--color:${p.hex}"
    data-spot="${i}" aria-label="${p.role}" aria-pressed="false"><span></span></button>`).join('')}</span>
  <span class="spot-caption">${icon('spotlight')}<span aria-live="polite">${t.spotHint}</span></span>
 </span>`;
}

// The hit area for turning the card and the five swatches are sibling buttons.
function spotlightCard(c,recipe){
 return `<div id="flip" class="interactive">
  <div class="turn">
   <div class="face">
    <span class="spot-art">${art(c,false)}</span>
    ${faceTitle(c)}
    <button class="turn-hit" aria-label="${t.turn}"></button>
    ${spotlightControls(paintList(c))}
   </div>
   <div class="recipe" inert>${recipe}<button class="turn-hit" aria-label="${t.front}"></button></div>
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
  img.addEventListener('load',renderSpot);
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
   const caption=paints[selected]?.role ?? t.spotHint;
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
   btn.onpointerenter=e=>{
    if(e.pointerType==='mouse'){preview=i;renderSpot()}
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
