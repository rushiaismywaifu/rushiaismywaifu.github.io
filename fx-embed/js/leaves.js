/* 紅葉帖 · 紅葉飄落動畫：Canvas 繪製，尊重「減少動態」設定 */

import { $ } from './dom.js';

/* ════════ 紅葉飄落（尊重「減少動態」設定；分頁隱藏時暫停）════════ */
function startLeaves(){
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = $("leaves"), ctx = cv.getContext("2d");
  let W, H, list = [];
  const COUNT = innerWidth < 640 ? 8 : 15;
  /* 五裂楓葉輪廓：以中心為原點，向上為葉尖 */
  const LOB = [-1.15,-.6,0,.6,1.15];        // 各裂片與垂直軸的夾角
  const LEN = [.58,.84,1,.84,.58];          // 各裂片長度比例
  const HUES = ["rgba(226,96,63,","rgba(232,184,109,","rgba(201,71,44,","rgba(214,138,74,"];

  /* 手機捲動時網址列縮放會狂發 resize；尺寸沒變就別重配畫布 */
  let W0 = 0, H0 = 0;
  function resize(){
    if(innerWidth === W0 && innerHeight === H0) return;
    W = cv.width = W0 = innerWidth;
    H = cv.height = H0 = innerHeight;
  }
  function spawn(init){
    return {
      x: Math.random()*W,
      y: init ? Math.random()*H : -24,
      s: 6 + Math.random()*7,
      vy: .35 + Math.random()*.6,
      vx: -.25 + Math.random()*.5,
      rot: Math.random()*Math.PI*2,
      vr: -.014 + Math.random()*.028,
      sway: Math.random()*Math.PI*2,
      flip: Math.random()*Math.PI*2,
      vf: .008 + Math.random()*.018,        // 翻面速度（葉片打轉的立體感）
      hue: HUES[(Math.random()*HUES.length)|0],
      op: .32 + Math.random()*.42,
    };
  }
  function drawLeaf(p){
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(Math.cos(p.flip) || .01, 1);   // 翻面：橫向壓縮 / 鏡射
    ctx.fillStyle = p.hue + p.op + ")";
    ctx.beginPath();
    ctx.moveTo(0, p.s*.62);                   // 葉柄根部
    for(let i=0;i<5;i++){
      if(i){                                  // 裂片之間的凹口
        const m = (LOB[i-1]+LOB[i])/2, r = p.s*.28;
        ctx.lineTo(Math.sin(m)*r, -Math.cos(m)*r);
      }
      const L = p.s*LEN[i];
      ctx.lineTo(Math.sin(LOB[i])*L, -Math.cos(LOB[i])*L);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  let rafId = 0;
  function tick(){
    ctx.clearRect(0,0,W,H);
    for(let i=0;i<list.length;i++){
      const p = list[i];
      p.sway += .012;
      p.x += p.vx + Math.sin(p.sway)*.45;
      p.y += p.vy;
      p.rot += p.vr;
      p.flip += p.vf;
      if(p.y > H+28 || p.x < -34 || p.x > W+34) list[i] = spawn(false);
      drawLeaf(p);
    }
    rafId = requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", ()=>{
    if(document.hidden){ cancelAnimationFrame(rafId); rafId = 0; }
    else if(!rafId){ rafId = requestAnimationFrame(tick); }
  });
  addEventListener("resize", resize);
  resize();
  list = Array.from({length:COUNT}, ()=>spawn(true));
  rafId = requestAnimationFrame(tick);
}

export {
  startLeaves,
};
