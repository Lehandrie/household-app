// Small helpers: dates (always South African time), money and safe text.
const TZ = 'Africa/Johannesburg';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const D = {
  today: () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()),
  hour: () => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':'); return +h + m / 60; },
  utc: s => new Date(s + 'T00:00:00Z'),
  iso: d => d.toISOString().slice(0, 10),
  days: (s, n) => { const d = D.utc(s); d.setUTCDate(d.getUTCDate() + n); return D.iso(d); },
  dim: (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(),
  day: (ym, day) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(Math.min(day, D.dim(y, m))).padStart(2, '0')}`; },
  month: (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return D.iso(d).slice(0, 7); },
  months: (s, n) => D.day(D.month(s.slice(0, 7), n), +s.slice(8)),
  diff: (a, b) => Math.round((D.utc(b) - D.utc(a)) / 864e5),
  fmt: (s, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(D.utc(s)),
  short: s => D.fmt(s, { weekday: 'short', day: 'numeric', month: 'short' }),
  add: (s, n, unit) => unit === 'days' ? D.days(s, n) : unit === 'weeks' ? D.days(s, 7 * n) : unit === 'years' ? D.months(s, 12 * n) : D.months(s, n),
  near(s) {
    const n = D.diff(D.today(), s);
    if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
    if (n < 0) return `${-n} days ago`; if (n < 7) return D.fmt(s, { weekday: 'long' });
    return D.fmt(s, { day: 'numeric', month: 'short', ...(s.slice(0, 4) !== D.today().slice(0, 4) && { year: 'numeric' }) });
  },
  left(s) {
    const n = D.diff(D.today(), s);
    if (n === 0) return 'today'; if (n === 1) return '1 day'; if (n < 60) return `${n} days`;
    return `${Math.round(n / 30.4)} months`;
  },
};
const cents = n => Math.round((+n || 0) * 100);
const sum = (a, f) => a.reduce((t, x) => t + cents(f(x)), 0) / 100;
function rand(n) {
  const c = Math.abs(cents(n)), whole = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return (cents(n) < 0 ? '\u2212' : '') + 'R' + whole + (c % 100 ? '.' + String(c % 100).padStart(2, '0') : '');
}
// Accepts 1250, 1 250, 1,250.50 and 1250,50.
function amount(s) {
  s = String(s).replace(/[R\s\u00a0]/gi, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  s = s.replace(/,/g, '');
  return /^\d+(\.\d+)?$|^\.\d+$/.test(s) ? Math.round(+s * 100) / 100 : NaN;
}
if (typeof module !== 'undefined') module.exports = { D, amount, rand };
