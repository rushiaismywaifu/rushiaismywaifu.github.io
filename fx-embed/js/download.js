/* 紅葉帖 · 下載：先試著抓成 blob，被 CORS 擋下才退回開新分頁 */

import { state } from './config.js';
import { els, toast } from './dom.js';

/* ── 下載全部 ──
   跨網域的 <a download> 會被瀏覽器忽略（只會另開分頁），
   所以先試著把檔案抓成 blob 再存檔；被 CORS 擋下時才退回開新分頁。 */
function fileName(it, i){
  const t = state.tweet || {};
  const sn = (t.author && t.author.screen_name) || "x";
  const ext = (it.url.split("?")[0].match(/\.(\w{3,4})$/) || [,"jpg"])[1];
  return `${sn}_${t.id}_${i+1}.${ext}`;
}
async function saveBlob(url, name){
  try{
    const r = await fetch(url, { referrerPolicy:"no-referrer" });
    if(!r.ok) return false;
    const href = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(href), 8000);
    return true;
  }catch(_){ return false; }
}
async function downloadAll(){
  if(!state.items.length) return;
  els.dlAll.disabled = true;
  toast(`開始下載 ${state.items.length} 個檔案…`);
  let saved = 0;
  for(let i=0;i<state.items.length;i++){
    const it = state.items[i];
    if(await saveBlob(it.url, fileName(it, i))){ saved++; }
    else{
      const a = document.createElement("a");
      a.href = it.url; a.target = "_blank"; a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
    }
    await new Promise(r=>setTimeout(r, 420));
  }
  els.dlAll.disabled = false;
  toast(saved === state.items.length ? `已下載 ${saved} 個檔案`
      : saved ? `已下載 ${saved} 個，其餘已開新分頁`
      : "瀏覽器不允許直接下載，已改為開新分頁");
}

export {
  downloadAll,
};
