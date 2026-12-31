/* 紅葉帖 · 媒體網址轉換：圖片尺寸、影片代理、GIF 轉換與 HEVC 偵測 */

/* ════════ URL 轉換工具 ════════ */

/**
 * 圖片尺寸：pbs.twimg.com 支援 ?name=large / orig 等尺寸參數
 *   顯示用 large（省流量）、下載與燈箱用 orig（原始畫質）
 */
function photoSize(url, size){
  try{
    const u = new URL(url);
    if(!/(^|\.)twimg\.com$/.test(u.hostname)) return url;
    u.searchParams.set("name", size);
    return u.toString();
  }catch(_){ return url; }
}

/**
 * 影片：透過 video.fxtwitter.com 代理 (Cloudflare kitchen-sink proxy)
 *
 * 修正重點：
 *   原本用 `api.fxtwitter.com/2/go?url=...` (只是 302 重新導向到 video.twimg.com)。
 *   這個 302 重新導向在 <video> 元素上會出問題：
 *     1. 跨域重新導向的 Range 請求 (用於影片拖動/續傳) 容易被瀏覽器拒絕
 *     2. 重新導向的中間節點 (/2/go) 沒有正確的 CORS 標頭，部分瀏覽器會出錯
 *     3. 沒有 Accept-Ranges 標頭，導致影片無法 seek
 *
 *   改用 `video.fxtwitter.com`，這是 Cloudflare 的 kitchen-sink proxy，
 *   會直接代理影片位元組 (不是重新導向)，並加上完整的 CORS 標頭和 Accept-Ranges。
 *   這也是 FxEmbed 官方在 Telegram bot 等直接播放場景使用的方案。
 *
 *   變換規則：
 *     video.twimg.com/abc.mp4  →  video.fxtwitter.com/abc.mp4
 */
function proxyVideoUrl(url){
  if(!url) return url;
  if(url.includes('video.twimg.com')){
    return url.replace('https://video.twimg.com/', 'https://video.fxtwitter.com/');
  }
  return url;
}

/**
 * GIF：轉換成真正的 .gif 圖檔
 * video.twimg.com/tweet_video/XXX.mp4 → gif.fxtwitter.com/tweet_video/XXX.gif
 */
function convertGifUrl(url){
  if(!url) return url;
  if(url.includes('video.twimg.com/tweet_video/')){
    return url
      .replace('https://video.twimg.com/', 'https://gif.fxtwitter.com/')
      .replace(/\.mp4(\?.*)?$/, '.gif');
  }
  // 如果不符合 tweet_video 模式，退回走代理
  return proxyVideoUrl(url);
}

/**
 * 判斷影片是否為 HEVC (H.265) 編碼
 * HEVC 影片在 Firefox / 部分瀏覽器無法播放
 * FxTwitter API 理論上會過濾掉 HEVC，但保險起見做最後檢查
 */
function isHevc(url){
  if(!url) return false;
  return /[?&,]tag=\d+.*hevc|\/hevc\/|\.hevc/i.test(url) || url.toLowerCase().includes('hevc');
}

export {
  photoSize,
  proxyVideoUrl,
  convertGifUrl,
  isHevc,
};
