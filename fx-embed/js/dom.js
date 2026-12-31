/* 紅葉帖 · DOM 基礎：元素參照、localStorage、提示訊息與剪貼簿 */

/* ── 小工具 ── */
const $ = id => document.getElementById(id);
const els = {
  q:$("q"), goBtn:$("goBtn"), pasteBtn:$("pasteBtn"),
  noticeErr:$("noticeErr"), noticeInfo:$("noticeInfo"), skeleton:$("skeleton"),
  art:$("art"), spineNo:$("spineNo"), spinePg:$("spinePg"), spineNoM:$("spineNoM"), spinePgM:$("spinePgM"),
  avatarImg:$("avatarImg"), avatarTxt:$("avatarTxt"),
  authorName:$("authorName"), workMeta:$("workMeta"), seals:$("seals"),
  tweetText:$("tweetText"), textToggle:$("textToggle"),
  stageWrap:$("stageWrap"), mediaBox:$("mediaBox"), gate:$("gate"), gateBtn:$("gateBtn"), tags:$("tags"),
  copyFx:$("copyFx"), copyX:$("copyX"), openX:$("openX"), dlAll:$("dlAll"),
  lightbox:$("lightbox"), lbImg:$("lbImg"), lbClose:$("lbClose"), lbPrev:$("lbPrev"), lbNext:$("lbNext"), lbCount:$("lbCount"),
  toast:$("toast"), recentRow:$("recentRow"), recentChips:$("recentChips"), recentClear:$("recentClear"),
};

/* localStorage 需以 try/catch 包覆（隱私模式或沙盒環境可能拋錯） */
const store = {
  get(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(_){} },
  del(k){ try{ localStorage.removeItem(k); }catch(_){} },
};

let toastTimer;
function toast(msg){
  els.toast.textContent = msg;
  els.toast.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>els.toast.classList.remove("on"), 2200);
}
async function copyText(text, okMsg){
  try{ await navigator.clipboard.writeText(text); toast(okMsg); }
  catch(_){
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); toast(okMsg); }catch(e){ toast("複製失敗，請手動複製"); }
    ta.remove();
  }
}

/* ── 通知 ── */
function showErr(msg){ els.noticeErr.textContent = msg; els.noticeErr.classList.add("on"); }
function showInfo(msg){ els.noticeInfo.textContent = msg; els.noticeInfo.classList.add("on"); }
function hideNotices(){ els.noticeErr.classList.remove("on"); els.noticeInfo.classList.remove("on"); }

export {
  $,
  els,
  store,
  toast,
  copyText,
  showErr,
  showInfo,
  hideNotices,
};
