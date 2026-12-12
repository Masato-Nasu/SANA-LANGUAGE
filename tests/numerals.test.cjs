const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const numerals = require('../sana-numerals.js');

const read = name => readFileSync(path.join(__dirname, '..', name), 'utf8');

test('integer places, explicit exponent boundaries and very large values', () => {
  const cases = {
    '0': 'roze',
    '10': 'ju',
    '105': 'kuhya goi',
    '1000': 'nseni',
    '10000': 'nma',
    '100000010': 'take chihai take ju',
    '300000002': 'nsa take chihai take ni',
    '1000000000003': 'take chiii ni take nsa',
    '00012': 'roze roze roze chiii ni'
  };
  for (const [value, reading] of Object.entries(cases)) {
    assert.equal(numerals.pronounceNumber(value), reading);
  }
  assert.equal(numerals.pronounceNumber('1' + '0'.repeat(400)), 'take nyo roze roze take');
});

test('decimals, signed zero, grouping and fullwidth digits', () => {
  assert.equal(numerals.pronounceNumber('−0.050'), 'fui roze ntea roze goi roze');
  assert.equal(numerals.pronounceNumber('＋１，０００．０６'), 'iseo nseni ntea roze kuroi');
  assert.equal(numerals.pronounceNumber('1,23'), null);
  assert.equal(numerals.pronounceNumber('2.3.4'), null);
});

test('calendar and clock fields', () => {
  assert.equal(numerals.pronounceDate('2026-11-30'), 'ni nseni ni ju kuroi nne ju chiii kitsu nsa ju chini');
  assert.equal(numerals.pronounceDate('2000/02/29'), numerals.pronounceDate('２０００年２月２９日'));
  assert.ok(numerals.pronounceDate('2000/02/29'));
  for (const date of ['1900-02-29', '2026-04-31', '0000-01-01', '2026-01/01']) {
    assert.equal(numerals.pronounceDate(date), null);
  }
  assert.equal(numerals.pronounceTime('09:05'), 'kyue ji goi nbua');
  assert.equal(numerals.pronounceTime('０９：０５：００'), numerals.pronounceTime('9時5分0秒'));
  assert.equal(numerals.pronounceTime('24:00'), null);
  assert.equal(numerals.pronounceTime('09:60'), null);
  assert.equal(numerals.pronounceTime('09:59:60'), null);
});

test('identifiers and pronunciation within text', () => {
  assert.equal(numerals.pronounceIdentifier('AB-００１２'), 'AB- roze roze chiii ni');
  assert.equal(numerals.pronounceIdentifier('123'), 'chiii ni nsa');
  assert.equal(numerals.pronounceIdentifier(' AB  10 '), ' AB  chiii roze ');
  assert.equal(numerals.pronounceText('型番AB-0012、温度−0.050度'), '型番AB- roze roze chiii ni、温度fui roze ntea roze goi roze度');
  assert.equal(numerals.pronounceText('開始09:05。 版v1.2.3'), '開始kyue ji goi nbua。 版v chiii . ni . nsa');
  assert.equal(numerals.pronounceText('jpx-7d04-31 neko2ro 10', { sana: true }), 'jpx-7d04-31 neko2ro ju');
  assert.equal(numerals.pronounceText('−0 lit-2e 050', { sana: true }), 'fui roze ntea roze goi roze');
  assert.equal(numerals.pronounceText('１ lit-2c ０００ lit-2e ０', { sana: true }), 'nseni ntea roze');
});

function loadEngine() {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        value: '', style: {}, dataset: {}, addEventListener() {},
        classList: { toggle() {} }
      });
    }
    return elements.get(id);
  }
  const browser = vm.createContext({
    console, setTimeout,
    document: { querySelector: element },
    window: { addEventListener() {} },
    localStorage: { getItem() { return null; } }
  });
  vm.runInContext(read('sana-numerals.js'), browser, { filename: 'sana-numerals.js' });
  const app = read('index.html').match(/<script>\s*("use strict";[\s\S]*?)<\/script>/)[1];
  vm.runInContext(app, browser, { filename: 'index.html' });
  return source => vm.runInContext(source, browser);
}

test('existing dictionary forms, derived numerals and distinct spoken forms', () => {
  const run = loadEngine();
  const entries = JSON.parse(run('JSON.stringify(DICT.map(e => [e.root, e.ja]))'));
  const roots = new Map(entries);
  for (const [digit, ja] of ['ゼロ', '一', '二', '三', '四', '五', null, '七', '八', null].entries()) {
    assert.equal(roots.get(numerals.digits[digit]), ja ?? undefined);
  }
  for (const root of ['nse2', 'nseni']) assert.equal(roots.has(root), false);
  assert.equal(run('stem("ろく", used)'), 'kuroi');
  assert.equal(run('stem("きゅう", used)'), 'kyue');
  assert.equal(run('stem("せん", used)'), 'nse2');
  const spoken = [...numerals.digits, 'ju', 'kuhya', 'nseni', 'nma', 'take', 'fui', 'iseo', 'ntea', 'nne', 'kitsu', 'chini', 'ji', 'nbua', 'ubyo'];
  assert.equal(new Set(spoken).size, spoken.length);
  for (const [root, ja] of Object.entries({
    ju: '十', kuhya: '百', nma: '万', take: '桁', fui: '負', iseo: '正', ntea: '点',
    nne: '年', kitsu: '月', chini: '日', ji: '時', nbua: '分', ubyo: '秒'
  })) assert.equal(roots.get(root), ja);
});

test('existing translation round trips, literal isolation and all ten 6SEG glyphs', () => {
  const run = loadEngine();
  for (const input of [
    '猫が食べなかった。', 'こんにちは。', '私は表情を見ました。', 'AB-0012', 'v1.2.3',
    '会議は09:05です。', '１２,３４５.０６０', '−0.050', '2026年11月30日',
    '2026-11-30', '００１２', '1000000000003'
  ]) {
    assert.equal(run(`reverseTranslate(chunksToSana(translate(${JSON.stringify(input)}))).map(c => c.j).join("")`), input);
  }
  assert.equal(run('validateLiteralDecodeIsolation().failures.length'), 0);
  assert.equal(run('SanaNumerals.pronounceNumber("1000")'), 'nseni');
  assert.deepEqual(JSON.parse(run('JSON.stringify(Array.from("0123456789", segMaskOf))')),
    [7, 12, 45, 53, 31, 51, 60, 13, 63, 15]);
});

test('PWA precaches the numerals module and uses the same launch revision as the manifest', async () => {
  const handlers = {};
  const cached = new Map();
  const origin = 'https://sana.example';
  const scope = origin + '/';
  let online = true;
  const cache = { put: async (url, value) => cached.set(url, value),
                  match: async url => cached.get(url) };
  const worker = {
    URL, Request, Response,
    fetch: async request => {
      if (!online) throw Error('offline');
      const route = new URL(request.url).pathname;
      const file = route.endsWith('/') ? route + 'index.html' : route;
      return new Response(read(file.slice(1)), {
        headers: { 'Content-Type': file.endsWith('index.html') ? 'text/html' : 'text/plain' }
      });
    },
    caches: { open: async () => cache },
    self: {
      registration: { scope },
      skipWaiting() {},
      addEventListener(name, handler) { handlers[name] = handler; }
    }
  };
  vm.runInNewContext(read('sw.js'), worker);
  let result;
  handlers.install({ waitUntil(promise) { result = promise; } });
  await result;
  assert.ok(cached.has(scope + 'sana-numerals.js'));
  online = false;
  const respondWith = promise => { result = promise; };
  const fetchRoute = (path, mode) => {
    handlers.fetch({ request: { url: scope + path, mode, headers: new Headers(), method: 'GET' }, respondWith });
    return result;
  };
  assert.equal(await (await fetchRoute('', 'navigate')).text(), read('index.html'));
  assert.equal(await (await fetchRoute('sana-numerals.js', 'cors')).text(), read('sana-numerals.js'));
  const html = read('index.html');
  const version = html.match(/sw\.js\?v=([^"]+)/)[1];
  assert.ok(html.includes('src="./sana-numerals.js"'));
  assert.equal(new URL(JSON.parse(read('manifest.webmanifest')).start_url, scope).searchParams.get('build'), version);
});
