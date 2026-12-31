/* 紅葉帖 · 最近查詢：localStorage 紀錄與快速標籤 */

import { RECENT_KEY } from './config.js';
import { els, store } from './dom.js';
import { lookup } from './lookup.js';

/* ── 最近查詢 ── */
function readRecent(){
  try{ return JSON.parse(store.get(RECENT_KEY) || "[]"); }catch(_){ return []; }
}
function pushRecent(tweet){
  const a = tweet.author || {};
  const label = a.screen_name ? `@${a.screen_name}` : (tweet.text || "").slice(0,16) || `#${tweet.id}`;
  const list = readRecent().filter(x=>x.id !== tweet.id);
  list.unshift({ id:tweet.id, label });
  store.set(RECENT_KEY, JSON.stringify(list.slice(0,8)));
  renderRecent();
}
function renderRecent(){
  const list = readRecent();
  els.recentRow.hidden = list.length === 0;
  els.recentChips.innerHTML = "";
  list.forEach(x=>{
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = x.label || `#${x.id}`;
    b.title = `#${x.id}`;
    b.addEventListener("click", ()=>{ els.q.value = x.id; lookup(x.id); });
    els.recentChips.appendChild(b);
  });
}

export {
  pushRecent,
  renderRecent,
};
