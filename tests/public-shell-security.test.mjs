import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const origin='https://example.test',scope=origin+'/';
function setup(){
 const handlers={},stores=new Map([['sana-language-old',new Map([['old','old']])],['unrelated',new Map()]]);
 let online=true,failAt='',skip=0,claimed=0;
 const fetches=[];
 const caches={open:async n=>{
  if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);
  return {put:async(k,v)=>m.set(k,v),match:async k=>m.get(k)?.clone()};
 },keys:async()=>[...stores.keys()],delete:async k=>stores.delete(k)};
 const self={registration:{scope},addEventListener:(n,f)=>handlers[n]=f,skipWaiting:async()=>{skip++},clients:{claim:async()=>{claimed++}}};
 const fetch=async request=>{
  fetches.push(request);if(!online||request.url===failAt)throw Error('offline');
  const html=request.url===scope||request.url===scope+'lens/';
  return new Response(html?(request.url===scope?'root':'lens'):'asset',{headers:{'content-type':html?'text/html':'text/plain'}});
 };
 vm.runInNewContext(source,{self,caches,fetch,URL,Request,Response,Map,Set,Error});
 const run=name=>{let p;handlers[name]({waitUntil:x=>p=x});return p};
 function handle(path,mode='cors',method='GET',headers=new Headers()){
  let result;handlers.fetch({request:{url:new URL(path,scope).href,mode,method,headers},respondWith:p=>result=p});return result;
 }
 return {stores,fetches,run,handle,offline(){online=false},fail(path){failAt=new URL(path,scope).href},counts:()=>[skip,claimed]};
}
test('failed installation preserves old cache and does not activate',async()=>{
 const h=setup();h.fail('lens/');await assert.rejects(h.run('install'));
 assert.ok(h.stores.has('sana-language-old'));assert.deepEqual(h.counts(),[0,0]);
});
test('only public app assets are precached, unrelated cache preserved',async()=>{
 const h=setup();await h.run('install');await h.run('activate');
 assert.deepEqual(h.counts(),[1,1]);assert.ok(h.stores.has('unrelated'));assert.ok(!h.stores.has('sana-language-old'));
 const current=[...h.stores].find(([n])=>n.startsWith('sana-language-'))[1];
 assert.equal(current.size,10);
 for(const req of h.fetches){assert.equal(req.redirect,'error');assert.equal(req.credentials,'omit');assert.equal(req.referrerPolicy,'no-referrer')}
 for(const path of ['api/private','random.js','lens/unlisted','sana-numerals.js?v=unexpected','https://other.test/file']){
  assert.equal(h.handle(path),undefined);assert.equal(h.handle(path,'navigate'),undefined);
 }
 assert.equal(h.handle('/','navigate','GET',new Headers({Authorization:'fixture'})),undefined);
 assert.equal(h.handle('sana-numerals.js','cors','GET',new Headers({Authorization:'fixture'})),undefined);
 assert.equal(h.handle('sana-numerals.js','cors','POST'),undefined);
 assert.equal(await (await h.handle('sana-numerals.js')).text(),'asset');
 await h.handle('/?fresh=1','navigate');assert.equal(current.size,10);
 h.offline();
 for(const [path,body] of [['/','root'],['index.html?x=1','root'],['lens/','lens'],['lens/index.html?x=1','lens']]){
  assert.equal(await (await h.handle(path,'navigate')).text(),body);
 }
 const redirect=await h.handle('lens?x=1','navigate');assert.equal(redirect.status,302);assert.equal(redirect.headers.get('location'),scope+'lens/?x=1');
});
