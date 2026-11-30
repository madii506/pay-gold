const { kv, hasKV, wrap, send } = require('./_lib');
module.exports = wrap(async (req, res) => {
  if (!hasKV()) return send(res, 200, { rounds: [], storage: false });
  const [list] = await kv(['LRANGE', 'pay:rounds', 0, 99]);
  const rounds = (list || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(r => r && !r.dry);
  send(res, 200, { rounds, storage: true }, 'public, s-maxage=20');
});
