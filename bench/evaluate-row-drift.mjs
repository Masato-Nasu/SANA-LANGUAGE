// Scale/translation replay. FIXED_GEOMETRY=1 simulates camera zoom/pan; default simulates automatic crop variation.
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

class Canvas{getContext(){return {drawImage:c=>this.src=c,getImageData:()=>{const src=this.src;if(this.width===src.width&&this.height===src.height)return {data:src.rgba};const out=new Uint8ClampedArray(this.width*this.height*4);for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++){const xx=Math.max(0,Math.min(src.width-1,(x+.5)*src.width/this.width-.5)),yy=Math.max(0,Math.min(src.height-1,(y+.5)*src.height/this.height-.5)),a=Math.floor(xx),b=Math.floor(yy),c=Math.min(a+1,src.width-1),d=Math.min(b+1,src.height-1),u=xx-a,v=yy-b,k=(y*this.width+x)*4;const g=(1-v)*((1-u)*src.rgba[(b*src.width+a)*4]+u*src.rgba[(b*src.width+c)*4])+v*((1-u)*src.rgba[(d*src.width+a)*4]+u*src.rgba[(d*src.width+c)*4]);out[k]=out[k+1]=out[k+2]=g;out[k+3]=255;}return {data:out}}}}}

function shifted(sample,dx,dy,sx=1,sy=1){
 const gray=fs.readFileSync(path.join(data,sample.file)),w=sample.width,h=sample.height,rgba=new Uint8ClampedArray(w*h*4);
 const ox=Math.round(dx*w),oy=Math.round(dy*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const xx=Math.round((x*sx+ox)),yy=Math.round((y*sy+oy)),i=(y*w+x)*4,g=xx>=0&&xx<w&&yy>=0&&yy<h?gray[yy*w+xx]:230;rgba[i]=rgba[i+1]=rgba[i+2]=g;rgba[i+3]=255}
 return {width:w,height:h,rgba};
}
function fingerprint(source){const c=new Canvas();c.width=64;c.height=48;c.getContext().drawImage(source);const d=c.getContext().getImageData().data;return Uint8Array.from({length:64*48},(_,i)=>(d[i*4]+d[i*4+1]+d[i*4+2])>>4)}
const motion=[[0,0,1,1],[.02,.03,.95,.94],[-.03,-.02,1.06,1.05],[.03,.05,.91,.92],[-.04,-.04,1.09,1.08],[0,.02,.96,.96],[.03,.02,.94,.95],[0,0,1,1],[.04,.02,.92,.96],[-.02,-.02,1.04,1.04],[0,0,1,1],[.02,0,.96,1]];
for(const arg of args){
 const [name,file]=arg.split('='),ui=fs.readFileSync(file,'utf8'),has=ui.includes('function registerPage(');
 const sub=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b,ui.indexOf(a)));
 const local=vm.createContext({console,quickPreview:x=>c.quickPreview(x)});
 vm.runInContext('function translateChunks(text){return reverseTranslate(text)}\n'+sub('function quickPreview(', 'function pageDistance(')+sub('function unresolvedChunk(', 'function previewLine('),c);
 vm.runInContext(sub('function pageDistance(', 'let opticalRecovery=')+sub('function readingSimilarity(', '\nfunction '),local);
 const script=ui.match(/<script id="embeddedOptics">([\s\S]*?)<\/script>/)[1],root={};new Function('OffscreenCanvas','globalThis',script)(Canvas,root);
 let stats={engine:name,images:0,chars:0,errors:0,retained:0,held:0,recovered:0,switchedAccepted:0,crossPageChecks:0};
 for(let i=0;i<samples.length;i++){
  const sample=samples[i];let rows=[],tracks=[],recovery=false,anchor=null,anchorGeometry=null,phase=0;
  for(const [dx,dy,sx=1,sy=1] of [...motion,...motion]){
   const g={left:dx+Math.sin(phase*2.1)*.018,top:dy+Math.cos(phase*1.7)*.018,width:sx+Math.sin(phase*1.2)*.018,height:sy+Math.sin(phase*.9)*.02};
   const source=shifted(sample,dx,dy,sx,sy),sig=fingerprint(source),res=root.SanaOptics.liveRead(source,{segMaskOf:x=>masks[x]||0},phase,recovery);
   if(ui.includes("function selectOpticalRows("))res.lines=c.selectOpticalRows(res.lines);
   const raw=res.lines.map(line=>({line,...c.quickPreview(line.sana)}));
   if(has){phase++;if(root.SanaOptics.needsOpticalRecovery(res.detected,res.diagnostics,raw))recovery=true}
   const shift=has?local.registerPage(anchor,sig,anchorGeometry,g,rows,raw):(local.compatiblePage(anchor,sig,anchorGeometry,g)?{dx:0,dy:0,matches:0}:null);
   if(!shift){stats.held++;tracks=[];continue}if(shift.matches)stats.recovered++;
   if(Math.abs(shift.dx)>.015||Math.abs(shift.dy)>.012||Math.abs((shift.sx||1)-1)>.02||Math.abs((shift.sy||1)-1)>.02)tracks=[];
   const fused=root.SanaOptics.fuseLiveFrames(tracks,res.lines,{segMaskOf:x=>masks[x]||0});tracks=fused.tracks;
   const read0=fused.lines.map(line=>({line,...c.quickPreview(line.sana)})),read=local.markClippedObservations?local.markClippedObservations(read0):read0;
   if(!has){phase++;if(root.SanaOptics.needsOpticalRecovery(res.detected,res.diagnostics,read))recovery=true}
   const accepted=read.filter(r=>r.line.quality>=.84&&(r.known>=3||r.known>=2&&r.line.quality>=.92)&&r.line.cameraBox).map(r=>({...r,framesSeen:[phase]}));
   if(accepted.length&&!anchor){anchor=sig;anchorGeometry=g;}
   const registered=has?local.alignPageObservations(accepted,shift):accepted;
   if(process.env.RESIDUAL){for(const r of registered){const b=r.orderBox||r.line.cameraBox;r.orderBox={...b,x:b.x+Math.sin(phase*1.1)*.012,y:b.y+Math.sin(phase*1.9)*.022};}}
   rows=local.dedupePageRows(local.mergePageRows(rows,registered).rows);
  }
  const truth=sample.rows.map(r=>r.text).join(' '),scored=sample.scoreRegion?rows.filter(r=>{const b=r.orderBox||r.line.cameraBox,q=sample.scoreRegion;return b.x>=q.left&&b.x<q.right&&b.y>=q.top&&b.y<q.bottom}):rows,pred=scored.map(r=>r.line.sana).join(' ');
  if(process.env.TRACE)console.error(JSON.stringify({name,rows:rows.map(r=>({s:r.line.sana,column:r.line.column,box:r.orderBox||r.line.cameraBox})),translation:local.translatePageParagraphs(rows,c.quickPreview)}));
  stats.chars+=truth.length;stats.errors+=ed(truth,pred);stats.retained+=scored.length;stats.images++;
  for(const other of samples.filter(x=>x.page!==sample.page)){
   const g={left:0,top:0,width:1,height:1};
   if(!anchor)continue; const source=shifted(other,0,0),sig=fingerprint(source),res=root.SanaOptics.liveRead(source,{segMaskOf:x=>masks[x]||0},2,true);
   if(ui.includes("function selectOpticalRows("))res.lines=c.selectOpticalRows(res.lines);
   const raw=res.lines.map(line=>({line,...c.quickPreview(line.sana)}));
   const accept=has?local.registerPage(anchor,sig,anchorGeometry,g,rows,raw):local.compatiblePage(anchor,sig,anchorGeometry,g);
   stats.crossPageChecks++;if(accept)stats.switchedAccepted++;
  }
 }
 console.log(JSON.stringify({...stats,CER:stats.errors/stats.chars}));
}
