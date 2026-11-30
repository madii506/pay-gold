// shared by every page: the menu, smooth scroll, reveals, the top bar, the API, the wallet
import { paint } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// the menu: physical assets only. The server resolves the mints and prices; these are the labels.
export const ASSETS = [
  { k: 'GOLD', name: 'Gold', sym: 'XAUt0', icon: 'gold', kind: 'metal', unit: 'oz', unitLong: 'troy ounce', issuer: 'Tether', back: 'gold bars in a Swiss vault', per: '1 token = 1 troy oz of gold', dp: 5 },
  { k: 'USDC', name: 'Real dollars', sym: 'USDC', icon: 'usd', kind: 'cash', unit: '$', unitLong: 'US dollar', issuer: 'Circle', back: 'cash and short-term US Treasuries', per: '1 token = 1 dollar', dp: 2, pre: true },
  { k: 'SILVER', name: 'Silver', sym: 'SLVon', icon: 'silver', kind: 'metal', unit: 'SLV', unitLong: 'SLV share', issuer: 'Ondo', back: 'a share of a trust that holds silver bars', per: '1 token tracks 1 share of SLV', dp: 4, note: 'not for US persons' },
  { k: 'EURC', name: 'Euros', sym: 'EURC', icon: 'eur', kind: 'cash', unit: '€', unitLong: 'euro', issuer: 'Circle', back: 'euro reserves at banks', per: '1 token = 1 euro', dp: 2, pre: true },
];
export const byKey = Object.fromEntries(ASSETS.map(a => [a.k, a]));
export const amount = (a, v) => v == null || !isFinite(v) ? '—' : a.pre ? a.unit + num(v, a.dp) : num(v, a.dp) + ' ' + a.unit;
export function num(v, d = 2) {
  if (v == null || !isFinite(v)) return '—';
  if (v !== 0 && Math.abs(v) < Math.pow(10, -d)) { const p = Math.min(8, Math.ceil(-Math.log10(Math.abs(v))) + 2); return v.toFixed(p); }
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
export const usd = v => v == null || !isFinite(v) ? '—' : '$' + num(v, v >= 100 ? 2 : v >= 1 ? 2 : 4);
export const short = a => a ? a.slice(0, 4) + '…' + a.slice(-4) : '';
export const ago = t => { const s = Math.max(0, Math.round(Date.now() / 1000 - t)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };

// the API: same origin, a timeout, and an honest failure
export async function api(path, opt = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), opt.timeout || 12000);
  try {
    const r = await fetch('/api/' + path, { ...opt, signal: c.signal, headers: { 'content-type': 'application/json', ...(opt.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  } finally { clearTimeout(t); }
}
let cfgP; export const config = () => cfgP || (cfgP = api('config').catch(() => ({})));
let menuP; export const menu = () => menuP || (menuP = api('menu').catch(() => ({ assets: [] })));

// smooth scroll
export let lenis = null;
function smooth() {
  if (RM || !window.Lenis) return;
  lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.95 }); window.__lenis = lenis;
  const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"],a[href^="/#"]'); if (!a) return;
    const u = new URL(a.href, location.href); if (u.pathname !== location.pathname || !u.hash) return;
    const t = document.getElementById(u.hash.slice(1)); if (!t) return;
    e.preventDefault(); $('#sheet')?.classList.remove('on'); lenis.scrollTo(t, { offset: -70, duration: 1.3 }); history.replaceState(null, '', u.hash);
  });
}
// reveals, the top bar, the progress line, the mobile sheet, the nav following the section you're in
function chrome() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rv').forEach(e => io.observe(e));
  const top = $('#top'), prog = $('.prog');
  const onS = () => { top?.classList.toggle('solid', scrollY > 30); prog?.style.setProperty('--p', clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)); };
  addEventListener('scroll', onS, { passive: true }); onS();
  $('#menuB')?.addEventListener('click', () => $('#sheet').classList.toggle('on'));
  $$('#sheet a').forEach(a => a.addEventListener('click', () => $('#sheet').classList.remove('on')));
  const links = $$('.nav a[href^="#"]');
  if (links.length) {
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a === map.get(e.target.id))); }), { rootMargin: '-45% 0px -54% 0px' });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) o.observe(s); });
  }
}
// status chip and links from the server's config
async function status() {
  const c = await config(), s = $('#status');
  if (c.x) { const x = $('#xlink'); if (x) { x.href = c.x; x.classList.remove('hide'); } }
  if (!s || !c.ca) return;   // before launch there's no chip at all
  s.lastElementChild.textContent = c.keeper ? 'payroll is live · every hour' : 'coin live · payroll starting';
  if (c.keeper) s.classList.remove('off');
  s.classList.remove('hide');
}
export function boot() { paint(); smooth(); chrome(); status(); }

// ---------------------------------------------------------------- Wallet Standard, by hand: find wallets, connect, sign
const wallets = [];
export function findWallets() {
  const add = w => { if (w && w.features && w.features['standard:connect'] && !wallets.includes(w) && (w.chains || []).some(c => c.startsWith('solana:'))) wallets.push(w); };
  try {
    window.addEventListener('wallet-standard:register-wallet', e => { try { e.detail({ register: (...ws) => ws.forEach(add) }); } catch (x) { } });
    window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: { register: (...ws) => ws.forEach(add) } }));
  } catch (e) { }
  return wallets;
}
export async function connect(w) {
  const r = await w.features['standard:connect'].connect();
  const acc = (r && r.accounts && r.accounts[0]) || w.accounts[0];
  if (!acc) throw new Error('no account');
  try { localStorage.setItem('pay:w', w.name); } catch (e) { }
  return { wallet: w, account: acc, address: acc.address };
}
export async function signText(sess, text) {
  const f = sess.wallet.features['solana:signMessage'];
  if (!f) throw new Error('this wallet cannot sign messages');
  const [out] = await f.signMessage({ account: sess.account, message: new TextEncoder().encode(text) });
  return out.signature;
}
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58(bytes) {
  let n = 0n; for (const b of bytes) n = (n << 8n) + BigInt(b);
  let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b === 0) s = '1' + s; else break; }
  return s;
}
export const isAddr = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || '');
