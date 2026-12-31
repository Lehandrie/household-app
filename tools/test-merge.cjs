const assert = require('assert'), M = require('../merge.js'), { D, amount, rand } = require('../lib.js');
let n = 0; const stamp = () => 'z' + String(n++).padStart(6, '0');
const doc = r => ({ format: 1, records: r }), R = (v, t) => ({ c: 'x', v, t });
const base = doc({ a: R({ title: 'Milk', got: false, body: '1\n2\n3', _del: false }, { title: 'a', got: 'a', body: 'a', _del: 'a' }) });
const ed = (o, t) => { const d = structuredClone(base); Object.assign(d.records.a.v, o); for (const k in o) d.records.a.t[k] = t; return d; };
const m = (x, y, b = base) => M.merge(b, x, y, stamp).records.a.v;
assert.deepEqual([m(ed({ title: 'Oat milk' }, 'b1'), ed({ got: true }, 'b2')).title, m(ed({ title: 'Oat milk' }, 'b1'), ed({ got: true }, 'b2')).got], ['Oat milk', true]);
assert.equal(m(ed({ title: 'X' }, 'b1'), ed({ title: 'Y' }, 'b2')).title, 'Y');
assert.equal(m(ed({ title: 'X' }, '0'), base).title, 'X', 'a slow clock must not lose a lone edit');
assert.equal(m(ed({ body: '0\n1\n2\n3' }, 'b1'), ed({ body: '1\n2\n3\n4' }, 'b2')).body, '0\n1\n2\n3\n4');
assert.equal(m(ed({ body: '1\nmine\n3' }, 'b1'), ed({ body: '1\ntheirs\n3' }, 'b2')).body, '1\ntheirs\nmine\n3');
assert.equal(m(ed({ _del: true }, 'b1'), ed({ title: 'Z' }, 'b2'))._del, false, 'edit beats delete');
assert.equal(m(ed({ _del: true }, 'b1'), base)._del, true);
assert.equal(m(ed({ _del: true }, 'b1'), ed({ _del: true, }, 'b2'))._del, true);
// Random edits by two phones: independent line insertions always survive, and both phones end up equal.
for (let k = 0; k < 3000; k++) {
  const B = Array.from({ length: Math.random() * 8 | 0 }, (_, i) => 'l' + i), ins = (a, w) => { a = [...a]; for (let i = 0; i < 3; i++) a.splice(Math.random() * (a.length + 1) | 0, 0, w + i); return a; };
  const X = ins(B, 'x'), Y = ins(B, 'y'), out = M.mergeText(B.join('\n'), X.join('\n'), Y.join('\n')).split('\n');
  for (const l of [...X, ...Y]) assert(out.includes(l)); assert.equal(out.length, B.length + 6);
}
assert.equal(D.months('2027-01-31', 1), '2027-02-28'); assert.equal(D.add('2028-02-29', 1, 'years'), '2029-02-28');
assert.equal(D.diff('2026-12-31', '2027-01-01'), 1); assert.equal(D.day('2027-02', 31), '2027-02-28');
for (const [i, o] of [['1 250', 1250], ['1,250.50', 1250.5], ['1250,50', 1250.5], ['R99.9', 99.9], ['1,250', 1250]]) assert.equal(amount(i), o, i);
assert(isNaN(amount('abc')) && isNaN(amount(''))); assert.equal(rand(1234567.5), 'R1\u00a0234\u00a0567.50');
console.log('merge, dates and money: all passed');
