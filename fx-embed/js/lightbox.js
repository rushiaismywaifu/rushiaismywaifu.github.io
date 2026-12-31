/* 紅葉帖 · 燈箱：全螢幕預覽與上一張／下一張 */

import { state } from './config.js';
import { els } from './dom.js';

/* ════════ 燈箱 ════════ */
function openLightbox(i){
  if(!state.viewable.length) return;
  state.lb = Math.max(0, Math.min(i, state.viewable.length - 1));
  els.lightbox.classList.add("on");
  document.body.style.overflow = "hidden";
  syncLightbox();
}
function syncLightbox(){
  const v = state.viewable[state.lb]; if(!v) return;
  els.lbImg.src = v.src;
  els.lbImg.alt = v.label;
  /* 原始畫質 (?name=orig) 取不到時，退回畫面上已載入的尺寸 */
  els.lbImg.onerror = ()=>{
    if(!v.fb || els.lbImg.dataset.fb === v.src) return;
    els.lbImg.dataset.fb = v.src;
    els.lbImg.src = v.fb;
  };
  const multi = state.viewable.length > 1;
  els.lbPrev.hidden = els.lbNext.hidden = !multi;
  els.lbCount.textContent = multi ? `${state.lb+1} ／ ${state.viewable.length}` : "";
}
function stepLightbox(d){
  if(!els.lightbox.classList.contains("on") || state.viewable.length < 2) return;
  const n = state.viewable.length;
  state.lb = (state.lb + d + n) % n;
  syncLightbox();
}
function closeLightbox(){
  els.lightbox.classList.remove("on");
  els.lbImg.src = "";
  document.body.style.overflow = "";
}

export {
  openLightbox,
  stepLightbox,
  closeLightbox,
};
