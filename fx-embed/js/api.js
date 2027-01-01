/* 紅葉帖 · 推文資料來源：網址解析與 VxTwitter → FxTwitter 結構正規化 */

import { SUPPORTED_DOMAINS } from './config.js';

/* ── 解析推文 ID ── */
function extractTweetId(input){
  const trimmed = String(input).trim();
  if(/^\d{10,}$/.test(trimmed)) return trimmed;
  try{
    const url = new URL(trimmed.startsWith('http') ? trimmed : 'https://' + trimmed);
    const host = url.hostname.replace(/^www\./, '');
    if(!SUPPORTED_DOMAINS.some(d => host === d || host.endsWith('.' + d))) return null;
    const match = url.pathname.match(/\/status(?:es)?\/(\d+)/);
    return match ? match[1] : null;
  }catch(_){ return null; }
}

/* ── VxTwitter 備援 ──
   FxTwitter 對部分敏感／年齡限制推文會回 404 NOT_FOUND（X 的 guest token 限制），
   但推文其實仍存在。此時改向 VxTwitter 查詢，並正規化成 FxTwitter 的資料結構，
   讓後續 render() / renderMedia() 完全沿用原本的版面與影片代理流程。 */
async function fetchJson(url, signal){
  const resp = await fetch(url, { signal });
  let data = null;
  try{ data = await resp.json(); }catch(_){}
  return { data, status:resp.status };
}
function extractHandle(input){
  try{
    const s = String(input).trim();
    const url = new URL(s.startsWith('http') ? s : 'https://' + s);
    const seg = (url.pathname.split('/').filter(Boolean)[0] || '');
    if(/^[A-Za-z0-9_]{1,15}$/.test(seg) && !/^status(?:es)?$/i.test(seg)) return seg;
  }catch(_){}
  return 'Twitter';
}
function normalizeVxMediaItem(m){
  let type = m.type === 'image' ? 'photo' : m.type;
  const durationMs = Number(m.duration_millis) || 0;
  /* VxTwitter 把 GIF 歸類為 video；無時長的 tweet_video 屬 GIF，交給既有 convertGifUrl() */
  if(type === 'video' && !durationMs && /video\.twimg\.com\/tweet_video\//.test(m.url || '')) type = 'gif';
  const size = m.size || {};
  return {
    type,
    url: m.url,
    thumbnail_url: m.thumbnail_url || null,
    width: size.width || null,
    height: size.height || null,
    duration: durationMs ? durationMs / 1000 : null,
    alt_text: m.altText || null,
  };
}
function normalizeVxTweet(data, id){
  const list = (Array.isArray(data.media_extended) && data.media_extended.length)
    ? data.media_extended
    : (Array.isArray(data.mediaURLs) ? data.mediaURLs.map(url => ({
        url, type: /video\.twimg\.com/.test(url) ? 'video' : 'image'
      })) : []);
  const media = list.length
    ? { all:list.map(normalizeVxMediaItem).filter(m => m.url && (m.type === 'photo' || m.type === 'gif' || m.type === 'video')) }
    : null;
  return {
    id: String(data.tweetID || id),
    url: (data.tweetURL || '').replace(/^https:\/\/twitter\.com\//, 'https://x.com/'),
    text: data.text || '',
    author: {
      screen_name: data.user_screen_name || '',
      name: data.user_name || '',
      avatar_url: data.user_profile_image_url || null,
    },
    created_timestamp: data.date_epoch || null,
    created_at: data.date || null,
    likes: data.likes ?? null,
    retweets: data.retweets ?? null,
    replies: data.replies ?? null,
    views: null,
    possibly_sensitive: !!data.possibly_sensitive,
    replying_to: data.replyingTo || null,
    media,
  };
}

export {
  extractTweetId,
  extractHandle,
  fetchJson,
  normalizeVxMediaItem,
  normalizeVxTweet,
};
