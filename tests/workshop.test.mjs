import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,render} from '../workshop/engine.mjs';

const colors=['#0e355c','#326182','#392727','#d9d5bf','#f07526'];
function sample(rows){
 return analyze(Uint8ClampedArray.from(rows.flat(2)),rows[0].length,rows.length);
}

test('A flat surface stays in one group and transparency survives every mode',()=>{
 const pixel=[200,200,200,255],clear=[255,255,255,0];
 for(const color of [pixel,clear]){
  const model=sample([[color,color],[color,color]]);
  assert.equal(model.centers.length,1);
  for(const mode of ['map','gray','paint']){
   const {data}=render(model,colors,{mode});
   assert.equal(data[3],color[3]);
   assert.deepEqual(data.slice(0,4),data.slice(12));
  }
 }
});

test('Connected paint patches do not wrap at row edges or cross transparency',()=>{
 const a=[30,10,220,255],b=[230,190,40,255],x=[0,0,0,0];
 const m=sample([[b,b,a],[a,x,a],[a,b,b]]);
 assert.equal(m.labels[4],0);
 assert.equal(m.labels[3],m.labels[6]);
 assert.equal(m.zones[2],m.zones[3]);
 assert.notEqual(m.labels[2],m.labels[3]);
 const {selected,data}=render(m,colors,{point:3,mode:'map'});
 const all=render(m,colors,{focus:selected,mode:'map'});
 assert.deepEqual(data.slice(12,16),all.data.slice(12,16));
 assert.notDeepEqual(data.slice(8,12),all.data.slice(8,12));
});

test('Monochrome input orders paint lightness and swapping cannot alter the original map',()=>{
 const row=Array.from({length:100},(_,i)=>[i*2.5,i*2.5,i*2.5,255]);
 const m=sample([row]);
 assert.ok(m.mono);
 const before=render(m,colors);
 const gray=['#ffffff','#bbbbbb','#777777','#222222','#000000'];
 const {data}=render(m,gray,{mode:'map'});
 assert.equal(new Set(m.zones).size,5);
 for(let i=4;i<data.length;i+=4)assert.ok(data[i]>=data[i-4]);
 assert.deepEqual(render(m,colors),before);
});

test('Transparent and low contrast inputs do not invent five different paints',()=>{
 const m=sample([[[4,4,4,255],[4,5,4,255],[5,4,4,128]]]);
 assert.equal(m.centers.length,1);
 assert.equal(render(m,colors).data[11],128);
});

const tankColors=['#7a8a57','#5a724b','#4d505c','#b1907c','#665f3e'];
function tank(){
 const source=Uint8ClampedArray.from({length:200*200*4},(_,i)=>
  i%4===3?255:85+Math.floor(i/4)%80);
 return analyze(source,200,200,{sample:13,colors:tankColors});
}

test('Reordering the source paints preserves every byte even after multiple swaps',()=>{
 const m=tank();
 const before=m.original.slice();
 render(m,colors);
 const shifted=[...tankColors.slice(1),tankColors[0]];
 const result=render(m,shifted);
 assert.deepEqual(result.slots,[4,0,1,2,3]);
 assert.deepEqual(result.data,before);
 assert.deepEqual(m.original,before);
});

test('A single paint substitution leaves all other zones and scenery untouched',()=>{
 const m=tank();
 const {data}=render(m,['#ff2020',...tankColors.slice(1)]);
 let changed=0;
 for(let p=0;p<m.zones.length;p++){
  for(let c=0;c<4;c++){
   const i=p*4+c;
   if(m.original[i]===data[i])continue;
   assert.equal(m.zones[p],0);
   assert.notEqual(c,3);
   changed++;
  }
 }
 assert.ok(changed>1000);
});

test('Tapping a protected patch keeps the full preview and clears the selection',()=>{
 const m=tank();
 const point=20*200+32;
 assert.equal(m.zones[point],255);
 assert.equal(m.labels[point],0);
 for(const mode of ['paint','map']){
  assert.deepEqual(render(m,colors,{point,mode}),render(m,colors,{mode}));
 }
});

test('An unknown source uses automatic grouping, never a sample template',()=>{
 const data=new Uint8ClampedArray([80,90,10,255,90,20,30,255]);
 assert.deepEqual(analyze(data,2,1,{sample:99,colors}),analyze(data,2,1));
});
