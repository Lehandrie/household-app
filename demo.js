// Made-up household for trying the app out. Nothing here is real.
function loadDemo() {
  Store.startDemo();
  const T = D.today(), d = n => D.days(T, n), ym = T.slice(0, 7), dom = +T.slice(8), a = Store.add;
  a('settings', { p1: 'Sam', p2: 'Alex', income: 52000 }, 'settings'); Store.me = 'Sam';
  a('todo', { title: 'Reply to the letting agent', due: T, who: 'Sam' });
  a('todo', { title: 'Book the cat into the cattery', due: d(3), who: 'Alex' });
  a('todo', { title: 'Return library books', due: '', who: '' });
  a('event', { title: 'Supper at the Naidoos', kind: 'event', date: T, time: '18:30', place: 'Take dessert' });
  a('event', { title: 'Vet: Mango\'s vaccinations', kind: 'event', date: d(2), time: '09:15', who: 'Alex' });
  a('event', { title: 'Weekend in the Drakensberg', kind: 'trip', date: d(16), end: d(18), place: 'Champagne Valley', notes: 'Pack hiking boots\nDog sitter confirmed' });
  a('event', { title: 'Mum\'s birthday', kind: 'date', date: D.months(d(9), -12), yearly: true });
  a('event', { title: 'Our anniversary', kind: 'date', date: D.months(d(47), -60), yearly: true });
  const g = (v, es) => { const id = a('goal', v); es.forEach((n, i) => a('entry', { goal: id, amount: n, date: d(-30 * (es.length - i)) })); return id; };
  g({ title: 'Mozambique holiday', kind: 'money', target: 24000, by: d(150) }, [4000, 3500, 4000, 3500]);
  g({ title: 'Emergency fund', kind: 'money', target: 60000, by: '' }, [20000, 5000, 5000, 6500]);
  g({ title: 'Walk 500 km together', kind: 'number', target: 500, unit: 'km', by: d(120) }, [62, 71, 58, 44, 77]);
  const s = g({ title: 'Make the balcony lovely', kind: 'steps', by: d(60) }, []);
  [['Choose planters', 1], ['Plant herbs', 1], ['Hang the lights', 0], ['Find two chairs', 0]].forEach(([title, x], i) => a('step', { goal: s, title, done: !!x, n: i }));
  const h = (kind, title, every, unit, next, more) => a('home', { kind, title, every, unit, next, ...more });
  h('chore', 'Clean the bathroom', 1, 'weeks', T, { who: 'Alex' }); h('chore', 'Change the bedding', 2, 'weeks', d(1), { who: 'Sam' }); h('chore', 'Take out recycling', 1, 'weeks', d(4), {});
  h('upkeep', 'Clean the aircon filter', 3, 'months', d(12), {}); h('upkeep', 'Test the smoke alarm', 6, 'months', d(40), {});
  h('pets', 'Tick and flea treatment', 1, 'months', d(-1), { who: 'Sam' }); h('pets', 'Order dog food', 4, 'weeks', d(6), {});
  h('renewal', 'Lease renewal', 1, 'years', d(58), { notes: 'Give notice two months ahead' }); h('renewal', 'Contents insurance', 1, 'years', d(24), { cost: 3480 }); h('renewal', 'Car licence disc', 1, 'years', d(83), { cost: 720 });
  const cats = [['Groceries', 8500], ['Eating out', 2400], ['Petrol', 3000], ['Pets', 1800], ['Fun', 2000]].map(([title, amt], i) => a('cat', { title, amount: amt, n: i }));
  [[0, 1840.5, 'Weekly shop'], [2, 780, 'Full tank'], [1, 465, 'Pizza night'], [3, 649, 'Dog food'], [0, 212.9, 'Bread, milk, fruit'], [0, 1625, 'Weekly shop'], [4, 320, 'Movies'], [1, 890, 'Birthday lunch'], [2, 810, 'Full tank'], [0, 1396.4, 'Weekly shop'], [3, 420, 'Vet pharmacy'], [4, 260, 'Paperbacks'], [0, 184, 'Farm stall']]
    .forEach(([c, amt, note], i, all) => a('spend', { cat: cats[c], amount: amt, note, date: D.day(ym, 1 + Math.floor(i * (dom - 1) / (all.length - 1))), who: i % 2 ? 'Alex' : 'Sam' }));
  const near = Math.min(28, dom + 1);
  [['Rent', 14500, 1, true], ['Medical aid', 5200, 1, true], ['Fibre internet', 899, 5], ['Cellphones', 1150, 15], ['Electricity', 1300, near]].forEach(([title, amt, day, auto], i) => {
    const id = a('bill', { title, amount: amt, day, freq: 'monthly', auto: !!auto, from: ym });
    if (day < dom && i < 4) a('pay', { bill: id, month: ym, amount: amt, paid: true, on: D.day(ym, day) }, `pay-${id}-${ym}`);
  });
  const r = (title, serves, mins, ingredients, method) => a('recipe', { title, serves, mins, ingredients, method });
  const R = [
    r('Lemon chicken tray bake', 2, 50, '4 chicken thighs\n2 lemons\n500 g baby potatoes\n1 red onion\nFresh thyme', 'Heat the oven to 200\u00b0C.\nToss everything with olive oil, salt and thyme.\nRoast for 45 minutes until golden.'),
    r('Butternut and feta pasta', 2, 35, '1 small butternut\n250 g pasta\n1 round feta\nSage leaves', 'Roast the butternut cubes until soft.\nBoil the pasta.\nToss together with feta and crisp sage.'),
    r('Bean chilli', 4, 40, '2 tins mixed beans\n2 tins tomatoes\n1 onion\n1 red pepper\nCumin and paprika', 'Fry the onion, pepper and spices.\nAdd tomatoes and beans, then simmer for 30 minutes.'),
    r('Prawn fried rice', 2, 20, '300 g prawns\n2 cups cooked rice\n2 eggs\nSpring onions\nSoy sauce', 'Fry the prawns and set aside.\nScramble the eggs, add rice and soy.\nFold in the prawns and spring onions.')];
  [[0, { recipe: R[0] }], [1, { recipe: R[1] }], [2, { text: 'Leftovers' }], [3, { recipe: R[2] }], [5, { text: 'Braai with friends' }]].forEach(([n, v]) => a('meal', { recipe: '', text: '', ...v }, `meal-${d(n)}`));
  ['Milk', 'Coffee beans', 'Dishwashing liquid', 'Bananas'].forEach((title, i) => a('shop', { title, got: i === 3 }));
  a('note', { title: 'Wi-Fi for guests', body: 'Network: SunsetFlat\nThe password is on the fridge.', pinned: true });
  a('note', { title: 'Present ideas', body: 'Mum: gardening gloves, a good teapot\nAlex\'s dad: that history of rugby book' });
  a('note', { title: 'When we\'re away', body: 'Feed the cat twice a day\nWater the balcony herbs\nBins go out on Tuesday night' });
}
