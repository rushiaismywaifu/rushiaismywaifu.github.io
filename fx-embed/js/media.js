/* 紅葉帖 · 媒體幀渲染：圖片／影片／GIF 版面與直書頁數 */

import { state } from './config.js';
import { els } from './dom.js';
import { fmtDur, toCjk } from './format.js';
import { photoSize, proxyVideoUrl, convertGifUrl, isHevc } from './media-url.js';
import { openLightbox } from './lightbox.js';

/* ════════ 媒體渲染 ════════ */
function renderMedia(media){
  els.mediaBox.innerHTML = "";
  state.items = [];
  state.viewable = [];

  const counts = { photo:0, gif:0, video:0, total:0, external:false };
  if(!media){ updateSpinePg(counts); return counts; }

  let items = [];
  if(media.all && media.all.length > 0) items = media.all;
  else{
    if(media.photos) items.push(...media.photos);
    if(media.videos) items.push(...media.videos);
  }
  counts.external = !!media.external;

  /* 認得的型別才進版面，免得未知型別留下一個空框、也免得幀序跳號 */
  items = items.filter(m => m && (m.type === "photo" || m.type === "gif" || m.type === "video"));
  if(items.length === 0){ updateSpinePg(counts); return counts; }

  const grid = document.createElement("div");
  grid.className = `frames n${Math.min(items.length, 4)}`;

  /* 圖片可用鍵盤開啟燈箱（原本只吃滑鼠點擊） */
  const asButton = (img, i, label)=>{
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", `放大檢視${label}`);
    img.addEventListener("click", ()=>openLightbox(i));
    img.addEventListener("keydown", e=>{
      if(e.key === "Enter" || e.key === " "){ e.preventDefault(); openLightbox(i); }
    });
  };

  items.forEach((item, idx)=>{
    const wrap = document.createElement("div");
    wrap.className = "frame";

    /* 幀序（多幀時才顯示） */
    if(items.length > 1){
      const no = document.createElement("span");
      no.className = "fno";
      no.textContent = `第${toCjk(idx+1)}幀`;
      wrap.appendChild(no);
    }

    const meta = document.createElement("div");
    meta.className = "fmeta";
    const badge = txt=>{ const s = document.createElement("span"); s.textContent = txt; meta.appendChild(s); return s; };

    const dl = document.createElement("a");
    dl.className = "fdl";
    dl.target = "_blank"; dl.rel = "noopener";
    dl.addEventListener("click", e=>e.stopPropagation());

    if(item.type === "photo"){
      /* ═══ 圖片 ═══ */
      counts.photo++;
      const showUrl = photoSize(item.url, "large");
      const origUrl = photoSize(item.url, "orig");

      const img = document.createElement("img");
      img.src = showUrl;
      img.alt = `圖片 ${idx+1}`;
      /* 媒體就是這頁的主體，最多四張 —— 不做 lazy（會多等一輪版面計算才開始下載） */
      img.decoding = "async";
      if(idx === 0) img.setAttribute("fetchpriority", "high");
      img.referrerPolicy = "no-referrer";
      /* large 取不到時退回原始 URL */
      img.onerror = ()=>{ if(!img.dataset.fb){ img.dataset.fb = "1"; img.src = item.url; } };
      const viewIdx = state.viewable.length;
      state.viewable.push({ src:origUrl, fb:showUrl, label:`圖片 ${idx+1}` });
      asButton(img, viewIdx, `圖片 ${idx+1}`);
      wrap.appendChild(img);

      if(item.width && item.height) badge(`${item.width}×${item.height}`);
      dl.href = origUrl;
      dl.download = "";
      dl.textContent = "⬇ 下載原圖";
      state.items.push({ url:origUrl, kind:"photo" });

    }else if(item.type === "gif"){
      /* ═══ GIF：轉成真正 .gif 用 <img> 顯示 ═══ */
      counts.gif++;
      const gifUrl = convertGifUrl(item.url);
      const isRealGif = gifUrl.endsWith(".gif");

      if(isRealGif){
        const img = document.createElement("img");
        img.src = gifUrl;
        img.alt = "GIF";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        const viewIdx = state.viewable.length;
        state.viewable.push({ src:gifUrl, label:"GIF" });
        asButton(img, viewIdx, " GIF");
        wrap.appendChild(img);
      }else{
        /* 退回 <video> (代理後的 mp4) */
        wrap.classList.add("vid");
        const video = document.createElement("video");
        video.src = gifUrl;
        video.poster = item.thumbnail_url || "";
        video.autoplay = true; video.loop = true; video.muted = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        wrap.appendChild(video);
      }

      badge("GIF");
      if(item.width && item.height) badge(`${item.width}×${item.height}`);
      dl.href = gifUrl;
      dl.textContent = "⬇ 下載 GIF";
      state.items.push({ url:gifUrl, kind:"gif" });

    }else if(item.type === "video"){
      /* ═══ 影片：透過 video.fxtwitter.com 代理播放 ═══ */
      counts.video++;
      wrap.classList.add("vid");
      const originalUrl = item.url;
      const proxyUrl = proxyVideoUrl(originalUrl);

      const video = document.createElement("video");
      video.src = proxyUrl;
      video.poster = item.thumbnail_url || "";
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      // 使用 crossorigin 確保 Range / 拖動行為正常
      video.crossOrigin = "anonymous";

      // 載入失敗時的處理：先嘗試直接 URL，再給使用者手動開啟
      let triedDirect = false;
      video.onerror = ()=>{
        if(!triedDirect){
          triedDirect = true;
          // 代理失敗時，嘗試用 video.twimg.com 原始 URL
          video.removeAttribute("crossOrigin");
          video.src = originalUrl;
          return;
        }
        // 兩種方式都失敗（以 DOM API 建構，避免將 API URL 插入 innerHTML）
        wrap.textContent = "";
        const fail = document.createElement("div");
        fail.className = "fail";
        const ico = document.createElement("div"); ico.className = "ico"; ico.textContent = "⚠️";
        const msg = document.createElement("div"); msg.textContent = "影片無法播放";
        const link = document.createElement("a");
        link.href = originalUrl; link.target = "_blank"; link.rel = "noopener";
        link.textContent = "在新分頁開啟";
        fail.append(ico, msg, link);
        wrap.appendChild(fail);
      };
      wrap.appendChild(video);

      let label = "VIDEO";
      if(item.duration) label += ` ${fmtDur(item.duration)}`;
      badge(label);
      if(item.width && item.height) badge(`${item.width}×${item.height}`);
      if(isHevc(originalUrl)) badge("⚠ HEVC").className = "warn";

      // 下載 — 用原始 URL 才能下載到原始 mp4
      dl.href = originalUrl;
      dl.textContent = "⬇ 下載影片";
      state.items.push({ url:originalUrl, kind:"video" });
    }

    if(meta.childElementCount) wrap.appendChild(meta);
    if(dl.href) wrap.appendChild(dl);
    grid.appendChild(wrap);
  });

  counts.total = counts.photo + counts.gif + counts.video;
  els.mediaBox.appendChild(grid);

  /* External (YouTube 等) */
  if(media.external){
    const ext = media.external;
    const extDiv = document.createElement("div");
    extDiv.className = "external";
    if(ext.type === "video" && ext.url){
      const yt = ext.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
      if(yt){
        const iframe = document.createElement("iframe");
        iframe.src = `https://www.youtube.com/embed/${yt[1]}`;
        iframe.setAttribute("allowfullscreen", "");
        extDiv.appendChild(iframe);
      }else{
        // 以 DOM API 建構，避免將 API URL 插入 innerHTML
        const link = document.createElement("a");
        link.href = ext.url; link.target = "_blank"; link.rel = "noopener";
        link.className = "btn btn-sm";
        link.textContent = "🔗 外部媒體連結 ↗";
        extDiv.appendChild(link);
      }
      els.mediaBox.appendChild(extDiv);
    }
  }

  updateSpinePg(counts);
  return counts;
}

/* 直書條下半段：媒體概況 */
function updateSpinePg(counts){
  let txt;
  if(counts.total > 1)       txt = `全${toCjk(counts.total)}幀`;
  else if(counts.total === 1) txt = counts.video ? "影片一幀" : counts.gif ? "動圖一幀" : "單幀作品";
  else                        txt = counts.external ? "外部媒體" : "純文字推文";
  els.spinePg.textContent  = txt;
  els.spinePgM.textContent = txt;
}

export {
  renderMedia,
};
