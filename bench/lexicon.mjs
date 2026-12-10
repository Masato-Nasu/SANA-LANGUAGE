// Execute the official dictionary and grammar, with inert DOM event hooks only.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';
const input=process.argv[2];if(!input)throw Error('Usage: node lexicon.mjs OFFICIAL_INDEX');
const html=fs.readFileSync(input,'utf8'),script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].split('/* ================= INIT — SAFE ================= */')[0];
const node={addEventListener(){},classList:{add(){},remove(){},toggle(){}},value:'',style:{}};
const c=vm.createContext({console,document:{querySelector:()=>node,getElementById:()=>node},window:{addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},setTimeout(){}});
vm.runInContext(fs.readFileSync(path.join(path.dirname(input),'sana-numerals.js'),'utf8'),c);
vm.runInContext(script,c);
const lex=process.argv[3]==='--sentences'?vm.runInContext('['+['今日は晴れです。','私は本を読みます。','明日の朝、駅まで歩きます。','水を飲みたいです。','小さな鳥が木の上にいる。','月は夜空に見えます。','赤い花が庭に咲きます。','三人で食事をしました。','新しい道具を作ります。','この時計は動かない。','窓から風が入ります。','私は音楽が好きです。','昨日の雨で道が濡れている。','机の上に紙を置いた。','本の中に絵がある。','彼は遠くの町へ行った。','山の向こうに海が見える。','春になると木は芽を出す。','ここで少し休みましょう。','この箱を開けてください。'].map(x=>'chunksToSana(translate('+JSON.stringify(x)+'))').join(',')+']',c):vm.runInContext('({current:getEncoderTokenInventory()})',c);
console.log(JSON.stringify(lex));
