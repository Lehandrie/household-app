// Reads till slips on the phone itself. Photos are never sent to a reading service.
const Slips = (() => {
  const SHOPS = [
    ['Checkers', /checkers|sixty\s?60/i], ['Pick n Pay', /pick\s*.?n.?\s*pay|\bpnp\b/i], ['Woolworths', /woolworths/i], ['Spar', /\b(super|kwik)?\s?spar\b/i], ['Shoprite', /shoprite/i], ['Food Lover\'s', /food\s?lover/i], ['Makro', /\bmakro\b/i], ['Boxer', /\bboxer\b/i],
    ['Engen', /\bengen\b/i, 'fuel'], ['Sasol', /\bsasol\b/i, 'fuel'], ['Shell', /\bshell\b/i, 'fuel'], ['Astron', /astron|caltex/i, 'fuel'], ['TotalEnergies', /total\s?energies/i, 'fuel'], ['BP', /\bbp\b/i, 'fuel'],
    ['Dis-Chem', /dis.?chem/i, 'health'], ['Clicks', /\bclicks\b/i, 'health'], ['Absolute Pets', /absolute\s?pets/i, 'pets'], ['Pet shop', /\bpet\s?(shop|world|heaven)|animal\s?worx|\bvet(erinary)?\b/i, 'pets'],
    ['McDonald\'s', /mc\s?donald/i, 'eating'], ['KFC', /\bkfc\b/i, 'eating'], ['Wimpy', /\bwimpy\b/i, 'eating'], ['Steers', /\bsteers\b/i, 'eating'], ['Debonairs', /debonairs/i, 'eating'], ['Nando\'s', /nando/i, 'eating'], ['Restaurant', /restaurant|\bcafe\b|coffee\s?shop/i, 'eating'],
    ['Mr Price', /mr\s?p(rice)?\b/i, 'shopping'], ['Pep', /\bpep\b/i, 'shopping'], ['Takealot', /takealot/i, 'shopping'], ['Builders', /\bbuilders\b/i, 'shopping'], ['Leroy Merlin', /leroy/i, 'shopping'],
  ];
  // Kind of thing -> words on the slip -> which of your categories it belongs in (or a new one).
  const KINDS = {
    pets: [/\b(dog|cat|puppy|kitten|pet|whiskas|purina|pedigree|bobtail|royal canin|hills|eukanuba|iams|friskies|husky|catmor|montego|ultra ?dog|litter|frontline|nexgard|bravecto)\b/i, /\b(pets?|dogs?|cats?)\b/i, 'Pets'],
    cleaning: [/\b(domestos|jik|handy ?andy|sunlight|skip|omo|ariel|surf|sta.?soft|comfort|harpic|toilet duck|bleach|dishwash\w*|detergent|washing (powder|liquid)|cleaner|disinfect\w*|sponge|scourer|refuse|bin bags?|black bags?|mr min|windolene|vanish|dettol|toilet ?(paper|rolls?|tissue)|t\/?paper|2ply|baby ?soft|twinsaver|roller towel|paper towel|fabric soft\w*|finish|air fresh\w*|glade|airwick|doom|mop|broom)\b/i, /clean|household/i, 'Cleaning products'],
    health: [/\b(panado|disprin|corenza|allergex|vitamin\w*|probiotic\w*|plasters?|bandage|cough|syrup|tablets?|capsules?|caps|gaviscon|rennie|immodium|imodium|nurofen|myprodol|grand.?pa|script|dispens\w*|med ?lemon|strepsils)\b/i, /health|pharm|medic/i, 'Health and pharmacy'],
    beauty: [/\b(shampoo|conditioner|body wash|shower gel|deo(dorant)?|roll.?on|toothpaste|toothbrush|colgate|aquafresh|sensodyne|lotion|nivea|dove|vaseline|razor|gillette|tampons?|pads|lil.?lets|always|kotex|mascara|lipstick|nail|hair|facial|face wash|sunscreen|perfume|soap)\b/i, /beauty|hair|toiletr|personal/i, 'Toiletries'],
    fuel: [/\b(unleaded|ulp|diesel|50ppm|ulp ?9[35]|petrol|v-?power|litres?)\b/i, /fuel|petrol|garage/i, 'Petrol'],
    power: [/\b(electricity|prepaid elec\w*|kwh)\b/i, /electric|power|water/i, 'Electricity'],
    airtime: [/\b(airtime|data bundle|vodacom|mtn|cell ?c|telkom)\b/i, /airtime|data|phone/i, 'Airtime and data'],
    eating: [null, /eating|restaurant|take.?away|dining/i, 'Eating out'],
    shopping: [null, /shopping|clothes|general/i, 'Shopping'],
    groceries: [null, /grocer|food/i, 'Groceries'],
  };
  const norm = s => String(s).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\b[A-Z]{1,2}\b/g, ' ').replace(/ +/g, ' ').trim();
  function near(a, b) {
    if (a === b) return true;
    if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 3) return false;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return p[b.length] <= Math.max(1, Math.floor(Math.min(a.length, b.length) * .18));
  }
  // rules: [{key, cat}] learned from corrections; cats: [{id, title}]. Returns a category id, or "new:Name".
  function categorise(name, shopKind, cats, rules) {
    const key = norm(name), rule = key && (rules.find(r => r.key === key) || rules.find(r => near(r.key, key)));
    if (rule && cats.some(c => c.id === rule.cat)) return rule.cat;
    const kind = Object.keys(KINDS).find(k => KINDS[k][0]?.test(name)) || shopKind || 'groceries';
    return cats.find(c => KINDS[kind][1].test(c.title))?.id || `new:${KINDS[kind][2]}`;
  }

  const PRICE = /(-)?\s*R?\s*(\d{1,3}(?:[ ,]\d{3})+|\d{1,6})\s?[.,]\s?(\d{2})\s*(-)?(?!\s*(?:kg|g|ml|lt?|ea|%)\b|\s*%|\s*[@xX]\s)(?:\s*[^\d\s]{1,3}){0,4}\s*$/;
  const priceOf = l => { const m = PRICE.exec(l); return m ? { value: +(m[2].replace(/[ ,]/g, '') + '.' + m[3]) * (m[1] || m[4] ? -1 : 1), before: l.slice(0, m.index).trim() } : null; };
  const TOTAL = /\b(t[o0]tal|amount due|balance due|due vat incl|to pay)\b/i, NOT_TOTAL = /sub|vat\b(?!.*incl)|tax|items?\b|saving|saved|discount|points|litre|qty/i;
  const SKIP = /\b(sub.?t[o0]tal|vat|tax|change|cash|card|visa|master ?card|debit|credit|eft|tender\w*|round\w*|balance|points|saved|savings|smart ?shopper|xtra ?savings|auth|invoice|till|cashier|tel|items?)\b/i;
  const MON = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
  function findDate(text, today) {
    const out = [], add = (y, m, d) => { y = +y < 100 ? 2000 + +y : +y; const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const t = new Date(s + 'T00:00:00Z'); if (!isNaN(t) && t.toISOString().slice(0, 10) === s && s <= today && s > `${today.slice(0, 4) - 2}`) out.push(s); };
    for (const m of text.matchAll(/\b(20\d\d)[-\/. ](\d{1,2})[-\/. ](\d{1,2})\b/g)) add(m[1], m[2], m[3]);
    for (const m of text.matchAll(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d\d)\b/g)) add(m[3], m[2], m[1]);
    for (const m of text.matchAll(/\b(\d{1,2})[-\/. ]?([A-Z]{3})[A-Z]*[-\/. ']?(20\d\d|\d\d)\b/gi)) { const i = MON.indexOf(m[2].toUpperCase()); if (i >= 0) add(m[3], i + 1, m[1]); }
    if (!out.length) for (const m of text.matchAll(/\b(\d\d)[-\/.](\d\d)[-\/.](\d\d)\b/g)) { add(m[3], m[2], m[1]); add(m[1], m[2], m[3]); }
    return out.sort().pop() || '';
  }
  function parse(text, today) {
    const lines = text.split('\n').map(l => l.replace(/[|_~\u201c\u201d"]/g, ' ').replace(/ +/g, ' ').trim()).filter(Boolean), head = lines.slice(0, 8).join('\n');
    const hit = SHOPS.find(s => s[1].test(head)) || SHOPS.find(s => s[0] !== 'BP' && s[0] !== 'Restaurant' && s[1].test(text));
    const shop = hit?.[0] || lines.slice(0, 5).find(l => (l.match(/[A-Z]/gi) || []).length >= 5) || '';
    let end = lines.length, total = 0;
    lines.forEach((l, i) => { if (!TOTAL.test(l) || NOT_TOTAL.test(l.replace(/\(.*?\)/g, ''))) return; const p = priceOf(l) || (lines[i + 1] && !/[a-z]{3}/i.test(lines[i + 1]) && priceOf(lines[i + 1])); if (p && p.value > total) { total = p.value; end = Math.min(end, i); } });
    if (!total) lines.forEach(l => { const p = /\b(card|eft|visa|master ?card|debit|sale|amount|paid)\b/i.test(l) && priceOf(l); if (p && p.value > total) total = p.value; });
    const sub = lines.findIndex(l => /sub.?t[o0]tal/i.test(l)); if (sub > 0) end = Math.min(end, sub);
    const items = []; let name = '';
    for (const l of lines.slice(0, end)) {
      const p = priceOf(l);
      if (!p) { name = /[a-z]{3}/i.test(l) && !SKIP.test(l) ? l : ''; continue; }
      const qty = /^\W*\d+([.,]\d+)?\s*(kg|ea)?\s*[@xX*]/.test(p.before), own = p.before.replace(/\s+\d+([.,]\d+)?\s*(kg|ea)?\s*[@xX]\s*R?\s*[\d.,]+\s*$/i, '').trim(), letters = /[a-z]{3}/i.test(own);
      if (p.value < 0 || /discount|promo|\bless\b|saving/i.test(own)) { const last = items.at(-1); if (last) last.amount = Math.round((last.amount - Math.abs(p.value)) * 100) / 100; name = ''; continue; }
      if (SKIP.test(own) && !/card holder/i.test(own)) { name = ''; continue; }
      const title = !qty && letters ? own : name; name = '';
      if (title && p.value > 0 && (!total || p.value <= total)) items.push({ name: title.replace(/^[\W\d]+(?=[A-Z]{2})/i, '').slice(0, 60), amount: p.value });
    }
    const kind = hit?.[2] || (KINDS.fuel[0].test(text) ? 'fuel' : '');
    return { shop, kind, date: findDate(text, today), total, items };
  }

  /* ---------- picture and reading ---------- */
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  async function load(file) {
    const url = URL.createObjectURL(file);
    try { const im = new Image(); im.src = url; await im.decode(); return im; } finally { URL.revokeObjectURL(url); }
  }
  function draw(im, max, min = 0) {
    const long = Math.max(im.naturalWidth, im.naturalHeight), k = Math.min(max / long, Math.max(1, min / Math.min(im.naturalWidth, im.naturalHeight)));
    const c = canvasOf(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height); return c;
  }
  // The copy that is kept: clear enough to read, small enough to sync.
  async function photo(im) {
    const c = draw(im, 1800), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .62)); c.width = 0; return blob.arrayBuffer();
  }
  // Even out shadows: compare each dot with the average brightness around it.
  function clean(im, crop = true) {
    const c = draw(im, 2600, 900), x = c.getContext('2d'), { width: w, height: h } = c, d = x.getImageData(0, 0, w, h), p = d.data, g = new Uint8ClampedArray(w * h), S = new Float64Array((w + 1) * (h + 1));
    for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
    for (let y = 0; y < h; y++) { let row = 0; for (let i = 0; i < w; i++) { row += g[y * w + i]; S[(y + 1) * (w + 1) + i + 1] = S[y * (w + 1) + i + 1] + row; } }
    const r = Math.max(12, Math.round(w / 40));
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const x0 = Math.max(0, i - r), x1 = Math.min(w, i + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      const avg = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      const v = Math.max(0, Math.min(255, (g[y * w + i] / avg - .62) * 255 / .3)), k = (y * w + i) * 4; p[k] = p[k + 1] = p[k + 2] = v;
    }
    const edge = crop && paper(g, w, h);
    if (edge) for (let y = 0; y < h; y++) { const [l, q] = edge(y); for (let i = 0; i < w; i++) if (i < l || i > q) { const k = (y * w + i) * 4; p[k] = p[k + 1] = p[k + 2] = 255; } }
    x.putImageData(d, 0, 0); return straighten(c, p);
  }
  // Find the slip itself (the biggest bright patch) so the table around it is ignored.
  function paper(g, w, h) {
    const s = Math.max(1, Math.round(w / 300)), W = Math.floor(w / s), H = Math.floor(h / s), m = new Uint8Array(W * H), hist = new Float64Array(256);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { let t = 0; for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) t += g[(y * s + a) * w + i * s + b]; hist[m[y * W + i] = Math.round(t / s / s)]++; }
    let all = 0, n = 0, t = 0, best = 0, cut = 0, gap = 0; for (let i = 0; i < 256; i++) all += i * hist[i];
    for (let i = 0; i < 255; i++) { n += hist[i]; t += i * hist[i]; const o = m.length - n; if (!n || !o) continue; const d = (all - t) / o - t / n, v = n * o * d * d; if (v > best) { best = v; cut = i; gap = d; } }
    if (gap < 65) return null;
    const seen = new Uint8Array(m.length); let big = [];
    for (let i = 0; i < m.length; i++) { if (seen[i] || m[i] <= cut) continue; const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) { const c = q[k], cx = c % W; for (const z of [cx ? c - 1 : -1, cx < W - 1 ? c + 1 : -1, c - W, c + W]) if (z >= 0 && z < m.length && !seen[z] && m[z] > cut) { seen[z] = 1; q.push(z); } } if (q.length > big.length) big = q; }
    if (big.length < m.length * .08) return null;
    const lo = new Array(H).fill(W), hi = new Array(H).fill(-1);
    for (const c of big) { const y = c / W | 0, i = c % W; if (i < lo[y]) lo[y] = i; if (i > hi[y]) hi[y] = i; }
    const top = lo.findIndex(v => v < W), end = H - 1 - [...lo].reverse().findIndex(v => v < W);
    return y => { const r = Math.min(H - 1, y / s | 0); return r < top + 3 || r > end - 3 || hi[r] < 0 ? [1e9, 0] : [(lo[r] ? lo[r] + 3 : 0) * s, (hi[r] < W - 1 ? hi[r] - 2 : W + 1) * s]; };
  }
  // Turn the picture until the lines of text are level, then trim the empty edges.
  function straighten(c, p) {
    const { width: w, height: h } = c, s = Math.max(2, Math.round(w / 500)), pts = [];
    for (let y = 0; y < h; y += s) for (let i = 0; i < w; i += s) if (p[(y * w + i) * 4] < 110) pts.push(i - w / 2, y - h / 2);
    if (pts.length < 200) return c;
    const score = deg => { const a = deg * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a), off = (w + h) / 2, bins = new Float64Array(Math.ceil(2 * off / s) + 2); for (let k = 0; k < pts.length; k += 2) bins[(pts[k] * sn + pts[k + 1] * cs + off) / s | 0]++; let t = 0; for (let k = 1; k < bins.length; k++) t += (bins[k] - bins[k - 1]) ** 2; return t; };
    let deg = 0, top = score(0); for (const [from, to, step] of [[-10, 10, .5], [-.4, .4, .1]]) { const mid = step < .5 ? deg : 0; for (let d = from; d <= to; d += step) { const v = score(mid + d); if (v > top * 1.001) { top = v; deg = mid + d; } } }
    const a = deg * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let k = 0; k < pts.length; k += 2) { const u = pts[k] * cs - pts[k + 1] * sn, v = pts[k] * sn + pts[k + 1] * cs; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const pad = 24, out = canvasOf(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad), z = out.getContext('2d');
    z.fillStyle = '#fff'; z.fillRect(0, 0, out.width, out.height); z.translate(pad - x0, pad - y0); z.rotate(a); z.drawImage(c, -w / 2, -h / 2); c.width = 0; return out;
  }
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('engine')); }; document.head.append(s); });
  async function read(im, progress) {
    if (!window.Tesseract) await script('ocr/tesseract.min.js');
    const at = f => new URL('ocr/' + f, location.href).href; let w;
    const give = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 120000));
    try {
      return await Promise.race([give, (async () => {
        w = await Tesseract.createWorker('eng', 1, { workerPath: at('worker.min.js'), corePath: at('core.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', logger: m => m.status === 'recognizing text' && progress(m.progress), errorHandler: () => {} });
        await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '0', user_defined_dpi: '200' });
        const go = async crop => { const c = clean(im, crop), r = await w.recognize(c); c.width = 0; return r.data.text; };
        const one = await go(true); if (parse(one, '9999').total) return one;
        const two = await go(false); return parse(two, '9999').total ? two : one;
      })()]);
    } finally { w?.terminate(); }
  }
  return { parse, categorise, norm, load, photo, clean, read };
})();
if (typeof module !== 'undefined') module.exports = Slips;
