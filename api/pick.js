// save what a wallet wants to be paid in: one signed message, no transaction
const nacl = require('tweetnacl'); const bs58m = require('bs58'); const bs58 = bs58m.default || bs58m;
const { kv, hasKV, wrap, send, body, q, isAddr, MENU, DEFAULT_PICK } = require('./_lib');
const message = (asset, wallet, ts) => `pay\npay me in ${asset}\nwallet ${wallet}\n${ts}`;
module.exports = wrap(async (req, res) => {
  if (req.method === 'GET') {
    const w = q(req).get('wallet'); if (!isAddr(w)) return send(res, 400, { error: 'bad wallet' });
    if (!hasKV()) return send(res, 200, { wallet: w, asset: DEFAULT_PICK, saved: false, storage: false });
    const [a] = await kv(['HGET', 'pay:picks', w]);
    return send(res, 200, { wallet: w, asset: a || DEFAULT_PICK, saved: !!a });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const b = await body(req), wallet = String(b.wallet || ''), asset = String(b.asset || ''), ts = +b.ts, sig = String(b.sig || '');
  if (!isAddr(wallet)) return send(res, 400, { error: 'bad wallet' });
  if (!MENU.some(m => m.k === asset)) return send(res, 400, { error: 'not on the menu' });
  if (!isFinite(ts) || Math.abs(Date.now() - ts) > 10 * 60 * 1000) return send(res, 400, { error: 'signature too old, sign again' });
  let ok = false;
  try { ok = nacl.sign.detached.verify(new TextEncoder().encode(message(asset, wallet, ts)), bs58.decode(sig), bs58.decode(wallet)); } catch (e) { ok = false; }
  if (!ok) return send(res, 401, { error: 'signature does not match this wallet' });
  if (!hasKV()) return send(res, 503, { error: 'storage is not connected yet' });
  const [prev] = await kv(['HGET', 'pay:pickt', wallet]);
  if (prev && +prev >= ts) return send(res, 409, { error: 'a newer pick is already saved' });
  await kv(['HSET', 'pay:picks', wallet, asset], ['HSET', 'pay:pickt', wallet, String(ts)]);
  send(res, 200, { ok: true, wallet, asset });
});
module.exports.message = message;
