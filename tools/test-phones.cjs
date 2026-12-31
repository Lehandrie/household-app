// Two pretend phones, one pretend GitHub. Nothing leaves this computer.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), assert = require('assert');
const M = require('../merge.js'), root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
let siteDown = false;
const site = http.createServer((q, r) => { if (siteDown) return q.socket.destroy(); let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
const files = {}, blobs = {}, stats = { puts: 0, conflicts: 0, lost: 0 }; let isPrivate = true, flaky = false, revoked = false;
const pages = [], wait = ms => new Promise(r => setTimeout(r, ms)), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-github-api-version, accept, content-type', 'access-control-allow-methods': 'GET, PUT' };
async function github(q, res) {
  const chunks = []; for await (const c of q) chunks.push(c);
  const p = q.url.split('?')[0].replace('/repos/me/household-data', ''), send = (status, b) => { res.writeHead(status, { ...cors, 'content-type': 'application/json' }); res.end(status === 204 ? '' : typeof b === 'string' ? b : JSON.stringify(b)); };
  if (q.method === 'OPTIONS') return send(204, '');
  await wait(Math.random() * 60);
  if (revoked) return send(401, {});
  assert.equal(q.headers.authorization, 'Bearer github_pat_test');
  if (p === '') return send(200, { private: isPrivate });
  if (p === '/contents/data') return Object.keys(files).length ? send(200, Object.entries(files).map(([name, sha]) => ({ name, sha }))) : send(404, {});
  if (p.startsWith('/git/blobs/')) return send(200, blobs[p.slice(11)]);
  if (q.method === 'PUT') {
    const name = p.split('/').pop(), b = JSON.parse(Buffer.concat(chunks)), text = Buffer.from(b.content, 'base64').toString();
    if ((files[name] || undefined) !== b.sha) { stats.conflicts++; return send(b.sha ? 409 : 422, {}); }
    const sha = crypto.createHash('sha1').update(text).digest('hex'); blobs[sha] = text; files[name] = sha; stats.puts++;
    if (flaky && Math.random() < .25) { stats.lost++; return q.socket.destroy(); } // saved, but the reply never arrives
    return send(200, { content: { sha } });
  }
  send(404, {});
}
(async () => {
  await new Promise(r => site.listen(0, r)); const url = `http://localhost:${site.address().port}/`;
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fakegh-'));
  require('child_process').execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=api.github.com', '-keyout', tmp + '/k', '-out', tmp + '/c'], { stdio: 'ignore' });
  const api = require('https').createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, github); await new Promise(r => api.listen(0, '127.0.0.1', r)); fs.rmSync(tmp, { recursive: true });
  // The browsers may only go through this gate, which reaches the pretend GitHub and nothing else.
  let through = 0;
  const gate = http.createServer((q, r) => { if (!q.url.startsWith(url)) { r.writeHead(403); return r.end(); } q.url = q.url.slice(url.length - 1); site.emit('request', q, r); }).on('connect', (q, sock) => {
    sock.on('error', () => {});
    if (q.url !== 'api.github.com:443') return sock.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    through++; const up = require('net').connect(api.address().port, '127.0.0.1', () => { sock.write('HTTP/1.1 200 OK\r\n\r\n'); up.pipe(sock); sock.pipe(up); }); up.on('error', () => sock.destroy()); sock.on('close', () => up.destroy()); up.on('close', () => sock.destroy());
  });
  await new Promise(r => gate.listen(0, '127.0.0.1', r));
  const br = await chromium.launch({ proxy: { server: `http://127.0.0.1:${gate.address().port}` } }), errors = [];
  const phone = async () => { const c = await br.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } }); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); pages.push(p); await p.goto(url); return p; };
  const connect = async (p, key = 'github_pat_test') => { if (!await p.locator('[data-setup]').count()) await p.click('[data-act=setup]'); await p.fill('#s-owner', 'me'); await p.fill('#s-key', key); await p.click('[data-setup] .btn'); };
  const sync = p => p.evaluate(() => Sync.now().then(() => Sync.state)), ok = m => console.log('  ok  ' + m);
  const settled = async () => { for (let i = 0; i < 12; i++) for (const p of [a, b]) await sync(p); };
  const docs = p => p.evaluate(() => Object.fromEntries(Store.shards().map(s => [s, Merge.text(Store.doc(s))])));
  const a = await phone(), b = await phone();
  await connect(a, 'ghp_wrongkind'); await a.waitForFunction(() => document.querySelector('.err').textContent.includes('right kind')); ok('wrong kind of key refused');
  isPrivate = false; await connect(a); await a.waitForFunction(() => document.querySelector('.err').textContent.includes('public')); ok('public data repository refused'); isPrivate = true;
  await connect(a); await a.waitForSelector('[data-settings]'); await a.fill('#f-p1', 'Sam'); await a.fill('#f-p2', 'Alex'); await a.click('[data-settings] .btn:not(.alt)');
  assert.equal(await sync(a), 'ok'); await connect(b); await b.waitForSelector('[data-settings]'); assert.equal(await b.inputValue('#f-p2'), 'Alex'); await b.click('[data-act=close]'); ok('second phone picks up what the first one saved');

  // The same items edited on both phones at once, through the real screens.
  await a.fill('#q-todo', 'Fix the tap'); await a.press('#q-todo', 'Enter'); await a.evaluate(() => { Store.add('note', { title: 'List', body: 'one\ntwo\nthree' }, 'note-n'); Store.add('cat', { title: 'Groceries', amount: 5000, n: 0 }, 'cat-g'); Store.add('bill', { title: 'Fibre', amount: 899, day: 1, freq: 'monthly', from: '2020-01' }, 'bill-f'); Store.add('recipe', { title: 'Chilli', ingredients: 'beans\nonion' }, 'recipe-c'); });
  await settled();
  await a.click('text=Fix the tap'); await b.click('text=Fix the tap'); await a.fill('#f-title', 'Fix the kitchen tap'); await b.fill('#f-due', '2027-03-01');
  await Promise.all([a, b].map(p => p.click('[data-form] .btn:not(.alt)')));
  await a.evaluate(() => Store.set('note-n', { body: 'zero\none\ntwo\nthree' })); await b.evaluate(() => Store.set('note-n', { body: 'one\ntwo\nthree\nfour' }));
  await Promise.all([a, b].map(p => p.evaluate(() => { const T = D.today(); Store.add('meal', { recipe: 'recipe-c', text: '', shopped: '' }, `meal-${T}`); })));
  await Promise.all([a, b].map(async p => { await p.click('nav [data-id=food]'); await p.click('[data-act=shopweek]'); await p.click('nav [data-id=money]'); await p.click('.seg [data-id=bills]'); await p.click('[role=checkbox]'); }));
  await settled();
  const facts = p => p.evaluate(() => ({ todo: Store.all('todo').map(t => [t.title, t.due]), note: Store.get('note-n').body, shop: Store.all('shop').map(x => x.title).sort(), paid: Store.all('pay').map(x => x.paid) }));
  assert.deepEqual(await facts(a), { todo: [['Fix the kitchen tap', '2027-03-01']], note: 'zero\none\ntwo\nthree\nfour', shop: ['beans', 'onion'], paid: [true] }); assert.deepEqual(await facts(b), await facts(a)); ok('both edits to one to-do, one note, one bill and one shopping list survive');

  // A form left open while the other phone changes the same item.
  await a.click('nav [data-id=today]'); await a.click('text=Fix the kitchen tap'); await b.evaluate(() => Store.set(Store.all('todo')[0].id, { who: 'Alex' })); await settled();
  await a.fill('#f-title', 'Fix tap'); await a.click('[data-form] .btn:not(.alt)'); await settled();
  assert.deepEqual(await b.evaluate(() => { const t = Store.all('todo')[0]; return [t.title, t.who]; }), ['Fix tap', 'Alex']); ok('saving an open form keeps the other phone\'s change');

  // Pasting a list, on both phones, twice.
  const list = 'Water, 500, 5\nCover, 350.50, 1, debit order\nLast day, 1 250, 31';
  for (const p of [a, b, a]) { await p.click('nav [data-id=money]'); await p.click('.seg [data-id=bills]'); await p.click('[data-act=paste]'); await p.fill('#f-list', 'Broken line'); await p.click('[data-paste] .btn'); await p.waitForSelector('text=Nothing was added yet'); await p.fill('#f-list', list); await p.click('[data-paste] .btn'); await p.waitForFunction(() => !document.querySelector('#sheet').open); }
  await settled();
  for (const p of [a, b]) { assert.deepEqual(await p.evaluate(() => Store.all('bill').filter(x => x.id !== 'bill-f').map(x => [x.title, x.amount, x.day, x.auto]).sort()), [['Cover', 350.5, 1, true], ['Last day', 1250, 31, false], ['Water', 500, 5, false]]);
    assert.equal(await p.evaluate(() => { const T = D.today(), y = T.slice(0, 7); return [-1, 0, 1].flatMap(n => billsAll(D.month(y, n), T)).length; function billsAll(m, T) { return Store.all('bill').filter(b => b.id !== 'bill-f' && m >= b.from && D.day(m, b.day) < T); } }), 0); await p.click('nav [data-id=today]'); }
  ok('a pasted list of bills is added once, with nothing shown as late');

  // Offline: reopen with no site and no GitHub, make changes, close, reopen, then reconnect.
  await a.evaluate(() => navigator.serviceWorker.ready); siteDown = true; await a.context().setOffline(true); await a.reload(); await a.waitForSelector('#q-todo');
  await a.fill('#q-todo', 'Added offline'); await a.press('#q-todo', 'Enter'); await a.evaluate(() => Store.persist()); await a.reload(); await a.waitForSelector('text=Added offline');
  assert.equal(await a.evaluate(() => document.fonts.ready.then(() => document.fonts.check('20px Caprasimo'))), true);
  assert.equal(await sync(a), 'offline'); await b.evaluate(() => Store.add('todo', { title: 'Added on B meanwhile', due: '' })); await sync(b);
  siteDown = false; await a.context().setOffline(false); await settled();
  for (const p of [a, b]) assert.deepEqual((await facts(p)).todo.map(t => t[0]).sort(), ['Added offline', 'Added on B meanwhile', 'Fix tap']); ok('opens offline, keeps offline changes after closing, then syncs both ways');

  // Many quick edits on both phones while replies go missing.
  flaky = true;
  await Promise.all([[a, 'a'], [b, 'b']].map(([p, n]) => p.evaluate(async n => { for (let i = 0; i < 60; i++) { Store.add('spend', { amount: i + 1, cat: 'cat-g', note: n + i, date: D.today() }, null); if (i % 3 === 0) Store.set('note-n', { body: `${n}${i}\n` + Store.get('note-n').body }); if (i % 4 === 0) Sync.now(); await new Promise(r => setTimeout(r, Math.random() * 40)); } }, n)));
  flaky = false; await settled();
  assert.deepEqual(await docs(a), await docs(b));
  const notes = await a.evaluate(() => Store.all('spend').map(x => x.note)); assert.equal(new Set(notes).size, 120); assert.equal(notes.length, 120);
  const body = (await facts(a)).note.split('\n'); for (const n of ['a', 'b']) for (let i = 0; i < 60; i += 3) assert.equal(body.filter(l => l === n + i).length, 1, n + i);
  for (const [n, sha] of Object.entries(files)) assert.equal(blobs[sha], (await docs(a))[n.slice(0, -5)]);
  ok(`120 spends and 40 note lines from two phones at once: none lost, none doubled (${stats.conflicts} clashes, ${stats.lost} lost replies)`);

  revoked = true; await a.evaluate(() => Store.add('todo', { title: 'While key expired', due: '' })); assert.equal(await sync(a), 'key'); await a.waitForSelector('text=may have expired'); revoked = false; assert.equal(await sync(a), 'ok'); ok('expired key is explained and nothing is lost');
  await a.evaluate(() => Store.add('todo', { title: '<img src=x onerror=alert(1)>', due: '' })); await a.click('nav [data-id=today]'); assert.equal(await a.locator('main img').count(), 0); ok('typed text can\'t run as code');
  await a.click('[data-act=settings]'); await a.click('[data-act=forget]'); await a.click('[data-act=forgetyes]'); await a.waitForSelector('text=Welcome home'); assert.equal(await a.evaluate(() => Store.shards().length + (Store.conn ? 1 : 0)), 0); ok('a phone can be wiped');
  assert(through > 0); assert.deepEqual(errors, []); await br.close(); site.close(); api.close(); console.log('all passed'); process.exit(0);
})().catch(async e => { console.error('FAILED', e); for (const p of pages) console.error(await p.locator('.err').allTextContents().catch(String)); process.exit(1); });
