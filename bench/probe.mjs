// Optical-only probe for image crops with no trusted ground truth.
import fs from 'node:fs';import {performance} from 'node:perf_hooks';import {alphabet} from './alphabet.mjs';
const [raw,width,height,official,...engines]=process.argv.slice(2),w=+width,h=+height;
if(!w||!h||Math.max(w,h)>1700)throw Error('Input must be grayscale bytes at camera scale, max 1700px.');
const gray=fs.readFileSync(raw);if(gray.length!==w*h)throw Error('wrong byte size');
const rgba=new Uint8ClampedArray(w*h*4);for(let i=0;i<gray.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=gray[i];rgba[i*4+3]=255}
class Canvas{getContext(){return {drawImage:c=>this.src=c,getImageData:()=>({data:this.src.rgba})}}}
const {masks}=alphabet(official);
for(const arg of engines){
 const [name,file]=arg.split('='),script=fs.readFileSync(file,'utf8').match(/<script id="embeddedOptics">([\s\S]*?)<\/script>/)[1],root={};
 new Function('OffscreenCanvas','globalThis',script)(Canvas,root);
 const start=performance.now(),r=root.SanaOptics.liveRead({width:w,height:h,rgba},{segMaskOf:c=>masks[c]||0},0);
 console.log(JSON.stringify({engine:name,detected:r.detected,columns:r.columns,ms:performance.now()-start,diagnostics:r.diagnostics,lines:r.lines.map(l=>({sana:l.sana,column:l.column,box:l.cameraBox,quality:l.quality,method:l.method}))}));
}
