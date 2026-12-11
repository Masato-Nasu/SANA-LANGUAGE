import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../lens/index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
assert.ok(scripts.length>=3,'embedded optics, worker, UI');
for(const [i,m] of scripts.entries())new vm.Script(m[1],{filename:'lens-inline-'+i+'.js'});
new vm.Script(sw,{filename:'sw.js'});
assert.match(html,/30 \/ ALPHA/);
assert.match(html,/sw\.js\?v=lens-r30/);
assert.match(sw,/lens-r30/);
assert.match(html,/SanaOptics\.version===30/);
assert.match(html,/liveRunning&&!liveStale&&\$\("showOverlay"\)/);
const start=html.indexOf('const liveEnglishCache=new Map()');
const end=html.indexOf('function status(',start);
assert.ok(start>=0&&end>start);
let calls=[];let release;
const c=vm.createContext({console,render(){},self:{},nativeTranslator:{translate:async t=>{calls.push(t);if(t==='old')await new Promise(r=>{release=r});return 'EN '+t}},liveRunning:true,lang:'en',liveStale:false,japanese:'old',positionedLines:[]});
vm.runInContext(html.slice(start,end),c);
vm.runInContext('queueLiveEnglish();queueLiveEnglish()',c);
assert.deepEqual(calls,['old'],'single flight');
c.japanese='new';
release();await new Promise(r=>setImmediate(r));
assert.equal(vm.runInContext('currentLiveEnglish()',c),'','stale response cannot become current');
vm.runInContext('queueLiveEnglish()',c);await new Promise(r=>setImmediate(r));
assert.equal(vm.runInContext('currentLiveEnglish()',c),'EN new');
c.japanese='stale';c.liveStale=true;
vm.runInContext('queueLiveEnglish()',c);
assert.deepEqual(calls,['old','new'],'no translation of stale frame');
c.liveStale=false;c.lang='ja';vm.runInContext('queueLiveEnglish()',c);
assert.deepEqual(calls,['old','new'],'Japanese mode does not translate');
console.log('PASS: script syntax, version sync, live translation single flight, stale response, stale frame and language guard');

const markup=html.slice(0,html.indexOf('<script id="embeddedOptics">'));
const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'unique DOM ids');
const dock=markup.match(/<nav class="actionDock"[^>]*>([\s\S]*?)<\/nav>/)[1];
assert.deepEqual([...dock.matchAll(/<button id="([^"]+)"/g)].map(m=>m[1]),['camera','holdResult','newReading','copy']);
const history=markup.match(/<dialog id="historyDialog"[\s\S]*?<\/dialog>/)[0];
const settings=markup.match(/<dialog id="settingsDialog"[\s\S]*?<\/dialog>/)[0];
for(const id of ['historyList','exportHistory','clearHistory','closeHistory'])assert.ok(history.includes('id="'+id+'"'));
for(const id of ['scan','freeze','file','sana','key','closeSettings'])assert.ok(settings.includes('id="'+id+'"'));
assert.match(markup,/height:100dvh;display:flex;flex-direction:column/);
assert.match(markup,/\.resultPanel \.output\{[^}]*overflow:auto/);
assert.match(html,/startLive\(true\)/);
assert.match(html,/if\(!preserve\)\{activeReading=null;clearResults\(\)\}/);
console.log('PASS: fixed camera dock, independent scrolling, history/settings dialogs, preserved result on resume');

const optics=vm.createContext({});
vm.runInContext(scripts[0][1],optics);
const engine=optics.SanaOptics;
function synthetic(two){
 const w=600,h=420,mask=new Uint8Array(w*h);
 const rect=(x,y,a,b)=>{for(let yy=y;yy<y+b;yy++)for(let xx=x;xx<x+a;xx++)mask[yy*w+xx]=1};
 for(let i=0;i<10;i++){
  const y=75+i*24;
  for(let x=35;x<(two?275:560);x+=14)rect(x,y,8,8);
  if(two)for(let x=325;x<565;x+=14)rect(x,y+3,8,8);
 }
 if(two){rect(20,55,560,1);rect(300,55,1,340)}
 return {mask,w,h};
}
const two=engine.pageBands(synthetic(true));
assert.equal(two.columns,2,'detect two columns including a divider');
assert.ok(two.rows.some(r=>r.region.column===0)&&two.rows.some(r=>r.region.column===1),'both columns read');
const columns=two.rows.map(r=>r.region.column);
assert.deepEqual([...columns],[...columns].sort((a,b)=>a-b),'left column precedes right column');
assert.equal(engine.pageBands(synthetic(false)).columns,1,'single column retained');
assert.match(html,/SanaOptics\.version===30/);
console.log('PASS: whole page layout, two columns, reading order, single column fallback');

const mergeCtx=vm.createContext({});
vm.runInContext(html.slice(html.indexOf('function pageDistance('),html.indexOf('async function liveTick('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore(')),mergeCtx);
const row=(col,y,known=8,quality=.9)=>({line:{column:col,cameraBox:{x:col*.5+.05,y,w:.4,h:.025},quality,unknown:0,sana:'test'},text:'テスト',known,ratio:.8});
let merged=mergeCtx.mergePageRows([row(0,.1),row(0,.2)],[row(0,.1,2),row(1,.1)]);
assert.equal(merged.rows.length,3,'retain previous row and add other column');
assert.equal(merged.rows[0].known,8,'weaker OCR cannot replace stronger row');
assert.equal(merged.retained,2);
assert.equal(mergeCtx.mergePageRows([row(0,.1)],[row(0,.11,12)]).rows[0].known,12,'stronger overlapping row replaces old');
assert.equal(mergeCtx.pageDistance([0,0],[0,0]),0);
assert.ok(mergeCtx.pageDistance([0,0],[20,20])>3.2,'different page resets accumulation');
assert.match(html,/pageRows=dedupePageRows\(merged.rows\)/);
console.log('PASS: row accumulation, quality retention, page-change guard');

const shuffled=[row(0,.3),row(0,.1),row(0,.2)];
assert.deepEqual(Array.from(mergeCtx.orderedPageRows(shuffled),r=>r.line.cameraBox.y),[.1,.2,.3]);
const mixed=[row(1,.3),row(0,.4),row(1,.1),row(0,.1)];
assert.deepEqual(Array.from(mergeCtx.orderedPageRows(mixed),r=>r.line.column+':'+r.line.cameraBox.y),['0:0.1','0:0.4','1:0.1','1:0.3']);
const g={left:0,top:0,width:1,height:1};
assert.equal(mergeCtx.compatiblePage([10,10],[11,10],g,g),true);
assert.equal(mergeCtx.compatiblePage([10,10],[40,40],g,g),false);
assert.equal(mergeCtx.compatiblePage([10,10],[10,10],g,{...g,top:.15}),false);
const reset=html.match(/function resetFusion\(\)\{[^\n]+/)[0];
assert.ok(!reset.includes('pageRows=[]'),'fusion reset must retain page rows');
assert.match(html,/翻訳を自動保持中 · 紙面を再確認しています/);
assert.match(html,/startLive\(!!japanese\)/);
assert.match(html,/rememberReading\(raw,next,true\)/);
console.log('PASS: stable top-to-bottom order, two columns, automatic retention on camera changes');

const gray=new Uint8Array(100*40).fill(240);
for(let y=10;y<30;y++)for(let x=30;x<33;x++)gray[y*100+x]=215;
const normal=engine.inkMask(gray,100,40),faint=engine.inkMask(gray,100,40,13,225);
assert.equal(normal[20*100+31],0,'normal mask rejects faint ink');
assert.equal(faint[20*100+31],1,'low contrast mask recovers faint ink');
const glyphMask=new Uint8Array(80*20);
for(let i=0;i<4;i++)for(let y=5;y<13;y++)for(let x=5+i*18;x<13+i*18;x++)glyphMask[y*80+x]=1;
assert.equal(engine.estimateGlyphs({mask:glyphMask,w:80,h:20}),4);
assert.ok(engine.opticalMerit({sana:'abcdef',glyphs:6,quality:.9,unknown:0})>engine.opticalMerit({sana:'abc???',glyphs:6,quality:.9,unknown:3}));
assert.match(html,/phase\*6\)%weak.length/);
assert.match(html,/workerRead\(img,liveFrameCount,opticalRecovery\)/);
assert.match(html,/id="ocrStats"/);
console.log('PASS: faint-stroke mask, glyph estimation, ambiguity scoring and diagnostic wiring');

const masks={a:23,b:58,c:43,d:21,e:35,f:3,g:59,h:26,i:33,j:36,k:14,l:40,m:22,n:18,o:39,p:47,q:55,r:46,s:49,t:9,u:56,v:24,w:62,x:30,y:54,z:37,"0":7,"1":12,"2":45,"3":53,"4":31,"5":51,"6":60,"7":13,"8":63,"9":15,".":32,",":2,"!":48,"?":8,":":4,";":20,"-":19,"_":32,"/":34,"|":18};
const paths=[[.176,0,.824,0],[0,0,.47,.47],[1,0,.53,.47],[0,1,.47,.53],[1,1,.53,.53],[.176,1,.824,1]];
function activeSample(raw){
 const w=raw.length*25+20,h=35,mask=new Uint8Array(w*h);let x=7;
 for(const c of raw){
  if(c===" "){x+=16;continue}
  const m=masks[c]||0;
  for(let j=0;j<6;j++){if(!(m&(1<<j)))continue;const p=paths[j];for(let k=0;k<=40;k++){const f=k/40,xx=Math.round(x+20*(p[0]+(p[2]-p[0])*f)),yy=Math.round(6+20*(p[1]+(p[3]-p[1])*f));mask[yy*w+xx]=1;mask[yy*w+xx+1]=1;mask[(yy+1)*w+xx]=1}}
  x+=25
 }
 return {mask,w,h}
}
for(const raw of ['sana','sana language','nharo no kuj iro','sana nte jikahyaro','tango sana']){
 const im=activeSample(raw),rec=engine.fitPitchWords(im,{segMaskOf:c=>masks[c]||0});
 assert.equal(rec.sana,raw,'pitch-aware OCR: '+raw);
}
mergeCtx.readingSimilarity=(a,b)=>a===b?1:0;
const duplicate=mergeCtx.dedupePageRows([row(0,.1),row(0,.102),row(0,.2)]);
assert.equal(duplicate.length,2,'same-position repeat only');
const makeRow=(y,raw)=>({...row(0,y),line:{...row(0,y).line,sana:raw}});
assert.equal(mergeCtx.translatePageParagraphs([makeRow(.1,'water'),makeRow(.13,'root')],s=>({text:s})),'water root');
assert.equal(mergeCtx.translatePageParagraphs([makeRow(.1,'water'),makeRow(.3,'root')],s=>({text:s})),'water\n［…］\nroot');
console.log('PASS: pitch-aware OCR on five active-stroke samples, deduplication and paragraph translation');

