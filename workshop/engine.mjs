import {backdrop} from './background.mjs';
import {guide,material} from './guides.mjs';
// OKLab coordinates are scaled to roughly byte units throughout.
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const linear=Float32Array.from({length:256},(_,n)=>{
 const x=n/255;
 return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
});
function lab(r,g,b,out,i){
 r=linear[r];g=linear[g];b=linear[b];
 const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
 const m=Math.cbrt(.21190350*r+.68069955*g+.10739696*b);
 const s=Math.cbrt(.08830246*r+.28171884*g+.62997870*b);
 out[i]=255*(.21045426*l+.79361779*m-.00407205*s);
 out[i+1]=255*(1.97799850*l-2.42859221*m+.45059371*s);
 out[i+2]=255*(.02590404*l+.78277177*m-.80867577*s);
}
const gammaTable=Uint8ClampedArray.from({length:8193},(_,i)=>{
 const x=i/8192;
 return 255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
});
const gamma=x=>gammaTable[Math.round(clamp(x)*8192)];
const cube=x=>x*x*x;
function rgb(v,a,b,out,i){
 const l=cube((v+.39633778*a+.21580376*b)/255);
 const m=cube((v-.10556135*a-.06385417*b)/255);
 const s=cube((v-.08948418*a-1.29148555*b)/255);
 out[i]=gamma(4.07674166*l-3.30771159*m+.23096993*s);
 out[i+1]=gamma(-1.268438*l+2.6097574*m-.3413194*s);
 out[i+2]=gamma(-.00419609*l-.70341861*m+1.7076147*s);
}

// Edge-aware local means. Keep the full-resolution lightness for the final pass.
// The second, wider neighborhood helps place fine lines with their surroundings.
function smooth(input,w,h,r){
 const out=new Float32Array(input.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*3;
  let v=0,a=0,b=0,total=0;
  for(let dy=-r;dy<=r;dy+=r)for(let dx=-r;dx<=r;dx+=r){
   const j=i+(dy*w+dx)*3;
   if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;
   const edge=((input[i]-input[j])**2+4*((input[i+1]-input[j+1])**2+(input[i+2]-input[j+2])**2));
   const weight=1/(1+edge/900);
   v+=input[j]*weight;a+=input[j+1]*weight;b+=input[j+2]*weight;total+=weight;
  }
  out[i]=v/total;out[i+1]=a/total;out[i+2]=b/total;
 }
 return out;
}
function distance(f,i,c){
 return (f[i]-c[0])**2*.32+(f[i+1]-c[1])**2*4+(f[i+2]-c[2])**2*4;
}

// Deterministic farthest-first seeds, then fit on a bounded sample.
function cluster(f,alpha){
 const points=[];
 const stride=Math.max(1,Math.floor(alpha.length/14000));
 for(let p=0;p<alpha.length;p+=stride)if(alpha[p])points.push(3*p);
 if(!points.length)return [[128,0,0]];
 const centers=[];
 let seed=points[0];
 const gaps=new Float32Array(points.length).fill(Infinity);
 for(let k=0;k<5;k++){
  const c=Array.from(f.subarray(seed,seed+3));
  centers.push(c);
  let far=0;
  for(let s=0;s<points.length;s++){
   const d=gaps[s]=Math.min(gaps[s],distance(f,points[s],c));
   if(d>far){far=d;seed=points[s]}
  }
  if(far<20)break;
 }
 for(let iter=0;iter<12;iter++){
  const sums=centers.map(()=>[0,0,0,0]);
  for(const i of points){
   let winner=0,min=Infinity;
   for(let k=0;k<centers.length;k++){
    const d=distance(f,i,centers[k]);
    if(d<min){min=d;winner=k}
   }
   const s=sums[winner];
   s[0]+=f[i];s[1]+=f[i+1];s[2]+=f[i+2];s[3]++;
  }
  let shift=0;
  centers.forEach((c,k)=>{
   const s=sums[k];
   if(!s[3])return;
   for(let j=0;j<3;j++){
    const next=s[j]/s[3];shift+=Math.abs(c[j]-next);c[j]=next;
   }
  });
  if(shift<.25)break;
 }
 return centers;
}

// Separate disconnected patches of the same paint. E.g. a lantern and a
// reflection may use one swatch but tapping one should not select both.
function components(zones,alpha,w){
 const labels=new Uint32Array(zones.length),offsets=[-1,1,-w,w];
 const queue=new Uint32Array(zones.length);
 let id=0;
 for(let start=0;start<zones.length;start++){
  if(!alpha[start]||labels[start])continue;
  labels[start]=++id;
  queue[0]=start;
  let end=1;
  for(let j=0;j<end;j++){
   const p=queue[j];
   for(let dir=0;dir<4;dir++){
    if((dir===0&&p%w===0)||(dir===1&&p%w===w-1))continue;
    const q=p+offsets[dir];
    if(!labels[q]&&alpha[q]&&zones[p]===zones[q]){
     queue[end++]=q;labels[q]=id;
    }
   }
  }
 }
 return labels;
}
// A zone index of 255 means this pixel belongs to the protected scene.
function prepare(priors,sample,colors,features,model){
 const {w,h,alpha,input,mono}=model;
 const centers=colors.map(pigment),sizes=new Uint32Array(5);
 const means=centers.map(()=>[0,0,0]);
 const zones=new Uint8Array(w*h).fill(255);
 const coverage=new Uint8Array(w*h);
 // Without chroma the sample's hue rules are unreliable. Fit only inside
 // the outline, pairing its tonal groups with the source paints by value.
 let tones,order;
 if(mono){
  tones=cluster(features,alpha.map((a,p)=>priors[p]?a:0)).sort((a,b)=>a[0]-b[0]);
  order=centers.map((_,k)=>k).sort((a,b)=>centers[a][0]-centers[b][0]);
 }
 for(let p=0;p<zones.length;p++){
  if(!alpha[p]||!priors[p])continue;
  const i=p*3;
  let code;
  if(mono){
   let k=0;
   while(k+1<tones.length&&2*features[i]>tones[k][0]+tones[k+1][0])k++;
   code=order[k]+1;
  }else code=material(sample,priors[p],features[i],features[i+1],features[i+2]);
  if(!code)continue;
  const k=zones[p]=code-1;
  sizes[k]++;
  for(let c=0;c<3;c++)means[k][c]+=input[i+c];
  coverage[p]=255;
 }
 // Taper the change near material boundaries without mixing neighboring inks.
 const offsets=[-1,1,-w,w];
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const p=y*w+x;
  if(!coverage[p])continue;
  let strength=255;
  for(const d of offsets){
   if(zones[p+d]!==zones[p])strength-=zones[p+d]===255?63:36;
   else if(x>1&&x<w-2&&y>1&&y<h-2&&zones[p+2*d]!==zones[p])strength-=16;
  }
  coverage[p]=Math.max(0,strength);
 }
 means.forEach((mean,k)=>mean.forEach((v,c)=>mean[c]=v/Math.max(1,sizes[k])));
 return {...model,centers,sizes,means,zones,coverage,labels:components(zones,coverage,w)};
}

export function analyze(data,w,h,{sample,colors,photo=false}={}){
 const n=w*h;
 const alpha=new Uint8Array(n),light=new Uint8ClampedArray(n);
 const input=new Float32Array(n*3);
 let chroma=0,count=0;
 for(let p=0;p<n;p++){
  alpha[p]=data[p*4+3];
  const i=p*3;
  lab(data[p*4],data[p*4+1],data[p*4+2],input,i);
  light[p]=input[i];
  if(alpha[p]){chroma+=Math.hypot(input[i+1],input[i+2]);count++}
 }
 const features=smooth(smooth(input,w,h,1),w,h,3);
 const mono=chroma/Math.max(1,count)<4;
 const priors=colors?.length===5&&guide(sample,w,h);
 if(priors)return prepare(priors,sample,colors,features,{w,h,light,alpha,input,mono,original:data.slice()});
 const background=photo&&backdrop(features,alpha,w,h);
 const active=background?alpha.map((v,p)=>background[p]?0:v):alpha;
 const centers=cluster(features,active);
 const zones=new Uint8Array(n),weights=new Uint8Array(n*centers.length);
 const distances=new Float32Array(centers.length);
 const sizes=new Uint32Array(centers.length);
 for(let p=0;p<n;p++){
  let a=0,nearest=Infinity;
  for(let k=0;k<centers.length;k++){
   const d=distances[k]=distance(features,p*3,centers[k]);
   if(d<nearest){a=k;nearest=d}
  }
  zones[p]=a;
  // Soft membership at uncertain edges. Five byte planes are reused on every swap.
  let sum=0;
  for(let k=0;k<centers.length;k++){
   const d=(distances[k]-nearest)/(390+1.25*nearest);
   sum+=distances[k]=1/((1+d)*(1+d));
  }
  for(let k=0;k<centers.length;k++)weights[k*n+p]=Math.round(255*distances[k]/sum);
  if(active[p])sizes[a]++;
 }
 // Separate backdrop patches so a tapped detail can never also edit the sky.
 const regions=background?zones.map((z,p)=>z+5*background[p]):zones;
 const model={w,h,light,alpha,zones,labels:components(regions,alpha,w),weights,centers,sizes,mono};
 if(photo)Object.assign(model,{background,original:data.slice()});
 return model;
}

function pigment(hex){
 const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16)),c=[];
 lab(...channels,c,0);
 return c;
}

// Match the five roles jointly. Favor small, colorful accents and respect
// light/dark order without requiring all palettes to have the same contrast.
function assign({centers,sizes,means},inks,tonal){
 const luminosity=colors=>colors.map(c=>c[0]);
 const order=colors=>luminosity(colors).map((v,i,arr)=>arr.filter(x=>x<v).length);
 const sourceRank=order(centers),targetRank=order(inks);
 const sat=c=>Math.hypot(c[1],c[2]);
 const peak=Math.max(1,...sizes);
 // Match identical paints before optimizing substitutions. Same-position
 // matches take precedence when a palette contains the same color twice.
 const pinned=centers.map(()=>-1);
 if(means){
  const equal=(k,j)=>centers[k].every((v,i)=>v===inks[j][i]);
  centers.forEach((_,k)=>{if(equal(k,k))pinned[k]=k});
  centers.forEach((_,k)=>{
   if(pinned[k]<0)pinned[k]=inks.findIndex((_,j)=>!pinned.includes(j)&&equal(k,j));
  });
 }
 const costs=centers.map((c,k)=>inks.map((ink,j)=>{
  if(pinned[k]>=0)return pinned[k]===j?0:Infinity;
  const accent=(sat(c)/40+.18*(1-sizes[k]/peak));
  const rank=centers.length===1 ? 2 : 4*sourceRank[k]/(centers.length-1);
  // Similar hues should stay together when a destination palette contains
  // a close relative. Low-chroma source colors have little hue evidence.
  const agreement=(ink[1]*c[1]+ink[2]*c[2])/Math.max(1,sat(c)*sat(ink));
  const hueCost=(1-agreement)*Math.min(1,sat(c)/14,sat(ink)/14);
  const roleCost=means&&j!==k?(k===0?6:1):0;
  return roleCost+(rank-targetRank[j])**2*(tonal?100:.55)+3*hueCost+
   ((ink[0]-c[0])/70)**2+8*(accent-sat(ink)/40)**2+((c[1]-ink[1])**2+(c[2]-ink[2])**2)/1300;
 }));
 let best=Infinity,result;
 const slots=[];
 function search(k,used,score){
  if(score>=best)return;
  if(k===centers.length){best=score;result=slots.slice();return}
  for(let j=0;j<5;j++)if(!(used&(1<<j))){
   slots[k]=j;search(k+1,used|(1<<j),score+costs[k][j]);
  }
 }
 search(0,0,0);
 return result;
}

// One short lightness ramp per zone avoids per-pixel gamut conversion on shuffle.
function ramp(c,ink){
 const table=new Uint8ClampedArray(256*3);
 for(let l=0;l<256;l++){
  const shifted=l+.52*(ink[0]-c[0])*Math.min(1,l/35,(255-l)/35);
  const v=clamp(shifted,l*.52,255-(255-l)*.52);
  const fade=clamp(Math.min(v/74,(255-v)/63))*(.68+.32*clamp(Math.hypot(c[1],c[2])/22));
  rgb(v,ink[1]*fade,ink[2]*fade,table,l*3);
 }
 return table;
}

// Preserve local texture and lighting by adding a shift to the original
// pixel. For large moves, anchor chroma to observed paint on the artwork:
// the listed bottle color may differ substantially from that illustration.
function shifts(model,inks,slots){
 return model.centers.map((c,k)=>{
  const t=inks[slots[k]],avg=model.means[k];
  const amount=clamp(Math.hypot(t[0]-c[0],t[1]-c[1],t[2]-c[2])/32);
  if(!amount)return null;
  const a=t[1]-c[1]+amount*(c[1]-avg[1]);
  const b=t[2]-c[2]+amount*(c[2]-avg[2]);
  return [clamp((t[0]-c[0])*.40,-48,48),a,b];
 });
}

export function render(model,hexes,{mode='paint',focus=-1,point=-1,tonal=false,protect=true,edits}={}){
 const {light,alpha,zones,weights,centers,w,h}=model;
 const inks=hexes.map(pigment);
 const slots=assign(model,inks,tonal||model.mono);
 const changes=model.means&&shifts(model,inks,slots);
 const ramps=!changes&&centers.map((c,i)=>ramp(c,inks[slots[i]]));
 // An explicit correction refers to a palette slot, not a particular RGB.
 const corrections=edits?.size?inks.map(ink=>ramp(ink,ink)):null;
 const flat=hexes.map(hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)));
 const data=model.original?model.original.slice():new Uint8ClampedArray(w*h*4);
 if(changes&&mode==='paint'&&focus<0&&point<0&&changes.every(d=>!d))return {data,slots,selected:-1};
 if(!model.labels[point])point=-1;
 for(let p=0;p<light.length;p++){
  const i=4*p,l=light[p],a=zones[p];
  const edit=corrections?edits.get(model.labels[p]):undefined;
  const keep=edit===5||(edit===undefined&&protect&&model.background?.[p]);
  const slot=edit??slots[a];
  data[i+3]=alpha[p];
  if(mode==='gray'||(focus>=0&&slot!==focus)||(point>=0&&model.labels[p]!==model.labels[point])){
   const value=mode==='gray'?l:l*.32;
   data[i]=data[i+1]=data[i+2]=value;
  }else if(a===255||keep){
   if(mode==='map')data[i]=data[i+1]=data[i+2]=l*.32;
  }else if(mode==='map'){
   data[i]=flat[slot][0];data[i+1]=flat[slot][1];data[i+2]=flat[slot][2];
  }else if(edit!==undefined){
   const table=corrections[edit];
   data[i]=table[l*3];data[i+1]=table[l*3+1];data[i+2]=table[l*3+2];
  }else if(changes){
   const d=changes[a];
   if(!d)continue;
   const j=p*3,lab=model.input,level=lab[j],coverage=model.coverage[p]/255;
   const v=level+d[0]*Math.min(1,level/95,(255-level)/95)*coverage;
   const fade=coverage*.76*clamp(Math.min(v/130,(255-v)/111));
   rgb(v,lab[j+1]+d[1]*fade,lab[j+2]+d[2]*fade,data,i);
  }else{
   let r=0,g=0,b=0;
   for(let k=0;k<ramps.length;k++){
    const weight=weights[k*light.length+p];
    if(!weight)continue;
    const table=ramps[k];
    r+=weight*table[l*3];g+=weight*table[l*3+1];b+=weight*table[l*3+2];
   }
   data[i]=r/255;data[i+1]=g/255;data[i+2]=b/255;
  }
 }
 return {data,slots,selected:point<0?focus:slots[zones[point]]};
}
