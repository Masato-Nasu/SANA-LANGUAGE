import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../lens/index.html',import.meta.url),'utf8');
const stop=html.split('\n').find(s=>s.startsWith('function stop(){'));
const start=html.split('\n').find(s=>s.startsWith('$("camera").onclick='));
assert.ok(stop&&start);
function setup(){
 const els=new Map(),calls=[],plays=[];
 const $=id=>{if(!els.has(id))els.set(id,{});return els.get(id)};
 const video={srcObject:null,play:()=>new Promise((resolve,reject)=>plays.push({resolve,reject}))};
 const document={hidden:false};
 const navigator={mediaDevices:{getUserMedia:()=>new Promise((resolve,reject)=>calls.push({resolve,reject}))}};
 const sandbox={$,document,navigator,video,buttons(){},endLive(){},clearLiveOutput(){},showSource(){sandbox.shows++},status(){},render(){},startLive(){},japanese:'',shows:0,engine:true,stream:null,hasStill:false,liveRunning:false,cameraPending:false,cameraEpoch:0};
 vm.createContext(sandbox);vm.runInContext(stop+'\n'+start,sandbox);
 const makeStream=()=>{const track={stops:0,stop(){this.stops++},getCapabilities(){return {}}};return {track,getTracks:()=>[track],getVideoTracks:()=>[track]}};
 return {sandbox,$,document,calls,plays,video,makeStream};
}
test('camera permission completing after stop releases late stream',async()=>{
 const h=setup();const p=h.$('camera').onclick();h.sandbox.stop();
 const s=h.makeStream();h.calls[0].resolve(s);await p;
 assert.equal(s.track.stops,1);assert.equal(h.video.srcObject,null);assert.equal(h.sandbox.shows,0);
});
test('stale camera permission cannot replace a newer active request',async()=>{
 const h=setup();const p=h.$('camera').onclick();h.sandbox.stop();const q=h.$('camera').onclick();
 const old=h.makeStream();h.calls[0].resolve(old);await p;
 assert.equal(old.track.stops,1);assert.equal(h.$('camera').disabled,true);
 const s=h.makeStream();h.calls[1].resolve(s);await new Promise(setImmediate);assert.equal(h.plays.length,1);h.plays[0].resolve();await q;
 assert.equal(h.video.srcObject,s);assert.equal(h.sandbox.shows,1);assert.equal(s.track.stops,0);
});
test('stopping during video.play prevents stale UI restart',async()=>{
 const h=setup();const p=h.$('camera').onclick();const s=h.makeStream();
 h.calls[0].resolve(s);await new Promise(setImmediate);assert.equal(h.plays.length,1);h.sandbox.stop();h.plays[0].resolve();await p;
 assert.equal(s.track.stops,1);assert.equal(h.video.srcObject,null);assert.equal(h.sandbox.shows,0);
});
test('hidden document does not retain a late camera stream',async()=>{
 const h=setup();const p=h.$('camera').onclick();h.document.hidden=true;
 const s=h.makeStream();h.calls[0].resolve(s);await p;
 assert.equal(s.track.stops,1);assert.equal(h.video.srcObject,null);assert.equal(h.sandbox.shows,0);
});
test('OpenAI BYOK request rejects redirects and omits cache and ambient credentials',()=>{
 const api=html.split('\n').find(s=>s.includes('fetch("https://api.openai.com/v1/chat/completions"'));
 assert.ok(api);assert.match(api,/method:"POST",redirect:"error",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"/);
 assert.match(html,/sw\.js\?v=lens-r30-lab14-secure1/);
 assert.match(readFileSync(new URL('../sw.js',import.meta.url),'utf8'),/lens-r30-lab14-secure1/);
});

test('LAB14 camera toggle releases an active stream',async()=>{
 const h=setup();const p=h.$('camera').onclick();const s=h.makeStream();
 h.calls[0].resolve(s);await new Promise(setImmediate);h.plays[0].resolve();await p;
 assert.equal(h.video.srcObject,s);await h.$('camera').onclick();
 assert.equal(s.track.stops,1);assert.equal(h.video.srcObject,null);assert.equal(h.calls.length,1);
});
