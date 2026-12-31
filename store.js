// Everything the app knows, kept on this phone. Works with no signal.
// In demo mode nothing is saved anywhere.
const Store = (() => {
  let docs = {}, base = {}, shas = {}, conn = null, me = '', device = '', last = 0, count = 0;
  let demo = false, db = null, saveFailed = false;
  const listeners = [];
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');

  // Always-increasing time stamp, unique to this phone.
  function stamp() {
    const now = Date.now();
    if (now > last) { last = now; count = 0; } else count++;
    return last.toString(36).padStart(9, '0') + '.' + count.toString(36).padStart(4, '0') + '.' + device;
  }
  function seen(doc) {
    for (const r of Object.values(doc.records)) for (const t of Object.values(r.t)) {
      const ms = parseInt(t, 36);
      if (ms > last && ms < Date.now() + 864e5) { last = ms; count = 0; }
    }
  }
  const shardOf = id => { const m = /^sp-(\d{4})(\d\d)-/.exec(id); return m ? `spend-${m[1]}-${m[2]}` : 'main'; };

  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('household', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const read = k => new Promise((ok, no) => {
    const r = db.transaction('kv').objectStore('kv').get(k);
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  function persist() {
    if (demo || !db) return Promise.resolve();
    return new Promise(ok => {
      const fail = () => { saveFailed = true; ok(); };
      try {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put({ docs, base, shas, conn, me, device }, 'app');
        tx.oncomplete = () => { saveFailed = false; ok(); }; tx.onerror = tx.onabort = fail;
      } catch { fail(); }
    });
  }
  async function init() {
    db = await open();
    const s = await read('app');
    if (s) ({ docs, base, shas, conn, me, device } = s);
    device ||= rand(5);
    Object.values(docs).forEach(seen);
    navigator.storage?.persist?.().catch(() => {});
  }

  let queued = false;
  function changed(local) {
    persist();
    if (queued) { queued = queued === 'local' || local ? 'local' : 'remote'; return; }
    queued = local ? 'local' : 'remote';
    queueMicrotask(() => { const q = queued; queued = false; listeners.forEach(f => f(q === 'local')); });
  }
  const doc = shard => docs[shard] ||= Merge.empty();
  const rec = id => docs[shardOf(id)]?.records[id];
  const flat = (id, r) => ({ ...r.v, id });

  function set(id, patch, c) {
    const d = doc(shardOf(id)), r = d.records[id] ||= { c, v: {}, t: {} };
    for (const [k, v] of Object.entries(patch)) {
      if (r.t[k] !== undefined && r.v[k] === v) continue;
      r.v[k] = v; r.t[k] = stamp();
    }
    changed(true);
    return id;
  }
  function add(c, v, id) {
    id ||= c === 'spend' ? `sp-${v.date.slice(0, 4)}${v.date.slice(5, 7)}-${rand(8)}` : `${c}-${rand(8)}`;
    return set(id, { ...v, _del: false }, c);
  }
  return {
    init, add, set, stamp, persist,
    get: id => { const r = rec(id); return r && !r.v._del ? flat(id, r) : null; },
    all: c => Object.values(docs).flatMap(d => Object.entries(d.records).filter(([, r]) => r.c === c && !r.v._del).map(([id, r]) => flat(id, r))),
    del: id => set(id, { _del: true }),
    restore: id => set(id, { _del: false }),
    onChange: f => listeners.push(f),
    startDemo() { demo = true; docs = {}; device = 'demo0'; conn = null; me = ''; },
    get demo() { return demo; }, get conn() { return conn; }, get saveFailed() { return saveFailed; },
    get me() { return me; }, set me(v) { me = v; changed(false); },
    connect(c) { conn = c; return persist(); },
    async forget() { docs = {}; base = {}; shas = {}; conn = null; me = ''; await persist(); },
    // Used by sync:
    shards: () => Object.keys(docs), doc, base: s => base[s] || Merge.empty(), sha: s => shas[s],
    pending: () => Object.keys(docs).some(s => Merge.text(docs[s]) !== Merge.text(base[s] || Merge.empty())),
    adopt(s, merged, theirs, sha) {
      const before = docs[s] && Merge.text(docs[s]);
      docs[s] = merged; base[s] = theirs; shas[s] = sha; seen(merged);
      if (before !== Merge.text(merged)) changed(false); else persist();
    },
    agreed(s, sent, sha) { base[s] = sent; shas[s] = sha; persist(); },
  };
})();
