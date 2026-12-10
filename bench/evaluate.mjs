import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {alphabet} from './alphabet.mjs';
import path from 'node:path';
const [data,official,...args]=process.argv.slice(2);
if(!data||!official||!args.length)throw Error('Usage: node evaluate.mjs DATA OFFICIAL NAME=HTML ...');
const {masks}=alphabet(official);
const lex=process.env.LEXICON?new Set(JSON.parse(fs.readFileSync(process.env.LEXICON,'utf8')).current):null;
const manifest=JSON.parse(fs.readFileSync(path.join(data,'manifest.json'),'utf8'));
function load(file){
 const html=fs.readFileSync(file,'utf8'), script=html.match(/<script id="embeddedOptics">([\s\S]*?)<\/script>/)[1].replace("return {lines,angle,detected:layout.detected","return {detectedBoxes:pending.map(p=>({cameraBox:p.cameraBox})),lines,angle,detected:layout.detected");
 class Canvas{getContext(){return {drawImage:c=>this.src=c,getImageData:()=>{const src=this.src;if(this.width===src.width&&this.height===src.height)return {data:src.rgba};const out=new Uint8ClampedArray(this.width*this.height*4);for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++){const xx=Math.max(0,Math.min(src.width-1,(x+.5)*src.width/this.width-.5)),yy=Math.max(0,Math.min(src.height-1,(y+.5)*src.height/this.height-.5)),a=Math.floor(xx),b=Math.floor(yy),c=Math.min(a+1,src.width-1),d=Math.min(b+1,src.height-1),u=xx-a,v=yy-b,k=(y*this.width+x)*4;const g=(1-v)*((1-u)*src.rgba[(b*src.width+a)*4]+u*src.rgba[(b*src.width+c)*4])+v*((1-u)*src.rgba[(d*src.width+a)*4]+u*src.rgba[(d*src.width+c)*4]);out[k]=out[k+1]=out[k+2]=g;out[k+3]=255;}return {data:out}}}}}
 const c={};new Function("OffscreenCanvas","globalThis",script)(Canvas,c);return c.SanaOptics;
}
function edits(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>[i,0,i,0]);
 for(let i=1;i<=a.length;i++){
  const cur=[[i,i,0,0]];
  for(let j=1;j<=b.length;j++){
   const [v,d,n,s]=prev[j-1],eq=a[i-1]===b[j-1];
   const choices=[[v+(!eq),d,n,s+(!eq)],[prev[j][0]+1,prev[j][1]+1,prev[j][2],prev[j][3]],[cur[j-1][0]+1,cur[j-1][1],cur[j-1][2]+1,cur[j-1][3]]];
   cur.push(choices.reduce((x,y)=>x[0]<=y[0]?x:y));
  }prev=cur;
 }return prev[b.length];
}
const blank=()=>({images:0,chars:0,words:0,errors:0,wordErrors:0,deleted:0,inserted:0,substituted:0,lines:0,matched:0,duplicates:0,recognized:0,detected:0,detectedMatched:0,dictKnown:0,dictTotal:0,orderPairs:0,orderedPairs:0,ms:0});
const selection=process.env.SPLIT||'all',limit=Number(process.env.LIMIT||Infinity),offset=Number(process.env.OFFSET||0),stride=Number(process.env.STRIDE||1);
const samples=manifest.samples.filter(s=>(selection==='all'||s.split===selection)&&(!process.env.PROFILE||s.profile===process.env.PROFILE)).filter((s,i)=>i%stride===offset).slice(0,limit);
for(const arg of args){
 const [name,file]=arg.split('='),engine=load(file),report={all:blank(),profiles:{}};
 for(const sample of samples){
  const gray=fs.readFileSync(path.join(data,sample.file)),rgba=new Uint8ClampedArray(gray.length*4);
  for(let i=0;i<gray.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=gray[i];rgba[i*4+3]=255}
  const source={width:sample.width,height:sample.height,rgba};
  const start=performance.now(),res=engine.liveRead(source,{segMaskOf:c=>masks[c]||0},0),ms=performance.now()-start;
  const lines=res.lines,truth=sample.rows.map(r=>r.text).join(' '),pred=lines.map(r=>r.sana).join(' ');
  const [errors,deleted,inserted,substituted]=edits([...truth],[...pred]);if(process.env.DEBUG&&errors)console.error(JSON.stringify({id:sample.id,profile:sample.profile,truth,pred,methods:lines.map(x=>x.method),errors}));
  const words=truth.split(/\s+/),wordErrors=edits(words,pred?pred.split(/\s+/):[])[0];
  // Match position by centre of camera box; tolerances account for mild synthetic transformations.
  function matchRows(input){const matches=[],used=new Set();let duplicates=0;
  for(const line of input){
   const box=line.cameraBox||line.box,cx=(box.x+box.w/2)*sample.width,cy=(box.y+box.h/2)*sample.height;
   const options=sample.rows.map((r,i)=>({i,dx:Math.abs(cx-(r.x+r.width/2)),dy:Math.abs(cy-(r.y+sample.glyph/2)),r})).filter(t=>t.dx<Math.max(sample.glyph*3,t.r.width*.4)&&t.dy<sample.glyph*.85).sort((a,b)=>a.dy-b.dy||a.dx-b.dx);
   if(!options.length)continue;const i=options[0].i;
   if(used.has(i)){duplicates++;continue}used.add(i);matches.push(i);
  }
  return {matches,duplicates};}
  const {matches,duplicates}=matchRows(lines),detectedMatched=matchRows(res.detectedBoxes||[]).matches.length;
  const tokens=pred.split(/\s+/).filter(Boolean),dictKnown=lex?tokens.filter(t=>lex.has(t)).reduce((n,t)=>n+t.length,0):0,dictTotal=lex?tokens.reduce((n,t)=>n+t.length,0):0;
  let orderPairs=0,orderedPairs=0;for(let i=0;i<matches.length;i++)for(let j=i+1;j<matches.length;j++){orderPairs++;if(matches[i]<matches[j])orderedPairs++}
  const row={images:1,chars:truth.length,words:words.length,errors,wordErrors,deleted,inserted,substituted,lines:sample.rows.length,matched:matches.length,duplicates,recognized:lines.length,detected:res.detected,detectedMatched,dictKnown,dictTotal,orderPairs,orderedPairs,ms};
  for(const b of [report.all,report.profiles[sample.profile]??=blank()])for(const k in row)b[k]+=row[k];
 }
 const rates=r=>({...r,CER:r.errors/r.chars,WER:r.wordErrors/r.words,ocrLineRecall:r.matched/r.lines,lineDetectionRecall:r.detectedMatched/r.lines,dictionaryMatchRate:r.dictTotal?r.dictKnown/r.dictTotal:null,deletionRate:r.deleted/r.chars,insertionRate:r.inserted/r.chars,duplicateRate:r.duplicates/Math.max(1,r.recognized),orderAccuracy:r.orderPairs?r.orderedPairs/r.orderPairs:null,meanMs:r.ms/r.images});
 console.log(JSON.stringify({engine:name,split:selection,all:rates(report.all),profiles:Object.fromEntries(Object.entries(report.profiles).map(([k,v])=>[k,rates(v)]))}));
}
