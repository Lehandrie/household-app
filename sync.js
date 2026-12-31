// Talks to the private GitHub repository. Each save names the exact version it replaces;
// if the other phone saved first GitHub refuses, and we fetch, merge and try again.
const Sync = (() => {
  const API = 'https://api.github.com';
  let running = null, again = false, timer = 0, state = 'idle', message = '';
  const watchers = [];
  const clone = x => JSON.parse(JSON.stringify(x));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  class Problem extends Error { constructor(kind, msg) { super(msg); this.kind = kind; } }

  async function call(conn, path, opt = {}) {
    let r;
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), opt.slow ? 90000 : 25000);
    try {
      r = await fetch(`${API}/repos/${encodeURIComponent(conn.owner)}/${encodeURIComponent(conn.repo)}${path}`, {
        cache: 'no-store', credentials: 'omit', signal: stop.signal, ...opt,
        headers: { Accept: opt.accept || 'application/vnd.github+json', Authorization: `Bearer ${conn.key}`, 'X-GitHub-Api-Version': '2022-11-28' },
      });
      if (r.status === 401) throw new Problem('key', 'GitHub no longer accepts this phone\'s key. It may have expired. Make a new one and enter it in Settings.');
      if (r.status === 429 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after'))))
        throw new Problem('later', 'GitHub asked us to slow down. The app will try again shortly.');
      if (r.status === 403) throw new Problem('key', 'This key isn\'t allowed to do that. It needs "Contents: Read and write" for the private data repository.');
      if (r.status >= 500) throw new Problem('later', 'GitHub is having trouble. The app will try again shortly.');
      return { status: r.status, body: r.status === 404 || r.status === 409 || r.status === 422 ? null : opt.bytes ? await r.arrayBuffer() : opt.accept ? await r.text() : await r.json() };
    } catch (e) {
      if (e instanceof Problem) throw e;
      throw new Problem('offline', 'No connection. Changes are safe on this phone and will sync later.');
    } finally { clearTimeout(t); }
  }

  async function check(conn) {
    if (!/^github_pat_\w+$/.test(conn.key)) throw new Problem('key', 'That doesn\'t look like the right kind of key. It should start with github_pat_');
    const r = await call(conn, '');
    if (r.status === 404 || !r.body) throw new Problem('key', 'Couldn\'t find that repository with this key. Check the names, and that the key was given access to it.');
    if (r.body.private !== true) throw new Problem('key', 'That repository is public, so the app won\'t use it. Your data must go in a private one.');
  }

  async function list(conn) {
    const r = await call(conn, '/contents/data');
    if (r.status === 404) { await check(conn); return {}; }
    return Object.fromEntries(r.body.filter(f => /^(main|spend-\d{4}-\d\d)\.json$/.test(f.name)).map(f => [f.name.slice(0, -5), f.sha]));
  }
  async function fetchDoc(conn, sha) {
    const r = await call(conn, `/git/blobs/${sha}`, { accept: 'application/vnd.github.raw+json' });
    let d; try { d = JSON.parse(r.body); } catch { /* handled below */ }
    if (d?.format !== 1 || typeof d.records !== 'object') throw new Problem('data', 'The saved data on GitHub couldn\'t be read, so nothing was changed. This phone\'s copy is safe.');
    return d;
  }
  function b64(s) {
    const bytes = typeof s === 'string' ? new TextEncoder().encode(s) : new Uint8Array(s); let out = '';
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(out);
  }

  // Returns false if the other phone got in first.
  async function one(conn, s, sha) {
    const theirs = sha === Store.sha(s) ? Store.base(s) : sha ? await fetchDoc(conn, sha) : Merge.empty();
    if (Store.conn !== conn) return true; // disconnected meanwhile
    // From here to adopt() nothing awaits, so no tap can slip in between.
    const merged = Merge.merge(Store.base(s), Store.doc(s), theirs, Store.stamp);
    const sent = clone(merged);
    Store.adopt(s, merged, clone(theirs), sha);
    if (Merge.text(sent) === Merge.text(theirs)) return true;
    const r = await call(conn, `/contents/data/${s}.json`, { method: 'PUT', body: JSON.stringify({ message: 'Update', content: b64(Merge.text(sent)), ...(sha && { sha }) }) });
    if (Store.conn !== conn) return true;
    if (r.status === 409 || r.status === 422) return false;
    if (r.status === 404) throw new Problem('key', 'This key can\'t save to the private repository. It needs "Contents: Read and write".');
    Store.agreed(s, sent, r.body.content.sha);
    return true;
  }

  const at = path => '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  // Slip photos never change once saved, so they only need adding.
  async function sendPhotos(conn) {
    for (const path of Store.photoPaths()) {
      const bytes = await Store.photo(path); if (!bytes || Store.conn !== conn) continue;
      const r = await call(conn, at(path), { method: 'PUT', slow: true, body: JSON.stringify({ message: 'Add slip', content: b64(bytes) }) });
      if (r.status === 409) return false;
      if (r.status === 404) throw new Problem('key', 'This key can\'t save to the private repository. It needs "Contents: Read and write".');
      await Store.dropPhoto(path); // saved now, or (422) already saved earlier when the reply went missing
    }
    return true;
  }
  async function getPhoto(path) {
    const mine = await Store.photo(path); if (mine) return mine;
    if (!Store.conn) return null;
    return (await call(Store.conn, at(path), { accept: 'application/vnd.github.raw+json', bytes: true, slow: true })).body;
  }

  async function run() {
    const conn = Store.conn;
    for (let n = 0; n < 8; n++) {
      const remote = await list(conn);
      let clean = true;
      for (const s of new Set([...Object.keys(remote), ...Store.shards()])) {
        if (Store.conn !== conn) return;
        if (!await one(conn, s, remote[s])) { clean = false; break; }
      }
      if (clean && await sendPhotos(conn)) return;
      await wait(150 * 2 ** n * (0.5 + Math.random()));
    }
    throw new Problem('later', 'The other phone is busy saving. The app will try again shortly.');
  }
  function tell(s, m = '') { state = s; message = m; watchers.forEach(f => f()); }

  function now() {
    if (!Store.conn || Store.demo) return Promise.resolve();
    clearTimeout(timer);
    if (running) { again = true; return running; }
    tell('busy');
    running = (async () => {
      try { do { again = false; await run(); } while (again); tell('ok'); }
      catch (e) {
        tell(e.kind || 'data', e.kind ? e.message : 'Something went wrong while syncing. Your changes are safe on this phone.');
        if (e.kind === 'later') soon(30000);
      }
      finally { running = null; }
    })();
    return running;
  }
  function soon(ms = 1200) { clearTimeout(timer); timer = setTimeout(now, ms); }

  function start() {
    Store.onChange(local => { if (local) soon(); });
    addEventListener('online', now);
    document.addEventListener('visibilitychange', () => { if (!document.hidden || Store.pending()) now(); });
    setInterval(() => { if (!document.hidden) now(); }, 30000);
    now();
  }
  return { start, now, check, getPhoto, onState: f => watchers.push(f), get state() { return state; }, get message() { return message; } };
})();
