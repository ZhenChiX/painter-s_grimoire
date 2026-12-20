// Inspect dimensions before letting a decoder allocate a large camera image.
// Refuse animated PNG/WebP and unknown containers, regardless of file extension.
export function dimensions(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const tag=(i,s)=>Array.from(s).every((c,k)=>bytes[i+k]===c.charCodeAt(0));
 if(tag(0,'\x89PNG\r\n\x1a\n')&&tag(12,'IHDR')){
  for(let i=8;i+8<=bytes.length;i+=v.getUint32(i)+12){
   if(tag(i+4,'acTL'))return null;
   if(tag(i+4,'IDAT'))return [v.getUint32(16),v.getUint32(20)];
  }
 }
 if(tag(0,'RIFF')&&tag(8,'WEBP')){
  if(tag(12,'VP8X')&&bytes.length>=30){
   if(bytes[20]&2)return null;
   const u24=i=>v.getUint16(i,true)+65536*bytes[i+2];
   return [1+u24(24),1+u24(27)];
  }
  if(tag(12,'VP8 ')&&bytes.length>=30)return [v.getUint16(26,true)&16383,v.getUint16(28,true)&16383];
  if(tag(12,'VP8L')&&bytes.length>=25){
   const size=v.getUint32(21,true);
   return [1+(size&16383),1+((size>>>14)&16383)];
  }
 }
 if(tag(0,'\xff\xd8')){
  let i=2;
  while(i+8<=bytes.length&&bytes[i]===255){
   while(bytes[i]===255)i++;
   const marker=bytes[i++];
   if(i+7>bytes.length||marker===218||marker===217)return null;
   if([192,193,194].includes(marker))return [v.getUint16(i+5),v.getUint16(i+3)];
   const size=v.getUint16(i);
   if(size<2)return null;
   i+=size;
  }
 }
 return null;
}

export async function decode(file,limit){
 if(file.size>24*1024*1024)throw Error('large');
 const bytes=new Uint8Array(await file.slice(0,1024*1024).arrayBuffer());
 const size=dimensions(bytes);
 if(!size||size.some(n=>!n))throw Error('invalid');
 if(size[0]*size[1]>50000000||Math.max(...size)>16384)throw Error('large');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  img.src=url;
  await img.decode();
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const image=ctx.getImageData(0,0,canvas.width,canvas.height);
  canvas.width=canvas.height=1;
  if(!image.data.some((v,i)=>i%4===3&&v>0))throw Error('invalid');
  return image;
 }finally{URL.revokeObjectURL(url)}
}
