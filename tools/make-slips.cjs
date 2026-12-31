// Draws made-up till slips as if photographed: tilted, shadowed, grainy.
module.exports = async (browser, date, { ink = '#4a4a52', table = '#6b5747', turn = -1.6, blur = .7 } = {}) => {
  const L = (a, b) => a.padEnd(28) + b.padStart(9), out = {};
  const slips = {
    shop: ['      CHECKERS HYPER', '   VAT NO 4000000000', '  TEL 012 555 0100', '', L('FULL CREAM MILK 2L', '36.99'), L('WHISKAS CAT FOOD 1.4KG', '129.99'), L('DOMESTOS BLEACH 750ML', '42.99'), L('BROWN BREAD 700G', '18.99'), 'BANANAS LOOSE', L('  1.234 kg @ 19.99', '24.67'), L('SUNLIGHT DISHWASHING 750', '39.99'), L('CHICKEN BREASTS 1KG', '94.99'), L('XTRA SAVINGS DISCOUNT', '-10.00'), '', L('SUBTOTAL', '378.61'), L('TOTAL', '378.61'), L('CARD', '378.61'), L('CHANGE', '0.00'), '', `${date.slice(8)}/${date.slice(5, 7)}/${date.slice(0, 4)} 14:22  TILL 07`],
    fuel: ['     ENGEN SUNSET MOTORS', '   VAT NO 4000000001', '', 'PUMP 4  UNLEADED 95', '34.53 LITRES @ 23.17', '', L('TOTAL', 'R 800.00'), L('VISA', '800.00'), '', `${date} 07:41`] };
  for (const [k, lines] of Object.entries(slips)) {
    const p = await browser.newPage({ viewport: { width: 1000, height: 1500 }, deviceScaleFactor: 1.5 });
    await p.setContent(`<body style="margin:0;background:${table};height:1500px;overflow:hidden"><pre style="position:absolute;left:120px;top:70px;margin:0;padding:50px 34px;background:#f1eee6;color:${ink};font:600 29px/1.55 'DejaVu Sans Mono',monospace;transform:rotate(${turn}deg) skewX(.6deg);filter:blur(${blur}px);width:690px">${lines.join('\n')}</pre><div style="position:absolute;inset:0;background:linear-gradient(115deg,#0000 35%,#0006)"></div><canvas id=n width=1000 height=1500 style="position:absolute;inset:0;opacity:.16"></canvas><script>const x=n.getContext('2d'),d=x.createImageData(1000,1500);for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=Math.random()*255;d.data[i+3]=255}x.putImageData(d,0,0)</script>`);
    out[k] = await p.screenshot({ type: 'jpeg', quality: 70 }); await p.close();
  }
  return out;
};
