// flat icons in the mark's style: two blues, a dark outline. Every asset is a physical thing.
const D = '#081626', L = '#94ccfc', M = '#64a4e6', S1 = '#d6e0ec', S2 = '#9fb0c4', G = 'stroke="#081626" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
const bar = (x, y, k, top, front) => {
  const bw = 30 * k, tw = 23 * k, fh = 11 * k, th = 4.5 * k, tt = 18 * k, cx = x;
  return `<path d="M${cx - tw / 2} ${y - fh}L${cx + tw / 2} ${y - fh}L${cx + tt / 2} ${y - fh - th}L${cx - tt / 2} ${y - fh - th}Z" fill="${top}" ${G}/>` +
    `<path d="M${cx - bw / 2} ${y}L${cx + bw / 2} ${y}L${cx + tw / 2} ${y - fh}L${cx - tw / 2} ${y - fh}Z" fill="${front}" ${G}/>`;
};
const note = (sym) => `<rect x="5" y="12" width="38" height="24" rx="4" fill="${L}" ${G}/><rect x="9.5" y="16.5" width="29" height="15" rx="2" fill="none" stroke="#081626" stroke-width="1.8"/><circle cx="24" cy="24" r="6.4" fill="${M}" ${G}/><text x="24" y="27.6" text-anchor="middle" font-family="JB,ui-monospace,monospace" font-weight="700" font-size="10" fill="#081626">${sym}</text>`;
export const ICONS = {
  env: `<rect x="6" y="14" width="36" height="25" rx="4" fill="${M}" ${G}/><path d="M7.5 16.5 24 28.5 40.5 16.5" fill="none" ${G}/><path d="M7.5 37 19 25.5M40.5 37 29 25.5" fill="none" stroke="#081626" stroke-width="2.2" stroke-linecap="round"/>`,
  gold: bar(24, 34, 1, L, M),
  gold3: bar(15.5, 39, 0.62, L, M) + bar(32.5, 39, 0.62, L, M) + bar(24, 28.5, 0.62, L, M),
  silver: bar(15.5, 39, 0.62, S1, S2) + bar(32.5, 39, 0.62, S1, S2) + bar(24, 28.5, 0.62, S1, S2),
  usd: note('$'),
  eur: note('€'),
  wallet: `<rect x="6" y="13" width="34" height="25" rx="5" fill="${M}" ${G}/><path d="M10 13 30 7.5c2-.5 3 .5 3 2.5V13" fill="${L}" ${G}/><rect x="28" y="21" width="15" height="9" rx="3" fill="${L}" ${G}/><circle cx="33" cy="25.5" r="1.8" fill="#081626"/>`,
  vault: `<rect x="7" y="8" width="34" height="32" rx="5" fill="${M}" ${G}/><circle cx="24" cy="24" r="9" fill="${L}" ${G}/><path d="M24 18v12M18 24h12" ${G}/><path d="M11 40v3M37 40v3" ${G}/>`,
  split: `<circle cx="24" cy="24" r="15" fill="${M}" ${G}/><path d="M24 24V9a15 15 0 0 1 13.5 21.5Z" fill="${L}" ${G}/><path d="M24 24 10.8 31.2" ${G}/>`,
  trade: `<rect x="7" y="9" width="34" height="30" rx="5" fill="${L}" ${G}/><path d="M13 30l6-7 5 4 10-11" fill="none" ${G}/><path d="M29 16h5v5" fill="none" ${G}/>`,
  buy: `<circle cx="17" cy="24" r="10" fill="${M}" ${G}/><path d="M28 24h9m-4-4 4 4-4 4" fill="none" ${G}/>` + bar(37, 38, 0.38, L, M),
  clock: `<circle cx="24" cy="24" r="16" fill="${L}" ${G}/><path d="M24 14v10l7 4" fill="none" ${G}/>`,
  sign: `<rect x="9" y="7" width="30" height="34" rx="4" fill="${L}" ${G}/><path d="M15 16h18M15 22h12" ${G}/><path d="M14 33c3-4 5 3 8-1s3 2 6 0 3-2 6-1" fill="none" ${G}/>`,
  shield: `<path d="M24 6 39 11v11c0 10-6.5 16-15 20C15.5 38 9 32 9 22V11Z" fill="${M}" ${G}/><path d="M17 24l5 5 9-10" fill="none" ${G}/>`,
  pin: `<path d="M24 42s13-12 13-22a13 13 0 0 0-26 0c0 10 13 22 13 22Z" fill="${M}" ${G}/><circle cx="24" cy="20" r="5" fill="${L}" ${G}/>`,
  check: `<circle cx="24" cy="24" r="16" fill="${M}" ${G}/><path d="M17 24.5l5 5 9.5-10" fill="none" stroke="#081626" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  alert: `<path d="M24 7 42 39H6Z" fill="${M}" ${G}/><path d="M24 19v9" ${G}/><circle cx="24" cy="33.5" r="1.6" fill="#081626"/>`,
  lock: `<rect x="10" y="21" width="28" height="20" rx="4" fill="${M}" ${G}/><path d="M16 21v-5a8 8 0 0 1 16 0v5" fill="none" ${G}/><circle cx="24" cy="31" r="2.6" fill="#081626"/>`,
  ledger: `<rect x="9" y="7" width="30" height="34" rx="4" fill="${L}" ${G}/><path d="M15 15h18M15 21h18M15 27h18M15 33h10" ${G}/>`,
};
export const icon = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${ICONS[k] || ''}</svg>`;
export function paint(root = document) { root.querySelectorAll('[data-icon]').forEach(e => { if (!e.dataset.done) { e.innerHTML = icon(e.dataset.icon); e.dataset.done = 1; } }); }
