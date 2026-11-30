// a wallet's paystub: its PAY bag, its pick, what it's been paid, what's waiting
const { env, rpc, kv, hasKV, wrap, send, q, isAddr, DEFAULT_PICK } = require('./_lib');
module.exports = wrap(async (req, res) => {
  const w = q(req).get('wallet'); if (!isAddr(w)) return send(res, 400, { error: 'bad wallet' });
  const ca = env('PAY_CA') || null, out = { wallet: w, ca, pick: DEFAULT_PICK, saved: false, balance: null, payouts: [], owed: 0, storage: hasKV() };
  const jobs = [];
  if (ca) jobs.push(rpc('getTokenAccountsByOwner', [w, { mint: ca }, { encoding: 'jsonParsed' }]).then(r => { out.balance = (r.value || []).reduce((s, a) => s + (+a.account.data.parsed.info.tokenAmount.uiAmountString || 0), 0); }).catch(() => { out.balance = null; }));
  if (hasKV()) jobs.push(kv(['HGET', 'pay:picks', w], ['LRANGE', 'pay:paid:' + w, 0, 49], ['HGET', 'pay:owed', w]).then(([p, l, o]) => {
    if (p) { out.pick = p; out.saved = true; }
    out.payouts = (l || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);
    out.owed = o ? +o / 1e9 : 0;
  }));
  await Promise.all(jobs);
  send(res, 200, out);
});
