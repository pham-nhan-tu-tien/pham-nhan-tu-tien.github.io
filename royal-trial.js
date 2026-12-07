/* Đăng cơ preview. The native battle runs on an isolated snapshot. */
(function (host) {
  "use strict";

  const STYLE_ID = "pntt-royal-trial-skin";
  const SVG = "http://www.w3.org/2000/svg";
  const DEFAULT_MAP = "/core/canh-gioi/ui/dia-do-10x/nui-may-v1.webp";
  const TIMEOUT = 4200;
  const POST_FILM = Object.freeze({black:650, textFade:3300, hold:15000, mapFade:3500});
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

  function installStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const css = doc.createElement("style");
    css.id = STYLE_ID;
    css.textContent = `
#pntt-royal-trial{position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;overflow:hidden;background:#181f25;color:#f4eee4;font-family:Georgia,'Times New Roman',serif;z-index:2147483629;isolation:isolate}
#pntt-royal-trial::backdrop{background:#08090b}
html[data-pntt-royal-lock] :is(#hud,#map,#pn-map-parchment),
html[data-pntt-royal-lock] :is(#hud,#map,#pn-map-parchment) *{pointer-events:none!important}
html[data-pntt-royal-lock]:has(#pntt-royal-trial[data-pt-native]:is([data-pt-phase=map],[data-pt-phase=city])) #hud{visibility:hidden!important}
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
#pntt-royal-trial[data-pt-phase=return] .trial-veiling{transition:opacity var(--pt-map-fade) ease-in-out}
#pntt-royal-trial .trial-words{margin:0 1.5rem;text-align:center;color:#fbf8ee;font-size:clamp(1.32rem,4.4vw,3rem);letter-spacing:.04em;opacity:0;filter:blur(.25rem);transform:translateY(6px);transition-property:opacity,filter,transform;transition-duration:var(--pt-text-fade);transition-timing-function:ease-in-out}
#pntt-royal-trial[data-pt-words] .trial-words{opacity:1;filter:blur(0);transform:none}
@keyframes pntt-trial-cloud{from{transform:translateX(-1.5%)}to{transform:translateX(2.5%)}}
@media(max-height:470px){#pntt-royal-trial .trial-panel{padding:.65rem .9rem}#pntt-royal-trial .trial-fort{width:min(42vw,260px);margin:0 0 14vh}#pntt-royal-trial .trial-head{top:.55rem}}
html body #pntt-royal-trial[data-pt-native],html body #pntt-royal-trial[data-pt-native]::backdrop{background:transparent!important}
#pntt-royal-trial[data-pt-native] .trial-guide-fog{display: none; position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#pntt-royal-trial[data-pt-native]:is([data-pt-phase=map],[data-pt-phase=city]) .trial-guide-fog{display:block}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] :is(.trial-head,.trial-panel){position:absolute;width:1px;height:1px;overflow:hidden;padding:0;border:0;clip:rect(0 0 0 0);white-space:nowrap}
#pntt-royal-trial .trial-guide-cloudwash{opacity:.18;filter:grayscale(.82) blur(9px);animation:pntt-trial-cloud 17s ease-in-out infinite alternate}
#pntt-royal-trial :is(.trial-guide-route-shadow,.trial-guide-route){fill:none;stroke-dasharray:7 6;stroke-linecap:round;vector-effect:non-scaling-stroke}
#pntt-royal-trial .trial-guide-route-shadow{stroke:#5e422b;stroke-width:4.2}
#pntt-royal-trial .trial-guide-route{stroke:#ffe6a7;stroke-width:2.3}
#pntt-royal-trial[data-pt-native] .trial-city{display:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=city] .trial-city{position:absolute;display:block;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 30px);z-index:3;box-sizing:border-box;padding:1rem;color:var(--muc,#29231e);overflow:auto}
#pntt-royal-trial .trial-city .hud-noi-trai{padding:.2rem .1rem .7rem}
#pntt-royal-trial .trial-city-notice[hidden]{display:none!important}
#pntt-royal-trial .trial-city-notice{position:absolute;z-index:5;left:50%;top:50%;transform:translate(-50%,-50%);box-sizing:border-box;width:min(390px,calc(100vw - 36px));padding:1.04rem 1.28rem;border:1px solid #8c6c42;border-radius:3px;background:#f9f2df;text-align:center;box-shadow:0 0 0 5px #f9f2dfaf,0 8px 35px #1a160f55;animation:pntt-trial-notice .24s ease-out both}
#pntt-royal-trial .trial-city-notice p{font:600 1rem/1.5 Georgia,'Times New Roman',serif;margin:0;color:#4c341b!important}
@keyframes pntt-trial-notice{0%{opacity:0;transform:translate(-50%,-45%)}100%{opacity:1;transform:translate(-50%,-50%)}}
#pntt-royal-trial .trial-city .trial-city-list{margin:.35rem 0 .15rem;padding-left:1.55rem;list-style:decimal}
#pntt-royal-trial .trial-city .trial-palace-entry{width:100%;min-height:38px;text-align:left;padding:.45rem .85rem;color:#fff3d5!important}
#pntt-royal-trial[data-pt-native][data-pt-phase=city] .trial-panel{display:none}
#pntt-royal-trial:not([data-pt-phase=native-battle]) .trial-native-battle{display:none}
#pntt-royal-trial[data-pt-phase=native-battle] :is(.trial-head,.trial-panel){display:none}
#pntt-royal-trial .trial-native-battle{position:absolute;inset:0;z-index:6}
#pntt-royal-trial .trial-succession{display:none}
#pntt-royal-trial:is([data-pt-phase=succession],[data-pt-phase=succession-plea]) .trial-panel{display:none}
#pntt-royal-trial:is([data-pt-phase=succession],[data-pt-phase=succession-plea]) .trial-succession{display:flex;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;box-sizing:border-box;width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 30px);padding:1rem;overflow:auto;animation:pntt-trial-notice .24s ease-out both}
#pntt-royal-trial .trial-succession li[hidden]{display:none!important}
#pntt-royal-trial .trial-succession p{color:var(--muc,#252321);font:inherit;line-height:1.55}
#pntt-royal-trial .trial-succession button:focus-visible{outline-color:currentColor}
#pntt-royal-trial[data-pt-native] .trial-capital{display:none}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] .trial-capital{display:grid}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] .trial-action{display:none}
#pntt-royal-trial .trial-capital{position:fixed;z-index:3;transform:translate(-50%,-50%);margin:0;padding:0!important;place-items:center;width:52px;height:52px;color:#fff9df;border-radius:50%!important;border:2px solid #fff2b0!important;background:transparent!important;background-image:none!important;box-shadow:0 0 0 5px #ffde763d,0 0 24px #ffda6bae;animation:pntt-capital-pulse 1.9s ease-in-out infinite}
#pntt-royal-trial .trial-capital::before,#pntt-royal-trial .trial-capital::after{content:none!important;background:none!important}
html body #pntt-royal-trial button.trial-capital{background:transparent!important;box-shadow:0 0 0 4px #ffde7660,0 0 14px #ffda6b8f!important}
#pntt-royal-trial .trial-marker-icon{display:block;width:28px;height:28px;pointer-events:none;object-fit:contain}
#pntt-royal-trial .trial-player{position:absolute;display:none;z-index:2;translate:-50% -50%;pointer-events:none;filter:drop-shadow(0 1px 2px #37271f85)}
#pntt-royal-trial[data-pt-native][data-pt-phase=map] .trial-player{display:block}
#pntt-royal-trial .trial-target-name{position:absolute;left:50%;top:calc(100% + 7px);transform:translateX(-50%);width:max-content;max-width:42vw;white-space:normal;text-align:center;font-weight:650;background:#201b13ed;color:#fff2be;border:1px solid #d8bb80;padding:.25rem .55rem;border-radius:.3rem;pointer-events:none}
#pntt-royal-trial .trial-finger{position:absolute;color:#fffdf2;transform:rotate(-28deg);pointer-events:none;filter:drop-shadow(0 1px 3px #271f19);overflow:visible}
#pntt-royal-trial .trial-capital .trial-finger{left:calc(100% + 5px);top:4px}
#pntt-royal-trial[data-pt-native] > .trial-finger{display:none}
#pntt-royal-trial[data-pt-native]:is([data-pt-phase=battle],[data-pt-phase=choice]) > .trial-finger{display:block;z-index:3;left:calc(50% + 70px);bottom:calc(max(1rem,env(safe-area-inset-bottom)) + 21px)}
#pntt-royal-trial[data-pt-native]:is([data-pt-phase=battle],[data-pt-phase=choice]) .trial-action{box-shadow:0 0 0 3px #ffe7876e,0 0 14px #ffd57e80}
@keyframes pntt-capital-pulse{50%{box-shadow:0 0 0 9px #ffde762d,0 0 32px #ffda6bb9}}
@media(prefers-reduced-motion:reduce){#pntt-royal-trial *{animation:none!important;transition-duration:.04s!important}}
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
    dialog.setAttribute("style",`--pt-text-fade:${POST_FILM.textFade}ms;--pt-map-fade:${POST_FILM.mapFade}ms`);
    dialog.dataset.ptPhase = "map";
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "pntt-trial-title");
    dialog.setAttribute("aria-describedby", "pntt-trial-note");
    // The production tutorial is a transparent top-layer shield over the
    // actual running map. It does not swap the map, peg the fog or move a save.
    const { scene, pawn, start, ctl, end } = nativeMap?{}:mapDisplay(doc,route,mapUrl);
    const fogLayer=svg(doc,"svg",{class:"trial-guide-fog","aria-hidden":"true"});
    const fogId="pntt-royal-veil-mask", edgeId="pntt-royal-veil-edge", cloudId="pntt-royal-mist-pattern";
    const defs=svg(doc,"defs"),cut=svg(doc,"mask",{id:fogId,maskUnits:"userSpaceOnUse",x:0,y:0,width:"100%",height:"100%"});
    const edge=svg(doc,"filter",{id:edgeId,x:"-50%",y:"-45%",width:"200%",height:"190%"});
    edge.append(svg(doc,"feGaussianBlur",{stdDeviation:6}));defs.append(edge);
    const fogGradient=svg(doc,"linearGradient",{id:cloudId,x1:"0%",x2:"100%",y1:"0%",y2:"100%"});
    for(const [offset,color] of [["0%","#c7cdd0"],["32%","#e6e8e7"],["70%","#dadfde"],["100%","#c1cbd0"]])
      fogGradient.append(svg(doc,"stop",{offset,"stop-color":color}));
    defs.append(fogGradient);
    const personHole=svg(doc,"ellipse",{rx:17,ry:17,fill:"#000",filter:"url(#"+edgeId+")"});
    const capitalHole=svg(doc,"ellipse",{rx:20,ry:20,fill:"#000",filter:"url(#"+edgeId+")"});
    cut.append(svg(doc,"rect",{x:0,y:0,width:"100%",height:"100%",fill:"#fff"}),personHole,capitalHole);defs.append(cut);
    const fogGroup=svg(doc,"g",{mask:"url(#"+fogId+")"});
    fogGroup.append(svg(doc,"rect",{x:0,y:0,width:"100%",height:"100%",fill:"url(#"+cloudId+")",opacity:".24"}));
    const vapor=svg(doc,"g",{class:"trial-guide-cloudwash"});
    for(const [x,y,w,h,i] of [[0,0,70,36,2],[31,12,69,48,1],[-9,42,83,38,3],[25,59,81,48,5]])
      vapor.append(svg(doc,"image",{href:"/img/realm_fx/drift_cloud_"+i+".webp",x:x+"%",y:y+"%",width:w+"%",height:h+"%",preserveAspectRatio:"none"}));
    fogGroup.append(vapor);
    const pathShadow=svg(doc,"path",{class:"trial-guide-route-shadow"});
    const pathInk=svg(doc,"path",{class:"trial-guide-route"});
    fogLayer.append(defs,fogGroup,pathShadow,pathInk);
    const target=html(doc,"button","trial-capital");
    target.type="button";
    target.setAttribute("aria-label","Chọn "+route.target.name);
    const point=html(doc,"img","trial-marker-icon");
    point.src="/img/node/kinh_do.webp";point.alt="";
    const playerPin=html(doc,"img","trial-marker-icon trial-player");
    playerPin.src="/img/ui/player_marker.webp";playerPin.alt="Vị trí của bạn";
    const label=html(doc,"span","trial-target-name",route.target.name);
    const hand=(size=22)=>svg(doc,"svg",{viewBox:"0 0 24 24",width:size,height:size,class:"trial-finger","aria-hidden":"true"});
    const finger=hand();
    const handshape=()=>svg(doc,"path",{d:"M9 12V5a2 2 0 0 1 4 0v6l1-.7 2 .3 2 .8 2 .9v5a4 4 0 0 1-4 4h-3a5 5 0 0 1-4-2.1l-4-5.6a1.8 1.8 0 0 1 2.8-2.2l1.2 1.1",fill:"#fff2c9",stroke:"#332919","stroke-width":"1.5","stroke-linejoin":"round"});
    finger.append(handshape());target.append(finger,point,label);
    const buttonHand=hand();buttonHand.append(handshape());
    const head = html(doc,"div","trial-head");
    head.append(html(doc,"span","","Bản chơi thử • không đổi tiến trình"));
    const panel = html(doc,"section","trial-panel");
    const title = html(doc,"h2");title.id="pntt-trial-title";
    const note = html(doc,"p");note.id="pntt-trial-note";note.setAttribute("aria-live","polite");
    const button = html(doc,"button","trial-action");button.type="button";
    // Reuse the location popup's native structural classes and city art.
    // Static view: never call openPlace/leavePlace or populate the city with
    // non-tutorial rows from the live save.
    const city=html(doc,"section","hud-khung hud-encounter hud-noi co-tranh trial-city");
    city.setAttribute("style","--tranh:url(/img/canh/nen/kinh_do.webp)");
    city.setAttribute("aria-label",route.target.name);
    const cityLeft=html(doc,"div","hud-noi-trai");
    const cityTitle=html(doc,"div","hud-noi-dau");
    cityTitle.append(html(doc,"span","ten",route.target.name),html(doc,"span","hud-phu","Kinh đô"));
    cityLeft.append(cityTitle);
    const cityNotice=html(doc,"aside","trial-city-notice");
    cityNotice.setAttribute("role","status");cityNotice.setAttribute("aria-live","polite");cityNotice.hidden=true;
    cityNotice.append(html(doc,"p","","Hãy đánh vào Hoàng thành, ta sẽ giúp ngươi lên vị trí đó…"));
    const cityBody=html(doc,"div","hud-noi-cuon");
    const cityList=html(doc,"ol","trial-city-list");
    const cityRow=html(doc,"li");
    const cityButton=html(doc,"button","phu-de-dong hoang-thanh trial-palace-entry","Hoàng thành");
    cityButton.type="button";
    cityRow.append(cityButton);cityList.append(cityRow);cityBody.append(cityList);city.append(cityLeft,cityBody);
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
    const successionList=html(doc,"ol");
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
    const words = html(doc,"div","trial-words","Ta muốn làm HOÀNG ĐẾ");
    words.setAttribute("aria-live","polite");
    words.setAttribute("aria-hidden","true");
    veiling.append(words);
    if(nativeMap){
      dialog.dataset.ptNative="true";
      dialog.append(fogLayer,head,panel,city,playerPin,target,buttonHand,cityNotice,battleMount,succession,veiling);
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
    let alive = true, motion = 0, settle, pinnedFrame=0, restoreView, cancelBattle, cancelVisiblePause;
    const isSuccession=()=>dialog.dataset.ptPhase==="succession"||dialog.dataset.ptPhase==="succession-plea";
    const activeControls=()=>isSuccession()?(yieldThrone.row.hidden?[enthrone.control]:[enthrone.control,yieldThrone.control]):
      [nativeMap&&dialog.dataset.ptPhase==="map"?target:nativeMap&&dialog.dataset.ptPhase==="city"?cityButton:button];
    const activeControl=()=>activeControls()[0];
    function trackTarget(){
      if(!alive||dialog.dataset.ptPhase!=="map")return;
      const [x,y]=nativeMap.project(route.target), [ox,oy]=nativeMap.project(route.origin);
      if([x,y,ox,oy].every(Number.isFinite)){
        target.style.left=x+"px";target.style.top=y+"px";
        personHole.setAttribute("cx",ox);personHole.setAttribute("cy",oy-31);
        capitalHole.setAttribute("cx",x);capitalHole.setAttribute("cy",y);
        const nearby=Math.hypot(x-ox,y-oy)<12;
        const startY=oy-(nearby?46:22),dx=x-ox,dy=y-startY;
        playerPin.style.left=ox+"px";playerPin.style.top=startY+"px";
        const d="M "+ox+" "+startY+" Q "+(ox+dx*.5-dy*.13)+" "+(startY+dy*.5+dx*.13)+" "+x+" "+y;
        pathShadow.setAttribute("d",d);pathInk.setAttribute("d",d);
      }
      pinnedFrame=host.requestAnimationFrame?.(trackTarget)??0;
    }
    const done = new Promise(resolve => { settle = resolve; });
    const clear = result => {
      if (!alive) return;
      alive = false;
      if (motion) host.cancelAnimationFrame?.(motion);
      if(pinnedFrame)host.cancelAnimationFrame?.(pinnedFrame);
      cancelBattle?.();
      cancelVisiblePause?.();
      resetCamera();
      if(keyShield===guard)keyShield=null;
      if(pointerShield===shieldOutside)pointerShield=null;
      doc.documentElement.removeAttribute("data-pntt-royal-lock");
      host.removeEventListener?.("pagehide",onHide);
      if (dialog.open && typeof dialog.close === "function") dialog.close();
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
    for(const type of ["pointerdown","pointerup","click","contextmenu","wheel"]){
      dialog.addEventListener(type,e=>{
        if(dialog.dataset.ptPhase==="native-battle"&&battleMount.contains(e.target))return;
        if(isSuccession()&&type==="wheel"&&succession.contains(e.target))return;
        if(type!=="contextmenu"&&type!=="wheel"&&activeControls().some(control=>!control.disabled&&
          (e.target===control||control.contains?.(e.target))))return;
        e.preventDefault();e.stopImmediatePropagation();
      },{capture:true,passive:false});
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
        target.disabled=true;
        cityButton.onclick=()=>{if(dialog.dataset.ptPhase==="city")attackGate(0);};
        step("city",route.target.name,"Chọn Hoàng thành.","",null);
        cityButton.disabled=true;
        cityNotice.hidden=false;
        host.setTimeout(()=>{
          if(!alive||dialog.dataset.ptPhase!=="city")return;
          cityNotice.hidden=true;cityButton.disabled=false;
          cityButton.focus({preventScroll:true});
        },fullTime(4200,1300));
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
        cancelBattle=fight(battleMount,won=>{
          if(!alive)return;
          cancelBattle=undefined;
          if(won)offerThrone();
          else step("choice","Hoàng thành chưa hạ","Trận thử đã kết thúc. Tiến trình của ngươi vẫn nguyên vẹn.","Trở về",()=>clear(false));
        });
        if(cancelBattle){battleMount.focus({preventScroll:true});return;}
      }catch(error){host.console?.warn("Không mở được trận Hoàng thành:",error);}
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
      // The palace preview offers only the siege. Keep the city actions out
      // of this screen and reveal the battle meters only after the siege starts.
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
      try { await play(); } catch { /* The trial phrase still plays when media is unavailable. */ }
      if(!alive)return;
      dialog.dataset.ptPhase="reveal";
      await pauseWhileVisible(fullTime(POST_FILM.black,150));
      if(!alive)return;
      words.removeAttribute("aria-hidden");
      dialog.setAttribute("data-pt-words","");
      // Hold at full opacity for 15 s, not counting the fade-in.
      await pauseWhileVisible(fullTime(POST_FILM.textFade,40)+POST_FILM.hold);
      if(!alive)return;
      dialog.removeAttribute("data-pt-words");
      words.setAttribute("aria-hidden","true");
      await pauseWhileVisible(fullTime(POST_FILM.textFade,40)+60);
      if(!alive)return;
      // Restore the saved map camera while still black. The trial never
      // changes save data; fade back to the original view, not a reset.
      resetCamera();
      dialog.dataset.ptPhase="return";
      // Only completed viewing qualifies, even if the battle was won earlier.
      const recorded=claimOnFinish?tryClaim(claimOnFinish):Promise.resolve(true);
      await pause(fullTime(POST_FILM.mapFade,40)+60);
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
      target.onclick=march;
      step("map","Chọn Đế đô gần nhất","Bấm vào "+route.target.name+" trên bản đồ.","",null);
      trackTarget();
      target.focus({preventScroll:true});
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

  const api=Object.freeze({start,routeFor});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.PNTTRoyalTrial=api;
})(typeof window==="undefined"?globalThis:window);
