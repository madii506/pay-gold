// a tour of a page with screenshots: node dev/tour.cjs <path> <w> <h> <out-prefix> <stops> [first-wait-ms]
// stops: comma-separated: an element id (scrolled to its top), "y:<px>", "p:<0..1 of the hero pin>", or "+click:<selector>" / "+type:<selector>=<text>" / "+wait:<ms>" actions
const { chromium } = require('playwright');
(async () => {
  const [path = '/', w = '1440', h = '900', out = 'dev/shots/x', stops = '', first = '4500'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const mobile = +w < 600;
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF || (mobile ? 2 : 1)), hasTouch: mobile, isMobile: mobile });
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  await p.goto('http://localhost:' + (process.env.PORT || 8990) + path, { waitUntil: 'load' });
  
  await p.waitForTimeout(+first);
  let n = 0;
  for (const s of stops.split(',').filter(Boolean)) {
    if (s.startsWith('+click:')) { await p.click(s.slice(7)).catch(e => errs.push('click ' + s + ': ' + e.message.slice(0, 80))); await p.waitForTimeout(900); continue; }
    if (s.startsWith('+type:')) { const [sel, txt] = s.slice(6).split('='); await p.fill(sel, txt).catch(e => errs.push('type ' + s + ': ' + e.message.slice(0, 80))); await p.waitForTimeout(300); continue; }
    if (s.startsWith('+press:')) { await p.keyboard.press(s.slice(7)); await p.waitForTimeout(900); continue; }
    if (s.startsWith('+hover:')) { await p.hover(s.slice(7)).catch(e => errs.push('hover ' + s + ': ' + e.message.slice(0, 80))); await p.waitForTimeout(700); continue; }
    if (s.startsWith('+wait:')) { await p.waitForTimeout(+s.slice(6)); continue; }
    if (s.startsWith('+eval:')) { await p.evaluate(s.slice(6)).catch(e => errs.push('eval: ' + e.message.slice(0, 80))); await p.waitForTimeout(250); continue; }
    if (s.startsWith('+draw:')) { const box = await p.locator(s.slice(6)).boundingBox(); if (box) { await p.mouse.move(box.x + box.width * .15, box.y + box.height * .62); await p.mouse.down(); for (let i = 0; i <= 40; i++) { const u = i / 40; await p.mouse.move(box.x + box.width * (.15 + u * .6), box.y + box.height * (.55 - Math.sin(u * 9) * .16 - u * .1)); } await p.mouse.up(); await p.waitForTimeout(500); } continue; }
    if (s.startsWith('shot')) { await p.screenshot({ path: `${out}-${String(++n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 84 }); continue; }
    await p.evaluate(st => {
      let y = 0;
      if (st.startsWith('y:')) y = +st.slice(2);
      else if (st.startsWith('p:')) { const pin = document.getElementById('hpin'); y = (pin.offsetHeight - innerHeight) * +st.slice(2); }
      else { const [id, off = '0'] = st.split('@'); const e = document.getElementById(id); if (e) y = e.getBoundingClientRect().top + scrollY + (+off); }
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
    }, s);
    await p.waitForTimeout(2600);
    await p.screenshot({ path: `${out}-${String(++n).padStart(2, '0')}-${s.replace(/[^a-z0-9]+/gi, '')}.jpg`, type: 'jpeg', quality: 84 });
  }
  const over = await p.evaluate(() => { const vw = document.documentElement.clientWidth; const bad = []; document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed') { const s = (e.className && e.className.baseVal === undefined ? e.className : e.tagName) + ''; if (!e.closest('.sheet,#fx,.feed,.tabs,.cmp')) bad.push(s.slice(0, 40) + ' ' + Math.round(r.left) + '→' + Math.round(r.right)); } }); return { docW: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 10) }; });
  console.log(JSON.stringify({ path, w, errs: errs.slice(0, 14), over }));
  await b.close();
})();
