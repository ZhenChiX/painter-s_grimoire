import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,render} from '../workshop/engine.mjs';
import {dimensions,decode} from '../workshop/photo.mjs';
import {copy} from '../workshop/copy.mjs';

const palette=['#ed6547','#8e3050','#113355','#99aabb','#ffa931'];
const bytes=hex=>Uint8Array.from(Buffer.from(hex,'hex'));

test('Check PNG, JPEG with metadata, and WebP header sizes before decoding',()=>{
 assert.deepEqual(dimensions(bytes('89504e470d0a1a0a0000000d4948445200000010000000200806000000000000000000000249444154')),[16,32]);
 assert.deepEqual(dimensions(bytes('ffd8ffe100040000ffc20011080020001003')),[16,32]);
 assert.deepEqual(dimensions(bytes('5249464600000000574542505650385800000000000000000f00001f0000')),[16,32]);
 assert.deepEqual(dimensions(bytes('524946460000000057454250565038200000000000000000000010002000')),[16,32]);
 assert.deepEqual(dimensions(bytes('5249464600000000574542505650384c000000002f00000000')),[1,1]);
});

test('Malformed files, animated containers and huge photos fail before allocation',async()=>{
 for(const v of ['', 'ffd8ffffffffff','ffd8ffe0000000000000',
  '5249464600000000574542505650385800000000020000000f00001f0000',
  '89504e470d0a1a0a0000000d494844520000001000000020080600000000000000000000026163544c']){
  assert.equal(dimensions(bytes(v)),null);
 }
 await assert.rejects(decode({size:25*1024*1024},640),/large/);
 await assert.rejects(decode(new Blob([bytes('ffd8ffc0001108ffffffff03')]),640),/large/);
 await assert.rejects(decode(new Blob(['<svg/>']),640),/invalid/);
});

test('The same hue inside a figure and at its border can receive different paint',()=>{
 const w=60,h=80;
 const data=new Uint8ClampedArray(4*w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const body=x>8&&x<52&&y>8&&y<72;
  const detail=x>20&&x<40&&y>20&&y<60;
  data.set(body&&!detail?[20,30,90,255]:[171,171,171,255],4*(x+w*y));
 }
 const m=analyze(data,w,h,{photo:true});
 const inside=w*40+32;
 assert.equal(m.background[0],1);
 assert.equal(m.background[inside],0);
 const patch=m.labels[inside];
 assert.notEqual(patch,m.labels[0]);
 const before=data.slice();
 const {data:map}=render(m,palette,{mode:'map',edits:new Map([[patch,0]])});
 assert.deepEqual([...map.slice(inside*4,inside*4+3)],[237,101,71]);
 const {data:repaint}=render(m,palette,{edits:new Map([[patch,5]])});
 assert.deepEqual(repaint.slice(0,4),before.slice(0,4));
 assert.deepEqual(repaint.slice(inside*4,inside*4+4),before.slice(inside*4,inside*4+4));
 assert.notDeepEqual(repaint,before);
 assert.deepEqual(data,before);
});

test('Flat inputs remain paintable and photo controls are localized in all ten languages',()=>{
 const m=analyze(new Uint8ClampedArray(40*40*4).fill(255),40,40,{photo:true});
 assert.equal(m.background,null);
 assert.equal(m.centers.length,1);
 assert.equal(Object.keys(copy).length,10);
 for(const strings of Object.values(copy)){
  for(const key of Object.keys(copy.en))assert.ok(strings[key]?.trim(),key);
 }
});
