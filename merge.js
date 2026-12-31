// Pure merge logic: no screen, no network. Shared by the app and the tests.
// A document is {format:1, records:{id:{c, v:{field:value}, t:{field:stamp}}}}.
// Merging is three-way: `base` is what both phones last agreed on, so we can tell
// exactly which fields each phone changed since then.
const Merge = (() => {
  const LONG = new Set(['body', 'notes', 'ingredients', 'method']);
  const empty = () => ({ format: 1, records: {} });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function canon(x) {
    if (Array.isArray(x)) return x.map(canon);
    if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])]));
    return x;
  }
  const text = doc => JSON.stringify(canon(doc), null, 1);

  // Matching line pairs between two versions (longest common subsequence).
  function pairs(a, b) {
    const L = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--)
      for (let j = b.length - 1; j >= 0; j--)
        L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const m = new Map();
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
      if (a[i] === b[j]) m.set(i++, j++);
      else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    }
    return m;
  }

  // Merge two edits of the same long text. Where both changed the same lines, both are kept.
  function mergeText(base, mine, theirs) {
    base = String(base ?? ''); mine = String(mine ?? ''); theirs = String(theirs ?? '');
    if (mine === theirs || theirs === base) return mine;
    if (mine === base) return theirs;
    const split = s => s === '' ? [] : s.split('\n');
    const B = split(base), M = split(mine), T = split(theirs);
    const pm = pairs(B, M), pt = pairs(B, T), out = [];
    let b = 0, m = 0, t = 0;
    for (let i = 0; i <= B.length; i++) {
      const end = i === B.length;
      if (!end && !(pm.has(i) && pt.has(i))) continue;
      const m2 = end ? M.length : pm.get(i), t2 = end ? T.length : pt.get(i);
      const hb = B.slice(b, i), hm = M.slice(m, m2), ht = T.slice(t, t2);
      if (same(hm, hb)) out.push(...ht);
      else if (same(ht, hb) || same(hm, ht)) out.push(...hm);
      else out.push(...ht, ...hm.filter(l => !ht.includes(l)));
      if (!end) out.push(B[i]);
      b = i + 1; m = m2 + 1; t = t2 + 1;
    }
    return out.join('\n');
  }

  function mergeRecord(base, mine, theirs, stamp) {
    if (!mine) return theirs;
    if (!theirs) return mine;
    const bt = base?.t || {}, bv = base?.v || {}, out = { c: mine.c || theirs.c, v: {}, t: {} };
    const put = (k, r) => { out.t[k] = r.t[k]; if (r.v[k] !== undefined) out.v[k] = r.v[k]; };
    let mineEdited = false, theirsEdited = false;
    for (const k of new Set([...Object.keys(mine.t), ...Object.keys(theirs.t)])) {
      const mt = mine.t[k], tt = theirs.t[k], mc = mt !== bt[k], tc = tt !== bt[k];
      if (k !== '_del') { mineEdited ||= mc; theirsEdited ||= tc; }
      if (mt === tt || !mc || mt === undefined) { put(k, theirs.t[k] === undefined ? mine : theirs); continue; }
      if (!tc || tt === undefined) { put(k, mine); continue; }
      if (LONG.has(k) && mine.v[k] !== theirs.v[k]) {
        out.v[k] = mergeText(bv[k], mine.v[k], theirs.v[k]); out.t[k] = stamp();
      } else put(k, mt > tt ? mine : theirs);
    }
    // One phone deleted it while the other was editing it: keep it, so no work is lost.
    const delM = mine.v._del && mine.t._del !== bt._del, delT = theirs.v._del && theirs.t._del !== bt._del;
    if (out.v._del && ((delM && !delT && theirsEdited) || (delT && !delM && mineEdited))) {
      out.v._del = false; out.t._del = stamp();
    }
    return out;
  }

  function merge(base, mine, theirs, stamp) {
    const out = empty();
    for (const id of new Set([...Object.keys(mine.records), ...Object.keys(theirs.records)]))
      out.records[id] = mergeRecord(base.records[id], mine.records[id], theirs.records[id], stamp);
    return out;
  }
  return { empty, merge, mergeText, text, LONG };
})();
if (typeof module !== 'undefined') module.exports = Merge;
