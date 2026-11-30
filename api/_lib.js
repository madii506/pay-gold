// shared by the API: env, Solana RPC with fallbacks, Jupiter, the Upstash store, the menu
const env = k => (process.env[k] || '').trim();
const RPCS = () => [env('RPC_URL'), env('HELIUS_API_KEY') ? `https://mainnet.helius-rpc.com/?api-key=${env('HELIUS_API_KEY')}` : '', 'https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'].filter(Boolean);
const JUP = () => env('JUP_API_KEY') ? 'https://api.jup.ag' : 'https://lite-api.jup.ag';
const jupHeaders = () => env('JUP_API_KEY') ? { 'x-api-key': env('JUP_API_KEY') } : {};

async function jget(url, ms = 9000, headers = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, headers }); if (!r.ok) throw new Error(url.split('?')[0] + ' ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function rpc(method, params, ms = 10000) {
  let last;
  for (const url of RPCS()) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(url, { method: 'POST', signal: c.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      const j = await r.json(); if (j.error) throw new Error(j.error.message || 'rpc error'); return j.result;
    } catch (e) { last = e; } finally { clearTimeout(t); }
  }
  throw last || new Error('no rpc');
}

// the store: Upstash Redis over REST (Vercel's Upstash integration sets KV_REST_API_URL and KV_REST_API_TOKEN)
const KV = () => ({ url: env('KV_REST_API_URL') || env('UPSTASH_REDIS_REST_URL'), tok: env('KV_REST_API_TOKEN') || env('UPSTASH_REDIS_REST_TOKEN') });
const hasKV = () => { const k = KV(); return !!(k.url && k.tok); };
async function kv(...cmds) {
  const { url, tok } = KV(); if (!url || !tok) throw new Error('storage is not connected');
  const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json(); if (!Array.isArray(j)) throw new Error('storage error');
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const hashToObj = a => { const o = {}; if (Array.isArray(a)) for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1]; else if (a && typeof a === 'object') Object.assign(o, a); return o; };

// the menu: physical assets only. Each mint is checked against Jupiter's token list before it's used.
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const MENU = [
  { k: 'GOLD', sym: 'XAUt0', mint: 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P', unit: 'oz' },
  { k: 'USDC', sym: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', unit: 'USD' },
  { k: 'SILVER', sym: 'SLVon', mint: 'iy11ytbSGcUnrjE6Lfv78TFqxKyUESfku1FugS9ondo', unit: 'SLV share' },
  { k: 'EURC', sym: 'EURC', mint: 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr', unit: 'EUR' },
];
const DEFAULT_PICK = 'USDC';
let menuCache = { t: 0, v: null };
async function liveMenu() {
  if (menuCache.v && Date.now() - menuCache.t < 60000) return menuCache.v;
  const ids = [SOL_MINT, ...MENU.map(m => m.mint)].join(',');
  const list = await jget(`${JUP()}/tokens/v2/search?query=${ids}`, 9000, jupHeaders());
  const by = new Map((Array.isArray(list) ? list : []).map(t => [t.id, t]));
  const sol = by.get(SOL_MINT);
  const assets = MENU.map(m => {
    const t = by.get(m.mint);
    const ok = !!t && String(t.symbol || '').toLowerCase() === m.sym.toLowerCase();
    return { k: m.k, sym: m.sym, mint: m.mint, unit: m.unit, ok, decimals: t ? t.decimals : null, price: ok && t.usdPrice ? +t.usdPrice : null, change24h: ok && t.stats24h && t.stats24h.priceChange != null ? +t.stats24h.priceChange : null, verified: t ? !!t.isVerified : false, program: t ? t.tokenProgram || null : null };
  });
  const v = { t: Math.floor(Date.now() / 1000), sol: { price: sol && sol.usdPrice ? +sol.usdPrice : null }, assets };
  menuCache = { t: Date.now(), v }; return v;
}

const isAddr = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || '');
function send(res, code, obj, cache) {
  res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', cache || 'no-store'); res.end(JSON.stringify(obj));
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  return await new Promise(r => { let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch (e) { r({}); } }); });
}
const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { send(res, 500, { error: String(e && e.message || e).slice(0, 300) }); } };
const q = req => new URL(req.url, 'http://x').searchParams;

module.exports = { env, rpc, jget, JUP, jupHeaders, kv, hasKV, hashToObj, MENU, SOL_MINT, DEFAULT_PICK, liveMenu, isAddr, send, body, wrap, q };
