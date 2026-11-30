const { env, hasKV, wrap, send, DEFAULT_PICK } = require('./_lib');
module.exports = wrap(async (req, res) => {
  const ca = env('PAY_CA') || null;
  send(res, 200, { ca, x: env('PAY_X') || null, keeper: !!(env('PAY_KEEPER_KEY') && hasKV() && ca), storage: hasKV(), default: DEFAULT_PICK }, 'public, s-maxage=30');
});
