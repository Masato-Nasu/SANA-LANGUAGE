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
assert.match(html,/lens-r30-lab2/);
console.log('PASS: low-confidence page recovery gate, reset and preview cache version');
