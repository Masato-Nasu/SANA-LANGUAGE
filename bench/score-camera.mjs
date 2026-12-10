// Ground truth is used for scoring only. OCR code does not load this file.
import fs from 'node:fs';
const [ref,...traces]=process.argv.slice(2),rows=JSON.parse(fs.readFileSync(ref,'utf8')).rows;
function ed(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q.push(Math.min(p[j]+1,q[j-1]+1,p[j-1]+Number(a[i-1]!==b[j-1])));p=q}return p[b.length]}
for(const trace of traces)for(const line of fs.readFileSync(trace,'utf8').trim().split('\n')){
 const p=JSON.parse(line),used=new Set();let errors=0,chars=0,matched=0;
 for(const row of rows){
  let best=-1,delta=.033;
  for(let i=0;i<p.lines.length;i++){if(used.has(i))continue;const d=Math.abs(p.lines[i].box.y+.012-row.y);if(d<delta){delta=d;best=i}}
  const text=best<0?'':p.lines[best].sana;if(best>=0){matched++;used.add(best)}
  errors+=ed(row.text,text);chars+=row.text.length;
 }
 console.log(JSON.stringify({engine:p.engine,errors,chars,matched,rows:rows.length,CER:errors/chars}));
}
