const { liveMenu, wrap, send } = require('./_lib');
module.exports = wrap(async (req, res) => { send(res, 200, await liveMenu(), 'public, s-maxage=60, stale-while-revalidate=120'); });
