// Estimate the connected backdrop of a studio photo. Walk from smooth
// border pixels across gradual changes in lighting, stopping at local edges.
// This intentionally makes no assumptions about the subject or its position.
export function backdrop(f,alpha,w,h){
 const n=w*h,bg=new Uint8Array(n);
 if(w<8||h<8)return null;
 const queue=new Uint32Array(n);
 const offsets=[-1,1,-w,w];
 const gap=(p,q)=>{
  const a=p*3,b=q*3;
  return (f[a]-f[b])**2+3*((f[a+1]-f[b+1])**2+(f[a+2]-f[b+2])**2);
 };
 // Require sustained evidence from the border. A single smooth bridge
 // (e.g. a shadow under a plinth) must not flood the whole figure.
 const bins=new Map();
 function observe(p){
  if(!alpha[p])return;
  const i=3*p,l=f[i],a=f[i+1],b=f[i+2];
  const key=Math.round(l/12)*4096+Math.round(a/6)*64+Math.round(b/6);
  if(!bins.has(key))bins.set(key,[0,0,0,0]);
  const bin=bins.get(key);
  bin[0]+=l;bin[1]+=a;bin[2]+=b;bin[3]++;
 }
 for(let x=0;x<w;x++){observe(x);observe(n-w+x)}
 for(let p=0;p<n;p+=w){observe(p);observe(p+w-1)}
 const colors=Array.from(bins.values()).filter(b=>b[3]>.04*(w+h))
  .sort((a,b)=>b[3]-a[3]).slice(0,12).map(([l,a,b,n])=>[l/n,a/n,b/n]);
 if(!colors.length)return null;
 function plausible(p){
  const i=p*3;
  for(const c of colors){
   if((f[i]-c[0])**2+6*((f[i+1]-c[1])**2+(f[i+2]-c[2])**2)<350)return true;
  }
  return false;
 }
 let end=0;
 function seed(p,step){
  if(!bg[p]&&alpha[p]&&plausible(p)&&gap(p,p+step)<90&&gap(p,p-step)<90){
   queue[end++]=p;bg[p]=1;
  }
 }
 for(let x=1;x<w-1;x++){seed(x,1);seed(n-w+x,1)}
 for(let p=w;p<n-w;p+=w){seed(p,w);seed(p+w-1,w)}
 if(end<.45*(w+h))return null;
 for(let j=0;j<end;j++){
  const p=queue[j],x=p%w;
  for(const d of offsets){
   const q=p+d;
   if((d===-1&&!x)||(d===1&&x===w-1)||bg[q]||!alpha[q])continue;
   if(gap(p,q)>46||!plausible(q))continue;
   // A longer comparison prevents crossing a soft edge one pixel at a time.
   const back=p-2*d;
   if(alpha[back]&&Math.abs(back%w-x)<=2&&gap(back,q)>200)continue;
   bg[q]=1;queue[end++]=q;
  }
 }
 // A lighting gradient can extend beyond the border's color range.
 // Only follow it through broad, smooth neighborhoods. Check the slope
 // on both axes to avoid traversing fine details like faces and rivets.
 const radius=Math.max(2,Math.round(Math.min(w,h)/100));
 function smoothAt(p,d){
  const i=3*p,r=d*3;
  return Math.abs(f[i-r]+f[i+r]-2*f[i])<5 &&
    Math.abs(f[i-r]-f[i+r])<36 &&
    Math.abs(f[i-r+1]-f[i+r+1])+Math.abs(f[i-r+2]-f[i+r+2])<7;
 }
 const first=end;
 if(end>.25*n)for(let j=0;j<end;j++){
  const p=queue[j],x=p%w;
  if(x<=radius||x>=w-1-radius||p<(radius+1)*w||p>=n-(radius+1)*w)continue;
  for(const d of offsets){
   const q=p+d;
   if(!alpha[q]||bg[q]||gap(p,q)>32)continue;
   if(!smoothAt(q,radius)||!smoothAt(q,radius*w))continue;
   bg[q]=1;queue[end++]=q;
  }
 }
 // Extend the gradient estimate to its edge, without crossing an abrupt
 // change or letting this last step propagate beyond a single radius.
 for(let j=first;j<end;j++){
  const p=queue[j],x=p%w;
  for(const d of offsets)for(let r=1;r<=radius;r++){
   const q=p+r*d;
   if(!alpha[q]||Math.abs(q%w-x)>radius||bg[q]||gap(p,q)>48)break;
   bg[q]=1;
  }
 }
 // Reject an inconclusive cutout. Flat images should still accept paint.
 const covered=bg.reduce((total,v)=>total+v,0);
 if(covered<.035*n||covered>.975*n)return null;
 return bg;
}
