import { $, $$, RM, clamp, ASSETS, byKey, amount, num, usd, api, menu, config, boot, ago, short } from './core.js?v=3';
import { icon, ICONS } from './icons.js';
boot();

// ---------------------------------------------------------------- the hero word: what you can be paid in
{
  const s = $('#slot'), w = s ? $$('span', s) : []; let i = 0;
  if (w.length && !RM) setInterval(() => { const a = w[i]; a.classList.remove('on'); a.classList.add('out'); i = (i + 1) % w.length; const b = w[i]; b.classList.remove('out'); void b.offsetWidth; b.classList.add('on'); setTimeout(() => a.classList.remove('out'), 800); }, 2400);
}

// ---------------------------------------------------------------- the payroll feed: rows roll up, the one in the middle gets paid
{
  const feed = $('#feed');
  if (feed) {
    const seq = ['USDC', 'GOLD', 'SILVER', 'EURC', 'GOLD', 'USDC', 'SILVER'];
    const sub = { GOLD: 'physical gold · to your wallet', USDC: 'real dollars · to your wallet', SILVER: 'physical silver · to your wallet', EURC: 'real euros · to your wallet' };
    const ttl = { GOLD: 'Paid in gold', USDC: 'Paid in USDC', SILVER: 'Paid in silver', EURC: 'Paid in euros' };
    const row = k => { const d = document.createElement('div'); d.className = 'row'; d.innerHTML = `<span class="tile">${icon('env')}</span><span class="arrow"></span><span class="tile">${icon(byKey[k].icon)}</span><span class="tx"><b>${ttl[k]}</b><span>${sub[k]}</span></span><span class="when">:00</span><svg class="chk" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15"/><path d="M10.5 17.5l4.5 4.5 8.5-9"/></svg>`; return d; };
    seq.forEach(k => feed.appendChild(row(k)));
    const H = () => feed.firstElementChild.getBoundingClientRect().height + parseFloat(getComputedStyle(feed.firstElementChild).marginBottom);
    const light = () => { $$('.row', feed).forEach((r, j) => r.classList.toggle('lit', j === 2)); };
    light();
    if (!RM) setInterval(() => {
      if (document.hidden) return;
      const h = H(); feed.style.transition = 'transform 1s cubic-bezier(.2,.7,.1,1)'; feed.style.transform = `translateY(${-h}px)`;
      $$('.row', feed).forEach((r, j) => r.classList.toggle('lit', j === 3));
      setTimeout(() => { feed.style.transition = 'none'; feed.style.transform = 'none'; const f = feed.firstElementChild; f.classList.remove('lit'); feed.appendChild(f); light(); }, 1050);
    }, 2800);
  }
}

// ---------------------------------------------------------------- live prices, shared by the menu, the payslip and the units
let PX = { sol: null, a: {} };
const buys = (k, sol = 1) => { const p = PX.a[k]; return PX.sol && p ? sol * PX.sol / p : null; };
const live = menu().then(m => {
  PX.sol = m.sol ? m.sol.price : null;
  (m.assets || []).forEach(a => { PX.a[a.k] = a.price; PX[a.k] = a; });
  return m;
});

// ---------------------------------------------------------------- the payslip: pick an asset, it prints
{
  const ch = $('#chooser'), slip = $('#slip');
  if (ch && slip) {
    ch.innerHTML = ASSETS.map(a => `<button class="ch" data-k="${a.k}">${icon(a.icon)}<div><b>${a.name}</b><span>${a.sym} · ${a.issuer}</span></div></button>`).join('');
    const hh = () => { const d = new Date(), h = d.getHours(), f = x => String(x).padStart(2, '0'); return `${f(h)}:00–${f((h + 1) % 24)}:00`; };
    const draw = k => {
      const a = byKey[k], b = buys(k);
      $$('.ch', ch).forEach(e => e.classList.toggle('on', e.dataset.k === k));
      const L = [['employer', 'the PAY fee vault'], ['pay period', hh()], ['gross', "your share of this hour's fees"], ['split', 'your bag ÷ all eligible bags'], ['paid in', `${a.name} · ${a.sym}`], ['backed by', a.back], ['issuer', a.issuer], ['1 SOL buys', b ? amount(a, b) : 'live price offline'], ['sent to', 'your wallet'], ['claim step', 'none']];
      slip.innerHTML = `<h4><span>PAYSLIP</span><span>PAY</span></h4><div class="dash"></div>` + L.map(([x, y]) => `<div class="ln"><span>${x}</span><i></i><span>${y}</span></div>`).join('') +
        `<div class="dash"></div><div class="ln net"><span>net pay</span><i></i><span>your share, in ${a.unitLong}s</span></div><div class="stamp">PAID</div>`;
      slip.classList.remove('print'); void slip.offsetWidth; slip.classList.add('print');
      $$('.ln', slip).forEach((e, i) => setTimeout(() => e.classList.add('in'), RM ? 0 : 280 + i * 70));
      setTimeout(() => $('.stamp', slip).classList.add('on'), RM ? 0 : 280 + L.length * 70 + 260);
    };
    let cur = 'GOLD';
    ch.addEventListener('click', e => { const b = e.target.closest('.ch'); if (b) { cur = b.dataset.k; draw(cur); } });
    let shown = false; new IntersectionObserver(es => { if (es[0].isIntersecting && !shown) { shown = true; draw(cur); } }, { threshold: 0.25 }).observe(slip);
    live.then(() => { if (shown) draw(cur); });
  }
}

// ---------------------------------------------------------------- payday: the clock to the hour and today's 24 paydays
{
  const arc = $('#clkArc'), T = $('#clkT'), hours = $('#hours'), ticks = $('#clkTicks');
  if (arc && T) {
    let s = ''; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, r1 = 72, r2 = i % 5 ? 76 : 79; s += `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * r2}" y2="${100 - Math.cos(a) * r2}" stroke="rgba(148,204,252,${i % 5 ? .18 : .4})" stroke-width="${i % 5 ? 1 : 1.6}"/>`; }
    ticks.innerHTML = s;
    hours.innerHTML = Array.from({ length: 24 }, (_, i) => `<i data-h="${i}" title="${String(i).padStart(2, '0')}:00"></i>`).join('');
    const C = 2 * Math.PI * 88;
    const step = () => {
      const d = new Date(), sec = d.getMinutes() * 60 + d.getSeconds(), left = 3600 - sec;
      T.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
      arc.style.strokeDashoffset = (C * (1 - sec / 3600)).toFixed(1);
      const h = d.getHours(); $$('i', hours).forEach((e, i) => { e.classList.toggle('past', i < h); e.classList.toggle('now', i === h); });
    };
    step(); setInterval(step, 1000);
    config().then(c => { if (!(c.ca && c.keeper)) { $('#clkL').textContent = 'to the next hour'; } else { $('#clkL').textContent = 'to the next payday'; } });
    api('ledger').then(j => {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      (j.rounds || []).forEach(r => { const t = new Date(r.t * 1000); if (t >= today) { const e = $(`[data-h="${t.getHours()}"]`, hours); if (e) e.classList.add('paid'); } });
    }).catch(() => { });
  }
}

// ---------------------------------------------------------------- real units: what an amount of SOL buys right now
{
  const inp = $('#amt'), conv = $('#conv');
  if (inp && conv) {
    conv.innerHTML = ASSETS.map(a => `<div class="cv">${icon(a.icon)}<div><b data-c="${a.k}">—</b><span>${a.name} · ${a.unitLong}s</span></div></div>`).join('');
    const tween = new Map();
    const set = (e, to, a) => {
      if (to == null) { e.textContent = '—'; return; }
      const from = tween.get(e) ?? 0, t0 = performance.now(), D = RM ? 1 : 600; tween.set(e, to);
      const f = now => { const u = clamp((now - t0) / D), v = from + (to - from) * (1 - Math.pow(1 - u, 3)); e.textContent = amount(a, v); if (u < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    };
    const go = () => { const v = parseFloat((inp.value || '').replace(',', '.')); const sol = isFinite(v) && v > 0 ? v : 1; ASSETS.forEach(a => set($(`[data-c="${a.k}"]`), buys(a.k, sol), a)); };
    inp.addEventListener('input', go);
    $$('#quick button').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.v; go(); }));
    live.then(() => { go(); if (!PX.sol) $('#convSrc').textContent = "Jupiter's prices aren't reachable right now, so you see dashes. Nothing here is made up."; });
  }
}

// ---------------------------------------------------------------- the ledger
{
  const box = $('#ledgerBox');
  if (box) {
    const empty = msg => `<div class="empty">${icon('ledger')}<b>No paydays yet.</b>${msg}</div>`;
    api('ledger').then(j => {
      const r = j.rounds || [];
      if (!r.length) { box.innerHTML = empty('The first one runs on the hour after the coin goes live.'); return; }
      box.innerHTML = `<div class="lrow"><span>payday</span><span>fees in</span><span>paid out</span><span>proof</span></div>` + r.slice(0, 12).map(x => `<div class="lrow"><span>${new Date(x.t * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} <span style="color:var(--mut)">· ${ago(x.t)}</span></span><span class="mono">${num(x.sol, 4)} SOL</span><span>${Object.entries(x.paid || {}).map(([k, v]) => byKey[k] ? `${amount(byKey[k], v.amount)} <span style="color:var(--mut)">to ${v.wallets}</span>` : '').filter(Boolean).join(' · ') || '<span style="color:var(--mut)">rolled over</span>'}</span><span>${x.txs && x.txs[0] ? `<a href="https://solscan.io/tx/${x.txs[0]}" target="_blank" rel="noopener">${short(x.txs[0])} ↗</a>` : '—'}</span></div>`).join('');
    }).catch(() => { box.innerHTML = empty("The ledger isn't reachable right now."); });
  }
}

// ---------------------------------------------------------------- the end: the envelope opens, the pay comes out
{
  const svg = $('#endEnv');
  if (svg) {
    svg.innerHTML = `<g class="eb2"><path class="flap" d="M20 62 80 20 140 62Z" fill="#64a4e6" stroke="#081626" stroke-width="4" stroke-linejoin="round"/>
      <g class="up1"><rect x="34" y="40" width="58" height="36" rx="5" fill="#94ccfc" stroke="#081626" stroke-width="3.6"/><circle cx="63" cy="58" r="9" fill="#64a4e6" stroke="#081626" stroke-width="3"/><text x="63" y="62.5" text-anchor="middle" font-family="JB,monospace" font-weight="700" font-size="12" fill="#081626">$</text></g>
      <g class="up2"><path d="M84 66h40l-6-12H90Z" fill="#94ccfc" stroke="#081626" stroke-width="3.6" stroke-linejoin="round"/><path d="M80 80h48l-4-14H84Z" fill="#64a4e6" stroke="#081626" stroke-width="3.6" stroke-linejoin="round"/></g>
      <rect x="20" y="62" width="120" height="74" rx="9" fill="#64a4e6" stroke="#081626" stroke-width="4"/><path d="M20 66 80 104 140 66" fill="#64a4e6" stroke="#081626" stroke-width="4" stroke-linejoin="round"/><path d="M26 130 66 96M134 130 94 96" stroke="#081626" stroke-width="3.4" stroke-linecap="round"/></g>`;
  }
}

// ---------------------------------------------------------------- the ground: bars and notes drift in the margins, faintly
{
  const cv = $('#fx');
  if (cv && !RM) {
    const g = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, items = [], last = 0, colL = 0, colR = 0;
    const imgs = ['gold', 'usd', 'silver', 'eur'].map(k => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${ICONS[k].replace(/JB,ui-monospace,monospace/g, 'monospace')}</svg>`); return i; });
    const make = (y) => { const side = Math.random() < 0.5; const x = colL > 70 ? (side ? Math.random() * (colL - 50) + 10 : colR + 10 + Math.random() * (W - colR - 60)) : Math.random() * W; return { x, y: y ?? Math.random() * H, s: 22 + Math.random() * 22, v: 6 + Math.random() * 10, r: (Math.random() - .5) * .6, vr: (Math.random() - .5) * .1, i: (Math.random() * 4) | 0, a: .08 + Math.random() * .1 }; };
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; const w = $('.band .wrap') || $('.wrap'); if (w) { const r = w.getBoundingClientRect(); colL = r.left; colR = r.right; } items = Array.from({ length: Math.round(clamp(W * H / 120000, 6, 14)) }, () => make()); };
    size(); addEventListener('resize', size);
    const f = now => {
      requestAnimationFrame(f); if (document.hidden || now - last < 33) return; const dt = Math.min(.08, (now - last) / 1000); last = now;
      const vel = window.__lenis ? window.__lenis.velocity || 0 : 0;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      for (const o of items) {
        o.y -= (o.v + vel * 1.6) * dt; o.r += o.vr * dt;
        if (o.y < -60) Object.assign(o, make(H + 40)); if (o.y > H + 60) Object.assign(o, make(-40));
        g.save(); g.globalAlpha = o.a; g.translate(o.x, o.y); g.rotate(o.r); const im = imgs[o.i]; if (im.complete) g.drawImage(im, -o.s / 2, -o.s / 2, o.s, o.s); g.restore();
      }
    };
    requestAnimationFrame(f);
  }
}

// ================================================================ v2: the 3D hero, the live strip, the story, the vault cards, the calculator,
// the payroll room, what holders picked, the share card, the rail
const MINTS = { GOLD: 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P', USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', SILVER: 'iy11ytbSGcUnrjE6Lfv78TFqxKyUESfku1FugS9ondo', EURC: 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr' };
const status = api('status').catch(() => ({}));

// ---------------------------------------------------------------- the hero: 3D, pinned; scrolling pushes the camera in and fades the copy
{
  const pin = $('#hpin'), hero = $('#hero'), cv = $('#h3d');
  let H3 = null;
  const prog = () => { if (!pin) return 0; const r = pin.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const onS = () => { const p = prog(); hero && hero.style.setProperty('--hs', p.toFixed(3)); if (H3) H3.setScroll(p); };
  addEventListener('scroll', onS, { passive: true }); onS();
  if (cv) {
    const go = () => import('/assets/js/hero3d.js?v=2').then(m => { H3 = m.start(cv, { reduced: RM }); window.__pay = { hero: H3 }; onS(); }).catch(() => { });
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  }
}

// ---------------------------------------------------------------- the live strip
{
  const tick = () => { const d = new Date(), left = 3600 - (d.getMinutes() * 60 + d.getSeconds()); const e = $('#lvNext'); if (e) e.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; };
  tick(); setInterval(tick, 1000);
  status.then(s => {
    if (!s.ca) return;   // before launch the strip stays hidden: no countdown to a payday that isn't running yet
    $('#live').classList.remove('hide');
    if (!s.keeper) { $('#lvState').textContent = 'starting'; $('#lvStateS').textContent = 'the coin is live, the bot is warming up'; }
    if (s.vault && s.vault.sol != null) { $('#lvVault').textContent = num(s.vault.sol, 3) + ' SOL'; $('#lvVaultS').innerHTML = `<a class="lb" href="https://solscan.io/account/${s.vault.address}" target="_blank" rel="noopener">${short(s.vault.address)} ↗</a>`; }
    if (s.picked != null) $('#lvPicks').textContent = num(s.picked, 0);
  });
}

// ---------------------------------------------------------------- inside one payday: six scenes on a sticky stage
{
  const stage = $('#stage');
  if (stage) {
    const I = k => ICONS[k];
    const g = (k, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${I(k)}</g>`;
    const scenes = [
      // collect: trades on the left, fee coins flowing into the vault
      `<g>${g('trade', 40, 96, 2.2)}<path class="flow" d="M150 150 H258"/>${[0, 0.8, 1.6].map(d => `<g class="coin-in" style="animation-delay:${d}s"><circle cx="250" cy="150" r="13" fill="#f0c25a" class="s-ink"/></g>`).join('')}${g('vault', 252, 84, 2.8)}</g>`,
      // snapshot: bars for every bag; two are pools and get crossed out; a scan line passes
      `<g>${[70, 120, 50, 160, 95, 30, 140, 80, 110].map((h, i) => { const x = 52 + i * 34, pool = i === 3 || i === 6; return `<rect class="bar-grow" style="animation-delay:${i * 0.08}s" x="${x}" y="${236 - h}" width="22" height="${h}" rx="4" fill="${pool ? '#26344a' : (i % 2 ? '#94ccfc' : '#64a4e6')}" stroke="#081626" stroke-width="3"/>${pool ? `<path d="M${x - 2} ${230 - h} l26 ${h - 4} M${x + 24} ${230 - h} l-26 ${h - 4}" stroke="#f08a8a" stroke-width="3" stroke-linecap="round"/>` : ''}`; }).join('')}<line x1="40" y1="242" x2="360" y2="242" stroke="#081626" stroke-width="3"/><rect class="scan" x="40" y="60" width="4" height="180" fill="#94ccfc" opacity=".8"><animate attributeName="x" values="40;356;40" dur="3.2s" repeatCount="indefinite"/></rect></g>`,
      // split: a pie of shares, turning
      `<g class="spin-slow">${(() => { const fr = [0.32, 0.22, 0.17, 0.13, 0.09, 0.07], col = ['#94ccfc', '#64a4e6', '#b9dcfb', '#4f8ed3', '#d5e9fd', '#7cb6ee']; let a0 = -Math.PI / 2; return fr.map((f, i) => { const a1 = a0 + f * Math.PI * 2, mid = (a0 + a1) / 2, ox = Math.cos(mid) * 8, oy = Math.sin(mid) * 8, r = 96, cx = 200 + ox, cy = 150 + oy; const p = `M${cx} ${cy} L${cx + Math.cos(a0) * r} ${cy + Math.sin(a0) * r} A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} Z`; a0 = a1; return `<path d="${p}" fill="${col[i]}" stroke="#081626" stroke-width="3" stroke-linejoin="round"/>`; }).join(''); })()}</g>`,
      // swap: SOL in, one swap per pick, four assets out
      `<g><circle cx="88" cy="150" r="42" fill="#64a4e6" class="s-ink"/><text x="88" y="158" text-anchor="middle" font-family="ui-monospace,monospace" font-weight="700" font-size="24" fill="#081626">SOL</text>${[60, 120, 180, 240].map((y, i) => `<path class="flow" style="animation-delay:${i * .15}s" d="M134 150 C 200 150 210 ${y} 268 ${y}"/>`).join('')}${g('gold', 268, 36, 1.0)}${g('usd', 268, 96, 1.0)}${g('silver', 268, 156, 1.0)}${g('eur', 268, 216, 1.0)}</g>`,
      // send: envelopes leave for the wallets around
      `<g>${[[-130, -80], [130, -86], [-150, 40], [150, 46], [0, -110]].map(([x, y], i) => `<g transform="translate(${200 + x} ${150 + y})">${g('wallet', -22, -22, 0.95)}</g><g class="fly" style="--fx:${x}px;--fy:${y}px;animation-delay:${i * .35}s"><g transform="translate(182 136) scale(.75)">${I('env')}</g></g>`).join('')}${g('env', 160, 112, 1.7)}</g>`,
      // record: a ledger page prints, line by line, and gets its check
      `<g><rect x="110" y="40" width="180" height="220" rx="10" fill="#eef4fb" class="s-ink"/>${[0, 1, 2, 3, 4, 5].map(i => `<g class="print" style="animation-delay:${i * .25}s"><rect x="132" y="${74 + i * 28}" width="${[110, 86, 120, 70, 100, 60][i]}" height="10" rx="5" fill="${i === 5 ? '#64a4e6' : '#b9c7d8'}"/></g>`).join('')}${g('check', 246, 208, 1.4)}</g>`,
    ];
    $$('.sc svg', stage).forEach((s, i) => { s.innerHTML = scenes[i] || ''; });
    const steps = $$('.stp'), names = ['collect', 'snapshot', 'split', 'swap', 'send', 'record'];
    const set = i => { $$('.sc', stage).forEach(e => e.classList.toggle('on', +e.dataset.s === i)); steps.forEach(e => e.classList.toggle('on', +e.dataset.s === i)); $('#stN').textContent = String(i + 1).padStart(2, '0'); $('#stT').textContent = names[i]; };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(+e.target.dataset.s); }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(s => io.observe(s));
  }
}

// ---------------------------------------------------------------- the vault cards: front with the price, back with the paperwork
{
  const grid = $('#grid');
  if (grid) {
    const issuerUrl = { GOLD: 'https://gold.tether.to', USDC: 'https://www.circle.com/usdc', SILVER: 'https://ondo.finance', EURC: 'https://www.circle.com/eurc' };
    const held = { GOLD: 'Gold bars, stored in Switzerland, per Tether.', USDC: 'Cash and short-term US Treasuries, per Circle.', SILVER: 'Shares of the iShares Silver Trust, which holds silver bars.', EURC: 'Euro reserves at banks, per Circle.' };
    grid.innerHTML = ASSETS.map(a => `<button class="vcard rv" data-k="${a.k}" data-kind="${a.kind}" aria-label="${a.name}: turn the card over">
      <div class="vin">
        <div class="vf"><span class="turn">turn ↻</span><div class="big">${icon(a.icon)}</div><b>${a.name}</b><div class="sym">${a.sym} · ${a.issuer}${a.note ? ' · ' + a.note : ''}</div>
          <div class="pxr"><span>price</span><em data-p="${a.k}">—</em><span>24h</span><em data-c="${a.k}">—</em><span>1 SOL buys</span><em data-b="${a.k}">—</em></div></div>
        <div class="vb"><span class="turn">back ↺</span><h4>${a.name} · ${a.sym}</h4><dl>
          <div><dt>one token is</dt><dd>${a.per}.</dd></div>
          <div><dt>what backs it</dt><dd>${held[a.k]}</dd></div>
          <div><dt>issuer</dt><dd><a href="${issuerUrl[a.k]}" target="_blank" rel="noopener">${a.issuer} ↗</a>${a.note ? ` · ${a.note}` : ''}</dd></div>
          <div><dt>mint</dt><dd><a href="https://solscan.io/token/${MINTS[a.k]}" target="_blank" rel="noopener"><code>${MINTS[a.k]}</code></a></dd></div>
        </dl></div>
      </div></button>`).join('');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }));
    $$('.vcard', grid).forEach((e, i) => { e.style.transitionDelay = (i * 0.07) + 's'; io.observe(e); e.addEventListener('click', ev => { if (ev.target.closest('a')) return; e.classList.toggle('flip'); }); });
    $$('#tabs button').forEach(b => b.addEventListener('click', () => { $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.vcard', grid).forEach(e => e.classList.toggle('dim', b.dataset.f !== 'all' && e.dataset.kind !== b.dataset.f)); }));
    live.then(() => {
      ASSETS.forEach(a => {
        const p = PX.a[a.k], c = PX[a.k] && PX[a.k].change24h;
        const e = $(`[data-p="${a.k}"]`), f = $(`[data-b="${a.k}"]`), h = $(`[data-c="${a.k}"]`);
        if (e) e.textContent = p ? usd(p) : '—'; if (f) f.textContent = amount(a, buys(a.k));
        if (h) { h.textContent = c == null ? '—' : (c > 0 ? '+' : '') + num(c, 2) + '%'; h.className = c == null ? '' : c >= 0 ? 'up' : 'dn'; }
      });
      if (!PX.sol) $('#menuSrc').textContent = "Prices are read live from Jupiter. They're not reachable right now, so you see dashes.";
    });
  }
}

// ---------------------------------------------------------------- the calculator: your guesses, the payroll's math, live prices
{
  const B = $('#cBag'), A = $('#cAll'), F = $('#cFee'), rows = $('#cRows');
  if (B && rows) {
    rows.innerHTML = ASSETS.map(a => `<div class="cv">${icon(a.icon)}<div><b data-cc="${a.k}">—</b><span>${a.name}</span></div></div>`).join('');
    const n = e => { const v = parseFloat(String(e.value || '').replace(/[, _]/g, '')); return isFinite(v) && v > 0 ? v : null; };
    const calc = () => {
      const b = n(B), all = n(A), f = n(F);
      const ok = b != null && all != null && f != null && all >= b;
      const share = ok ? b / all * f : null;
      $('#cSol').textContent = share == null ? '—' : num(share, share < 0.01 ? 6 : 4) + ' SOL';
      $('#cPct').textContent = b != null && all != null ? (all >= b ? `you'd hold ${num(b / all * 100, 3)}% of the eligible PAY` : 'your PAY is more than all eligible PAY') : 'enter your numbers';
      ASSETS.forEach(a => { $(`[data-cc="${a.k}"]`).textContent = share == null ? '—' : amount(a, buys(a.k, share)); });
      $('#cDay').textContent = share == null ? '—' : num(share * 24, 4) + ' SOL' + (PX.sol ? ` · ${usd(share * 24 * PX.sol)}` : '');
    };
    [B, A, F].forEach(e => e.addEventListener('input', calc)); live.then(calc);
  }
}

// ---------------------------------------------------------------- the payroll room: the bot's order of work, typed out every few seconds
{
  const pre = $('#tlog');
  if (pre) {
    const f = x => String(x).padStart(2, '0');
    const lines = () => { const h = new Date().getHours(); return [
      `<span class="c">$</span> payroll --hour ${f(h)}:00`,
      `<span class="m">&gt;</span> collect the creator fees ......... <span class="k">ok</span>`,
      `<span class="m">&gt;</span> read every PAY bag from the chain . <span class="k">ok</span>`,
      `<span class="m">&gt;</span> leave out pools and the vault ..... <span class="k">ok</span>`,
      `<span class="m">&gt;</span> split the new fees by bag size .... <span class="k">ok</span>`,
      `<span class="m">&gt;</span> group the shares by pick`,
      `    <span class="c">gold · usdc · silver · euros</span>`,
      `<span class="m">&gt;</span> one Jupiter swap per group ....... <span class="k">ok</span>`,
      `<span class="m">&gt;</span> send every wallet its part ....... <span class="k">ok</span>`,
      `<span class="m">&gt;</span> write the round to the ledger .... <span class="k">ok</span>`,
      `<span class="k">✓</span> payday done. next one at ${f((h + 1) % 24)}:00`]; };
    let vis = false; new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(pre);
    const run = async () => {
      for (;;) {
        if (!vis || document.hidden) { await new Promise(r => setTimeout(r, 600)); continue; }
        pre.innerHTML = '';
        for (const l of lines()) {
          const div = document.createElement('div'); pre.appendChild(div);
          const plain = l.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&'); let i = 0;
          if (RM) { div.innerHTML = l; continue; }
          while (i < plain.length) { i = Math.min(plain.length, i + 3); div.textContent = plain.slice(0, i); await new Promise(r => setTimeout(r, 16)); }
          div.innerHTML = l; await new Promise(r => setTimeout(r, 160));
        }
        await new Promise(r => setTimeout(r, 3800));
      }
    };
    run();
  }
}

// ---------------------------------------------------------------- what holders picked: a live donut from the payroll's own store
{
  const svg = $('#pkDonut'), leg = $('#pkLegend');
  if (svg) {
    const col = { GOLD: '#f0c25a', USDC: '#94ccfc', SILVER: '#d5dde7', EURC: '#64a4e6' };
    const R = 84, C = 2 * Math.PI * R;
    const draw = (counts) => {
      const total = counts ? Object.values(counts).reduce((s, v) => s + v, 0) : null;
      let off = 0, out = `<circle cx="110" cy="110" r="${R}" fill="none" stroke="rgba(148,204,252,.1)" stroke-width="26"/>`;
      if (total) ASSETS.forEach(a => { const f = counts[a.k] / total; if (!f) return; out += `<circle cx="110" cy="110" r="${R}" fill="none" stroke="${col[a.k]}" stroke-width="26" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-off * C).toFixed(1)}" style="transition:stroke-dasharray 1.2s"/>`; off += f; });
      svg.innerHTML = out;
      $('#pkTotal').textContent = total == null ? '—' : num(total, 0);
      leg.innerHTML = ASSETS.map(a => `<div>${icon(a.icon)}<div><b>${a.name}</b><span>${counts ? num(counts[a.k] || 0, 0) + ' · ' + (total ? num((counts[a.k] || 0) / total * 100, 0) + '%' : '0%') : '—'}</span></div><i style="background:${col[a.k]}"></i></div>`).join('');
    };
    draw(null); status.then(s => draw(s.picks || null));
  }
}

// ---------------------------------------------------------------- the share card: "I get paid in gold."
{
  const cv = $('#cardC'), seg = $('#cardSeg');
  if (cv && seg) {
    let k = 'GOLD';
    const words = { GOLD: 'gold', USDC: 'real dollars', SILVER: 'silver', EURC: 'euros' }, subs = { GOLD: 'physical gold, every hour', USDC: 'real USDC, every hour', SILVER: 'physical silver, every hour', EURC: 'real euros, every hour' };
    seg.innerHTML = ASSETS.map(a => `<button data-k="${a.k}">${icon(a.icon)}${a.name.replace('Real ', '')}</button>`).join('');
    const img = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
    const svgImg = key => img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${ICONS[key].replace(/JB,ui-monospace,monospace/g, 'monospace')}</svg>`));
    const mark = img('/assets/img/mark-400.png');
    const draw = async () => {
      const g = cv.getContext('2d'), W = cv.width, H = cv.height, a = byKey[k];
      const bg = g.createRadialGradient(W * .75, H * .3, 40, W * .75, H * .3, W * .8); bg.addColorStop(0, '#1b2840'); bg.addColorStop(1, '#0c111a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(148,204,252,.07)'; g.lineWidth = 1; for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); } for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
      const m = await mark; if (m) { g.save(); g.beginPath(); g.roundRect(72, 70, 64, 64, 16); g.clip(); g.drawImage(m, 72, 70, 64, 64); g.restore(); }
      g.fillStyle = '#eef3fa'; g.font = '600 34px Inter, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText('pay', 152, 103);
      g.font = '700 92px Inter, system-ui, sans-serif'; g.textBaseline = 'alphabetic'; g.fillText('I get paid in', 72, 330);
      g.fillStyle = '#94ccfc'; g.fillText(words[k] + '.', 72, 432);
      g.fillStyle = '#8592a8'; g.font = '500 30px Inter, system-ui, sans-serif'; g.fillText(subs[k] + '. nothing to claim.', 74, 494);
      const name = ($('#cardName').value || '').trim().slice(0, 28);
      g.fillStyle = '#c9d3e2'; g.font = '600 30px ui-monospace, monospace'; if (name) g.fillText(name, 74, 600);
      const ic = await svgImg(a.icon); if (ic) { g.save(); g.globalAlpha = 1; g.drawImage(ic, W - 560, 70, 520, 520); g.restore(); }
      g.strokeStyle = 'rgba(148,204,252,.25)'; g.lineWidth = 2; g.beginPath(); g.roundRect(1, 1, W - 2, H - 2, 26); g.stroke();
      const txt = `I get paid in ${words[k]}, every hour. Nothing to claim.`;
      $('#cardX').href = 'https://x.com/intent/post?text=' + encodeURIComponent(txt + ' ' + location.origin);
    };
    const sel = key => { k = key; $$('button', seg).forEach(b => b.classList.toggle('on', b.dataset.k === k)); draw(); };
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) sel(b.dataset.k); });
    $('#cardName').addEventListener('input', draw);
    $('#cardDl').addEventListener('click', () => cv.toBlob(b => { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = `pay-${k.toLowerCase()}.png`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }, 'image/png'));
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => sel('GOLD'));
  }
}

// ---------------------------------------------------------------- the rail: where you are, out of seventeen
{
  const rail = $('#rail');
  if (rail) {
    const S = [['story', 'inside one payday'], ['menu', 'the menu'], ['sleep', 'where it sleeps'], ['pick', 'your payslip'], ['calc', 'the calculator'], ['units', 'real units'], ['clock', 'payday'], ['room', 'the payroll room'], ['picks', 'what holders picked'], ['ledger', 'the ledger'], ['card', 'share card'], ['why', 'why pay'], ['contract', 'the contract'], ['risks', 'fine print'], ['next', "what's live"], ['glossary', 'glossary'], ['faq', 'questions']];
    rail.innerHTML = S.map(([id, t], i) => `<a href="#${id}"><i></i><span><b>${String(i + 1).padStart(2, '0')}</b>${t}</span></a>`).join('');
    const links = $$('a', rail); let cur = -1;
    const set = i => { if (i === cur) return; cur = i; links.forEach((a, j) => { a.classList.toggle('on', j === i); a.classList.toggle('past', j < i); }); };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(S.findIndex(s => s[0] === e.target.id)); }), { rootMargin: '-48% 0px -50% 0px' });
    S.forEach(([id]) => { const e = document.getElementById(id); if (e) io.observe(e); });
    const pin = $('#hpin'), end = $('#end');
    const onS = () => rail.classList.toggle('on', (!pin || pin.getBoundingClientRect().bottom < innerHeight * 0.4) && (!end || end.getBoundingClientRect().top > innerHeight * 0.55));
    addEventListener('scroll', onS, { passive: true }); onS();
  }
}
