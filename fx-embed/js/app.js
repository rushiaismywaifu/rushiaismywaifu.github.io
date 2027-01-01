/* 紅葉帖 · 進入點：事件繫結、啟動動畫與網址參數初始化 */

import { FX_HOST, RECENT_KEY, state } from './config.js';
import { els, store, toast, copyText } from './dom.js';
import { lookup } from './lookup.js';
import { closeLightbox, stepLightbox } from './lightbox.js';
import { downloadAll } from './download.js';
import { renderRecent } from './recent.js';
import { startLeaves } from './leaves.js';

startLeaves();

/* ════════ 事件繫結 ════════ */
els.goBtn.addEventListener("click", ()=>lookup(els.q.value));
els.q.addEventListener("keydown", e=>{ if(e.key === "Enter") lookup(els.q.value); });
els.pasteBtn.addEventListener("click", async ()=>{
  try{
    const t = await navigator.clipboard.readText();
    if(t){ els.q.value = t.trim(); lookup(t); }
  }catch(_){ els.q.focus(); toast("瀏覽器未授權讀取剪貼簿，請手動貼上"); }
});
els.recentClear.addEventListener("click", ()=>{ store.del(RECENT_KEY); renderRecent(); });

els.lbClose.addEventListener("click", closeLightbox);
els.lbPrev.addEventListener("click", ()=>stepLightbox(-1));
els.lbNext.addEventListener("click", ()=>stepLightbox(1));
els.lightbox.addEventListener("click", e=>{ if(e.target === els.lightbox) closeLightbox(); });

document.addEventListener("keydown", e=>{
  if(e.target === els.q) return;
  if(e.key === "Escape"){ closeLightbox(); return; }
  if(e.key === "ArrowLeft")  stepLightbox(-1);
  if(e.key === "ArrowRight") stepLightbox(1);
});

els.gateBtn.addEventListener("click", ()=>{ els.gate.hidden = true; });
els.textToggle.addEventListener("click", ()=>{
  const open = els.tweetText.classList.toggle("open");
  els.textToggle.textContent = open ? "▴ 收合" : "▾ 展開全文";
});

els.copyFx.addEventListener("click", ()=>{
  const t = state.tweet; if(!t) return;
  const sn = t.author && t.author.screen_name;
  const url = sn ? `${FX_HOST}/${sn}/status/${t.id}` : `${FX_HOST}/i/status/${t.id}`;
  copyText(url, "已複製 FxEmbed 連結 — 貼到 Discord 即會展開媒體");
});
els.copyX.addEventListener("click", ()=>{
  const t = state.tweet; if(!t) return;
  copyText(t.url || `https://x.com/i/status/${t.id}`, "已複製 X 網址");
});
els.dlAll.addEventListener("click", downloadAll);

/* ── 初始化 ── */
renderRecent();
(function initFromUrl(){
  const sp = new URLSearchParams(location.search);
  const q = sp.get("id") || sp.get("url");
  if(q){ els.q.value = q; lookup(q); }
})();
