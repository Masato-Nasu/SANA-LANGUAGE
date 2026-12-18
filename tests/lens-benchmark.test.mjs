import assert from 'node:assert/strict';
import fs from 'node:fs';
import {alphabet} from '../bench/alphabet.mjs';
const official=alphabet(new URL('../index.html',import.meta.url));
const {masks,paths}=official,engine={segMaskOf:c=>masks[c]||0};
const html=fs.readFileSync(new URL('../lens/index.html',import.meta.url),'utf8');
const script=html.match(/<script id="embeddedOptics">([\s\S]*?)<\/script>/)[1];
const root={};new Function('globalThis',script)(root);const optics=root.SanaOptics;
function line(text,g=30){
 const w=text.length*(g+3)+20,h=g+20,mask=new Uint8Array(w*h);let left=10;
 for(const ch of text){
  if(ch===' '){left+=g*.6;continue}
  for(let k=0;k<6;k++)if(masks[ch]&(1<<k)){
   const [x1,y1,x2,y2]=paths[k].map(x=>x*g/100);
   for(let i=0;i<=100;i++){
    const x=left+x1+(x2-x1)*i/100,y=10+y1+(y2-y1)*i/100;
    for(let yy=Math.floor(y-2);yy<=Math.ceil(y+2);yy++)for(let xx=Math.floor(x-2);xx<=Math.ceil(x+2);xx++)if((xx-x)**2+(yy-y)**2<=(g*.045)**2)mask[yy*w+xx]=1;
   }
  }left+=g+3;
 }
 return {mask,w,h};
}
for(const s of ['sana language','sana 123','kono neuro','sana, iro','sana. iro']){
 const got=optics.fitSilhouette(line(s),engine);
 assert.equal(got?.sana,s,'official geometry including punctuation: '+s);
 if(got.evidence){
  assert.equal(got.evidence.length,s.replace(/ /g,'').length);
  const l={...got,box:{x:0,y:0,w:1,h:1}};
  assert.equal(optics.fuseEvidence([l,l],engine).sana,s,'measured evidence stays consistent');
 }
}
// Width and geometry are separate evidence; expected optical aliases remain unchanged.
assert.equal(masks.n,masks['|']);assert.equal(masks['.'],masks['_']);
assert.notEqual(masks['1'],masks['-']);
console.log('PASS: silhouette reading on official geometry, punctuation, evidence alignment and alphabet invariants');
const w=500,h=600,mask=new Uint8Array(w*h);
for(let y=20;y<h-20;y++)for(const x of [...Array.from({length:32},(_,i)=>i+12),...Array.from({length:32},(_,i)=>w-44+i)])if((x+y)%3!==0)mask[y*w+x]=1;
for(let y=240;y<253;y++)for(let x=120;x<140;x++)mask[y*w+x]=1;
const unf=optics.trimFrameInk({mask,w,h});assert.equal(unf.mask[245*w+125],1);assert.equal(unf.mask[100*w+15],0);assert.equal(mask[100*w+15],1);
const one=new Uint8Array(mask);for(let y=0;y<h;y++)one.fill(0,y*w+w-50,(y+1)*w);
assert.equal(optics.trimFrameInk({mask:one,w,h}).mask[100*w+15],1,'do not erase a single edge band');
console.log('PASS: paired ornamental frame removal; preserve interior and lone edge');
assert.equal(optics.needsOpticalRecovery(8,{estimatedGlyphs:220},[{known:20,total:100}]),true);
assert.equal(optics.needsOpticalRecovery(8,{estimatedGlyphs:220},[{known:95,total:100}]),false);
assert.equal(optics.needsOpticalRecovery(2,{estimatedGlyphs:220},[{known:20,total:100}]),false);
assert.equal(optics.needsOpticalRecovery(8,{estimatedGlyphs:50},[{known:20,total:100}]),false);
assert.match(html,/opticalRecovery=false;pageRows=\[\]/);
assert.match(html,/lens-r30-lab15/);
console.log('PASS: low-confidence page recovery gate, reset and preview cache version');
// A line tilted by 1.5 degrees: sub-degree local correction must find
// the opposite slope without changing the original image.
const original=line('tsubukushoro no neuro na',24),tilted={w:original.w,h:original.h+30,mask:new Uint8Array(original.w*(original.h+30))};
for(let y=0;y<original.h;y++)for(let x=0;x<original.w;x++)if(original.mask[y*original.w+x]){
 const yy=y+4+Math.round(x*Math.tan(1.5*Math.PI/180));if(yy<tilted.h)tilted.mask[yy*tilted.w+x]=1;
}
assert.ok(Math.abs(optics.fineRowAngle(tilted)+1.5)<=.5,'local deskew');
const partial={w:350,h:250,mask:new Uint8Array(350*250)};
for(let i=0;i<8;i++){const y=25+23*i;for(let x=24+(i*3)%14;x<275;x+=14)for(let yy=y;yy<y+9;yy++)for(let xx=x;xx<x+6;xx++)partial.mask[yy*350+xx]=1;
 for(let yy=y;yy<y+8;yy++)for(let xx=342;xx<349;xx++)partial.mask[yy*350+xx]=1;
}
const uncropped=optics.pageLayout(partial,false),cropped=optics.pageLayout(partial,true);
assert.equal(uncropped.regions[0].img.w,350);assert.ok(cropped.regions[0].img.w<340,'persistent edge sliver excluded');
assert.equal(partial.mask[26*350+345],1,'input unmodified');
console.log('PASS: sub-degree residual skew and conservative clipped-column recovery');

const funcs=html.slice(html.indexOf('function rowBox('),html.indexOf('function translatePageParagraphs('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('));
const geometry=new Function(funcs+';return {samePageRow,dedupePageRows,mergePageRows}')();
const r=(sana,x,y,w,h,known,column=0)=>({line:{sana,quality:.9,unknown:0,column,cameraBox:{x,y,w,h}},known,ratio:known/sana.length});
const first=r('root text',.10,.31,.48,.034,4),another=r('different raw',0,.305,.58,.047,7);
assert.equal(geometry.samePageRow(first,another),true,'same physical row despite changed OCR');
assert.equal(geometry.dedupePageRows([first,another]).length,1);
assert.equal(geometry.mergePageRows([first],[another]).rows.length,1);
assert.equal(geometry.samePageRow(first,r('next line',.10,.37,.48,.034,4)),false);
assert.equal(geometry.samePageRow(first,r('right column',.63,.31,.30,.034,4,1)),false);
console.log('PASS: geometric duplicate removal preserves adjacent rows and columns');
assert.equal(optics.needsOpticalRecovery(2,{estimatedGlyphs:53,ocrLines:0,recognizedGlyphs:0},[]),true,'sparse detection must enter recovery');
assert.equal(optics.needsOpticalRecovery(0,{estimatedGlyphs:0,ocrLines:0,recognizedGlyphs:0},[]),false,'blank frame stays cheap');
assert.equal(optics.needsOpticalRecovery(9,{estimatedGlyphs:200,ocrLines:5,recognizedGlyphs:100},[{known:90,total:100}]),true,'coverage gap recovery');
console.log('PASS: sparse/partial OCR recovery, blank frame and high coverage guard');

// Registration must require distinct matching rows AND compatible pixel evidence.
const registration=new Function(html.slice(html.indexOf('function pageDistance('),html.indexOf('let opticalRecovery='))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+';return {registerPage,pageAlignment,alignPageObservations,mergePageRows,shiftedPageDistance}')();
const previous=[r('tsubukushoro no neuro na',.2,.25,.55,.03,20),r('rikahiro no rakachiro mu',.2,.40,.55,.03,20)];
const current=previous.map(p=>({...p,line:{...p.line,cameraBox:{...p.line.cameraBox,x:p.line.cameraBox.x+2/64,y:p.line.cameraBox.y-2/48}}}));
const g={left:0,top:0,width:1,height:1},anchor=Uint8Array.from({length:64*48},(_,i)=>((i%64)*7+Math.floor(i/64)*13)%46+3);
const moved=Uint8Array.from({length:64*48},(_,i)=>{const x=i%64-2,y=Math.floor(i/64)+2;return x>=0&&y<48?anchor[y*64+x]:40;});
const shift=registration.registerPage(anchor,moved,g,g,previous,current);
assert.ok(shift&&shift.matches===2);
assert.ok(Math.abs(shift.dx+2/64)<1e-6&&Math.abs(shift.dy-2/48)<1e-6);
assert.equal(registration.pageAlignment(previous,[current[0]]),null,'one row is not a textual page identity');
const opticalShift=registration.registerPage(anchor,moved,g,g,previous,[current[0]]);
assert.ok(opticalShift&&opticalShift.matches===0&&opticalShift.d===0,'distinct pixel registration may recover when text is sparse');
assert.equal(registration.registerPage(anchor,new Uint8Array(64*48).fill(95),g,g,previous,current),null,'matching OCR with mismatching pixels cannot register');
assert.equal(registration.registerPage(anchor,moved,g,g,previous,current.map(p=>({...p,line:{...p.line,sana:'different text completely'}}))),null);
const aligned=registration.alignPageObservations(current,shift);
assert.equal(aligned[0].line.cameraBox.x,current[0].line.cameraBox.x,'preserve live overlay position');
assert.ok(Math.abs(aligned[0].orderBox.x-previous[0].line.cameraBox.x)<1e-6);
assert.equal(registration.mergePageRows(previous,aligned).rows.length,2,'motion must not duplicate rows');
const tick=html.slice(html.indexOf('async function liveTick('),html.indexOf('function crop('));
assert.ok(tick.indexOf('liveFrameCount++')<tick.indexOf('if(!shift)'),'optical phase advances even while held');
assert.ok(tick.indexOf('needsOpticalRecovery')<tick.indexOf('if(!shift)'),'recovery may trigger while held');
console.log('PASS: shifted page registration, pixel and text guard, position preservation and hold recovery');

// An off-centre gutter can separate a full column from a clipped neighbour.
const clipped={w:400,h:260,mask:new Uint8Array(400*260)};
for(let y=25;y<235;y+=20){
 for(let x=22;x<315;x+=13)for(let yy=y;yy<y+8;yy++)for(let xx=x;xx<x+5;xx++)clipped.mask[yy*400+xx]=1;
 for(let x=354;x<394;x+=10)for(let yy=y;yy<y+8;yy++)for(let xx=x;xx<x+6;xx++)clipped.mask[yy*400+xx]=1;
}
const wideGutter=optics.pageLayout(clipped,true);
assert.equal(wideGutter.columns,2,'recovery can find off-centre gutter');
assert.ok(wideGutter.regions.some(r=>r.column===1&&r.offset>310));
assert.equal(registration.registerPage(new Uint8Array(64*48).fill(30),new Uint8Array(64*48).fill(45),g,g,[],[]),null,'uniform mismatching frames do not register');
console.log('PASS: off-centre gutter and ambiguous optical registration guard');

// Compare only optically generated alternatives; never manufacture text.
const selectSource=html.slice(html.indexOf('function selectOpticalRows('),html.indexOf('function pageDistance('));
const select=new Function('quickPreview',selectSource+';return selectOpticalRows')(
 s=>({known:s==='valid optical text'?16:s==='weak optical text'?8:4,ratio:s==='valid optical text'?.88:s==='weak optical text'?.44:.22}));
const originalLine={sana:'weak optical text',quality:.92,glyphs:15,column:1,box:{x:.6,y:.3},cameraBox:{x:.6,y:.3},alternatives:[{sana:'valid optical text',quality:.9,glyphs:15,evidence:[[1,2,3]]}]};
const chosen=select([originalLine])[0];
assert.equal(chosen.sana,'valid optical text');
assert.equal(chosen.cameraBox,originalLine.cameraBox);
assert.equal(chosen.column,1);
assert.equal(select([{...originalLine,alternatives:[{sana:'unresolved'}]}])[0].sana,originalLine.sana);
assert.equal(select([{...originalLine,alternatives:[]}])[0].sana,originalLine.sana);
assert.match(html,/a\.quality>=\.84&&opticalMerit\(a\)>=opticalMerit\(p\.best\)-\.045/);
assert.match(html,/a\.method==="glyph-model"&&a\.quality>=\.85/);
assert.match(html,/lastFingerprint=sig;lastFullCheck=now;lastCrop=img/);
assert.match(html,/showModal\(\);refreshDiagnosticCrop\(\)/);
assert.match(html,/function clearResults\(\)\{lastCrop=null;refreshDiagnosticCrop\(\)/);
console.log('PASS: measured candidate selection, optical thresholds, live diagnostic PNG availability and reset');

// Detailed capture must use the same bounded multi-pass reader, not the
// old one-shot scan, and cancel cleanly when a new reading starts.
const detailCode=html.slice(html.indexOf('async function readDetailedParagraph('),html.indexOf('function showParagraph('));
const detailReader=new Function('selectOpticalRows','quickPreview',html.slice(html.indexOf('function pageDistance('),html.indexOf('function compatiblePage('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+detailCode+';return readDetailedParagraph')(x=>x,s=>({known:s.length,ratio:1,text:s}));
let phases=[];
const fakeOptics={liveRead:(img,d,phase,recovery)=>{phases.push([phase,recovery]);return {lines:[{sana:'sana text',quality:.96,cameraBox:{x:.1,y:.2,w:.5,h:.04},column:0}],detected:1,diagnostics:{}}},fuseLiveFrames:(tracks,lines)=>({tracks,lines}),needsOpticalRecovery:()=>true};
const detail=await detailReader({},fakeOptics,{});
assert.equal(detail.lines.length,1);assert.equal(detail.lines[0].best.sana,'sana text');
assert.deepEqual(phases,[[0,false],[1,true],[2,true],[3,true],[4,true],[5,true]]);
assert.equal(await detailReader({},fakeOptics,{},()=>Promise.resolve(),()=>true),null);
assert.match(html,/id="saveCropTop"/);assert.match(html,/\$\("saveCropTop"\)\.onclick=\$\("saveCrop"\)\.onclick/);
assert.match(html,/await readDetailedParagraph\(img,SanaOptics,engine/);
console.log('PASS: bounded detailed multi-pass, cancellation and prominent local PNG action');

// The final row of a left column must precede all right-column fragments,
// even when earlier optical passes assigned every row column=0.
const ordering=new Function(html.slice(html.indexOf('function rowBox('),html.indexOf('function compatiblePage('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+';return {orderedPageRows,translatePageParagraphs,pageGutter,clippedPageColumn}')();
const L=[r('left first',.12,.25,.52,.03,8),r('left middle',.12,.32,.54,.03,8),r('left final',.12,.39,.53,.03,8),r('left tail',.12,.84,.78,.03,8)];
const R=[r('right fragment one',.83,.25,.17,.03,8),r('right fragment two',.83,.32,.17,.03,8),r('right fragment three',.83,.39,.17,.03,8)];
const mixedRows=[L[0],R[0],L[1],R[1],L[2],R[2],L[3]];
assert.deepEqual(ordering.orderedPageRows(mixedRows).map(r=>r.line.sana),[...L,...R].map(r=>r.line.sana));
const output=ordering.translatePageParagraphs(mixedRows,s=>({text:s}));
assert.ok(output.includes('left tail'));
assert.ok(output.includes('右段の一部が範囲外'));
assert.ok(!output.includes('right fragment'));
const fullRight=R.map((r,i)=>({...r,line:{...r.line,column:1,cameraBox:{...r.line.cameraBox,x:.65,w:.30}}}));
const fullLeft=L.slice(0,3).map(r=>({...r,line:{...r.line,cameraBox:{...r.line.cameraBox,x:.05,w:.44}}}));
const fullOutput=ordering.translatePageParagraphs([...fullLeft,...fullRight],s=>({text:s}));
assert.ok(fullOutput.includes('right fragment')&&!fullOutput.includes('範囲外'));
console.log('PASS: recover column order without labels, preserve terminal left row, identify clipped right column');

// Learned classifier must preserve all official optical masks on a clean glyph.
const uniqueMasks=[...new Set(Object.values(masks))];
for(const bits of uniqueMasks){
 const g=40,w=60,h=60,mask=new Uint8Array(w*h);
 for(let k=0;k<6;k++)if(bits&(1<<k)){
  const [x1,y1,x2,y2]=paths[k].map(x=>x*g/100);
  for(let i=0;i<=100;i++){const x=10+x1+(x2-x1)*i/100,y=10+y1+(y2-y1)*i/100;for(let yy=Math.floor(y-2);yy<=Math.ceil(y+2);yy++)for(let xx=Math.floor(x-2);xx<=Math.ceil(x+2);xx++)if((xx-x)**2+(yy-y)**2<=4)mask[yy*w+xx]=1;}
 }
 let l=w,r=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){l=Math.min(l,x);r=Math.max(r,x+1)}
 assert.equal(optics.glyphModelPredict(mask,w,l,r,14,46).bits,bits,'official mask '+bits);
}
// Reconcile only a measured one-bit difference with high model confidence
// and a geometric vote at the decision boundary.
const rawLine={sana:'raro',quality:.93,glyphs:4,evidence:[[7,7,7,4,0,7],[7,7,7,7,7,7],[7,7,7,7,7,7],[7,7,7,7,7,7]]};
const bitIndex=Math.log2(masks.r^masks.k);
assert.equal(bitIndex,5);
rawLine.evidence[0][bitIndex]=5;
const measured={sana:'karo',quality:.96,glyphs:4,glyphConfidence:[.99,.99,.99,.99]};
assert.equal(optics.reconcileMeasuredGlyphs(rawLine,measured,engine).sana,'karo');
assert.equal(optics.reconcileMeasuredGlyphs(rawLine,{...measured,glyphConfidence:[.8,.99,.99,.99]},engine).sana,'raro');
assert.equal(optics.reconcileMeasuredGlyphs({...rawLine,evidence:[[7,7,7,7,7,7],...rawLine.evidence.slice(1)]},measured,engine).sana,'raro');
console.log('PASS: all 44 optical masks, measured one-bit reconciliation and uncertainty guard');

// A crop's normalized coordinates change when the same page is framed
// differently. Register the affine change only with matching fingerprints.
const affineCode=html.slice(html.indexOf('function pageDistance('),html.indexOf('let opticalRecovery='))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('));
const affineAPI=new Function(affineCode+';return {registerPage,cropPageAlignment,alignPageObservations,pageAlignment,mergePageRows,markClippedObservations,translatePageParagraphs}')();
const cropG={left:.04,top:.04,width:.90,height:.90};
const croppedFingerprint=Uint8Array.from({length:64*48},(_,i)=>{
 const x=(i%64)*cropG.width+cropG.left*64,y=Math.floor(i/64)*cropG.height+cropG.top*48;
 const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
 return Math.round((1-v)*((1-u)*anchor[b*64+a]+u*anchor[b*64+a+1])+v*((1-u)*anchor[(b+1)*64+a]+u*anchor[(b+1)*64+a+1]));
});
const cropShift=affineAPI.registerPage(anchor,croppedFingerprint,g,cropG,[],[]);
assert.ok(cropShift?.cropAligned&&cropShift.sx===.9&&cropShift.sy===.9);
assert.equal(affineAPI.registerPage(anchor,new Uint8Array(64*48).fill(95),g,cropG,[],[]),null);
const rawRows=[r('sana language row',.11,.22,.50,.03,14)];
const refRow=affineAPI.alignPageObservations(rawRows,cropShift)[0];
assert.ok(Math.abs(refRow.orderBox.x-.139)<1e-9&&Math.abs(refRow.orderBox.w-.45)<1e-9);
assert.equal(refRow.line.cameraBox.x,.11,'overlay keeps frame coordinates');
const physical=[r('sana language first',.13,.15,.48,.03,15),r('tsubukushoro no neuro',.13,.35,.48,.03,15),r('rikahiro no rakachiro',.13,.55,.48,.03,15),r('nmeihero euro la now',.13,.75,.48,.03,15)];
const zoomed=physical.map(r=>({...r,line:{...r.line,cameraBox:{x:(r.line.cameraBox.x-.04)/.9,y:(r.line.cameraBox.y-.04)/.9,w:r.line.cameraBox.w/.9,h:r.line.cameraBox.h/.9}}}));
const zoomShift=affineAPI.pageAlignment(physical,zoomed);
assert.ok(zoomShift&&Math.abs(zoomShift.sx-.9)<1e-8&&Math.abs(zoomShift.sy-.9)<1e-8);
const clippedRows=R.map(r=>({...r,line:{...r.line,column:1}}));
const tagged=affineAPI.markClippedObservations([...L.slice(0,3),...clippedRows]);
assert.equal(tagged.filter(r=>r.clipped).length,3);
const complete=r('right complete word',.83,.25,.45,.03,16,1);
assert.equal(affineAPI.mergePageRows([tagged[3]],[complete]).rows.length,1);
assert.ok(!affineAPI.mergePageRows([tagged[3]],[complete]).rows[0].clipped);
console.log('PASS: crop transform, scale recovery, frame-local clip detection and full-row replacement');

// Identical wording on adjacent physical lines must survive repeated observations.
const observed=(y,id,text='ritoro ga rasoro mu butose.')=>({...r(text,.14,y,.53,.032,text.length),framesSeen:[id]});
const together=[observed(.20,1),observed(.229,1)];
assert.equal(geometry.dedupePageRows(together).length,2);
const anchors=[.12,.25,.39,.54].map((y,i)=>observed(y,1,'abcdefghijklmno'+i));
const drifted=anchors.map((a,i)=>observed(a.line.cameraBox.y+.022,2,a.line.sana));
const corrected=geometry.mergePageRows(anchors,drifted).rows;
assert.equal(corrected.length,4);
assert.ok(corrected.every(a=>a.framesSeen.join(',')==='1,2'));
let repeated=together;
for(let id=2;id<=120;id++){
 repeated=geometry.dedupePageRows(geometry.mergePageRows(repeated,[observed(.20,id),observed(.229,id)]).rows);
}
assert.equal(repeated.length,2);
assert.ok(repeated.every(a=>a.framesSeen.length===64&&a.framesSeen.at(-1)===120));
console.log('PASS: shared observations, repeated print and bounded 120-frame provenance');

// An isolated, longer reading at the same location must not win permanently.
const repeat=observed(.3,1,'ritoro ga rasoro mu butose.');
let voted=[observed(.3,2,'ritoro ga rasoro mu butose. te')];
for(let id=3;id<=16;id++)voted=geometry.mergePageRows(voted,[{...repeat,framesSeen:[id]}]).rows;
assert.equal(voted.length,1);
assert.equal(voted[0].line.sana,repeat.line.sana);
assert.equal(voted[0].recent.length,12);
const established=[.1,.3,.5].map(y=>({...observed(y,1),framesSeen:[1,2,3]}));
const weak={...observed(.323,4,'ik1rru mm0??'),ratio:.23};
assert.equal(geometry.dedupePageRows([...established,weak]).length,3);
assert.equal(geometry.dedupePageRows([...established,{...weak,framesSeen:[2]}]).length,4);
assert.equal(geometry.dedupePageRows([...established,{...weak,line:{...weak.line,cameraBox:{...weak.line.cameraBox,y:.75}}}]).length,4);
console.log('PASS: measured candidate voting, isolated collision, real adjacent and distant lines');

// A preceding column cropped at the left edge has short suffixes aligned
// with the body. A single indented block has no preceding edge evidence.
const insetFixture={w:400,h:270,mask:new Uint8Array(400*270)};
for(let i=0;i<9;i++){
 const top=20+i*24;
 for(let y=top;y<top+11;y++)for(let x=105;x<350;x+=15)
  insetFixture.mask.fill(1,y*400+x,y*400+x+8);
}
assert.equal(optics.pageLayout(insetFixture,false,true).regions[0].offset,0);
for(let i=0;i<9;i++){
 const top=20+i*24;
 for(let y=top;y<top+11;y++)insetFixture.mask.fill(1,y*400,y*400+55-i);
}
const insetLayout=optics.pageLayout(insetFixture,false,true);
assert.ok(insetLayout.regions[0].inset&&insetLayout.regions[0].offset>55);
const terminal=(y,id,slot)=>{
 const row=observed(y,id,'buyose.');
 row.line.slot=slot;
 return row;
};
assert.equal(geometry.dedupePageRows([terminal(.8,1,3),terminal(.834,2,3)]).length,1);
assert.equal(geometry.dedupePageRows([terminal(.8,1,3),terminal(.834,2,4)]).length,2);
assert.equal(geometry.dedupePageRows([terminal(.8,1,3),terminal(.834,1,3)]).length,2);
console.log('PASS: clipped left column, indentation, repeated short lines and paragraph positions');
for(const side of [0,1]){
 const rows=mixedRows.map(({line})=>{
 const b=line.cameraBox;
 return {...line,cameraBox:{...b,x:side?b.x:1-b.x-b.w}};
 });
 const d=await detailReader({},{...fakeOptics,liveRead:()=>({lines:rows,detected:7,diagnostics:{}})},{});
 assert.deepEqual(d.lines.filter(l=>l.best).map(l=>l.best.sana),L.map(l=>l.line.sana));
 assert.equal(d.lines.at(side?-1:0).missing,(side?'右':'左')+'段の一部が範囲外');
}
