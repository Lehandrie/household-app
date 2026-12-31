// The screens. Every value that comes from data goes through esc() before it is shown.
{
const $ = s => document.querySelector(s), main = $('#main'), sheet = $('#sheet'), toastEl = $('#toast');
const ICON = {
  today: '<circle cx="12" cy="13" r="4.5"/><path d="M12 3v2M4 7l1.5 1.5M20 7l-1.5 1.5M2 13h2M20 13h2M4 20h16"/>',
  plans: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  money: '<path d="M4 7.5A2.5 2.5 0 0 1 6.500 5H17v3M4 7.500V17a3 3 0 0 0 3 3h11a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H6"/><circle cx="16" cy="14" r=".8"/>',
  food: '<path d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 11h20M9 7c0-2 1.500-2 1.500-4M14 7c0-2 1.500-2 1.500-4"/>',
  home: '<path d="M4 11.500 12 4l8 7.500V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 21v-6h4v6"/>',
  note: '<path d="M6 3h9l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 11h7M8 15h5"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.500"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', next: '<path d="m9 5 7 7-7 7"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const TABS = { today: ['Today', 'orange'], plans: ['Plans', 'blue'], money: ['Money', 'yellow'], food: ['Food', 'pink'], home: ['Home', 'lilac'] };
const SEG = { plans: { plans: 'Plans', goals: 'Goals' }, money: { spend: 'Spending', bills: 'Bills', save: 'Savings', slips: 'Slips' }, food: { dinners: 'Dinners', shop: 'Shopping', recipes: 'Recipes' } };
const ui = { tab: 'today', seg: { plans: 'plans', money: 'spend', food: 'dinners' }, month: null };
const { all, get, set, add, del, restore } = Store;
const settings = () => get('settings') || {};
const people = () => [settings().p1, settings().p2].filter(Boolean);
const by = f => (a, b) => f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0;
const color = n => ['var(--go)', '#f08a3c', '#4a9fd0', '#a07ad8', '#e0a81c', '#ec6f86'][Math.abs(n | 0) % 6];

/* ---------- facts worked out from the data ---------- */
const nextDate = e => {
  if (!e.yearly) return e.date;
  const T = D.today(); let y = +T.slice(0, 4) - +e.date.slice(0, 4);
  const at = D.months(e.date, 12 * y); return at < T ? D.months(e.date, 12 * (y + 1)) : at;
};
const events = () => all('event').filter(e => e.date).map(e => ({ ...e, at: nextDate(e), to: !e.yearly && e.end > e.date ? e.end : nextDate(e) })).sort(by(e => e.at + (e.time || '')));
const progress = g => {
  if (g.kind === 'steps') { const s = all('step').filter(x => x.goal === g.id); return { now: s.filter(x => x.done).length, target: s.length }; }
  return { now: sum(all('entry').filter(x => x.goal === g.id), x => x.amount), target: +g.target || 0 };
};
const pct = p => p.target ? Math.max(0, Math.min(100, p.now / p.target * 100)) : 0;
const payId = (b, ym) => `pay-${b.id}-${ym}`;
const billsFor = ym => all('bill').filter(b => ym >= (b.from || '') && (b.freq !== 'yearly' || +b.month === +ym.slice(5)))
  .map(b => { const p = get(payId(b, ym)); return { ...b, ym, due: D.day(ym, +b.day || 1), paid: !!p?.paid, amount: p?.paid ? p.amount : b.amount }; }).sort(by(b => b.due + b.title));
function dueSoon() {
  const T = D.today(), ym = T.slice(0, 7), week = D.days(T, 7);
  const bills = [-1, 0, 1].flatMap(n => billsFor(D.month(ym, n))).filter(b => !b.paid && b.due <= week).map(b => ({ ...b, act: 'pay', on: b.due, sub: b.auto ? 'Debit order' : 'Bill', end: rand(b.amount) }));
  const home = all('home').filter(h => !h.done && h.next && h.next <= D.days(T, h.kind === 'renewal' ? 30 : 1)).map(h => ({ ...h, act: 'chore', on: h.next, sub: h.kind === 'renewal' ? 'Renewal' : h.who || 'Either of you', end: h.cost ? rand(h.cost) : '' }));
  return [...bills, ...home].sort(by(x => x.on));
}
const mealOn = day => { const m = get(`meal-${day}`); if (!m) return null; const r = m.recipe && get(m.recipe); return r || m.text ? { ...m, title: r ? r.title : m.text, r } : null; };

/* ---------- building blocks ---------- */
const tick = (on, act, id, label, x = '') => `<button class="tick" role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}" data-act="${act}" data-id="${esc(id)}" data-x="${esc(x)}"><i>${icon('check')}</i></button>`;
const hd = (title, right = '') => `<div class="hd"><h2>${title}</h2>${right}</div>`;
const plus = (label, form, x = '') => `<button class="link add" data-act="new" data-id="${form}" data-x="${x}">${icon('plus')}${label}</button>`;
const none = t => `<p class="none">${t}</p>`;
const card = (rows, empty) => `<div class="card">${rows.join('') || none(empty)}</div>`;
const lateDay = s => `<small class="${s < D.today() ? 'late' : ''}">${s < D.today() ? 'Was due ' + D.near(s).toLowerCase() : D.near(s)}</small>`;
const dateBox = s => `<span class="date">${D.fmt(s, { month: 'short' })}<span class="big">${+s.slice(8)}</span></span>`;
const buttons = () => `<button class="round" data-act="notes" aria-label="Notes">${icon('note')}</button><button class="round" data-act="settings" aria-label="Settings">${icon('gear')}</button>`;
const head = (title, sub = '') => `<header><div><h1>${title}</h1>${sub && `<p>${sub}</p>`}</div>${buttons()}</header>`;
const seg = tab => `<div class="seg">${Object.entries(SEG[tab]).map(([k, v]) => `<button data-act="seg" data-id="${k}" aria-current="${ui.seg[tab] === k}">${v}</button>`).join('')}</div>`;
const quick = (id, ph) => `<form class="quick" data-quick="${id}"><input id="q-${id}" aria-label="${ph}" placeholder="${ph}" autocomplete="off" enterkeyhint="done" maxlength="200"><button aria-label="Add">${icon('plus')}</button></form>`;

/* The view from the balcony: the sun sinks as the day goes by */
function skyArt() {
  const h = D.hour(), y = 42 + Math.max(0, Math.min(1, (h - 7) / 11)) * 92;
  return `<svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff3b8"/><stop offset="1" stop-color="#ff9a5c"/></linearGradient></defs>
  <circle cx="268" cy="${y}" r="58" fill="#fff" opacity=".22"/><circle cx="268" cy="${y}" r="38" fill="url(#sun)"/>
  <g fill="#fff" opacity=".45"><path d="M322 34c5-10 20-10 25-2 9-4 17 0 19 6h-50c0-2 2-4 6-4z"/></g>
  <path d="M-40 150C20 118 70 128 120 144s92-26 150-14 100 12 180-12v112H-40z" fill="var(--lilac)"/>
  <path d="M-40 176c70-24 130-10 190-4s110-24 170-16 70 10 120 0v74H-40z" fill="#a878bd"/>
  <g fill="#8f5f9f"><path d="M22 128h52v80H22zM84 146h44v60H84zM300 138h46v70h-46z"/><path d="M28 120h12v10H28z"/></g>
  <g fill="#ffe08a"><path d="M31 138h9v11h-9zM54 138h9v11h-9zM54 158h9v11h-9zM94 156h8v10h-8zM110 156h8v10h-8zM310 148h9v11h-9zM328 166h9v11h-9z"/></g>
  <g fill="var(--dusk)"><path d="M-300 194h1000v7H-300zM-300 222h1000v8H-300z"/>${Array.from({ length: 50 }, (_, i) => `<path d="M${-290 + i * 20} 198h4v28h-4z"/>`).join('')}
  <path d="M150 194c-3-16 0-29 9-35-2-6-2-12 0-19l7 6h7l7-6c2 7 2 13 0 19 9 6 13 19 10 35 7 0 11 5 10 13-1 9-6 13-6 20h-6c0-9 5-13 5-19 0-4-2-6-6-6z"/>
  <path d="M42 176h44l-6 26H48zM336 172h34l-4 30h-26z"/></g>
  <g fill="#5f8f6b"><path d="M62 178c-22-6-26-24-22-32 12 2 20 14 22 26 0-20 6-32 16-36 5 14-2 32-14 42z"/><path d="M352 174c-4-18-16-26-24-26 0 14 10 24 22 26-4-20 0-36 8-44 6 10 6 30-2 44 6-14 14-20 24-20 0 12-10 20-24 22z"/></g>
  <g fill="#ff8a8f"><circle cx="40" cy="147" r="5"/><circle cx="79" cy="138" r="5"/></g></svg>`;
}

/* ---------- screens ---------- */
const V = {
  today() {
    const T = D.today(), h = D.hour(), ev = events().filter(e => e.at <= T && e.to >= T), due = dueSoon(), dinner = mealOn(T);
    const todos = all('todo').filter(t => !t.done || t.doneOn === T).sort(by(t => (t.done ? '1' : '0') + (t.due || '9') + t.title));
    const soon = events().filter(e => e.at > T && e.at <= D.days(T, 30)).slice(0, 4), notes = all('note').filter(n => n.pinned);
    const now = due.filter(x => x.on <= T).length + todos.filter(t => !t.done && t.due && t.due <= T).length;
    const hello = `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}${Store.me ? ', ' + esc(Store.me) : ''}`;
    return `<header class="sky"><div><h1>${hello}</h1><p>${D.fmt(T, { weekday: 'long', day: 'numeric', month: 'long' })}<br>${now ? `${now} thing${now > 1 ? 's' : ''} to do today.` : 'Nothing pressing today.'}</p></div>${buttons()}${skyArt()}</header>
    <section>${hd('On today', plus('Add plan', 'event'))}<div class="card">${ev.map(eventRow).join('') || (dinner ? '' : none('Nothing planned today.'))}
      <button class="row" data-act="meal" data-id="${T}"><span class="date" style="--c:var(--pink)">${icon('food').replace('class="i ', 'style="margin:auto" class="i ')}</span><span class="t"><b>${dinner ? esc(dinner.title) : 'What\'s for dinner?'}</b><small>${dinner ? 'Dinner tonight' + (dinner.r?.mins ? `, ${esc(dinner.r.mins)} minutes` : '') : 'Tap to choose'}</small></span></button></div></section>
    <section>${hd('Due')}${card(due.map(x => `<div class="row">${tick(false, x.act, x.id, 'Done: ' + x.title, x.ym)}<button class="t" data-act="edit" data-id="${x.id}"><b>${esc(x.title)}</b><small>${esc(x.sub)} \u00b7 ${lateDay(x.on)}</small></button><span class="end">${x.end}</span></div>`), 'All caught up.')}</section>
    <section>${hd('To-dos')}${quick('todo', 'Add a to-do')}${todos.length ? card(todos.map(t => `<div class="row ${t.done ? 'done' : ''}">${tick(t.done, 'todo', t.id, t.title)}<button class="t" data-act="edit" data-id="${t.id}"><b>${esc(t.title)}</b>${t.due || t.who ? `<small>${esc(t.who)}${t.who && t.due ? ' \u00b7 ' : ''}${t.due ? lateDay(t.due) : ''}</small>` : ''}</button></div>`)) : ''}</section>
    ${soon.length ? `<section>${hd('Coming up')}${card(soon.map(eventRow))}</section>` : ''}
    ${notes.length ? `<section>${hd('Pinned notes')}${card(notes.map(noteRow))}</section>` : ''}`;
  },
  plans() {
    const T = D.today(), up = events().filter(e => e.to >= T), past = events().filter(e => e.to < T).reverse().slice(0, 10);
    const top = head('Plans') + seg('plans');
    if (ui.seg.plans === 'goals') {
      const gs = all('goal').sort(by(g => (g.by || '9') + g.title));
      return top + `<section>${hd('Our goals', plus('Add goal', 'goal'))}${gs.map(goalCard).join('') || card([], 'Add something you\'re working towards.')}</section>`;
    }
    const trip = up.find(e => e.kind === 'trip'), months = [...new Set(up.map(e => e.at.slice(0, 7)))];
    return top + (trip ? `<section><button class="card lead" style="width:100%;display:block" data-act="edit" data-id="${trip.id}"><small>${trip.at <= T ? 'Happening now' : 'Next trip in'}</small><span class="big">${trip.at <= T ? 'Enjoy it!' : D.left(trip.at)}</span><b>${esc(trip.title)}</b><br><small>${D.short(trip.at)}${trip.to > trip.at ? ' to ' + D.short(trip.to) : ''}</small></button></section>` : '')
      + (months.length ? months.map((m, i) => `<section>${hd(D.fmt(m + '-01', { month: 'long', ...(m.slice(0, 4) !== T.slice(0, 4) && { year: 'numeric' }) }), i ? '' : plus('Add plan', 'event'))}${card(up.filter(e => e.at.slice(0, 7) === m).map(eventRow))}</section>`).join('') : `<section>${hd('Coming up', plus('Add plan', 'event'))}${card([], 'No plans yet. Add a trip, event or birthday.')}</section>`)
      + (past.length ? `<section>${hd('Past')}${card(past.map(eventRow))}</section>` : '');
  },
  money() {
    const T = D.today(), ym = ui.month || T.slice(0, 7), s = ui.seg.money;
    const pick = `<div class="month"><button class="round" data-act="month" data-id="-1" aria-label="Previous month">${icon('next', 'flip')}</button><h2>${D.fmt(ym + '-01', { month: 'long', year: 'numeric' })}</h2><button class="round" data-act="month" data-id="1" aria-label="Next month">${icon('next')}</button></div>`;
    const top = head('Money') + seg('money');
    if (s === 'slips') return top + slipsView();
    if (s === 'save') {
      const gs = all('goal').filter(g => g.kind === 'money'), tot = sum(gs, g => progress(g).now);
      return top + `<section><div class="card lead"><small>Saved so far</small><span class="big">${rand(tot)}</span></div></section><section>${hd('Savings goals', plus('Add', 'goal', 'money'))}${gs.map(goalCard).join('') || card([], 'Add a savings goal, like a holiday or an emergency fund.')}</section>`;
    }
    if (s === 'bills') {
      const bs = billsFor(ym), left = bs.filter(b => !b.paid), paid = bs.filter(b => b.paid);
      const row = b => `<div class="row ${b.paid ? 'done' : ''}">${tick(b.paid, 'pay', b.id, 'Paid: ' + b.title, b.ym)}<button class="t" data-act="edit" data-id="${b.id}"><b>${esc(b.title)}</b><small>${b.paid ? 'Paid' : lateDay(b.due)}${b.auto ? ' \u00b7 Debit order' : ''}</small></button><span class="end">${rand(b.amount)}</span></div>`;
      return top + pick + `<section><div class="card lead"><small>Still to pay</small><span class="big">${rand(sum(left, b => b.amount))}</span><small>${paid.length} of ${bs.length} paid, ${rand(sum(paid, b => b.amount))} so far</small><div class="bar"><i style="width:${bs.length ? paid.length / bs.length * 100 : 0}%"></i></div></div></section><section>${hd('Bills', plus('Add bill', 'bill'))}${card([...left, ...paid].map(row), 'Add your rent, insurance, phone and other bills.')}<button class="btn alt" data-act="paste" data-id="bill">Paste a list of bills</button></section>`;
    }
    const cats = all('cat').sort(by(c => String(c.n ?? 99).padStart(3, '0') + c.title)), sp = all('spend').filter(x => x.date?.startsWith(ym)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    const tot = sum(sp, x => x.amount), budget = sum(cats, c => c.amount), bills = sum(billsFor(ym), b => b.amount), inc = +settings().income || 0;
    const loose = sp.filter(x => !cats.some(c => c.id === x.cat));
    return top + pick + `<section><div class="card lead"><small>${tot > budget ? 'Over budget by' : 'Left to spend'}</small><span class="big">${rand(Math.abs(cents(budget) - cents(tot)) / 100)}</span><small>${rand(tot)} spent of ${rand(budget)}</small><div class="bar"><i style="width:${budget ? Math.min(100, tot / budget * 100) : 0}%"></i></div></div>
      <button class="btn" data-act="new" data-id="spend">${icon('plus')}Add spending</button><button class="btn alt snap" data-act="snap">${icon('camera')}Photograph a slip</button></section>
      <section>${hd('Budget', plus('Category', 'cat'))}${card(cats.map((c, i) => { const u = sum(sp.filter(x => x.cat === c.id), x => x.amount); return `<button class="budget" data-act="edit" data-id="${c.id}"><span class="spread"><b>${esc(c.title)}</b><small class="${c.amount && u > c.amount ? 'late' : ''}">${!c.amount ? 'No budget set' : u > c.amount ? rand(u - c.amount) + ' over' : rand(c.amount - u) + ' left'}</small></span><span class="bar" style="display:block;--b:${color(i)}"><i style="width:${c.amount ? Math.min(100, u / c.amount * 100) : 0}%"></i></span><small>${rand(u)} of ${rand(c.amount)}</small></button>`; }), 'Add categories like groceries or petrol, each with a monthly amount.')}<button class="btn alt" data-act="paste" data-id="cat">Paste a list of categories</button></section>
      ${inc ? `<section>${hd('The month\'s plan')}<div class="card pad">${[['Money in', inc], ['Bills', -bills], ['Spending budget', -budget]].map(([a, b]) => `<p class="spread"><span>${a}</span><span class="end">${rand(b)}</span></p>`).join('')}<p class="spread" style="margin-top:8px;padding-top:10px;border-top:1px solid var(--line)"><b>Free for savings</b><b class="end ${inc - bills - budget < 0 ? 'late' : ''}">${rand(inc - bills - budget)}</b></p></div></section>` : ''}
      <section>${hd('Spending')}${card(sp.map(x => `<button class="row" data-act="edit" data-id="${x.id}"><span class="t"><b>${esc(x.note || get(x.cat)?.title || 'Spending')}</b><small>${D.short(x.date)} \u00b7 ${esc(get(x.cat)?.title || 'No category')}${x.who ? ' \u00b7 ' + esc(x.who) : ''}</small></span><span class="end">${rand(x.amount)}</span></button>`), 'No spending logged this month.')}</section>`;
  },
  food() {
    const T = D.today(), s = ui.seg.food, top = head('Food') + seg('food');
    if (s === 'recipes') return top + `<section>${hd('Recipes', plus('Add recipe', 'recipe'))}${card(all('recipe').sort(by(r => r.title.toLowerCase())).map(r => `<button class="row" data-act="recipe" data-id="${r.id}"><span class="t"><b>${esc(r.title)}</b><small>${[r.mins && `${esc(r.mins)} minutes`, r.serves && `serves ${esc(r.serves)}`].filter(Boolean).join(', ')}</small></span>${icon('next')}</button>`), 'Save your favourites here.')}</section>`;
    if (s === 'shop') {
      const items = all('shop').sort(by(i => i.title.toLowerCase())), todo = items.filter(i => !i.got), got = items.filter(i => i.got);
      const row = i => `<div class="row ${i.got ? 'done' : ''}">${tick(i.got, 'got', i.id, i.title)}<button class="t" data-act="edit" data-id="${i.id}"><b>${esc(i.title)}</b></button></div>`;
      return top + `<section>${hd('To buy')}${quick('shop', 'Add an item')}${card(todo.map(row), 'The list is empty.')}</section>` + (got.length ? `<section>${hd('In the trolley', '<button class="link" data-act="cleargot">Clear</button>')}${card(got.map(row))}</section>` : '');
    }
    const days = Array.from({ length: 7 }, (_, i) => D.days(T, i)), need = days.map(mealOn).filter(m => m?.r?.ingredients && m.shopped !== m.recipe).length;
    return top + `<section>${hd('This week\'s dinners')}${card(days.map(d => { const m = mealOn(d); return `<button class="row" data-act="meal" data-id="${d}">${dateBox(d).replace(/^(<[^>]+>)[^<]+/, `$1${D.fmt(d, { weekday: 'short' })}`)}<span class="t"><b ${m ? '' : 'style="color:var(--soft);font-weight:500"'}>${m ? esc(m.title) : 'Choose a dinner'}</b>${m?.r?.mins ? `<small>${esc(m.r.mins)} minutes</small>` : ''}</span></button>`; }))}
      ${need ? `<button class="btn" data-act="shopweek">Add ingredients to shopping list</button>` : ''}</section>`;
  },
  home() {
    const G = [['chore', 'Chores'], ['pets', 'Pets'], ['upkeep', 'Maintenance'], ['renewal', 'Renewals']], T = D.today(), items = all('home').filter(h => !h.done).sort(by(h => (h.next || '9') + h.title));
    const late = items.filter(h => h.next && h.next <= T).length;
    return head('Home', late ? `${late} thing${late > 1 ? 's need' : ' needs'} doing.` : 'Everything\'s in hand.') + G.map(([k, t]) => `<section>${hd(t, plus('Add', 'home', k))}${card(items.filter(h => h.kind === k).map(h => `<div class="row">${tick(false, 'chore', h.id, 'Done: ' + h.title)}<button class="t" data-act="edit" data-id="${h.id}"><b>${esc(h.title)}</b><small>${h.next ? lateDay(h.next) : ''}${h.every && h.unit !== 'once' ? ` \u00b7 ${+h.every === 1 ? { days: 'daily', weeks: 'weekly', months: 'monthly', years: 'yearly' }[h.unit] : `every ${esc(h.every)} ${esc(h.unit)}`}` : ''}${h.who ? ' \u00b7 ' + esc(h.who) : ''}</small></button>${h.cost ? `<span class="end">${rand(h.cost)}</span>` : ''}</div>`), { chore: 'Add the regular jobs around the flat.', pets: 'Treatments, food and vet visits.', upkeep: 'Filters, alarms and other upkeep.', renewal: 'Lease, insurance and licences.' }[k])}</section>`).join('');
  },
  notes() {
    const ns = all('note').sort(by(n => (n.pinned ? '0' : '1') + (n.title || n.body || '').toLowerCase()));
    return head('Notes') + `<section>${hd('All notes', plus('Add note', 'note'))}${ns.map(n => `<div class="card">${noteRow(n)}</div>`).join('') || card([], 'Jot down anything you both need.')}</section>`;
  },
};
function eventRow(e) {
  const T = D.today(), when = e.to > e.at ? `${D.short(e.at)} to ${D.short(e.to)}` : e.at === T ? e.time ? `Today at ${e.time}` : 'Today' : D.near(e.at) + (e.time ? ` at ${e.time}` : '');
  return `<button class="row" data-act="edit" data-id="${e.id}" style="--c:var(--${{ trip: 'blue', date: 'pink' }[e.kind] || 'yellow'})">${dateBox(e.at)}<span class="t"><b>${esc(e.title)}</b><small>${esc(when)}${e.place ? ' \u00b7 ' + esc(e.place) : ''}${e.who ? ' \u00b7 ' + esc(e.who) : ''}</small></span></button>`;
}
const noteRow = n => `<button class="note" data-act="edit" data-id="${n.id}"><h3>${esc(n.title || 'Note')}</h3><p>${esc(n.body)}</p></button>`;
function goalCard(g) {
  const p = progress(g), f = n => g.kind === 'money' ? rand(n) : `${+n.toFixed(2)}`;
  return `<div class="card"><button class="goal" data-act="goal" data-id="${g.id}"><span class="spread"><h3>${esc(g.title)}</h3><span class="big" style="font-size:22px">${Math.round(pct(p))}%</span></span><span class="bar" style="display:block"><i style="width:${pct(p)}%"></i></span></button>
  <div class="acts" style="justify-content:space-between;align-items:center;padding-left:18px"><small>${f(p.now)} of ${f(p.target)}${g.kind === 'steps' ? ' steps' : g.unit && g.kind === 'number' ? ' ' + esc(g.unit) : ''}${g.by ? `, by ${D.near(g.by)}` : ''}</small><button class="link" data-act="${g.kind === 'steps' ? 'goal' : 'entry'}" data-id="${g.id}">${g.kind === 'steps' ? 'See steps' : g.kind === 'money' ? 'Add money' : 'Add progress'}</button></div></div>`;
}

/* ---------- forms ---------- */
const who = () => people().length ? ['who', 'Who', 'chips', () => [['', 'Either'], ...people().map(p => [p, p])]] : null;
const F = {
  todo: ['to-do', () => [['title', 'What needs doing?', 'text', 1], ['due', 'By when', 'date'], who()]],
  event: ['plan', () => [['title', 'What is it?', 'text', 1], ['kind', 'Type', 'chips', () => [['event', 'Event'], ['trip', 'Trip'], ['date', 'Important date']]], [['date', 'Date', 'date', 1], ['end', 'Last day, if longer', 'date']], [['time', 'Time', 'time'], ['place', 'Where', 'text']], ['yearly', 'Repeats every year', 'sw'], who(), ['notes', 'Notes', 'area']]],
  goal: ['goal', g => [['title', 'What\'s the goal?', 'text', 1], ...(g.id ? [] : [['kind', 'How do we measure it?', 'chips', () => [['money', 'Money saved'], ['number', 'A number'], ['steps', 'Steps to tick off']]]]), ...(g.kind === 'steps' ? [] : [[['target', 'Target', 'num'], ['unit', 'Counted in (km, books)', 'text']]]), ['by', 'By when', 'date']]],
  home: ['job', () => [['title', 'What is it?', 'text', 1], ['kind', 'Type', 'chips', () => [['chore', 'Chore'], ['pets', 'Pets'], ['upkeep', 'Maintenance'], ['renewal', 'Renewal']]], ['next', 'Next due', 'date', 1], [['every', 'Repeat every', 'num'], ['unit', 'Period', 'select', () => [['days', 'days'], ['weeks', 'weeks'], ['months', 'months'], ['years', 'years'], ['once', 'just once']]]], who(), ['cost', 'Cost, if any', 'num'], ['notes', 'Notes', 'area']]],
  cat: ['category', () => [['title', 'Name', 'text', 1], ['amount', 'Budget per month', 'money', 1]]],
  spend: ['spending', () => [['amount', 'How much?', 'money', 1], ['cat', 'Category', 'chips', () => all('cat').sort(by(c => String(c.n ?? 99).padStart(3, '0') + c.title)).map(c => [c.id, c.title])], ['note', 'What for?', 'text'], ['date', 'Date', 'date', 1], who()]],
  bill: ['bill', () => [['title', 'Which bill?', 'text', 1], ['amount', 'Amount', 'money', 1], ['freq', 'How often', 'chips', () => [['monthly', 'Every month'], ['yearly', 'Once a year']]], [['day', 'Day of the month', 'num', 1], ['month', 'Month, if yearly', 'select', () => Array.from({ length: 12 }, (_, i) => [i + 1, D.fmt(`2026-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' })])]], ['auto', 'Goes off by debit order', 'sw']]],
  recipe: ['recipe', () => [['title', 'Name', 'text', 1], [['mins', 'Minutes', 'num'], ['serves', 'Serves', 'num']], ['ingredients', 'Ingredients, one per line', 'area'], ['method', 'Method', 'area']]],
  shop: ['item', () => [['title', 'Item', 'text', 1]]],
  note: ['note', () => [['title', 'Title', 'text'], ['body', 'Note', 'area'], ['pinned', 'Pin to Today', 'sw']]],
  entry: ['progress', e => [['amount', get(e.goal)?.kind === 'money' ? 'How much?' : `How many ${esc(get(e.goal)?.unit || '')}?`, get(e.goal)?.kind === 'money' ? 'money' : 'num', 1], ['date', 'Date', 'date', 1]]],
};
const fresh = (c, x) => { const T = D.today(); return { event: { kind: 'event', date: T }, goal: { kind: x || 'money' }, home: { kind: x || 'chore', next: T, every: x === 'renewal' ? 1 : 1, unit: { renewal: 'years', upkeep: 'months', pets: 'months' }[x] || 'weeks' }, spend: { date: T, who: Store.me, cat: '' }, bill: { freq: 'monthly', day: 1, month: +T.slice(5, 7), from: T.slice(0, 7) }, entry: { goal: x, date: T }, cat: { n: all('cat').length } }[c] || {}; };
let form = null;
function field(f, v) {
  if (!f) return '';
  if (Array.isArray(f[0])) return `<div class="two">${f.map(x => field(x, v)).join('')}</div>`;
  const [k, label, type, opt] = f, val = v[k] ?? '', id = `f-${k}`;
  if (type === 'chips') return `<fieldset><legend>${label}</legend><div class="chips">${opt().map(([a, b], i) => `<label><input type="radio" id="${id}-${i}" name="${k}" value="${esc(a)}" ${String(a) === String(val) ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div></fieldset>`;
  if (type === 'sw') return `<label class="sw"><span>${label}</span><input type="checkbox" id="${id}" name="${k}" ${val ? 'checked' : ''}></label>`;
  if (type === 'area') return `<label><span>${label}</span><textarea id="${id}" name="${k}">${esc(val)}</textarea></label>`;
  if (type === 'select') return `<label><span>${label}</span><select id="${id}" name="${k}">${opt().map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  if (type === 'money') return `<label class="money"><span>${label}</span><div><i>R</i><input id="${id}" name="${k}" inputmode="decimal" autocomplete="off" value="${esc(val)}"></div></label>`;
  return `<label><span>${label}</span><input id="${id}" name="${k}" type="${type === 'num' ? 'text' : type}" ${type === 'num' ? 'inputmode="decimal"' : ''} autocomplete="off" maxlength="200" value="${esc(val)}"></label>`;
}
const flatFields = c => F[c][1](form.was).flatMap(f => !f ? [] : Array.isArray(f[0]) ? f : [f]);
const topBar = t => `<div class="top"><h2>${t}</h2><button class="round" data-act="close" aria-label="Close">${icon('x')}</button></div>`;
function show(html) { sheet.innerHTML = html; sheet.scrollTop = 0; if (!sheet.open) sheet.showModal(); }
function openForm(c, rec) {
  form = { c, id: rec.id, was: { ...rec } };
  show(topBar(`${rec.id ? 'Change' : c === 'entry' || c === 'spend' ? 'Add' : 'New'} ${F[c][0]}`) + `<form class="f" data-form novalidate>${F[c][1](rec).map(f => field(f, rec)).join('')}<p class="err" role="alert"></p><button class="btn">Save</button>${rec.id ? '<button type="button" class="btn alt" data-act="delete">Delete</button>' : ''}</form>`);
  if (!rec.id) sheet.querySelector('input:not([type=radio],[type=checkbox])')?.focus();
}
function saveForm(el) {
  const data = new FormData(el), v = {}, fail = m => { el.querySelector('.err').textContent = m; };
  for (const [k, label, type, need] of flatFields(form.c)) {
    let x = type === 'sw' ? data.has(k) : String(data.get(k) ?? '').trim();
    if (type === 'money' || type === 'num') {
      if (x !== '') { x = amount(x); if (isNaN(x)) return fail(`"${label}" needs a number.`); }
    }
    if (need === 1 && x === '') return fail(`Please fill in "${label.replace('?', '')}".`);
    v[k] = x;
  }
  if (v.end && v.end < v.date) return fail('The last day is before the first day.');
  if (form.c === 'bill' && !(v.day >= 1 && v.day <= 31)) return fail('The day must be from 1 to 31.');
  if (form.c === 'home' && v.unit !== 'once' && !(v.every >= 1 && v.every % 1 === 0)) return fail('"Repeat every" must be 1 or more.');
  if (form.c === 'goal' && (v.kind || form.was.kind) !== 'steps' && !(v.target > 0)) return fail('Please give the goal a target.');
  if (form.id) {
    // Save only what was changed here, so an edit from the other phone made meanwhile stays.
    const cur = get(form.id) || {}, patch = {};
    for (const k in v) {
      const was = form.was[k] ?? (typeof v[k] === 'boolean' ? false : '');
      if (String(v[k]) === String(was)) continue;
      patch[k] = Merge.LONG.has(k) ? Merge.mergeText(was, v[k], cur[k] ?? '') : v[k];
    }
    if (Object.keys(patch).length) set(form.id, get(form.id) ? patch : { ...patch, _del: false });
  } else add(form.c, { ...form.was, ...v });
  sheet.close(); toast('Saved');
}

/* ---------- other sheets ---------- */
const kv = (h, t) => t ? `<div><h3>${h}</h3><p class="pre">${esc(t)}</p></div>` : '';
let openGoal = '';
function goalSheet(id) {
  const g = get(id); if (!g) return; openGoal = id;
  const steps = all('step').filter(s => s.goal === id).sort((a, b) => (a.n ?? 0) - (b.n ?? 0)), es = all('entry').filter(e => e.goal === id).sort((a, b) => a.date < b.date ? 1 : -1);
  show(topBar(esc(g.title)) + `<div class="body">${g.kind === 'steps' ? `<div>${quick('step', 'Add a step')}</div>${steps.length ? card(steps.map(s => `<div class="row ${s.done ? 'done' : ''}">${tick(s.done, 'step', s.id, s.title)}<span class="t"><b>${esc(s.title)}</b></span><button class="round" style="background:none" data-act="delstep" data-id="${s.id}" aria-label="Remove ${esc(s.title)}">${icon('x')}</button></div>`)) : ''}`
    : `<button class="btn" data-act="entry" data-id="${id}">${g.kind === 'money' ? 'Add money' : 'Add progress'}</button>${card(es.map(e => `<button class="row" data-act="edit" data-id="${e.id}"><span class="t"><b>${g.kind === 'money' ? rand(e.amount) : esc(e.amount) + ' ' + esc(g.unit || '')}</b><small>${D.short(e.date)}</small></span></button>`), 'Nothing added yet.')}`}<button class="btn alt" data-act="edit" data-id="${id}">Change goal</button></div>`);
}
function recipeSheet(id) {
  const r = get(id); if (!r) return;
  show(topBar(esc(r.title)) + `<div class="body"><p>${[r.mins && `${esc(r.mins)} minutes`, r.serves && `serves ${esc(r.serves)}`].filter(Boolean).join(', ')}</p>${r.ingredients ? `<div><h3>Ingredients</h3><ul>${r.ingredients.split('\n').filter(l => l.trim()).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}${kv('Method', r.method)}${r.ingredients ? `<button class="btn" data-act="shoprecipe" data-id="${id}">Add to shopping list</button>` : ''}<button class="btn alt" data-act="edit" data-id="${id}">Change recipe</button></div>`);
}
function mealSheet(d) {
  const m = mealOn(d), rs = all('recipe').sort(by(r => r.title.toLowerCase()));
  show(topBar(d === D.today() ? 'Dinner tonight' : `Dinner on ${D.fmt(d, { weekday: 'long' })}`) + `<div class="body">${m?.r ? `<button class="btn" data-act="recipe" data-id="${m.r.id}">See the recipe</button>` : ''}<form class="quick" data-quick="meal" data-day="${d}"><input id="q-meal" aria-label="Type a dinner" placeholder="Type a dinner, or pick below" autocomplete="off" value="${esc(m && !m.r ? m.text : '')}"><button aria-label="Save">${icon('check')}</button></form>${rs.length ? card(rs.map(r => `<button class="row" data-act="setmeal" data-id="${d}" data-x="${r.id}"><span class="t"><b>${esc(r.title)}</b></span>${m?.recipe === r.id ? icon('check') : ''}</button>`)) : ''}${m ? `<button class="btn alt" data-act="setmeal" data-id="${d}" data-x="">Clear this night</button>` : ''}</div>`);
}
const syncText = () => Store.demo ? 'You\'re trying the app with made-up information. Nothing is saved.' : Store.saveFailed ? 'This phone couldn\'t save. Free up some storage, then reopen the app.' : { busy: 'Syncing\u2026', ok: Store.pending() ? 'Saving\u2026' : 'Up to date on this phone and GitHub.', idle: 'Not synced yet.' }[Sync.state] || Sync.message;
function settingsSheet() {
  const s = settings();
  show(topBar('Settings') + `<form class="f" data-settings novalidate><p id="sync">${esc(syncText())}</p>${Store.demo ? '' : '<button type="button" class="btn alt" data-act="sync">Sync now</button>'}
    <div class="two">${field(['p1', 'Name', 'text'], s)}${field(['p2', 'Other name', 'text'], s)}</div>${field(['income', 'Money in each month', 'money'], s)}
    ${people().length ? field(['me', 'This phone belongs to', 'chips', () => people().map(p => [p, p])], { me: Store.me }) : ''}<p class="err" role="alert"></p><button class="btn">Save</button>
    ${Store.demo ? (window.PREVIEW ? '' : '<button type="button" class="btn alt" data-act="leave">Finish trying it out</button>') : '<button type="button" class="btn alt" data-act="setup">Enter a new key</button><button type="button" class="btn alt" data-act="forget">Remove everything from this phone</button>'}</form>`);
}
function setupSheet() {
  const c = Store.conn || { owner: location.hostname.endsWith('.github.io') ? location.hostname.slice(0, -10) : '', repo: 'household-data' };
  show(topBar('Connect this phone') + `<form class="f" data-setup novalidate><p>The key stays on this phone and is only ever sent to GitHub.</p>
    <label><span>GitHub username</span><input id="s-owner" name="owner" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(c.owner)}"></label>
    <label><span>Private data repository</span><input id="s-repo" name="repo" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(c.repo)}"></label>
    <label><span>This phone's key</span><input id="s-key" name="key" type="password" autocapitalize="none" autocomplete="off" placeholder="github_pat_\u2026"></label>
    <p class="err" role="alert"></p><button class="btn">Connect</button></form>`);
}
function welcome() {
  document.body.style.setProperty('--c', 'var(--orange)');
  $('#tabs').hidden = true; $('#tabs').style.display = 'none';
  main.innerHTML = `<div class="welcome"><header class="sky"><div><h1>Welcome home</h1><p>Plans, money, meals and chores, shared by the two of you.</p></div>${skyArt()}</header><section><button class="btn" data-act="setup">Connect this phone</button><button class="btn alt" data-act="demo">Try it with made-up information</button></section></div>`;
}

/* ---------- till slips ---------- */
const picker = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'slip-file' });
document.body.append(picker);
let slip = null, reading = 0;
const catList = () => all('cat').sort(by(c => String(c.n ?? 99).padStart(3, '0') + c.title));
const catName = id => id?.startsWith('new:') ? id.slice(4) : get(id)?.title || 'No category';
const taxYear = d => +d.slice(0, 4) + (+d.slice(5, 7) >= 3 ? 1 : 0); // March to February
function slipsView() {
  const T = D.today(), y = ui.taxYear || taxYear(T), list = all('slip').filter(x => taxYear(x.date) === y && (!ui.taxOnly || x.tax)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  return `<div class="month"><button class="round" data-act="taxyear" data-id="-1" aria-label="Previous tax year">${icon('next', 'flip')}</button><h2>Tax year ${y}</h2><button class="round" data-act="taxyear" data-id="1" aria-label="Next tax year">${icon('next')}</button></div>
    <section><div class="card lead"><small>${ui.taxOnly ? 'Marked for tax' : 'Slips saved'}, March ${y - 1} to February ${y}</small><span class="big">${rand(sum(list, x => x.total))}</span><small>${list.length} slip${list.length === 1 ? '' : 's'}</small></div><button class="btn" data-act="snap">${icon('camera')}Photograph a slip</button></section>
    <section>${hd('Slips', `<button class="link" data-act="taxonly">${ui.taxOnly ? 'Show all' : 'Only tax slips'}</button>`)}${card(list.map(x => `<button class="row" data-act="slip" data-id="${x.id}">${dateBox(x.date)}<span class="t"><b>${esc(x.shop || 'Slip')}</b><small>${[x.tax && 'For tax', x.bill && 'Bill', x.who && esc(x.who), Store.photoPaths().includes(x.photo) && !Store.demo && 'photo waiting to sync'].filter(Boolean).join(' \u00b7 ')}</small></span><span class="end">${rand(x.total)}</span></button>`), ui.taxOnly ? 'No slips marked for tax in this year.' : 'No slips saved in this year.')}</section>`;
}
picker.onchange = async () => {
  const file = picker.files[0]; picker.value = ''; if (!file) return;
  const run = ++reading; slip = null;
  show(topBar('Reading your slip') + '<div class="body"><p id="slip-step">Getting the reader ready. The first time downloads about 7 MB.</p><div class="bar"><i id="slip-bar" style="width:4%"></i></div><button class="btn alt" data-act="slipskip">Skip and type it in</button></div>');
  let im, bytes, text = '', trouble = '';
  try { im = await Slips.load(file); bytes = await Slips.photo(im); } catch { if (run === reading) { sheet.close(); toast('That photo couldn\'t be opened. Please try another.'); } return; }
  if (run !== reading) return;
  const start = found => {
    const cats = catList(), rules = all('rule'), T = D.today(), c = n => Slips.categorise(n, found.kind, cats, rules);
    slip = { bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })), shop: found.shop, date: found.date || T, guessed: !found.date, total: found.total || '', tax: false, bill: '', trouble, items: found.items.map(i => ({ ...i, cat: c(i.name), auto: c(i.name) })) };
    const shopRule = rules.find(r => r.key === 'SHOP ' + Slips.norm(found.shop) && get(r.cat));
    slip.rest = slip.restAuto = shopRule?.cat || c(''); reviewSheet();
  };
  slip = { skip: () => { reading++; trouble = ''; start({ shop: '', kind: '', date: '', total: 0, items: [] }); } };
  try {
    text = await Slips.read(im, p => { const b = $('#slip-bar'); if (b && run === reading) { b.style.width = 5 + p * 95 + '%'; $('#slip-step').textContent = 'Reading the slip on this phone\u2026'; } });
  } catch { trouble = navigator.onLine ? 'The slip couldn\'t be read, so please type it in. The photo is still kept.' : 'The slip reader needs a connection the first time. Please type it in. The photo is still kept.'; }
  if (run !== reading || !sheet.open) return;
  const found = Slips.parse(text, D.today());
  if (!trouble && !found.total) trouble = 'The total wasn\'t clear. Please check everything against the photo.';
  start(found);
};
const slipMoney = () => { const total = amount(slip.total), used = sum(slip.items, i => amount(i.amount) || 0), rest = Math.round((total - used) * 100) / 100; return { total, used, rest }; };
function slipSplit() {
  const { total, rest } = slipMoney(), m = new Map(), put = (c, a) => m.set(c, Math.round(((m.get(c) || 0) + a) * 100) / 100);
  slip.items.forEach(i => put(i.cat, amount(i.amount) || 0)); if (rest > 0) put(slip.rest, rest);
  return isNaN(total) ? [] : [...m].filter(([, a]) => a > 0);
}
function splitHtml() {
  const { total, rest } = slipMoney();
  if (slip.bill) return `<p>This will tick off <b>${esc(get(slip.bill)?.title)}</b> for ${D.fmt(slip.date || D.today(), { month: 'long' })}.</p>`;
  if (isNaN(total)) return '<p>Type the total to see how it splits.</p>';
  if (rest < 0) return `<p class="late">The items add up to ${rand(-rest)} more than the total. Fix an amount, or use only the total.</p><button type="button" class="btn alt" data-act="slipclear">Use only the total</button>`;
  return slipSplit().map(([c, a]) => `<p class="spread"><span>${esc(catName(c))}${c.startsWith('new:') ? ' <small>(new)</small>' : ''}</span><span class="end">${rand(a)}</span></p>`).join('');
}
const catSelect = (k, i, val, label) => { const cats = catList(), extra = [...new Set([val, 'new:Cleaning products', ...slip.items.map(x => x.cat)])].filter(c => c?.startsWith('new:') && !cats.some(x => x.title.toLowerCase() === c.slice(4).toLowerCase())); return `<select data-k="${k}" data-i="${i}" id="sl-${k}-${i}" aria-label="${label}">${cats.map(c => `<option value="${c.id}" ${c.id === val ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}${extra.map(c => `<option value="${esc(c)}" ${c === val ? 'selected' : ''}>${esc(c.slice(4))} (new)</option>`).join('')}</select>`; };
function reviewSheet() {
  const { rest } = slipMoney(), twin = all('slip').some(x => x.date === slip.date && cents(x.total) === cents(amount(slip.total)));
  const y = sheet.scrollTop, inp = (k, label, more = '') => `<label><span>${label}</span><input id="sl-${k}" data-k="${k}" value="${esc(slip[k])}" autocomplete="off" ${more}></label>`;
  show(topBar('Check the slip') + `<form class="f" data-slip novalidate><p class="err" role="alert">${esc(slip.trouble)}</p>${twin ? '<p class="late">A slip with this date and total is already saved.</p>' : ''}
    <a class="shot" href="${slip.url}" data-act="zoom"><img src="${slip.url}" alt="Your slip"></a>
    ${inp('shop', 'Shop', 'maxlength="60"')}<div class="two">${inp('total', 'Total (R)', 'inputmode="decimal"')}${inp('date', slip.guessed ? 'Date (please check)' : 'Date', `type="date" max="${D.today()}"`)}</div>
    <label class="sw"><span>Keep for tax</span><input type="checkbox" id="sl-tax" data-k="tax" ${slip.tax ? 'checked' : ''}></label>
    ${all('bill').length ? `<label><span>Is it for a bill?</span><select id="sl-bill" data-k="bill"><option value="">No, it's spending</option>${all('bill').sort(by(b => b.title)).map(b => `<option value="${b.id}" ${b.id === slip.bill ? 'selected' : ''}>${esc(b.title)}</option>`).join('')}</select></label>` : ''}
    ${slip.bill ? '' : `<div><h3>Items</h3>${slip.items.map((x, i) => `<div class="item"><input id="sl-name-${i}" data-k="name" data-i="${i}" aria-label="Item" value="${esc(x.name)}"><input id="sl-amount-${i}" data-k="amount" data-i="${i}" aria-label="Amount" inputmode="decimal" value="${esc(x.amount)}">${catSelect('cat', i, x.cat, 'Category')}<button type="button" class="round" data-act="slipdel" data-id="${i}" aria-label="Remove ${esc(x.name)}">${icon('x')}</button></div>`).join('')}<button type="button" class="link add" data-act="slipadd">${icon('plus')}Add an item</button>
    <label><span>${slip.items.length ? 'Anything not listed goes to' : 'Category'}</span>${catSelect('rest', 0, slip.rest, 'Category for the rest')}</label></div>`}
    <div class="card pad"><h3>Where it goes</h3><div id="slip-split">${splitHtml()}</div></div><button class="btn">Save slip</button></form>`);
  sheet.scrollTop = y;
}
sheet.addEventListener('input', e => {
  const { k, i } = e.target.dataset; if (!k || !slip) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (['name', 'amount', 'cat'].includes(k)) slip.items[i][k] = v; else slip[k] = v;
  if (k === 'date') slip.guessed = false;
  if (k === 'bill') return reviewSheet();
  $('#slip-split').innerHTML = splitHtml();
});
async function saveSlip(el) {
  const fail = m => { el.querySelector('.err').textContent = m; sheet.scrollTop = 0; }, { total, rest } = slipMoney(), T = D.today();
  if (!(total > 0)) return fail('Please type the total.');
  if (!/^\d{4}-\d\d-\d\d$/.test(slip.date) || slip.date > T) return fail('Please check the date.');
  if (!slip.bill && slip.items.some(i => isNaN(amount(i.amount)))) return fail('One of the items needs an amount.');
  if (!slip.bill && rest < 0) return fail('The items add up to more than the total.');
  const s = slip, btn = el.querySelector('.btn:not(.alt)'); btn.disabled = true;
  const code = Math.random().toString(36).slice(2, 7), shop = s.shop.trim() || 'Slip';
  const path = `slips/${s.date.slice(0, 7)}/${s.date} ${shop.replace(/[^\w ]+/g, '').slice(0, 30).trim() || 'Slip'} R${total.toFixed(2)} ${code}.jpg`;
  try { await Store.addPhoto(path, s.bytes); } catch { btn.disabled = false; return fail('This phone couldn\'t store the photo. Free up some space and try again.'); }
  const real = c => { if (!c?.startsWith('new:')) return c || ''; const t = c.slice(4), have = all('cat').find(x => x.title.toLowerCase() === t.toLowerCase()); return have ? have.id : add('cat', { title: t, amount: 0, n: all('cat').length }, `cat-${hash(t.toLowerCase())}`); };
  const learn = (key, cat) => { if (key.trim()) add('rule', { key, cat }, `rule-${hash(key)}`); };
  const items = s.bill ? [] : s.items.map(i => ({ name: i.name.trim(), amount: amount(i.amount), cat: real(i.cat) }));
  const id = add('slip', { shop, date: s.date, total, tax: s.tax, bill: s.bill, photo: path, items, who: Store.me });
  if (s.bill) add('pay', { bill: s.bill, month: s.date.slice(0, 7), amount: total, paid: true, on: s.date, slip: id }, payId({ id: s.bill }, s.date.slice(0, 7)));
  else {
    slipSplit().forEach(([c, a]) => add('spend', { amount: a, cat: real(c), note: shop, date: s.date, who: Store.me, slip: id }));
    s.items.forEach((i, n) => { if (i.cat !== i.auto && Slips.norm(i.name)) learn(Slips.norm(i.name), items[n].cat); });
    if (s.rest !== s.restAuto && Slips.norm(shop)) learn('SHOP ' + Slips.norm(shop), real(s.rest));
  }
  sheet.close(); toast('Slip saved');
}
async function slipSheet(id) {
  const x = get(id); if (!x) return;
  show(topBar(esc(x.shop || 'Slip')) + `<div class="body"><div class="shot" id="shot"><p>Fetching the photo\u2026</p></div><p class="spread"><span>${D.fmt(x.date, { day: 'numeric', month: 'long', year: 'numeric' })}</span><b class="end">${rand(x.total)}</b></p>
    <div class="row card">${tick(x.tax, 'sliptax', id, 'Keep for tax')}<span class="t"><b>Keep for tax</b></span></div>${x.bill ? `<p>Paid: ${esc(get(x.bill)?.title || 'a bill')}</p>` : ''}
    ${x.items?.length ? card(x.items.map(i => `<div class="row"><span class="t"><b>${esc(i.name)}</b><small>${esc(catName(i.cat))}</small></span><span class="end">${rand(i.amount)}</span></div>`)) : ''}
    <button class="btn alt" data-act="slipremove" data-id="${id}">Delete slip</button></div>`);
  let b = null, msg = 'The photo needs a connection to open.';
  try { b = await Sync.getPhoto(x.photo); if (!b) msg = 'The photo hasn\'t synced from the other phone yet.'; } catch { /* offline */ }
  const el = $('#shot'); if (!el) return;
  if (b) { const url = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); el.innerHTML = `<img src="${url}" alt="Slip" data-act="zoom">`; } else el.innerHTML = `<p>${msg}</p>`;
}

/* ---------- adding many at once ---------- */
const PASTE = { bill: ['bills', 'One bill per line: name, amount, day of the month. Add "debit order" at the end if it goes off by itself.', 'Water, 500, 5\nInsurance, 350.50, 1, debit order'], cat: ['categories', 'One category per line: name, amount per month.', 'Groceries, 3000\nPets, 250'] };
function pasteSheet(c) {
  const [name, help, eg] = PASTE[c];
  show(topBar(`Paste ${name}`) + `<form class="f" data-paste="${c}" novalidate><p>${help}</p><label><span>Your list</span><textarea id="f-list" name="list" autocapitalize="off" spellcheck="false" placeholder="${esc(eg)}"></textarea></label><p class="err" role="alert"></p><button class="btn">Add them</button></form>`);
}
function savePaste(el) {
  const c = el.dataset.paste, err = el.querySelector('.err'), T = D.today(), ym = T.slice(0, 7), rows = [];
  const lines = el.querySelector('textarea').value.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) { err.textContent = 'Paste your list first.'; return; }
  for (const l of lines) {
    const p = l.split(',').map(x => x.trim()), amt = amount(p[1] ?? ''), bad = m => { err.textContent = `Nothing was added yet. ${m} in this line: ${l}`; };
    if (!p[0]) return bad('The name is missing');
    if (isNaN(amt)) return bad('The amount isn\'t clear');
    if (c === 'cat') { if (p.length > 2) return bad('There is an extra comma'); rows.push({ title: p[0], amount: amt }); continue; }
    if (!/^\d+$/.test(p[2] ?? '') || +p[2] < 1 || +p[2] > 31) return bad('The day must be from 1 to 31');
    if (p.length > 4 || (p[3] && !/^debit order$/i.test(p[3]))) return bad('Only "debit order" can come after the day');
    // A due day that has already passed this month starts next month, so it doesn't show as late.
    rows.push({ title: p[0], amount: amt, day: +p[2], freq: 'monthly', month: +T.slice(5, 7), auto: !!p[3], from: D.day(ym, +p[2]) < T ? D.month(ym, 1) : ym });
  }
  const have = new Set(all(c).map(x => x.title.trim().toLowerCase())); let n = all(c).length, added = 0, later = 0;
  for (const v of rows) {
    const k = v.title.toLowerCase(); if (have.has(k)) continue; have.add(k);
    add(c, c === 'cat' ? { ...v, n: n++ } : v, `${c}-${hash(k)}`); added++; if (v.from > ym) later++;
  }
  if (later && later === added) ui.month = D.month(ym, 1);
  const skip = rows.length - added; sheet.close();
  toast(`${added} added${skip ? `, ${skip} already there` : ''}`);
}

/* ---------- actions ---------- */
let toastTimer;
function toast(msg, undo) {
  // A dialog sits above everything, so the message goes inside it while one is open.
  (sheet.open ? sheet : document.body).append(toastEl);
  toastEl.textContent = msg; clearTimeout(toastTimer);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { undo(); toastEl.textContent = ''; }; toastEl.append(b); }
  toastTimer = setTimeout(() => { toastEl.textContent = ''; }, undo ? 6000 : 2200);
}
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
function shopFor(r, tag) {
  // The same tap on both phones gives the same ids, so nothing is listed twice.
  const lines = [...new Set(r.ingredients.split('\n').map(l => l.trim()).filter(Boolean))];
  lines.forEach(l => add('shop', { title: l, got: false }, `shop-${tag}-${hash(l)}`));
  return lines.length;
}
const A = {
  tab(id) { ui.tab = id; ui.month = null; render(); scrollTo(0, 0); },
  seg(id) { ui.seg[ui.tab] = id; render(); },
  notes() { ui.tab = 'notes'; render(); scrollTo(0, 0); },
  month(n) { ui.month = D.month(ui.month || D.today().slice(0, 7), +n); render(); },
  new(c, x) { openForm(c, fresh(c, x)); },
  edit(id) { const c = Object.keys(F).find(k => id.startsWith(k === 'spend' ? 'sp-' : k + '-')), r = get(id); if (c && r) openForm(c, r); },
  entry(id) { openForm('entry', fresh('entry', id)); },
  delete() { const id = form.id; del(id); sheet.close(); toast('Deleted', () => restore(id)); },
  close() { sheet.close(); },
  todo(id) { const t = get(id), on = !t.done; set(id, { done: on, doneOn: on ? D.today() : '' }); },
  got(id) { set(id, { got: !get(id).got }); },
  step(id) { set(id, { done: !get(id).done }); goalSheet(openGoal); },
  delstep(id) { del(id); goalSheet(openGoal); toast('Removed', () => { restore(id); if (sheet.open) goalSheet(openGoal); }); },
  goal: goalSheet, recipe: recipeSheet, meal: mealSheet, settings: settingsSheet, setup: setupSheet, paste: pasteSheet, slip: slipSheet,
  snap() { picker.click(); },
  taxyear(n) { ui.taxYear = (ui.taxYear || taxYear(D.today())) + +n; render(); },
  taxonly() { ui.taxOnly = !ui.taxOnly; render(); },
  zoom() { sheet.querySelector('.shot').classList.toggle('big-shot'); },
  slipskip() { slip?.skip?.(); },
  slipadd() { slip.items.push({ name: '', amount: '', cat: slip.rest, auto: slip.rest }); reviewSheet(); $(`#sl-name-${slip.items.length - 1}`).focus(); },
  slipdel(i) { slip.items.splice(+i, 1); reviewSheet(); },
  slipclear() { slip.items = []; reviewSheet(); },
  sliptax(id) { set(id, { tax: !get(id).tax }); sheet.querySelector('.tick').setAttribute('aria-checked', !!get(id).tax); },
  slipremove(id) {
    const ids = [id, ...all('spend').filter(x => x.slip === id).map(x => x.id)], pays = all('pay').filter(p => p.slip === id && p.paid).map(p => p.id);
    ids.forEach(del); pays.forEach(p => set(p, { paid: false })); sheet.close();
    toast('Slip and its spending deleted', () => { ids.forEach(restore); pays.forEach(p => set(p, { paid: true })); });
  },
  pay(id, ym) {
    const b = get(id), pid = payId(b, ym), on = !get(pid)?.paid;
    add('pay', { bill: id, month: ym, amount: b.amount, paid: on, on: on ? D.today() : '' }, pid);
    if (on) toast(`${b.title} paid`, () => set(pid, { paid: false }));
  },
  chore(id) {
    const h = get(id), T = D.today(), was = { next: h.next, done: !!h.done, last: h.last || '' };
    let next = h.next;
    if (h.unit !== 'once' && h.every >= 1) {
      if (h.kind === 'renewal') { let n = 0; do next = D.add(h.next, h.every * ++n, h.unit); while (next <= T); }
      else next = D.add(T, h.every, h.unit);
    }
    set(id, { next, last: T, done: h.unit === 'once' }); toast(h.unit === 'once' ? 'Done' : `Done. Next: ${D.near(next)}`, () => set(id, was));
  },
  setmeal(d, r) { add('meal', { recipe: r, text: '', shopped: '' }, `meal-${d}`); sheet.close(); },
  shopweek() {
    const T = D.today(); let n = 0;
    for (let i = 0; i < 7; i++) { const d = D.days(T, i), m = mealOn(d); if (m?.r?.ingredients && m.shopped !== m.recipe) { n += shopFor(m.r, d); set(m.id, { shopped: m.recipe }); } }
    toast(`${n} items added to the list`);
  },
  shoprecipe(id) { const n = shopFor(get(id), id); sheet.close(); toast(`${n} items added to the list`); },
  cleargot() { const ids = all('shop').filter(i => i.got).map(i => i.id); ids.forEach(del); toast('Trolley cleared', () => ids.forEach(restore)); },
  sync() { Sync.now(); },
  demo() { loadDemo(); render(); scrollTo(0, 0); },
  leave() { location.reload(); },
  forget() {
    show(topBar('Remove everything?') + `<div class="body"><p>${Store.pending() ? 'Some changes haven\'t synced yet and would be lost. ' : ''}This removes the key and all information from this phone. The copy on GitHub and on the other phone stays.</p><button class="btn" data-act="forgetyes">Remove from this phone</button><button class="btn alt" data-act="close">Keep it</button></div>`);
  },
  async forgetyes() { await Store.forget(); location.reload(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) { if (e.target === sheet && !slip) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top) sheet.close(); } return; }
  if (b.tagName === 'A') e.preventDefault();
  A[b.dataset.act]?.(b.dataset.id, b.dataset.x);
});
const quickAdd = {
  todo: t => add('todo', { title: t, due: '', who: '' }), shop: t => add('shop', { title: t, got: false }),
  step: t => { add('step', { goal: openGoal, title: t, done: false, n: Date.now() }); goalSheet(openGoal); },
  meal: (t, el) => { add('meal', { recipe: '', text: t, shopped: '' }, `meal-${el.dataset.day}`); sheet.close(); },
};
document.addEventListener('submit', async e => {
  e.preventDefault(); const el = e.target, err = el.querySelector('.err');
  if (el.dataset.quick) {
    const k = el.dataset.quick, inp = el.querySelector('input'), t = inp.value.trim(); if (!t) return;
    inp.value = ''; quickAdd[k](t, el); if (k !== 'meal') { render(); $(`#q-${k}`)?.focus(); } return;
  }
  if ('form' in el.dataset) return saveForm(el);
  if ('slip' in el.dataset) return saveSlip(el);
  if ('paste' in el.dataset) return savePaste(el);
  const v = Object.fromEntries(new FormData(el)); for (const k in v) v[k] = String(v[k]).trim();
  if ('settings' in el.dataset) {
    const inc = v.income === '' ? '' : amount(v.income); if (Number.isNaN(inc)) { err.textContent = 'Money in needs a number.'; return; }
    const s = settings(), patch = { p1: v.p1, p2: v.p2, income: inc };
    for (const k in patch) if (String(patch[k]) === String(s[k] ?? '')) delete patch[k];
    if (Object.keys(patch).length) add('settings', patch, 'settings');
    Store.me = v.me === s.p1 ? v.p1 : v.me === s.p2 ? v.p2 : v.me || Store.me; sheet.close(); toast('Saved'); return;
  }
  if ('setup' in el.dataset) {
    const btn = el.querySelector('.btn'); err.textContent = ''; btn.disabled = true; btn.textContent = 'Checking\u2026';
    try {
      const first = !Store.conn;
      await Sync.check(v); await Store.connect(v); if (first) Sync.start(); await Sync.now(); render();
      if (Sync.state !== 'ok') toast(Sync.message); else if (first) settingsSheet(); else { sheet.close(); toast('Connected'); }
    } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Connect'; }
  }
});
sheet.addEventListener('close', () => { document.body.append(toastEl); form = null; openGoal = ''; reading++; if (slip?.url) URL.revokeObjectURL(slip.url); slip = null; sheet.innerHTML = ''; render(); });

/* ---------- drawing ---------- */
let waiting = false;
function render() {
  waiting = false;
  if (!Store.demo && !Store.conn) return welcome();
  const c = `var(--${(TABS[ui.tab] || TABS.food)[1]})`, nav = $('#tabs'); document.body.style.setProperty('--c', ui.tab === 'notes' ? 'var(--yellow)' : c);
  nav.style.display = ''; nav.hidden = false;
  nav.innerHTML = Object.entries(TABS).map(([k, [t]]) => `<button data-act="tab" data-id="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}><span>${icon(k)}</span>${t}</button>`).join('');
  const bad = !Store.demo && (Store.saveFailed || ['key', 'data'].includes(Sync.state));
  main.innerHTML = V[ui.tab]() + (Store.demo ? '<p class="demo">Everything here is made up. Changes disappear when you close it.</p>' : bad ? `<p class="demo late">${esc(syncText())}</p>` : '');
}
// Don't redraw under someone's fingers while they are typing.
const typing = () => main.contains(document.activeElement) && document.activeElement.matches('input') && document.activeElement.value;
const refresh = () => { if (typing()) waiting = true; else render(); };
main.addEventListener('focusout', () => setTimeout(() => { if (waiting && !typing()) render(); }, 200));
Store.onChange(refresh);
let shown = 'idle';
Sync.onState(() => { const el = $('#sync'); if (el) el.textContent = syncText(); if (Sync.state !== 'busy' && Sync.state !== shown) { shown = Sync.state; refresh(); } });
let day = D.today(); const newDay = () => { if (D.today() !== day) { day = D.today(); refresh(); } };
setInterval(newDay, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

(async () => {
  if (window.PREVIEW) { loadDemo(); render(); return; }
  if ('serviceWorker' in navigator) {
    const had = navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !sheet.open && !typing() && !Store.demo) location.reload(); });
  }
  try { await Store.init(); } catch { main.innerHTML = '<p class="none">This phone is blocking storage, so the app can\'t start. Turn off Private Browsing and try again.</p>'; return; }
  render(); if (Store.conn) Sync.start();
})();
}
