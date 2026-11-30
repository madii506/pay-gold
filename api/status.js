// the live strip: is the payroll on, the vault's SOL, how many picks are saved, the last payday
const nacl = require('tweetnacl'); const bs58m = require('bs58'); const bs58 = bs58m.default || bs58m;
const { env, rpc, kv, hasKV, wrap, send, MENU } = require('./_lib');
function vaultAddress() {
  const s = env('PAY_KEEPER_KEY'); if (!s) return env('PAY_VAULT') || null;
  try { const b = s.startsWith('[') ? Uint8Array.from(JSON.parse(s)) : bs58.decode(s); const kp = b.length === 64 ? nacl.sign.keyPair.fromSecretKey(b) : nacl.sign.keyPair.fromSeed(b.slice(0, 32)); return bs58.encode(kp.publicKey); } catch (e) { return null; }
}
module.exports = wrap(async (req, res) => {
  const ca = env('PAY_CA') || null, vault = vaultAddress();
  const out = { ca, keeper: !!(env('PAY_KEEPER_KEY') && hasKV() && ca), storage: hasKV(), vault: vault ? { address: vault, sol: null } : null, picks: null, picked: null, last: null };
  const jobs = [];
  if (vault) jobs.push(rpc('getBalance', [vault]).then(r => { out.vault.sol = (r.value || 0) / 1e9; }).catch(() => { }));
  if (hasKV()) jobs.push(kv(['HVALS', 'pay:picks'], ['LINDEX', 'pay:rounds', 0]).then(([vals, last]) => {
    const c = Object.fromEntries(MENU.map(m => [m.k, 0])); (vals || []).forEach(v => { if (c[v] != null) c[v]++; });
    out.picks = c; out.picked = (vals || []).length;
    if (last) { try { const r = JSON.parse(last); out.last = { t: r.t, sol: r.sol }; } catch (e) { } }
  }).catch(() => { }));
  await Promise.all(jobs);
  send(res, 200, out, 'public, s-maxage=20');
});
