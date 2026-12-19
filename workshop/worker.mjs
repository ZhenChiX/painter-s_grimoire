import {analyze, render} from './engine.mjs';

let model;
self.onmessage=({data})=>{
 if(data.source){
  const {width,height}=data.source;
  model=analyze(data.source.data,width,height);
  self.postMessage({ready:true});
 }else{
  const {data:pixels,selected}=render(model,data.colors,data.options);
  self.postMessage({pixels,selected,revision:data.revision},[pixels.buffer]);
 }
};
