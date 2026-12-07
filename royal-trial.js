/* Đăng cơ preview. The native battle runs on an isolated snapshot. */
(function (host) {
  "use strict";

  const STYLE_ID = "pntt-royal-trial-skin";
  const SVG = "http://www.w3.org/2000/svg";
  const DEFAULT_MAP = "/core/canh-gioi/ui/dia-do-10x/nui-may-v1.webp";
  const TIMEOUT = 4200;
  const POST_FILM = Object.freeze({black:650, keyStep:85, textFade:1200, hold:6000, mapFade:3500});
  const OPENING_NOTICE = Object.freeze({delay:3000, fade:650, hold:8000});
  let session = null;
  let keyShield = null, pointerShield = null;
  // Registered while the standalone script is loading, before the game binds
  // its global hotkeys. Outside the trial this returns without touching input.
  const onKey = event => keyShield?.(event);
  for(const type of ["keydown","keyup","keypress"])host.addEventListener?.(type,onKey,true);
  const onPointer=event=>pointerShield?.(event);
  for(const type of ["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","click","dblclick","contextmenu","wheel"])
    host.addEventListener?.(type,onPointer,{capture:true,passive:false});

  const folded = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g, "d");
  const coords = row => row && Number.isFinite(row.x) && Number.isFinite(row.y);
  const text = value => String(value ?? "").trim().slice(0, 90);
  const fullTime = (full, reduced = 60) => host.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? reduced : full;

  function routeFor(world, run, suppliedBox, capitalOnly=false) {
    if (!world || !run || !Array.isArray(world.slots) || !run.viTri || run.ketThuc) return null;
    const rows = world.slots.filter(coords);
    const origin = rows.find(site => site.id === run.viTri);
    if (!origin) return null;
    const candidates = [];
    let minX = origin.x, maxX = origin.x, minY = origin.y, maxY = origin.y;
    for (const site of rows) {
      minX = Math.min(minX, site.x); maxX = Math.max(maxX, site.x);
      minY = Math.min(minY, site.y); maxY = Math.max(maxY, site.y);
      if (site.an || !site.id) continue;
      let place;
      try { place = world.info?.(site.id)?.diaDanh ?? world.diaDanh?.(site.dia_danh) ?? site; }
      catch { continue; }
      const name = text(place?.ten ?? place?.name ?? site.ten ?? site.name);
      const kind = folded(place?.loai ?? site.loai ?? site.kind);
      const search = folded(name);
      if (!name || /\b(?:phe|tan)\s+(?:tich|thanh)\b/u.test(search)) continue;
      const exact = /\b(?:de do|hoang thanh|hoang do|kinh do)\b/u.test(search);
      const capital = exact || kind === "kinh_do";
      const town = /^(?:thanh|city)$/u.test(kind) || world.majorCities?.has?.(site.id);
      if (!capital && (capitalOnly || !town)) continue;
      // Do not select a known fallen royal court if an intact one exists.
      const land = place?.the_luc ?? "";
      const fallen = land && run.factionLive?.["royal:" + land]?.fallen !== undefined;
      if (fallen) continue;
      candidates.push({
        id: String(site.id), name, x: site.x, y: site.y,
        priority: capital ? 0 : 1, distance: (site.x - origin.x) ** 2 + (site.y - origin.y) ** 2,
      });
    }
    candidates.sort((a, b) => a.priority - b.priority || a.distance - b.distance || a.id.localeCompare(b.id));
    const target = candidates[0];
    if (!target) return null;
    const raw = suppliedBox ?? world.geoV22?.box;
    const box = Array.isArray(raw) && raw.length === 4 && raw.every(Number.isFinite) && raw[2] > 0 && raw[3] > 0
      ? raw.slice() : [minX - 35, minY - 35, Math.max(1, maxX - minX) + 70, Math.max(1, maxY - minY) + 70];
    return {
      origin: { x: origin.x, y: origin.y },
      target: { id: target.id, name: target.name, x: target.x, y: target.y },
      box,
    };
  }

  function safeMapUrl(value) {
    if (value === false) return null;
    try {
      const url = new URL(value || DEFAULT_MAP, host.location.href);
      return url.origin === host.location.origin && /^https?:$/u.test(url.protocol) ? url.href : null;
    } catch { return null; }
  }

  function fitFigure(box,source,ink,sideWidth,sideHeight,mirrored=false){
    if(!box.width||!box.height||!source.width||!source.height||!sideWidth||sideHeight<=4)return null;
    const drawn=Math.min(box.width/source.width,box.height/source.height);
    const inkHeight=(ink.bottom-ink.top)*drawn,inkWidth=(ink.right-ink.left)*drawn;
    if(inkHeight<=0||inkWidth<=0)return null;
    const scale=Math.min(8,(sideHeight-4)/inkHeight,sideWidth*.96/inkWidth);
    const center=((ink.left+ink.right)/2-source.width/2)*drawn;
    const feet=(source.height-ink.bottom)*drawn;
    return {scale,x:center*scale*(mirrored?1:-1),y:feet*scale-2};
  }
  function watchBattleFigures(doc,mount){
    if(!host.ResizeObserver||!host.MutationObserver)return ()=>{};
    const bounds=new Map(),images=new Map();
    const selector=".san-anh > img.chan-dung";
    function measure(img){
      const width=img.naturalWidth,height=img.naturalHeight;
      if(!width||!height)return null;
      const src=img.currentSrc||img.src;
      if(bounds.has(src))return bounds.get(src);
      let ink={left:0,top:0,right:width,bottom:height};
      try{
        const c=doc.createElement("canvas"),ratio=Math.min(1,256/Math.max(width,height));
        const w=c.width=Math.max(1,Math.round(width*ratio)),h=c.height=Math.max(1,Math.round(height*ratio));
        const ctx=c.getContext("2d",{willReadFrequently:true});
        ctx.drawImage(img,0,0,w,h);
        const alpha=ctx.getImageData(0,0,w,h).data;
        let left=w,top=h,right=-1,bottom=-1;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          if(alpha[(y*w+x)*4+3]<38)continue;
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        if(right>=left&&bottom>=top)ink={left:left*width/w,top:top*height/h,right:(right+1)*width/w,bottom:(bottom+1)*height/h};
      }catch{/* images without readable alpha still fit by their natural bounds */}
      if(bounds.size>=48)bounds.delete(bounds.keys().next().value);
      bounds.set(src,ink);
      return ink;
    }
    function update(img){
      const area=img.parentElement,ink=measure(img);
      if(!area||!ink)return;
      const fit=fitFigure({width:img.clientWidth,height:img.clientHeight},{width:img.naturalWidth,height:img.naturalHeight},
        ink,area.clientWidth,area.clientHeight,!!area.closest(".san-nguoi.left"));
      if(!fit)return;
      img.style.setProperty("--pt-figure-scale",fit.scale.toFixed(4));
      img.style.setProperty("--pt-figure-x",fit.x.toFixed(2)+"px");
      img.style.setProperty("--pt-figure-y",fit.y.toFixed(2)+"px");
    }
    const size=new host.ResizeObserver(()=>{for(const img of images.keys())update(img);});
    function scan(){
      const current=new Set(mount.querySelectorAll(selector));
      for(const [img,ready] of images)if(!current.has(img)){
        img.removeEventListener("load",ready);size.unobserve(img);images.delete(img);
      }
      for(const img of current){
        if(!images.has(img)){
          const ready=()=>update(img);images.set(img,ready);
          img.addEventListener("load",ready);size.observe(img);
        }
        update(img);
      }
    }
    const changes=new host.MutationObserver(scan);
    changes.observe(mount,{childList:true,subtree:true,attributes:true,attributeFilter:["src"]});
    size.observe(mount);scan();
    return ()=>{
      changes.disconnect();size.disconnect();
      for(const [img,ready] of images)img.removeEventListener("load",ready);
      images.clear();bounds.clear();
    };
  }

  function installStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const css = doc.createElement("style");
    css.id = STYLE_ID;
    css.textContent = `
#pntt-royal-trial{position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;overflow:hidden;background:#181f25;color:#f4eee4;font-family:Georgia,'Times New Roman',serif;z-index:2147483629;isolation:isolate}
#pntt-royal-trial::backdrop{background:#08090b}
html[data-pntt-royal-lock] :is(#hud,#map,#pn-map-parchment),
html[data-pntt-royal-lock] :is(#hud,#map,#pn-map-parchment) *{pointer-events:none!important}
#pntt-royal-trial:not([open]){display:none}
#pntt-royal-trial button{font:inherit;line-height:1.2;cursor:pointer}
#pntt-royal-trial button:focus-visible{outline:2px solid #faf3d5;outline-offset:4px}
#pntt-royal-trial .trial-world{display:block;position:absolute;inset:0;width:100%;height:100%;background:#555a60;isolation:isolate}
#pntt-royal-trial .trial-art{filter:grayscale(.9) brightness(.45) blur(3px)}
#pntt-royal-trial .trial-mist{fill:#b2b7b8;opacity:.62}
#pntt-royal-trial .trial-cloud{opacity:.32;animation:pntt-trial-cloud 18s ease-in-out infinite alternate;transform-origin:center}
#pntt-royal-trial .trial-line{fill:none;stroke:#f8e5ad;stroke-width:3;stroke-dasharray:6 7;stroke-linecap:round;vector-effect:non-scaling-stroke}
#pntt-royal-trial .trial-origin{fill:#eff1e4;stroke:#263136;stroke-width:2;vector-effect:non-scaling-stroke}
#pntt-royal-trial .trial-end{fill:#312a20;stroke:#f5dda1;stroke-width:2;vector-effect:non-scaling-stroke}
#pntt-royal-trial .trial-pawn{fill:#ffdf86;stroke:#332716;stroke-width:2;vector-effect:non-scaling-stroke;display:none}
#pntt-royal-trial[data-pt-phase=walking] .trial-pawn{display:block}
#pntt-royal-trial .trial-head{position:absolute;z-index:1;top:max(1.1rem,env(safe-area-inset-top));left:0;right:0;text-align:center;pointer-events:none}
#pntt-royal-trial .trial-head span{display:inline-block;padding:.48rem .8rem;background:#10161de8;border:1px solid #e7e0c359;border-radius:2rem;color:#eee7d2;letter-spacing:.075em;font:600 .78rem system-ui,sans-serif}
#pntt-royal-trial .trial-panel{width:min(32rem,calc(100vw - 2rem));box-sizing:border-box;position:absolute;z-index:2;left:50%;bottom:max(1rem,env(safe-area-inset-bottom));transform:translateX(-50%);padding:1rem 1.25rem;background:#13191fed;color:#f6f2e7;border:1px solid #d5c9ab85;text-align:center;box-shadow:0 12px 44px #0008}
#pntt-royal-trial h2{margin:0 0 .35rem;color:#fff3db;font-size:clamp(1.05rem,3vw,1.55rem)}
#pntt-royal-trial p{margin:.4rem 0 .82rem;color:#ddd9d2;font:400 .9rem/1.5 system-ui,sans-serif}
#pntt-royal-trial button.trial-action{border:1px solid #e6d5ab8c;color:#fff4d9;background:#323025;padding:.55rem 1.02rem;min-height:44px;border-radius:2px}
#pntt-royal-trial button[disabled]{opacity:.6;cursor:wait}
#pntt-royal-trial .trial-panelscreen{position:absolute;inset:0;display:none;place-items:center;background:radial-gradient(ellipse at 50% 30%,#3c3c35,#151719 65%,#0a0c0d);color:#e9d2a0}
#pntt-royal-trial .trial-fort{width:min(55vw,400px);margin:0 0 9vh;opacity:.8}
#pntt-royal-trial .trial-fort[data-hit]{animation:pntt-trial-hit .3s ease-out}
#pntt-royal-trial .trial-combat{display:flex;gap:12px;justify-content:center;margin:.7rem 0}
#pntt-royal-trial .trial-combat[hidden]{display:none}
#pntt-royal-trial .trial-stat{flex:1;text-align:left;font:500 .74rem/1.15 system-ui,sans-serif}
#pntt-royal-trial .trial-stat strong{float:right;font-weight:600;color:#fff0ca}
#pntt-royal-trial .trial-stat meter{display:block;width:100%;height:12px;accent-color:#d5bf91}
@keyframes pntt-trial-hit{0%{filter:brightness(1);transform:none}36%{filter:brightness(1.6);transform:translateX(2px)}100%{filter:brightness(1);transform:none}}
#pntt-royal-trial[data-pt-phase=battle] .trial-panelscreen,#pntt-royal-trial[data-pt-phase=choice] .trial-panelscreen{display:grid}
#pntt-royal-trial .trial-veiling{position:absolute;inset:0;z-index:4;display:grid;place-items:center;background:#000;opacity:0;pointer-events:none;transition:none}
#pntt-royal-trial[data-pt-phase=movie] .trial-veiling,#pntt-royal-trial[data-pt-phase=reveal] .trial-veiling{opacity:1;pointer-events:auto}
#pntt-royal-trial[data-pt-phase=return] .trial-head,#pntt-royal-trial[data-pt-phase=return] .trial-panel,#pntt-royal-trial[data-pt-phase=return] .trial-world,#pntt-royal-trial[data-pt-phase=return] .trial-panelscreen{visibility:hidden}
#pntt-royal-trial[data-pt-phase=return] {background:transparent}
#pntt-royal-trial[data-pt-phase=return]::backdrop{background:transparent}
#pntt-royal-trial[data-pt-phase=return] .trial-veiling{transition:opacity var(--pt-map-fade) ease-in-out!important}
/* Real footage, feathered into black so the phrase keeps its contrast. */
#pntt-royal-trial .trial-fire{display:none;position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
#pntt-royal-trial:is([data-pt-phase=reveal],[data-pt-phase=return]) .trial-fire{display:block}
#pntt-royal-trial .trial-fire-edge{position:absolute;display:block;bottom:-2%;width:48%;height:clamp(140px,40dvh,420px);object-fit:cover;object-position:center bottom;pointer-events:none;mix-blend-mode:screen;opacity:.93;-webkit-mask-image:radial-gradient(ellipse 94% 97% at 20% 100%,#000 28%,#000d 54%,transparent 97%);mask-image:radial-gradient(ellipse 94% 97% at 20% 100%,#000 28%,#000d 54%,transparent 97%)}
#pntt-royal-trial .trial-fire-edge--left{left:-2%}
#pntt-royal-trial .trial-fire-edge--right{right:-2%;height:clamp(134px,37dvh,390px);transform:scaleX(-1);opacity:.83}
@media(max-width:600px){#pntt-royal-trial .trial-fire-edge{width:54%;height:32dvh}#pntt-royal-trial .trial-fire-edge--right{height:28dvh}}
#pntt-royal-trial .trial-words{position:relative;z-index:2;display:grid;width:max-content;margin:0 1rem;text-align:left;white-space:nowrap;color:#fbf8ee!important;font-size:clamp(1.05rem,4.4vw,3rem);letter-spacing:.04em;opacity:0;transition:opacity var(--pt-text-fade) ease-in-out!important}
#pntt-royal-trial .trial-words::before{content:attr(aria-label);grid-area:1/1;visibility:hidden}
#pntt-royal-trial .trial-typed-line{grid-area:1/1;color:inherit!important}
#pntt-royal-trial[data-pt-words] .trial-words{opacity:1;transition:none!important}
@keyframes pntt-trial-cloud{from{transform:translateX(-1.5%)}to{transform:translateX(2.5%)}}
@media(max-height:470px){#pntt-royal-trial .trial-panel{padding:.65rem .9rem}#pntt-royal-trial .trial-fort{width:min(42vw,260px);margin:0 0 14vh}#pntt-royal-trial .trial-head{top:.55rem}}
html body #pntt-royal-trial[data-pt-native],html body #pntt-royal-trial[data-pt-native]::backdrop{background:transparent!important}
#pntt-royal-trial[data-pt-native] .trial-guide{display: none; position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=map]{touch-action:none;cursor:grab}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] .trial-guide{display:block}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] :is(.trial-head,.trial-panel){position:absolute;width:1px;height:1px;overflow:hidden;padding:0;border:0;clip:rect(0 0 0 0);white-space:nowrap}
#pntt-royal-trial :is(.trial-guide-route-shadow,.trial-guide-route){fill:none;stroke-dasharray:8 7;stroke-linecap:round;vector-effect:non-scaling-stroke}
#pntt-royal-trial .trial-guide-route-shadow{stroke:#482d22;stroke-opacity:.85;stroke-width:5}
#pntt-royal-trial .trial-guide-route{stroke:#ffd486;stroke-width:2.45}
#pntt-royal-trial[data-pt-native] :is(.trial-city,.trial-palace){display:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=palace] .trial-palace{position:absolute;display:flex;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 30px);z-index:3;box-sizing:border-box;padding:1rem;overflow:auto;color:var(--muc,#29231e)}
#pntt-royal-trial .trial-palace.co-tranh{--mv-art-size:cover!important;--mv-art-y:top;--mv-veil:linear-gradient(180deg,#fbfbf954 0%,#fbfbf99c 30%,#fbfbf9cf 100%)!important}
#pntt-royal-trial[data-pt-phase=palace] .trial-panel{display:none}
#pntt-royal-trial .trial-palace .trial-siege{position:relative;text-align:left;padding:.5rem 3rem .5rem .9rem;width:100%;min-height:38px}
#pntt-royal-trial .trial-ink-block{position:relative;isolation:isolate;background:transparent;color:#221d19;text-shadow:0 1px 1px #fff9ef90}
#pntt-royal-trial .trial-ink-pool{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:.30}
#pntt-royal-trial .trial-ink-bleed{filter:blur(2px)}
#pntt-royal-trial .trial-court-ink{margin:.45rem 0 .58rem;padding:1.85rem clamp(1.08rem,4vw,1.65rem)}
#pntt-royal-trial .trial-court-ink .hud-noi-nhom{margin:.15rem 0 .36rem .66rem;color:#241e1a;font-weight:700;letter-spacing:.13em}
#pntt-royal-trial .trial-court-ink .phu-nguoi{margin:0}
#pntt-royal-trial .trial-court-ink :is(.trial-court-member,.ppl-name){color:#241e1a}
#pntt-royal-trial .trial-court-ink .trial-court-member .hud-phu{color:#352d28;opacity:1}
#pntt-royal-trial .trial-palace-story{margin:.48rem 0 .74rem;padding:1.07rem clamp(1.55rem,5vw,2rem)}
#pntt-royal-trial .trial-palace-story-title{display:block;margin:0 0 .22rem;color:#382b24;font-weight:750;font-size:.72rem;letter-spacing:.13em;text-transform:uppercase}
#pntt-royal-trial .trial-palace .trial-palace-note{margin:0;color:#241e1a;font:600 clamp(.88rem,2.8vw,1.02rem)/1.46 Georgia,'Times New Roman',serif}
#pntt-royal-trial .trial-palace .trial-court-member{display:flex;flex-wrap:wrap;gap:.4rem .6rem;align-items:baseline;padding:.15rem 0}
#pntt-royal-trial .trial-palace .trial-court-member::before{content:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=city] .trial-city{position:absolute;display:block;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 30px);z-index:3;box-sizing:border-box;padding:1rem;color:var(--muc,#29231e);overflow:auto}
#pntt-royal-trial .trial-city .hud-noi-trai{padding:.2rem .1rem .7rem}
#pntt-royal-trial .trial-city-notice[hidden]{display:none!important}
#pntt-royal-trial .trial-city-notice{position:absolute;display:block;z-index:5;left:50%;top:50%;transform:translate(-50%,-50%);box-sizing:border-box;width:min(430px,calc(100vw - 32px));padding:1.38rem 1.6rem;text-align:center;opacity:0;pointer-events:none;transition:opacity var(--pt-notice-fade) ease-in-out!important}
#pntt-royal-trial .trial-city-notice[data-pt-visible]{opacity:1}
#pntt-royal-trial .trial-city-notice p{font:600 1rem/1.6 Georgia,'Times New Roman',serif;margin:0;color:var(--muc,#222)}
@keyframes pntt-trial-notice{0%{opacity:0;transform:translate(-50%,-45%)}100%{opacity:1;transform:translate(-50%,-50%)}}
#pntt-royal-trial .trial-city .trial-city-list{margin:.35rem 0 .15rem;padding-left:1.55rem;list-style:decimal}
#pntt-royal-trial .trial-city .trial-palace-entry{position:relative;width:100%;min-height:38px;text-align:left;padding:.45rem 3rem .45rem .85rem;color:#fff3d5!important}
#pntt-royal-trial .trial-guide-arrow{--pt-arrow-angle:45deg;--pt-arrow-shift:translate(-50%,-50%);position:absolute;display:block;pointer-events:none;z-index:1;overflow:visible;filter:drop-shadow(0 1px 2px #43161499);transform:var(--pt-arrow-shift) rotate(var(--pt-arrow-angle));animation:pntt-arrow-nudge 1.15s ease-in-out infinite}
#pntt-royal-trial .trial-guide-arrow-map{width:28px;height:35px;left:calc(50% + 28px);top:calc(50% - 28px)}
#pntt-royal-trial [data-pt-arrow-left] .trial-guide-arrow-map{--pt-arrow-angle:-45deg;left:calc(50% - 28px)}
#pntt-royal-trial [data-pt-arrow-below] .trial-guide-arrow-map{--pt-arrow-angle:135deg;top:calc(50% + 28px)}
#pntt-royal-trial [data-pt-arrow-below][data-pt-arrow-left] .trial-guide-arrow-map{--pt-arrow-angle:225deg}
#pntt-royal-trial .trial-guide-arrow-palace{--pt-arrow-shift:translateY(-50%);width:25px;height:29px;top:calc(50% - 6px);right:.9rem}
@keyframes pntt-arrow-nudge{0%,100%{transform:var(--pt-arrow-shift) rotate(var(--pt-arrow-angle)) translateY(-9px)}50%{transform:var(--pt-arrow-shift) rotate(var(--pt-arrow-angle)) translateY(3px)}}
#pntt-royal-trial .trial-palace-entry:disabled .trial-guide-arrow-palace{display:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=city] .trial-panel{display:none}
#pntt-royal-trial:not([data-pt-phase=native-battle]) .trial-native-battle{display:none}
#pntt-royal-trial[data-pt-phase=native-battle] :is(.trial-head,.trial-panel){display:none}
#pntt-royal-trial .trial-native-battle{position:absolute;inset:0;z-index:6}
#pntt-royal-trial .trial-native-battle .san-khau{background-position:center center}
@media(max-width:650px){#pntt-royal-trial .trial-native-battle .san-khau{background-size:100% 100%}}
/* Fit the visible ink, not the empty transparent margins in each portrait.
   Individual transforms do not replace the native mirroring or effects. */
#pntt-royal-trial .trial-native-battle .san-anh > .chan-dung{object-position:center bottom;scale:var(--pt-figure-scale,1.5);translate:var(--pt-figure-x,0px) var(--pt-figure-y,0px);transform-origin:50% 100%}
#pntt-royal-trial .trial-succession{display:none}
#pntt-royal-trial:is([data-pt-phase=succession],[data-pt-phase=succession-plea]) .trial-panel{display:none}
#pntt-royal-trial:is([data-pt-phase=succession],[data-pt-phase=succession-plea]) .trial-succession{display:flex;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;box-sizing:border-box;width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 30px);padding:1rem;overflow:auto;animation:pntt-trial-notice .24s ease-out both}
#pntt-royal-trial .trial-succession li[hidden]{display:none!important}
#pntt-royal-trial .trial-succession p{color:var(--muc,#252321);font:inherit;line-height:1.55}
#pntt-royal-trial .trial-succession button:focus-visible{outline-color:#6b3328}
#pntt-royal-trial .trial-succession-list{display:grid;gap:.48rem;margin:.7rem 0 .1rem}
#pntt-royal-trial .trial-succession-list .lua-chon-nut{width:100%}
#pntt-royal-trial .trial-succession :is(.trial-enthrone,.trial-yield){width:100%;min-height:66px;padding:.8rem 1.25rem;font:750 clamp(1.2rem,4.7vw,1.62rem)/1.22 Georgia,'Times New Roman',serif;letter-spacing:.025em;text-align:center}
#pntt-royal-trial .trial-succession .trial-yield{font-size:.91rem}
#pntt-royal-trial[data-pt-native] .trial-capital{display:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] .trial-capital{display:grid}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] .trial-action{display:none}
html body #pntt-royal-trial button.trial-capital{position:fixed;z-index:3;transform:translate(-50%,-50%);width:48px;height:48px;min-width:0!important;min-height:0!important;margin:0;padding:0!important;border:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;filter:none!important;animation:none!important;transition:none!important;outline:none!important;overflow:visible;cursor:pointer}
html body #pntt-royal-trial button.trial-capital::before,html body #pntt-royal-trial button.trial-capital::after{content:none!important;background:none!important}
/* Reveal only the destination pin; its button remains a transparent hit area. */
#pntt-royal-trial .trial-native-pin{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);box-sizing:border-box;display:grid;place-items:center;width:23px;height:23px;background:#9a4b3c;border:1px solid #fff1db;outline:1px solid #984f3a;border-radius:4px;pointer-events:none}
#pntt-royal-trial .trial-native-pin img{width:17px;height:17px;object-fit:contain;pointer-events:none}
#pntt-royal-trial .trial-native-pin-label{position:absolute;top:calc(50% + 15px);left:50%;transform:translateX(-50%);color:#544434;font:600 11px/1.2 Georgia,serif;letter-spacing:0;white-space:nowrap;pointer-events:none;text-shadow:0 1px 2px #fff8e8,0 -1px 2px #fff8e8,1px 0 2px #fff8e8,-1px 0 2px #fff8e8}
#pntt-royal-trial :is(.trial-guide,.trial-guide-route,.trial-guide-route-shadow,.trial-native-pin,.trial-native-pin-label){animation:none!important;transition:none!important}
#pntt-royal-trial .trial-capital:is([data-pt-offscreen],[data-pt-behind-hud]){visibility:hidden;pointer-events:none}
#pntt-royal-trial .trial-capital[data-pt-arrow-hidden] .trial-guide-arrow-map{visibility:hidden}
#pntt-royal-trial .trial-finger{position:absolute;color:#fffdf2;transform:rotate(-28deg);pointer-events:none;filter:drop-shadow(0 1px 3px #271f19);overflow:visible}
#pntt-royal-trial[data-pt-native] > .trial-finger{display:none}
#pntt-royal-trial[data-pt-native]:is([data-pt-phase=battle],[data-pt-phase=choice]) > .trial-finger{display:block;z-index:3;left:calc(50% + 70px);bottom:calc(max(1rem,env(safe-area-inset-bottom)) + 21px)}
#pntt-royal-trial[data-pt-native]:is([data-pt-phase=battle],[data-pt-phase=choice]) .trial-action{box-shadow:0 0 0 3px #ffe7876e,0 0 14px #ffd57e80}
/* Keep the authored arrow and two opacity-only fades in this scene. */
@media(prefers-reduced-motion:reduce){#pntt-royal-trial *:not(.trial-guide-arrow,.trial-words,.trial-veiling,.trial-city-notice){animation:none!important;transition-duration:.04s!important}}
`;
    (doc.head || doc.documentElement).append(css);
  }

  function svg(doc, name, attrs = {}) {
    const el = doc.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
    return el;
  }

  function html(doc, name, cls, content) {
    const el = doc.createElement(name);
    if (cls) el.className = cls;
    if (content) el.textContent = content;
    return el;
  }

  function aftermathFire(doc) {
    const layer=html(doc,"div","trial-fire");
    layer.setAttribute("aria-hidden","true");
    const media=[
      ["left","than-hong"],
      ["right","ngon-lua"]
    ].map(([side,name])=>{
      const video=html(doc,"video","trial-fire-edge trial-fire-edge--"+side);
      const path="/img/canh/nen/dang-co-"+name+"-v1";
      video.setAttribute("muted","");
      video.setAttribute("playsinline","");
      video.setAttribute("disablepictureinpicture","");
      video.setAttribute("disableremoteplayback","");
      video.setAttribute("tabindex","-1");
      video.setAttribute("preload","metadata");
      video.muted=true;
      layer.append(video);
      return {video,path};
    });
    return {
      layer,
      prepare(){for(const {video,path} of media){
        video.poster=path+".jpg";
        video.src=path+".mp4";
      }},
      play(){for(const {video} of media){
        try{video.play?.()?.catch?.(()=>{});}catch{/* Keep the real poster if autoplay is unavailable. */}
      }},
      stop(){for(const {video} of media)video.pause?.();}
    };
  }

  function mapDisplay(doc, route, mapUrl) {
    const [x, y, w, h] = route.box;
    const scene = svg(doc, "svg", { class: "trial-world", viewBox: route.box.join(" "), preserveAspectRatio: "xMidYMid meet", "aria-hidden": "true" });
    const defs = svg(doc, "defs");
    const mist = svg(doc, "radialGradient", { id: "pntt-crown-mist" });
    mist.append(svg(doc, "stop", { offset: "0%", "stop-color": "#eef0eb", "stop-opacity": ".95" }), svg(doc, "stop", { offset: "100%", "stop-color": "#dfe5e7", "stop-opacity": "0" }));
    defs.append(mist);scene.append(defs);
    scene.append(svg(doc, "rect", { x, y, width: w, height: h, fill: "#53595f" }));
    if (mapUrl) scene.append(svg(doc, "image", { href: mapUrl, x, y, width: w, height: h, class: "trial-art" }));
    scene.append(svg(doc, "rect", { x, y, width: w, height: h, class: "trial-mist" }));
    const fog = svg(doc, "g", { class: "trial-cloud" });
    for (const [cx,cy,rx,ry] of [[.19,.33,.57,.30],[.77,.24,.54,.28],[.47,.79,.66,.31],[.85,.69,.45,.29],[.17,.91,.45,.24]]) {
      fog.append(svg(doc, "ellipse", { cx:x+w*cx, cy:y+h*cy, rx:w*rx, ry:h*ry, fill:"url(#pntt-crown-mist)" }));
    }
    scene.append(fog);
    const minPad = Math.min(w,h) * .02;
    const clampX = p => Math.max(x+minPad,Math.min(x+w-minPad,p));
    const clampY = p => Math.max(y+minPad,Math.min(y+h-minPad,p));
    const start = { x:clampX(route.origin.x), y:clampY(route.origin.y) };
    const end = { x:clampX(route.target.x), y:clampY(route.target.y) };
    if (Math.hypot(end.x-start.x,end.y-start.y) < minPad) {
      // If the loaded save is already at this capital, showcase only its
      // approach to the gate; the underlying location stays unchanged.
      start.x = clampX(end.x - Math.min(w,h)*.07);
      start.y = clampY(end.y + Math.min(w,h)*.055);
      if (Math.hypot(end.x-start.x,end.y-start.y) < minPad) start.x = clampX(end.x + Math.min(w,h)*.065);
    }
    const deltaX = end.x-start.x, deltaY = end.y-start.y;
    const ctl = {
      x:clampX(start.x + deltaX*.5 - deltaY*.12),
      y:clampY(start.y + deltaY*.5 + deltaX*.12),
    };
    const routeLine = svg(doc,"path",{d:`M ${start.x} ${start.y} Q ${ctl.x} ${ctl.y} ${end.x} ${end.y}`,class:"trial-line"});
    const radius = Math.min(w,h);
    const from = svg(doc,"circle",{cx:start.x,cy:start.y,r:radius*.005,class:"trial-origin"});
    const to = svg(doc,"circle",{cx:end.x,cy:end.y,r:radius*.008,class:"trial-end"});
    const pawn = svg(doc,"circle",{cx:start.x,cy:start.y,r:radius*.008,class:"trial-pawn"});
    scene.append(routeLine,from,to,pawn);
    return { scene, pawn, start, ctl, end };
  }

  function fortress(doc) {
    const icon = svg(doc, "svg", { viewBox:"0 0 300 155", class:"trial-fort", "aria-hidden":"true" });
    icon.append(
      svg(doc,"path",{d:"M29 140h242M61 140V88h42v52m94 0V88h42v52M41 89l18-21h47l15 15m58 0l15-15h47l18 21M99 140V70h102v70m-119-70l36-23h64l36 23M121 48V36h58v12m-68-12l20-16h38l20 16M135 139v-34a15 15 0 0 1 30 0v34",fill:"none",stroke:"currentColor","stroke-width":"1.75","stroke-linejoin":"round"}),
      svg(doc,"circle",{cx:150,cy:68,r:59,fill:"none",stroke:"currentColor","stroke-opacity":".25","stroke-width":"1"}),
      svg(doc,"path",{d:"M115 145h70m-57 5h44",stroke:"currentColor","stroke-opacity":".5"})
    );
    const view = html(doc,"div","trial-panelscreen");view.append(icon);
    return { view, icon };
  }

  function pause(ms) { return new Promise(resolve => host.setTimeout(resolve, ms)); }

  async function tryClaim(claim) {
    const ctl = new AbortController();
    let timer;
    try {
      const reply = await Promise.race([
        Promise.resolve().then(() => claim({ signal: ctl.signal })),
        new Promise(resolve => { timer = host.setTimeout(() => { ctl.abort(); resolve(false); }, TIMEOUT); })
      ]);
      return reply === true || reply?.granted === true;
    } catch { return false; }
    finally { host.clearTimeout(timer); }
  }

  function openTrial(doc, route, mapUrl, play, nativeMap, fight, claimOnFinish) {
    installStyle(doc);
    const priorFocus = doc.activeElement;
    const dialog = html(doc,"dialog");
    dialog.id = "pntt-royal-trial";
    dialog.setAttribute("style",`--pt-text-fade:${POST_FILM.textFade}ms;--pt-map-fade:${POST_FILM.mapFade}ms;--pt-notice-fade:${OPENING_NOTICE.fade}ms`);
    dialog.dataset.ptPhase = "map";
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "pntt-trial-title");
    dialog.setAttribute("aria-describedby", "pntt-trial-note");
    // The production tutorial is a transparent top-layer shield over the
    // actual running map. It does not swap the map, peg the fog or move a save.
    const { scene, pawn, start, ctl, end } = nativeMap?{}:mapDisplay(doc,route,mapUrl);
    // No overlay fog: keep the saved terrain and exploration mask as-is.
    const guide=svg(doc,"svg",{class:"trial-guide","aria-hidden":"true"});
    const pathShadow=svg(doc,"path",{class:"trial-guide-route-shadow"});
    const pathInk=svg(doc,"path",{class:"trial-guide-route"});
    const hudMask=svg(doc,"mask",{id:"pntt-royal-hud-mask",maskUnits:"userSpaceOnUse",maskContentUnits:"userSpaceOnUse",x:0,y:0,width:"100%",height:"100%"});
    hudMask.append(svg(doc,"rect",{width:"100%",height:"100%",fill:"#fff"}));
    const hudCutouts=svg(doc,"g",{class:"trial-guide-hud-cutouts",fill:"#000"});
    hudMask.append(hudCutouts);
    const guideDefs=svg(doc,"defs");guideDefs.append(hudMask);
    const maskedRoute=svg(doc,"g",{mask:"url(#pntt-royal-hud-mask)"});
    maskedRoute.append(pathShadow,pathInk);
    guide.append(guideDefs,maskedRoute);
    const target=html(doc,"button","trial-capital");
    target.type="button";
    // This is only a hit area over the native map pin, never an ink button.
    // Inline transparency also takes it out of the older global brush rules.
    target.setAttribute("style","background:none!important;border:0!important;outline:0!important;box-shadow:none!important");
    target.setAttribute("aria-label","Chọn Đế Đô");
    const pin=html(doc,"span","trial-native-pin");
    const pinIcon=html(doc,"img");
    pinIcon.src="/img/node/kinh_do.webp";pinIcon.alt="";
    pin.setAttribute("aria-hidden","true");pin.append(pinIcon);
    const pinLabel=html(doc,"span","trial-native-pin-label","Đế Đô");
    pinLabel.setAttribute("aria-hidden","true");
    const redArrow=kind=>{
      const arrow=svg(doc,"svg",{viewBox:"0 0 28 36",class:"trial-guide-arrow trial-guide-arrow-"+kind,"aria-hidden":"true"});
      arrow.append(svg(doc,"path",{d:"M9 2H19V18H26L14 33 2 18H9Z",fill:"#dc303a",stroke:"#fff8e8","stroke-width":"2.5","stroke-linejoin":"round"}));
      return arrow;
    };
    target.append(pin,pinLabel,redArrow("map"));
    const hand=(size=22)=>svg(doc,"svg",{viewBox:"0 0 24 24",width:size,height:size,class:"trial-finger","aria-hidden":"true"});
    const handshape=()=>svg(doc,"path",{d:"M9 12V5a2 2 0 0 1 4 0v6l1-.7 2 .3 2 .8 2 .9v5a4 4 0 0 1-4 4h-3a5 5 0 0 1-4-2.1l-4-5.6a1.8 1.8 0 0 1 2.8-2.2l1.2 1.1",fill:"#fff2c9",stroke:"#332919","stroke-width":"1.5","stroke-linejoin":"round"});
    const buttonHand=hand();buttonHand.append(handshape());
    const head = html(doc,"div","trial-head");
    head.append(html(doc,"span","","Bản chơi thử • không đổi tiến trình"));
    const panel = html(doc,"section","trial-panel");
    const title = html(doc,"h2");title.id="pntt-trial-title";
    const note = html(doc,"p");note.id="pntt-trial-note";note.setAttribute("aria-live","polite");
    const button = html(doc,"button","trial-action");button.type="button";
    // Use the native location styling and a read-only list of manors.
    // Never call openPlace/leavePlace or attach non-tutorial actions.
    const city=html(doc,"section","hud-khung hud-encounter hud-noi co-tranh trial-city");
    city.setAttribute("style","--tranh:url(/img/canh/nen/kinh_do.webp)");
    city.setAttribute("aria-label",route.target.name);
    const cityLeft=html(doc,"div","hud-noi-trai");
    const cityTitle=html(doc,"div","hud-noi-dau");
    cityTitle.append(html(doc,"span","ten",route.target.name),html(doc,"span","hud-phu","Kinh đô"));
    cityLeft.append(cityTitle);
    const cityNotice=html(doc,"aside","hud-khung hud-encounter co-tranh trial-city-notice");
    cityNotice.setAttribute("style","--tranh:url(/img/canh/nen/kinh_do.webp)");
    cityNotice.setAttribute("role","status");cityNotice.setAttribute("aria-live","polite");cityNotice.hidden=true;
    cityNotice.append(html(doc,"p","","Hãy đánh vào Hoàng thành, ta sẽ giúp ngươi lên vị trí đó…"));
    const cityBody=html(doc,"div","hud-noi-cuon");
    const manorGroup=html(doc,"div","phu-group");
    const cityList=html(doc,"ol","trial-city-list");
    manorGroup.append(html(doc,"div","hud-noi-nhom","Phủ đệ"),cityList);
    const cityRow=html(doc,"li");
    const cityButton=html(doc,"button","phu-de-dong hoang-thanh trial-palace-entry","Hoàng thành");
    cityButton.type="button";
    cityButton.append(redArrow("palace"));
    cityRow.append(cityButton);cityList.append(cityRow);cityBody.append(manorGroup);city.append(cityLeft,cityBody);
    function showManors(){
      let rows;
      try{rows=nativeMap?.manors?.(route.target);}catch{return;}
      if(!Array.isArray(rows))return;
      for(const row of rows){
        if(!row?.name)continue;
        const item=html(doc,"li");
        const control=html(doc,"button","phu-de-dong",row.name);
        control.type="button";control.disabled=true;
        if(row.tier)control.append(html(doc,"span","phu-chip",row.tier));
        if(row.detail)control.append(html(doc,"span","phu-ghi",row.detail));
        item.append(control);cityList.append(item);
      }
    }
    const palace=html(doc,"section","hud-khung hud-encounter hud-noi phu-de co-tranh trial-palace");
    palace.setAttribute("style","--tranh:url(/img/canh/nen/kinh_do.webp)");
    palace.setAttribute("aria-label","Hoàng thành");
    const palaceTop=html(doc,"div","hud-noi-trai");
    const palaceTitle=html(doc,"div","hud-noi-dau");
    const palaceTown=html(doc,"span","hud-phu",route.target.name);
    palaceTitle.append(html(doc,"span","ten","Hoàng thành"),palaceTown);
    const palaceSummary=html(doc,"div","phu-tom");
    palaceTop.append(palaceTitle,palaceSummary);
    const palaceBody=html(doc,"div","hud-noi-cuon");
    const palaceInfo=html(doc,"div","hud-noi-cot");
    palaceBody.append(palaceInfo);
    const siege=html(doc,"button","phu-de-dong hoang-thanh trial-siege","Đánh vào Hoàng thành");
    siege.type="button";siege.append(redArrow("palace"));
    const siegeRow=html(doc,"li");siegeRow.append(siege);
    const palaceActions=html(doc,"ol");palaceActions.append(siegeRow);
    palaceBody.append(html(doc,"div","hud-noi-nhom","Việc trong cung"),palaceActions);
    palace.append(palaceTop,palaceBody);
    function pooledInk(kind){
      const list=kind==="list";
      const ink=svg(doc,"svg",{class:"trial-ink-pool",viewBox:list?"0 0 540 310":"0 0 540 112",preserveAspectRatio:"none","aria-hidden":"true"});
      // Broad, overlapping deposits, not a stretched horizontal button stroke.
      const pools=list?[
        "M22 52C16 34 41 21 75 16C110 7 149 18 182 12C227 4 255 16 302 11C349 7 394 16 425 12C455 5 485 14 501 31C514 45 504 60 514 72C522 85 515 105 523 123C534 143 524 166 530 183C534 207 514 221 518 242C522 263 506 283 478 288C449 295 409 285 383 293C356 305 315 293 285 298C251 307 222 287 192 293C157 303 129 294 95 291C67 292 29 284 28 263C20 252 29 233 18 222C8 211 15 195 12 185C4 171 18 155 12 138C6 119 16 106 14 91C10 69 23 68 22 52Z",
        "M32 46C48 24 83 29 108 22C151 13 205 20 246 20C280 20 310 14 344 19C392 26 410 15 455 22C486 26 507 36 506 61L512 221C510 259 489 282 452 278C412 275 390 286 354 284C310 283 281 293 238 283C198 277 164 291 119 280C90 275 53 288 39 262C22 235 27 183 25 148C23 112 17 77 32 46Z"
      ]:[
        "M17 51C14 42 27 38 25 31C23 19 49 13 73 15C104 18 135 7 164 11C203 18 228 10 270 9C303 4 323 19 348 14C386 5 401 14 433 10C462 7 489 15 504 26C519 29 511 42 520 49C532 57 515 63 522 71C528 84 508 95 482 96C454 101 432 93 404 98C361 108 330 94 299 102C262 110 239 96 210 100C179 103 149 95 117 99C91 104 62 98 47 93C21 89 23 79 17 72C10 67 11 57 17 51Z",
        "M28 39C42 22 67 26 93 25C136 21 162 18 207 23C244 24 273 14 307 19C342 27 377 17 407 20C452 22 495 18 506 37C516 48 506 62 508 72C491 90 458 85 421 91C392 93 365 86 330 93C289 96 264 86 229 92C198 96 169 87 135 91C96 94 70 88 46 86C19 79 27 55 28 39Z"
      ];
      ink.append(
        svg(doc,"path",{class:"trial-ink-bleed",d:pools[0],fill:"#5d5551",stroke:"#736862","stroke-width":"5",opacity:".36"}),
        svg(doc,"path",{d:pools[0],fill:"#514a47","fill-opacity":".70"}),
        svg(doc,"path",{d:pools[1],fill:"#494442","fill-opacity":".90"}),
        svg(doc,"path",{d:list?
          "M13 71Q6 97 13 114M32 25Q52 12 81 14M420 6Q457 2 484 18M520 76Q534 100 526 122M29 233Q14 252 24 264M134 296Q151 302 177 297M478 294Q502 281 515 264":
          "M19 29Q34 13 58 16M103 7Q125 4 149 10M478 11Q499 14 513 27M22 78Q32 96 64 97M302 108Q330 104 343 105M488 102Q508 95 515 87",
          fill:"none",stroke:"#372c28","stroke-width":"1.2","stroke-linecap":"round",opacity:".48"})
      );
      return ink;
    }
    function showPalace(){
      if(dialog.dataset.ptPhase!=="city")return;
      let info=null;
      try{info=nativeMap?.palace?.(route.target);}catch{/* allow the siege without optional court details */}
      const summary=html(doc,"div","hang");
      summary.append(html(doc,"span","phu-chip",info?.tierName||"Hoàng tộc"));
      if(info?.town)palaceTown.textContent=info.town;
      if(info?.levelName)summary.append(html(doc,"span","","Thế: "+info.levelName));
      palaceSummary.append(summary);
      const court=info?.court;
      if(court?.dynasty)palaceSummary.append(html(doc,"div","phu-trieu",court.dynasty+(court.year!=null?" · năm thứ "+court.year:"")));
      const members=(info?.members??[]).filter(row=>row?.name);
      if(members.length){
        const list=html(doc,"ol","phu-nguoi");
        for(const row of members.slice(0,8)){
          const item=html(doc,"li","trial-court-member");
          item.append(html(doc,"span","ppl-name",row.name));
          const detail=[row.title,row.realmName].filter(Boolean).join(" · ");
          if(detail)item.append(html(doc,"span","hud-phu",detail));
          list.append(item);
        }
        const ink=html(doc,"section","trial-court-ink trial-ink-block");
        ink.append(pooledInk("list"),html(doc,"div","hud-noi-nhom","Người trong cung ("+(members.length>8?"8/":"")+members.length+")"),list);
        palaceInfo.append(ink);
      }
      const story=html(doc,"aside","trial-palace-story trial-ink-block");
      story.append(pooledInk("story"),html(doc,"strong","trial-palace-story-title","Chuyện trước điện"),html(doc,"p","trial-palace-note",turns[0].sentence));
      palaceInfo.append(story);
      step("palace","Hoàng thành",turns[0].sentence,"",null);
      siege.focus({preventScroll:true});
    }
    siege.onclick=()=>{
      if(dialog.dataset.ptPhase!=="palace"||siege.disabled)return;
      siege.disabled=true;
      if(fight)enterNativeBattle();
      else host.setTimeout(()=>{if(alive)attackGate(1);},fullTime(335));
    };
    const combat = html(doc,"div","trial-combat");
    combat.hidden=true;
    const combatant=(label,maximum)=>{
      const line=html(doc,"label","trial-stat",label);
      const amount=html(doc,"strong");
      const meter=html(doc,"meter");meter.min=0;meter.max=maximum;
      line.append(amount,meter);combat.append(line);
      return value=>{meter.value=value;amount.textContent=value+" / "+maximum;};
    };
    const setPlayerHealth=combatant("Khí huyết tân đế",100);
    const setPalaceHealth=combatant("Quân giữ điện",100);
    const fort = fortress(doc);
    panel.append(title,note,combat,button);
    // Same heading, story and numbered choice rows as ordinary encounters.
    const succession=html(doc,"section","hud-khung hud-encounter co-tranh trial-succession");
    succession.setAttribute("style","--tranh:url(/img/canh/nen/kinh_do.webp)");
    const successionHead=html(doc,"div","hud-noi-dau");
    const successionTitle=html(doc,"span","ten","Ngôi vị Tân Quân");successionTitle.id="pntt-succession-title";
    successionHead.append(successionTitle,html(doc,"span","hud-phu",route.target.name));
    const successionText=html(doc,"p");successionText.id="pntt-succession-text";successionText.setAttribute("aria-live","polite");
    const successionList=html(doc,"ol","trial-succession-list");
    function successorOption(css,label){
      const row=html(doc,"li"), group=html(doc,"div","lua-chon-hang"), actions=html(doc,"div","lua-chon-nut");
      const control=html(doc,"button",css,label);control.type="button";
      actions.append(control);group.append(actions);row.append(group);successionList.append(row);
      return {row,control};
    }
    const enthrone=successorOption("trial-enthrone","Lên làm Hoàng Đế");
    const yieldThrone=successorOption("trial-yield","Nhường ngôi cho người khác");
    succession.append(successionHead,successionText,successionList);
    const battleMount = html(doc,"div","trial-native-battle");
    battleMount.tabIndex=-1;
    const veiling = html(doc,"div","trial-veiling");
    const phrase = "Ta muốn làm HOÀNG ĐẾ";
    const words = html(doc,"div","trial-words");
    words.setAttribute("role","status");
    words.setAttribute("aria-label",phrase);
    words.setAttribute("aria-hidden","true");
    const typedLine=html(doc,"span","trial-typed-line");
    typedLine.setAttribute("aria-hidden","true");
    words.append(typedLine);
    const fire=aftermathFire(doc);
    veiling.append(fire.layer,words);
    if(nativeMap){
      dialog.dataset.ptNative="true";
      dialog.append(guide,head,panel,city,palace,target,buttonHand,cityNotice,battleMount,succession,veiling);
    }else dialog.append(scene,fort.view,head,panel,succession,veiling);
    doc.body.append(dialog);

    // The overlay belongs entirely to this document, not to either save slot.
    // Native modal inertness also prevents mouse, touch and focus leakage.
    const muted = [];
    doc.documentElement.setAttribute("data-pntt-royal-lock","");
    for (const id of ["map","hud","pn-map-parchment"]) {
      const el = doc.getElementById(id);
      if (el && !el.hasAttribute("inert")) { el.setAttribute("inert","");muted.push(el); }
    }
    let alive = true, motion = 0, settle, pinnedFrame=0, stopGuidePaint, restoreView, cancelBattle,stopBattleFigures, cancelVisiblePause;
    const isSuccession=()=>dialog.dataset.ptPhase==="succession"||dialog.dataset.ptPhase==="succession-plea";
    const activeControls=()=>isSuccession()?(yieldThrone.row.hidden?[enthrone.control]:[enthrone.control,yieldThrone.control]):
      [nativeMap&&dialog.dataset.ptPhase==="map"?target:dialog.dataset.ptPhase==="city"?cityButton:dialog.dataset.ptPhase==="palace"?siege:button];
    const activeControl=()=>activeControls()[0];
    let offscreen=false,behindHud=false,lastGuideKey="",lastHudKey="",hudObserver;
    const hudPanels=()=>[...doc.getElementById("hud")?.querySelectorAll?.(".hud-the,.hud-status,.hud-status-nut,.hud-cong-cu,.hud-vao-noi")??[]];
    const watchedHud=new WeakSet();
    function paintGuide(){
      if(!alive||dialog.dataset.ptPhase!=="map")return;
      const [x,y]=nativeMap.project(route.target),[ox,oy]=nativeMap.project(route.origin);
      if(![x,y,ox,oy].every(Number.isFinite))return;
      const bounds=nativeMap.bounds?.();
      const blocked=hudPanels().flatMap(el=>{
        if(hudObserver&&!watchedHud.has(el)){watchedHud.add(el);hudObserver.observe(el);}
        if(el.hidden||el.closest?.("[hidden]"))return [];
        const r=el.getBoundingClientRect?.();
        if(!r||r.right<=r.left||r.bottom<=r.top)return [];
        return [{left:Math.floor(r.left)-3,top:Math.floor(r.top)-3,right:Math.ceil(r.right)+3,bottom:Math.ceil(r.bottom)+3}];
      });
      const hudKey=blocked.map(r=>[r.left,r.top,r.right,r.bottom].join(",")).join("|");
      if(hudKey!==lastHudKey){
        lastHudKey=hudKey;
        hudCutouts.textContent="";
        for(const r of blocked)hudCutouts.append(svg(doc,"rect",{x:r.left,y:r.top,width:r.right-r.left,height:r.bottom-r.top}));
      }
      const crossesHud=(cx,cy,halfW,halfH)=>blocked.some(r=>
        cx+halfW>r.left&&cx-halfW<r.right&&cy+halfH>r.top&&cy-halfH<r.bottom);
      offscreen=!!bounds&&(x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom);
      behindHud=crossesHud(x,y+2,24,26);
      const preferBelow=!!bounds&&y<bounds.top+55;
      const preferLeft=!!bounds&&x>bounds.right-54;
      const arrowPosition=[[preferBelow,preferLeft],[preferBelow,!preferLeft],[!preferBelow,preferLeft],[!preferBelow,!preferLeft]]
        .find(([below,left])=>{
          const cx=x+(left?-28:28),cy=y+(below?28:-28);
          return !crossesHud(cx,cy,26,26)&&(!bounds||
            (cx-21>=bounds.left&&cx+21<=bounds.right&&cy-21>=bounds.top&&cy+21<=bounds.bottom));
        });
      const [arrowBelow,arrowLeft]=arrowPosition??[preferBelow,preferLeft];
      const key=[x,y,ox,oy,offscreen,behindHud,arrowBelow,arrowLeft,!!arrowPosition].join("|");
      if(key===lastGuideKey)return;
      lastGuideKey=key;
      // Keep real coordinates. The HUD masks the route and the pin only while it covers them.
      const flag=(name,value)=>value?target.setAttribute(name,""):target.removeAttribute(name);
      flag("data-pt-offscreen",offscreen);
      flag("data-pt-behind-hud",behindHud);
      flag("data-pt-arrow-below",arrowBelow);
      flag("data-pt-arrow-left",arrowLeft);
      flag("data-pt-arrow-hidden",!arrowPosition);
      if((behindHud||offscreen)&&doc.activeElement===target)dialog.focus?.({preventScroll:true});
      target.style.left=x+"px";target.style.top=y+"px";
      const dx=x-ox,dy=y-oy,length=Math.hypot(dx,dy);
      const start=length?Math.min(8,length*.16)/length:0;
      const d="M "+(ox+dx*start)+" "+(oy+dy*start)+" L "+x+" "+y;
      pathShadow.setAttribute("d",d);pathInk.setAttribute("d",d);
    }
    function trackTarget(){
      if(!alive||dialog.dataset.ptPhase!=="map")return;
      paintGuide();
      pinnedFrame=host.requestAnimationFrame?.(trackTarget)??0;
    }
    function detachGuide(){
      if(pinnedFrame)host.cancelAnimationFrame?.(pinnedFrame);
      pinnedFrame=0;
      hudObserver?.disconnect();hudObserver=undefined;
      stopGuidePaint?.();stopGuidePaint=undefined;
    }
    const updateGuideFallback=()=>{if(!stopGuidePaint)paintGuide();};
    const done = new Promise(resolve => { settle = resolve; });
    const clear = result => {
      if (!alive) return;
      alive = false;
      if (motion) host.cancelAnimationFrame?.(motion);
      detachGuide();
      stopBattleFigures?.();stopBattleFigures=undefined;
      cancelBattle?.();
      cancelVisiblePause?.();
      resetCamera();
      if(keyShield===guard)keyShield=null;
      if(pointerShield===shieldOutside)pointerShield=null;
      doc.documentElement.removeAttribute("data-pntt-royal-lock");
      host.removeEventListener?.("pagehide",onHide);
      if (dialog.open && typeof dialog.close === "function") dialog.close();
      fire.stop();
      dialog.remove();
      for (const el of muted) el.removeAttribute("inert");
      if (priorFocus?.isConnected) priorFocus.focus?.({preventScroll:true});
      settle(result);
    };
    function resetCamera(){
      const restore=restoreView;
      restoreView=undefined;
      restore?.();
    }
    function pauseWhileVisible(ms){
      if(!doc.addEventListener)return pause(ms);
      return new Promise(resolve=>{
        let remaining=ms,timer,started;
        const now=()=>host.performance?.now?.()??Date.now();
        const finish=()=>{
          host.clearTimeout(timer);
          doc.removeEventListener("visibilitychange",sync);
          if(cancelVisiblePause===finish)cancelVisiblePause=undefined;
          resolve();
        };
        const sync=()=>{
          if(timer!==undefined){
            host.clearTimeout(timer);timer=undefined;
            remaining=Math.max(0,remaining-(now()-started));
          }
          if(doc.hidden)return;
          started=now();
          timer=host.setTimeout(()=>doc.hidden?sync():finish(),remaining);
        };
        cancelVisiblePause=finish;
        doc.addEventListener("visibilitychange",sync);
        sync();
      });
    }
    const onHide = () => clear(false);
    const guard = event => {
      if (!alive) return;
      if (dialog.dataset.ptPhase === "native-battle" && dialog.contains(event.target))return;
      if (dialog.dataset.ptPhase === "movie") {
        // Let the browser tab between the film's own controls; do not let a
        // global map/action key run under the two nested top-layer dialogs.
        event.stopImmediatePropagation();
        if(event.key==="Tab")return;
        event.preventDefault();
        const control=event.target?.closest?.("button");
        if((event.key==="Enter"||event.key===" ")&&control&&!control.disabled&&!dialog.contains(control)&&event.type==="keydown"&&!event.repeat)control.click();
        return;
      }
      const controls=activeControls();
      if(event.key==="Tab"){
        event.preventDefault();event.stopImmediatePropagation();
        if(event.type==="keydown"){
          const i=controls.indexOf(doc.activeElement);
          const next=i<0?controls[event.shiftKey?controls.length-1:0]:controls[(i+(event.shiftKey?-1:1)+controls.length)%controls.length];
          if(!next.disabled)next.focus();
        }
        return;
      }
      const control=isSuccession()&&/^[1-2]$/.test(event.key)?controls[Number(event.key)-1]:
        (event.key==="Enter"||event.key===" ")?controls.find(c=>c===event.target):null;
      if(control&&!control.disabled){
        // Run the trial button once without bubbling into game-wide hotkeys.
        event.preventDefault();
        event.stopImmediatePropagation();
        if(event.type==="keydown"&&!event.repeat)control.click();
        return;
      }
      event.preventDefault();event.stopImmediatePropagation();
    };
    function shieldOutside(event){
      if(!alive||dialog.contains(event.target))return;
      // The movie is the only other top-layer UI the player may interact with.
      if(dialog.dataset.ptPhase==="movie"&&event.target?.closest?.("dialog.pntt-coronation[open]"))return;
      event.preventDefault();event.stopImmediatePropagation();
    }
    keyShield=guard;
    pointerShield=shieldOutside;
    host.addEventListener?.("pagehide",onHide,{once:true});
    // Inertness covers native game controls; the capture shield adds a
    // deterministic click gate even for other elements inside the dialog.
    let drag=null, blockDragClick=false;
    const onMap=()=>dialog.dataset.ptPhase==="map"&&typeof nativeMap?.panBy==="function";
    dialog.addEventListener("pointermove",e=>{
      if(!onMap()||!drag||e.pointerId!==drag.id)return;
      if(e.pointerType==="mouse"&&!(e.buttons&1)){drag=null;return;}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.active&&Math.hypot(dx,dy)<5)return;
      if(!drag.active){
        drag.active=true;blockDragClick=true;
        try{dialog.setPointerCapture?.(e.pointerId);}catch{/* pointer is no longer active */}
      }
      nativeMap.panBy(dx,dy);updateGuideFallback();
      drag.x=e.clientX;drag.y=e.clientY;
      e.preventDefault();e.stopImmediatePropagation();
    },{capture:true,passive:false});
    dialog.addEventListener("pointercancel",e=>{if(drag?.id===e.pointerId)drag=null;},true);
    for(const type of ["pointerdown","pointerup","click","contextmenu","wheel"]){
      dialog.addEventListener(type,e=>{
        if(dialog.dataset.ptPhase==="native-battle"&&battleMount.contains(e.target))return;
        if(onMap()){
          if(type==="pointerdown"&&e.button===0&&e.isPrimary!==false){
            blockDragClick=false;
            drag={id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
          }
          if(type==="pointerup"&&drag?.id===e.pointerId)drag=null;
          if(type==="click"&&blockDragClick&&e.detail!==0){
            blockDragClick=false;
            e.preventDefault();e.stopImmediatePropagation();return;
          }
        }
        if(type==="wheel"&&dialog.dataset.ptPhase==="map"&&nativeMap?.zoomAt){
          const {clientX,clientY,deltaY,deltaMode}=e;
          const dy=deltaY*(deltaMode===1?16:deltaMode===2?480:1);
          if([clientX,clientY,dy].every(Number.isFinite)&&dy!==0){
            nativeMap.zoomAt(clientX,clientY,Math.exp(-Math.max(-480,Math.min(480,dy))*.0015));updateGuideFallback();
          }
          e.preventDefault();e.stopImmediatePropagation();return;
        }
        if(type==="wheel"&&((isSuccession()&&succession.contains(e.target))||
          (dialog.dataset.ptPhase==="city"&&city.contains(e.target))||
          (dialog.dataset.ptPhase==="palace"&&palace.contains(e.target))))return;
        if(type!=="contextmenu"&&type!=="wheel"&&activeControls().some(control=>!control.disabled&&
          (e.target===control||control.contains?.(e.target))))return;
        e.preventDefault();e.stopImmediatePropagation();
      },{capture:true,passive:false});
    }
    // Pinching only adjusts the camera. Touch taps still pass through
    // the same tutorial-action gate, never to the regular map or HUD.
    if(nativeMap){
      let pinch=0;
      const syncPinch=e=>{
        if(dialog.dataset.ptPhase!=="map"||e.touches.length!==2){pinch=0;return;}
        blockDragClick=true;
        drag=null;
        const [a,b]=Array.from(e.touches),size=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
        if(e.type==="touchmove"&&pinch>3&&size>3){
          nativeMap.zoomAt?.((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,size/pinch);updateGuideFallback();
        }
        pinch=size;
        e.preventDefault();e.stopImmediatePropagation();
      };
      for(const type of ["touchstart","touchmove","touchend","touchcancel"])
        dialog.addEventListener(type,syncPinch,{capture:true,passive:false});
    }
    dialog.addEventListener("cancel",e=>e.preventDefault());
    dialog.addEventListener("close",()=>clear(false),{once:true});

    const step = (phase, heading, description, label, action) => {
      dialog.dataset.ptPhase=phase;
      title.textContent=heading;
      note.textContent=description;
      button.textContent=label;
      button.disabled=typeof action!=="function";
      button.onclick=action??null;
      if(!button.disabled)activeControl().focus();
    };

    function march() {
      if(nativeMap){
        if(dialog.dataset.ptPhase!=="map")return;
        detachGuide();
        target.disabled=true;
        showManors();
        cityButton.onclick=showPalace;
        step("city",route.target.name,"Chọn Hoàng thành.","",null);
        cityButton.disabled=false;
        cityButton.focus({preventScroll:true});
        return;
      }
      step("walking","Theo đường nét đứt","Sương phủ địa đồ. Không có kỳ ngộ hay giao tranh dọc đường.","Đang đến Hoàng thành…");
      const span=fullTime(1740,80);
      const now=host.performance?.now?.()??0;
      if (!host.requestAnimationFrame) { host.setTimeout(()=>{if(alive)attackGate(0);},span); return; }
      const travel = time => {
        if (!alive) return;
        const t=Math.max(0,Math.min(1,(time-now)/span));
        const u=t*t*(3-2*t), q=1-u;
        pawn.setAttribute("cx",q*q*start.x+2*q*u*ctl.x+u*u*end.x);
        pawn.setAttribute("cy",q*q*start.y+2*q*u*ctl.y+u*u*end.y);
        if(t<1)motion=host.requestAnimationFrame(travel);
        else{motion=0;attackGate(0);}
      };
      motion=host.requestAnimationFrame(travel);
    }

    function offerThrone(plea=false){
      button.disabled=true;
      dialog.dataset.ptPhase=plea?"succession-plea":"succession";
      dialog.setAttribute("aria-labelledby",successionTitle.id);
      dialog.setAttribute("aria-describedby",successionText.id);
      successionText.textContent=plea
        ? "Binh sĩ trong điện không ai thuận lời. Họ đồng loạt quỳ xuống: “Xin người chủ trì triều chính, lên làm Tân Quân. Anh em đã theo người đến đây, chỉ mong người nắm giữ giang sơn, cho thiên hạ một ngày yên ổn.”"
        : "Ngươi cùng thuộc hạ huyết tẩy sa trường, đánh một mạch đến Đế đô. Quốc sư đã bại, hôn quân bị đuổi xuống đài. Binh sĩ trước điện đồng loạt quỳ xuống, mong ngươi lên ngôi Tân Quân.";
      yieldThrone.row.hidden=plea;
      yieldThrone.control.disabled=plea;
      enthrone.control.focus({preventScroll:true});
    }
    enthrone.control.onclick=()=>{
      if(!isSuccession())return;
      void crown();
    };
    yieldThrone.control.onclick=()=>{
      if(dialog.dataset.ptPhase==="succession")offerThrone(true);
    };
    function enterNativeBattle(){
      button.disabled=true;
      dialog.dataset.ptPhase="native-battle";
      try{
        stopBattleFigures=watchBattleFigures(doc,battleMount);
        cancelBattle=fight(battleMount,won=>{
          if(!alive)return;
          stopBattleFigures?.();stopBattleFigures=undefined;
          cancelBattle=undefined;
          if(won)offerThrone();
          else step("choice","Hoàng thành chưa hạ","Trận thử đã kết thúc. Tiến trình của ngươi vẫn nguyên vẹn.","Trở về",()=>clear(false));
        });
        if(cancelBattle){battleMount.focus({preventScroll:true});return;}
      }catch(error){host.console?.warn("Không mở được trận Hoàng thành:",error);}
      stopBattleFigures?.();stopBattleFigures=undefined;
      step("choice","Không mở được giao tranh","Tiến trình của ngươi vẫn nguyên vẹn.","Trở về",()=>clear(false));
    }
    const turns=[
      { player:100, guards:100, sentence:"Đã đến dưới Hoàng thành. Muốn đoạt ngôi, phải thắng trận trước cửa điện.", label:"Đánh vào Hoàng thành" },
      { player:88, guards:66, sentence:"Ngươi tiến qua cửa ngoài. Quân giữ điện phản kích: ngươi −12, quân giữ điện −34.", label:"Tiến vào chính điện" },
      { player:76, guards:27, sentence:"Quân giữ điện đã mất thế trận: ngươi −12, quân giữ điện −39.", label:"Dứt điểm" },
      { player:76, guards:0, sentence:"Quân giữ điện hạ cờ. Triều thần chờ tân chủ.", label:"Lên làm vua" },
    ];
    function attackGate(stage) {
      const turn=turns[stage];
      // Fallback simulation only. The native trial enters from the separate
      // Hoàng thành popup and immediately opens the normal combat renderer.
      combat.hidden=!!nativeMap&&stage===0;setPlayerHealth(turn.player);setPalaceHealth(turn.guards);
      if(stage===turns.length-1)return offerThrone();
      step("battle",stage===0?(nativeMap?"Hoàng thành":route.target.name):"Trận đánh Hoàng thành • "+stage+"/3",
        turn.sentence,turn.label,()=>{
        if(stage===0&&fight)return enterNativeBattle();
        button.disabled=true;
        fort.icon.removeAttribute("data-hit");
        host.requestAnimationFrame?.(()=>{if(alive)fort.icon.setAttribute("data-hit","");});
        host.setTimeout(()=>{if(alive)attackGate(stage+1);},fullTime(335));
      });
    }

    async function crown() {
      // Open the movie synchronously from the user click (mobile autoplay).
      // The film opens its own top-layer modal above the still-mounted trial.
      button.disabled=true;
      dialog.setAttribute("aria-labelledby",title.id);dialog.setAttribute("aria-describedby",note.id);
      dialog.dataset.ptPhase="movie";
      panel.setAttribute("aria-hidden","true");
      fire.prepare();
      try { await play(); } catch { /* The trial phrase still plays when media is unavailable. */ }
      if(!alive)return;
      dialog.dataset.ptPhase="reveal";
      fire.play();
      await pauseWhileVisible(fullTime(POST_FILM.black,150));
      if(!alive)return;
      words.removeAttribute("aria-hidden");
      dialog.setAttribute("data-pt-words","");
      // Update real text instead of hiding separately animated glyphs.
      for(const letter of phrase){
        typedLine.textContent+=letter;
        await pauseWhileVisible(POST_FILM.keyStep);
        if(!alive)return;
      }
      // The complete sentence stays visible throughout the reading beat.
      await pauseWhileVisible(POST_FILM.hold);
      if(!alive)return;
      dialog.removeAttribute("data-pt-words");
      words.setAttribute("aria-hidden","true");
      // Keep the screen fully black until the words finish fading.
      await pauseWhileVisible(POST_FILM.textFade+60);
      if(!alive)return;
      // Restore the saved map camera while still black. The trial never
      // changes save data; fade back to the original view, not a reset.
      resetCamera();
      dialog.dataset.ptPhase="return";
      // Only completed viewing qualifies, even if the battle was won earlier.
      const recorded=claimOnFinish?tryClaim(claimOnFinish):Promise.resolve(true);
      await pause(POST_FILM.mapFade+60);
      clear(await recorded);
    }

    try {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open","");
    } catch {
      clear(false);
      return done;
    }
    if(nativeMap){
      try{restoreView=nativeMap.frame(route.target,route.origin);}
      catch{clear(false);return done;}
      target.onclick=()=>{if(!offscreen&&!behindHud&&!target.disabled)march();};
      if(typeof host.ResizeObserver==="function")hudObserver=new host.ResizeObserver(paintGuide);
      step("map","Chọn Đế Đô gần nhất","Bấm vào Đế Đô trên bản đồ.","",null);
      try{stopGuidePaint=nativeMap.onPaint?.(paintGuide);}catch{/* fallback for older canvas builds */}
      if(stopGuidePaint)paintGuide();else trackTarget();
      target.disabled=true;
      cityNotice.setAttribute("aria-hidden","true");
      cityNotice.hidden=false;
      void (async()=>{
        const onMap=()=>alive&&dialog.dataset.ptPhase==="map";
        await pauseWhileVisible(OPENING_NOTICE.delay);
        if(!onMap())return;
        cityNotice.removeAttribute("aria-hidden");
        cityNotice.setAttribute("data-pt-visible","");
        await pauseWhileVisible(OPENING_NOTICE.fade+OPENING_NOTICE.hold);
        if(!onMap())return;
        cityNotice.setAttribute("aria-hidden","true");
        cityNotice.removeAttribute("data-pt-visible");
        await pauseWhileVisible(OPENING_NOTICE.fade+50);
        if(!onMap())return;
        cityNotice.hidden=true;
        target.disabled=false;
        if(!offscreen&&!behindHud)target.focus({preventScroll:true});
      })();
    }else step("map","Đường đến Hoàng thành","Sương phủ khắp địa đồ. Chỉ có một đường dẫn tới "+route.target.name+".","Đi đến "+route.target.name,march);
    return done;
  }

  function start(options = {}) {
    if (session) return session;
    const doc = host.document;
    const play=options.play??host.PNTTCoronation?.play?.bind(host.PNTTCoronation);
    if (!doc?.body || typeof options.claim !== "function" || typeof play !== "function") return Promise.resolve(false);
    const route = routeFor(options.world,options.run,options.mapBox,!!options.nativeMap);
    if(!route)return Promise.resolve(false);
    const mapUrl=safeMapUrl(options.mapUrl);
    const stillCurrent=()=>{
      try { return typeof options.guard!=="function"||options.guard()===true; }
      catch { return false; }
    };
    session=(async()=>{
      if(!stillCurrent())return false;
      let fight;
      if(options.nativeMap?.prepareCombat){
        try{fight=options.nativeMap.prepareCombat(route.target);}
        catch(error){host.console?.warn("Không chuẩn bị được trận Hoàng thành:",error);}
        if(typeof fight!=="function")return false;
      }
      const lazy=!!fight&&typeof options.check==="function";
      if(!(await tryClaim(lazy?options.check:options.claim))||!stillCurrent())return false;
      // The read-only check cannot spend a turn. Only crown() after the
      // entire ending text sends the completion record.
      return openTrial(doc,route,mapUrl,play,options.nativeMap,fight,lazy?options.claim:undefined);
    })().finally(()=>{session=null;});
    return session;
  }

  const api=Object.freeze({start,routeFor,fitFigure});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.PNTTRoyalTrial=api;
})(typeof window==="undefined"?globalThis:window);
