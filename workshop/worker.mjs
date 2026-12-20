import {analyze, render} from './engine.mjs';

let model;
self.onmessage=({data})=>{
 if(data.source){
  const {width,height}=data.source;
  model=analyze(data.source.data,width,height,data.guide);
  self.postMessage(data.guide?.photo?
   {ready:true,labels:model.labels,hasBackdrop:!!model.background}:{ready:true});
 }else{
  const {data:pixels,selected,slots}=render(model,data.colors,data.options);
  self.postMessage({pixels,selected,slots,revision:data.revision},[pixels.buffer]);
 }
};
