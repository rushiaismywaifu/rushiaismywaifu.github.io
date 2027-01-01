/* 紅葉帖 · 純函式格式化：數字、時長、日期、漢字序號與標籤連結 */

function fmtNum(n){
  if(n == null) return null;
  if(n >= 1e8) return (n/1e8).toFixed(1).replace(/\.0$/,"") + "億";
  if(n >= 1e4) return (n/1e4).toFixed(1).replace(/\.0$/,"") + "萬";
  return n.toLocaleString("zh-TW");
}
function fmtDur(sec){
  if(!sec) return "";
  const m = Math.floor(sec/60), s = Math.floor(sec%60);
  return `${m}:${String(s).padStart(2,"0")}`;
}
function fmtDate(tweet){
  /* created_timestamp（unix 秒）最可靠；退回解析 created_at 字串 */
  let d = null;
  if(tweet.created_timestamp) d = new Date(tweet.created_timestamp * 1000);
  else if(tweet.created_at)   d = new Date(tweet.created_at);
  if(!d || isNaN(d)) return tweet.created_at || null;
  const hh = String(d.getHours()).padStart(2,"0"), mm = String(d.getMinutes()).padStart(2,"0");
  return `${d.getFullYear()} 年 ${d.getMonth()+1} 月 ${d.getDate()} 日 ${hh}:${mm}`;
}
const cjkNum = "〇一二三四五六七八九十";
function toCjk(n){ // 直書資訊條用的漢字數字（1–99）
  if(n <= 10) return cjkNum[n] || String(n);
  if(n < 20)  return "十" + (n%10 ? cjkNum[n%10] : "");
  if(n < 100) return cjkNum[Math.floor(n/10)] + "十" + (n%10 ? cjkNum[n%10] : "");
  return String(n);
}

/* ── 把 #標籤 / @提及 / 網址 轉成連結（以 DOM API 建構，不碰 innerHTML）── */
function linkify(text, into){
  const re = /(https?:\/\/[^\s]+)|[@＠]([A-Za-z0-9_]{1,15})|[#＃]([\p{L}\p{N}_]+)/gu;
  const hashtags = [];
  let last = 0, m;
  while((m = re.exec(text)) !== null){
    if(m.index > last) into.appendChild(document.createTextNode(text.slice(last, m.index)));
    const a = document.createElement("a");
    a.target = "_blank"; a.rel = "noopener noreferrer";
    if(m[1]){
      a.href = m[1];
      a.textContent = m[1].replace(/^https?:\/\//,"").replace(/\/$/,"");
    }else if(m[2]){
      a.href = `https://x.com/${m[2]}`;
      a.textContent = m[0];
    }else{
      a.href = `https://x.com/hashtag/${encodeURIComponent(m[3])}`;
      a.textContent = m[0];
      if(!hashtags.includes(m[3])) hashtags.push(m[3]);
    }
    into.appendChild(a);
    last = re.lastIndex;
  }
  if(last < text.length) into.appendChild(document.createTextNode(text.slice(last)));
  return hashtags;
}

export {
  fmtNum,
  fmtDur,
  fmtDate,
  toCjk,
  linkify,
};
