import fs from 'node:fs';
import vm from 'node:vm';
export function alphabet(path){
 const html=fs.readFileSync(path,'utf8');
 const start=html.indexOf('const G_SEG='),end=html.indexOf('function glyphSVG',start);
 if(start<0||end<0)throw Error('Missing official alphabet');
 return vm.runInNewContext(html.slice(start,end)+';({paths:G_ORDER.map(k=>G_SEG[k]), masks:Object.fromEntries(Object.entries(SANA_FONT).map(([c,s])=>[c,s.reduce((m,k)=>m|(1<<G_ORDER.indexOf(k)),0)])),version:SEG_ALPHABET_VERSION})');
}
if(process.argv[1]&&process.argv[1].endsWith('alphabet.mjs')&&process.argv[2])console.log(JSON.stringify(alphabet(process.argv[2])));
