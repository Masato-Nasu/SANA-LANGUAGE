/* SANA LENS optical reader: active-stroke alphabet-v3, no book metadata. */
(function(root){
"use strict";
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)]||0};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function runs(a,gap=1){const out=[];let s=-1,p=-1;for(let i=0;i<a.length;i++)if(a[i]){if(s<0||i-p>gap){if(s>=0)out.push([s,p+1]);s=i}p=i}if(s>=0)out.push([s,p+1]);return out}
function imageData(canvas){const scale=Math.min(1,1700/Math.max(canvas.width,canvas.height));const c=document.createElement("canvas");c.width=Math.max(1,Math.round(canvas.width*scale));c.height=Math.max(1,Math.round(canvas.height*scale));const ctx=c.getContext("2d",{willReadFrequently:true});ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(canvas,0,0,c.width,c.height);const {data}=ctx.getImageData(0,0,c.width,c.height),w=c.width,h=c.height,gray=new Uint8Array(w*h);for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=(data[j]*77+data[j+1]*150+data[j+2]*29)>>8;return {gray,w,h}}
function inkMask(gray,w,h){const stride=w+1,ii=new Float64Array(stride*(h+1));for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=gray[y*w+x];ii[(y+1)*stride+x+1]=s+ii[y*stride+x+1]}}const mask=new Uint8Array(w*h),r=Math.max(8,Math.min(30,Math.round(w/65)));for(let y=0;y<h;y++){const a=Math.max(0,y-r),b=Math.min(h,y+r+1);for(let x=0;x<w;x++){const l=Math.max(0,x-r),q=Math.min(w,x+r+1),avg=(ii[b*stride+q]-ii[a*stride+q]-ii[b*stride+l]+ii[a*stride+l])/((b-a)*(q-l));mask[y*w+x]=gray[y*w+x]<avg-22&&gray[y*w+x]<205?1:0}}return mask}
function extract(mask,w,h,x0,y0,x1,y1){const width=x1-x0,height=y1-y0,buf=new Uint8Array(width*height);for(let y=0;y<height;y++)buf.set(mask.subarray((y+y0)*w+x0,(y+y0)*w+x1),y*width);return {mask:buf,w:width,h:height}}
function candidates(mask,w,h){const out=[];const seen=new Set();for(const frac of [1,.85,.65,.38,.22]){const span=Math.min(w,Math.max(24,Math.round(w*frac))),step=Math.max(1,Math.floor(span*.42));for(let left=0;;left+=step){left=Math.min(left,w-span);const right=left+span,rows=new Uint8Array(h);for(let y=0;y<h;y++){let n=0;for(let x=left;x<right;x++)n+=mask[y*w+x];rows[y]=n>=Math.max(2,span*.004)?1:0}for(const [top,bottom] of runs(rows,2)){const rh=bottom-top;if(rh<5||rh>Math.min(130,h*.55))continue;const cols=new Uint8Array(span);for(let x=left;x<right;x++){for(let y=top;y<bottom;y++)if(mask[y*w+x]){cols[x-left]=1;break}}for(const [a,b] of runs(cols,Math.max(3,Math.round(rh*1.6)))){let l=left+a,r=left+b;if(r-l<rh*2.4)continue;let n=0;for(let y=top;y<bottom;y++)for(let x=l;x<r;x++)n+=mask[y*w+x];const density=n/((r-l)*rh);if(density<.035||density>.43)continue;const key=[l,top,r,bottom].map(v=>Math.round(v/4)).join(",");if(seen.has(key))continue;seen.add(key);const score=Math.min(32,(r-l)/rh)*Math.min(1,density/.09)*Math.min(1,.25/density)*Math.min(1,rh/14);out.push({l,r,top,bottom,score})}}if(right>=w)break}}return out.sort((a,b)=>b.score-a.score).filter((v,i,a)=>!a.slice(0,i).some(u=>Math.abs(u.top-v.top)<4&&Math.abs(u.bottom-v.bottom)<4&&Math.abs(u.l-v.l)<12&&Math.abs(u.r-v.r)<12)).slice(0,16)}
const paths=[[.176,0,.824,0],[0,0,.47,.47],[1,0,.53,.47],[0,1,.47,.53],[1,1,.53,.53],[.176,1,.824,1]];
function hit(mask,w,h,x,y,r){const xx=Math.round(x),yy=Math.round(y);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const a=xx+dx,b=yy+dy;if(a>=0&&a<w&&b>=0&&b<h&&mask[b*w+a])return 1}return 0}
function dist(px,py,x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1,t=clamp(((px-x1)*dx+(py-y1)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(px-x1-t*dx,py-y1-t*dy)}
function fitLine(img,engine){const {mask,w,h}=img;let minX=w,maxX=-1,minY=h,maxY=-1;const points=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);points.push([x,y])}if(maxY-minY<4||points.length<15)return null;
const height=maxY-minY;const letters="abcdefghijklmnopqrstuvwxyz0123456789.,!?:;-_/|";const map=new Map();for(const ch of letters){const bit=engine.segMaskOf(ch);if(!map.has(bit))map.set(bit,ch)}map.set(0," ");map.set(1," ");map.set(5,"\uE111");
const trials=[];const pr=Math.max(0,Math.floor(height*.055));for(const k of [.86,.96,1.06]){const size=height*k;if(size<4)continue;const y=minY+(height-size)/2;for(const aspect of [0.85,1,1.15,1.30,1.50]){const xsize=size*aspect;for(let pf=1.26;pf<=1.58;pf+=.045){const pitch=xsize*pf;for(const offset of [-.20,-.10,0,.10,.20]){const x0=minX+offset*xsize,n=Math.round((maxX-x0-xsize)/pitch)+1;if(n<3||n>160)continue;let sum=0,unknown=0,raw="",bitsList=[],active=0,blank=0;for(let i=0;i<n;i++){const x=x0+i*pitch;let bits=0;for(let j=0;j<6;j++){const p=paths[j];let s=0;for(let t=1;t<=5;t++){const f=t/6;s+=hit(mask,w,h,x+(p[0]+(p[2]-p[0])*f)*xsize,y+(p[1]+(p[3]-p[1])*f)*size,pr)}if(s>=3){bits|=1<<j;sum+=s/5;active++}else sum+=(5-s)/5}bitsList.push(bits);if(!bits)blank++;const ch=map.get(bits);raw+=ch||"?";if(ch===undefined)unknown++}
if(active<n*.85||blank>n*.45||unknown>n*.25)continue;const segScore=sum/(6*n);if(segScore<.77)continue;trials.push({raw,bitsList,x0,y,pitch,size,xsize,n,segScore,unknown,active})}}}}
trials.sort((a,b)=>b.segScore-a.segScore);let best=null;for(const t of trials.slice(0,25)){let covered=0,total=0;const step=Math.max(1,Math.ceil(points.length/1800));for(let j=0;j<points.length;j+=step){const [x,y]=points[j],i=Math.round((x-t.x0-t.xsize/2)/t.pitch);let d=Infinity;if(i>=0&&i<t.n){const gx=t.x0+i*t.pitch;for(let k=0;k<6;k++)if(t.bitsList[i]&(1<<k)){const p=paths[k];d=Math.min(d,dist(x,y,gx+p[0]*t.xsize,t.y+p[1]*t.size,gx+p[2]*t.xsize,t.y+p[3]*t.size))}}if(d<=Math.max(1.25,t.size*.13))covered++;total++}
const coverage=covered/total,raw=t.raw.replaceAll("\uE111"," nl ").trim();if(!raw||coverage<.60||t.segScore<.79)continue;const quality=.65*coverage+.35*t.segScore;if(!best||quality>best.quality)best={sana:raw,unknown:t.unknown,glyphs:t.n,rows:1,quality,coverage,confidence:t.segScore};}
return best}
function fitSeparated(img,engine,quick=false){
 const {mask,w,h}=img,ys=new Uint32Array(h),cols=new Uint8Array(w);let count=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){ys[y]++;cols[x]=1;count++}
 if(count<20)return null;const rows=[...ys].map((n,i)=>({n,i})).filter(v=>v.n>0);const top=rows[0]?.i,bottom=rows.at(-1)?.i;if(top===undefined||bottom-top<5)return null;
 const span=bottom-top,rawRuns=runs(cols),groups=[];for(const [l,r] of rawRuns){const prev=groups.at(-1);if(prev&&l-prev[1]<=Math.max(1,span*.16)&&Math.min(r-l,prev[1]-prev[0])<span*.23)prev[1]=r;else groups.push([l,r])}
 const good=groups.filter(([l,r])=>r-l>=span*.30);if(good.length<3||good.length>150)return null;const width=med(good.map(([l,r])=>r-l));if(width<span*.45||width>span*2.1||good.some(([l,r])=>r-l>width*1.65))return null;
 const centers=good.map(([l,r])=>(l+r-1)/2),diffs=centers.slice(1).map((c,i)=>c-centers[i]),pitch=med(diffs.filter(d=>d>width*.7&&d<width*1.65));if(!pitch||pitch<width*.75)return null;
 const map=new Map();for(const ch of "abcdefghijklmnopqrstuvwxyz0123456789.,!?:;-_/|"){const b=engine.segMaskOf(ch);if(!map.has(b))map.set(b,ch)}
 const rad=Math.max(1,Math.floor(span*.055));let best=null;
 const fits=quick?[[.95,.82,0],[.88,.82,0],[1.02,.82,0],[.95,.76,0],[.95,.90,0]]:[.88,.95,1.02].flatMap(wf=>[.76,.82,.90].flatMap(yf=>[-.04,0,.04].map(dy=>[wf,yf,dy])));for(const [wf,yf,dy] of fits){
 const sx=width*wf,sy=span*yf,y0=top+(span-sy)/2+dy*span;let raw="",unknown=0,confidence=0,active=0,score=0;const evidence=[];
 for(let i=0;i<good.length;i++){
 if(i&&centers[i]-centers[i-1]>pitch*1.28)raw+=" ";
 const x0=centers[i]-sx/2;let bits=0;const votes=[];
 for(let j=0;j<6;j++){const p=paths[j];let hits=0;for(let k=0;k<7;k++){const f=.15+.7*k/6;hits+=hit(mask,w,h,x0+(p[0]+(p[2]-p[0])*f)*sx,y0+(p[1]+(p[3]-p[1])*f)*sy,rad)}
 votes.push(hits);if(hits>=5){bits|=1<<j;active++}confidence+=Math.max(hits,7-hits)/7;score+=hits>=5?hits/7:(7-hits)/7}
 evidence.push(votes);const c=map.get(bits);raw+=c||"?";if(!c)unknown++;
 }
 if(active<good.length||unknown/good.length>.2)continue;
 const q=score/(6*good.length),quality=q-unknown/good.length*.25;if(quality<.83)continue;
 if(!best||quality>best.quality)best={sana:raw,unknown,glyphs:good.length,rows:1,quality,confidence:confidence/(6*good.length),method:"separated",evidence};
 if(quick&&best&&best.quality>=.97&&!best.unknown)return best;
 }return best;
}
function deskew(img,angle){if(!angle)return img;const {w,h,mask}=img,a=angle*Math.PI/180,co=Math.cos(a),si=Math.sin(a),nw=Math.ceil(w*Math.abs(co)+h*Math.abs(si))+4,nh=Math.ceil(h*Math.abs(co)+w*Math.abs(si))+4,b=new Uint8Array(nw*nh);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){const dx=x-(w-1)/2,dy=y-(h-1)/2,xx=Math.round(dx*co-dy*si+(nw-1)/2),yy=Math.round(dx*si+dy*co+(nh-1)/2);if(xx>=0&&yy>=0&&xx<nw&&yy<nh)b[yy*nw+xx]=1}return {mask:b,w:nw,h:nh}}
function chooseAngle(img){let best={angle:0,score:-1};for(const angle of [-8,-6,-4,-2,0,2,4,6,8]){const a=angle*Math.PI/180,rows=new Float64Array(img.h+Math.ceil(img.w*.16)*2+4),offset=Math.ceil(img.w*.16)+1;for(let y=0;y<img.h;y++)for(let x=0;x<img.w;x++)if(img.mask[y*img.w+x])rows[Math.round(y+x*Math.sin(a))+offset]++;let score=0;for(const n of rows)score+=n*n;if(score>best.score)best={angle,score}}return best.angle}
function linguistic(rec,engine){const chunks=engine.reverseTranslate(rec.sana),j=chunks.map(c=>c.j).join("");const meaningful=chunks.some(c=>/[\u3040-\u30ff\u3400-\u9fff]/.test(c.j)&&c.j!==c.s);return {...rec,japanese:j,meaningful}}
function analyze(canvas,engine,auto=true){const {gray,w,h}=imageData(canvas),mask=inkMask(gray,w,h),boxes=auto?candidates(mask,w,h):[];if(!auto||h<w*.35)boxes.unshift({l:0,r:w,top:0,bottom:h,score:100});const found=[];for(const b of boxes){const pad=Math.max(2,Math.round((b.bottom-b.top)*.30));const l=Math.max(0,b.l-pad),r=Math.min(w,b.r+pad),top=Math.max(0,b.top-pad),bottom=Math.min(h,b.bottom+pad);const img=extract(mask,w,h,l,top,r,bottom),angle=chooseAngle(img),aligned=deskew(img,angle);for(const rec of [fitSeparated(aligned,engine),fitLine(aligned,engine)]){if(rec&&rec.quality>.72){const q=linguistic(rec,engine);found.push({...q,box:{x:l/w,y:top/h,w:(r-l)/w,h:(bottom-top)/h},angle});}}if(found.length>=18)break}
return rankReadings(found);}

function rankReadings(found){
 const clean=t=>t.replace(/[^a-z0-9]/gi,"").toLowerCase();
 const yOverlap=(a,b)=>Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))/Math.min(a.h,b.h);
 const contained=(a,b)=>a.x>=b.x-.02&&a.x+a.w<=b.x+b.w+.02&&yOverlap(a,b)>.55;
 const alpha=t=>(t.match(/[a-z]/gi)||[]).length/Math.max(1,t.replace(/\s/g,"").length);
 const score=r=>r.quality+.012*Math.min(30,clean(r.sana).length)+.07*alpha(r.sana)-.15*r.unknown/Math.max(1,r.glyphs);
 const sorted=found.slice().sort((a,b)=>score(b)-score(a));
 return sorted.filter((v,i,a)=>!a.slice(0,i).some(u=>u.sana===v.sana)&&!a.some(u=>u!==v&&u.box&&v.box&&contained(v.box,u.box)&&clean(u.sana).length>=clean(v.sana).length+1&&clean(u.sana).includes(clean(v.sana))&&u.quality>=v.quality-.13)).slice(0,8);
}
function partialWords(raw,engine,custom=[]){
 const token=raw.trim().toLowerCase();if(!/^[a-z]{6,30}$/.test(token))return [];
 const lex=engine.getOcrTokenLexicon?.();const out=[],seen=new Set();
 for(let missing=1;missing<=3;missing++){
 const pool=[...(lex?.byLength.get(token.length+missing)||[]).map(x=>x.token),...custom];
 for(const word of pool){if(seen.has(word)||word.length!==token.length+missing||!/^[a-z]+$/.test(word))continue;const i=word.indexOf(token);if(i<0)continue;seen.add(word);out.push({token:word,prefix:word.slice(0,i),suffix:word.slice(i+token.length),missing})}}
 return out.sort((a,b)=>a.missing-b.missing||a.token.localeCompare(b.token)).slice(0,8);
}
const pop=x=>{let n=0;for(;x;x&=x-1)n++;return n};
function similarWords(raw,engine,custom=[]){
 const token=raw.trim().toLowerCase();if(!/^[a-z0-9?-]{5,32}$/.test(token))return [];
 const map=new Map();for(const c of "abcdefghijklmnopqrstuvwxyz0123456789-")map.set(c,engine.segMaskOf(c));
 const lex=engine.getOcrTokenLexicon?.();const all=[...(lex?.byLength.get(token.length)||[]).map(x=>x.token),...custom];
 const out=[],seen=new Set();for(const w of all){if(seen.has(w)||w.length!==token.length||!/^[a-z0-9-]+$/.test(w))continue;seen.add(w);let d=0,changes=0;for(let i=0;i<w.length;i++){if(w[i]===token[i])continue;changes++;d+=token[i]==="?"?1.6:pop((map.get(w[i])||0)^(map.get(token[i])||0));if(d>6||changes>Math.max(2,Math.floor(token.length*.34)))break}if(d<=6&&changes<=Math.max(2,Math.floor(token.length*.34)))out.push({token:w,distance:d,changes})}
 return out.sort((a,b)=>a.distance-b.distance||a.changes-b.changes||a.token.localeCompare(b.token)).slice(0,6)
}

// Paragraph mode: one column at a time, keep row order and all rejected rows visible.
function paragraphBands(img){
 const {mask,w,h}=img,rows=new Uint8Array(h);
 for(let y=0;y<h;y++){let ink=0;for(let x=0;x<w;x++)ink+=mask[y*w+x];rows[y]=ink>=Math.max(2,w*.008)?1:0}
 const bands=runs(rows,2).filter(([a,b])=>b-a>=5&&b-a<=Math.min(140,h*.5));
 const median=med(bands.map(([a,b])=>b-a));
 return bands.filter(([a,b])=>b-a>=Math.max(5,median*.45)&&b-a<=median*2.2).map(([top,bottom])=>{
 let l=w,r=-1;for(let y=top;y<bottom;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){l=Math.min(l,x);r=Math.max(r,x)}
 return {l,r:r+1,top,bottom}
 }).filter(b=>b.r-b.l>=(b.bottom-b.top)*2.4)
}
function readParagraphMask(original,engine){
 const angle=chooseAngle(original),img=deskew(original,angle),{mask,w,h}=img,bands=paragraphBands(img),lines=[];
 for(const b of bands.slice(0,30)){
 const rh=b.bottom-b.top,pad=Math.max(2,Math.floor(rh*.12));
 const l=Math.max(0,b.l-pad),r=Math.min(w,b.r+pad),top=Math.max(0,b.top-pad),bottom=Math.min(h,b.bottom+pad);
 const row=extract(mask,w,h,l,top,r,bottom),fast=fitSeparated(row,engine),alternatives=[];
 if(fast)alternatives.push(linguistic(fast,engine));
 // Only try the slower uniform-grid engine on rows where individual glyph fit is weak.
 if(!fast||fast.quality<.94||fast.unknown){const slow=fitLine(row,engine);if(slow)alternatives.push(linguistic(slow,engine))}
 const best=alternatives.sort((a,b)=>b.quality-a.quality)[0]||null;
 lines.push({best,alternatives:alternatives.filter((v,i,a)=>!a.slice(0,i).some(u=>u.sana===v.sana)),box:{x:l/w,y:top/h,w:(r-l)/w,h:(bottom-top)/h}});
 }
 return {lines,angle,truncated:bands.length>30};
}
function analyzeParagraph(canvas,engine){const {gray,w,h}=imageData(canvas);return readParagraphMask({mask:inkMask(gray,w,h),w,h},engine)}

// Live mode: avoid expensive grid fitting on every video frame.
function liveMask(canvas){
 const scale=Math.min(1,1400/Math.max(canvas.width,canvas.height)),c=typeof OffscreenCanvas==="function"?new OffscreenCanvas(1,1):document.createElement("canvas");
 c.width=Math.max(1,Math.round(canvas.width*scale));c.height=Math.max(1,Math.round(canvas.height*scale));
 const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(canvas,0,0,c.width,c.height);
 const {data}=ctx.getImageData(0,0,c.width,c.height),w=c.width,h=c.height,gray=new Uint8Array(w*h);
 // Median of RGB channels attenuates some chromatic screen moire without erasing neutral ink.
 for(let i=0,j=0;i<gray.length;i++,j+=4){const a=data[j],b=data[j+1],d=data[j+2];gray[i]=a+b+d-Math.min(a,b,d)-Math.max(a,b,d)}
 const mask=inkMask(gray,w,h);
 // Ignore dark screen borders and dense photographic areas, not the light paper text.
 const tile=32;for(let y=0;y<h;y+=tile)for(let x=0;x<w;x+=tile){let sum=0,n=0;for(let yy=y;yy<Math.min(h,y+tile);yy+=2)for(let xx=x;xx<Math.min(w,x+tile);xx+=2){sum+=gray[yy*w+xx];n++}if(sum/Math.max(1,n)<105)for(let yy=y;yy<Math.min(h,y+tile);yy++)mask.fill(0,yy*w+x,yy*w+Math.min(w,x+tile))}
 return {mask,w,h};
}
function fastAngle(img){
 const {w,h,mask}=img,pts=[],stride=Math.max(2,Math.ceil(Math.sqrt(w*h/90000)));
 for(let y=0;y<h;y+=stride)for(let x=0;x<w;x+=stride)if(mask[y*w+x])pts.push([x,y]);
 if(pts.length<30)return 0;
 let bestAngle=0,bestScore=-1;const pad=Math.ceil(w*.16)+4;
 for(const angle of [0,-2,2,-4,4,-6,6,-8,8]){
 const sn=Math.sin(angle*Math.PI/180),rows=new Uint32Array(h+2*pad);
 for(const [x,y] of pts)rows[Math.round(y+x*sn)+pad]++;
 let score=0;for(const n of rows)score+=n*n;
 if(score>bestScore){bestScore=score;bestAngle=angle}
 }return bestAngle
}
function selectColumn(img){
 const {mask,w,h}=img,counts=new Uint32Array(w);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)counts[x]+=mask[y*w+x];
 const occupied=new Uint8Array(w);for(let x=0;x<w;x++)occupied[x]=counts[x]>=Math.max(2,h*.009)&&counts[x]<h*.48?1:0;
 const runsX=runs(occupied,Math.max(5,Math.round(w*.025)));
 const spans=runsX.filter(([l,r])=>r-l>=w*.17);
 if(spans.length<2)return {img,offset:0,span:w,columns:1};
 const ranked=spans.map(([l,r])=>({l,r,ink:counts.slice(l,r).reduce((a,b)=>a+b,0)})).sort((a,b)=>b.ink-a.ink);
 const {l,r}=ranked[0],pad=Math.round(w*.008),left=Math.max(0,l-pad),right=Math.min(w,r+pad);
 return {img:extract(mask,w,h,left,0,right,h),offset:left,span:right-left,columns:spans.length};
}
// Convert a deskewed OCR box back to normalized coordinates in the camera crop.
function cameraBox(box,angle,w,h,aw,ah){
 const a=angle*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
 const points=[[box.x,box.y],[box.x+box.w,box.y],[box.x,box.y+box.h],[box.x+box.w,box.y+box.h]].map(([x,y])=>{
 const dx=x*aw-(aw-1)/2,dy=y*ah-(ah-1)/2;
 return [(dx*co+dy*si+(w-1)/2)/w,(-dx*si+dy*co+(h-1)/2)/h]
 });
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),l=clamp(Math.min(...xs),0,1),r=clamp(Math.max(...xs),0,1),t=clamp(Math.min(...ys),0,1),b=clamp(Math.max(...ys),0,1);
 return {x:l,y:t,w:r-l,h:b-t}
}
function liveRead(canvas,engine){
 const raw=liveMask(canvas),angle=fastAngle(raw),aligned=deskew(raw,angle),selected=selectColumn(aligned),img=selected.img,{mask,w,h}=img;
 const bands=paragraphBands(img),lines=[];
 for(const b of bands.slice(0,20)){
 const rh=b.bottom-b.top,pad=Math.max(2,Math.floor(rh*.12)),l=Math.max(0,b.l-pad),r=Math.min(w,b.r+pad),top=Math.max(0,b.top-pad),bottom=Math.min(h,b.bottom+pad);
 const row=extract(mask,w,h,l,top,r,bottom),best=fitSeparated(row,engine,true);
 if(best){const box={x:(selected.offset+l)/aligned.w,y:top/h,w:(r-l)/aligned.w,h:(bottom-top)/h};lines.push({...best,box,cameraBox:cameraBox(box,angle,raw.w,raw.h,aligned.w,aligned.h)})}
 }
 return {lines,angle,detected:bands.length,columns:selected.columns}
}
function stableLines(previous,current,isValid){
 const used=new Set(),out=[];
 for(const cur of current){
 if(cur.quality<.90||cur.unknown||!isValid(cur.sana))continue;
 const norm=s=>s.trim().replace(/\s+/g," ").toLowerCase();
 const i=previous.findIndex((p,i)=>!used.has(i)&&p.quality>=.90&&!p.unknown&&norm(p.sana)===norm(cur.sana)&&Math.abs(p.box.y+p.box.h/2-cur.box.y-cur.box.h/2)<.045&&Math.abs(p.box.x-cur.box.x)<.08);
 if(i>=0){used.add(i);out.push(cur)}
 }
 return out.sort((a,b)=>a.box.y-b.box.y);
}

function fusionCompatible(a,b){
 if(!a.box||!b.box||!a.evidence||!b.evidence||a.evidence.length!==b.evidence.length)return false;
 const A=a.sana,B=b.sana;if(A.length!==B.length||A.length<5)return false;
 let equal=0,letters=0;for(let i=0;i<A.length;i++){if((A[i]===" ")!==(B[i]===" "))return false;if(A[i]!==" "){letters++;if(A[i]===B[i]&&A[i]!=="?")equal++}}
 if(equal/Math.max(1,letters)<.72)return false;
 const x=a.box,y=b.box;
 return Math.abs(x.x-y.x)<.045&&Math.abs(x.y+x.h/2-y.y-y.h/2)<.025&&Math.abs(x.w-y.w)<.06&&Math.abs(x.h-y.h)<.025;
}
function fuseEvidence(frames,engine){
 const latest=frames.at(-1);if(!latest||frames.length<2)return latest;
 const map=new Map();for(const ch of "abcdefghijklmnopqrstuvwxyz0123456789.,!?:;-_/|"){const mask=engine.segMaskOf(ch);if(!map.has(mask))map.set(mask,ch)}
 let raw="",index=0,unknown=0,changed=0;
 for(const ch of latest.sana){if(ch===" "){raw+=" ";continue}
 const votes=frames.map(f=>f.evidence[index]);index++;
 if(votes.some(v=>!v||v.length!==6)){raw+=ch;if(ch==="?")unknown++;continue}
 let bits=0;for(let k=0;k<6;k++){
 // Vote on presence of each stroke, weighting by distance from the decision boundary.
 let yes=0,no=0;for(const v of votes){if(v[k]>=5)yes+=v[k]-4;else no+=(5-v[k])}
 if(yes>no||(yes===no&&votes.at(-1)[k]>=5))bits|=1<<k;
 }
 const c=map.get(bits)||"?";raw+=c;if(c==="?")unknown++;if(c!==ch)changed++;
 }
 return {...latest,sana:raw,unknown,fusedFrames:frames.length,fusedChanges:changed};
}
function fuseLiveFrames(tracks,lines,engine){
 const used=new Set(),next=[],out=[];
 for(const line of lines){
 if(!line.evidence||line.quality<.83){out.push(line);continue}
 let best=-1,delta=Infinity;for(let i=0;i<tracks.length;i++){if(used.has(i))continue;const tr=tracks[i],last=tr.frames.at(-1);if(tr.missed>1||!fusionCompatible(last,line)||!fusionCompatible(tr.frames[0],line))continue;const d=Math.abs(last.box.y-line.box.y)+Math.abs(last.box.x-line.box.x);if(d<delta){best=i;delta=d}}
 const frames=best<0?[line]:[...tracks[best].frames,line].slice(-5);if(best>=0)used.add(best);
 next.push({frames,missed:0});out.push(fuseEvidence(frames,engine));
 }
 for(let i=0;i<tracks.length;i++)if(!used.has(i)&&tracks[i].missed<1)next.push({...tracks[i],missed:tracks[i].missed+1});
 return {tracks:next.slice(0,40),lines:out};
}
root.SanaOptics={version:21,cameraBox,fuseLiveFrames,fuseEvidence,fusionCompatible,selectColumn,liveRead,stableLines,analyzeParagraph,readParagraphMask,paragraphBands,analyze,fitLine,inkMask,candidates,chooseAngle,linguistic,similarWords,partialWords,rankReadings,fitSeparated};
})(globalThis);
