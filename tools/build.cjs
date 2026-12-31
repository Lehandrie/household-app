// Writes sw.js with a version that changes whenever any app file changes.
// With a path argument it also writes a single-file preview (made-up data only).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
process.chdir(path.join(__dirname, '..'));
const JS = ['merge.js', 'lib.js', 'store.js', 'sync.js', 'slips.js', 'demo.js', 'app.js'];
const files = ['index.html', 'app.css', ...JS, 'manifest.webmanifest', 'fonts/caprasimo.woff2', 'fonts/nunito.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const h = crypto.createHash('sha256'), tpl = fs.readFileSync('sw.template.js', 'utf8'); h.update(tpl); files.forEach(f => h.update(fs.readFileSync(f)));
fs.writeFileSync('sw.js', tpl.replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(['./', ...files.slice(1)])));
if (process.argv[2]) {
  const css = fs.readFileSync('app.css', 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')})`);
  const js = JS.map(f => `<script>\n${fs.readFileSync(f, 'utf8')}</script>`).join('\n');
  fs.writeFileSync(process.argv[2], `<!DOCTYPE html>
<html lang="en-ZA"><head><meta charset="utf-8"><title>Household app preview</title>
<meta name="claude:search" content="A phone app preview for a two-person household, filled with made-up information. Browse today's list, plans, goals, chores, monthly budget, bills, recipes, shopping and notes. Warm sunset colours with a balcony scene.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>${css}</style></head>
<body><main id="main"></main><nav id="tabs" aria-label="Sections"></nav><dialog id="sheet"></dialog><div id="toast" role="status"></div>
<script>window.PREVIEW = true</script>
${js}</body></html>`);
}
