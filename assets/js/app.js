import { $, $$, ASSETS, byKey, amount, num, api, config, boot, findWallets, connect, signText, b58, isAddr, short, ago } from './core.js?v=3';
import { icon } from './icons.js';
boot();
const MSG = (asset, wallet, ts) => `pay\npay me in ${asset}\nwallet ${wallet}\n${ts}`;
let sess = null, pick = new URLSearchParams(location.search).get('pick');
if (!byKey[pick]) pick = 'USDC';
const ch = $('#appChooser');
ch.innerHTML = ASSETS.map(a => `<button class="ch" data-k="${a.k}">${icon(a.icon)}<div><b>${a.name}</b><span>${a.sym} · ${a.issuer}${a.note ? ' · ' + a.note : ''}</span></div></button>`).join('');
const sel = k => { pick = k; $$('.ch', ch).forEach(e => e.classList.toggle('on', e.dataset.k === k)); preview(); };
ch.addEventListener('click', e => { const b = e.target.closest('.ch'); if (b) sel(b.dataset.k); });
const preview = () => { $('#msgPreview').textContent = `pay · pay me in ${pick} · wallet ${sess ? short(sess.address) : '…'} · time`; };
sel(pick);

// the stub: held, pick, waiting, last payday, history
function stubHTML(j) {
  const rows = (j.payouts || []).slice(0, 8).map(p => { const a = byKey[p.k]; return `<div class="lrow"><span>${new Date(p.t * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span><span class="mono">${a ? amount(a, p.amount) : p.amount}</span><span>${p.tx ? `<a href="https://solscan.io/tx/${p.tx}" target="_blank" rel="noopener">tx ↗</a>` : ''}</span></div>`; }).join('');
  return rows ? `<div class="lrow"><span>payday</span><span>paid</span><span>proof</span></div>` + rows : `<div class="empty" style="padding:26px 10px">${j.ca ? 'No payouts to this wallet yet.' : 'Paydays start once the coin is live.'}</div>`;
}
function fill(j, el) {
  const a = byKey[j.pick] || byKey.USDC;
  el.held.textContent = j.balance == null ? (j.ca ? '—' : 'not live yet') : num(j.balance, 0);
  el.pick.textContent = a.name + (j.saved ? '' : ' (default)');
  el.owed.textContent = j.owed ? num(j.owed, 4) + ' SOL' : '0';
  el.last.textContent = j.payouts && j.payouts[0] ? ago(j.payouts[0].t) : '—';
  el.hist.innerHTML = stubHTML(j);
}
const mine = { held: $('#sHeld'), pick: $('#sPick'), owed: $('#sOwed'), last: $('#sLast'), hist: $('#sHist') };
async function loadStub(w) {
  $('#stubWho').textContent = short(w);
  try { const j = await api('stub?wallet=' + w); fill(j, mine); if (j.saved && !new URLSearchParams(location.search).get('pick')) sel(j.pick); $('#curPick').textContent = 'saved: ' + (byKey[j.pick] || byKey.USDC).name + (j.saved ? '' : ' (default)'); }
  catch (e) { mine.hist.innerHTML = `<p class="msg no">Couldn't read this wallet right now: ${e.message}</p>`; }
}

// wallets
const ws = findWallets();
const wl = $('#wl'), list = $('#wlList');
function openList() {
  const found = findWallets();
  list.innerHTML = found.length ? found.map((w, i) => `<button class="w" data-i="${i}">${w.icon ? `<img src="${w.icon}" alt="">` : ''}<span>${w.name}</span></button>`).join('')
    : `<p class="msg">No wallet found in this browser. Install <a class="lb" href="https://phantom.com/download" target="_blank" rel="noopener">Phantom</a>, <a class="lb" href="https://solflare.com/download" target="_blank" rel="noopener">Solflare</a> or <a class="lb" href="https://backpack.app/download" target="_blank" rel="noopener">Backpack</a>, then reload. On a phone, open this page inside the wallet's browser.</p>`;
  wl.classList.add('on');
}
$('#wlX').addEventListener('click', () => wl.classList.remove('on'));
wl.addEventListener('click', e => { if (e.target === wl) wl.classList.remove('on'); });
list.addEventListener('click', async e => {
  const b = e.target.closest('button.w'); if (!b) return;
  try { sess = await connect(findWallets()[+b.dataset.i]); wl.classList.remove('on'); onConnected(); }
  catch (x) { list.insertAdjacentHTML('beforeend', `<p class="msg no">${x.message || 'connection refused'}</p>`); }
});
function onConnected() {
  $('#wbox').innerHTML = `<span class="who">${short(sess.address)}</span><button class="btn btn-g btn-s" id="discB">Disconnect</button>`;
  $('#discB').addEventListener('click', async () => { try { await sess.wallet.features['standard:disconnect']?.disconnect(); } catch (e) { } try { localStorage.removeItem('pay:w'); } catch (e) { } location.reload(); });
  $('#saveB').disabled = false; $('#saveMsg').textContent = 'One signature. No transaction, no fee.'; preview(); loadStub(sess.address);
}
$('#connectB').addEventListener('click', openList);
// silent reconnect to the wallet used last time
setTimeout(async () => { let n = null; try { n = localStorage.getItem('pay:w'); } catch (e) { } const w = n && findWallets().find(x => x.name === n); if (!w) return; try { const r = await w.features['standard:connect'].connect({ silent: true }); if (r && r.accounts && r.accounts[0]) { sess = { wallet: w, account: r.accounts[0], address: r.accounts[0].address }; onConnected(); } } catch (e) { } }, 400);

// sign and save
$('#saveB').addEventListener('click', async () => {
  if (!sess) return openList();
  const m = $('#saveMsg'); m.className = 'msg'; m.textContent = 'Check your wallet to sign…';
  try {
    const ts = Date.now(), sig = await signText(sess, MSG(pick, sess.address, ts));
    const j = await api('pick', { method: 'POST', body: JSON.stringify({ wallet: sess.address, asset: pick, ts, sig: b58(sig) }) });
    m.className = 'msg ok'; m.textContent = `Saved. From the next payday you're paid in ${byKey[j.asset].name.toLowerCase()}.`; loadStub(sess.address);
  } catch (e) { m.className = 'msg no'; m.textContent = /reject|denied|cancel/i.test(e.message) ? 'You cancelled the signature. Nothing was saved.' : 'Not saved: ' + e.message; }
});

// look up any wallet
$('#lookB').addEventListener('click', async () => {
  const w = $('#lookIn').value.trim(), out = $('#lookOut');
  if (!isAddr(w)) { out.innerHTML = '<p class="msg no">That doesn\'t look like a Solana address.</p>'; return; }
  out.innerHTML = '<p class="msg">Reading…</p>';
  try {
    const j = await api('stub?wallet=' + w), a = byKey[j.pick] || byKey.USDC;
    out.innerHTML = `<div class="kv" style="margin-top:14px"><div><span>PAY held</span><b>${j.balance == null ? (j.ca ? '—' : 'not live yet') : num(j.balance, 0)}</b></div><div><span>paid in</span><b>${a.name}${j.saved ? '' : ' (default)'}</b></div></div><div class="hist">${stubHTML(j)}</div>`;
  } catch (e) { out.innerHTML = `<p class="msg no">Couldn't read it right now: ${e.message}</p>`; }
});
$('#lookIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#lookB').click(); });
config().then(c => { if (c.storage === false) $('#saveMsg').dataset.nostore = 1; });
