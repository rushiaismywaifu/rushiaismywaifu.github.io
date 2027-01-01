/* 紅葉帖 · 設定與共用狀態：推文來源、API 端點、常數與目前檢視狀態 */

const SUPPORTED_DOMAINS = [
  'x.com','twitter.com','fixupx.com','fixvx.com',
  'fxtwitter.com','vxtwitter.com','xcancel.com',
  'nitter.net','nitter.privacydev.net'
];
const API_BASE   = 'https://api.fxtwitter.com/i/status/';
const VX_API_BASE = 'https://api.vxtwitter.com/';
const FX_HOST    = 'https://fxtwitter.com';
const RECENT_KEY = 'momiji_recent';

/* ── 狀態 ── */
const state = { tweet:null, items:[], viewable:[], lb:0 };

const TIMEOUT_MS = 15000;

export {
  SUPPORTED_DOMAINS,
  API_BASE,
  VX_API_BASE,
  FX_HOST,
  RECENT_KEY,
  state,
  TIMEOUT_MS,
};
