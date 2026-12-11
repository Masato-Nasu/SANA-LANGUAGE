// Fixed-frame multi-pass regression. Uses official decoder and actual row retention logic.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {performance} from 'node:perf_hooks';import {alphabet} from './alphabet.mjs';
const [data,official,...args]=process.argv.slice(2),html=fs.readFileSync(official,'utf8');
const masks=alphabet(official).masks;
const dictionaryScript=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].split('/* ================= INIT — SAFE ================= */')[0];
const node={addEventListener(){},classList:{add(){},remove(){},toggle(){}},value:'',style:{}};
const c=vm.createContext({console,document:{querySelector:()=>node,getElementById:()=>node},window:{addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},setTimeout(){}});
vm.runInContext(fs.readFileSync(path.join(path.dirname(official),'sana-numerals.js'),'utf8'),c);vm.runInContext(dictionaryScript,c);
const manifest=JSON.parse(fs.readFileSync(path.join(data,'manifest.json'),'utf8'));
const stride=Number(process.env.STRIDE||5),samples=manifest.samples.filter((_,i)=>i%stride===0);
function ed(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q.push(Math.min(p[j]+1,q[j-1]+1,p[j-1]+Number(a[i-1]!==b[j-1])));p=q}return p[b.length]}

class Canvas{getContext(){return {fillRect(){},drawImage:c=>this.src=c,getImageData:()=>{const src=this.src;if(this.width===src.width&&this.height===src.height)return {data:src.rgba};const out=new Uint8ClampedArray(this.width*this.height*4);for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++){const xx=Math.max(0,Math.min(src.width-1,(x+.5)*src.width/this.width-.5)),yy=Math.max(0,Math.min(src.height-1,(y+.5)*src.height/this.height-.5)),a=Math.floor(xx),b=Math.floor(yy),c=Math.min(a+1,src.width-1),d=Math.min(b+1,src.height-1),u=xx-a,v=yy-b,k=(y*this.width+x)*4;const g=(1-v)*((1-u)*src.rgba[(b*src.width+a)*4]+u*src.rgba[(b*src.width+c)*4])+v*((1-u)*src.rgba[(d*src.width+a)*4]+u*src.rgba[(d*src.width+c)*4]);out[k]=out[k+1]=out[k+2]=g;out[k+3]=255;}return {data:out}}}}}
for(const arg of args){
 const [name,file]=arg.split('='),ui=fs.readFileSync(file,'utf8');
 const sub=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b,ui.indexOf(a)));
 vm.runInContext('function translateChunks(text){return reverseTranslate(text)}\n'+sub('function quickPreview(', 'function pageDistance(')+sub('function unresolvedChunk(', 'function previewLine(')+sub('function pageDistance(', 'function compatiblePage(')+sub('function readingSimilarity(', '\nfunction '),c);
 const script=ui.match(/<script id="embeddedOptics">([\s\S]*?)<\/script>/)[1],root={};
 new Function('OffscreenCanvas','document','globalThis',script)(Canvas,{createElement:()=>new Canvas()},root);
 const stats={images:0,chars:0,errors:0,wordErrors:0,words:0,retained:0,ms:0};
 for(const sample of samples){
  const gray=fs.readFileSync(path.join(data,sample.file)),rgba=new Uint8ClampedArray(gray.length*4);
  for(let i=0;i<gray.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=gray[i];rgba[i*4+3]=255}
  const source={width:sample.width,height:sample.height,rgba};
  let pageRows=[],tracks=[],recovery=false;const start=performance.now();
  if(name==="detail"){vm.runInContext(sub("async function readDetailedParagraph(", "function showParagraph("),c);const result=await c.readDetailedParagraph(source,root.SanaOptics,{segMaskOf:x=>masks[x]||0});pageRows=result.lines.filter(l=>l.best).map(l=>({line:{...l.best},orderBox:l.box}));}
  else if(name==="static"){const result=root.SanaOptics.analyzeParagraph(source,{segMaskOf:x=>masks[x]||0,reverseTranslate:x=>c.reverseTranslate(x)});pageRows=result.lines.map(l=>({line:{...l.best,sana:l.best?.sana||"",cameraBox:l.box},orderBox:l.box}));}
  else {
  for(let phase=0;phase<6;phase++){
   const res=root.SanaOptics.liveRead(source,{segMaskOf:x=>masks[x]||0},phase,recovery);
   if(ui.includes("function selectOpticalRows("))res.lines=c.selectOpticalRows(res.lines);
   const fused=root.SanaOptics.fuseLiveFrames(tracks,res.lines,{segMaskOf:x=>masks[x]||0});tracks=fused.tracks;
   const rows=fused.lines.map(line=>({line,...c.quickPreview(line.sana)}));
   if(root.SanaOptics.needsOpticalRecovery?.(res.detected,res.diagnostics,rows))recovery=true;
   const accepted=rows.filter(r=>r.line.quality>=.84&&(r.known>=3||r.known>=2&&r.line.quality>=.92)&&r.line.cameraBox);
   pageRows=c.dedupePageRows(c.mergePageRows(pageRows,accepted).rows);
   if(process.env.TRACE)console.error(JSON.stringify({engine:name+"-"+phase,lines:pageRows.map(r=>({...r.line,box:r.orderBox||r.line.cameraBox,known:r.known})),translation:c.translatePageParagraphs(pageRows,c.quickPreview)}));
  }
  }
  const scored=sample.scoreRegion?pageRows.filter(r=>{const b=r.orderBox||r.line.cameraBox,reg=sample.scoreRegion;return b.x>=reg.left&&b.x<reg.right&&b.y>=reg.top&&b.y<reg.bottom}):pageRows;
  const pred=scored.map(r=>r.line.sana).join(' '),truth=sample.rows.map(r=>r.text).join(' ');
  stats.images++;stats.chars+=truth.length;stats.errors+=ed(truth,pred);stats.words+=truth.split(/\s+/).length;stats.wordErrors+=ed(truth.split(/\s+/),pred?pred.split(/\s+/):[]);stats.retained+=scored.length;stats.ms+=performance.now()-start;
 }
 console.log(JSON.stringify({engine:name,...stats,CER:stats.errors/stats.chars,WER:stats.wordErrors/stats.words,meanMs:stats.ms/stats.images}))
}
