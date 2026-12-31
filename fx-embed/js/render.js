/* 紅葉帖 · 推文卡渲染：作者、日期數據、本文、標籤與印章 */

import { state } from './config.js';
import { els, showInfo } from './dom.js';
import { fmtDate, fmtNum, linkify } from './format.js';
import { renderMedia } from './media.js';

/* ════════ 畫面渲染 ════════ */
function render(tweet){
  state.tweet = tweet;

  const a = tweet.author || {};
  const handle = a.screen_name ? `@${a.screen_name}` : "";

  /* 直書資訊條（頁數在 renderMedia 內補上） */
  els.spineNo.textContent  = handle || `№ ${tweet.id}`;
  els.spineNoM.textContent = handle || `№ ${tweet.id}`;

  /* 頭像 */
  els.avatarTxt.textContent = (a.name || "X").trim().charAt(0) || "X";
  if(a.avatar_url){
    els.avatarImg.hidden = false;
    els.avatarTxt.hidden = true;
    els.avatarImg.src = a.avatar_url;
    els.avatarImg.onerror = ()=>{ els.avatarImg.hidden = true; els.avatarTxt.hidden = false; };
  }else{
    els.avatarImg.hidden = true;
    els.avatarTxt.hidden = false;
  }

  /* 作者列 */
  els.authorName.innerHTML = "";
  const nameNode = document.createElement(a.screen_name ? "a" : "span");
  if(a.screen_name){
    nameNode.href = `https://x.com/${a.screen_name}`;
    nameNode.target = "_blank"; nameNode.rel = "noopener";
  }
  nameNode.textContent = a.name || "未知使用者";
  els.authorName.appendChild(nameNode);
  if(handle){
    const h = document.createElement("span");
    h.className = "handle"; h.textContent = handle;
    els.authorName.appendChild(h);
  }

  /* 日期・數據列 */
  els.workMeta.innerHTML = "";
  const bits = [];
  const dt = fmtDate(tweet); if(dt) bits.push(dt);
  const lk = fmtNum(tweet.likes),    rt = fmtNum(tweet.retweets),
        rp = fmtNum(tweet.replies),  vw = fmtNum(tweet.views);
  if(lk) bits.push(`❤ ${lk}`);
  if(rt) bits.push(`🔁 ${rt}`);
  if(rp) bits.push(`💬 ${rp}`);
  if(vw) bits.push(`👁 ${vw}`);
  bits.forEach(t=>{
    const s = document.createElement("span"); s.textContent = t; els.workMeta.appendChild(s);
  });

  /* 印章徽記 */
  els.seals.innerHTML = "";
  const addSeal = (txt, grey, title)=>{
    const s = document.createElement("span");
    s.className = "seal" + (grey ? " grey" : "");
    s.textContent = txt; if(title) s.title = title;
    els.seals.appendChild(s);
  };

  /* 推文本文 */
  els.tweetText.innerHTML = "";
  const text = (tweet.text || "").trim();
  els.tweetText.hidden = !text;
  els.textToggle.classList.remove("on");
  els.textToggle.textContent = "▾ 展開全文";
  els.tweetText.classList.remove("open","fade");
  const hashtags = text ? linkify(text, els.tweetText) : [];

  /* 標籤列 */
  els.tags.innerHTML = "";
  hashtags.forEach(name=>{
    const el = document.createElement("a");
    el.className = "tag";
    el.href = `https://x.com/hashtag/${encodeURIComponent(name)}`;
    el.target = "_blank"; el.rel = "noopener";
    el.textContent = `#${name}`;
    els.tags.appendChild(el);
  });

  /* 連結類操作 */
  const xUrl = tweet.url || `https://x.com/i/status/${tweet.id}`;
  els.openX.href = xUrl;

  /* 媒體 */
  const counts = renderMedia(tweet.media);
  if(counts.video) addSeal("影", false, "含影片");
  if(counts.gif)   addSeal("動", false, "含 GIF 動圖");
  if(tweet.possibly_sensitive) addSeal("敏", false, "標記為敏感內容");
  if(tweet.replying_to) addSeal("覆", true, `回覆 @${tweet.replying_to}`);

  /* 敏感內容遮罩 */
  els.stageWrap.hidden = counts.total === 0 && !counts.external;
  els.gate.hidden = !(tweet.possibly_sensitive && counts.total > 0);

  /* 下載全部 */
  els.dlAll.hidden = state.items.length <= 1;
  if(!els.dlAll.hidden) els.dlAll.textContent = `⬇ 下載全部 ${state.items.length} 幀`;

  if(counts.total === 0 && !counts.external){
    showInfo("此推文不含媒體內容 —— 以下僅顯示文字。");
  }

  els.art.classList.add("on");
  requestAnimationFrame(()=>{
    /* 本文是否需要「展開」按鈕 */
    if(els.tweetText.scrollHeight > els.tweetText.clientHeight + 8){
      els.tweetText.classList.add("fade");
      els.textToggle.classList.add("on");
    }
    els.art.scrollIntoView({behavior:"smooth", block:"start"});
  });
}

export {
  render,
};
