/* Read-only Đăng cơ preview. No engine commands, game clock, RNG, or save I/O. */
(function (host) {
  "use strict";

  const STYLE_ID = "pntt-royal-trial-skin";
  const SVG = "http://www.w3.org/2000/svg";
  const DEFAULT_MAP = "/core/canh-gioi/ui/dia-do-10x/nui-may-v1.webp";
  const TIMEOUT = 4200;
  let session = null;
  let keyShield = null;
  // Registered while the standalone script is loading, before the game binds
  // its global hotkeys. Outside the trial this returns without touching input.
  const onKey = event => keyShield?.(event);
  for(const type of ["keydown","keyup","keypress"])host.addEventListener?.(type,onKey,true);

  const folded = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g, "d");
  const coords = row => row && Number.isFinite(row.x) && Number.isFinite(row.y);
  const text = value => String(value ?? "").trim().slice(0, 90);
  const fullTime = (full, reduced = 60) => host.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? reduced : full;

  function routeFor(world, run, suppliedBox) {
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
      if (!capital && !town) continue;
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
#pntt-royal-trial .trial-veiling{position:absolute;inset:0;z-index:4;display:grid;place-items:center;background:#050608;opacity:0;pointer-events:none;transition:opacity .8s ease}
#pntt-royal-trial[data-pt-phase=movie] .trial-veiling,#pntt-royal-trial[data-pt-phase=reveal] .trial-veiling{opacity:1;pointer-events:auto}
#pntt-royal-trial[data-pt-phase=return] .trial-head,#pntt-royal-trial[data-pt-phase=return] .trial-panel,#pntt-royal-trial[data-pt-phase=return] .trial-world,#pntt-royal-trial[data-pt-phase=return] .trial-panelscreen{visibility:hidden}
#pntt-royal-trial[data-pt-phase=return] {background:transparent}
#pntt-royal-trial[data-pt-phase=return]::backdrop{background:transparent}
#pntt-royal-trial[data-pt-phase=return] .trial-veiling{transition-duration:1.25s}
#pntt-royal-trial .trial-words{margin:0 1.5rem;text-align:center;color:#fbf8ee;font-size:clamp(1.32rem,4.4vw,3rem);letter-spacing:.04em;opacity:0;filter:blur(.25rem);transform:translateY(6px);transition:opacity 1.3s ease,filter 1.3s ease,transform 1.3s ease}
#pntt-royal-trial[data-pt-words] .trial-words{opacity:1;filter:blur(0);transform:none}
@keyframes pntt-trial-cloud{from{transform:translateX(-1.5%)}to{transform:translateX(2.5%)}}
@media(max-height:470px){#pntt-royal-trial .trial-panel{padding:.65rem .9rem}#pntt-royal-trial .trial-fort{width:min(42vw,260px);margin:0 0 14vh}#pntt-royal-trial .trial-head{top:.55rem}}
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

  function openTrial(doc, route, mapUrl, play) {
    installStyle(doc);
    const priorFocus = doc.activeElement;
    const dialog = html(doc,"dialog");
    dialog.id = "pntt-royal-trial";
    dialog.dataset.ptPhase = "map";
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "pntt-trial-title");
    dialog.setAttribute("aria-describedby", "pntt-trial-note");
    const { scene, pawn, start, ctl, end } = mapDisplay(doc,route,mapUrl);
    const head = html(doc,"div","trial-head");
    head.append(html(doc,"span","","Bản chơi thử • không đổi tiến trình"));
    const panel = html(doc,"section","trial-panel");
    const title = html(doc,"h2");title.id="pntt-trial-title";
    const note = html(doc,"p");note.id="pntt-trial-note";note.setAttribute("aria-live","polite");
    const button = html(doc,"button","trial-action");button.type="button";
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
    const veiling = html(doc,"div","trial-veiling");
    const words = html(doc,"div","trial-words","Ta muốn làm HOÀNG ĐẾ");
    words.setAttribute("aria-live","polite");
    words.setAttribute("aria-hidden","true");
    veiling.append(words);
    dialog.append(scene,fort.view,head,panel,veiling);
    doc.body.append(dialog);

    // The overlay belongs entirely to this document, not to either save slot.
    // Native modal inertness also prevents mouse, touch and focus leakage.
    const muted = [];
    for (const id of ["map","hud","pn-map-parchment"]) {
      const el = doc.getElementById(id);
      if (el && !el.hasAttribute("inert")) { el.setAttribute("inert","");muted.push(el); }
    }
    let alive = true, motion = 0, settle;
    const done = new Promise(resolve => { settle = resolve; });
    const clear = result => {
      if (!alive) return;
      alive = false;
      if (motion) host.cancelAnimationFrame?.(motion);
      if(keyShield===guard)keyShield=null;
      host.removeEventListener?.("pagehide",onHide);
      if (dialog.open && typeof dialog.close === "function") dialog.close();
      dialog.remove();
      for (const el of muted) el.removeAttribute("inert");
      if (priorFocus?.isConnected) priorFocus.focus?.({preventScroll:true});
      settle(result);
    };
    const onHide = () => clear(false);
    const guard = event => {
      if (!alive) return;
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
      if (event.key === "Tab") { event.preventDefault();event.stopImmediatePropagation();if(!button.disabled)button.focus();return; }
      if ((event.key === "Enter" || event.key === " ") && event.target === button && !button.disabled) {
        // Run the trial button once without bubbling into game-wide hotkeys.
        event.preventDefault();
        event.stopImmediatePropagation();
        if(event.type==="keydown"&&!event.repeat)button.click();
        return;
      }
      event.preventDefault();event.stopImmediatePropagation();
    };
    keyShield=guard;
    host.addEventListener?.("pagehide",onHide,{once:true});
    dialog.addEventListener("cancel",e=>e.preventDefault());
    dialog.addEventListener("close",()=>clear(false),{once:true});

    const step = (phase, heading, description, label, action) => {
      dialog.dataset.ptPhase=phase;
      title.textContent=heading;
      note.textContent=description;
      button.textContent=label;
      button.disabled=typeof action!=="function";
      button.onclick=action??null;
      if(!button.disabled)button.focus();
    };

    function march() {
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

    const turns=[
      { player:100, guards:100, sentence:"Đã đến dưới Hoàng thành. Muốn đoạt ngôi, phải thắng trận trước cửa điện.", label:"Đánh vào Hoàng thành" },
      { player:88, guards:66, sentence:"Ngươi tiến qua cửa ngoài. Quân giữ điện phản kích: ngươi −12, quân giữ điện −34.", label:"Tiến vào chính điện" },
      { player:76, guards:27, sentence:"Quân giữ điện đã mất thế trận: ngươi −12, quân giữ điện −39.", label:"Dứt điểm" },
      { player:76, guards:0, sentence:"Quân giữ điện hạ cờ. Triều thần chờ tân chủ.", label:"Lên làm vua" },
    ];
    function attackGate(stage) {
      const turn=turns[stage];
      combat.hidden=false;setPlayerHealth(turn.player);setPalaceHealth(turn.guards);
      if(stage===turns.length-1)return step("choice","Hoàng thành đã hạ",turn.sentence,turn.label,crown);
      step("battle",stage===0?route.target.name:"Trận đánh Hoàng thành • "+stage+"/3",turn.sentence,turn.label,()=>{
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
      dialog.dataset.ptPhase="movie";
      panel.setAttribute("aria-hidden","true");
      try { await play(); } catch { /* The trial phrase still plays when media is unavailable. */ }
      if(!alive)return;
      dialog.dataset.ptPhase="reveal";
      words.removeAttribute("aria-hidden");
      await pause(fullTime(450));
      if(!alive)return;
      dialog.setAttribute("data-pt-words","");
      await pause(fullTime(2680,850));
      if(!alive)return;
      dialog.removeAttribute("data-pt-words");
      await pause(fullTime(1320));
      if(!alive)return;
      dialog.dataset.ptPhase="return";
      await pause(fullTime(1300));
      clear(true);
    }

    try {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open","");
    } catch {
      clear(false);
      return done;
    }
    step("map","Đường đến Hoàng thành","Sương phủ khắp địa đồ. Chỉ có một đường dẫn tới "+route.target.name+".","Đi đến "+route.target.name,march);
    return done;
  }

  function start(options = {}) {
    if (session) return session;
    const doc = host.document;
    const play=options.play??host.PNTTCoronation?.play?.bind(host.PNTTCoronation);
    if (!doc?.body || typeof options.claim !== "function" || typeof play !== "function") return Promise.resolve(false);
    const route = routeFor(options.world,options.run,options.mapBox);
    if(!route)return Promise.resolve(false);
    const mapUrl=safeMapUrl(options.mapUrl);
    const stillCurrent=()=>{
      try { return typeof options.guard!=="function"||options.guard()===true; }
      catch { return false; }
    };
    session=(async()=>{
      if(!stillCurrent()||!(await tryClaim(options.claim))||!stillCurrent())return false;
      return openTrial(doc,route,mapUrl,play);
    })().finally(()=>{session=null;});
    return session;
  }

  const api=Object.freeze({start,routeFor});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else host.PNTTRoyalTrial=api;
})(typeof window==="undefined"?globalThis:window);
