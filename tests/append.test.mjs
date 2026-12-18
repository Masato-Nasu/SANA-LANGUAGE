import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const html=readFileSync(new URL('../lens/index.html',import.meta.url),'utf8');
const stitch=new Function(html.slice(html.indexOf('function stitchLines('),html.indexOf('function keepConfirmed('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+';return stitchLines')();
const rows=s=>s.split('').map(raw=>({raw,ja:raw}));
const join=(a,b)=>stitch(rows(a),rows(b)).map(x=>x.raw).join('');
test('fill skipped rows and append new ones',()=>assert.equal(join('ace','bcdef'),'abcdef'));
test('panning back preserves saved translation',()=>{const a=rows('abcde');assert.equal(stitch(a,rows('bcde'))[1],a[1])});
test('overlapping images',()=>assert.equal(join('abcdef','efghi'),'abcdefghi'));
test('distinct paragraphs with a repeated middle line',()=>assert.equal(join('abcde','fgchi'),'abcdefgchi'));
test('repeat visit to second column',()=>assert.equal(join('abcdefgchi','fgchi'),'abcdefgchi'));
const pick=new Function(html.slice(html.indexOf('function samePrint('),html.indexOf('function keepConfirmed('))+';return chooseReading')();
const box={x:.15,y:.27,w:.5,h:.03};
const clean={box,raw:'neiro na nmeihero euro no',ja:'円は平面上の'};
const noise={box:{...box,w:.61},raw:clean.raw+' extra',ja:clean.ja+'猫'};
test('no fixed result from a single sighting',()=>assert.equal(pick([[noise],[],[],[]],box),null));
test('wait on tied readings',()=>assert.equal(pick([[noise],[noise],[clean],[clean]],box),null));
test('independent votes supersede longer noisy candidate before fixing',()=>assert.equal(pick([[noise],[clean],[clean]],box).ja,clean.ja));
test('later trailing glyph cannot duplicate a fixed line',()=>assert.deepEqual(stitch([clean],[noise]),[clean]));
test('separate positions cannot vote together',()=>assert.equal(pick([[clean],[{...clean,box:{...box,y:.35}}]],box),null));
test('nearby rows with different numbers are retained',()=>assert.equal(stitch([{...clean,raw:clean.raw+' 01'}],[{...clean,raw:clean.raw+' 02'}]).length,2));
const reconcile=new Function(html.slice(html.indexOf('function edgePair('),html.indexOf('function keepConfirmed('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+';return reconcileEdges')();
for(const [raw,ja,prefix,jp] of [['ikehanro la runaase.','半径になる。','te ','と'],['kujiro core.','軸である。','e. ','英。'],['neiro no ushoitauro no','円の対称の','e ','絵']]){
 const good={raw,ja,box:{x:.14,y:.5,w:.48,h:.032}},bad={raw:prefix+raw,ja:jp+ja,box:{x:.01,y:.5,w:.61,h:.032}};
 test('edge noise in either order '+ja,()=>{
  assert.deepEqual(reconcile([good],[bad]),[good]);
  assert.deepEqual(reconcile([bad],[good]),[good]);
  assert.deepEqual(reconcile([],[bad,good]),[good]);
  assert.equal(reconcile([good],[{...bad,box:{...bad.box,y:.6}}]).length,2);
 });
}
function setupColumns(){
 return new Function('let headingRows=[],fixedLines=["a","b","c","d","e"].map(raw=>({raw})),leftBlock=[],partialColumn=false;function clearWindow(){nextColumn=[]}'+html.slice(html.indexOf('let nextColumn='),html.indexOf('function appendColumn('))+';return {frame:s=>columnChange([...s].map(sana=>({known:3,ratio:1,line:{quality:1,sana}}))),left:()=>leftBlock.length}')();
}
test('confirm new column with repeated line and pause one frame on return to left',()=>{
 const c=setupColumns();assert.equal(c.frame('fgchi'),true);assert.equal(c.left(),0);
 assert.equal(c.frame('fgchi'),false);assert.equal(c.left(),5);assert.equal(c.frame('abcde'),true);
});
test('preserve overlapping column and ignore transient movement',()=>{
 const c=setupColumns();c.frame('fghij');c.frame('bcdef');c.frame('fghij');assert.equal(c.left(),0);
});
const cleanBlock=new Function(html.slice(html.indexOf('function edgePair('),html.indexOf('function keepConfirmed('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+';return cleanBlock')();
const line=(ja,raw=ja)=>({ja,raw});
test('overlapping repeated batches do not multiply confirmed translations',()=>{
 const batch=['この二点の間の','距離を直径と','呼ぶ。直径を','半分にすると','半径になる。','中心を通る','全ての直線は','円の対称の','軸である。'].map(x=>line(x));
 let result=batch.slice(0,4);
 for(let i=0;i<12;i++)result=cleanBlock(result,[...batch,...batch.slice(0,2),line('距離を直径と','alternate')]);
 assert.deepEqual(result,batch);
});
test('confirmed clean prefix replaces cross-column fragment',()=>{
 const a=line('円は平面上の','neiro na nmeihero euro no'),b=line('円は平面上のこの二。',a.raw+' kono niro.');
 assert.deepEqual(cleanBlock([b],[a]),[a]);
 assert.deepEqual(cleanBlock([a],[b]),[a]);
});
test('short heading is separate from two confirmed columns',()=>{
 const run=new Function('let headingRows=[],fixedLines=["x","y","z"].map(raw=>({raw})),leftBlock=[],partialColumn=false;function clearWindow(){nextColumn=[]}'+html.slice(html.indexOf('let nextColumn='),html.indexOf('function cleanBlock('))+';const show=s=>columnChange([...s].map(sana=>({known:3,ratio:1,line:{quality:1,sana}})));show("abcde");show("abcde");fixedLines=[..."abcde"].map(raw=>({raw}));show("fgchi");show("fgchi");return [headingRows.length,leftBlock.length]')();
 assert.deepEqual(run,[3,5]);
});
test('clean reread restores order and duplicate stops',()=>{
 const a=line('から円周までの','abcdefghijk'),b=line('距離は等しい。','lmnopqrstuvw'),c=line('この距離を半径と','wxyzabcdefg'),d=line('呼ぶ。','call.'),e=line('中心を通る','center here');
 const prior=[{ja:a.ja+'呼ぶ。意',raw:a.raw+' extra'},c,{ja:'呼ぶ。。',raw:'call..'},a,b];
 assert.deepEqual(cleanBlock(prior,[a,b,c,d,e]),[a,b,c,d,e]);
});
test('fill gap after returning from right without changing right block',()=>{
 const run=new Function(html.slice(html.indexOf('function edgePair('),html.indexOf('function keepConfirmed('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+`
 let headingRows=[],leftBlock=rows("abde"),fixedLines=rows("fgchi");
 function rows(s){return [...s].map(raw=>({raw,ja:raw}))}
 function clearWindow(){nextColumn=[]}
 const read=s=>columnChange(rows(s).map(line=>({line:{...line,sana:line.raw,quality:1},known:5,ratio:1})));
 read("abcde");read("abcde");appendColumn(rows("abcde"));
 read("fgchi");appendColumn(rows("fgchi"));
 return [leftBlock,fixedLines].map(b=>b.map(x=>x.raw).join(''));`);
 assert.deepEqual(run(),['abcde','fgchi']);
});
const located=(indices,layoutId=1,scale=1,dy=0)=>indices.map(i=>({raw:'line'+i,ja:['円は平面上の','図形である。中心','から円周までの','距離は等しい。','この距離を半径と','呼ぶ。','中心を通る','直線は円周と','二点で交わる。'][i],layoutId,box:{x:.1,y:i*.07*scale+dy,w:.6,h:.035*scale}}));
test('restore late lines without any textual overlap in a stable view',()=>{
 const a=cleanBlock(located([0,2,3,5,7]),located([1,4,6]));
 assert.deepEqual(a.map(x=>x.ja),located([0,1,2,3,4,5,6,7]).map(x=>x.ja));
});
test('recover late lines across zoom with two reliable anchors',()=>{
 const a=cleanBlock(located([0,2,3,5,7]),located([0,1,4,6,7,8],2,1.2,.1));
 assert.deepEqual(a.map(x=>x.ja),located([0,1,2,3,4,5,6,7,8]).map(x=>x.ja));
});
const collect=new Function('const rowBox=r=>r.line.cameraBox;'+html.slice(html.indexOf('function collectOverlay('),html.indexOf('function keepConfirmed('))+';return collectOverlay')();
const visible={text:'中心を通る',ratio:1,line:{sana:'nshichuro mu rutoase',quality:.95,cameraBox:box}};
test('visible translation survives a missing frame and camera motion',()=>{
 const h=[];
 assert.deepEqual(collect([visible,visible],h,'left').pending,[visible.text]);
 collect([],h,'left');
 assert.equal(collect([{...visible,line:{...visible.line,cameraBox:{...box,y:.55}}}],h,'left').confirmed.length,1);
 assert.equal(collect([visible],h,'right').confirmed.length,0);
});
test('partial, clipped and unknown text never auto-import',()=>{
 const h=[];
 for(let i=0;i<8;i++)assert.equal(collect([{...visible,ratio:.6},{...visible,clipped:true},{...visible,text:'［…］'}],h,'left').confirmed.length,0);
});
const unjoin=new Function(html.slice(html.indexOf('function removeJoined('),html.indexOf('function appendColumn('))+';return removeJoined')();
test('remove joined rows only when each side was independently read',()=>{
 const a=['距離は等しい。','この距離を半径と','二点で交わる。'].map(s=>line(s));
 const b=['半分にすると','半径になる。','軸である。'].map(s=>line(s));
 const joined=a.map((r,i)=>line(r.ja+b[i].ja));
 assert.deepEqual(unjoin([[...a,...joined],b]),[a,b]);
 assert.deepEqual(unjoin([joined,b]),[joined,b]);
});
const resolveVotes=new Function(html.slice(html.indexOf('function samePrint('),html.indexOf('function chooseReading('))+html.slice(html.indexOf('function resolveVariants('),html.indexOf('function cleanBlock('))+';return resolveVariants')();
test('same position alternative with stronger votes, preserve distinct positions and numbers',()=>{
 const a={ja:'中心を通る',n:5,layoutId:2,box},b={...a,ja:'中止を通る',n:2};
 assert.deepEqual(resolveVotes([a,b]),[a]);assert.deepEqual(resolveVotes([b,a]),[a]);
 assert.equal(resolveVotes([a,{...b,layoutId:3}]).length,2);
 assert.equal(resolveVotes([{...a,ja:'参照001'},{...b,ja:'参照002'}]).length,2);
});
const review=new Function('removeJoined',html.slice(html.indexOf('function reviewRows('),html.indexOf('function render(){'))+';return reviewRows')(unjoin);
test('preserve real headings and repeated column lines while removing early fragments',()=>{
 const body=line('この距離を半径と','kono rikyoro mu'),a=line('中心を通る'),h=line('円'),r=line('直線は円周と');
 assert.deepEqual(review([h,r,line('この','kono')],[body,a,r],[a]),[h,body,a,r,a]);
});
function spreadHarness(){
 return new Function('let headingRows=[],leftBlock=[],fixedLines=[];'+html.slice(html.indexOf('function edgePair('),html.indexOf('function keepConfirmed('))+html.slice(html.indexOf('function readingSimilarity('),html.indexOf('function readingScore('))+';return rows=>{saveSpread(rows,.5);return [leftBlock,fixedLines].map(b=>b.map(r=>r.ja))}')();
}
test('two-column capture preserves repeated phrase on both sides and within-column order',()=>{
 const feed=spreadHarness(),left=located([0,1,2,3,4,5,6,7,8]),right=located([0,1,2,3,4,5,6,7,8]);
 for(const r of left)r.box.w=.32;
 right.forEach((r,i)=>{r.box.x=.55;r.box.w=.32;r.ja=i===5?'中心を通る':'右'+i;r.raw=i===5?'line6':'right'+i});
 const rows=left.flatMap((r,i)=>[r,right[i]]);
 const expected=[left,right].map(g=>g.map(r=>r.ja));
 assert.deepEqual(feed(rows),expected);
 assert.deepEqual(feed([...rows].reverse()),expected);
});
test('right side can finish before left even if both share a line',()=>{
 const feed=spreadHarness(),a=located([6])[0];a.box.w=.25;
 const b={...a,box:{...a.box,x:.56}};
 assert.deepEqual(feed([b]),[[],[a.ja]]);
 assert.deepEqual(feed([a]),[[a.ja],[b.ja]]);
});
const memory=new Function(html.slice(html.indexOf('let spreadMemory='),html.indexOf('function twoColumns('))+';return {rememberDivider,trimFragments,saveSpreadRows}')();
test('a lost gutter does not collapse the same layout, but expires on a new view',()=>{
 assert.equal(memory.rememberDivider(1,.51),.51);
 assert.equal(memory.rememberDivider(1,null),.51);
 assert.equal(memory.rememberDivider(1,.3),.51);
 assert.equal(memory.rememberDivider(2,null),null);
});
test('restore two misplaced right rows between top and lower right rows without waiting for a reread',()=>{
 const a=located([0,1,2,3]),b=located([0,1,2,3]);
 a.forEach(r=>r.box.w=.3);b.forEach(r=>{r.box.x=.56;r.box.w=.37});
 const result=memory.saveSpreadRows([a[0]],.5,[a[0],a[1],b[1],b[2],a[2],a[3]],[b[0],b[3]]);
 assert.deepEqual(result,[a,b]);
});
test('remove verified clipped suffixes but preserve independent lines',()=>{
 const f=line('円の対称の','neiro no ushoitauro no'),s=line('対称の','ushoitauro no');
 assert.deepEqual(memory.trimFragments([s,f]),[f]);
 assert.equal(memory.trimFragments([{...s,layoutId:1,box},{...f,layoutId:1,box:{...box,y:.7}}]).length,2);
});
test('sparse side is re-read independently and its positions map to the full page',async()=>{
 const retry=new Function('const leftBlock=[],fixedLines=[],twoColumns=()=>.5,rowColumn=r=>r.line.column,selectOpticalRows=x=>x,quickPreview=s=>({text:s,known:8,ratio:1}),document={createElement:()=>({getContext:()=>({drawImage(){}})})};'+html.slice(html.indexOf('async function retrySparseSide('),html.indexOf('async function liveTick('))+';return retrySparseSide')();
 const lines=[0,0,0,0,1,1].map((column,i)=>({column,sana:'ok',quality:1,cameraBox:{x:.1+.5*column,y:.1*i,h:.04,w:.2}}));
 const result=await retry({width:800,height:400},lines,2,async c=>{
  assert.equal(c.width,400);return {lines:[{quality:.86,sana:'valid line',cameraBox:{x:.1,y:.8,h:.04,w:.6}}]};
 });
 assert.equal(result.length,7);assert.equal(result.at(-1).cameraBox.x,.55);
});
test('retry small print in an inset paragraph and map its boxes back',async()=>{
 const retry=new Function('const selectOpticalRows=x=>x,quickPreview=s=>({ratio:s==="?"?0:1}),document={createElement:()=>({getContext:()=>({drawImage(){}})})};'+html.slice(html.indexOf('async function retryFinePrint('),html.indexOf('async function liveTick('))+';return retryFinePrint')();
 const a=[0,1,2,3,4].map(i=>({sana:'?',quality:.85,cameraBox:{x:.13,y:.4+.04*i,w:.5,h:.035}}));
 const improved=await retry({width:350,height:370},a,0,async c=>{
 assert.ok(c.width<700&&c.height<250);return {lines:a.map(r=>({...r,sana:'word',quality:.96}))};
 });
 assert.equal(improved[0].sana,'word');assert.ok(improved[0].cameraBox.y>.4);
});
test('one missing row triggers an independent left-column pass',async()=>{
 const retry=new Function('const leftBlock=[],fixedLines=[],twoColumns=()=>.5,rowColumn=r=>r.line.column,selectOpticalRows=x=>x,quickPreview=s=>({text:s,known:8,ratio:1}),document={createElement:()=>({getContext:()=>({drawImage(){}})})};'+html.slice(html.indexOf('async function retrySparseSide('),html.indexOf('async function retryFinePrint('))+';return retrySparseSide')();
 const lines=[0,0,0,0,1,1,1,1,1].map((column,i)=>({column,sana:'ok',quality:1,cameraBox:{x:.1+.5*column,y:.1*i,h:.04,w:.2}}));
 const result=await retry({width:800,height:400},lines,2,async c=>({lines:[{quality:.96,sana:'recovered',cameraBox:{x:.1,y:.8,h:.04,w:.6}}]}));
 assert.equal(result.length,10);assert.equal(result.find(l=>l.sana==='recovered').column,0);
});
test('two recent strong observations can correct a stale one-letter error before stitching',()=>{
 const bad={box,raw:'kono rikyoro mu ikehanro to',ja:'この距離を半径戸',quality:.87};
 const good={box,raw:'kono rikyoro mu ikehanro te',ja:'この距離を半径と',quality:.97};
 let saved=[],frames=[];
 const add=(r,id=1)=>{frames.push([r]);frames=frames.slice(-12);const winner=pick(frames,box);if(winner)saved=cleanBlock(saved,[{...winner,layoutId:id,box}]);return saved.map(x=>x.ja)};
 for(let i=0;i<8;i++)add(bad);
 assert.deepEqual(add(good),[bad.ja]);assert.deepEqual(add(good),[good.ja]);
 for(let i=0;i<8;i++)assert.deepEqual(add(bad),[good.ja]);
});
test('never replace an independent line on the strength of spelling alone',()=>{
 const r={box,raw:'kono rikyoro mu ikehanro to',ja:'この距離を半径戸',layoutId:1};
 const q={...r,ja:'この距離を半径と',raw:'kono rikyoro mu ikehanro te',confidence:.98,streak:3,layoutId:2};
 assert.equal(cleanBlock([r],[q])[0].ja,r.ja);
});
const infer=new Function(html.slice(html.indexOf('function inferSpread('),html.indexOf('async function retrySparseSide('))+';return inferSpread')();
test('recover erased column labels and flag a joined first row but not a caption',()=>{
 const cells=[.3,.4,.5,.6].flatMap(y=>[.06,.55].map(x=>({column:0,cameraBox:{x,y,w:.38,h:.05}})));
 const joined={column:0,cameraBox:{x:.06,y:.2,w:.86,h:.05}};
 const caption={...joined,cameraBox:{...joined.cameraBox,y:.03}};
 const result=infer([caption,joined,...cells]);
 assert.equal(result[0].column,-1);assert.equal(result[1].joined,true);
 assert.deepEqual(result.slice(2).map(r=>r.column),[0,1,0,1,0,1,0,1]);
 assert.deepEqual(infer(cells.filter(r=>r.cameraBox.x<.5)),cells.filter(r=>r.cameraBox.x<.5));
});
test('drop misread joins only after both original lines appear',()=>{
 const a=line('葉の表面には'),b=line('と水が葉の');
 const joined=[line('葉の表面には戸水が葉の'),line('葉の表面会うはと水が葉の')];
 assert.deepEqual(unjoin([[...joined,a],[b]]),[[a],[b]]);
 assert.deepEqual(unjoin([[...joined,a],[]]),[[...joined,a],[]]);
 assert.deepEqual(review(joined,[a],[b]),[a,b]);
});
test('remove a short fragment only with matching original text',()=>{
 const full=line('広さが変わる。','sarohiro ga ruwakase.'),short=line('広さが','sarohiro ga');
 assert.deepEqual(review([],[],[short,full]),[full]);
});
