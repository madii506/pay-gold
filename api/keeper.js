// the payroll: run once an hour by a trigger that knows PAY_KEEPER_SECRET.
// 1 collect the coin's creator fees  2 read every bag from the chain  3 split the new fees by bag size
// 4 buy each asset group's total through Jupiter  5 send every holder their part  6 write the round to the ledger
// ?dry=1 plans the round and sends nothing.
const { Connection, Keypair, PublicKey, VersionedTransaction, Transaction, ComputeBudgetProgram } = require('@solana/web3.js');
const spl = require('@solana/spl-token');
const bs58m = require('bs58'); const bs58 = bs58m.default || bs58m;
const { env, kv, hasKV, hashToObj, MENU, DEFAULT_PICK, liveMenu, jget, JUP, jupHeaders, send, wrap, q } = require('./_lib');

const LAMPORTS = 1e9;
const numEnv = (k, d) => { const v = parseFloat(env(k)); return isFinite(v) ? v : d; };
function keypair() {
  const s = env('PAY_KEEPER_KEY'); if (!s) throw new Error('PAY_KEEPER_KEY is not set');
  const bytes = s.startsWith('[') ? Uint8Array.from(JSON.parse(s)) : bs58.decode(s);
  return bytes.length === 64 ? Keypair.fromSecretKey(bytes) : Keypair.fromSeed(bytes.slice(0, 32));
}
const rpcUrl = () => env('RPC_URL') || (env('HELIUS_API_KEY') ? `https://mainnet.helius-rpc.com/?api-key=${env('HELIUS_API_KEY')}` : 'https://api.mainnet-beta.solana.com');
const prio = () => ComputeBudgetProgram.setComputeUnitPrice({ microLamports: Math.round(numEnv('PAY_PRIORITY_MICROLAMPORTS', 20000)) });

async function confirmAll(conn, sigs, ms = 45000) {
  const t0 = Date.now(), done = new Map();
  while (Date.now() - t0 < ms && done.size < sigs.length) {
    const left = sigs.filter(s => !done.has(s));
    const r = await conn.getSignatureStatuses(left);
    r.value.forEach((v, i) => { if (v && (v.confirmationStatus === 'confirmed' || v.confirmationStatus === 'finalized')) done.set(left[i], v.err ? 'err' : 'ok'); });
    if (done.size < sigs.length) await new Promise(x => setTimeout(x, 1500));
  }
  return sigs.map(s => done.get(s) || 'timeout');
}

// 1 · the coin's creator fees, through PumpPortal's local transaction builder (the keeper signs it here)
async function collectFees(conn, kp, ca) {
  try {
    const r = await fetch('https://pumpportal.fun/api/trade-local', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ publicKey: kp.publicKey.toBase58(), action: 'collectCreatorFee', priorityFee: 0.00001, pool: env('PAY_POOL') || 'pump', mint: ca }) });
    if (r.status !== 200) return { ok: false, why: 'pumpportal answered ' + r.status };
    const tx = VersionedTransaction.deserialize(new Uint8Array(await r.arrayBuffer())); tx.sign([kp]);
    const sig = await conn.sendTransaction(tx, { maxRetries: 3 });
    const [st] = await confirmAll(conn, [sig], 40000);
    return { ok: st === 'ok', sig, status: st };
  } catch (e) { return { ok: false, why: String(e.message || e).slice(0, 160) }; }
}

// 2 · every bag of PAY, read from the chain; pools and program-owned accounts are off-curve, so they drop out
async function bags(conn, ca, exclude) {
  const mintPk = new PublicKey(ca), info = await conn.getAccountInfo(mintPk);
  if (!info) throw new Error('PAY_CA is not a mint');
  const prog = info.owner, decimals = info.data[44];
  const filters = [{ memcmp: { offset: 0, bytes: ca } }]; if (prog.equals(spl.TOKEN_PROGRAM_ID)) filters.push({ dataSize: 165 });
  const accs = await conn.getProgramAccounts(prog, { filters, dataSlice: { offset: 32, length: 40 } });
  const m = new Map();
  for (const a of accs) {
    const d = a.account.data; if (d.length < 40) continue;
    const amt = d.readBigUInt64LE(32); if (amt === 0n) continue;
    const ownerBytes = d.subarray(0, 32); if (!PublicKey.isOnCurve(ownerBytes)) continue;
    const w = new PublicKey(ownerBytes).toBase58(); if (exclude.has(w)) continue;
    m.set(w, (m.get(w) || 0n) + amt);
  }
  return { bags: m, decimals };
}

// 4 · one Jupiter swap per asset group: SOL in, the asset out to the keeper; returns the raw amount received
async function buy(conn, kp, mint, lamports, slippageBps) {
  const quote = await jget(`${JUP()}/swap/v1/quote?inputMint=So11111111111111111111111111111111111111112&outputMint=${mint}&amount=${lamports}&slippageBps=${slippageBps}&restrictIntermediateTokens=true`, 12000, jupHeaders());
  if (!quote || !quote.outAmount) throw new Error('no route');
  const r = await fetch(`${JUP()}/swap/v1/swap`, { method: 'POST', headers: { 'content-type': 'application/json', ...jupHeaders() }, body: JSON.stringify({ quoteResponse: quote, userPublicKey: kp.publicKey.toBase58(), wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 200000, priorityLevel: 'high' } } }) });
  const j = await r.json(); if (!j.swapTransaction) throw new Error('swap build failed');
  const tx = VersionedTransaction.deserialize(Buffer.from(j.swapTransaction, 'base64')); tx.sign([kp]);
  const sig = await conn.sendTransaction(tx, { maxRetries: 3, skipPreflight: false });
  const [st] = await confirmAll(conn, [sig], 50000);
  if (st !== 'ok') throw new Error('swap ' + st + ' ' + sig);
  return { sig, quoteOut: BigInt(quote.outAmount) };
}
async function tokenBalance(conn, owner, mint, prog) {
  const ata = spl.getAssociatedTokenAddressSync(mint, owner, false, prog);
  try { const b = await conn.getTokenAccountBalance(ata); return BigInt(b.value.amount); } catch (e) { return 0n; }
}

module.exports = wrap(async (req, res) => {
  const secret = env('PAY_KEEPER_SECRET'), got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '') || q(req).get('key') || '';
  if (!secret || got !== secret) return send(res, 401, { error: 'not authorised' });
  const dry = q(req).get('dry') === '1', ca = env('PAY_CA');
  if (!ca) return send(res, 400, { error: 'PAY_CA is not set' });
  if (!hasKV()) return send(res, 400, { error: 'storage is not connected' });
  const kp = keypair(), conn = new Connection(rpcUrl(), 'confirmed'), me = kp.publicKey.toBase58();
  const id = Date.now().toString(36);
  if (!dry) { const [lock] = await kv(['SET', 'pay:lock', id, 'NX', 'EX', 900]); if (lock !== 'OK') return send(res, 409, { error: 'a payroll is already running' }); }
  const log = []; const note = s => log.push(s);
  try {
    // 1 · fees
    const fee = dry ? { ok: false, why: 'dry run' } : await collectFees(conn, kp, ca); note('collect: ' + (fee.ok ? fee.sig : fee.why));
    // the money: the keeper's SOL above the reserve; what's owed from earlier hours is already inside it
    const reserve = BigInt(Math.round(numEnv('PAY_RESERVE_SOL', 0.05) * LAMPORTS));
    const balance = BigInt(await conn.getBalance(kp.publicKey));
    const [owedRaw, picksRaw, pendRaw] = await kv(['HGETALL', 'pay:owed'], ['HGETALL', 'pay:picks'], ['HGETALL', 'pay:pending']);
    const owed = new Map(Object.entries(hashToObj(owedRaw)).map(([w, v]) => [w, BigInt(v)]));
    const picks = hashToObj(picksRaw), pending = hashToObj(pendRaw);
    const owedSum = [...owed.values()].reduce((s, v) => s + v, 0n);
    let fresh = balance - reserve - owedSum; if (fresh < 0n) fresh = 0n;
    const cap = BigInt(Math.round(numEnv('PAY_MAX_ROUND_SOL', 1e6) * LAMPORTS)); if (fresh > cap) fresh = cap;
    // 2 · bags
    const exclude = new Set([me, ...env('PAY_EXCLUDE').split(',').map(s => s.trim()).filter(Boolean)]);
    const { bags: B, decimals } = await bags(conn, ca, exclude);
    const minHold = BigInt(Math.round(numEnv('PAY_MIN_HOLD', 100000))) * 10n ** BigInt(decimals);
    const eligible = [...B.entries()].filter(([, v]) => v >= minHold);
    const total = eligible.reduce((s, [, v]) => s + v, 0n);
    // 3 · the split
    const share = new Map(owed);
    if (total > 0n && fresh > 0n) for (const [w, v] of eligible) share.set(w, (share.get(w) || 0n) + fresh * v / total);
    const menu = await liveMenu(), live = new Map(menu.assets.filter(a => a.ok).map(a => [a.k, a]));
    const minPay = BigInt(Math.round(numEnv('PAY_MIN_PAY_SOL', 0.003) * LAMPORTS));
    const maxRecipients = Math.round(numEnv('PAY_MAX_RECIPIENTS', 120));
    const groups = new Map(), nextOwed = new Map();
    const ranked = [...share.entries()].sort((a, b) => (b[1] > a[1] ? 1 : b[1] < a[1] ? -1 : 0));
    let n = 0;
    for (const [w, lam] of ranked) {
      let k = picks[w] && live.has(picks[w]) ? picks[w] : DEFAULT_PICK; if (!live.has(k)) k = [...live.keys()][0];
      if (!k || lam < minPay || n >= maxRecipients) { if (lam > 0n) nextOwed.set(w, lam); continue; }
      n++; if (!groups.has(k)) groups.set(k, []); groups.get(k).push({ w, lam });
    }
    const plan = { id, t: Math.floor(Date.now() / 1000), dry, keeper: me, balance: Number(balance) / LAMPORTS, fresh: Number(fresh) / LAMPORTS, owedBefore: Number(owedSum) / LAMPORTS, holders: B.size, eligible: eligible.length, groups: Object.fromEntries([...groups].map(([k, g]) => [k, { wallets: g.length, sol: Number(g.reduce((s, x) => s + x.lam, 0n)) / LAMPORTS }])), rolled: nextOwed.size, log };
    if (dry || !groups.size) {
      if (!dry) { await kv(['LPUSH', 'pay:rounds', JSON.stringify({ ...plan, sol: plan.fresh, paid: {}, txs: fee.sig ? [fee.sig] : [], note: 'nothing to pay this hour' })], ['LTRIM', 'pay:rounds', 0, 999]); }
      return send(res, 200, plan);
    }
    // 4 + 5 · per asset: subtract new-account rent from its holders, buy the group total, send each part
    const paid = {}, txs = fee.sig ? [fee.sig] : [], perWallet = [];
    const slip = Math.round(numEnv('PAY_SLIPPAGE_BPS', 100));
    for (const [k, g] of groups) {
      const a = live.get(k), mint = new PublicKey(a.mint);
      const mInfo = await conn.getAccountInfo(mint); const prog = mInfo.owner;
      const mintObj = await spl.getMint(conn, mint, 'confirmed', prog);
      const len = prog.equals(spl.TOKEN_2022_PROGRAM_ID) ? spl.getAccountLenForMint(mintObj) : 165;
      const rent = BigInt(await conn.getMinimumBalanceForRentExemption(len));
      const atas = g.map(x => spl.getAssociatedTokenAddressSync(mint, new PublicKey(x.w), false, prog));
      const infos = [];
      for (let i = 0; i < atas.length; i += 100) infos.push(...(await conn.getMultipleAccountsInfo(atas.slice(i, i + 100))));
      const payees = [];
      g.forEach((x, i) => { const need = infos[i] ? 0n : rent; if (x.lam - need < minPay) { nextOwed.set(x.w, x.lam); return; } payees.push({ ...x, ata: atas[i], net: x.lam - need }); });
      if (!payees.length) continue;
      const totalLam = payees.reduce((s, x) => s + x.net, 0n);
      const before = await tokenBalance(conn, kp.publicKey, mint, prog);
      let swap;
      try { swap = await buy(conn, kp, a.mint, totalLam.toString(), slip); txs.push(swap.sig); }
      catch (e) { note(`buy ${k}: ${e.message}`); payees.forEach(x => nextOwed.set(x.w, x.lam)); continue; }
      const after = await tokenBalance(conn, kp.publicKey, mint, prog);
      const got = after - before > 0n ? after - before : 0n; if (got === 0n) { note(`buy ${k}: nothing received`); payees.forEach(x => nextOwed.set(x.w, x.lam)); continue; }
      const src = spl.getAssociatedTokenAddressSync(mint, kp.publicKey, false, prog);
      const parts = payees.map(x => ({ ...x, amt: got * x.net / totalLam })).filter(x => x.amt > 0n);
      const sigs = [], batches = [];
      for (let i = 0; i < parts.length; i += 5) batches.push(parts.slice(i, i + 5));
      const bh = await conn.getLatestBlockhash('confirmed');
      for (const b of batches) {
        const tx = new Transaction({ feePayer: kp.publicKey, recentBlockhash: bh.blockhash }).add(prio());
        for (const x of b) {
          tx.add(spl.createAssociatedTokenAccountIdempotentInstruction(kp.publicKey, x.ata, new PublicKey(x.w), mint, prog));
          tx.add(spl.createTransferCheckedInstruction(src, mint, x.ata, kp.publicKey, x.amt, mintObj.decimals, [], prog));
        }
        tx.sign(kp);
        sigs.push(await conn.sendRawTransaction(tx.serialize(), { maxRetries: 3 }));
      }
      const st = await confirmAll(conn, sigs, 50000);
      const div = 10 ** mintObj.decimals; let sentAmt = 0, sentN = 0;
      batches.forEach((b, i) => {
        if (st[i] === 'ok') { b.forEach(x => { sentAmt += Number(x.amt) / div; sentN++; perWallet.push([x.w, JSON.stringify({ t: plan.t, k, amount: Number(x.amt) / div, sol: Number(x.lam) / LAMPORTS, tx: sigs[i] })]); }); txs.push(sigs[i]); }
        else { b.forEach(x => { pending[x.w + ':' + k] = String(x.amt); }); note(`send ${k} batch ${i}: ${st[i]}, kept as pending`); }
      });
      paid[k] = { amount: sentAmt, wallets: sentN, sol: Number(totalLam) / LAMPORTS };
    }
    // 6 · the ledger, what each wallet got, and what waits for next hour
    const cmds = [['LPUSH', 'pay:rounds', JSON.stringify({ id, t: plan.t, sol: plan.fresh, holders: plan.holders, eligible: plan.eligible, paid, rolled: nextOwed.size, txs })], ['LTRIM', 'pay:rounds', 0, 999], ['DEL', 'pay:owed']];
    if (nextOwed.size) cmds.push(['HSET', 'pay:owed', ...[...nextOwed].flatMap(([w, v]) => [w, v.toString()])]);
    for (const [w, j] of perWallet) cmds.push(['LPUSH', 'pay:paid:' + w, j], ['LTRIM', 'pay:paid:' + w, 0, 199]);
    cmds.push(['DEL', 'pay:pending']); const pend = Object.entries(pending); if (pend.length) cmds.push(['HSET', 'pay:pending', ...pend.flat()]);
    await kv(...cmds);
    send(res, 200, { ...plan, paid, txs, rolled: nextOwed.size });
  } finally { if (!dry) await kv(['DEL', 'pay:lock']).catch(() => { }); }
});
