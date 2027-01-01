/* 紅葉帖 · 查詢主流程：FxTwitter 優先，查不到時改用 VxTwitter 備援 */

import { API_BASE, VX_API_BASE, TIMEOUT_MS } from './config.js';
import { els, showErr, hideNotices } from './dom.js';
import { extractTweetId, extractHandle, fetchJson, normalizeVxTweet } from './api.js';
import { render } from './render.js';
import { pushRecent } from './recent.js';

let busy = false;                       /* 防止連按 Enter 造成兩次渲染交錯 */

/* ════════ 查詢主流程 ════════ */
async function lookup(raw){
  if(busy) return;
  hideNotices();
  if(!String(raw).trim()){ showErr("⚠️ 請輸入推文連結或推文 ID"); return; }
  const id = extractTweetId(raw);
  if(!id){ showErr("⚠️ 無法辨識的連結格式，請確認網址是否正確（或直接貼上推文 ID）"); return; }

  busy = true;
  els.art.classList.remove("on");
  els.skeleton.classList.add("on");
  els.goBtn.disabled = true;

  /* API 沒回應時不能讓骨架轉到天荒地老 */
  const ctrl = new AbortController();
  const killer = setTimeout(()=>ctrl.abort(), TIMEOUT_MS);

  try{
    /* 主來源：FxTwitter。若它掛掉（被擋、逾時之外的一切錯誤）也別讓整頁白費，
       留給下方的 VxTwitter 備援接手。 */
    let fx = null;
    try{
      fx = await fetchJson(API_BASE + id, ctrl.signal);
    }catch(err){
      if(ctrl.signal.aborted) throw err;      /* 逾時仍要交給 AbortError 訊息 */
    }
    let tweet = (fx && fx.data && fx.data.code === 200) ? fx.data.tweet : null;

    /* 備援來源：敏感／年齡限制推文常被 FxTwitter 回 404，但推文其實還在 */
    if(!tweet){
      try{
        const vx = await fetchJson(`${VX_API_BASE}${extractHandle(raw)}/status/${id}`, ctrl.signal);
        if(vx.data && vx.data.tweetID) tweet = normalizeVxTweet(vx.data, id);
      }catch(err){
        if(ctrl.signal.aborted) throw err;    /* 備援也失敗時，保留主來源的錯誤訊息 */
      }
    }

    if(!tweet){
      const data = fx && fx.data;
      const errMap = {
        'PRIVATE_TWEET': '🔒 此推文來自受保護的帳戶，無法存取',
        'NOT_FOUND':     '❌ 找不到此推文，可能已被刪除',
        'API_FAIL':      '⚠️ API 暫時無法使用，請稍後再試'
      };
      const e = new Error((data && errMap[data.message])
        || `⚠️ 取得推文失敗（${(data && data.message) || (fx ? 'HTTP ' + fx.status : '連線失敗')}）`);
      e.friendly = true;   /* 已是可直接顯示的訊息，不要被下方的網路錯誤蓋掉 */
      throw e;
    }
    render(tweet);
    pushRecent(tweet);
    try{ history.replaceState(null, "", `?id=${tweet.id || id}`); }catch(_){}
  }catch(err){
    console.error(err);
    showErr(err.friendly ? err.message
          : err.name === "AbortError" ? `⚠️ 等候超過 ${TIMEOUT_MS/1000} 秒仍無回應，請稍後再試`
          : "⚠️ 網路錯誤，請檢查連線後重試");
  }finally{
    clearTimeout(killer);
    els.skeleton.classList.remove("on");
    els.goBtn.disabled = false;
    busy = false;
  }
}

export {
  lookup,
};
