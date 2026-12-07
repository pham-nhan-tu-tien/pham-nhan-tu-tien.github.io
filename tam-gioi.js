import {installStoryScenes, storyIds} from "./story-scenes.mjs";
import {installWinterGate, GATE as WINTER_GATE} from "./winter-gate.mjs";
(() => {
  "use strict";
  const MOD = "canh_gioi_hau_hoa_than";
  const GATE = "hau_hoa_than_do_kiep";
  const LOCK = "chot_dao";
  const CHECK = MOD + "_du_dao_lo";
  const TITLE = { thien:"Thiên Đạo", nhan:"Nhân Đạo", dia:"Địa Đạo", ma:"Ma Đạo", cu:"Chính Đạo (kiếp cũ)" };
  const MA = ["Nhân Ma","Ma Tướng","Ma Quân","Ma Soái","Ma Vương","Ma Đế","Ma Thần","Ma Tổ","Ma Đạo Tổ Quân","Đại Đạo Ma Quân","Hỗn Nguyên Vô Cực","Đại Đạo","Hỗn Nguyên"];
  const HELP_MIN = 3, INSIGHT_MIN = 20, EVENT_MAX = 12;
  const normalize = t => String(t ?? "").normalize("NFC").toLocaleLowerCase("vi").trim();
  const HELP = /^(?:lên miếu cứu người|chặn đường cứu người|cứu người|lao ra cứu người|xông vào cứu người|cứu chữa|gửi linh đan cứu chữa|ra tay cứu người|rã băng cứu người|cắt kén cứu người|chặn kiệu cứu người|lẻn vào cứu người|xông vào hang cứu người|lên núi cứu người|vào hang cứu người|bố thí|chui vào hầm, đỡ xà cứu người)(?:$|[\s.,;:!?([—–-])/iu;
  const choiceIsHelp = entry => entry?.kind === "choice" && HELP.test(normalize(entry.text));
  const count = x => Math.max(0, Number(x) || 0);
  const dataFor = run => run?.modData?.[MOD] ?? {};
  const valid = t => typeof t === "string" && Object.hasOwn(TITLE,t);
  const originalHelp = d => Array.isArray(d.help) ? d.help.filter(x => typeof x === "string") : [];
  function snapshot(run, encounters) {
    const d = dataFor(run), nv = run?.nhanVat;
    let events = 0;
    for (const [id,value] of Object.entries(run?.history ?? {})) {
      if (encounters?.get(id)?.kind === "su_kien") events += count(value?.lan);
    }
    const insight = count(nv?.chiSo?.ngo_tinh), demons = count(nv?.chiSo?.tam_ma);
    const kills = count(run?.lifeStats?.namedKills), helpful = originalHelp(d).length;
    const path = cultivationSide(nv)==="ma";
    let auto = null;
    if (nv) {
      if (path) auto = "ma";
      else if (kills > 0) auto = "dia";
      else if (helpful >= HELP_MIN && demons === 0) auto = "nhan";
      else if (insight >= INSIGHT_MIN && events <= EVENT_MAX) auto = "thien";
    }
    return {events,insight,demons,kills,helpful,path,auto,route:valid(d.route)?d.route:null};
  }
  function label(name, at, route) {
    const path = TITLE[route];
    if (route === "ma") return MA[at] || name;
    if (!path || route === "cu") return name;
    if (name === "Thiên Đạo / Địa Đạo / Nhân Đạo Thánh Nhân") return path + " Thánh Nhân";
    if (name === "Thiên Đạo / Địa Đạo / Nhân Đạo") return path;
    return name;
  }
  const REALM_TITLE_SPLITS=new Map([
    ["hỗn nguyên đại la kim tiên",["Hỗn Nguyên","Đại La Kim Tiên"]],
    ["hỗn nguyên vô cực đại la kim tiên",["Hỗn Nguyên Vô Cực","Đại La Kim Tiên"]],
    ["thái ất kim tiên",["Thái Ất","Kim Tiên"]],
    ["thiên đạo thánh nhân",["Thiên Đạo","Thánh Nhân"]],
    ["địa đạo thánh nhân",["Địa Đạo","Thánh Nhân"]],
    ["nhân đạo thánh nhân",["Nhân Đạo","Thánh Nhân"]],
    ["đại đạo thánh nhân",["Đại Đạo","Thánh Nhân"]],
    ["ma đạo tổ quân",["Ma Đạo","Tổ Quân"]],
    ["đại đạo ma quân",["Đại Đạo","Ma Quân"]]
  ]);
  function realmTitleLines(raw,modal){
    const clean=raw.replace(/\s+/gu," ").trim();
    const p=/^(Xung kích\s+)(.+)$/iu.exec(clean),name=p?.[2]??clean;
    const prefix=p?.[1].trim()??(modal?"Xung kích":"Đột phá"),split=REALM_TITLE_SPLITS.get(normalize(name));
    if(split)return [modal?prefix+" "+split[0]:split[0],split[1]];
    const alternatives=/^(.+\/.+)\s+(Thánh Nhân)$/iu.exec(name);
    if(alternatives)return [modal?prefix+" "+alternatives[1]:alternatives[1],alternatives[2]];
    return [prefix,name];
  }
  const VKT_TEXT_FONT='"Noto Serif", "Times New Roman", serif';
  const VKT_VI_SAMPLE="Đột Phá Tàng Kinh Các Bảo Khố Phi Thăng Thiên Đạo Mảnh Vỡ Hồng Hoang Ngự Linh";
  // Map strings can also come from an older installed pack. Decode only
  // reversible UTF-8 byte runs misread as Windows-1252/Latin-1, never IDs.
  const VKT_MAP_FONT='"Noto Serif", Cambria, "Times New Roman", Arial, serif';
  const VKT_MAP_FALLBACK='Cambria, "Times New Roman", Arial, serif';
  const mapFontPending=new Set(),mapLabelLayers=new WeakSet(),mapNameWorlds=new WeakSet();
  let mapFontLoad,mapFaceReady=false,mapFontsSettled=false;
  function mapName(value){
    if(typeof value!=="string")return value;
    const bytes=/[\u00c2-\u00f4][\u0080-\u00bf€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]{1,3}/gu;
    const cp1252="€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
    const clean=value.normalize("NFC");
    if(!bytes.test(clean)||typeof TextDecoder!=="function")return clean;
    const utf8=new TextDecoder("utf-8",{fatal:true});
    let text=clean;
    for(let i=0;i<2;i++){
      const next=text.replace(bytes,m=>{
        const n=m.charCodeAt(0),len=n<0xe0?2:n<0xf0?3:4;
        if(m.length<len)return m;
        const data=Uint8Array.from(m.slice(0,len),ch=>{
          const ext=cp1252.indexOf(ch);
          return ext<0?ch.charCodeAt(0):128+ext;
        });
        try {
          const fixed=utf8.decode(data);
          return cp1252.includes(fixed)||/^[\p{Script=Latin}\p{Mark}\u0080-\u009f\u00a0-\u00bf\u20ab‘’“”–—…]$/u.test(fixed)?fixed+m.slice(len):m;
        }catch(_){return m;}
      });
      if(next===text)break;
      text=next;
    }
    return /[\ufffd\u0080-\u009f]/u.test(text)?clean:text.normalize("NFC");
  }
  function trackMapText(label){
    if(!label?.style)return label;
    const text=mapName(label.text);
    if(text!==label.text)label.text=text;
    label.style.fontFamily=mapFaceReady?VKT_MAP_FONT:VKT_MAP_FALLBACK;
    if(!mapFontsSettled&&mapFontLoad)mapFontPending.add(label);
    return label;
  }
  function warmVktMapNames(tt,doc=document){
    if(mapFontLoad||typeof doc.fonts?.load!=="function")return;
    // Cover the Vietnamese subset and the italic face used by native rivers
    // and terrain. Changing the Pixi style key rebuilds pre-load textures.
    const sample=VKT_VI_SAMPLE+" ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯàáâãèéêìíòóôõùúýăđĩũơư "+
      Array.from({length:90},(_,i)=>String.fromCharCode(0x1ea0+i)).join("");
    const faces=['400 16px "Noto Serif"','700 16px "Noto Serif"','italic 400 16px "Noto Serif"'];
    mapFontLoad=Promise.allSettled(faces.map(font=>Promise.resolve().then(()=>doc.fonts.load(font,sample))))
      .then(rows=>{
        mapFontsSettled=true;
        mapFaceReady=rows.slice(0,2).every(x=>x.status==="fulfilled"&&x.value?.length>0);
        if(mapFaceReady)for(const label of mapFontPending)if(!label.destroyed)trackMapText(label);
        mapFontPending.clear();
        tt.map?.requestRender?.();
      });
  }
  function repairNativeMapNames(tt,w){
    const map=tt.map,labels=map?.labels;
    if(!w||!labels)return;
    if(!mapNameWorlds.has(w)){
      mapNameWorlds.add(w);
      for(const rows of [w.data?.diaDanh,w.data?.quocGia])for(const entry of rows??[]){
        if(typeof entry.ten==="string")entry.ten=mapName(entry.ten);
        if(typeof entry.ten_han==="string")entry.ten_han=mapName(entry.ten_han);
      }
      w.infoCache?.clear?.();
      if(map.nodes)map.nodes.runCache=undefined;
      map.diaDanhCache=undefined;map.pinCache=undefined;
    }
    if(mapLabelLayers.has(labels))return;
    mapLabelLayers.add(labels);
    for(const item of labels.items??[]){
      item.text=mapName(item.text??item.diaDanh?.ten);
      if(item.label){item.label.text=item.text;trackMapText(item.label);}
    }
    const create=labels.createText;
    if(typeof create==="function")labels.createText=function(item,...args){
      item.text=mapName(item.text);
      return trackMapText(create.call(this,item,...args));
    };
    map.requestRender?.();
  }
  function warmVktTypography(doc=document){
    if(typeof doc.fonts?.load!=="function")return;
    for(const weight of [400,700])void doc.fonts.load(weight+' 16px "Noto Serif"',VKT_VI_SAMPLE).catch(()=>{});
  }
  function installRealmTitleLayout(doc=document){
    if(!doc.body)return;
    const selector=".fx-dot-pha-ten, .dot-pha .hud-popup-than > h1";
    const style=doc.createElement("style");
    style.textContent=`
      .fx-dot-pha .fx-dot-pha-chu[data-vkt-realm-lines] {
        inline-size:min(100%,980px); box-sizing:border-box;
        padding-inline:max(16px,env(safe-area-inset-left,0px)) max(16px,env(safe-area-inset-right,0px));
        text-align:center;
      }
      .fx-dot-pha-chu[data-vkt-realm-lines] .fx-dot-pha-phu { display:none; }
      .fx-dot-pha-ten[data-vkt-realm-title],.dot-pha .hud-popup-than>h1[data-vkt-realm-title] {
        position:relative; display:block; box-sizing:border-box; inline-size:100%;
        max-inline-size:100%; text-align:center; white-space:nowrap;
        line-height:0; font-size:0; color:transparent; font-family:${VKT_TEXT_FONT};
      }
      .dot-pha .hud-popup-than>h1[data-vkt-realm-title] { margin-inline:auto; padding-inline:12px; }
      [data-vkt-realm-title]::before,[data-vkt-realm-title]::after {
        display:block; width:max-content; max-width:100%; margin-inline:auto;
        white-space:nowrap; line-height:1.2; color:var(--muc,#30251e);
      }
      [data-vkt-realm-title]::before {
        content:attr(data-vkt-realm-sub); font-size:var(--vkt-realm-sub-size);
        font-weight:600; letter-spacing:.065em; opacity:.82; margin-bottom:.19em;
      }
      [data-vkt-realm-title]::after {
        content:attr(data-vkt-realm-main); font-size:var(--vkt-realm-main-size);
        font-weight:700; letter-spacing:.065em;
      }
      .fx-dot-pha-ten[data-vkt-realm-title] { animation-name:vkt-realm-title-fade; }
      @keyframes vkt-realm-title-fade {
        0% { opacity:0; transform:scale(.96); filter:blur(10px); }
        22% { opacity:1; transform:none; filter:blur(0); }
        85% { opacity:1; }
        to { opacity:0; filter:blur(4px); }
      }
      @media (prefers-reduced-motion:reduce) {
        .fx-dot-pha-ten[data-vkt-realm-title] { animation-name:none; }
      }
    `;
    doc.head.append(style);
    const view=doc.defaultView, measure=doc.createElement("canvas").getContext("2d");
    const done=new WeakMap(), targets=new Set();let next=0;
    function size(el,lines,modal){
      const parent=el.parentElement, css=view.getComputedStyle(el),frame=view.getComputedStyle(parent);
      const vp=view.innerWidth;
      const strip=(parseFloat(frame.paddingLeft)||0)+(parseFloat(frame.paddingRight)||0);
      const room=Math.max(38,Math.min(vp-36,(parent.clientWidth||vp)-strip-(modal?27:4)));
      const peak=modal?Math.min(40,Math.max(24,vp*.074)):Math.min(95,Math.max(42,vp*.104));
      function unit(line,weight){
        if(!measure)return Math.max(1,Array.from(line).length*.72);
        measure.font=`${weight} 100px ${css.fontFamily||VKT_TEXT_FONT}`;
        return Math.max(1,measure.measureText(line).width/100+Array.from(line).length*.065);
      }
      const main=Math.min(peak,room/unit(lines[1],700));
      const sub=Math.min(main*.60,room/unit(lines[0],600));
      el.style.setProperty("--vkt-realm-main-size",Math.floor(main*10)/10+"px");
      el.style.setProperty("--vkt-realm-sub-size",Math.floor(sub*10)/10+"px");
    }
    function apply(el,resize=false){
      const node=el.firstChild;
      if(!node||node.nodeType!==3||el.childNodes.length!==1)return;
      const raw=node.data,prior=done.get(el),modal=el.matches(".dot-pha .hud-popup-than > h1");
      if(raw===prior?.raw){if(resize)size(el,prior.lines,modal);return;}
      const lines=realmTitleLines(raw,modal);
      done.set(el,{raw,lines});el.dataset.vktRealmTitle="true";
      el.dataset.vktRealmSub=lines[0];el.dataset.vktRealmMain=lines[1];
      el.setAttribute("aria-label",lines.join(" "));
      if(!modal)el.parentElement.dataset.vktRealmLines="true";
      size(el,lines,modal);
    }
    function visit(el){
      if(!el?.isConnected)return;
      if(el.matches(selector))targets.add(el);
      else el.querySelectorAll(selector).forEach(t=>targets.add(t));
    }
    const flush=()=>{next=0;for(const t of targets)apply(t);targets.clear();};
    visit(doc.body);flush();
    const observer=new MutationObserver(records=>{
      for(const r of records){
        if(r.type==="characterData"){
          if(r.target.parentElement?.matches(selector))targets.add(r.target.parentElement);
        }else{
          if(r.target.nodeType===1&&r.target.matches(selector))targets.add(r.target);
          for(const added of r.addedNodes)if(added.nodeType===1)visit(added);
        }
      }
      if(targets.size&&!next)next=requestAnimationFrame(flush);
    });
    observer.observe(doc.body,{subtree:true,childList:true,characterData:true});
    const resize=()=>doc.querySelectorAll(selector).forEach(t=>apply(t,true));
    view.addEventListener("resize",resize,{passive:true});
    doc.fonts?.ready.then(resize);
    doc.fonts?.addEventListener?.("loadingdone",resize);
  }
  const CUT_PATH = "Cảnh tiến cấp/Kim Đan.mp4";
  const CUT_PENDING = MOD + ":kim-dan-pending";
  // The game's ZIP importer saves files by their exact archive path. Use a typed
  // Blob for MP4; the game's virtual mod paths don't serve MP4 MIME or byte ranges.
  async function readCutFromDevFolder(db,path=CUT_PATH) {
    if (!db.objectStoreNames.contains("handles")) return {own:false};
    const handle = await new Promise(resolve => {
      const req = db.transaction("handles","readonly").objectStore("handles").get("devFolder");
      req.onsuccess = () => resolve(req.result?.handle);
      req.onerror = () => resolve(null);
    });
    if (!handle || await handle.queryPermission({mode:"read"}) !== "granted") return {own:false};
    const yaml = await (await handle.getFileHandle("mod.yaml")).getFile();
    if (yaml.size > 1000000) return {own:false};
    if (!/^id:\s*["']?canh_gioi_hau_hoa_than["']?\s*$/m.test(await yaml.text())) return {own:false};
    try {
      const [folder,name]=path.split("/");
      const dir = await handle.getDirectoryHandle(folder);
      const file = await (await dir.getFileHandle(name)).getFile();
      return {own:true,file};
    } catch (_) { return {own:true}; }
  }
  // Newer importers store media and maps as Blob; older installs and the
  // updater still provide ArrayBuffer (sometimes as a typed view).
  function packedMedia(raw, path) {
    const ext=String(path).split(".").at(-1).toLowerCase();
    const type={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",json:"application/json",svg:"image/svg+xml",mp4:"video/mp4"}[ext]??"application/octet-stream";
    if(raw instanceof Blob)return raw.size?(raw.type===type?raw:raw.slice(0,raw.size,type)):null;
    if((raw instanceof ArrayBuffer||ArrayBuffer.isView(raw))&&raw.byteLength>0)return new Blob([raw],{type});
    return null;
  }
  async function readCutFromPack(path=CUT_PATH) {
    const many=Array.isArray(path),paths=many?path:[path];
    const results=await Promise.all(paths.map(async p=>{
      if(typeof p!=="string"||p.split("/").some(x=>!x||x==="."||x===".."))return null;
      try {
        const r=await fetch("/core/canh-gioi/"+p.split("/").map(encodeURIComponent).join("/"));
        return r.ok?packedMedia(await r.blob(),p):null;
      }catch(_){return null;}
    }));
    return many?results:results[0];
  }
  // Use the same short smooth fade against black at both edges of each
  // cutscene. Progress follows the media clock, including pause/resume.
  // The outgoing frame is already black. Dissolve that black over the
  // first frames of the next scene so there is no flash of the HUD.
  function dissolveFromCutscene(parent){
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const scrim=parent.ownerDocument.createElement("div");
    scrim.dataset.vktFilmHandoff="true";
    scrim.setAttribute("aria-hidden","true");
    scrim.style.cssText="position:absolute;inset:0;background:#000;z-index:2147483647;pointer-events:none;";
    parent.append(scrim);
    const fade=scrim.animate?.([{opacity:1},{opacity:0}],{duration:310,easing:"ease-in-out",fill:"forwards"});
    if(fade)fade.onfinish=()=>scrim.remove();
    setTimeout(()=>scrim.remove(),355);
  }
  function mountVktCinemaStage(overlay,...children){
    const doc=overlay.ownerDocument,id="vkt-cinema-landscape-style";
    if(!doc.getElementById(id)){
      const css=doc.createElement("style");
      css.id=id;
      css.textContent=`
        [data-vkt-cinema-stage]{position:absolute;inset:0;overflow:hidden;isolation:isolate}
        @media (orientation:portrait) and (any-pointer:coarse){
          [data-vkt-cinema-stage]{
            inset:auto;left:50%;top:50%;
            width:100vh;height:100vw;
            width:100dvh;height:100dvw;
            transform:translate(-50%,-50%) rotate(90deg);
          }
          [data-vkt-cinema-stage]>[data-vkt-cinema-sound]{
            right:max(12px,env(safe-area-inset-bottom))!important;
            bottom:max(12px,env(safe-area-inset-left))!important;
          }
        }`;
      (doc.head??doc.documentElement).append(css);
    }
    const stage=doc.createElement("div");
    stage.dataset.vktCinemaStage="true";
    overlay.append(stage);
    stage.append(...children);
    return stage;
  }
  function attachCutsceneFade(video){
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame=0,closed=false;
    const stopFrame=()=>{if(frame){window.cancelAnimationFrame(frame);frame=0;}};
    const tick=()=>{
      frame=0;if(closed)return;
      if(motion.matches)video.style.opacity="1";
      else{
        const t=Number(video.currentTime)||0,d=video.duration;
        const finite=Number.isFinite(d)&&d>0, edge=finite?Math.min(.26,d/4):.26;
        const p=Math.min(1,Math.max(0,Math.min(t,finite?d-t:t)/edge));
        video.style.opacity=String(p*p*(3-2*p));
      }
      if(!video.paused&&!video.ended)frame=window.requestAnimationFrame(tick);
    };
    const update=()=>{stopFrame();tick();};
    const hooks=["loadedmetadata","playing","pause","ended","emptied"];
    for(const ev of hooks)video.addEventListener(ev,update);
    video.style.opacity=motion.matches?"1":"0";
    return ()=>{
      if(closed)return;closed=true;stopFrame();
      for(const ev of hooks)video.removeEventListener(ev,update);
    };
  }
  const ASC_ATLAS_ID="2005-30dvo4";
  const ASC_LEGACY_ID="1677-oagaxl";
  const ASC_COMPAT_BASE="/core/canh-gioi/atlas_compat";
  const isUpperMap=id=>id===ASC_ATLAS_ID||id===ASC_LEGACY_ID;
  const ATLAS_ZONE="tltllttttttllltttmmttmtltttmttmtmmttttmtlllmlmmllttllmtlltmmltmltltltmmtlmtttmttmtltllmmlllllmllmmtmttmlttttmmltltlltmttlmlmlttltmllttllllltmmlttlltttllmmlltltlltlttltltllttlmmmlltmlttlttltmtlltttlllltmtlltlmltltlttttmtlttttlttlllttlmltltttllmtlmtttltllttttllmmlltlltllttmmmttltmllmttltmmlllmtttltttllmtllttmtllmmlmmmtllmltltmllllttmmmmmlttlttltlttlmmtlmtlmttltlltltllmltllltttllllltllltltllllmtmttmlttmlllltlltltltmmtltmmlttmtltttlmltmtmlllltmllttlttttttlmtmllmllltmlmllmttttlmtmllmllllltllmmlmmllttltlmtltttmlttltmttttmtttttlmtltmlttttmllttllttlmtttmlmllltllmmlmttlmtmttltlllmlltmllllltttlllllltmltllmtmtltltlltmtllllttllttltmmmttmmllttttlttmtttltltlltttlmmmmtmmmmmmmtttttmtttlttmttltlllllllllllllllllllllttttttmtttttttttttttttttlllmmmttllllttttttltlltmttttlllttttllllmmmtlltttlltmtlllttttlttmltttmltmllmtlmtlltlttltltlllllltltlmlmllltlllttllmtmmtllllmtmlttttltmmttllmmttlmtmtlltmltlmtttmlllltlllttlltttmllttllllllmtmmmtlttmtllttllltttllltlmttttllmttllltmmmtllttmtmlltlllttllmmltttlmltltmltlmmlltmtttllmtmllllltlmttttlttttllttlttmttmlltllllllttlmlllllltltlltltlltllmllllltltmltlmllltlltttttmltlltlmtmmmtlltltllmlttlmlltltlltlltmlllltltltmmtttttlmtlltmlltlllttltltttlltmttmtttttlttmtmlltmttmltltlmttltlmltltllllltltlmlmtlltlmtmtmltllttltlltlltlmmmtttmlltltlltllltltmtllttllmltmltllllmmllllllltmtttllltttmttlmlllltmttttttlltltlmlttllmltltttlmlttllltlltmmttlttttmlllttllmlttltttllltmmltlmlttllllltmltltltltmlmttlmttlltlltltlltmmltttlmtttltltlttlltlttmllltlmttttmlllmllttttttltmlmltllmllmmtllltttltltllmttltlltmllmttltlttllltlmllmmttltltllmlltltllmtmtllmtttlmtlltttmtmmtttmllttllttmltmmmtlmmltlllttmtlttmttlttlmlmltttlmlttttltltlmmlttmtlttmmltmlttllmmlltttmllmllllltlttlltlmttltltttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttlllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllllmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm";
  const ASC_ATLAS_BASE="/core/canh-gioi/atlas";
  const ASC_BACKUP_DB=MOD+"_phithang";
  const ASC_MARKER="tam_gioi_map:dai_duong:vo_tan";
  const ascIdentity=run=>run&&JSON.stringify([run.seed,run.kiep]);
  const ascRank=run=>Number.isInteger(run?.nhanVat?.canhGioi)?run.nhanVat.canhGioi:-1;
  const ascBusy=run=>!run||run.ketThuc||run.active||run.tran||run.longAction;
  function ascPeek(tt,storage,baseKey="tu-tien:run"){
    const codec=tt.core["kernel/save_codec"];
    if(typeof codec?.open!=="function")return null;
    try {
      const primary=storage.getItem(baseKey);
      const available=primary===null?[baseKey+":backup"]:[baseKey,baseKey+":backup"];
      for(const key of available){
        const raw=storage.getItem(key);
        if(!raw)continue;
        const decoded=codec.open(raw);
        if(decoded?.status==="sealed"&&decoded.value&&typeof decoded.value==="object")return decoded.value;
        if(decoded?.status==="plain"&&key===baseKey&&storage.getItem(baseKey+":sealed")!=="1"){
          try {const d=JSON.parse(raw);if(d&&typeof d.banDo==="string"&&Number.isInteger(d.version))return d;} catch(_) {}
        }
      }
    } catch(_) {}
    return null;
  }
  function ascMapId(slots){
    let hash=2166136261;
    for(const item of slots){
      if(typeof item?.id!=="string"||!Number.isFinite(item.x)||!Number.isFinite(item.y))throw Error("Dữ liệu địa điểm mới không hợp lệ.");
      const row=`${item.id}:${item.x},${item.y};`;
      for(let i=0;i<row.length;i++)hash=Math.imul(hash^row.charCodeAt(i),16777619);
    }
    return slots.length+"-"+(hash>>>0).toString(36);
  }
  async function ascPreflight(toAtlas,target=ASC_ATLAS_ID){
    const base=toAtlas?(target===ASC_LEGACY_ID?ASC_COMPAT_BASE:ASC_ATLAS_BASE):"";
    const urls=["/data/slot.json","/map/tiles/meta.json"];
    if(toAtlas)urls.push("/data/dia-danh.json","/data/quoc-gia.json","/data/ranh-gioi.json","/data/khu.json","/data/cap-nen.json","/data/cap-nen.webp","/map/nen.webp");
    const ctl=new AbortController();
    const timer=setTimeout(()=>ctl.abort(),8000);
    try{
      const got=await Promise.all(urls.map(async url=>{
        const path=toAtlas&&url.startsWith("/map/")?url.slice(4):url;
        const response=await fetch(base+path,{signal:ctl.signal,cache:"no-store",credentials:"same-origin"});
        if(!response.ok)throw Error("Chưa đọc được tài nguyên bản đồ. Hãy tải lại game sau khi cài gói ZIP.");
        if(url.endsWith(".webp")){
          if((await response.blob()).size<512)throw Error("Ảnh bản đồ tải không đủ.");
          return true;
        }
        return response.json();
      }));
      const slots=got[0],meta=got[1],id=ascMapId(slots);
      if(!slots.length||!Array.isArray(meta?.kich_thuoc)||!Array.isArray(meta?.muc))throw Error("Tệp bản đồ không hợp lệ.");
      if(toAtlas&&(id!==target||!got[2]?.some(d=>d.id===ASC_MARKER)))throw Error("Tài nguyên Tam Giới không đúng bản.");
      if(!toAtlas&&isUpperMap(id))throw Error("Chưa xác định được Phàm Giới gốc.");
      return {id,keys:new Set(slots.map(x=>x.id)),slots:new Map(slots.map(x=>[x.id,x]))};
    }finally{ctl.abort();clearTimeout(timer);}
  }
  function oldAscEvidence(){
    return new Promise(resolve=>{
      let db,finished=false;
      const finish=v=>{if(finished)return;finished=true;clearTimeout(timer);db?.close();resolve(v??null);};
      const timer=setTimeout(()=>finish(null),1500);
      try{
        const req=indexedDB.open(ASC_BACKUP_DB);
        req.onupgradeneeded=()=>req.transaction.abort();
        req.onerror=()=>finish(null);
        req.onsuccess=()=>{
          db=req.result;
          if(finished){db.close();return;}
          if(!db.objectStoreNames.contains("restore")){finish(null);return;}
          const get=db.transaction("restore","readonly").objectStore("restore").get("pham-sang-tam");
          get.onsuccess=()=>finish(get.result);
          get.onerror=()=>finish(null);
        };
      }catch(_){finish(null);}
    });
  }
  const coreWith=(tt,key)=>Object.values(tt.core).find(value=>typeof value?.[key]==="function");
  const combatMood={normal:["Bình thường",1],excited:["Hào hứng",1.2],down:["Suy sụp",.8],guilty:["Tội lỗi",.6],fervor:["Hứng khởi",1.2],invincible:["Vô Địch",1.5]};
  const MOOD_KILLS=5,MOOD_FIGHTS=3;
  const baselineMind=run=>({wins:0,losses:0,lucky:0,unlucky:0,killCount:0,killSeen:count(run?.lifeStats?.namedKills),killFights:0});
  const mind=run=>dataFor(run).mind??baselineMind(run);
  function moodOf(run){
    const m=mind(run);
    if(m.killFights>0)return (dataFor(run).route==="ma"||cultivationSide(run?.nhanVat)==="ma")?"fervor":"guilty";
    if(m.wins>=10)return "invincible";
    if(m.losses>=10||m.unlucky>=10)return "down";
    return m.lucky>=5?"excited":"normal";
  }
  function installBattleMind(tt,mod){
    const ACTION=MOD+"_tam_ly";
    let checkWasLuck=false,token=null,queued=false,activeNow=false;
    const seenKills=run=>count(run?.lifeStats?.namedKills);
    function actInput(evt){
      const run=tt.state().run;if(!run||run.ketThuc||tt.state().saveLock||tt.game.locked)return;
      const prev=moodOf(run);
      tt.game.modAction(MOD,ACTION,evt);
      const now=moodOf(tt.state().run);
      if(now!==prev)vktToast(tt.ui,"Tâm lý: "+combatMood[now][0]+" · "+Math.round(combatMood[now][1]*100)+"% sức chiến đấu.");
    }
    mod.addAction(ACTION,(ctx,evt,h)=>{
      const r=ctx.run, d=h.data()??{}, m={...(d.mind??baselineMind(r))};
      const kills=seenKills(r);
      if(evt?.kind==="fight"){
        m.killFights=Math.max(0,count(m.killFights)-1);
        m.wins=evt.result==="win"?Math.min(10,count(m.wins)+1):0;
        m.losses=evt.result==="lose"?Math.min(10,count(m.losses)+1):0;
      }
      if(evt?.kind==="roll"){
        m.lucky=evt.success&&evt.luck?Math.min(5,count(m.lucky)+1):0;
        m.unlucky=evt.success?0:Math.min(10,count(m.unlucky)+1);
      }
      if(kills>m.killSeen){
        m.killCount=count(m.killCount)+kills-m.killSeen;
        if(m.killCount>=MOOD_KILLS){m.killCount%=MOOD_KILLS;m.killFights=MOOD_FIGHTS;}
      }
      m.killSeen=kills;
      h.setData({...d,mind:m});return "khong_tick";
    });
    mod.modify("playerSheet",({value})=>{
      if(!activeNow)return value;
      const run=tt.state().run,f=combatMood[moodOf(run)][1];
      if(f===1)return value;
      const out={...value}, cap=Object.values(tt.core).find(n=>Number.isFinite(n?.HO_THE_MAX))?.HO_THE_MAX??.6;
      for(const k of ["maxHp","spellPower","bodyPower","spiritPerTurn","spiritMax","guard","speed","sense","healFactor"]){
        if(!Number.isFinite(value[k]))continue;
        out[k]=k==="maxHp"?Math.max(1,Math.round(value[k]*f)):k==="guard"?Math.min(cap,value[k]*f):value[k]*f;
      }
      return out;
    });
    tt.on("choiceMade",ev=>{
      if(typeof ev.success==="boolean")actInput({kind:"roll",success:ev.success,luck:checkWasLuck});
    });
    tt.on("combatEnd",ev=>actInput({kind:"fight",result:ev.result}));
    const schedule=()=>{
      if(queued)return;queued=true;
      queueMicrotask(()=>{
        queued=false;const r=tt.state().run;
        if(!r||r.ketThuc)return;
        const id=ascIdentity(r);
        if(token!==id||!dataFor(r).mind||mind(r).killSeen!==seenKills(r)){token=id;actInput({kind:"sync"});}
      });
    };
    const status=()=>{
      const r=tt.state().run,m=mind(r),[label,f]=combatMood[moodOf(r)];
      return `Tâm lý: ${label} · ${Math.round(f*100)}% sức chiến đấu · Thắng ${m.wins}/10 · Thua ${m.losses}/10 · May ${m.lucky}/5 · Xui ${m.unlucky}/10`;
    };
    mod.ui.addSlot("combatTop",{id:"tam_ly",mount(root){
      const update=()=>{root.textContent=status();};update();return tt.subscribe(update);
    }});
    return {status,ready(){
      activeNow=true;
      const g=tt.game,act=g.act,checks=coreWith(tt,"chanceLabel");
      if(typeof act==="function")g.act=function(fn,...rest){
        const old=checkWasLuck,r=tt.state().run;
        try{
          checkWasLuck=!!(r?.active&&checks&&normalize(g.read(ctx=>checks.chanceLabel(ctx,.5)))==="phó mặc vận may");
        }catch(_){checkWasLuck=false;}
        try{return act.call(this,fn,...rest);}finally{checkWasLuck=old;}
      };
      tt.subscribe(schedule);schedule();
    }};
  }
  // Presentation only. The native sheet, progressbar values, save and
  // arithmetic continue to use full numbers.
  function shortStatNumber(value){
    const x=Math.abs(value);
    if(!Number.isFinite(x)||x<1000)return null;
    const units=[[1e3,"k"],[1e6,"M"],[1e9,"B"]];
    let i=x>=1e9?2:x>=1e6?1:0;
    let out=Math.round(x/units[i][0]*100)/100;
    if(out>=1000&&i<2){i++;out=Math.round(x/units[i][0]*100)/100;}
    return (value<0?"−":"")+String(out).replace(".",",")+units[i][1];
  }
  const SHORT_STATS_TARGETS=[
    ".hud-thanh > .hud-phu",".linh-thach > b",".bnv-ds dd",
    ".tw-chi-so .tw-so",".plate-hp-text",".so-kh",".so-ll",".fam-stat-v",".tran-vat-du-tinh",
    "[data-vkt-short-stat]"
  ].join(",");
  function shortStatText(text){
    return text.replace(/(?<![\p{L}\p{N}.,])([+\-−]?)(\d{1,3}(?:[.\u00a0\u202f]\d{3})+(?:,\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{4,}(?:[,.]\d+)?)(?![\p{L}\p{N}.,%])/gu,(raw,sign,part)=>{
      const value=/^\d{1,3}(?:[.\u00a0\u202f]\d{3})+(?:,\d+)?$/u.test(part)
        ?Number(part.replace(/[.\u00a0\u202f]/gu,"").replace(",","."))
        :/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/u.test(part)?Number(part.replace(/,/gu,"")):Number(part.replace(",","."));
      const short=shortStatNumber(sign==="-"||sign==="−"?-value:value);
      return short?(sign==="+"?"+":"")+short:raw;
    });
  }
  function installShortStats(scope=document.getElementById("root")??document.body){
    if(!scope||!window.MutationObserver)return ()=>{};
    const nodes=new Set(), done=new WeakMap();
    let frame=0;
    function text(node){
      const value=node.data;
      if(done.get(node)===value||!/[\d]{4}|\d[.,\u00a0\u202f]\d{3}/u.test(value))return;
      const next=shortStatText(value);
      done.set(node,next);
      if(next!==value)node.data=next;
    }
    function target(el){
      if(!el?.isConnected||el.closest("input,textarea,[contenteditable=true],script,style"))return;
      if(el.matches(SHORT_STATS_TARGETS)||el.closest(SHORT_STATS_TARGETS)){
        const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        while(walker.nextNode())text(walker.currentNode);
      }else el.querySelectorAll(SHORT_STATS_TARGETS).forEach(target);
    }
    function flush(){
      frame=0;for(const el of nodes)target(el);nodes.clear();
    }
    const watch=new MutationObserver(records=>{
      for(const r of records){
        if(r.type==="characterData"){
          if(done.get(r.target)!==r.target.data&&r.target.parentElement?.closest(SHORT_STATS_TARGETS))nodes.add(r.target.parentElement);
          continue;
        }
        if(r.target.nodeType===1&&r.target.closest(SHORT_STATS_TARGETS)){nodes.add(r.target);continue;}
        for(const added of r.addedNodes)if(added.nodeType===1)nodes.add(added);
      }
      if(nodes.size&&!frame)frame=requestAnimationFrame(flush);
    });
    target(scope);
    watch.observe(scope,{subtree:true,childList:true,characterData:true});
    return ()=>{watch.disconnect();if(frame)cancelAnimationFrame(frame);};
  }
  // Upper-world ranks are still the real ranks for stories, equipment,
  // requirements and pressure. Only their numerical progression starts over.
  const UPPER_STAT_REV=1, RESET_COMBAT_STATS=["can_cot","than_phap","than_thuc"];
  const carriesLinhStats=run=>dataFor(run).arrivalRealm==="linh";
  const UPPER_PACE=[0,1,1.67,2.33,3,3.67,4.33,5,5.8,6.6,7.4,8.2,9];
  function installUpperStats(tt,mod,min,ladder){
    const rankOf=rank=>UPPER_PACE[Math.max(0,Math.min(UPPER_PACE.length-1,rank-min))];
    const combat=tt.core["balance/combat"]??coreWith(tt,"baseHp");
    const cultivate=tt.core["balance/cultivation"]??Object.values(tt.core).find(n=>Array.isArray(n?.DAN_DIEN)&&Array.isArray(n?.BINH_CANH_TIEU));
    const state=tt.core["kernel/state"]??Object.values(tt.core).find(n=>Array.isArray(n?.CHI_SO)&&n.CHI_SO.includes("tam_ma"));
    const Rng=Object.values(tt.core).find(n=>typeof n?.Rng?.fromSeed==="function")?.Rng;
    const enemyResolver=coreWith(tt,"timDich");
    const ACTION=MOD+"_can_lai_tam_gioi";
    const lerp=(a,b,f)=>a+(b-a)*f;
    const sample=(x,f)=>{
      const lo=Math.floor(x), hi=Math.ceil(x), a=f(lo), b=f(hi);
      return Number.isFinite(a)&&Number.isFinite(b)?lerp(a,b,x-lo):a;
    };
    const old=ladder.map(x=>({tuViMoiTieu:x.tuViMoiTieu,thoNguyen:x.thoNguyen,
      namXungKich:x.namXungKich,mocBeQuan:[...(x.mocBeQuan??[])]}));
    // Preserve elapsed age. Starting upper-world lifespan keeps the previous
    // first-ascension allowance; further growth stays on the Phàm scale.
    const lifeFor=rank=>old[min].thoNguyen+Math.round(sample(rankOf(rank),i=>old[i].thoNguyen))-old[0].thoNguyen;
    const startingRun=ascPeek(tt,localStorage), activate=isUpperMap(startingRun?.banDo);
    const keepLinh=carriesLinhStats(startingRun);
    if(activate){
      const values={};
      for(let rank=min;rank<min+UPPER_PACE.length;rank++){
        const at=rankOf(rank),practice=Math.max(1,at);
        const out=ladder[rank];
        out.tuViMoiTieu=Math.round(sample(practice,i=>old[i].tuViMoiTieu));
        out.namXungKich=Math.max(1,Math.round(sample(practice,i=>old[i].namXungKich)));
        out.mocBeQuan=[...old[Math.round(practice)].mocBeQuan];
        out.thoNguyen=lifeFor(rank);
        for(const [owner,key,ns] of [
          ["cultivation","DAN_DIEN",cultivate],["cultivation","LINH_LUC_CHUAN",cultivate],["combat","ENEMY_BASE_STAT",combat]
        ]){
          if(keepLinh)continue;
          const table=ns?.[key];
          if(!Array.isArray(table)||!Number.isFinite(table[0]))continue;
          const value=sample(at,i=>table[Math.min(i,table.length-1)]);
          if(Number.isFinite(value))values[owner+"."+key+"."+rank]=Math.round(value*10)/10;
        }
      }
      if(Object.keys(values).length)mod.setBalance(values);
    }
    const baseline=run=>{
      const rng=Rng?.fromSeed(run.seed+"|nv");
      return Object.fromEntries((state?.CHI_SO??["than_thuc","ngo_tinh","khi_van","than_phap","can_cot","dao_tam","tam_ma"])
        .map(k=>[k,k==="tam_ma"?0:rng?.int(5,15)??10]));
    };
    function rebase(run,first){
      const n=run.nhanVat,b=baseline(run), rank=n.canhGioi,stage=Number(n.tieuCanhGioi)||0;
      const d=dataFor(run);
      if(rank<min||d.upperStatRevision===UPPER_STAT_REV)return;
      if(carriesLinhStats(run)){
        (run.modData??={})[MOD]={...d,upperStatRevision:UPPER_STAT_REV};
        return;
      }
      // No reset of Ngộ tính, Khí vận, Đạo tâm, Tâm ma or body/root identity.
      for(const k of RESET_COMBAT_STATS){
        const ceiling=b[k]+(first?0:Math.max(0,rank-min)*4+stage);
        n.chiSo[k]=first?b[k]:Math.min(Number(n.chiSo[k])||0,ceiling);
      }
      if(!first){
        const prev=old[rank]?.tuViMoiTieu;
        const next=ladder[rank]?.tuViMoiTieu;
        if(activate&&prev>0&&next>0){
          n.tuVi=Math.max(0,Math.round((n.tuVi??0)*next/prev*1e6)/1e6);
          if(Number.isFinite(n.binhCanh))n.binhCanh=Math.max(0,n.binhCanh*next/prev);
        }
        // Do not kill an old character merely because the scale changed.
        const life=coreWith(tt,"thoNguyenToiDa")?.thoNguyenToiDa(n);
        if(activate&&Number.isFinite(life)&&life<n.tuoi+1&&old[rank]){
          const oldExtra=Math.max(0,old[rank].thoNguyen-ladder[rank].thoNguyen);
          const room=Math.max(1,Math.min(old[min-1].thoNguyen,life+oldExtra-n.tuoi));
          n.thoNguyenThem=(n.thoNguyenThem??0)+Math.ceil(n.tuoi+room-life);
        }
      }
      (run.modData??={})[MOD]={...d,upperStatRevision:UPPER_STAT_REV};
    }
    let actionCtx=null;
    const onUpper=()=>tt.phase==="ready"&&isUpperMap((actionCtx?.world??tt.game.env.world)?.id);
    const current=()=>actionCtx?.run??tt.state().run;
    const nativeAt=(fn,at,stage)=>sample(at,i=>fn(i,stage));
    function scale(value,rank,stage,at){
      if(!combat?.baseHp||!combat?.spellPower||!Number.isFinite(at)||rank===at)return value;
      const hp=combat.baseHp(rank,stage), power=combat.spellPower(rank,stage);
      if(!(hp>0&&power>0))return value;
      const hpFactor=nativeAt(combat.baseHp,at,stage)/hp,powerFactor=nativeAt(combat.spellPower,at,stage)/power;
      const speed=(combat.SPEED_PER_RANK??4)*(4*(rank-at)+(at===0&&rank!==0?stage:0));
      return {...value,maxHp:Math.max(1,Math.round(value.maxHp*hpFactor)),
        spellPower:value.spellPower*powerFactor,...Number.isFinite(value.bodyPower)?{bodyPower:value.bodyPower*powerFactor}:{},
        speed:Math.max(0,value.speed-speed)};
    }
    mod.modify("playerSheet",({value})=>{
      if(!onUpper())return value;
      const r=current(),n=r?.nhanVat;
      if(carriesLinhStats(r))return value;
      return n?.canhGioi>=min?scale(value,n.canhGioi,n.tieuCanhGioi??0,rankOf(n.canhGioi)):value;
    });
    mod.modify("enemySheet",({enemy,value})=>{
      if(!onUpper()||!enemy)return value;
      const r=current();
      if(carriesLinhStats(r))return value;
      const lookup=ctx=>enemyResolver?.timDich(ctx,enemy);
      let def;
      try{def=actionCtx?lookup(actionCtx):tt.game.read(lookup);}catch(_){}
      const npc=r?.npc?.[enemy];
      const rank=def?.canh_gioi??npc?.canhGioi,stage=def?.tieu_canh_gioi??npc?.tieuCanhGioi??0;
      if(rank>=min)return scale(value,rank,stage,rankOf(rank));
      // Reused encounters can still point at a Phàm template; they should
      // not be stronger than a whole upper-world tier on the arrival map.
      if(rank>0&&ascRank(r)>=min)return scale(value,rank,stage,Math.min(rank,rankOf(ascRank(r))+.28));
      return value;
    });
    mod.addAction(ACTION,(ctx,_arg,h)=>{
      if(isUpperMap(ctx.world.id)&&!ctx.run.tran&&!ctx.run.ketThuc)rebase(ctx.run,false);
      return "khong_tick";
    });
    return {settle:run=>rebase(run,true),ready(){
      const game=tt.game,act=game.act;
      if(typeof act==="function")game.act=function(fn,...rest){
        if(typeof fn!=="function")return act.call(this,fn,...rest);
        return act.call(this,ctx=>{
          const prior=actionCtx;actionCtx=ctx;
          try{return fn(ctx);}finally{actionCtx=prior;}
        },...rest);
      };
      if(!onUpper())return;
      let queued=false;
      const schedule=()=>{
        const s=tt.state(),r=s.run;
        if(queued||!r||r.ketThuc||r.tran||s.saveLock||game.locked||ascRank(r)<min||dataFor(r).upperStatRevision===UPPER_STAT_REV)return;
        queued=true;
        queueMicrotask(()=>{
          try{
            const s=tt.state(),r=s.run;
            if(r&&!r.ketThuc&&!r.tran&&!s.saveLock&&!game.locked&&ascRank(r)>=min&&dataFor(r).upperStatRevision!==UPPER_STAT_REV)
              game.modAction(MOD,ACTION);
          }finally{queued=false;}
        });
      };
      tt.subscribe(schedule);schedule();
    }};
  }
  function ascRelic(tt,content,id){
    const item=content.items.get(id)??content.items.get(tt.itemBase?.(id)??"");
    if(!item)return false;
    const base=content.items.get(tt.itemBase?.(id)??"");
    return Number(item.pham_cap)>=8||item.tag?.includes("nghich_thien")||Number(base?.pham_cap)>=8||
      base?.tag?.includes?.("nghich_thien");
  }
  function riteCarry(tt,r){
    const inv={}, n=r.nhanVat, content=tt.game.env.content;
    let lost=0;
    const collect=(store,clear)=>{
      const keep={};
      for(const [id,n] of Object.entries(store??{})){
        if(!(count(n)>0))continue;
        if(ascRelic(tt,content,id)){keep[id]=count(n);inv[id]=(inv[id]??0)+count(n);}
        else lost+=count(n);
      }
      if(clear)clear();
      return keep;
    };
    collect(n.tuiDo);
    collect(dataFor(r).phamGradeVault);
    for(const d of Object.values(r.noiChon??{}))if(d.chuNhan==="nguoi_choi"&&d.dongPhu?.kho)collect(d.dongPhu.kho);
    if(r.tongMon?.storage)collect(r.tongMon.storage);
    return {inv,lost};
  }
  function resetAscensionLoadout(tt,source,after){
    if(dataFor(source).sealedLoadout)return;
    const content=tt.game.env.content;
    const meridians=coreWith(tt,"taoKinhMach"), roots=coreWith(tt,"linhCanDef");
    const Rng=Object.values(tt.core).find(n=>typeof n?.Rng?.fromSeed==="function")?.Rng;
    if(!meridians||!roots||!Rng)throw Error("Chưa tạo được kinh mạch mới. Bản lưu Phàm Giới vẫn nguyên vẹn.");
    const {inv}=riteCarry(tt,source), n=structuredClone(source.nhanVat);
    const innate=content.theChat.get(n.theChat);
    if(!innate)throw Error("Không tìm thấy thể chất để tạo lại kinh mạch.");
    n.kinhMach=meridians.taoKinhMach(innate,n.linhCan,Rng.fromSeed(source.seed+"|phi-thang|kinh-mach"),roots.linhCanDef(content,n.linhCan.pham));
    if(!Array.isArray(n.kinhMach?.trangThai)||!Array.isArray(n.kinhMach?.manh))throw Error("Lưới kinh mạch mới chưa hợp lệ.");
    n.tuiDo=inv;if(!n.natal&&dataFor(source).phamGradeNatal)n.natal=structuredClone(dataFor(source).phamGradeNatal);
    delete after.modData[MOD].phamGradeVault;delete after.modData[MOD].phamGradeNatal;n.linhThach=0;n.trangBi={};
    n.petSlot=null;n.familiarSlots=[];n.familiars=[];n.rituals=[];
    for(const k of ["phuongTien","phuongTienItem","oTuiThem","coCongPhap","khongGian","linhDuoc","tranBeQuan"])delete n[k];
    const bought=boughtBagSlots(source);if(bought>0)n.oTuiThem=bought;
    after.nhanVat=n;after.noiChon=structuredClone(source.noiChon??{});
    for(const d of Object.values(after.noiChon))if(d.chuNhan==="nguoi_choi"&&d.dongPhu){
      delete d.dongPhu.kho;delete d.dongPhu.truyenTong;delete d.dongPhu.linhDien;
    }
    if(after.tongMon?.storage){after.tongMon={...after.tongMon};delete after.tongMon.storage;}
    after.flags={...source.flags};delete after.flags.co_cong_phap;
    after.modData[MOD].sealedLoadout=true;
  }
  // A first ascent settles a new world without rebirthing the character.
  // Keep the run identity (including the test backup), not Phàm-world slots
  // or institutions that could be reused by the main map's matching IDs.
  function resetUpperWorld(tt,source,after,arrival){
    const d=after.modData[MOD];
    if(d.freshUpperSettlement)return;
    const content=tt.game.env.content;
    const Rng=Object.values(tt.core).find(n=>typeof n?.Rng?.fromSeed==="function")?.Rng;
    const worldVariables=Object.values(tt.core).find(n=>typeof n?.__modPrivate?.bienKhoiDau==="function")?.__modPrivate?.bienKhoiDau;
    if(!Rng||!content.bienTheGioi)throw Error("Chưa khởi tạo được Tam Giới. Bản lưu Phàm Giới vẫn nguyên vẹn.");
    const worldSeed=source.seed+"|tam-gioi";
    const rngOfVariables=Rng.fromSeed(worldSeed+"|bien");
    const variables=worldVariables?.(content,worldSeed)??Object.fromEntries([...content.bienTheGioi.values()]
      .filter(v=>v.khoi_dau!==undefined).map(v=>[v.id.slice(5),Array.isArray(v.khoi_dau)?
        Math.round(rngOfVariables.range(v.khoi_dau[0],v.khoi_dau[1])*10)/10:v.khoi_dau]));
    const kept=new Set([
      "version","seed","rng","difficulty","noGateFees","contentEra","banDo","kiep","nam","namBatDau","nhanVat",
      "mods","modData","itemVariants","lifeStats","bienNien","ngauNhien","fromCode","hunterCleanup","rootTemperFix"
    ]);
    for(const key of Object.keys(after))if(!kept.has(key))delete after[key];
    after.rng=Rng.fromSeed(worldSeed+"|the-gioi").state;
    after.rngKeys={};after.nhipCuoi=source.nam;
    after.xuatPhat=arrival.id;after.viTri=arrival.id;
    after.daKhamPha=[arrival.id];after.vungDaMo=[[arrival.x,arrival.y,NEAR_FOG]];
    after.nodes={};after.noiChon={};after.npc={};
    after.seeds=[];after.chains={};after.history={};after.flags={};after.log=[];
    after.theGioi={namCuoi:source.nam,bien:variables,lich:{},dangDien:[]};
    after.nhanVat.congHien=0;
    delete after.nhanVat.donPhuong;
    delete after.nhanVat.dangLuyen;
    delete d.guardWhorls;delete d.qiWhorls;
    d.freshUpperSettlement=true;
  }
  const ITEM_REALM_STYLE={
    tien:{
      ranks:["Sơ Tiên","Chân Tiên","Địa Tiên","Thiên Tiên","Kim Tiên","Thái Ất Kim Tiên","Đại La Kim Tiên","Chuẩn Thánh","Thánh Nhân","Đại Đạo"],
      dan:["Ngự Thiên","Tử Tiêu","Thanh Hư","Vân Hoa","Thái Vi","Hạo Thiên"],
      art:["Huyền Tiên","Vân Tiêu","Thái Hư","Thiên Hà","Lăng Tiêu","Thái Vi"],
      gear:["Thiên Cương","Nguyệt Hoa","Cửu Tiêu","Tinh Vân","Thiên Quang","Ngọc Hư"],
      ward:["Thiên Lôi","Vân Tiêu","Cửu Cung","Thái Vi","Huyền Quang","Tiên Thiên"],
      goods:["Thiên Hà","Tử Phủ","Ngọc Khuyết","Vân Đình","Tinh Uyên","Ngọc Hư"],
      gate:["Phá Thiên Đan","Ngưng Tiên Đan","Dưỡng Tiên Thai Đan"],
      motifs:["Vân","Thiên","Tiên","Tinh","Ngọc","Hạo"],
    },
    ma:{
      ranks:["U Ma","Nhân Ma","Ma Tướng","Ma Quân","Ma Soái","Ma Vương","Ma Đế","Ma Thần","Ma Tổ","Ma Đạo Tổ Quân"],
      dan:["Huyết Uyên","Xích La","U Liên","Hắc Viêm","Huyết Nguyệt","Vạn Nghiệp"],
      art:["Vạn Ma","Hắc Diệu","Ma La","Cửu U","Huyết Hải","Luân Táng"],
      gear:["Luyện Ngục","U La","Xích Uyên","Hắc Tinh","Táng Hồn","Phệ Nhật"],
      ward:["U Minh","Huyết Ấn","Vô Gian","Hắc Ngục","Âm La","Xích Luyện"],
      goods:["Vực Sâu","Cửu U","Hắc Liên","Ma Uyên","Huyết Sa","Xích Nguyệt"],
      gate:["Phá Huyết Đan","Ngưng Ma Đan","Dưỡng Ma Thai Đan"],
      motifs:["U","Hắc","Ma","Huyết","Xích","Ám"],
    },
    linh:{
      ranks:["Sơ Linh","Chân Linh","Địa Linh","Thiên Linh","Kim Linh","Linh Quân","Linh Vương","Linh Đế","Linh Thánh","Đại Đạo"],
      dan:["Vạn Linh","Thanh Vi","Thái Sơ","Thanh Liên","Mộc Nguyệt","Ngân Tuyền"],
      art:["Thái Sơ","Nguyên Sinh","Huyền Linh","Mộc Hải","Tụ Sinh","Thanh Huyền"],
      gear:["Linh Tuyền","Thanh Mộc","Bích Lạc","Tịnh Nguyệt","Thiên Diệp","Ngân Hà"],
      ward:["Huyền Linh","Vân Mộc","Tinh La","Mộc Diệp","Bích Nguyệt","Thanh Liên"],
      goods:["Thanh Huyền","Ngưng Sương","Bích Hải","Linh Sơn","Vạn Diệp","Tinh Mộc"],
      gate:["Khai Linh Đan","Ngưng Linh Đan","Dưỡng Linh Thai Đan"],
      motifs:["Linh","Thanh","Bích","Mộc","Nguyệt","Tuyền"],
    }
  };
  const OLD_REALM_TERMS=[
    ["phàm nhân",0],["người phàm",0],["phàm giới",-1],["luyện khí",1],["trúc cơ",2],
    ["kết đan",3],["kim đan",3],["kết kim đan",3],["nguyên anh",4],["hóa thần",5],["hoá thần",5],["hóa phần",5],["hoá phần",5],
    ["luyện hư",6],["hợp thể",7],["đại thừa",8],["độ kiếp kỳ",9],["độ kiếp kì",9]
  ];
  const realmGlossary=new Map(OLD_REALM_TERMS);
  const escapeName=t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  function wholeNames(keys){
    return keys.length?new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${keys.sort((a,b)=>b.length-a.length).map(escapeName).join("|")})(?![\\p{L}\\p{M}\\p{N}])`,"giu"):null;
  }
  const oldRealmPattern=wholeNames(OLD_REALM_TERMS.map(([term])=>term));
  const translateRealmText=(text,style)=>typeof text==="string"?text.normalize("NFC").replace(oldRealmPattern,term=>{
    const rank=realmGlossary.get(normalize(term));
    return rank===-1?"hạ giới":style.ranks[rank]??term;
  }):text;
  const nameHash=id=>{
    let h=2166136261;for (const c of id)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;
  };
  const relTypes={
    dan_duoc:["dan","Đan",["đan","cao","dược","lộ","trà"]],
    linh_duoc:["goods","Linh Dược",["quả","sâm","thảo","chi","liên","diệp","hoa","đằng","trúc","mộc","chi dịch","lộ","nhụy"]],
    phu_luc:["ward","Phù",["phù","lệnh","phù lục"]],
    tran_ban:["ward","Trận Bàn",["trận bàn","trận","bàn"]],
    tran_van:["ward","Trận Văn",["trận văn","văn","ấn"]],
    phuong_tien:["gear","Độn Khí",["chu","Sí","luân","điệp","ngoa","toa","kiệu","kiếm","vũ"]],
    tru_vat:["gear","Bảo Nang",["giới","đại","nang","hạp"]],
    yeu_tai:["goods","Yêu Tài",["nha","nanh","giác","lân","bì","cốt","nhãn","huyết","lệ","tủy","đan","trảo","tâm"]],
    nguyen_lieu:["goods","Linh Tài",["thạch","thiết","kim","mộc","tinh","ngọc","sa","tinh thạch","dịch","ti","đồng","da","tủy","phấn","khoáng"]],
    trung_thu:["goods","Linh Chủng",["trứng","noãn","chủng","kén"]],
    dung_cu:["gear","Linh Cụ",["lô","đỉnh","lò","bút","đài","kìm","búa","châm","chảo","nồi","bàn"]],
    di_hoa:["dan","Dị Hỏa",["diễm","hỏa","hoả","viêm"]],
    dac_san:["goods","Linh Vật",["trà","tửu","lộ","mễ","quả","hoa","sâm"]],
    lenh_bai:["ward","Thiên Bài",["lệnh","lệnh bài","bài","thông hành"]],
    khac:["goods","Cổ Vật",["nhẫn","ấn","châu","ngọc","bài","hạp","bình","khuyên","đồ"]],
  };
  const techniqueForms=["Chân Kinh","Huyền Quyết","Đạo Điển","Pháp Lục","Bí Pháp","Điển Chương"];
  const weaponForms=["hồ lô","chuông","phiên","phướn","đỉnh","kiếm","đao","thương","bổng","côn","luân","gương","kính","xích","trảo","châm","tháp","ấn","châu","đàn","hoàn","giáp","trượng","bát","cung","phủ","lệnh","quạt","mâu","trạc","trâm","hoàn","tiêu","nỏ","roi","cờ"];
  const suffixTitle=word=>word.split(" ").map(t=>t?t.charAt(0).toLocaleUpperCase("vi")+t.slice(1):t).join(" ");
  const thaiMedicines={
    boi_anh_dan:["Bồi Tiên Thai Đan","Bồi Ma Thai Đan","Bồi Linh Thai Đan"],
    huyen_anh_dan:["Huyền Thai Tiên Đan","Huyết Thai Ma Đan","Huyền Phách Linh Đan"],
    uan_anh_lien:["Uẩn Tiên Liên","Uẩn Ma Liên","Tụ Phách Linh Liên"],
    duong_than_dan:["Ôn Dưỡng Tiên Hồn Đan","Tàng Ma Hồn Đan","Dưỡng Linh Phách Đan"],
    uan_than_dang:["Tụ Tiên Hồn Đăng","Tàng Huyết Hồn Đăng","Dẫn Linh Hồn Đăng"],
    hoi_xuan_dan:["Ngọc Sinh Đan","Huyết Sinh Đan","Thanh Sinh Đan"],
    tu_khi_dan:["Dẫn Tiên Tức Đan","Nạp U Tức Đan","Tụ Linh Tức Đan"],
    ngung_khi_dan:["Tàng Thiên Tức Đan","Tàng Ma Tức Đan","Tàng Linh Tức Đan"],
    cuu_chuyen_kim_dan:["Cửu Chuyển Thiên Tâm Đan","Cửu Chuyển Huyết Tâm Đan","Cửu Chuyển Linh Tâm Đan"],
    due_kim_dan:["Duệ Tinh Đan","Liệt Cương Huyết Đan","Duệ Ngân Đan"],
    tu_kim_dan_lo:["Tử Tinh Thiên Lô","Xích Kim Ma Đỉnh","Tử Ngọc Linh Lô"],
  };
  const presentations=["ten","mo_ta","goi_y","xuat_xu"];
  function itemTextOnly(item){
    const fields={};for(const f of presentations)if(Object.hasOwn(item,f))fields[f]=item[f];
    if(item.chieu&&typeof item.chieu.ten==="string")fields.skillTitle=item.chieu.ten;
    return fields;
  }
  function stripForm(text, forms){
    for(const word of [...forms].sort((a,b)=>b.length-a.length)){
      const tail=new RegExp(`^(.+?)\\s+${escapeName(word)}$`,"iu").exec(text);
      if(tail)return [tail[1],suffixTitle(word)];
      const head=new RegExp(`^${escapeName(word)}\\s+(.+)$`,"iu").exec(text);
      if(head)return [head[1],suffixTitle(word)];
    }
    return [text,null];
  }
  function forgeItemTitle(item, base, side){
    const style=ITEM_REALM_STYLE[side],key=String(item.id).replace(/^item\./,""),h=nameHash(item.id),loai=item.loai;
    const special=thaiMedicines[key]?.[["tien","ma","linh"].indexOf(side)];
    if(special)return special;
    const gate=["truc_co_dan","ket_kim_dan","duong_anh_dan"].indexOf(key);
    if(gate>=0)return style.gate[gate];
    const raw=translateRealmText(base.ten??key,style);
    if(loai==="cong_phap"){
      const [core]=stripForm(raw,["công pháp","tâm pháp","quyết","kinh","chân kinh","cổ kinh","chân giải","cổ pháp","thần công","lục","pháp","điển","thiên","chú","mật điển","tập","thư","phổ","quyển"]);
      const tag=style.art[h%6],newTerm=techniqueForms[(h>>>4)%techniqueForms.length];
      return `${tag} ${core} ${newTerm}`;
    }
    if(loai==="phap_khi"){
      const [core,form]=stripForm(raw,weaponForms);
      const title=style.gear[h%6];
      return `${title} ${core} ${form??"Bảo Khí"}`;
    }
    const [family,fallback,forms]=relTypes[loai]??["goods","Bảo Vật",["vật","đồ","linh vật"]];
    const [core,form]=stripForm(raw,forms);
    const title=style[family][(h>>>4)%6];
    return `${core} ${title} ${form??fallback}`;
  }
  function itemRealmLabelLayer(root,styleNow){
    if(!root||typeof MutationObserver!=="function")return ()=>{};
    // Several native tooltip sections render their tier strings outside
    // the itemTooltip modifier. Limit this fallback to item UI.
    const recorded=new WeakMap();
    const excludes="script, style, textarea, input, select, code, pre, [contenteditable='true']";
    const itemUi=".bnv-tt,.ui-the-vat,.ui-recipe,.bnv-vat";
    const clean=node=>{
      const style=styleNow(); if(!node.parentElement||node.parentElement.closest(excludes)||!node.parentElement.closest(itemUi))return;
      const prev=recorded.get(node),raw=prev&&node.nodeValue===prev.display?prev.raw:node.nodeValue;
      const display=style?translateRealmText(raw,style):raw;
      if(display!==node.nodeValue){recorded.set(node,{raw,display});node.nodeValue=display;}
    };
    const sweep=node=>{
      if(node.nodeType===3){clean(node);return;}
      if(node.nodeType!==1||node.matches(excludes))return;
      const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      let text;while((text=walker.nextNode()))clean(text);
    };
    const wait=new Set();let queued=false;
    const ob=new MutationObserver(records=>{
      if(!styleNow())return;
      for(const r of records){
        if(r.type==="characterData")wait.add(r.target);
        else for(const child of r.addedNodes)wait.add(child);
      }
      if(!queued&&wait.size){queued=true;requestAnimationFrame(()=>{
        queued=false;for(const n of wait)if(n.isConnected)sweep(n);wait.clear();
      });}
    });
    ob.observe(root,{childList:true,subtree:true,characterData:true});
    return ()=>requestAnimationFrame(()=>sweep(root));
  }
  // A parallel item catalog: keep stable native IDs and references; change definitions only in the upper world.
  function upperItemRank(rank,min,ladder){
    if(!Number.isInteger(rank)||rank<0||rank>=min)return rank;
    return Math.min(min+rank,ladder.length-1);
  }
  function upperItemTitleRank(rank,side,min,ladder){
    return side==="ma"?(MA[rank-min]??ladder[rank]?.ten):ladder[rank]?.ten;
  }
  function upperItemEffects(row,side,min,ladder,exempt=false){
    if(exempt)return {row,notes:[]};
    const lift=rank=>upperItemRank(rank,min,ladder);
    const title=rank=>upperItemTitleRank(rank,side,min,ladder);
    const notes=[],out={...row},rank=Number.isInteger(row.canh_gioi)&&row.canh_gioi>=0?row.canh_gioi:null;
    const grade=Math.max(1,Math.min(8,Number(row.pham_cap)||1));
    const tier=Math.max(0,Math.min(12,(rank??grade-1)>=min?(rank??grade-1)-min:(rank??grade-1)));
    const bold=side==="ma"?.10:side==="tien"?.08:.06;
    const force=1.12+tier*.02+bold, nurture=1.15+tier*.015+(side==="linh"?.10:side==="tien"?.05:0);
    const rounded=x=>Math.round(x*10000)/10000;
    const boost=(x,m,cap=Infinity)=>Number.isFinite(x)&&x>0&&x<cap?Math.min(cap,rounded(x*m)):x;
    const percent=x=>String(Math.round(x*10000)/100).replace(".",",")+"%";
    const combatKeys=new Set(["uy","hoi","controlChance","chance","ratio","amount","flat","heal","damage","power","hpRatio","ceilRatio","perStack"]);
    const effectKeys=new Set(["khi_huyet","hoi_mau","linh_luc","tu_vi","tu_luyen","khang_doc","giai_doc","sat_thuong","hoi","uy","amount","ratio","flat","heal","damage","power","toc_do"]);
    function effectTree(x,m,keys,selected=false){
      if(Array.isArray(x))return x.map(v=>effectTree(v,m,keys,selected));
      if(x===null||typeof x!=="object")return selected?boost(x,m):x;
      const changed={...x};
      for(const [k,v] of Object.entries(x)){
        if(k==="canh_gioi"){changed[k]=lift(v);continue;}
        if(["ten","id","tag","gia","tieu_canh_gioi","nam","cost","phi","turns","maxStacks","stacks"].includes(k))continue;
        if(typeof v==="object"&&v!==null)changed[k]=effectTree(v,m,keys,keys.has(k));
        else if(keys.has(k)){
          if(k==="ratio"&&Number.isFinite(v)&&v>1)changed[k]=1+boost(v-1,m);
          else changed[k]=boost(v,m,(/chance/i.test(k)||/Ratio$/.test(k))?1:Infinity);
        }
      }
      return changed;
    }
    if(rank!==null){
      out.canh_gioi=lift(rank);
      if(title(out.canh_gioi))notes.push("Yêu cầu: "+title(out.canh_gioi)+".");
    }
    if(row.dot_pha&&typeof row.dot_pha==="object"){
      const v=row.dot_pha,target=lift(v.canh_gioi),ti_le=boost(v.ti_le,nurture,.25);
      out.dot_pha={...v,canh_gioi:target,ti_le};
      if(title(target)&&Number.isFinite(ti_le))notes.push("Xung kích "+title(target)+": +"+percent(ti_le)+" tỉ lệ đột phá.");
    }
    if(row.tu_luyen&&typeof row.tu_luyen==="object"){
      const v=row.tu_luyen,target=lift(v.canh_gioi),toc_do=boost(v.toc_do,nurture,1);
      out.tu_luyen={...v,canh_gioi:target,toc_do};
      if(Number.isFinite(toc_do))notes.push("Bế quan"+(title(target)?" ở "+title(target):"")+": +"+percent(toc_do)+" tốc độ tu luyện"+(v.nam?" trong "+v.nam+" năm":"")+".");
    }
    if(row.luyen_hoa&&typeof row.luyen_hoa==="object"){
      const v=row.luyen_hoa,target=lift(v.canh_gioi),nam=Number.isFinite(v.nam)&&v.nam>0?Math.max(1,Math.round(v.nam/nurture)):v.nam;
      out.luyen_hoa={...v,canh_gioi:target,nam};
      if(title(target))notes.push("Luyện hóa ở "+title(target)+(Number.isFinite(nam)?", "+nam+" năm":"")+".");
    }
    if(Array.isArray(row.dung)&&row.dung.length){
      out.dung=effectTree(row.dung,nurture,effectKeys);
      if(JSON.stringify(out.dung)!==JSON.stringify(row.dung))notes.push("Hiệu lực khi dùng đã được điều chỉnh cho thượng giới.");
    }
    if(row.chieu&&typeof row.chieu==="object")out.chieu=effectTree(row.chieu,force,combatKeys);
    if(row.tran&&typeof row.tran==="object")out.tran=effectTree(row.tran,force,combatKeys);
    if(["cong_phap","phap_khi","phu_luc","tran_ban","tran_van"].includes(row.loai)){
      if(Number.isFinite(row.linh_luc))out.linh_luc=boost(row.linh_luc,nurture);
      if(row.bi_dong&&typeof row.bi_dong==="object"){
        const passive=x=>Array.isArray(x)?x.map(passive):x&&typeof x==="object"?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,["nam","phi","turns","canh_gioi","tieu_canh_gioi","maxStacks","stacks"].includes(k)?v:passive(v)])):boost(x,nurture);
        out.bi_dong=passive(row.bi_dong);
      }
      if(out.linh_luc!==row.linh_luc||row.bi_dong||row.chieu||row.tran)notes.push("Công lực và hiệu ứng chiến đấu đã được điều chỉnh cho thượng giới.");
    }
    return {row:out,notes};
  }
  // Item rework is separate from loot odds and world progression. Keep off for the stability release.
  const VKT_ENABLE_ITEM_REWORK=false;
  const VKT_LATE_PILLS=[
    ["item.dinh_nhan_dan",0,false,3,"Hư Linh Phá Cảnh Đan",.055],
    ["item.hoi_nhan_dan",0,true,3,"Hư Linh Tụ Nguyên Đan",.32],
    ["item.trang_dam_dan",1,false,4,"Hợp Thể Quy Nhất Đan",.05],
    ["item.tuy_ha_dan",1,true,4,"Hợp Mạch Dưỡng Nguyên Đan",.40],
    ["item.due_kim_dan",2,false,4,"Đại Thừa Huyền Quan Đan",.045],
    ["item.thuong_long_dan",2,true,4,"Đại Thừa Tụ Đạo Đan",.48],
    ["item.hoa_long_dan",3,false,5,"Thiên Lôi Vượt Kiếp Đan",.04],
    ["item.kim_o_dan",3,true,5,"Kim Ô Dưỡng Kiếp Đan",.58]
  ];
  const VKT_LATE_PILL_INDEX=new Map(VKT_LATE_PILLS.map(row=>[row[0],row]));
  const VKT_GRADE_REALM=[0,0,0,1,2,3,4,5];
  function mortalPillProgression(row){
    return !!(row?.dot_pha||row?.tu_luyen||row?.dung?.some(e=>e&&
      ["tu_luyen","tu_vi","pha_binh_canh","heal_breakthrough_scar","duong_pham"].some(k=>Object.hasOwn(e,k))));
  }
  function mortalPillRules(row,min,ladder,hoa){
    if(!VKT_ENABLE_ITEM_REWORK||row?.loai!=="dan_duoc")return row;
    const spec=VKT_LATE_PILL_INDEX.get(row.id);
    if(spec&&!mortalPillProgression(row)){
      const [,offset,speed,grade,title,power]=spec,target=min-4+offset,realm=ladder[target]?.ten;
      if(!realm)return row;
      const years=10+offset*3;
      const v={...row,ten:title,pham_cap:grade,canh_gioi:target-1,mo_ta:speed?
        "Dùng ở "+ladder[target-1].ten+" để chuẩn bị lên "+realm+". Tốc độ bế quan +"+Math.round(power*100)+"% trong "+years+" năm.":
        "Hỗ trợ xung kích "+realm+": +"+Math.round(power*1000)/10+" điểm phần trăm tỉ lệ đột phá."};
      for(const k of ["dung","tran","goi_y","bo_qua_duoc_khang"])delete v[k];
      if(speed)v.tu_luyen={canh_gioi:target-1,toc_do:power,nam:years};
      else v.dot_pha={canh_gioi:target,ti_le:power};
      return v;
    }
    const grade=row.pham_cap,target=Math.max(row.canh_gioi??VKT_GRADE_REALM[grade]??hoa+1,
      row.tu_luyen?.canh_gioi??0,row.dot_pha?.canh_gioi??0,row.dot_pha?.canh_gioi_toi_da??0);
    if(!Number.isInteger(grade)||grade<=1||grade>=8||target>hoa)return row;
    const out={...row,pham_cap:Math.max(1,grade-2)};
    // Expanding the native pill span for post-Hóa-Thần pills must not
    // give an unbound base-game breakthrough pill an unintended new target.
    const aid=row.dot_pha;
    if(aid?.ti_le!==undefined&&aid.canh_gioi===undefined)
      out.dot_pha={...aid,canh_gioi_toi_da:Math.min(aid.canh_gioi_toi_da??Infinity,(VKT_GRADE_REALM[grade]??0)+2)};
    return out;
  }
  function configureLatePillBalance(tt,mod){
    if(!VKT_ENABLE_ITEM_REWORK)return;
    const key="breakthrough.BREAKTHROUGH_PILL_REALM_SPAN";
    const keys=coreWith(tt,"listBalanceKeys")?.listBalanceKeys?.();
    if(Array.isArray(keys)&&keys.some(row=>row.key===key))mod.setBalance({[key]:6});
  }
  const VKT_RETREAT_KEY="retreatStreakV1";
  function mortalRetreatLimit(rank,hoa,gate,upper){
    if(upper||!Number.isInteger(rank)||rank<0||rank>gate)return 0;
    return rank<3?200:rank<=hoa?500:1000;
  }
  function mortalRetreatElapsed(run,record,at=run?.nam){
    return record?.life===ascIdentity(run)&&Number.isFinite(record.start)&&Number.isFinite(record.end)&&
      Math.abs(at-record.end)<=.00001&&at>=record.start?at-record.start:0;
  }
  function mortalRetreatStep(run,prev,years,limit,training){
    if(!training||!limit)return {next:null};
    const end=run.nam,start=end-years,elapsed=mortalRetreatElapsed(run,prev,start);
    const next={life:ascIdentity(run),start:elapsed>0?prev.start:start,end,warned:elapsed>0&&!!prev?.warned};
    const total=end-next.start;
    if(!next.warned&&total>=limit*.9-1e-6){next.warned=true;return {next,warn:true};}
    return {next,death:total>=limit-1e-6};
  }
  function installMortalRetreatLimit(tt,mod,gate,ladder){
    const hoa=ladder.findIndex(x=>x.id==="hoa_than"), time=Object.values(tt.core).find(x=>Array.isArray(x?.moiThoiGian)&&typeof x.endRun==="function");
    const limitFor=(r,w)=>mortalRetreatLimit(ascRank(r),hoa,gate,isUpperMap(r?.banDo??w?.id));
    const last=r=>dataFor(r)[VKT_RETREAT_KEY];
    const line=n=>"Cảnh báo: Bế quan liên tục đủ "+n+" năm sẽ tẩu hỏa nhập ma và mất mạng. Xuất quan và dành thời gian làm việc khác để ngắt chuỗi.";
    if(!time){mod.log("Không tìm thấy bộ đếm thời gian bế quan của game.");return ()=>{};}
    const fx=coreWith(tt,"applyEffects");
    function log(ctx,message){
      if(typeof fx?.applyEffects==="function")fx.applyEffects([{log:message}],ctx);
      else if(Array.isArray(ctx.run.log))ctx.run.log.push({nam:ctx.run.nam,text:message});
    }
    time.moiThoiGian.push((ctx,years)=>{
      const r=ctx.run;
      if(!r||ctx.readOnly||r.ketThuc||!Number.isFinite(years)||years<=0)return;
      const limit=limitFor(r,ctx.world),prev=last(r);
      // Ordinary retreat always gives the native clock a per-chunk halt callback.
      // Short instruction/lecture events use tuLuyen too, but have no such callback.
      const result=mortalRetreatStep(r,prev,years,limit,ctx.tuLuyen===true&&typeof ctx.haltTime==="function");
      if(result.next||prev){
        const next={...dataFor(r)};
        if(result.next)next[VKT_RETREAT_KEY]=result.next;else delete next[VKT_RETREAT_KEY];
        (r.modData??={})[MOD]=next;
      }
      if(result.warn){
        log(ctx,"Kinh mạch đã quá tải. "+line(limit)+" Đợt bế quan này tự dừng để ngươi kịp xuất quan.");
        ctx.haltTime=()=>true;
      }else if(result.death){
        log(ctx,"Bế quan liền "+limit+" năm, linh lực nghịch chuyển: tẩu hỏa nhập ma.");
        time.endRun(ctx,"tu_vong","Tẩu hỏa nhập ma vì bế quan quá lâu");
      }
    });
    return ()=>{
      let prevWarn=null,queued=false;
      tt.on("timePass",()=>{
        const r=tt.state().run,d=last(r);
        if(!d?.warned||r?.ketThuc)return;
        const key=d.life+"|"+d.start;
        if(key===prevWarn)return;
        prevWarn=key;
        vktToast(tt.ui,"Kinh mạch quá tải! Đợt bế quan đã dừng. Hãy ra ngoài trước khi bế quan tiếp.");
      });
      if(typeof document==="undefined")return;
      const render=()=>{
        queued=false;
        const r=tt.state().run,n=limitFor(r,tt.game.env.world);
        for(const panel of document.querySelectorAll('[role="dialog"][aria-label="Bế quan"] .hud-popup-than')){
          let note=panel.querySelector("[data-vkt-retreat-limit]");
          if(!n){note?.remove();continue;}
          if(!note){
            note=panel.ownerDocument.createElement("p");
            note.dataset.vktRetreatLimit="true";note.className="chu-do";
            note.setAttribute("role","note");
            const title=panel.querySelector("h1");if(title)title.after(note);else panel.prepend(note);
          }
          const spent=Math.floor(mortalRetreatElapsed(r,last(r)));
          const text=line(n)+(spent>0?" Đã ngồi liên tục "+spent+"/"+n+" năm.":"");
          if(note.textContent!==text)note.textContent=text;
        }
      };
      const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(render);}};
      const obs=new MutationObserver(schedule);obs.observe(document.body,{childList:true,subtree:true});
      tt.subscribe(schedule);schedule();
    };
  }
  function installUpperItemNames(tt,mod,min,ladder,namesOnly=false){
    const hoa=ladder.findIndex(x=>x.id==="hoa_than");
    const originals=new Map(),recipesBase=new Map();
    let seenItems=null,seenRecipes=null;
    const fixed=id=>[HEAVEN_GIFT,HH_MONEY,HH_SHARD].includes(id)||quynhItems.has(id);
    let refreshSpeech=()=>{};
    let sideBefore=null,seenSize=-1,armed=false,catalog=null;
    const current=()=>{
      if(!armed)return null;
      const r=tt.state().run,w=tt.game.env.world;
      return r&&!r.ketThuc&&ascRank(r)>=min&&isUpperMap(w?.id)?realmZone(w,r.viTri)??cultivationSide(r.nhanVat):null;
    };
    const reset=(row,original)=>{
      const info={...row};
      for(const k of presentations){if(Object.hasOwn(original,k))info[k]=original[k];else delete info[k];}
      if(row.chieu&&Object.hasOwn(original,"skillTitle"))info.chieu={...row.chieu,ten:original.skillTitle};
      return info;
    };
    const recipeName=(row,names,s)=>names.get(row.ra)?(row.nghe==="luyen_dan"?"Đan phổ · ":row.nghe==="che_phu"?"Phù phổ · ":"Bí phổ · ")+names.get(row.ra):translateRealmText(row.ten,s);
    function compile(items,recipes,side){
      const style={...ITEM_REALM_STYLE[side],ranks:ITEM_REALM_STYLE[side].ranks.map((n,r)=>upperItemTitleRank(upperItemRank(r,min,ladder),side,min,ladder)??n)},names=new Map(),byText=new Map(),ambig=new Set(),used=new Set();
      for(const [id,item] of items){
        if(item.loai==="don_phuong"||fixed(id))continue;
        const base=originals.get(id);if(!base?.ten)continue;
        let name=forgeItemTitle(item,base,side);
        if(used.has(normalize(name)))name+=` · ${style.motifs[(nameHash(id)>>>3)%6]} Ấn ${(nameHash(id)%997)+1}`;
        names.set(id,name);used.add(normalize(name));
      }
      for(const [id,item] of items)if(item.loai==="don_phuong"){
        const base=originals.get(id);if(!base?.ten)continue;
        const dp=recipes.get(item.day);
        let name=dp?recipeName(dp,names,style):null;
        if(!name||!names.has(dp?.ra)){
          const core=stripForm(translateRealmText(base.ten,style),["đan phương","đan phổ","bí phổ","cổ phổ","đồ phổ","phù phổ","pháp phổ"])[0];
          name=`${style.ward[nameHash(id)%6]} ${core} Bí Phổ`;
        }
        if(used.has(normalize(name)))name+=` · ${style.motifs[(nameHash(id)>>>3)%6]} Ấn ${(nameHash(id)%997)+1}`;
        names.set(id,name);used.add(normalize(name));
      }
      for(const [id,def] of originals){
        const k=normalize(def.ten);
        if(k.length<7||!names.has(id))continue;
        if(byText.has(k)&&byText.get(k)!==names.get(id)){ambig.add(k);continue;}
        byText.set(k,names.get(id));
      }
      for(const k of ambig)byText.delete(k);
      return {style,names,byText,pattern:wholeNames([...byText.keys()])};
    }
    function renameText(text,c){
      if(typeof text!=="string")return text;
      const plain=text.normalize("NFC");
      if(!c?.pattern)return translateRealmText(plain,c.style);
      // Translate fresh source only: aliases inserted by the first pass
      // already contain no Phàm tier terms, so there is no chain renaming.
      return translateRealmText(plain.replace(c.pattern,key=>c.byText.get(normalize(key))??key),c.style);
    }
    const update=()=>{
      const side=current(),items=tt.game.env.content.items,recipes=tt.game.env.content.donPhuong;
      const same=side===sideBefore, nextCatalog=seenItems!==items||seenRecipes!==recipes;
      if(nextCatalog){originals.clear();recipesBase.clear();seenItems=items;seenRecipes=recipes;}
      if(!nextCatalog&&same&&seenSize===items.size)return;
      sideBefore=side;seenSize=items.size;
      for(const [id,item] of items)if(!originals.has(id)&&item?.ten){
        const baseId=tt.itemBase?.(id),variant=baseId&&baseId!==id&&originals.has(baseId);
        originals.set(id,variant?reset(item,itemTextOnly(originals.get(baseId))):item);
      }
      for(const [id,row] of recipes)if(!recipesBase.has(id))recipesBase.set(id,row);
      catalog=side?compile(items,recipes,side):null;
      const style=catalog?.style;

      const linkedByRecipe=new Map(), projectedPills=new Map();
      if(!catalog&&!namesOnly)for(const [id,row] of originals){
        const updated=mortalPillRules(row,min,ladder,hoa);
        if(updated!==row)projectedPills.set(id,updated);
      }
      for(const [id,item] of Map.prototype.entries.call(items)){
        const source=originals.get(id);if(!source)continue;
        const projected=catalog&&!namesOnly?upperItemEffects(source,side,min,ladder,fixed(id)):{row:projectedPills.get(id)??source,notes:[]};
        if(!catalog&&source.loai==="don_phuong"&&source.day){
          const oldRecipe=recipesBase.get(source.day),made=projectedPills.get(oldRecipe?.ra);
          if(made){
            projected.row={...source,pham_cap:made.pham_cap};
            if(VKT_LATE_PILL_INDEX.has(made.id))Object.assign(projected.row,{ten:"Đan phương · "+made.ten,mo_ta:"Bí phương luyện "+made.ten+".",canh_gioi:made.canh_gioi});
          }
        }
        const info=projected.row===source&&catalog&&!fixed(id)?{...source}:projected.row;
        if(catalog&&!fixed(id)){
          info.ten=catalog.names.get(id)??translateRealmText(source.ten,style);
          for(const k of presentations)if(k!=="ten"&&typeof source[k]==="string")info[k]=renameText(source[k],catalog);
          if(typeof source.chieu?.ten==="string")info.chieu={...info.chieu,ten:renameText(source.chieu.ten,catalog)};
          const changed=projected.notes.some(s=>!s.startsWith("Yêu cầu: "));
          info.mo_ta=[changed?null:info.mo_ta,`Bản ${R_LABEL[side]}.`,...projected.notes].filter(Boolean).join("\n");
        }
        items.set(id,info);
        if(info.day&&!linkedByRecipe.has(info.day))linkedByRecipe.set(info.day,info);
      }
      for(const [id,row] of Map.prototype.entries.call(recipes)){
        const source=recipesBase.get(id)??row;
        const made=projectedPills.get(source.ra);
        const info=catalog?{...source}:made&&VKT_LATE_PILL_INDEX.has(made.id)?
          {...source,ten:"Đan phương · "+made.ten,mo_ta:"Luyện "+made.ten+". "+made.mo_ta}:source;
        if(catalog){
          const linked=linkedByRecipe.get(id);
          info.ten=linked?.ten??recipeName(info,catalog.names,style);
          if(typeof info.mo_ta==="string")info.mo_ta=renameText(info.mo_ta,catalog);
        }
        recipes.set(id,info);
      }
      if(!same)refreshSpeech();
    };
    mod.modify("itemTooltip",({item,value})=>catalog&&!fixed(item)?value.map(row=>renameText(row,catalog)):value);
    mod.modify("itemCard",({item,value})=>{
      if(!catalog||fixed(item))return value;
      const row=tt.game.env.content.items.get(item);
      const rank=Number.isInteger(row?.canh_gioi)?row.canh_gioi:Number.isInteger(row?.pham_cap)?Math.max(0,row.pham_cap-1):null;
      const rankTitle=rank===null?"":upperItemTitleRank(upperItemRank(rank,min,ladder),sideBefore,min,ladder);
      const label=rankTitle?"Phẩm "+rankTitle:null;
      return {
        ...value,rows:value.rows.map(row=>row.map(s=>renameText(s,catalog))),
        extra:value.extra.map(text=>renameText(text,catalog)),
        ...(value.capLine?{capLine:renameText(value.capLine,catalog)}:{}),
        ...(value.pham&&label?{pham:{...value.pham,label}}:{})
      };
    });
    return ()=>{
      armed=true;
      if(typeof document!=="undefined")refreshSpeech=itemRealmLabelLayer(document.getElementById("root")??document.body,()=>catalog?.style);
      update();
      tt.subscribe(update);
    };
  }
  // Reuse the native intro's paper, ink-drop classes, and fade keyframes.
  const INK_COVER_MS=1500;
  const inkDelay=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:INK_COVER_MS;
  function inkRng(seed){
    let x=seed;return ()=>((x=(x*1664525+1013904223)%4294967296)/4294967296);
  }
  function inkShape(seed,radius,roughness){
    const rand=inkRng(seed),harmonics=[3,5,8,13].map((freq,i)=>[freq,rand()*6.28,[.5,.3,.15,.08][i]]);
    const points=Array.from({length:90},(_,i)=>{
      const a=i*Math.PI*2/90, noise=harmonics.reduce((n,[freq,phase,amp])=>n+amp*Math.sin(a*freq+phase),0);
      const r=radius*(1+roughness*noise+.05*(rand()-.5));return [r*Math.cos(a),r*Math.sin(a)];
    });
    const pair=p=>p.map(v=>v.toFixed(1)).join(" ");
    const mid=i=>pair(points[i%90].map((v,j)=>(v+points[(i+1)%90][j])/2));
    return "M"+mid(0)+points.map((_,i)=>" Q"+pair(points[(i+1)%90])+" "+mid(i+1)).join("")+"Z";
  }
  function inkTransition(persist=false){
    const key="mod:"+MOD+":rebirth-map-transition";
    let cover,timer,visibleSince=0;
    const reduced=()=>!inkDelay();
    const shield=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      e.preventDefault();e.stopImmediatePropagation();
    };
    const keys=["keydown","keyup","keypress"];
    function show(title="Qua vòng luân hồi",fromReload=false,afterVideo=false,quiet=false){
      if(cover||!document.body)return;
      if(persist&&!fromReload)try{sessionStorage.setItem(key,JSON.stringify({at:Date.now(),title}));}catch(_){}
      const el=document.createElement("div");
      el.className="mo-dau chuyen";
      el.dataset.vktInkTransition="true";
      el.setAttribute("role","status");el.setAttribute("aria-label",title);
      el.style.cssText="position:fixed;inset:0;z-index:2147483647;animation:none;display:grid;place-items:center;background-color:#ebe0c4;pointer-events:auto;";
      if(fromReload||reduced()){
        el.style.background="#1d1a16";
      }else{
        const words=document.createElement("div");
        words.className="mo-dau-noi-dung";
        words.style.cssText="text-align:center;display:grid;justify-items:center;gap:14px;color:#352719;font-weight:700;font-size:clamp(20px,4vw,34px);letter-spacing:.08em;";
        words.style.fontFamily=VKT_TEXT_FONT;
        const seal=document.createElement("div");
        seal.className="mo-dau-dau";
        const glyph=document.createElement("span");
        glyph.className="an-trieu";glyph.textContent="道";seal.append(glyph);words.append(seal);
        if(!quiet){const label=document.createElement("span");label.textContent=title;words.append(label);}
        const ink=document.createElement("div");
        ink.className="mo-dau-muc";ink.setAttribute("aria-hidden","true");
        const make=(tag,attrs)=>{
          const p=document.createElementNS("http://www.w3.org/2000/svg",tag);
          for(const [k,v] of Object.entries(attrs))p.setAttribute(k,v);
          return p;
        };
        const drops=make("svg",{class:"giot",viewBox:"-50 -50 100 100"});
        for(let i=0;i<9;i++){
          const rand=inkRng(100+i),a=rand()*Math.PI*2,d=14+rand()*26;
          drops.append(make("circle",{cx:Math.cos(a)*d,cy:Math.sin(a)*d,r:.8+rand()*2.2}));
        }
        ink.append(drops);
        for(const [cl,seed,rad,rough] of [["quang",11,90,.24],["loang",3,84,.16]]){
          const svg=make("svg",{class:cl,viewBox:"-100 -100 200 200"});
          svg.append(make("path",{d:inkShape(seed,rad,rough)}));ink.append(svg);
        }
        el.append(words,ink);
      }
      document.body.append(el);cover=el;
      if(afterVideo)dissolveFromCutscene(el);
      visibleSince=performance.now();
      for(const k of keys)window.addEventListener(k,shield,true);
      clearTimeout(timer);timer=setTimeout(hide,15000);
    }
    function hide(){
      if(persist)try{sessionStorage.removeItem(key);}catch(_){}
      clearTimeout(timer);
      const el=cover;if(!el)return;cover=null;
      for(const k of keys)window.removeEventListener(k,shield,true);
      if(reduced()){el.remove();return;}
      el.style.animation="mo-dau-tan 1s ease-in-out forwards";
      el.addEventListener("animationend",e=>{if(e.target===el)el.remove();});
      setTimeout(()=>el.remove(),1100);
    }
    if(persist){
      try{
        const marker=JSON.parse(sessionStorage.getItem(key));
        const at=Number(marker?.at??marker);
        if(at>0&&Date.now()-at<15000)show(marker?.title??"Qua vòng luân hồi",true);
      }catch(_){}
    }
    return {show,hide,ready(){
      const current=cover;if(!current)return;
      requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{
        if(cover===current)hide();
      },Math.max(0,(reduced()?0:280)-(performance.now()-visibleSince)))));
    }};
  }
  function installAscension(tt,mod,min,ladder,upperStats){
    const save=tt.core["kernel/save"];
    const seen=ascPeek(tt,localStorage),curtain=inkTransition(true);
    // Select the map of the persistent run, not a global flag. The native
    // loader then verifies the same world ID during save preparation.
    if(isUpperMap(seen?.banDo)&&typeof mod.setMap==="function"){
      // The PNTT web release serves the atlas from its own static origin.
      // Native map loading fetches this base directly; no mod service worker route is needed.
      const base=seen.banDo===ASC_LEGACY_ID?ASC_COMPAT_BASE:ASC_ATLAS_BASE;
      mod.setMap({base:new URL(base,location.origin).href,seaRoutes:{}});

    }
    let inFlight=false,committed=false,lastError="",blockKey="",prewarmedPham=null,bornOnAtlas=null;
    const stateKey=run=>JSON.stringify([ascIdentity(run),run?.banDo,run?.viTri,ascRank(run)]);
    const atAtlas=()=>isUpperMap(tt.phase==="ready"?tt.game.env.world.id:seen?.banDo);
    const atLegacy=()=>(tt.phase==="ready"?tt.game.env.world.id:seen?.banDo)===ASC_LEGACY_ID;
    const riteKey="mod:"+MOD+":pending-ascension";
    const HOLD=MOD+"_hoan_phi_thang";
    let pending=null,allowed=null,scene=null,confirmedRelic=null;
    const held=(run,world)=>ascRank(run)>=min&&!!dataFor(run).deferredAscension&&!(world?isUpperMap(world.id):atAtlas());
    mod.addAction(HOLD,(ctx,yes,h)=>{
      if(ascRank(ctx.run)<min||isUpperMap(ctx.world.id))return "khong_tick";
      h.setData({...h.data(),deferredAscension:yes===true});
      return "khong_tick";
    });
    try{pending=localStorage.getItem(riteKey);allowed=localStorage.getItem(riteKey+":commit");}catch(_){}
    const awaiting=run=>!!run&&!run.ketThuc&&ascRank(run)>=min&&allowed!==ascIdentity(run);
    const pause=run=>(awaiting(run)||held(run))&&!atAtlas();
    function showRite(run){
      if(scene||held(run)||!pause(run)||ascBusy(run))return;
      const side=arrivalSide(run), place={ma:"Vạn Ma Điện",tien:"Thiên Cung",linh:"Vạn Linh Thành"}[side];
      const d=document.createElement("dialog");scene=d;
      d.dataset.vktAscension="true"; d.setAttribute("aria-label","Phi thăng");
      const {note}=heavenPaper(d,"Phi thăng","vkt-ascension-paper");
      const add=(tag,t,parent=note)=>{const e=document.createElement(tag);e.textContent=t;parent.append(e);return e;};
      add("p",Object.hasOwn(ESCORTS,dataFor(run).skyEscort)?ESCORTS[dataFor(run).skyEscort]+" mở Thiên Môn tiếp dẫn ngươi.":"Đã vượt Độ Kiếp Kỳ. Thiên Môn mở, phàm trần lùi lại phía sau.");
      add("p","Cảnh giới: "+(ladder[ascRank(run)]?.ten??ladder[min].ten)+" · Điểm đến: "+R_LABEL[side]+" ("+place+")");
      const carry=riteCarry(tt,run);
      add("p","Không mang theo động phủ, tông môn, quan hệ hay nhiệm vụ Phàm Giới. "+
        (side==="linh"?"Vào Linh Giới: giữ cảnh giới, tuổi và chỉ số gốc.":"Giữ cảnh giới, tuổi, Ngộ tính và Khí vận; chỉ số chiến đấu được cân lại."));
      add("p",`Chỉ giữ ${Object.keys(carry.inv).length} loại đồ Nghịch Thiên${(run.nhanVat.natal||dataFor(run).phamGradeNatal)?" và Bản Mệnh Pháp Bảo":""}. Bỏ ${carry.lost} món thường, linh thạch và kinh mạch cũ.`);
      const warning=add("p","Ở lại Phàm Giới: di chuyển và giao chiến tốn gấp đôi tuổi thọ. Có thể mở lại Phi thăng ở Đạo Lộ.");
      warning.className="vkt-ascension-warning";
      const asksRelic=!!activeBone(run),relic=asksRelic?boneRelic(tt,run):null;
      if(asksRelic) add("p",relic?"Hiến tế pháp khí mạnh nhất: "+relic.it.ten+". Món này sẽ mất khi chuyển giới thành công.":"Cần một pháp khí Địa phẩm trong túi để phi thăng.");
      const actions=add("div","");actions.className="vkt-ascension-actions";
      const next=add("button",relic?"Hiến "+relic.it.ten+" và tiến vào "+R_LABEL[side]:"Tiến vào "+R_LABEL[side],actions);
      next.type="button";next.className="vkt-ascension-confirm";
      if(asksRelic&&!relic)next.disabled=true;
      const later=add("button","Ở lại Phàm Giới",actions);later.type="button";
      const dismiss=()=>{d.close();d.remove();scene=null;};
      later.onclick=()=>{
        if(!pause(tt.state().run))return;
        tt.game.modAction(MOD,HOLD,true);
        if(!held(tt.state().run))return;
        tt.game.flushSave?.();dismiss();
      };
      d.addEventListener("cancel",e=>e.preventDefault());
      next.onclick=()=>{
        if(!pause(tt.state().run))return;
        if(asksRelic){
          const liveRelic=boneRelic(tt,tt.state().run);
          if(!relic||liveRelic?.id!==relic.id){dismiss();showRite(tt.state().run);return;}
          confirmedRelic=relic.id;
        }
        allowed=ascIdentity(tt.state().run);pending=null;try{localStorage.removeItem(riteKey);localStorage.setItem(riteKey+":commit",allowed);}catch(_){}
        dismiss();
        tt.game.flushSave?.();queueMicrotask(go);
      };
      document.body.append(d);d.showModal();

    }
    mod.modify("breakthroughSummary",({realmFrom,realmTo,value})=>{
      if(realmFrom!==min-1||realmTo!==min)return value;
      return value.map(line=>line.replace(/^Đột phá thành công! Bước vào /u,"Phi thăng thành công! Bước vào "));
    });
    tt.on("breakthrough",ev=>{
      const run=tt.state().run;
      if(!ev.success||ev.realm!==min||ascRank(run)!==min||atAtlas())return;
      pending=ascIdentity(run);allowed=null;
      try{localStorage.setItem(riteKey,pending);localStorage.removeItem(riteKey+":commit");}catch(_){}
      queueMicrotask(go);
    });
    const eligible=run=>{
      const rank=ascRank(run),onUpper=atAtlas();
      if(rank<0||!run||run.ketThuc||run.tran)return false;
      // A normal conversation does not prevent restoring the lower world;
      // its encounter ID and the occupied slot still exist on the base map.
      if(rank<min)return onUpper;
      return (atLegacy()||!onUpper)&&!ascBusy(run)&&!pause(run);
    };
    const returnToPhamPending=run=>atAtlas()&&run&&!run.ketThuc&&ascRank(run)>=0&&ascRank(run)<min&&stateKey(run)!==blockKey;
    const verify=(id,expected)=>{
      const r=ascPeek(tt,tt.game.storage);
      return r?.banDo===id&&ascIdentity(r)===ascIdentity(expected)&&r.viTri===expected.viTri&&ascRank(r)===ascRank(expected);
    };
    async function go(){
      const first=tt.state(),firstRun=first.run;
      if(pause(firstRun)){showRite(firstRun);return;}
      if(inFlight||committed||!eligible(firstRun)||first.saveLock||tt.game.locked||stateKey(firstRun)===blockKey)return;
      if(typeof save?.saveRun!=="function"||typeof save?.saveMeta!=="function")return;
      inFlight=true;lastError="";
      try{
        const toAtlas=ascRank(firstRun)>=min, fromLegacy=toAtlas&&atLegacy();
        if(toAtlas&&location.protocol!=="https:"&&!navigator.serviceWorker?.controller)
          throw Error("Mở bản PNTT qua HTTPS để tải bản đồ phi thăng.");
        const firstAscent=toAtlas&&!fromLegacy,inkStarted=performance.now();
        if(firstAscent){
          if(document.querySelector("dialog[data-vkt-heaven-pronouncement], dialog[data-thien-dao-diet]"))return;
          curtain.show("Phi thăng · "+R_LABEL[arrivalSide(firstRun)],false,false,true);
        }
        const next=await (toAtlas?ascPreflight(true):(prewarmedPham??ascPreflight(false)));
        if(!next)throw Error("Bản đồ Phàm Giới chưa sẵn sàng. Thử tải lại bản đồ.");
        const preparing=tt.state(),r=preparing.run,m=preparing.meta;
        if(!eligible(r)||preparing.saveLock||tt.game.locked||stateKey(r)!==stateKey(firstRun))return;
        const spawnMismatch=!next.keys.has(r.viTri)||(!toAtlas&&r.active?.slot&&!next.keys.has(r.active.slot));
        const game=tt.game,afterRun={...r,banDo:next.id},afterMeta={...m,banDo:next.id};
        if(spawnMismatch&&!toAtlas&&bornOnAtlas===ascIdentity(r)&&ascRank(r)===0){
          // A newly generated birth can land on a point added exclusively
          // to the atlas. Match it to a valid native birth spot.
          const here=game.env.world.slot(r.viTri);
          const dist=s=>here?(s.x-here.x)**2+(s.y-here.y)**2:0;
          const place=[...next.slots.values()].filter(s=>s.xuat_phat).sort((a,b)=>dist(a)-dist(b))[0];
          if(!place)throw Error("Không tìm thấy điểm xuất phát hợp lệ tại Phàm Giới.");
          afterRun.viTri=afterRun.xuatPhat=place.id;
          afterRun.daKhamPha=[place.id];afterRun.vungDaMo=[[place.x,place.y,NEAR_FOG]];
          if(afterRun.active?.slot)afterRun.active={...afterRun.active,slot:place.id};
          if(dataFor(r).blessedByHeaven)afterRun.modData={...r.modData,[MOD]:{...dataFor(r),heavenOrigin:place.id}};
          for(const key of ["oNoi","gateInside"])if(typeof afterRun[key]==="string")afterRun[key]=place.id;
        }else if(spawnMismatch||(!next.keys.has(r.xuatPhat)&&toAtlas))throw Error("Hãy về một địa điểm đất liền trên bản đồ rồi thử chuyển lại.");
        if(!toAtlas&&!next.keys.has(afterRun.xuatPhat))afterRun.xuatPhat=afterRun.viTri;
        if(toAtlas&&!fromLegacy){
          const side=arrivalSide(r),arrival=next.slots.get(ASC_ANCHOR[side]);
          if(!arrival)throw Error("Chưa có điểm phi thăng hợp lệ ở bản đồ mới.");
          const old=dataFor(r);
          const fee=activeBone(r)?boneRelic(tt,r):null;
          if(activeBone(r)&&(!fee||fee.id!==confirmedRelic)){
            allowed=null;try{localStorage.removeItem(riteKey+":commit");}catch(_){}
            showRite(r);return;
          }
          afterRun.viTri=arrival.id;
          afterRun.daKhamPha=[...new Set([...(r.daKhamPha??[]),arrival.id])];
          afterRun.vungDaMo=[[arrival.x,arrival.y,NEAR_FOG]];
          afterRun.modData={...r.modData,[MOD]:{...old,arrivalRealm:side,upperEdition:1,geoUpper:0}};
          delete afterRun.modData[MOD].diaKhi;
          let source=r;
          if(fee){
            const bag={...r.nhanVat.tuiDo},quantity=count(bag[fee.id]);
            if(quantity<=1)delete bag[fee.id];else bag[fee.id]=quantity-1;
            source={...r,nhanVat:{...r.nhanVat,tuiDo:bag}};
          }
          resetAscensionLoadout(tt,source,afterRun);
          if(afterRun.nhanVat===r.nhanVat)afterRun.nhanVat=structuredClone(r.nhanVat);
          resetUpperWorld(tt,r,afterRun,arrival);
          upperStats.settle(afterRun);
        }else if(fromLegacy){
          const here=next.slots.get(r.viTri);
          if(here)afterRun.vungDaMo=[...(r.vungDaMo??[]),[here.x,here.y,NEAR_FOG]];
        }
        const live=tt.state();
        if(live.run!==r||live.meta!==m||live.saveLock||game.locked||!eligible(live.run))return;
        if(toAtlas&&!fromLegacy){
          if(document.querySelector("dialog[data-vkt-heaven-pronouncement], dialog[data-thien-dao-diet]"))return;
          const delay=Math.max(0,inkDelay()-(performance.now()-inkStarted));
          if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
          const current=tt.state();
          if(current.run!==r||current.meta!==m||current.saveLock||game.locked||!eligible(current.run))return;
        }
        game.flushSave?.();
        if(game.locked||tt.state().saveLock)throw Error("Bản lưu đang bị khóa. Đóng tab game còn mở rồi thử lại.");
        const storage=game.storage;
        const old=new Map();
        for(const k of ["tu-tien:run","tu-tien:meta"])for(const key of [k,k+":backup",k+":sealed"])old.set(key,storage.getItem(key));
        let wrote=false;
        try{
          wrote=save.saveMeta(storage,afterMeta)&&save.saveRun(storage,afterRun)&&verify(next.id,afterRun);
        }finally{
          if(!wrote)for(const [k,v] of old)v===null?storage.removeItem(k):storage.setItem(k,v);
        }
        if(!wrote)throw Error("Chưa ghi được tiến trình mới. Game vẫn ở bản đồ hiện tại.");
        committed=true;
        if(firstAscent&&ascRank(afterRun)===min){
          try{sessionStorage.setItem("pn:phithang-film:v1",JSON.stringify({at:Date.now(),id:ascIdentity(afterRun),world:next.id,side:dataFor(afterRun).arrivalRealm}));}catch(_){}
        }
        if(toAtlas){try{localStorage.removeItem(riteKey+":commit");}catch(_){}}
        game.stopSaving?.();
        location.reload();
      }catch(e){
        blockKey=stateKey(tt.state().run);
        lastError=e?.name==="AbortError"?"Tải bản đồ quá lâu. Thử lại khi mạng ổn định.":String(e?.message??e);
        vktToast(tt.ui,lastError);
      }finally{
        inFlight=false;
        const now=tt.state();
        if(!committed&&!returnToPhamPending(now.run)){curtain.hide();prewarmedPham=null;}
        if(!committed&&now.run!==firstRun&&!now.saveLock&&!tt.game.locked&&eligible(now.run)&&stateKey(now.run)!==blockKey)queueMicrotask(go);
      }
    }
    // Defer past base-game write/notification hooks, including final scene
    // narration and the selected Đạo Lộ, before making a snapshot.
    const poke=()=>queueMicrotask(go);
    return {
      ready(){
        const game=tt.game,act=game.act;
        curtain.ready();
        if(atAtlas()){
          const giveUp=game.giveUp,newRun=game.newRun;
          const warm=()=>{if(!prewarmedPham)prewarmedPham=ascPreflight(false).catch(()=>{prewarmedPham=null;return null;});};
          if(typeof giveUp==="function")game.giveUp=function(...args){
            const result=giveUp.apply(this,args);
            if(tt.state().run?.ketThuc)warm();
            return result;
          };
          if(typeof newRun==="function")game.newRun=function(...args){
            if(!tt.state().run?.ketThuc||this.locked||tt.state().saveLock)return newRun.apply(this,args);
            warm();curtain.show();
            try{
              const result=newRun.apply(this,args);
              if(returnToPhamPending(tt.state().run))bornOnAtlas=ascIdentity(tt.state().run);
              else curtain.hide();
              return result;
            }catch(error){curtain.hide();throw error;}
          };
        }
        const life=coreWith(tt,"loseLifespan"), fx=tt.core["kernel/effects"];
        const logger=coreWith(tt,"baoNguoiChoi");
        if(life&&typeof act==="function")game.act=function(fn,...rest){
          if(typeof fn!=="function")return act.call(this,fn,...rest);
          return act.call(this,ctx=>{
            const r=ctx.run,before=r.nhanVat.tuoi,slot=r.viTri,inCombat=!!r.tran,delay=held(r);
            const out=fn(ctx);
            if(delay&&!r.ketThuc){
              const ev=ctx.modEvents??[], fought=ev.some(e=>e.name==="combatEnd");
              const walked=slot!==r.viTri||ev.some(e=>e.name==="travel");
              const extra=Math.max(0,r.nhanVat.tuoi-before);
              if(extra>0&&(walked||fought||inCombat)){
                life.loseLifespan(r.nhanVat,extra);
                logger?.log?.(ctx,`Trì hoãn phi thăng: hao thêm ${Number(extra.toFixed(3))} năm thọ nguyên.`);
                if(r.nhanVat.tuoi>=life.thoNguyenToiDa(r.nhanVat))fx.applyEffects([{end_run:"het_tho"}],ctx);
              }
            }
            return out;
          },...rest);
        };
        tt.on("travel",()=>{});
        tt.subscribe(poke);tt.on("runStart",poke);poke();
      },
      held,
      resume(){
        const r=tt.state().run;
        if(!held(r)||ascBusy(r))return;
        pending=ascIdentity(r);allowed=null;
        try{localStorage.setItem(riteKey,pending);localStorage.removeItem(riteKey+":commit");}catch(_){}
        tt.game.modAction(MOD,HOLD,false);poke();
      },
      status(){return lastError;},
      retry(){blockKey="";poke();}
    };
  }
  // Version 0.10 inserts three levels between stable Luyện Hư and Chân Tiên
  // slots. The game stores realm indices rather than realm IDs in active lives.
  const RANK_SCHEMA=2, LEGACY_FIRST=7, LEGACY_LAST=19, INSERTED=3;
  const RANK_FIELDS=new Set(["canhGioi","canh_gioi","realm","bestRealm","schoolRealm","realmFrom","realmTo"]);
  const RANK_SKIP=new Set(["modData","mods","seed","itemVariants","rngKeys","flags","log"]);
  const rankShift=n=>Number.isInteger(n)&&n>=LEGACY_FIRST&&n<=LEGACY_LAST?n+INSERTED:n;
  function usesOldRankLayout(run){
    if(!run || dataFor(run).realmLayout===RANK_SCHEMA)return false;
    const version=(run.mods??[]).find(m=>m?.id===MOD)?.version;
    return typeof version==="string"&&/^0\.[1-9](?:\.\d+)?(?:$|[-+])/.test(version);
  }
  function translateRankLayout(run){
    const seen=new WeakSet();
    const rankMap=dict=>Object.fromEntries(Object.entries(dict).map(([key,value])=>[/^\d+$/.test(key)?String(rankShift(Number(key))):key,value]));
    const keyMap=(dict)=>{
      const out={};
      for(const [key,value] of Object.entries(dict??{})){
        const match=/^(dot_pha:|dot_pha_that_bai\.)(\d+)(.*)$/.exec(key);
        out[match?match[1]+String(rankShift(Number(match[2])))+match[3]:key]=value;
      }
      return out;
    };
    function visit(obj,depth=0){
      if(!obj||typeof obj!=="object"||depth>24||seen.has(obj))return;
      seen.add(obj);
      if(Array.isArray(obj)){for(const child of obj)visit(child,depth+1);return;}
      for(const [k,v] of Object.entries(obj)){
        if(RANK_SKIP.has(k))continue;
        if(RANK_FIELDS.has(k)||(k==="target"&&Object.hasOwn(obj,"until"))){obj[k]=rankShift(v);continue;}
        if(k==="phamChat"&&v&&typeof v==="object"&&!Array.isArray(v)){obj[k]=rankMap(v);continue;}
        visit(v,depth+1);
      }
    }
    visit(run);
    if(run.rngKeys)run.rngKeys=keyMap(run.rngKeys);
    if(run.flags)run.flags=keyMap(run.flags);
  }
  function installRankMigration(tt,mod,gate){
    const ACTION=MOD+"_rank_layout_v2";
    const LOCAL_KEY="mod:"+MOD+":pending-rank-layout";
    const originalSave=ascPeek(tt,localStorage);
    let pending=null,message="",inFlight=false,kick=()=>{};
    const record=()=>{
      try {return JSON.parse(localStorage.getItem(LOCAL_KEY)||"null");} catch(_) {return null;}
    };
    const marker=record();
    if(usesOldRankLayout(originalSave)||originalSave&&dataFor(originalSave).realmLayout!==RANK_SCHEMA&&marker?.key===ascIdentity(originalSave)){
      pending=ascIdentity(originalSave);
      try {localStorage.setItem(LOCAL_KEY,JSON.stringify({key:pending}));}catch(_) {}
    }
    const needs=run=>!!run&&dataFor(run).realmLayout!==RANK_SCHEMA&&(usesOldRankLayout(run)||ascIdentity(run)===pending);
    mod.addAction(ACTION,(ctx,_arg,h)=>{
      const r=ctx.run;
      if(gate+1!==LEGACY_FIRST+INSERTED||!needs(r))return "khong_tick";
      const old=h.data()??{};
      translateRankLayout(r);
      h.setData({...old,realmLayout:RANK_SCHEMA});
      return "khong_tick";
    });
    async function ensure(then){
      kick=()=>ensure(then);
      const before=tt.state(),r=before.run;
      if(!needs(r)){then();return;}
      if(inFlight)return;
      if(gate+1!==LEGACY_FIRST+INSERTED||before.saveLock||tt.game.locked){
        message="Chưa đổi được thang cảnh giới của save cũ. Chỉ bật một mod cảnh giới và đóng tab game khác.";
        vktToast(tt.ui,message);return;
      }
      inFlight=true;
      try{
        const live=tt.state().run;
        if(live!==r&&needs(live)){
          inFlight=false;
          queueMicrotask(()=>ensure(then));
          return;
        }
        if(needs(live)){
          if(tt.state().saveLock||tt.game.locked)throw Error("Bản lưu bị khóa. Đóng tab game khác rồi thử lại.");
          tt.game.modAction(MOD,ACTION);
          tt.game.flushSave?.();
          const written=ascPeek(tt,tt.game.storage);
          if(dataFor(tt.state().run).realmLayout!==RANK_SCHEMA||ascIdentity(written)!==ascIdentity(live)||dataFor(written).realmLayout!==RANK_SCHEMA){
            throw Error("Chưa xác nhận được bản lưu nâng cấp. Đừng đổi bản đồ; thử tải lại hoặc dùng save đã xuất.");
          }
        }
        if(record()?.key===pending)try{localStorage.removeItem(LOCAL_KEY);}catch(_){}
        pending=null;message="";
        then();
      }catch(e){message=String(e?.message??e);vktToast(tt.ui,message);}
      finally{inFlight=false;}
    }
    return {ensure,needs,status:()=>message,retry:()=>kick()};
  }
  const MA_BONE="the_chat."+MOD+"_ma_cot";
  const TIEN_BONE="the_chat."+MOD+"_tien_cot";
  const AMBUSH_ACTION=MOD+"_linh_gioi_phuc_kich";
  const AMBUSH_FIGHT=MOD+"_giao_chien_phuc_kich";
  const AMBUSH_IDS={tien:"ev."+MOD+"_tien_ve_phuc_kich",ma:"ev."+MOD+"_ma_ve_phuc_kich"};
  const ASC_ANCHOR={ma:"slot.0021",tien:"slot.0022",linh:"slot.0023"};
  const R_LABEL={tien:"Tiên Giới",ma:"Ma Giới",linh:"Linh Giới"};
  const DAMP_AFTER=3, DAMP_DAMAGE=.85, DAMP_ENERGY=.85, DAMP_LIFE=.5;
  const isBody=(id,name)=>typeof id==="string"&&new RegExp("(?:^|[._])"+name+"$","i").test(id);
  function cultivationSide(nv){
    if(!nv)return "linh";
    if(isBody(nv.theChat,"ma_cot")||nv.path==="ta"||(nv.path==null&&nv.kieuTuSi==="ma"))return "ma";
    if(isBody(nv.theChat,"tien_cot"))return "tien";
    return "linh";
  }
  function realmZone(world,slot){
    if(!world?.diaDanh?.(ASC_MARKER)||!world.hasSlot?.(slot))return null;
    const p=world.slot(slot);
    if(!p||p.ngoaiHai)return null;
    if(world.id===ASC_ATLAS_ID&&/^slot\.\d+$/.test(slot)){
      const tag=ATLAS_ZONE[Number(slot.slice(5))];
      if(tag)return {t:"tien",l:"linh",m:"ma"}[tag]??null;
    }
    // Same bands as the native replacement map's coordinate transform.
    if(p.y<520&&p.x>=465&&p.x<=1420)return "tien";
    if(p.y>=520&&p.x<=775)return "linh";
    if(p.y>=520&&p.x>=1160)return "ma";
    return null;
  }
  const opposed=(side,zone)=>side==="tien"&&zone==="ma"||side==="ma"&&zone==="tien";
  function exposureOf(run){
    const z=dataFor(run).diaKhi;
    return z&&typeof z==="object"?z:{};
  }
  function isSuppressed(run,world,min){
    if(ascRank(run)<min)return false;
    const zone=realmZone(world,run.viTri),side=cultivationSide(run.nhanVat),e=exposureOf(run);
    return opposed(side,zone)&&e.zone===zone&&e.side===side&&Number(e.years)>=DAMP_AFTER;
  }
  function clearRealmExposure(ctx){
    const r=ctx?.run,d=dataFor(r);
    if(r&&Object.hasOwn(d,"diaKhi")&&!opposed(cultivationSide(r.nhanVat),realmZone(ctx.world,r.viTri))){
      const {diaKhi,...rest}=d;
      r.modData[MOD]=rest;
    }
  }
  function installRealmFactions(tt,mod,min,paused=()=>false){
    const bodyAssets=[
      [TIEN_BONE,"the_chat.kiem_cot","Tiên Cốt","Tiên cốt thanh sáng, hợp với địa khí Tiên Giới."],
      [MA_BONE,"the_chat.cuu_u","Ma Cốt","Ma cốt ngưng âm khí, hợp với địa khí Ma Giới."]
    ].map(([id,base,ten,mo_ta])=>{
      const original=mod.original(base);
      if(!original)return null;
      return {...original,id,ten,mo_ta,ti_le:2};
    }).filter(Boolean);
    const encounterRows=Object.entries(AMBUSH_IDS).map(([side,id])=>{
      const desc=side==="tien"?"Tu sĩ Tiên Giới":"Ma tu";
      return {id,kind:"su_kien",ten:desc+" vây đường",weight:0,
        text:`Hai ${desc.toLowerCase()} chặn đường tại Linh Giới. Một người cắt lối phía trước, người còn lại vòng ra sau. Nếu không rút được, chỉ còn cách giao chiến.`,
        choices:[
          {text:"Nghênh chiến",effects:[{[AMBUSH_FIGHT]:side}]},
          {text:"Dùng thân pháp phá vòng vây",check:{chi_so:"than_phap",do_kho:"+2",theo_nguoi_choi:true},
            success:[{log:"Ngươi bứt khỏi vòng vây trước khi hai người kịp khép đường núi."}],
            partial:[{[AMBUSH_FIGHT]:side}],failure:[{[AMBUSH_FIGHT]:side}]}
        ]};
    });
    mod.addContent({"the_chat/tam_gioi_can_cot.yaml":bodyAssets,"encounters/tam_gioi_phuc_kich.yaml":encounterRows});
    const available=(run,world)=>!paused(run)&&ascRank(run)>=min&&!run?.ketThuc&&!!realmZone(world,run.viTri);
    const store=(run,p)=>{(run.modData??={})[MOD]={...dataFor(run),...p};};
    const reset=(run)=>{const d=dataFor(run);if(Object.hasOwn(d,"diaKhi")){const {diaKhi,...rest}=d;run.modData[MOD]=rest;}};
    const track=(ctx,years)=>{
      const r=ctx.run,world=ctx.world,zone=realmZone(world,r?.viTri),side=cultivationSide(r?.nhanVat);
      if(!r||ctx.readOnly)return;
      if(!available(r,world)||!opposed(side,zone)){reset(r);return;}
      if(!Number.isFinite(years)||years<=0)return;
      const old=exposureOf(r),prev=old.zone===zone&&old.side===side?count(old.years):0;
      const now=prev+years;
      const charged=(Math.max(0,now-DAMP_AFTER)-Math.max(0,prev-DAMP_AFTER))*DAMP_LIFE;
      if(charged>0)r.nhanVat.lifespanLost=count(r.nhanVat.lifespanLost)+charged;
      store(r,{diaKhi:{zone,side,years:now}});
    };
    // Native time progression receives actual elapsed years, including bế quan.
    tt.core["kernel/time"]?.moiThoiGian?.push(track);
    const inspect=()=>{
      if(tt.phase!=="ready")return {};
      return {run:tt.state().run,world:tt.game.env.world};
    };
    mod.modify("damage",info=>{
      const {run,world}=inspect();
      return !paused(run)&&info.attacker?.ma==="ta"&&isSuppressed(run,world,min)?info.value*DAMP_DAMAGE:info.value;
    });
    mod.modify("playerSheet",info=>{
      const {run,world}=inspect(), v=info.value;
      return !paused(run)&&isSuppressed(run,world,min)?{...v,spiritPerTurn:v.spiritPerTurn*DAMP_ENERGY}:v;
    });
    const apply=tt.core["kernel/effects"]?.applyEffects;
    mod.addEffect(AMBUSH_FIGHT,(side,ctx,_result,h)=>{
      const r=ctx.run;
      if(typeof apply!=="function"||!Object.hasOwn(AMBUSH_IDS,side)||r.active?.id!==AMBUSH_IDS[side]||realmZone(ctx.world,r.viTri)!=="linh"||ascRank(r)<min)return;
      const rank=ascRank(r),sub=r.nhanVat.tieuCanhGioi;
      const d=h.data()??{},known=d.linhVe??{}, keys=[];
      const pair=side==="tien"?["Bạch Vân Tiên Vệ","Hàn Dương Tiên Vệ"]:["Hắc Viêm Ma Vệ","Cửu U Ma Vệ"];
      for(const [i,name] of pair.entries()){
        const cap=i===0?rank:Math.max(min,rank-1);
        const last=known[side]?.[i], npc=typeof last==="string"?r.npc[last]:null;
        if(npc?.song&&npc.byMod===MOD&&!["dao_lu","su_phu","do_de"].includes(npc.danhPhan)){
          npc.canhGioi=cap;npc.tieuCanhGioi=i===0?Math.min(3,sub):0;
          npc.noiGap=npc.home=r.viTri;npc.namGapCuoi=r.nam;keys.push(last);
        }else{
          keys.push(h.createNpc({realm:cap,subRealm:i===0?Math.min(3,sub):0,gender:"nam",place:r.viTri,name,template:"npc.tan_tu_cao_tham"}));
        }
      }
      h.setData({...d,linhVe:{...known,[side]:keys}});
      apply([{combat:keys[0],kem:[{id:keys[1],so:1,muc:"lau_la"}],ten:pair[0],bat_buoc:true}],ctx);
    });
    mod.addAction(AMBUSH_ACTION,(ctx,slot,h)=>{
      const r=ctx.run;
      if(typeof apply!=="function"||!available(r,ctx.world)||r.viTri!==slot||r.active||r.tran||r.longAction||r.bienCo||realmZone(ctx.world,slot)!=="linh")return "khong_tick";
      const place=ctx.world.info(slot).diaDanh;
      if(["kinh_do","thanh","tong_mon"].includes(place?.loai))return "khong_tick";
      const d=h.data()??{}, last=Number(d.linhLastCheck??-1e6);
      if(r.nam-last<5)return "khong_tick";
      const side=cultivationSide(r.nhanVat);
      const foes=side==="ma"?"tien":side==="tien"?"ma":h.random()<.5?"tien":"ma";
      if(!ctx.content.encounters.has(AMBUSH_IDS[foes]))return "khong_tick";
      h.setData({...d,linhLastCheck:r.nam});
      if(h.random()<.18)h.openEncounter(AMBUSH_IDS[foes]);
      return "khong_tick";
    });
    mod.addAction(MOD+"_giai_dia_khi",(ctx,_value,h)=>{
      const r=ctx.run,z=realmZone(ctx.world,r?.viTri),d=h.data()??{};
      if(r&&!opposed(cultivationSide(r.nhanVat),z)&&Object.hasOwn(d,"diaKhi")){
        const {diaKhi,...rest}=d;
        h.setData(rest);
      }
      return "khong_tick";
    });
    tt.on("travel",evt=>{
      if(tt.phase!=="ready")return;
      const {run,world}=inspect();
      if(!run||run.viTri!==evt?.to)return;
      if(dataFor(run).diaKhi&&!opposed(cultivationSide(run.nhanVat),realmZone(world,run.viTri))){
        tt.game.modAction(MOD,MOD+"_giai_dia_khi");
      }
      if(available(run,world)&&realmZone(world,run.viTri)==="linh"){
        queueMicrotask(()=>tt.game.modAction(MOD,AMBUSH_ACTION,evt.to));
      }
    });
    return ()=>{
      const {run,world}=inspect();
      const side=cultivationSide(run?.nhanVat),region=realmZone(world,run?.viTri);
      if(!region)return "Nơi phi thăng dự kiến: "+R_LABEL[side]+".";
      if(!opposed(side,region))return region==="linh"?"Linh Giới: không suy yếu vì địa khí; vùng dã ngoại có nguy cơ bị phe khác phục kích.":R_LABEL[region]+": địa khí không xung khắc.";
      const e=exposureOf(run),elapsed=e.side===side&&e.zone===region?count(e.years):0;
      return elapsed>=DAMP_AFTER?`${R_LABEL[region]} xung khắc: sát thương và hồi linh lực −15%, hao thêm 0,5 năm thọ mỗi năm ở đây.`:`${R_LABEL[region]} xung khắc: ${elapsed.toFixed(1)}/3 năm trước khi bị suy yếu.`;
    };
  }
  const CIVILIANS={tien:"Thiên Dân",ma:"Uyên Dân",linh:"Linh Dân"};
  // Classify actual NPC data and the transient people shown before meeting.
  // Ordinal zero stays a civilian; living positive NPCs use the real floor.
  function installNativeNpcFloor(tt,mod,floor,paused=()=>false){
    const ACTION=MOD+"_chuan_npc",MIGRATE=MOD+"_giu_dan_tam_gioi";
    const realms=tt.core["kernel/realms"],ladder=realms.CANH_GIOI;
    const canonical=ladder.map(x=>x.ten);
    const stages=realms.TIEU_CANH_GIOI??["Sơ kỳ","Trung kỳ","Hậu kỳ","Đại viên mãn"];
    const titleEntries=canonical.flatMap((name,rank)=>[[name,rank],...(rank>=floor&&MA[rank-floor]&&MA[rank-floor]!==name?[[MA[rank-floor],rank]]:[])])
      .sort((a,b)=>b[0].length-a[0].length);
    const activeWorld=w=>isUpperMap(w?.id)&&!!w.diaDanh?.(ASC_MARKER);
    const applies=(run,w)=>!!run&&!run.ketThuc&&ascRank(run)>=floor&&!paused(run)&&activeWorld(w);
    const lift=npc=>{
      if(!npc||npc.song===false||!Number.isInteger(npc.canhGioi)||npc.canhGioi===0)return;
      if(npc.canhGioi<floor){
        npc.canhGioi=floor;npc.tieuCanhGioi=0;
        if(typeof npc.tuVi==="number")npc.tuVi=0;
      }
      if(npc.seen&&Number.isInteger(npc.seen.canhGioi)&&npc.seen.canhGioi>0&&npc.seen.canhGioi<floor){
        npc.seen.canhGioi=floor;npc.seen.tieuCanhGioi=0;
      }
    };
    const sweep=ctx=>{
      if(applies(ctx.run,ctx.world)&&!ctx.run.tran)for(const npc of Object.values(ctx.run.npc??{}))lift(npc);
    };
    mod.addAction(ACTION,ctx=>{sweep(ctx);return "khong_tick";});
    mod.addAction(MIGRATE,(ctx,known,h)=>{
      const run=ctx.run,d=h.data()??{};
      if(!applies(run,ctx.world)||run.tran||d.npcCivilianRevision===1)return "khong_tick";
      const ids=new Set(Array.isArray(known)?known:[]);
      for(const [id,npc] of Object.entries(run.npc??{})){
        if(!npc||npc.song===false||npc.canhGioi!==floor||npc.tieuCanhGioi!==0||Number(npc.tuVi??0)>0)continue;
        // Previous versions lifted rank-zero NPCs to the exact first rank
        // without changing their aptitude or identity. No guess for others.
        if(!ids.has(id)&&npc.phamChat!=="vo")continue;
        npc.canhGioi=0;npc.tieuCanhGioi=0;
        if(npc.seen&&Number(npc.seen.canhGioi)<=floor){npc.seen.canhGioi=0;npc.seen.tieuCanhGioi=0;}
      }
      h.setData({...d,npcCivilianRevision:1});
      sweep(ctx);
      return "khong_tick";
    });
    mod.addTickHook(sweep);
    mod.addFinishHook(sweep);
    const spawns=Object.values(tt.core).find(m=>Array.isArray(m?.afterMemberCreated))?.afterMemberCreated;
    if(spawns)spawns.push((ctx,_site,npc)=>{if(applies(ctx.run,ctx.world))lift(npc);});
    const effects=tt.core["kernel/effects"];
    effects?.registerBeforeEffect?.((name,_value,ctx)=>{if(name==="combat")sweep(ctx);});
    function indexAndStage(label){
      if(typeof label!=="string")return [-1,null];
      for(const [name,rank] of titleEntries){
        if(label===name)return [rank,null];
        if(label.startsWith(name+" ")){
          const left=label.slice(name.length+1),stage=stages.indexOf(left);
          if(stage>=0)return [rank,stage];
        }
      }
      return [-1,null];
    }
    const shade=(world,slot,fallback)=>CIVILIANS[realmZone(world,slot)??realmZone(world,fallback)??"linh"];
    const styleCore=coreWith(tt,"npcStyle");
    const isMaText=name=>/(^|[\s·])ma tu($|[\s·])/u.test(normalize(name));
    function followsMa(npc,world,...evidence){
      if(evidence.some(isMaText))return true;
      if(!npc||npc.canhGioi===0)return false;
      try{
        return styleCore?.npcStyle({content:tt.content,world},npc)==="ma";
      }catch(_){return false;}
    }
    function localizedRealm(label,rank,stage,world,slot,fallback,ma=false){
      const [printed,minor]=indexAndStage(label);
      if(rank===0||(rank<0&&(printed===0||/^phàm nhân$/iu.test(String(label)))))return shade(world,slot,fallback);
      if(printed===-1)return label; // Never reveal a hidden high cultivation.
      const wanted=Math.max(floor,printed===0?floor:rank>0?rank:printed), step=(printed<floor||(rank>0&&rank<floor))?0:stage??minor;
      const name=ma?MA[wanted-floor]:canonical[wanted];
      return name?(step===null?name:name+(stages[step]?" "+stages[step]:"")):label;
    }
    function personRow(row,run,world,pos){
      if(!row||!row.realm)return row;
      const id=row.npcId??(row.locator?.kind==="npc"?row.locator.id:null),entry=id?run.npc?.[id]:null;
      const base=row.realm;
      if(base.kind==="deep")return row;
      const slot=row.locator?.slot??pos??run.viTri;
      const label=localizedRealm(base.text,entry?.canhGioi??(base.kind==="mortal"?0:-1),
        base.kind==="major"?null:entry?.tieuCanhGioi??null,world,slot,run.viTri,followsMa(entry,world,row.school,row.role));
      if(base.kind!=="mortal"&&label===base.text)return row;
      // Native renderer ignores the text field for kind=mortal. Keeping
      // cultivator=false retains native social/logic behavior.
      return {...row,realm:{...base,text:label,...base.kind==="mortal"?{kind:"full"}:{}}};
    }
    return ()=>{
      const game=tt.game,w=game.env.world;
      if(!activeWorld(w))return;
      let checked=null,busy=false,queued=false;
      const schedule=()=>{
        if(queued)return;queued=true;
        queueMicrotask(async()=>{
          queued=false;
          const run=tt.state().run;
          if(busy||!applies(run,w)||run.tran||dataFor(run).npcCivilianRevision===1||tt.state().saveLock||game.locked)return;
          busy=true;const key=ascIdentity(run);
          try{
            if(checked?.key!==key){
              const save=await oldAscEvidence(), old=save?.run;
              checked={key,known:ascIdentity(old)===key?Object.entries(old.npc??{}).filter(([id,n])=>{
                const now=run.npc?.[id];return n.canhGioi===0&&now?.goc===n.goc&&now?.namSinh===n.namSinh;
              }).map(([id])=>id):[]};
            }
            const live=tt.state().run;
            if(applies(live,w)&&ascIdentity(live)===key&&!live.tran&&!tt.state().saveLock&&!game.locked){
              game.modAction(MOD,MIGRATE,checked.known);
              game.flushSave?.();
            }
          }finally{busy=false;}
        });
      };
      const act=game.act;
      if(typeof act==="function")game.act=function(fn,...rest){
        if(typeof fn!=="function")return act.call(this,fn,...rest);
        return act.call(this,ctx=>{
          sweep(ctx);
          const result=fn(ctx);
          sweep(ctx);
          clearRealmExposure(ctx);
          return result;
        },...rest);
      };
      for(const method of ["noiView","personCard","relationInfo","staffView"]){
        const original=game[method];
        if(typeof original!=="function")continue;
        game[method]=function(...args){
          const view=original.apply(this,args),run=tt.state().run;
          if(!view||!applies(run,w))return view;
          if(method==="noiView"){
            const at=row=>personRow(row,run,w,view.slot);
            const people=Array.isArray(view.people)?view.people.map(at):view.people?{...view.people,
              rows:(view.people.rows??[]).map(at),guests:(view.people.guests??[]).map(at)}:view.people;
            return {...view,people,head:at(view.head),
              ...Array.isArray(view.hoatDong)?{hoatDong:view.hoatDong.map(row=>row.keeper?{...row,keeper:at(row.keeper)}:row)}:{}};
          }
          if(method==="staffView"&&Array.isArray(view.rows)){
            const pos=typeof args[0]==="string"&&w.hasSlot(args[0])?args[0]:run.viTri;
            return {...view,rows:view.rows.map(row=>!row.self&&row.name&&Number.isInteger(row.realm)?{
              ...row,realm:row.realm>0?Math.max(floor,row.realm):0,
              realmName:localizedRealm(row.realmName,row.realm,null,w,pos,run.viTri,
                followsMa(run.npc?.[row.npcId],w,row.title)||(!row.npcId&&["ma","ta"].includes(w.diaDanh(pos)?.chinh_ma)))
            }:row)};
          }
          if(method==="personCard")return {...view,person:personRow(view.person,run,w,args[0]?.slot)};
          const npc=run.npc?.[args[0]];
          if(!npc)return view;
          const pos=view.place?.slot??npc.seen?.slot??npc.noiGap??run.viTri;
          const tier=localizedRealm(view.realm,npc.canhGioi===0?0:-1,null,w,pos,run.viTri,followsMa(npc,w,view.school,view.role));
          return tier===view.realm?view:{...view,realm:tier};
        };
      }
      tt.subscribe(schedule);
      if(tt.state().run&&!tt.state().saveLock&&!game.locked)game.modAction(MOD,ACTION);
      schedule();
    };
  }
  // Use nine player-facing thresholds over the native realm's four save
  // bands, preserving native bonuses, NPCs, and existing saved tu vi.
  function luyenKhiLayer(nv,realms){
    if(nv?.canhGioi!==1)return null;
    const stage=Math.max(0,Math.min(3,nv.tieuCanhGioi|0));
    const cuts=[3,2,2,2],starts=[1,4,6,8],cap=realms.tuViCan(1,stage);
    if(!Number.isFinite(cap)||cap<=0)return null;
    const scaled=Math.max(0,Math.min(cuts[stage],(nv.tuVi??0)*cuts[stage]/cap));
    const index=Math.min(cuts[stage]-1,Math.floor(scaled));
    return {level:starts[stage]+index,progress:Math.round(100*Math.min(1,scaled-index))};
  }
  function installProgressLabels(tt,gate,realms){
    const style=document.createElement("style");
    style.textContent=`
      html[data-vkt-ascending="1"] .fx-dot-pha{display:none!important}
    `;
    document.head.append(style);
    let queued=false,lastLevel=null,lastLife=null;
    const render=()=>{
      queued=false;
      const run=tt.state().run,level=luyenKhiLayer(run?.nhanVat,realms),rank=ascRank(run);
      const imminent=rank===gate;
      const suppress=rank===gate+1&&!isUpperMap(tt.game.env.world.id);
      const html=document.documentElement;
      if(suppress)html.dataset.vktAscending="1";else delete html.dataset.vktAscending;
      if(level){
        const label="Luyện Khí tầng "+level.level;
        for(const el of document.querySelectorAll(".hud-trang-thai .hud-danh > .chu-do:not(.hud-danh-rong)")){
          if(/^Luyện Khí/u.test(el.textContent)&&el.textContent!==label)el.textContent=label;
        }
      }
      for(const button of document.querySelectorAll(".hud-trang-thai .hud-hanh-dong button")){
        for(const node of button.childNodes){
          if(node.nodeType!==3)continue;
          if(imminent&&node.textContent==="Đột phá")node.textContent="Phi thăng";
          if(!imminent&&node.textContent==="Phi thăng")node.textContent="Đột phá";
        }
      }
      // Announces thresholds between the unchanged native stat milestones.
      const life=ascIdentity(run),l=level?.level??null;
      if(l&&l>1&&lastLife===life&&lastLevel&&l>lastLevel)vktToast(tt.ui,"Luyện Khí tầng "+l);
      lastLevel=l;lastLife=life;
    };
    const poke=()=>{if(!queued){queued=true;requestAnimationFrame(render);}};
    const hud=new MutationObserver(records=>{
      if(records.some(r=>r.target.parentElement?.closest(".hud-trang-thai") ||
        [...r.addedNodes].some(el=>el.nodeType===1&&(el.matches(".hud-trang-thai")||el.querySelector(".hud-trang-thai")))))poke();
    });
    hud.observe(document.body,{subtree:true,childList:true,characterData:true});
    tt.subscribe(poke);poke();
  }
  function installRealmTravel(tt,mod,min,ladder){
    const LOCK_SEA=MOD+"_tuyen_thuyen_pham", FIGHT=MOD+"_hai_to_tran";
    const WARNING="ev."+MOD+"_cam_vuot_hai";
    const wings=["item.thanh_bang_si","item.kim_bang_si","item.con_bang_si","item.phu_dieu_si"];
    const cap=ladder.findIndex(x=>x.id==="hau_hoa_than_chuan_thanh");
    const anchors={tien:"Thiên Cung",ma:"Vạn Ma Điện",linh:"Vạn Linh Thành"};
    const seaRank=rank=>Math.min(cap>=min?cap:min+7,rank+1);
    const fx=tt.core["kernel/effects"];
    let live=false,clue=null;
    mod.addCondition(LOCK_SEA,()=>false,{describe:()=>"Vượt biển cần dùng phương tiện của mình hoặc Truyền Tống Trận."});
    for(const id of wings)if(mod.original(id))mod.patchContent({[id]:{bay:true,vuot_bien:true}});
    for(const id of ["ev.ben_ngao_duong","ev.ben_vinh_trieu","ev.ben_lac_khu"]){
      const row=mod.original(id);if(row)mod.patchContent({[id]:{requires:{...row.requires,[LOCK_SEA]:true}}});
    }
    const earthStep=r=>ascRank(r)>=min-1&&nameHash(String(r.seed)+"|xuc-dia-thanh-thon")%24===0;
    const equipped=(r,c)=>{
      const nv=r?.nhanVat,id=nv?.trangBi?.di_lai,item=id&&(nv.tuiDo?.[id]??0)>0?c.items.get(id):null;
      return item?.loai==="phuong_tien"&&item.vuot_bien===true&&(item.canh_gioi??0)<=ascRank(r);
    };
    function crossing(w,from,to){
      if(from===to||!w.hasSlot(from)||!w.hasSlot(to))return null;
      const upper=isUpperMap(w.id);
      if(upper){
        const a=realmZone(w,from),b=realmZone(w,to);
        if(a===b&&a)return null;
        if(!a&&b&&w.hasSlot(from)){
          const shore=Object.entries(ASC_ANCHOR).sort(([,x],[,y])=>w.distance(from,x)-w.distance(from,y))[0]?.[0];
          if(b===shore)return null;
        }
        return {upper,a,b};
      }
      if(w.slot(from).ngoaiHai||w.slot(to).ngoaiHai||w.tho(from)!==w.tho(to)||w.cachNuoc(from,to))return {upper};
      return null;
    }
    mod.addContent({"encounters/cam_vuot_hai.yaml":[
      {id:WARNING,kind:"su_kien",weight:0,ten:"Cấm địa Vô Tận Hải",
       text:"CẤM BAY QUA BIỂN. Đại Yêu Chi Tổ trấn giữ hải vực giữa các giới. Kẻ cố vượt sẽ bị chặn đánh. Dù thắng, ngươi vẫn phải dùng Truyền Tống Trận để qua giới.",
       choices:[{text:"Quay lại, tìm Truyền Tống Trận",effects:[]},
        {text:"Vẫn cố bay qua",effects:[{[FIGHT]:true}]}]}
    ]});
    mod.addEffect(FIGHT,(_val,ctx,_effect,h)=>{
      const r=ctx.run;
      if(!isUpperMap(ctx.world.id)||r.active?.id!==WARNING||r.tran||r.ketThuc)return;
      const rank=seaRank(ascRank(r)),m=h.data()??{};
      let token=m.haiTo, enemy=token&&r.npc[token];
      if(!enemy?.song||enemy.byMod!==MOD){
        token=h.createNpc({name:"Đại Yêu Chi Tổ",realm:rank,subRealm:0,gender:"nam",place:r.viTri,template:"npc.tan_tu_cao_tham"});
        enemy=r.npc[token];h.setData({...m,haiTo:token});
      }
      enemy.canhGioi=rank;enemy.tieuCanhGioi=0;enemy.noiGap=r.viTri;enemy.namGapCuoi=r.nam;
      fx.applyEffects([{combat:token,muc:"boss",ten:"Đại Yêu Chi Tổ",bat_buoc:true}],ctx);
    });
    mod.modify("travelBlock",({from,to,kind,source,value})=>{
      if(value||!live)return value;
      const {run}=tt.state(),{world:w,content}=tt.game.env;
      if(!run||run.ketThuc)return value;
      const way=crossing(w,from,to);
      if(!way)return value;
      if(way.upper){
        if(kind==="teleport"&&source?.kind==="array"&&way.a&&way.b)return value;
        if(kind==="walk"&&way.a)return {encounter:WARNING};
        return "Không thể qua biển bằng cách này. Dùng Truyền Tống Trận"+(way.a?" tại "+anchors[way.a]:"")+".";
      }
      if(kind==="teleport")return value;
      if(equipped(run,content)||earthStep(run))return value;
      return "Không thể bay qua biển. Hãy trang bị phi chu, cánh vượt biển hoặc dùng Xúc Địa Thành Thốn nếu đã ngộ được.";
    });
    return ()=>{
      live=true;
      tt.on("breakthrough",e=>{
        const r=tt.state().run;
        if(e.success&&e.realm===min-1&&earthStep(r)&&clue!==ascIdentity(r)){
          clue=ascIdentity(r);vktToast(mod.ui,"Cơ duyên hiếm: ngươi đã ngộ Xúc Địa Thành Thốn. Có thể vượt biển ở Phàm Giới.");
        }
      });
    };
  }
  // World editions assign settlement identities to native points, not new slot IDs.
  // Native save hashes, fog coordinates and scripted teleport anchors stay valid.
  const EDITION_ART={
    pham:["Mặc Lĩnh","Lam Giang","Tùng Sơn","Bạch Sa","Thu Thủy"],
    upper:["Kim Hà","Vân Nguyệt","Ngọc Uyên","Tử Tiêu","Bạch Vân"]
  };
  const CITY_FIRST=["Thanh","Huyền","Tử","Vân","Mặc","Bạch","Hàn","Chiêu","Kính","Lam","Kim","Ngọc","Trầm","Lạc","Cảnh","Minh","Tịch","Thiên","Dao","Vĩnh","Phù","Ly","Cẩm","Vọng","Ninh","Linh","Dạ","Sương","Túc","Bích","An","Hoài"];
  const CITY_LAST=["Khê","Dương","Đăng","Vũ","Thai","Giang","Hạc","Trì","Sa","Nguyên","Tùng","Ngạn","Hà","Châu","Uyên","Ảnh","Chương","Tâm","Lăng","Loan","Trạch","Môn","Kiều","Tân","Khê","Tuyền","Lộ","Nguyệt","La","Sơn","Hải","Uy"];
  const CITY_TYPES={kinh_do:"Đô",thanh:"Thành",tran:"Trấn",thon:"Thôn"};
  function edition(run,upper){
    const seed=String(run?.seed??"goc"),group=upper?"upper":"pham";
    const key=seed+"|"+group+"|dia-do-v1";
    return {key,group,index:nameHash(key)%5,
      random:!!dataFor(run).worldEdition||!!dataFor(run).upperEdition&&upper};
  }
  function worldLayout(slots,places,variant,upper,sovereign){
    const map=new Map(places.map(d=>[d.id,d]));
    const landSize=new Map(),occupied=new Set(),pairs=[];
    for(const slot of slots)landSize.set(slot.dat,(landSize.get(slot.dat)??0)+1);
    const side=slot=>upper?(ATLAS_ZONE[Number(slot.id.split(".")[1])]??(slot.y<520?"t":slot.x<840?"l":"m")):(slot.x<1040?"w":"e");
    const isAnchor=slot=>upper&&Object.values(ASC_ANCHOR).includes(slot.id);
    const immutable=s=>s.an||s.ngoaiHai||isAnchor(s);
    const ranking=id=>nameHash(variant.key+"|"+id);
    const order=slots.filter(s=>!immutable(s)&&Object.hasOwn(CITY_TYPES,map.get(s.dia_danh)?.loai)).sort((a,b)=>ranking(a.id)-ranking(b.id));
    const fields=["dia_danh","co_dinh","xuat_phat"];
    function exchange(a,b){
      for(const field of fields){
        const x=a[field],y=b[field];
        if(y===undefined)delete a[field];else a[field]=y;
        if(x===undefined)delete b[field];else b[field]=x;
      }
      for(const p of [a,b]){
        const loc=map.get(p.dia_danh);
        if(loc){loc.x=p.x;loc.y=p.y;}
        occupied.add(p.id);
      }
      pairs.push([a.id,b.id]);
    }
    // Birthplaces, coastal ports and capitals still sit where equivalent native
    // infrastructure can exist; larger inland cities also gain new sites on plains.
    const plain=slots.filter(s=>!immutable(s)&&!s.co_dinh&&!s.ven_bien&&!s.dao&&!s.xuat_phat&&map.get(s.dia_danh)?.loai==="dong");
    const groups=new Map();
    for(const s of order){
      const d=map.get(s.dia_danh);
      const group=[side(s),s.dat,s.dao??"",!!s.ven_bien,d.the_luc??"",d.loai,[...(s.xuat_phat??[])].sort().join()].join("|");
      const list=groups.get(group)??[];list.push(s);groups.set(group,list);
    }
    for(const group of groups.values()){
      for(let i=0;i+1<group.length;i+=2)exchange(group[i],group[i+1]);
    }
    for(const s of order){
      if(occupied.has(s.id)||s.xuat_phat||s.ven_bien||s.dao||!["thanh","kinh_do","tran","thon"].includes(map.get(s.dia_danh)?.loai)||landSize.get(s.dat)<20)continue;
      const own=sovereign?.(s.x,s.y);
      const next=plain.filter(p=>!occupied.has(p.id)&&p.dat===s.dat&&side(p)===side(s)&&(!sovereign||sovereign(p.x,p.y)===own)).map(p=>{
        const dist=Math.hypot(p.x-s.x,p.y-s.y);
        return [p,dist,ranking(s.id+"|"+p.id)];
      }).filter(([,d])=>d>=13&&d<=49).sort((a,b)=>a[2]-b[2])[0]?.[0];
      if(next)exchange(s,next);
    }
    const names=new Set();
    for(const s of slots){
      const d=map.get(s.dia_danh);
      if(!d||immutable(s)||!Object.hasOwn(CITY_TYPES,d.loai))continue;
      let hash=ranking(d.id),name;
      do{
        const a=CITY_FIRST[hash%32],b=CITY_LAST[(hash>>>7)%32];
        name=a+" "+b+" "+CITY_TYPES[d.loai];
        hash=(hash+0x9e3779b9)>>>0;
      }while(names.has(name));
      names.add(name);d.ten=d.ten_han=name;
    }
    return {slots,places,pairs};
  }
  function applyEdition(tt){
    const g=tt.game,w=g.env.world, map=tt.map,r=tt.state().run;
    const upper=isUpperMap(w.id),v=edition(r,upper);
    if(!r||!v.random||r.banDo!==w.id||!map?.data?.diaDanh)return;
    const {slot,diaDanh}=w.data;
    worldLayout(slot,diaDanh,v,upper,(x,y)=>w.quocGiaTai(x,y));
    // Native caches for navigation and labels were constructed from the
    // unshuffled records. Reindex once before the loading veil lifts.
    const c=g.env.content;
    const layout=new w.constructor(w.data,c.seaPoints.values(),c.havens.values());
    w.infoCache?.clear();w.majorCities=layout.majorCities;w.publicTeleports=layout.publicTeleports;
    for(const haven of w.havenSlots){
      if(!layout.hasSlot(haven.id))continue;
      const fresh=layout.slot(haven.id);haven.x=fresh.x;haven.y=fresh.y;
      const loc=w.diaDanh(haven.id);if(loc){loc.x=fresh.x;loc.y=fresh.y;}
    }
    map.slotByDiaDanh=new Map([...slot].sort((a,b)=>+!!a.co_dinh-+!!b.co_dinh).flatMap(p=>p.dia_danh?[[p.dia_danh,p.id]]:[]));
    for(const item of map.labels?.items??[]){
      const z=item.diaDanh;if(!z)continue;
      item.x=z.x;item.y=z.y;item.text=z.ten;
      if(item.label)item.label.text=z.ten;
    }
    if(map.nodes)map.nodes.runCache=undefined;
    map.diaDanhCache=undefined;map.pinCache=undefined;
    map.requestRender();
  }
  function continentNames(run,upper,pointsOverride){
    const {key}=edition(run,upper);
    const points=pointsOverride??(upper?[[968,212,"Tiên Giới"],[452,795,"Linh Giới"],[1485,812,"Ma Giới"]]:[[393,475,""],[737,718,""],[1458,521,""]]);
    const names=new Set();
    return points.map(([x,y,note],i)=>{
      let h=nameHash(key+"|chau|"+i),name;
      do{name=CITY_FIRST[h%32]+" "+CITY_LAST[(h>>>6)%32]+" "+(upper?"Vực":"Châu");h=(h+0x9e3779b9)>>>0;}while(names.has(name));
      names.add(name);return{x,y,note,name};
    });
  }
  // World-space geometry is paired with each rendered 4K sheet. Native
  // slot IDs and save IDs remain stable; all distances use the new points.
  const GEOGRAPHIES={"pham":[{"n":"Bàn Long Đại Lục","p":"LhacBwABbxBFCAAB0BOaCAABVROGCAABNA3vCQABeh/rBgABNCCSCAABTxewCQABrBY6CgABdjABFgECEhQiIgABQA+tGQAACRCpHwABOhC7GgABABY6CwABay+/FgECbTFqGAEDOzeqGwEDUTewFwEC6DMuGwEDbRLiGwABKTxJEwEDQDS+DgECGg6oDwAA5TCoFwEDIBHcGQAB6hRhHAABLzxXEgED0R8GGQABohjRHQAB2TnhFQEDQB6OGwABPDr2FAECpzxnEgEDVhgVHQABhBtpDAABzBx3GwABsB1kGwABSjqmFQEDBjPEFgECaAg0FgABNQ4/DgAA+AkYEQAA4B/OCQABORELGwABTDi7FQECkjuHFAEDmg3cEwAB/g2OHAAB2h6RCwABQB/RGQAB0BMLHAAB3gkjGAABYTcCEwECaDPAFAECng6yDgABxwxYDwAAkRrQHAABQzl/EgECFze/DwED2w61GAABUh0pHAABFTsZEwED5AimDQAA0RvlHAABoQacEQABoReyHQAB1g8MGgABJh1gHAABRDY1EAECqDnMFAEDTyIBGwAAlQrsCgABnjXcEAEDZSDcGAABdxRfHAABMC6ZFgEDmjpUFwEDEhgVHQAB5xyzGwABFjaDDwECkxQ/HQABqwnrCgABXBe4HQABBRNpDAABAA12HAABeTbFFAECljeMFAECcwqAEQAARBJCHQABSg1REgABsQm0FwABNBCeDQABOjhNEwECRQlrDQAAZg9xGQABejn5FQECRzj7FAEC5DMoFQECUDtEEwEC4hobHAABkTTWFQECizmvEgECKg7HDgABFx7UCwABPR9DCwABNx0nDAABExiEHQABADdJDwEDJzWjEQEC4Qz0HAAB3DPTEAECpw1wFAAB5DEnFwECTQxmHAABcRLWCwABiTSxFgECyjVUEAEDOR7fCQAAYh/kCAABNQhbDwAA7Tb7EQECzQ8sDQABHjjeEAECyREeGwABbx+BCgABuTNzDgECtBB9GwABdh3qGgABEjt4EgEDxQdwDAABlBBvHwAA5R8pCgABfhGMGQABSQclEgABsA/HGQAB6g+6DAABSAziEQAAHg2QEwABqBvKCwAB2DqdEwEDODaeDQEDxRBiDQABVy84FgEDjSAMGAABEgfhDQABoQzjGgAB7BKBCwAB2jTuDQECfR5dCwABngxoDgAARA83GQABQDV/EAECOjYuFwEC+AspGgABEQoKGQAB0B3ACwABew0HHwABZzGkFgECzw3gDQAAHA4YHgABtx8mCgABeBCOHQAA7h/CHAAAkzIzDQEDmQieEQAAshTCHAAB7w8uGQAB6hobDAABfg7JHAABGg6pDAAA0R+FCAABHSA0GAABRA5+CQABSTVPDwEDoTUlDgEC4DzNEgEDzhLdGwABlwhaFwABtxwbHAABQDc1FAECagx1GgABFCJQGAABCTIfFgECrg3hDwABFSA7CQABPR31GgAB2g6uDAABFzU0FwECyzqQEgEDhR+vCgABNQ1vFAABRw0TDwAB+B8YHAAAzhlZHgABKxBIGQABsgwgEwAAwQ1/CwAAjwwaHAABBQ0ECwAAXRb3HAABNDcqEQECfh2cGwABigyeEwABTQ0nDAAAoxiqHAABfBHDHwAAaDqqFgEDPRTzCwABrxUOHQAB8weDDgABeRYmHgABFQmkFwAB7x23GwAB1xt8HAAB/x9eGgABLRwqHAABqzivEwECJDU1FAEC6wyUEgAB5DPhFgECXR89CQABgzGjFAECVDJDFQECjQuPEgAA3B8ECwABsS1VFgEDpgwpFgABYBCwGQAB1AzFFgABmRsdHAABBzLLFgECKgkIGAABdzXeEQECsQsiCgABGR1NGwABGwsvGgABAjRvFAECkxMWDAABlx4uCwABqggUEwAAng2CFwABLDUSEQEDphkUHQABGhP4CwABYj2zEgEDlR0ACwABXhsCHQAB8i/uEQECKQsoFgAAoxqMHAAB9gseEwABBBRMCgAACx3VCwAB0xsXHAABNh9bHAAA0R5cCwAB2w40DgAATgzrDwAALSZRGAAB7zboFQEC0xQSHAABiBBKGgAB8CFwHQABDBC8GQABnQg5FQABlCNiGAABsAquDwAAtw+HGQAB4DKwEAECMxyPHAABMzmYFwEChzRUFgECCTq7FwEDPhivHAAB1iLEGAAB2w8FDAABCDX4FAECXTXFDQEDCQy+FAABHQ1SEQABNTcAFwECuR/0CQABUBRNHAABBBQlHQAB1y4DFgEDhzopFgED3TmyEQEDyw5HFwAB/wtKHAABbg2bDQABHzjlEwECUyKXHAABMTK+EwECBBWjHAABggnNDAAAIyBrGQABezB5FgED8R7vCgABaAdqDQAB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tQ1sGAABAAy2EwAACjfVEgECaRXhHAABQDphEgEDvhc+HQABvwl+DAAA9hs8DAABng6hCAAB/BbUHQABJRQ4HwAAtwyMEQAAzxd7HQABZDdpEAED7S8aFwECRhCoIAABQgsdEwAAjQ4pCQAB2QrYEAAA9xuNGwAB6xflHQABUBTvGwABiBRBBwABaiCoGQABkRo8HAABgRD+CgABvB51CQABnzlWFAECqjywFAEDtB+nCQABiC5ZFQED3SA1GQABGDRtEAEDGSBnCQABqAqOGAABDQ+FGgAAbxrNHQAB3x3BGgABgR42GwABphf6HAABRw2OEAABiRgJHQABVB9/GgABJTqGFAEC/zLqFAEC7hTdHAABahxRHAAB/gfUFAABTRbsHQABtQnGFAAA3xVyHQAB3ApWDQAAHQspFQABZTJNGAECuR+ACQABFjS2GQED1w5ZHgABsjXgGgEDDzrbEgEC3Dd2EQEC+jUWEwECETPFFQECcTZfEwECgTeMFgECGT2WFAED4DQMDQED3jrSFgED6jntEQEDzTclEwEC1xe0CgABBh+NCwABPxgOCwABLBdcCgABexfcCgABxRcoCwABvRc8CgABOBx4CwABYBO/CgABJRH+CAABfiCACQABIyHCFwAB5zP8DwECghfYCQABQTT4DQED6BP4CgABPhcFCgABGhLpDAABAA9AGgAAYw6YGgAALBByGgABDBHeCgAB+g9gGgABAg4HHQAAbgdKDgABngnaGAABMBGsCwAA/QoxCgABcBAoGQABUBSoCgABBRPrGwAB/AghFwABghHzCgAAiw6hGwAA1Qe8EQABkQjtCwABiw/2DQABNRG4DAAA/zM8GQEDkB9iHgABDzNPFwECNTKzFAECaxJfHAABBTPUFwECMDoaGAEDGDKnFQEDTBMaHAABEhNXHQABSDFtFwECmBMoHAABWzBVFwEDqRLnHAABORXZHQABBRMaHQABtR56GgABCBOvHAABLxN1HAAB2hnBCwABZxtRHAABoBvPGwABexybGwABdBS4HAABOxAEHwAAtQ+6HQABogs1GgABADZTFQECljY6EQEC/TjiGAEC8CBgGQABiB7yCQABtApAFgABIQyUGgABgA8HGQABgQwnFQAAhTASGAEDVjOXFwECSx41GwAB2hZTHQABHxVqHQAB7BhEHgAAOw53HQAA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5zXwDAEDnB/pBwABqBLAHQAAxhDEGgABrybNGQABxg74GQAA0wirDgAAdx22CwABjzOZDQEDmwqcGQABdhSyBwABQza2FgEChzClFwEDkxWgHQABdxG5HQAB3R6bGwAAxhKVHAABVDSaGwEDuCK6GgABYgg4FAABuQh1EgAA6QuzDgAA6RrHHAABtA9XGAABtzYeEAECyBDgIAABLgooCwABkjgdEgECvCfTGQABFRUeHwAAASKDGAABqQddFAABDRVEBwABGxFlHwAAqDJXEQECBQ72CAABWgvIFAAAMjV+GAECJA4wDQAADBF+HAAAKBUHHAABHg+tCgAB1xg7HQABpQvXGQABBg14DgAAEDoXEwECeB9eCwAB+zbDFgECUxhYHgABoBOjCwABawneDgAA3DfOEgECcDXPHAEC5S/DFgEDtxfYIAAACxIBHgAASTMFDgEDCx82CQABugsqFQAA3AkaEwABGB9tCwABqTN3FwECNB2sGwABtjtCEgEDMjQYFwECfzWzFAECGThUFAEChB9yGQABahb9CgABHRUDHQABqTm6EwECUw+QGAAB8g8+CgABFCGOGgABoxy6CwABlBA0BwABkAy0GwABpSCSGQABZh5LCgABMjf5GgEC1g/ZGgAAGx82GgABZSDZCAABTTijEQEDUTexEwECnSBrGgABjBIYIAABSzznEwEDQzMVEAEDnQ5ZGgAASTWPFQECwwknFgABwAwNEQAAewnODwAAcReAHAABATH1EAECpTQ8FQECDx8hCgAB+hJoIAABHjRqGAECKx8kGQABezhOFgECzi9dFgECDB/iCQABfRFSCQAAZiclGgABVCUzGgABERIRIAAAwzedEwED3Q2hFgABXTbyGgECbBCxGgABYTJhGQEDgRcsHQABkxe+HAABNxPlHwAAgDX7GwEDOhUwCgAB+TNqFgECby+NEgEDZx5fBwAB8yY9GgABEgk/FgAALB+KBwABwBIgHAABrx2TGwABqA+TGgABqjoUEgEDijZREgECGwiUFwAB5BZ4CgABxRTKHwAAZjbWFQECNDK8GAED6hAaGwAB+hFeGgAB1BVmBwABYzPuEAEDjh8TCgABHQ2UGgAAEx6JCwAB6jWPEwECMRCOGQAB1BWbHAABuBYCIgAApRPsIQABTQg2EgABCDlvFAECKDPSDAEDtgkcEgABfg0PHgAB4SD5GQABCx5IGwABCjNmDgECKzZ2GwECUw5fHgABkQ1vHgABGjvoFQEDmxFmCAAAzg+kGwAAxAxcDAAAcxJyHwAA8AmWEAABuTRsEwECjQl1GAABxTa/GgED2RvDGwAB/gnjDgAB8xJTHAABux3MCgABaQsDGgABFDOiDwEDzTBQFgED2xwjDAABrA2YFQABCzN0GQEDTRNxHwAA","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADIAoAA2QLAAOoDAAD7A0AAzAPAAN0EAADuBEAA/wSAANAFAADhBUAA2AeAAOkHwAD6CAAAywiAANwIwADtCQAA/glAAM8JwADgCgAA8QpAANMLAADkC0AA9QuAAMYMAADXDEAA6AyAAPkMwADKDUAA2w2AAOwNwAD9DgAAzg6AAN8OwADiAJEBMwDRAQQBUQEVAZEBJgHRATcCEQEIApEBGQLRASoDEQE7A1EBDAPRAR0EEQEuBFEBPwSRARAFEQE6CBEBCwiRARwI0QEtCREBPglRAQ8J0QEgChEBMQpRAQIK0QETCxEBJAtRATULkQEGDBEBFwxRASgMkQE5DNEBCg1RARsNkQEsDdEBPQ4RAQ4OkQEfDtEBMA8RAQEPkQEiAKIBcwDiAUQBYgFVAaIBZgHiAXcCIgFIAqIBWQLiAWoDIgF7A2IBSwiiAVwI4gFtCSIBfgliAU8J4gFgCiIBcQpiAUIK4gFTCyIBZAtiAXULogFGDCIBVwxiAWgMogF5DOIBSg1iAVsNogFsDeIBfQ4iAU4OogFfDuIBcA8iAUEPogFSD+IBYgCzAbMA8wGEAXMBlQGzAaYB8wG3AjMBiAKzAZkC8wGLCLMBnAjzAa0JMwG+CXMBjwnzAaAKMwGxCnMBggrzAZMLMwGkC3MBtQuzAYYMMwGXDHMBqAyzAbkM8wGKDXMBmw2zAawN8wG9DjMBjg6zAZ8O8wGwDzMBgQ+zAZIP8wGjEDMBogCEAjMAxAIEAUQCFQGEAiYBxAI3AgQCHAjEAi0JBAI+CUQCDwnEAiAKBAIxCkQCAgrEAhMLBAIkC0QCNQuEAgYMBAIXDEQCKAyEAjkMxAIKDUQCGw2EAiwNxAI9DgQCDg6EAh8OxAIwDwQCAQ+EAhIPxAIjEAQCIgCVAnMA1QJEAVUCVQGVAlwI1QJtCRUCfglVAk8J1QJgChUCcQpVAkIK1QJTCxUCZAtVAnULlQJGDBUCVwxVAmgMlQJ5DNUCSg1VAlsNlQJsDdUCfQ4VAk4OlQJfDtUCcA8VAkEPlQJSD9UCYxAVAnQQVQJFENUCYgCmArMA5gKEAWYCnAjmAq0JJgK+CWYCjwnmAqAKJgKxCmYCggrmApMLJgKkC2YCtQumAoYMJgKsDeYCvQ4mAo4OpgKfDuYCsA8mAoEPpgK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VAakIpgHpCLcCKQiIAqkImQLpCKoDKQiLCKkInAjpCK0JKQi+CWkIjwnpCKAKKQixCmkIggrpCJMLKQikC2kItQupCIYMKQiXDGkIqAypCLkM6QiKDWkImw2pCKwN6Qi9DikIjg6pCJ8O6QiwDykIgQ+pCJIP6QijECkItBBpCIUQ6QiWESkIpxFpCKIAugjzAPoIxAF6CNUBugjmAfoI9wI6CMgCugjZAvoI6gM6CPsDegjMA/oI+gg6CMsIugjcCPoI7Qk6CP4JegjPCfoI4Ao6CPEKegjCCvoI0ws6COQLegj1C7oIxgw6CNcMegjoDLoI+Qz6CMoNegjbDboI7A36CP0OOgjODroI3w76CPAPOgjBD7oI0g/6COMQOgj0EHoIxRD6CPMAywlEAUsJVQGLCWYBywl3AgsJSAKLCVkCywlqAwsJewNLCUwDywldBAsJWAeLCWkHywl6CAsJSwiLCVwIywltCQsJfglLCU8JywlgCgsJcQpLCUIKywlTCwsJZAtLCXULiwlGDAsJVwxLCWgMiwl5DMsJSg1LCVsNiwlsDcsJfQ4LCU4OiwlfDssJcA8LCUEPiwlSD8sJYxALCXQQSwlzANwJhAFcCZUBnAmmAdwJtwIcCYgCnAmZAtwJqgMcCbsDXAmMA9wJnQQcCa4EXAm/BJwJkAUcCaEFXAmyBZwJgwYcCZQGXAmlBpwJtgbcCYcHXAmYB5wJqQfcCboIHAmLCJwJnAjcCa0JHAm+CVwJjwncCaAKHAmxClwJtQucCYYMHAmXDFwJqAycCbkM3AmKDVwJmw2cCawN3Am9DhwJjg6cCZ8O3AmwDxwJgQ+cCZIP3Am","l":[[266.4,415.2,0],[1344,518.4,0]]},{"n":"Cửu Đảo","p":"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","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADIAoAA2QLAAOoDAAD7A0AAzAPAAN0EAADuBEAA/wSAANAFAADhBUAA8gWAAMMGAADUBkAA5QaAAPYGwADHB0AA2AeAAOkHwAD6CAAAywiAANwIwADtCQAA/glAAM8JwADgCgAA8QpAAMIKwADTCwAA5AtAAPULgADGDAAA1wxAAOgMgAD5DMAAyg1AANsNgADsDcAA/Q4AAM4OgADfDsAA8A8AAMEPgADSD8AA4xAAAPQQQADFEMAA1hEAAOcRQAD4EYAAyRIAAOIAkQEzANEBBAFRARUBkQEmAdEBNwIRAQgCkQEZAtEBKgMRATsDUQEMA9EBHQQRAS4EUQE/BJEBEAURASEFUQEyBZEBAwYRARQGUQElBpEBNgbRAQcHUQEYB5EBKQfRAToIEQELCJEBHAjRAS0JEQE+CVEBDwnRASAKEQExClEBAgrRARMLEQEkC1EBNQuRAQYMEQEXDFEBKAyRATkM0QEKDVEBGw2RASwN0QE9DhEBDg6RAR8O0QEwDxEBAQ+RARIP0QEjEBEBNBBRAQUQ0QEWEREBJxFRATgRkQEJEhEBIgCiAXMA4gFEAWIBVQGiAWYB4gF3AiIBSAKiAVkC4gFqAyIBewNiAUwD4gFdBCIBbgRiAX8EogFQBSIBYQViAXIFogFDBiIBVAZiAVgHogFpB+IBeggiAUsIogFcCOIBbQkiAX4JYgFPCeIBYAoiAXEKYgFCCuIBUwsiAWQLYgF1C6IBRgwiAVcMYgFoDKIBeQziAUoNYgFbDaIBbA3iAX0OIgFODqIBXw7iAXAPIgFBD6IBUg/iAWMQIgF0EGIBRRDiAVYRIgFnEWIBeBGiAUkSIgFiALMBswDzAYQBcwGVAbMBpgHzAbcCMwGIArMBmQLzAZ0EMwGuBHMBvwSzAZAFMwGhBXMBsgWzAboIMwGLCLMBnAjzAa0JMwG+CXMBjwnzAaAKMwGxCnMBggrzAbULswGGDDMBlwxzAagMswG5DPMBrA3zAb0OMwG0EHMBhRDzAZYRMwGnEXMBuBGzAYkSMwGiAIQCMwDEAgQBRAIVAYQCJgHEAi4ERAI/BIQCEAUEAiEFRAIcCMQCLQkEAj4JRAIPCcQCIAoEAigMhAI5DMQCCg1EAhsNhAIWEQQCJxFEAjgRhAIJEgQCIgCVAnMA1QJEAVUCVQGVAn8ElQJQBRUCYQVVAlwI1QJtCRUCfglVAkoNVQJbDZUCVhEVAmcRVQJ4EZUCSRIVAmIApgKzAOYChAFmApAFJgKhBWYCig1mApsNpgKnEWYCuBGmAokSJgKiALcC8wD3AuEFdwLbDbcC5xF3AvgRtwLJEjcC4gCIA3MAyANhBUgDbA3IA3gRiANJEggDYgCZA7MA2QOQBRkDoQVZA7IFmQOsDdkDuBGZA4kSGQOiAKoD0AUqA8MGKgPLCKoD7A3qA/0OKgPnEWoD+BGqA8kSKgPiALsEIQV7BDIFuwQDBjsECwi7BCwN+wQ9DjsEDg67BBYROwQnEXsEOBG7BAkSOwQiAIwEoQVMBKwNzAS9DgwEjg6MBJ8OzASwDwwEgQ+MBJIPzASjEAwEtBBMBIUQzASWEQwEpxFMBLgRjASJEgwEogCdBOEFXQTyBZ0E/Q4dBM4OnQTfDt0E8A8dBMEPnQTSD90E4xAdBPQQXQTFEN0E1hEdBOcRXQT4EZ0EyRIdBOIArgUzAO4FBAFuBRUBrgUmAe4FNwIuBRAFLgUhBW4FMgWuBQ4OrgUfDu4FMA8uBQEPrgUSD+4FIxAuBTQQbgUFEO4FFhEuBScRbgU4Ea4FCRIuBSIAvwVzAP8FRAF/BVUBvwVmAf8FdwI/BUgCvwVZAv8FagM/BWEFfwVyBb8FXw7/BXAPPwVBD78FUg//BWMQPwV0EH8FRRD/BVYRPwVnEX8FeBG/BUkSPwViAJAF8wDQBcQBUAXVAZAF5gHQBfcCEAXIApAF2QLQBcMGEAX0EFAFxRDQBdYREAXnEVAF+BGQBckSEAXiAKEGMwDhBgQBYQYVAaEGJgHhBjcCIQYUBmEGCwihBhwI4QYWESEGJxFhBjgRoQYJEiEGIgCyBnMA8gZEAXIGVQGyBmYB8gZUBnIGZQayBlwI8gZtCTIGZxFyBngRsgZJEjIGYgCDBvMAwwbEAUMG1QGDBuYBwwbUBkMG7QkDBv4JQwbPCcMG2w2DBvgRgwbJEgMG4gCUBzMA1AcEAVQHFQGUBxQGVAc+CVQHDwnUByAKFAc4EZQHCRIUByIApQdzAOUHRAFlB1JBrYd+CWUHTwnlB2AKJQdxCmUHSRIlB2IAtgezAPYHhAF2B5UBtgeDBjYHvgl2B48J9gegCjYHsQp2B70ONgeJEjYHogCHCDMAxwgEAUcIFQGHCA8JxwggCgcIMQpHCD0OBwg4EYcICRIHCCIAmAhzANgIRAFYCFUBmAhmAdgITwnYCGAKGAhxClgIfQ4YCE4OmAhnEVgIeBGYCEkSGAhiAKkIswDpCIQBaQiVAakIpgHpCLcCKQiIAqkImQLpCKoDKQiUBmkIjwnpCKAKKQi9DikIjg6pCJ8O6QiwDykIgQ+pCJIP6QiFEOkIlhEpCKcRaQi4EakIiRIpCKIAugjzAPoIxAF6CNUBugjmAfoI9wI6CMgCugjZAvoI6gM6CPsDegjDBjoI1AZ6COUGugj+CXoIzwn6COAKOgjxCnoI/Q46CM4OugjfDvoI8A86CMEPugjSD/oI4xA6CPQQegjFEPoI1hE6COcRegj4EboIyRI6COIAiwlzAMsJRAFLCVUBiwlmAcsJdwILCUgCiwlZAssJagMLCXsDSwlMA8sJfwSLCVAFCwlhBUsJcgWLCUMGCwlUBksJZQaLCXYGywltCQsJfglLCU8JywlgCgsJcQpLCUIKywlTCwsJbA3LCX0OCwlODosJXw7LCXAPCwlBD4sJUg/LCWMQCwl0EEsJRRDLCVYRCwlnEUsJeBGLCUkSCwliAJwJswDcCYQBXAmVAZwJpgHcCbcCHAmIApwJmQLcCaoDHAm7A1wJjAPcCZ0EHAmuBFwJvwScCZAFHAmhBVwJsgWcCYMGHAmUBlwJpQacCbYG3AmHB1wJmAecCa0JHAm+CVwJjwncCaAKHAmxClwJggrcCZMLHAmkC1wJtQucCbkM3AmKDVwJmw2cCawN3Am9DhwJjg6cCZ8O3AmwDxwJgQ+cCZIP3AmjEBwJtBBcCYUQ3AmWERwJpxFcCbgRnAmJEhwJg==","l":[[1152,432,0],[326.4,355.2,0],[429.6,741.6,0],[720,285.6,0],[801.6,801.6,0],[1257.6,830.4,0],[1586.4,304.8,0],[1632,739.2,0],[748.8,525.6,0]]},{"n":"Thiên Hà Nội Hải","p":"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","s":"mAcAA9wIAAMgCgADZAsAA6gMAAPsDQADMA8AA3QQAAO4EQAD/BIAA0AUAAOEFQADyBYAAwwYAANQGQADlBoAA9gbAAMcHQADYB4AA3AjAAO0JAAD+CUAAzwnAAOAKAADxCkAAwgrAANMLAADkC0AA9QuAAMYMAADXDEAA6AyAAPkMwADKDUAA2w2AAOwNwAD9DgAAzg6AAN8OwADwDwAAwQ+AANIPwADjEAAA9BBAAMUQwADEAVEBFQGRASYB0QE3AhEBCAKRARkC0QEqAxEBOwNRAQwD0QEdBBEBLgRRAT8EkQEQBREBIQVRATIFkQEDBhEBBgwRARcMUQEoDJEBOQzRAQoNUQEbDZEBLA3RAT0OEQEODpEBHw7RATAPEQEBD5EBEg/RASMQEQE0EFEBBRDRARYREQEnEVEBMwDiAUQBYgFVAaIBZgHiAXcCIgFIAqIBWQLiAWoDIgF7A2IBTAPiAV0EIgFuBGIBfwSiAVAFIgF5DOIBSg1iAVsNogFsDeIBfQ4iAU4OogFfDuIBcA8iAUEPogFSD+IBYxAiAXQQYgFFEOIBVhEiAWcRYgF4EaIBYgCzAbMA8wGEAXMBlQGzAaYB8wG3AjMBiAKzAZkC8wGqAzMBuwNzAYwD8wGdBDMBrgRzAZsNswGsDfMBvQ4zAY4OswGfDvMBsA8zAYEPswGSD/MBoxAzAbQQcwGFEPMBlhEzAacRcwG4EbMBiRIzAaIAhAIzAMQCBAFEAhUBhAImAcQCNwIEAggChAIZAsQCKgMEAjsDRAIMA8QCHQQEAg4OhAIfDsQCMA8EAgEPhAISD8QCIxAEAjQQRAIFEMQCFhEEAicRRAI4EYQCCRIEAiIAlQJzANUCRAFVAlUBlQJmAdUCdwIVAkgClQJZAtUCagMVAnsDVQJwDxUCQQ+VAlIP1QJjEBUCdBBVAkUQ1QJWERUCZxFVAngRlQJJEhUCYgCmArMA5gKEAWYClQGmAqYB5gK3AiYCiAKmApkC5gKSD+YCoxAmArQQZgKFEOYClhEmAqcRZgK4EaYCiRImAqIAtwLzAPcCxAF3AtUBtwLmAfcC9wI3AuMQNwL0EHcCxRD3AtYRNwLnEXcC+BG3AskSNwLiAIgDcwDIA0QBSANVAYgDZgHIA0UQyANWEQgDZxFIA3gRiANJEggDYgCZA7MA2QOEAVkDlQGZA5YRGQOnEVkDuBGZA4kSGQOiAKoD8wDqA8QBagPHB2oD2AeqA+kH6gP6CCoDywiqA9wI6gPtCSoD/glqA88J6gPgCioD8QpqA+cRagP4EaoDyRIqA+IAuwQzAPsEIQV7BDIFuwQDBjsEFAZ7BCUGuwQ2BvsEBwd7BBgHuwQpB/sEOgg7BAsIuwQcCPsELQk7BD4JewQPCfsEIAo7BDEKewQCCvsEEws7BCQLewQ1C7sEBgw7BCcRewQ4EbsECRI7BCIAjAS/BIwEkAUMBKEFTASyBYwEgwYMBJQGTASlBowEtgbMBIcHTASYB4wEqQfMBLoIDASLCIwEnAjMBK0JDAS+CUwEjwnMBKAKDASxCkwEggrMBJMLDASkC0wEtQuMBIYMDASXDEwEqAyMBLkMzAS4EYwEiRIMBIwD3QTdBB0E7gRdBP8EnQTQBR0E4QVdBPIFnQTDBh0E9gbdBMcHXQTpB90E+ggdBMsInQTcCN0E7QkdBP4JXQTPCd0E4AodBPEKXQTCCt0E0wsdBPULnQTGDB0E1wxdBOgMnQT5DN0Eyg1dBNsNnQTsDd0E+BGdBMkSHQT7A24FDAPuBR0ELgUuBG4FPwSuBRAFLgUhBW4FMgWuBRQGbgUlBq4FNgbuBSkH7gU6CC4FCwiuBRwI7gUtCS4FPgluBQ8J7gUgCi4FMQpuBQIK7gUTCy4FJAtuBTULrgUoDK4FOQzuBQoNbgUbDa4FLA3uBT0OLgUODq4FOBGuBQkSLgU7A38FTAP/BV0EPwVuBH8FfwS/BVAFPwVhBX8FcgW/BVQGfwVlBr8Fdgb/BUcHfwVYB78FaQf/BXoIPwVLCL8FXAj/BW0JPwV+CX8FTwn/BWAKPwVxCn8FQgr/BVMLPwVkC38FdQu/BUYMPwVXDH8FaAy/BXkM/wVKDX8FWw2/BWwN/wV9Dj8FTg6/BV8O/wVwDz8FeBG/BUkSPwVqAxAF+wNQBcwD0AXdBBAF7gRQBf8EkAXyBZAFwwYQBdQGUAXlBpAF9gbQBccHUAXYB5AF6QfQBfoIEAXLCJAF7QkQBeAKEAXxClAFwgrQBdMLEAXkC1AF9QuQBcYMEAXXDFAF6AyQBfkM0AXKDVAF2w2QBewN0AX9DhAFzg6QBd8O0AXwDxAF5xFQBfgRkAXJEhAFzAPhBh0EIQYuBGEGPwShBhAFIQYhBWEGMgWhBgMGIQYUBmEGJQahBjYG4QYHB2EGGAehBikH4QY6CCEGCwihBi0JIQY+CWEGDwnhBiAKIQYxCmEGAgrhBhMLIQYkC2EGNQuhBgYMIQYXDGEGKAyhBjkM4QYKDWEGGw2hBiwN4QY9DiEGDg6hBjgRoQYJEiEGLgRyBn8EsgZQBTIGYQVyBnIFsgZDBjIGVAZyBmUGsgZ2BvIGRwdyBlgHsgZpB/IGeggyBksIsgZcCPIGbQkyBn4JcgZPCfIGYAoyBnEKcgZCCvIGUwsyBmQLcgZ1C7IGRgwyBlcMcgZoDLIGSRIyBmIAgwblBoMG9gbDBscHQwbYB4MG6QfDBvoIAwbLCIMG3AjDBu0JAwb+CUMGzwnDBuAKAwbxCkMGwgrDBtMLAwbkC0MG9QuDBsYMAwbJEgMG4gCUBwcHVAcpB9QHOggUBwsIlAcJEhQHIgClB0kSJQd4EbYHiRI2B6IAhwg4EYcICRIHCCIAmAhnEVgIeBGYCEkSGAhiAKkIswDpCJYRKQinEWkIuBGpCIkSKQiiALoI8wD6CPQQegjFEPoI1hE6COcRegj4EboIyRI6COIAiwlzAMsJRAFLCVUBiwlSD8sJYxALCXQQSwlFEMsJVhELCWcRSwl4EYsJSRILCWIAnAmzANwJhAFcCZUBnAmmAdwJtwIcCYgCnAmZAtwJkAUcCaQLXAmfDtwJsA8cCYEPnAmSD9wJoxAcCbQQXAmFENwJlhEcCacRXAm4EZwJiRIcCY=","l":[[1178.4,259.2,0],[307.2,794.4,0]]},{"n":"Bạch Lĩnh Song Châu","p":"VBf7BgABJBO7BwABrxR5BwABxhQNCwABsQzaBgABXzNnCwEDbzbsCgEDGDcSEAEChzLdEAECdDRZFAECQydaGwEDJg8dFAAARxAAIwAB7A/vFQAASDEIEwECFTNLFgECuDKwFwECqjwTGgEDmjdQEwECYzWIGwEDPChWGAECB0NLEwECmjvgDQECbw8jEAAACzTDGwEDsiYbFQEDghZEGQABIULzDgEDRSdjFQEDVyqpFwEC5Dy5FQEDZy6FFQECsj+3EgECu0HTDwECbirlGAECCy8pDQEDyyzcFAEC4ifcFQEDp0ICFgEDmjkMFwECgArdFQABbRBTDgAACwvDEwAAcz7fDQED4hWgGQABwz7+EwECG0OUFAECAhN7FAAADQ5NHQABNTLYDAEDTjDDGwEDTxXLGQABBww2HAABlz2TEgECdDmDFAECABRCEwAAmw4yDwAAni7yGwEDUj80EgECzz5gDwECPxG4FgAAjS0hFgEC50IHDwEDRgrfDwAAkSw/FgECvwrUEQABiiivFQEC5hJqGQAABTDjGgEDWDvSDgECc0FoEAECkzRIGQECxwrnCQABQUBEDgEDGC/LGwEDIhbgGAABEjPjGQECEz8eFgEDpyyCHAEDdi+eGwEDTD3cDAED8hWFGwABVwnpCwABPSl5GAECuxRZDQAB/QyBHQABaD29FQECFTxCEwECbgxjEQAAgBSMHQABihW6EwABJgvQGwABmRR+EQAAQT4bEgECqQmqDgABGxXRFwAAqEDAFQECLz4rFQEDkTp2FgECI0D0EQECXC2MGwEDlDpgFwECgEE9EQECcxURFAABjjKCDQEDPjJYDQEDcjGLDQEDvyeDFQED9UARDgED6TvgEQECjw75HAAAbDouDwECURC2FgAAWTjJFgECzQxRHAABChYDEgABRDlvFwECpz/wDQEDFDRqDQECYjpZDAECnQmhEAABGj+QEQEC1xE0EQAACT6mEQECyRIfGwAAuTfrDAEC4TrsDAECqBN8GgAAxy8iGwEDKUFbDwEChgkpDQABXCaTGgEDVTR0CwEDbBayFgABUgpqEgABkhTQGAAAwxN0DgAA3w4+EgAA6BFbFAAALC+/DQEDj0HOEwECvz9KDQED4BVfDgAB8DTCGAECby83EwECrQhqDgABow27GwAA8haQEgABRjuSDAECFTMcDQEDvQs9DwAA4BPdGAAA/TwRDQEDpj3oFgEDTgxkHAABKgyDGwABpDAoDQEDOQ9hIQABGjb7FwEC8w95DwAAtQ6hIAABhDOvDQECliUtGgED4jIMGQECsjd/DQEC2wm9EgABbBU5GQAB0hUuFQABci8CDQEDUgwqHQABDw/nDgAApjinCwECNjELDQED9wtTCQABc0DKDQEDlTrfCwECl0J8DgEDLRV3GgABWAszGgABNi9JGwEDAz2REwECwQ0zHAABFDC9EgECFTdDGAEC7BISEQAAmDsuDQECISg2FgEDxBXeEgABvToPFgECxELCDgEDXTTWCwEDvhM1FQAAthScEwABeDMaGQECNCm0GwEDShZyGAAB2g3SFAAACA+/CwAALA0xHQAB7A6SCgAA7RVrFgAB7D3iDwECBC9rGwEDjRD8EwAAdA4MDQAAGihUGwED/hFuHwAA0UAJFwEDxRV1DAABaReXFgABOwlGDwABcClkHAEDjgvpGwABfC6/FgECeCzBFgECOzDqFgECFS6tGwED5z65FAEC5DnSEgECtg6AFQAAaznqFwECMTiFDQEC4jhGFQECqDcIFgECogttEgAAFTQVCwEDoi9rGwEDehM9FAAAORb+FwABFhN9FQAAqiuKFwEC3zaDFwECwwuzFgABVT3CEQECUwzZCgAABiiuFgEDtAv5GgABhDhjEgECVRW8EgABdzN5DgECjwsAEwAAXQ/FFAAAyj2jEAECJCfoFgEDbhQqDAAB+EEVDgED8jCwEAEClBV+GgABnDMtEwECaAybFwABlCdFFwEDExF7EAAA2RSwCQAAQTAQDQEDLCcOFgEDDTGnGAECvTO1CwED2BAMDwAABg3jDwAAZz6WDwECrDxPFAECYxViGwABVxKfGAAAjDPvGQECrRGZFwAApgkoFQABRTdZEQECFgyVDwAAmhJ7GgAAOTovEAECNyvZFgECnjy1FwEDGzt+FgECWD2GGAED+Cd5FwEDLzQeEwECuBTSEAAAmDpvFQEC8z4IDQEDYxJDFAAA2hTHFAABdTxHGAEDMTe5DAECeiaLFwEDwBTZHAABlDExGgECFD+3FQED3UG9DQEDHhBVFgAAwAtNHAABuBJMEwAADD60FAEC6zPXGgECfTgbFAECpCYqGgEDxwpSDgAA4S+fGwED9jCJGwEDtzRWCwEDDAryCwAB8RM6HQABfEL1EAECRy0iFwECxAgzDAABahWWFgABsDQ7FwECfzbOEQEC1EPgDwECzjvdDwECKQ23EQAAIQp3EAABQUMlFgEDtT/mEQECbQvpGgAB90APFQECzEKHDwED70AwEwECyjA0GgEC7xECFQAASxVkEwABGUGAFQEDTw9XGAAA1C8HDQEDLgvbEQABqRZuFwABZkI+DgED/gsEGwABKgnVFAABNQrWDgABswmhDAAB6TQqGgEC0DoxEQECykJBDgED6EB+EQECoEKAEwECjz5TFgEDCz5sDwECpw3iEgAAVDucDQECPiftGQEC8wk2DgABrzSEGQECqTRyGAECkApHEgABdDZ1FQEC9A49EQAAtzjYDAECfTGPEwECQRAgDwAAg0IeFAECsDwxFwEDjjZSDgEC4xRDDAAByT6LEAECRS+bFgEC+AzcCAABvj5/DgED4BbNFgAB3SnSGAECeRO6EwAAUjt7GQEDgAnAEwABQhAtEwAAfhXGFQABUBI4EgAA8DKEDAED9RS/EgAB4AvrGwABWj6UEAECewuGCQABsylHGAECoguyGgABdSYtGQEDrgzTGgABchXgHAABIjsWGAECLhVEEgABphTmCwABvg0tCwAAjRUOCwABsgluDwAB3xMXFAAAHTFNGQECeBSnDAABhRFBDwAAlhKfBwAB2jE+DQEDgw72HQABvSieGwECwwuvGwABeQ9wDwAAKBWPCwABPgooFAAByj1xFQED0zd8FgECZjvFCwEDky3JEwECPSeFFgED+ULaDQED3Qy1CwAAqTD8GgEDpzizFwECBED7DQEDkAyWFQAAJApiFgABqxMGFwAATQzmCAABhzELDgEDQBAsGQAANg+tEgAAqzCiDQEDbhTNFgAAijmZFgECZBAYFgAAHDE6GwEDMD52EwECDD5qFgEDUDMxFAEC5hH6FQAAODgnEAECZkDeEgECmEBvDQEDxRTgDAAB/y6eGAECSzVCFAECsDyHEQECMBaDFwABdRV4DQABsyu8FAECODaNFAECaxboFQABdgrOEwABlkAjFAECjw3rCwAAOBb+DAABBjokFQECETJ1FQECPz5xDQEDwBHVEwAAZAzLHAABEQ3ICgAAKBHkDAAAnTDHGwEDX0MwFQEDFgz9GQABAhN6FgAAzzmPDQECqzTuDAECigqPCgABbjnoDgEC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","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADIAoAA/wSAANAFAADhBUAA8gWAAMMGAADUBkAA5QaAAPYGwADHB0AA2AeAAOkHwAD6CAAAywiAANwIwADtCQAA/glAAM8JwADgCgAA8QpAAMIKwADTCwAA5AtAAPULgADGDAAA1wxAAOgMgAD5DMAAyg1AANsNgADsDcAA/Q4AAM4OgADfDsAA8A8AAMEPgADSD8AA4xAAAPQQQADFEMAA1hEAAOcRQAD4EYAA4gCRATMA0QEEAVEBFQGRASYB0QE3AhEBJQaRATYG0QEHB1EBGAeRASkH0QE6CBEBCwiRARwI0QEtCREBPglRAQ8J0QEgChEBMQpRAQIK0QETCxEBJAtRATULkQEGDBEBFwxRASgMkQE5DNEBCg1RARsNkQEsDdEBPQ4RAQ4OkQEfDtEBMA8RAQEPkQESD9EBIxARATQQUQEFENEBFhERAScRUQE4EZEBCRIRASIAogFzAOIBRAFiAVUBogFmAeIBdwIiAWUGogF2BuIBRwdiAVgHogFpB+IBeggiAUsIogFcCOIBbQkiAX4JYgFPCeIBYAoiAXEKYgFCCuIBUwsiAWQLYgF1C6IBRgwiAVcMYgFoDKIBeQziAUoNYgFbDaIBbA3iAX0OIgFODqIBXw7iAXAPIgFBD6IBUg/iAWMQIgF0EGIBRRDiAVYRIgFnEWIBeBGiAUkSIgFiALMBswDzAYQBcwGVAbMBpgHzAbcCMwG2BvMBhwdzAZgHswGpB/MBuggzAYsIswGcCPMBrQkzAb4JcwGPCfMBoAozAbEKcwGCCvMBkwszAaQLcwG1C7MBhgwzAZcMcwGoDLMBuQzzAYoNcwGbDbMBrA3zAb0OMwGODrMBnw7zAbAPMwGBD7MBkg/zAaMQMwG0EHMBhRDzAZYRMwGnEXMBuBGzAYkSMwGiAIQCMwDEAgQBRAIVAYQCNgbEAgcHRAIYB4QCKQfEAjoIBAILCIQCHAjEAi0JBAI+CUQCDwnEAiAKBAIxCkQCAgrEAhMLBAIkC0QCNQuEAgYMBAIXDEQCMA8EAgEPhAISD8QCIxAEAjQQRAIFEMQCFhEEAicRRAI4EYQCCRIEAiIAlQJzANUCRAFVAlUBlQJ2BtUCRwdVAlgHlQJpB9UCeggVAksIlQJcCNUCbQkVAn4JVQJPCdUCYAoVAnEKVQJCCtUCUwsVAmQLVQJ1C5UCRgwVAlIP1QJjEBUCdBBVAkUQ1QJWERUCZxFVAngRlQJJEhUCYgCmArMA5gKEAWYCtgbmAocHZgKYB6YCqQfmAroIJgKLCKYCnAjmAq0JJgK+CWYCoxAmArQQZgKFEOYClhEmAqcRZgK4EaYCiRImAqIAtwLzAPcCxAF3AuUGtwL2BvcC6Qf3AvoINwLLCLcC3Aj3Au0JNwLWETcC5xF3AvgRtwLJEjcC4gCIA3MAyANEAUgDVAZIA2UGiAN2BsgDRwdIA1gHiAN6CAgDSwiIA0kSCANiAJkDswDZA4QBWQOlBpkDtgbZA4cHWQOpB9kDuggZA4sImQOiAKoD8wDqA8QBagPlBqoD9gbqA8cHagPpB+oD+ggqA+IAuwQzAPsEBAF7BBUBuwQlBrsENgb7BAcHewQYB7sEKQf7BCIAjASzAMwEhAFMBJUBjASlBowEtgbMBIcHTASYB4wEqQfMBKIAnQTzAN0ExAFdBNUBnQTlBp0E9gbdBMcHXQTYB50E6QfdBOIArgUzAO4FBAFuBRUBrgUUBm4FJQauBTYG7gUHB24FGAeuBSkH7gUJEi4FIgC/BXMA/wVEAX8FVQG/BWUGvwV2Bv8FRwd/BVgHvwVpB/8Fegg/BUkSPwViAJAF8wDQBcQBUAXVAZAF5QaQBfYG0AXHB1AF2AeQBekH0AX6CBAFywiQBdwI0AX4EZAFyRIQBeIAoQYzAOEGBAFhBhUBoQYmAeEGJQahBjYG4QYHB2EGGAehBikH4QY6CCEGCwihBicRYQY4EaEGCRIhBiIAsgZzAPIGRAFyBlUBsgZmAfIGZQayBnYG8gZHB3IGWAeyBmkH8gZ6CDIGSwiyBmMQMgZ0EHIGRRDyBlYRMgZnEXIGeBGyBkkSMgZiAIMG8wDDBsQBQwbVAYMG5gHDBtQGQwblBoMG9gbDBscHQwbYB4MG6QfDBvoIAwbLCIMG4xADBvQQQwbFEMMG1hEDBucRQwb4EYMGyRIDBuIAlAczANQHBAFUBxUBlAcmAdQHFAZUByUGlAcHB1QHGAeUBykH1Ac6CBQHCwiUBxwI1AcSD9QHIxAUBzQQVAcFENQHFhEUBycRVAc4EZQHCRIUByIApQdzAOUHRAFlB1UBpQdmAeUHdwIlB1QGZQdlBqUHdgblB0cHZQdYB6UHaQflB3oIJQdLCKUHXAjlB20JJQd9DiUHTg6lB18O5QdwDyUHQQ+lB1IP5QdjECUHdBBlB0UQ5QdWESUHZxFlB3gRpQdJEiUHYgC2B7MA9geEAXYHlQG2B6YB9ge3AjYHiAK2B4MGNgeUBnYHpQa2B7YG9geYB7YHqQf2B7oINgeLCLYHnAj2B60JNge+CXYHrA32B70ONgeODrYHnw72B7APNgeBD7YHkg/2B6MQNge0EHYHhRD2B5YRNgenEXYHuBG2B4kSNgeiAIcIMwDHCAQBRwgVAYcIJgHHCDcCBwgIAocIGQLHCAMGBwgUBkcIJQaHCDYGxwgYB4cIKQfHCDoIBwgcCMcILQkHCD4JRwgPCccIIAoHCCQLRwg1C4cIBgwHCBcMRwgKDUcIGw2HCCwNxwg9DgcIDg6HCB8OxwgwDwcIAQ+HCBIPxwgjEAcINBBHCAUQxwgWEQcIJxFHCDgRhwgJEgcIIgCYCHMA2AhEAVgIVQGYCGYB2Ah3AhgISAKYCEMGGAhUBlgIZQaYCHYG2AhHB1gIeggYCFwI2AhtCRgIfglYCE8J2AhgChgIcQpYCEIK2AhTCxgIZAtYCHULmAhGDBgIVwxYCGgMmAh5DNgISg1YCFsNmAhsDdgIfQ4YCE4OmAhfDtgIcA8YCEEPmAhSD9gIYxAYCHQQWAhFENgIVhEYCGcRWAh4EZgISRIYCGIAqQizAOkIhAFpCJUBqQimAekItwIpCIgCqQiZAukIlAZpCKUGqQi2BukIhwdpCJgHqQipB+kIuggpCIsIqQicCOkIrQkpCL4JaQiPCekIoAopCLEKaQiCCukIkwspCKQLaQi1C6kIhgwpCJcMaQioDKkIuQzpCIoNaQibDakIrA3pCL0OKQiODqkInw7pCLAPKQiBD6kIkg/pCKMQKQi0EGkIhRDpCJYRKQiiALoI8wD6CMQBegjVAboI5gH6CPcCOgjIAroI2QL6CMMGOgjUBnoI5Qa6CPYG+gjHB3oI2Ae6COkH+gj6CDoIywi6CNwI+gjtCToI/gl6CM8J+gjgCjoI8Qp6CMIK+gjTCzoI5At6CPULugjGDDoI1wx6COgMugj5DPoIyg16CNsNugjsDfoI/Q46CM4OugjfDvoI8A86CMEPugjSD/oI4xA6CPQQegjFEPoI8wDLCUQBSwlVAYsJZgHLCXcCCwlIAosJWQLLCWoDCwlyBYsJQwYLCVQGSwllBosJdgbLCUcHSwlYB4sJaQfLCXoICwlLCIsJXAjLCW0JCwl+CUsJTwnLCWAKCwlxCksJQgrLCVMLCwlkC0sJdQuLCUYMCwlXDEsJaAyLCXkMywlKDUsJWw2LCWwNywl9DgsJTg6LCV8OywlwDwsJQQ+LCVIPywljEAsJcwDcCYQBXAmVAZwJpgHcCbcCHAmIApwJmQLcCaoDHAm7A1wJkAUcCaEFXAmyBZwJgwYcCZQGXAmlBpwJtgbcCYcHXAmYB5wJqQfcCYsInAmcCNwJrQkcCb4JXAmPCdwJoAocCbEKXAmCCtwJkwscCaQLXAm1C5wJhgwcCZcMXAmoDJwJuQzcCYoNXAmbDZwJrA3cCb0OHAmODpwJnw7cCY=","l":[[424.8,415.2,0],[1404,475.2,0]]},{"n":"Huyền Nham","p":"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","s":"7A0AAzAPAAN0EAADuBEAA/wSAANAFAADhBUAA8gWAAMMGAADUBkAA5QaAAPYGwADPCcAA4AoAAPEKQADCCsAA0wsAAOQLQAD1C4AAxgwAANcMQADoDIAA6gMRATsDUQEMA9EBHQQRAS4EUQE/BJEBEAURASEFUQEyBZEBAwYRARQGUQEgChEBMQpRAQIK0QETCxEBJAtRATULkQEGDBEBFwxRASgMkQE5DNEBCg1RARsNkQEsDdEBPQ4RAQ4OkQEfDtEBMA8RAQEPkQEqAyIBewNiAUwD4gFdBCIBbgRiAX8EogFQBSIBYQViAXIFogFxCmIBQgriAVMLIgFkC2IBdQuiAUYMIgFXDGIBaAyiAXkM4gFKDWIBWw2iAWwN4gF9DiIBTg6iAV8O4gFwDyIBQQ+iAVIP4gFjECIBdBBiAWoDMwG7A3MBjAPzAZ0EMwGuBHMBvwSzAZAFMwGhBXMBggrzAZMLMwGkC3MBtQuzAYYMMwGXDHMBqAyzAbkM8wGKDXMBmw2zAawN8wG9DjMBjg6zAZ8O8wGwDzMBgQ+zAZIP8wGjEDMBtBBzAYUQ8wGWETMBpxFzAaoDBAI7A0QCDAPEAh0EBAIuBEQCPwSEAhAFBAITCwQCJAtEAjULhAIGDAQCFwxEAigMhAI5DMQCCg1EAhsNhAIsDcQCPQ4EAg4OhAIfDsQCMA8EAgEPhAISD8QCIxAEAjQQRAIFEMQCFhEEAicRRAI4EYQCCRIEAhkC1QJqAxUCewNVAkwD1QJdBBUCbgRVAn8ElQJQBRUCUwsVAmQLVQJ1C5UCRgwVAlcMVQJoDJUCeQzVAkoNVQJbDZUCbA3VAn0OFQJODpUCXw7VAnAPFQJBD5UCUg/VAmMQFQJ0EFUCRRDVAlYRFQJnEVUCeBGVAkkSFQJZAuYCqgMmArsDZgKMA+YCnQQmAq4EZgK/BKYCkAUmApMLJgKkC2YCtQumAoYMJgKXDGYCqAymArkM5gKKDWYCmw2mAqwN5gK9DiYCjg6mAp8O5gKwDyYCgQ+mApIP5gKjECYCtBBmAoUQ5gKWESYCpxFmArgRpgKJEiYCiAK3AtkC9wLqAzcC+wN3AswD9wLdBDcC7gR3Av8EtwLQBTcC0ws3AuQLdwL1C7cCxgw3AtcMdwLoDLcC+Qz3AsoNdwLbDbcC7A33Av0ONwLODrcC3w73AvAPNwLBD7cC0g/3AuMQNwL0EHcCxRD3AtYRNwLnEXcC+BG3AskSNwLmAcgDdwIIA0gCiANZAsgDagMIA3sDSANMA8gDXQQIA24ESAN/BIgDUAUIA0IKyANTCwgDWw2IA2wNyAN9DggDTg6IA18OyANwDwgDQQ+IA1IPyANjEAgDdBBIA0UQyANWEQgDZxFIA3gRiANJEggDVQGZA6YB2QO3AhkDiAKZA5kC2QOqAxkDuwNZA4wD2QOdBBkDrgRZA78EmQOQBRkDoQVZA6MQGQO0EFkDhRDZA5YRGQOnEVkDuBGZA4kSGQOEAWoD1QGqA+YB6gP3AioDyAKqA9kC6gPqAyoD+wNqA8wD6gPdBCoD7gRqA/8EqgPQBSoD4QVqA/IFqgPWESoD5xFqA/gRqgPJEioD8wD7BAQBewQVAbsENwI7BAgCuwQZAvsEKgM7BDsDewQMA/sEHQQ7BC4EewQ/BLsEEAU7BCEFewQyBbsEAwY7BBgHuwQpB/sEJxF7BDgRuwQJEjsEIgCMBLMAzASEAUwElQGMBLcCDASIAowEmQLMBKoDDAS7A0wEjAPMBJ0EDASuBEwEvwSMBJAFDAShBUwEsgWMBJgHjASpB8wEuggMBJwIzAS4EYwEiRIMBKIAnQTzAN0ExAFdBNUBnQTmAd0E9wIdBNkC3QTqAx0E+wNdBOEFXQT6CB0E+BGdBMkSHQTiAK4FMwDuBQQBbgUVAa4FJgHuBTcCLgUIAq4FGQLuBQsIrgUJEi4FIgC/BXMA/wVEAX8FVQG/BWYB/wVIAr8FSRI/BWIAkAXzANAFxAFQBdUBkAXmAdAF9wIQBckSEAXiAKEGMwDhBgQBYQYVAaEGJgHhBhwI4QY4EaEGCRIhBiIAsgZzAPIGRAFyBlUBsgZcCPIGbQkyBmcRcgZ4EbIGSRIyBmIAgwbzAMMGxAFDBtUBgwbcCMMG7QkDBv4JQwb4EYMGyRIDBuIAlAczANQHBAFUBxUBlAcmAdQHHAjUBy0JFAc+CVQHDwnUBzgRlAcJEhQHIgClB3MA5QdEAWUHVQGlB2YB5QdtCSUHfgllB08J5QdgCiUHcQplB0IK5QdTCyUHZAtlB2cRZQd4EaUHSRIlB2IAtgezAPYHhAF2B5UBtgemAfYHtwI2B74JdgePCfYHoAo2B7EKdgeCCvYHkws2B5YRNgenEXYHuBG2B4kSNgeiAIcIMwDHCAQBRwgVAYcIJgHHCDcCBwgIAocIPglHCA8JxwggCgcIMQpHCAUQxwgWEQcIJxFHCDgRhwgJEgcIIgCYCHMA2AhEAVgIVQGYCGYB2Ah3AhgISAKYCFkC2AhtCRgIfglYCE8J2AhgChgIcA8YCGMQGAh0EFgIRRDYCFYRGAh4EZgISRIYCGIAqQizAOkIhAFpCJUBqQimAekItwIpCIgCqQiZAukIqgMpCLsDaQicCOkIrQkpCL4JaQiPCekIoAopCLAPKQiBD6kIkg/pCKMQKQi0EGkIhRDpCJYRKQinEWkIuBGpCIkSKQiiALoI8wD6CMQBegjVAboI5gH6CPcCOgjIAroI2QL6COoDOgj7A3oIzAP6CN0EOgjuBHoI/wS6CNAFOgjhBXoI8gW6CMsIugjcCPoI7Qk6CP4JegjPCfoI8A86CMEPugjSD/oI4xA6CPQQegjFEPoI1hE6COcRegj4EboIyRI6COIAiwlzAMsJRAFLCVUBiwlmAcsJdwILCUgCiwlZAssJagMLCXsDSwlMA8sJXQQLCW4ESwl/BIsJUAULCWEFSwlyBYsJQwYLCVQGSwllBosJdgbLCUcHSwlpB8sJeggLCUsIiwlcCMsJbQkLCX4JSwlPCcsJcA8LCUEPiwlSD8sJYxALCXQQSwlFEMsJVhELCWcRSwl4EYsJSRILCXMA3AmEAVwJlQGcCaYB3Am3AhwJiAKcCZkC3AmqAxwJuwNcCYwD3AmdBBwJrgRcCb8EnAmQBRwJoQVcCbIFnAmDBhwJlAZcCaUGnAm2BtwJhwdcCZgHnAmpB9wJuggcCYsInAmcCNwJrQkcCb4JXAmPCdwJoAocCbAPHAmBD5wJkg/cCaMQHAm0EFwJhRDcCZYRHAmnEVwJuBGcCYkSHAm","l":[[890.4,252,0],[1531.2,585.6,0],[1291.2,900,0],[648,691.2,0]]}],"upper":[{"n":"Vân Cung Hải Đồ","p":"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","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADIAoAA2QLAAOoDAAD7A0AAzAPAAN0EAADuBEAA/wSAANAFAADhBUAA8gWAAMMGAADUBkAA5QaAAPYGwADHB0AA2AeAAOkHwAD6CAAAywiAANwIwADtCQAA/glAAM8JwADgCgAA8QpAAMIKwADTCwAA5AtAAPULgADGDAAA7A3AAP0OAADODoAA3w7AAPAPAADBD4AA0g/AAOMQAAD0EEAAxRDAANYRAADnEUAA+BGAAMkSAADiAJEBMwDRAQQBUQEVAZEBJgHRATcCEQEIApEBGQLRASoDEQE7A1EBDAPRAR0EEQEuBFEBPwSRARAFEQEhBVEBMgWRAQMGEQEUBlEBJQaRATYG0QEHB1EBGAeRASkH0QE6CBEBCwiRARwI0QEtCREBPglRAQ8J0QEgChEBIxARATQQUQEFENEBFhERAScRUQE4EZEBCRIRASIAogFzAOIBRAFiAVUBogFmAeIBdwIiAUgCogFZAuIBagMiAXsDYgFMA+IBXQQiAW4EYgF/BKIBUAUiAWEFYgFyBaIBQwYiAVQGYgFlBqIBdgbiAUcHYgFYB6IBaQfiAXoIIgFLCKIBXAjiAW0JIgF+CWIBTwniAXQQYgFFEOIBVhEiAWcRYgF4EaIBSRIiAWIAswGzAPMBhAFzAZUBswGmAfMBtwIzAYgCswGZAvMBqgMzAbsDcwGDBjMBlAZzAaUGswG2BvMBhwdzAZgHswGpB/MBuggzAYsIswGcCPMBrQkzAb4JcwG4EbMBiRIzAaIAhAIzAMQCBAFEAhUBhAImAcQCNwIEAggChAIZAsQCKgMEAiUGhAI2BsQCBwdEAhgHhAIpB8QCOggEAgsIhAIcCMQCLQkEAgkSBAIiAJUCcwDVAkQBVQJVAZUCdgbVAkcHVQJYB5UCaQfVAnoIFQJLCJUCXAjVAm0JFQJiAKYCswDmAoQBZgKHB2YCmAemAqkH5gK6CCYCiwimApwI5gKtCSYCogC3AscHdwLYB7cC6Qf3AvoINwLLCLcC3Aj3Au0JNwLiAIgDWAeIA2kHyAN6CAgDSwiIA1wIyANtCQgDYgCZA5gHmQOpB9kDuggZA4sImQOcCNkDrQkZA4kSGQOiAKoD2AeqA+kH6gP6CCoDywiqA9wI6gPtCSoD/glqA/gRqgPJEioD4gC7BAcHewQYB7sEKQf7BDoIOwQcCPsELQk7BD4JewQPCfsEIxA7BDQQewQFEPsEFhE7BCcRewQ4EbsECRI7BDYGzASHB0wEmAeMBKkHzAS6CAwEiwiMBK0JDAS+CUwEjwnMBKAKDASxCkwEggrMBJMLDASkC0wEtQuMBJsNjASsDcwEvQ4MBI4OjASfDswEsA8MBIEPjASSD8wEoxAMBLQQTASFEMwElhEMBKcRTAS4EYwEiRIMBJAFHQThBV0E8gWdBMMGHQTlBp0E9gbdBMcHXQTYB50E6QfdBPoIHQTLCJ0E7QkdBP4JXQTPCd0E4AodBPEKXQTCCt0E0wsdBOQLXQT1C50ExgwdBNcMXQToDJ0E+QzdBMoNXQTbDZ0E7A3dBP0OHQTODp0E3w7dBNIP3QTjEB0E9BBdBMUQ3QTnEV0E+BGdBMkSHQT/BK4FEAUuBSEFbgUyBa4FAwYuBRQGbgUlBq4FNgbuBQcHbgUYB64FKQfuBQsIrgUcCO4FLQkuBT4JbgUPCe4FIAouBTEKbgUbDa4FLA3uBT0OLgUODq4FHw7uBTAPLgUBD64FEg/uBSMQLgU0EG4FBRDuBScRbgU4Ea4FCRIuBRAFPwVhBX8FcgW/BUMGPwVUBn8FZQa/BXYG/wVHB38FWAe/BWkH/wVLCL8FXAj/BW0JPwV+CX8FfQ4/BU4OvwVfDv8FYxA/BXQQfwVFEP8FVhE/BWcRfwV4Eb8FSRI/BXIFkAXHB1AF2AeQBekH0AX6CBAFywiQBdwI0AXtCRAF1hEQBecRUAX4EZAFyRIQBeIAoQYYB6EGKQfhBjoIIQYLCKEGHAjhBicRYQY4EaEGCRIhBiIAsgZpB/IGeggyBksIsgZ4EbIGSRIyBmIAgwbpB8MG+ggDBssIgwbJEgMG4gCUBzMA1AcpB9QHOggUBwkSFAciAKUHcwDlB2kH5Qd6CCUHSRIlB2IAtgezAPYHhAF2B6kH9ge6CDYHuBG2B4kSNgeiAIcIMwDHCAQBRwgVAYcIGAeHCDoIBwgCUfNHyRIHCCIAmAhzANgIRAFYCFUBmAhYB5gIaQfYCHoIGAhLCJgISRIYCGIAqQizAOkIhAFpCJUBqQimAekItgbpCIcHaQiYB6kIqQfpCLoIKQiLCKkInAjpCK0JKQiiALoI8wD6CMQBegjVAboI5gH6CPcCOgjUBnoI5Qa6CPYG+gjHB3oI2Ae6COkH+gj6CDoIywi6CNwI+gjtCToI/gl6CM8J+gjJEjoI4gCLCXMAywlEAUsJVQGLCWYBywl3AgsJSAKLCVAFCwlhBUsJcgWLCUMGCwlUBksJZQaLCXYGywlHB0sJWAeLCWkHywl6CAsJSwiLCVwIywltCQsJfglLCU8JywlgCgsJeBGLCUkSCwliAJwJswDcCYQBXAmVAZwJpgHcCbcCHAmIApwJmQLcCaoDHAm/BJwJkAUcCaEFXAmyBZwJgwYcCZQGXAmlBpwJtgbcCYcHXAmYB5wJqQfcCboIHAmLCJwJnAjcCa0JHAm+CVwJjwncCaAKHAmxClwJggrcCbkM3AmKDVwJsA8cCYEPnAmSD9wJlhEcCacRXAm4EZwJiRIcCY=","l":[[1303.2,271.2,1],[384,753.6,2],[1216.8,770.4,3]]},{"n":"Linh Uyên Đảo Tự","p":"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wjSyBwEBETiOCQEATi8YDQEBKUXgFAUBuzD+DgEBDTCyDAEAaj3OIAMBP0OiGgMBUTGbDgEB90JjFgUBZDYECgEA5jPYDwEB2DP/CgEAPzJkCQEBoz7sFwMBoT6pCQEBNTmEEgEAODZAEgEBADsiCgEAoC80CwEBLzOjDwEBKzvlHwMBRztNCAEBhS7ADQEB8UTsFQUBrzKjCgEA50X0EAUBajSjCAEBfjb7EQEBaTByDgEB0TMOCgEAETE6DAEAczGLDwEB9zEDEAEBsjWkBwEB9TCuDQEA5DVUJQQBFj1dIAMBuTIUCQEBUDQHJQQBPDUZCAEBFjOACAEB5ERjEgUAMTB7DQEB2zYsEgEBGzeXCAEAnjxjIAMBXjrbCQEAhjDLCgEBJjjNIAQB/TTvEAEBJDKBDwEBUzMNCAEBiD5VGAMAzDP3DgEBMjsDCQEBlEAFGAMBV0QMFgUB50BDGAMBSzQfCAEBYzVeCQEAHjASDwEB/zapCQEAEjLZCwEAeDfjIAQB1zdpBwEA6TjaCAEA6kTeEwUBuTI4EAEB6UN+EgUB5TEhDQEA7zynCAEBKDcFEwEB2yy0GAID0BYYIwIDFyniFQIDJCqoIgIDuSJEFwIC0yqwHgIClhg9FgID/SMZJAIDNhbrIAIDZhPLHAICZCxuFwIDzhRhFwID4iXsFwICtihuGQIC7R2+FAICNx7MIwIDxyuZFwID8iUSIQICYCJdEwIDKixvHwIC4ikbFgID0hrNIwIDiimeHwICGyZyFQIDjxQCHgIDZyuMFgIDJSB4GAIC+iB5IwIDrBzqFQICoBYhIgIDSRXjHgIDpShHGgICRSmsFwIC2CTAIwIDiCNeFwICZxlWIwIDGxiFFwICaiBOFgIC3CoEHAICnRciGAICHx1+IwIDxSI/JAIDRSONEwIDOCG/IQICdBRfHAIC8RXgGQICWiVGIQICMxcUIwIDFSmhHgIC5StCGgICtyvZIgID6SfCGQICaCVAJAIDnhWXGwICKB3pIgIC9iuQGAIDLB9YIQICZxY6IAID5yb2FQIDUyTEFAIDsSrKFgID2x07FgICVydHFgIDnyWeGAICCCZmHwICcCyYIQIDrCikIAICpSAuEwID4SkqFwID3hlGFwICOioHIQIC6SRZIwIC3itSGwIDICIcGQICzSCwGQICUhVMGgICLxSRHgID/SY7GgICkRwBFwICYBb3FwICUB/nFwICLSMtGQICDCmRGwIC6yaIIAICayTfEwIDFx8zFgIC+BZ6GAICCizhHQICAxrZIwID0RgjGAICrRX7HAICOinoFgID9yuWFgIDeSVTFQIDnSOpJAICoiFiIgICKxYvHwIDIieFGAICJyd3HQICQyPvGQICJiHzFgICUBQcGwICvykgHQICsCpIIAICwCKgIgICXisaFwIDDhd1FgICAiMBIgICuxZPIQIDWxeFIQIDmyP0FAIDuCTCFgICTiUWGgIC4SkcGgICjBvQIwID1iXDIwIDBCLKIAICFyjwFQIDTSjQFgIDghZEFgIDOixgGQIDpBbXGQIC+CzAGgIDcyc0HAICoistHAIDGSckIgID7iYAIwIDqiMbIQICjx63FwICoSkUHgICsieOIAICbB3eIQIC","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADQBQAA4QVAAPIFgADDBgAA1AZAAOUGgAD2BsAAxwdAANgHgADpB8AA+ggAAMsIgADcCMAA7QkAAP4JQADPCcAA4AoAAPEKQADCCsAA0wsAAOQLQAD1C4AAxgwAANcMQADoDIAA+QzAAMoNQADbDYAA7A3AAP0OAADODoAA3w7AAPAPAADBD4AA0g/AAOMQAAD0EEAAxRDAANYRAADnEUAA+BGAAMkSAADiAJEBMwDRAQQBUQEVAZEBKQfRAToIEQELCJEBHAjRAS0JEQE+CVEBDwnRASAKEQExClEBAgrRARMLEQEkC1EBNQuRAQYMEQEXDFEBKAyRATkM0QEKDVEBPQ4RAQ4OkQEfDtEBMA8RAQEPkQESD9EBIxARATQQUQEFENEBFhERAScRUQE4EZEBCRIRASIAogFzAOIBRAFiAUsIogFcCOIBbQkiAX4JYgFPCeIBYAoiAXEKYgFCCuIBUwsiAWQLYgF1C6IBRgwiAVcMYgFBD6IBUg/iAWMQIgF0EGIBRRDiAVYRIgFnEWIBeBGiAUkSIgFiALMBswDzAZwI8wGtCTMBvglzAY8J8wGgCjMBsQpzAYIK8wGTCzMBpAtzAbULswGGDDMBoxAzAbQQcwGFEPMBlhEzAacRcwG4EbMBiRIzAaIAhAIcCMQCLQkEAj4JRAIPCcQCIAoEAjEKRAICCsQCEwsEAiQLRAI0EEQCBRDEAhYRBAInEUQCOBGEAgkSBAIiAJUCbQkVAn4JVQJPCdUCYAoVAnEKVQJCCtUCUwsVAkUQ1QJWERUCZxFVAngRlQJJEhUCYgCmAq0JJgK+CWYCjwnmAqAKJgKxCmYCggrmApYRJgKnEWYCuBGmAokSJgKtCTcC/gl3As8J9wLgCjcC8Qp3AsIK9wLWETcC5xF3AvgRtwLJEjcC4gCIA20JCAN+CUgDTwnIA2AKCANxCkgDQgrIA2cRSAN4EYgDSRIIA2IAmQOcCNkDrQkZA74JWQOPCdkDoAoZA7EKWQOCCtkDiRIZA6IAqgPzAOoDwwYqA8sIqgPcCOoD7QkqA/4JagPPCeoD4AoqA/EKagPCCuoD0wsqA+IAuwQzAPsEBAF7BAgCuwQZAvsEKgM7BDsDewQMA/sEIQV7BDIFuwQDBjsEFAZ7BCUGuwQtCTsEPgl7BA8J+wQgCjsEMQp7BAIK+wQTCzsEJAt7BCIAjASzAMwEhAFMBJUBjASmAcwEtwIMBIgCjASZAswEqgMMBLsDTASMA8wEnQQMBK4ETAS/BIwEkAUMBKEFTASyBYwEgwYMBI8JzASgCgwEsQpMBIIKzASTCwwEpAtMBLULjASGDAwEogCdBPMA3QTEAV0E1QGdBOYB3QT3Ah0EyAKdBNkC3QTqAx0E+wNdBN0EHQTuBF0E/wSdBNAFHQTgCh0E8QpdBMIK3QTTCx0E5AtdBPULnQTGDB0E1wxdBOgMnQT5DN0E4gCuBTMA7gUEAW4FFQGuBSYB7gU3Ai4FCAKuBRkC7gUqAy4FOwNuBR0ELgUuBG4FNQuuBQYMLgUXDG4FKAyuBTkM7gUiAL8FcwD/BUQBfwVVAb8FZgH/BXcCPwVIAr8FWQL/BWoDPwV7A38FTAP/BV0EPwVGDD8FVwx/BWgMvwV5DP8FSg1/BWIAkAXzANAFxAFQBdUBkAXmAdAF9wIQBcgCkAXZAtAF6gMQBcYMEAXXDFAF6AyQBfkM0AXKDVAF2w2QBewN0AXiAKEGMwDhBgQBYQYVAaEGJgHhBjcCIQYIAqEGGQLhBioDIQY7A2EGDAPhBjkM4QYKDWEGGw2hBgkSIQYzAPIGRAFyBlUBsgZmAfIGdwIyBkgCsgZZAvIGagMyBnsDcgZMA/IGVwxyBmgMsgZ5DPIGSg1yBmcRcgZ4EbIGSRIyBmYBwwb3AgMGyAKDBtkCwwbqAwMG+wNDBswDwwbXDEMG+QzDBsoNQwbbDYMG+BGDBskSAwbmAdQHNwIUBwgClAcZAtQHKgMUBzsDVAcMA9QHBgwUBxcMVAcoDJQHOQzUBwoNVAcbDZQHOBGUBwkSFAcmAeUHdwIlB0gCpQdZAuUHagMlB3sDZQdMA+UHVwxlB2gMpQd4EaUHSRIlB2YB9ge3AjYHiAK2B5kC9geqAzYHuwN2B4wD9gedBDYHuBG2B4kSNgemAccINwIHCAgChwgZAscIKgMHCDsDRwgMA8cIHQQHCC4ERwgnEUcIOBGHCAkSBwgmAdgIdwIYCEgCmAhZAtgIagMYCHsDWAhMA9gIXQQYCG4EWAh/BJgIVhEYCGcRWAh4EZgISRIYCHcCKQiIAqkImQLpCKoDKQi7A2kIjAPpCJ0EKQiuBGkIvwSpCIUQ6QiWESkIpxFpCLgRqQiJEikItwI6CMgCugjZAvoI6gM6CPsDegjMA/oI3QQ6CO4Eegj/BLoI0AU6CPULugjwDzoIwQ+6CNIP+gjjEDoI9BB6CMUQ+gjWEToI5xF6CPgRugjJEjoIyAKLCVkCywlqAwsJewNLCUwDywldBAsJbgRLCX8EiwlQBQsJZAtLCXULiwlGDAsJcA8LCUEPiwlSD8sJYxALCXQQSwlFEMsJVhELCWcRSwl4EYsJSRILCVkC3AmqAxwJuwNcCYwD3AmdBBwJrgRcCb8EnAmQBRwJoQVcCbIFnAmDBhwJjwncCaAKHAmxClwJggrcCZMLHAmkC1wJtQucCYYMHAmXDFwJnw7cCbAPHAmBD5wJkg/cCaMQHAm0EFwJhRDcCZYRHAmnEVwJuBGcCYkSHAm","l":[[456,252,1],[1435.2,314.4,2],[806.4,698.4,3]]},{"n":"Xích Hải Tam Vực","p":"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","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADIAoAA2QLAAOoDAAD7A0AAzAPAAN0EAADuBEAA/wSAAOUGgAD2BsAA6AyAAPkMwADKDUAA2w2AAOwNwAD9DgAAzg6AAN8OwADwDwAAwQ+AANIPwADjEAAA9BBAAMUQwADWEQAA5xFAAPgRgADJEgAA4gCRATMA0QEEAVEBFQGRASYB0QE3AhEBCAKRARkC0QEqAxEBOwNRAQwD0QEdBBEBMA8RAQEPkQESD9EBIxARATQQUQEFENEBFhERAScRUQE4EZEBCRIRASIAogFzAOIBRAFiAVUBogFmAeIBdwIiAUgCogFZAuIBagMiAXsDYgFMA+IBYxAiAXQQYgFFEOIBVhEiAWcRYgF4EaIBSRIiAWIAswGzAPMBhAFzAZUBswGmAfMBtwIzAYgCswGZAvMBtBBzAYUQ8wGWETMBpxFzAbgRswGJEjMBogCEAjMAxAIEAUQCFQGEAiYBxAI3AgQCFhEEAicRRAI4EYQCCRIEAiIAlQJzANUCRAFVAlUBlQJWERUCZxFVAngRlQJJEhUCYgCmArMA5gKEAWYClQGmAqcRZgK4EaYCiRImAqIAtwLzAPcCxAF3AtUBtwLnEXcC+BG3AskSNwLiAIgDcwDIA0QBSANVAYgDZxFIA3gRiANJEggDYgCZA7MA2QOEAVkDlQGZA5YRGQOnEVkDuBGZA4kSGQOiAKoD8wDqA8QBagPVAaoD5gHqA/IFqgPDBioD1AZqA+UGqgPgCioD8QpqA8IK6gPTCyoD9BBqA8UQ6gPWESoD5xFqA/gRqgPJEioD4gC7BDMA+wQEAXsEFQG7BCYB+wQ3AjsECAK7BBkC+wQlBrsENgb7BAcHewQYB7sEKQf7BDoIOwQ+CXsEDwn7BCAKOwQxCnsEAgr7BBMLOwQkC3sENQu7BAYMOwQFEPsEFhE7BCcRewQ4EbsECRI7BCIAjASzAMwEhAFMBLYGzASHB0wEmAeMBKkHzAS6CAwEiwiMBJwIzAStCQwEvglMBI8JzASgCgwEsQpMBIIKzASTCwwEpAtMBJYRDASnEUwEuBGMBIkSDASiAJ0E8wDdBMcHXQTYB50E6QfdBPoIHQTLCJ0E3AjdBO0JHQT+CV0EzwndBPEKXQTCCt0E0wsdBOcRXQT4EZ0EyRIdBOIArgUHB24FGAeuBSkH7gU6CC4FHAjuBS0JLgU+CW4FDwnuBTEKbgUCCu4FOBGuBQkSLgUYB78FaQf/BXoIPwVLCL8FXAj/BU8J/wVgCj8FcQp/BUIK/wVJEj8FaQfQBfoIEAXLCJAF3AjQBe0JEAX+CVAFzwnQBeAKEAXxClAFyRIQBeIAoQY6CCEGCwihBhwI4QYtCSEGPglhBg8J4QYgCiEGMQphBiIAsgZ6CDIGSwiyBlwI8gZtCTIGfglyBk8J8gZgCjIGcQpyBmkHwwb6CAMGywiDBtwIwwbtCQMG4AoDBvEKQwbCCsMG2AeUBykH1Ac6CBQHLQkUBz4JVAcPCdQHIAoUBzEKVAcCCtQHBwdlB1gHpQdpB+UHegglB1wI5QdtCSUHfgllB08J5QdgCiUHcQplB0IK5QdJEiUHYgC2B7MA9geHB3YHmAe2B6kH9ge6CDYHiwi2B5wI9getCTYHvgl2B48J9gegCjYHsQp2B4IK9ge4EbYHiRI2B6IAhwgzAMcIBAFHCDYGxwgHB0cIGAeHCCkHxwg6CAcICwiHCC0JBwg+CUcIDwnHCCAKBwgxCkcIAgrHCBMLBwgFEMcIFhEHCCcRRwg4EYcICRIHCCIAmAhzANgIRAFYCGEFWAhyBZgIQwYYCFQGWAhlBpgIdgbYCEcHWAhYB5gIaQfYCHoIGAhLCJgIXAjYCG0JGAh+CVgITwnYCGAKGAhxClgIQgrYCFMLGAhkC1gIRRDYCFYRGAhnEVgIeBGYCEkSGAhiAKkIswDpCIQBaQihBWkIsgWpCIMGKQiUBmkIpQapCLYG6QiHB2kImAepCKkH6Qi6CCkIiwipCJwI6QitCSkIvglpCI8J6QigCikIsQppCIIK6QiTCykIpAtpCLULqQi0EGkIhRDpCJYRKQinEWkIuBGpCIkSKQiiALoI8wD6CMQBegjVAboI/wS6CNAFOgjhBXoI8gW6CMMGOgjUBnoI5Qa6CPYG+gjHB3oI2Ae6COkH+gj6CDoIywi6CNwI+gjtCToI/gl6CM8J+gjgCjoI8Qp6CMIK+gjTCzoI5At6CPULugjSD/oI4xA6CPQQegjFEPoI1hE6COcRegj4EboIyRI6COIAiwlzAMsJRAFLCVUBiwlmAcsJdwILCUgCiwldBAsJbgRLCX8EiwlQBQsJYQVLCXIFiwlDBgsJVAZLCWUGiwl2BssJRwdLCVgHiwlpB8sJeggLCUsIiwl+CUsJTwnLCWAKCwlxCksJQgrLCVMLCwlkC0sJdQuLCUYMCwlODosJQQ+LCVIPywljEAsJdBBLCUUQywlWEQsJZxFLCXgRiwlJEgsJYgCcCbMA3AmEAVwJlQGcCaYB3Am3AhwJiAKcCZkC3AmqAxwJuwNcCYwD3AmdBBwJrgRcCb8EnAmQBRwJoQVcCbIFnAmDBhwJlAZcCaUGnAm2BtwJhwdcCZgHnAmpB9wJuggcCY8J3AmgChwJsQpcCYIK3AmTCxwJpAtcCbULnAmGDBwJlwxcCb0OHAmODpwJnw7cCbAPHAmBD5wJkg/cCaMQHAm0EFwJhRDcCZYRHAmnEVwJuBGcCYkSHAm","l":[[1406.4,679.2,1],[345.6,686.4,2],[844.8,237.6,3]]},{"n":"Kính Uyên Luân","p":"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","s":"iAIAA8wDAAMQBQADVAYAA5gHAAPcCAADIAoAA2QLAAO4EQAD/BIAA0AUAAOEFQADyBYAAwwYAANQGQADlBoAA9gbAAMcHQADYB4AA6QfAAPoIAADLCIAA3AjAAO0JAAD+CUAAzwnAAPEKQADCCsAA0wsAAOQLQAD1C4AAxgwAANcMQADoDIAA+QzAAMoNQADbDYAA7A3AAP0OAADODoAA3w7AAPAPAADBD4AA0g/AAOMQAAD0EEAAxRDAANYRAADnEUAA+BGAAMkSAADiAJEBMwDRAQQBUQEVAZEBJgHRATcCEQEhBVEBMgWRAQMGEQEUBlEBJQaRATYG0QEHB1EBGAeRASkH0QE6CBEBGw2RATAPEQEBD5EBEg/RASMQEQE0EFEBBRDRARYREQEnEVEBOBGRAQkSEQEiAKIBcwDiAUQBYgFVAaIBcgWiAUMGIgFUBmIBZQaiAXYG4gFHB2IBWAeiAWkH4gFSD+IBYxAiAXQQYgFFEOIBVhEiAWcRYgF4EaIBSRIiAWIAswGzAPMBhAFzAYMGMwGUBnMBpQazAbYG8wGHB3MBmAezAbQQcwGFEPMBlhEzAacRcwG4EbMBiRIzAaIAhAIzAMQCOwEEAhQGRAIlBoQCNgbEAgcHRAIYB4QCFhEEAicRRAI4EYQCCRIEAiIAlQJzANUCVAZVAmUGlQJ2BtUCRwdVAmcRVQJ4EZUCSRIVAmIApgKUBmYCpQamArYG5gKHB2YCiRImAqIAtwLUBncC5Qa3AvYG9wLHB3cC4gCIA1QGSANlBogDdgbIA0cHSANYB4gDVAZZA6UGmQO2BtkDhwdZA5gHmQOpB9kDuggZA4MGKgPUBmoD9gbqA8cHagPYB6oD6QfqA/oIKgPLCKoD8gW7BAMGOwQUBnsENgb7BAcHewQYB7sEKQf7BDoIOwQLCLsEHAj7BC0JOwQCCvsEEws7BDIFjASDBgwElAZMBKUGjAS2BswEhwdMBJgHjASpB8wEuggMBIsIjAScCMwErQkMBL4JTASgCgwEsQpMBIIKzASTCwwEpAtMBLULjASGDAwEiRIMBLIFnQTDBh0E5QadBPYG3QTHB10E2AedBOkH3QT6CB0EywidBNwI3QTtCR0E/gldBM8J3QTgCh0E8QpdBMIK3QTTCx0E9QudBMYMHQTJEh0E4gCuBTIFrgUDBi4FJQauBRgHrgUpB+4FOgguBQsIrgUcCO4FLQkuBQ8J7gUgCi4FMQpuBQIK7gUTCy4FNQuuBQYMLgUoDK4FOQzuBScRbgU4Ea4FCRIuBSIAvwVzAP8FYQV/BXIFvwVDBj8FVAZ/BWUGvwV2Bv8FRwd/BVgHvwVpB/8FSwi/BVwI/wVtCT8Ffgl/BU8J/wVgCj8FcQp/BUIK/wVTCz8FZAt/BXULvwVGDD8FaAy/BXkM/wVKDX8FWw2/BWwN/wV9Dj8FVhE/BWcRfwV4Eb8FSRI/BWIAkAXQBRAF4QVQBfIFkAXDBhAF1AZQBeUGkAX2BtAFxwdQBdgHkAXpB9AF+ggQBcsIkAXcCNAF7QkQBf4JUAXPCdAF4AoQBfEKUAXCCtAF0wsQBeQLUAX1C5AFxgwQBdsNkAXsDdAF/Q4QBc4OkAXfDtAF8A8QBcEPkAXSD9AF4xAQBfQQUAXFENAF1hEQBecRUAX4EZAFyRIQBeIAoQY/BKEGEAUhBiEFYQYyBaEGAwYhBhQGYQYlBqEGNgbhBgcHYQYYB6EGKQfhBjoIIQYLCKEGHAjhBi0JIQY+CWEGPQ4hBg4OoQYfDuEGMA8hBgEPoQYSD+EGIxAhBjQQYQYFEOEGFhEhBicRYQY4EaEGCRIhBiIAsgZ/BLIGUAUyBmEFcgZyBbIGQwYyBlQGcgZlBrIGdgbyBkcHcgZYB7IGaQfyBnoIMgZLCLIGXAjyBm0JMgZODrIGXw7yBnAPMgZBD7IGUg/yBmMQMgZ0EHIGRRDyBlYRMgZnEXIGeBGyBkkSMgZiAIMG8wDDBu4EQwb/BIMG0AUDBuEFQwbyBYMGwwYDBtQGQwblBoMG9gbDBscHQwbYB4MG6QfDBvoIAwbLCIMG3w7DBvAPAwbBD4MG0g/DBuMQAwb0EEMGxRDDBtYRAwbnEUMG+BGDBskSAwbiAJQHMwDUBwQBVAcuBFQHPwSUBxAFFAchBVQHMgWUBwMGFAcUBlQHJQaUBzYG1Ac0EFQHBRDUBxYRFAcnEVQHOBGUBwkSFAciAKUHcwDlB0QBZQdVAaUHXQQlB24EZQd/BKUHUAUlB3QQZQdFEOUHVhElB2cRZQd4EaUHSRIlB2IAtgezAPYHhAF2B5UBtgemAfYHtwI2B4gCtgeZAvYHqgM2B7sDdgeMA/YHnQQ2B64Edge/BLYHkAU2B4UQ9geWETYHpxF2B7gRtgeJEjYHogCHCDMAxwgEAUcIFQGHCCYBxwg3AgcICAKHCBkCxwgqAwcIOwNHCAwDxwgdBAcILgRHCD8EhwgQBQcIBRDHCBYRBwgnEUcIOBGHCAkSBwgiAJgIcwDYCEQBWAhVAZgIZgHYCHcCGAhIApgIWQLYCGoDGAh7A1gITAPYCF0EGAhuBFgIfwSYCFAFGAhFENgIVhEYCGcRWAh4EZgISRIYCGIAqQizAOkIhAFpCJUBqQimAekItwIpCIgCqQiZAukIqgMpCLsDaQiMA+kInQQpCK4EaQi/BKkIkAUpCLQQaQiFEOkIlhEpCKcRaQi4EakIiRIpCKIAugjzAPoIxAF6CNUBugjmAfoI9wI6CMgCugjZAvoI6gM6CPsDegjMA/oI3QQ6CO4Eegj/BLoI0AU6COEFegjjEDoI9BB6CMUQ+gjWEToI5xF6CPgRugjJEjoI4gCLCXMAywlEAUsJVQGLCWYBywl3AgsJSAKLCVkCywlqAwsJewNLCUwDywldBAsJbgRLCX8EiwlQBQsJYQVLCXIFiwlBD4sJUg/LCWMQCwl0EEsJRRDLCVYRCwlnEUsJeBGLCUkSCwlEAVwJlQGcCaYB3Am3AhwJiAKcCZkC3AmqAxwJuwNcCYwD3AmdBBwJrgRcCb8EnAmQBRwJoQVcCbIFnAmDBhwJuQzcCYoNXAmbDZwJrA3cCb0OHAmODpwJnw7cCbAPHAmBD5wJkg/cCaMQHAm0EFwJhRDcCZYRHAmnEVwJuBGcCYkSHAm","l":[[316.8,405.6,1],[1082.4,818.4,2],[1569.6,364.8,3]]},{"n":"Thiên Liệt","p":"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iSqZCAEBATHgBgEBuCVeDAEBWUPsDwEAyibxDQEBWSaQDAEBoTQ9EQEBMENpDQEBJCdDDgEB0j9FFAEB+S6wCQEAHSlLDAEBNSsSCgEAJiaABwEBUjrnCAEAvD1LCAEBFDN9EAEBbitoDwEB8TTyCAEBICZrCwEAGSqTDwEBeSqfDwEBVjb9CAEBXSUTDQEBvEP5EAEAxienCgEAn0KZDAEB3SoQCAEBIDOQDwEBTyZQDQEB5yyaCAEB0SRjCwEA8Cd/DgEBsSdMDgEBVS1MCAEBOSbHDQEBWEDpFAEBNzU/EQEBlCapCAEB3znFEQEBdS4CCAEBPSjYBwEBR0NtDwEAzCT3DAEBsyu9DwEB0y9hBwEBNjQLEQEBUjYVCgEARiX/BwEBuUIsDAEBBiteDwEB8CYnDQEBQitmCAEBnzgTCQEBdCngDgEBbjXICAEBVDunBwEBfEOAEwEBgD/BCAEBISkQCAEBKS6uCQEASiV1DgEBHjCMCAEAFif+CgEAaUKfCwEBkjCgBwEBLTKUBwEBKURKEQEAMyopDwEBT0K3DwEASyjACwEAGzgGCAEBPzNuCwEB7zVhHgIDShSJIQIDLTReHAIDMTSJIwID8yr+GQICozUMIAICFBuPHAIDYiv3IwIDvxQZIgIDxxNmIAICajW3HQIDiBQ+HAIDoC7PGQIDnjTNHAID4yN4GQIDlyQmJAIDGTTWHAIDny/rIQICVyh5GAIDUzYzIgICwjMuHAIDGx5SIQIDSzN+IQICMS6wGQIDFRTRIAID0TS3HQIDgSjxGwIC/yYtJAIDIyE1GgICaBZaIQIDpxWZIAIDwzJ2HgICeTPWGwID8C/CJAID3yzuGwIC3x5cIwIDkhtUHAIDQCemGwICuTY4HwIDaBaaHQIDUiCSIwIDHikfJAIDdyoYGQIDvClqIgIC3hX9HgICfBXUHQID9CwuIwICphNbIQIDNDILIQICUTbzHgIDVTe9IgICjDFVHAIDdy1GJAIDPhRAHwICmyEEIwIDhDUpHgID4CVoJAIC9RUzIgIDUC/xGgIDIC3XGQICbjQ3HQIDoyOYGgICpjHVGwIDZC4hHQIC1C7iIgIC5DgqIgIC7DKUIgIDtyf/GAIDjTOwHAIDVh8zGwICTjSHIgICry27JAICbzkrIQIDMCoLHAICiSZPHQICDhdzHwICfRQvIAICajIaHQIDfSKeGwICCBZDHQIDyCYBHAICXynGGQIC4zQ2HgICvzDWIAIC8Ck8GAICayOFGwICKhoPHQIDYDZOIQICHh8HIQIDARzYGwID3xepIQIDVzTBHQIDpDW7HgID0i5eGgID0CvOIwIDBikUIgICGxiJIAIDDjHbGwID3jAKHwIChidrHQICqCj4GgICCRRlHQICRzPFIAIC8zQZIgICXyozIwIDKzWdHgIDphpzHAIDcSv/IQICsBVKIQIDLBcyIQIDAysmGwICzi0YHAICxiycHQICAjRsHQIDriBIIwIDLTDQIwIDfSdxIQICPy4wGQIDbi/AGwIDJBb2HQID3DUrHwIDVxfGHgIDUTedHwIDITIwHwIC0zfxHwID4TFYIwIDpjDjIgICtyoKJAIDaiSyHAICzzKWHwIC7DCMIQIC9SDYIgID","s":"EAUAA1QGAAOYBwAD3AgAAyAKAANkCwADqAwAA+wNAAMwDwADdBAAA7gRAAP8EgADQBQAA4QVAAPIFgAD6CAAAywiAANwIwADtCQAA/glAAM8JwADgCgAA8QpAAMIKwADTCwAA5AtAAPULgADGDAAA1wxAAOgMgAD5DMAAyg1AANsNgADsDcAA/Q4AAM4OgADfDsAA8A8AAMEPgADSD8AA4xAAAPQQQADFEMAA1hEAAOcRQAD4EYAAyRIAAOIAkQEzANEBBAFRARUBkQEmAdEBNwIRAQgCkQEZAtEBKgMRATsDUQEMA9EBHQQRAS4EUQE/BJEBEAURASEFUQELCJEBHAjRAS0JEQE+CVEBDwnRASAKEQExClEBAgrRARMLEQEkC1EBNQuRATkM0QEKDVEBGw2RASwN0QE9DhEBDg6RAR8O0QEwDxEBAQ+RARIP0QEjEBEBNBBRAQUQ0QEWEREBJxFRATgRkQEJEhEBIgCiAXMA4gFEAWIBVQGiAWYB4gF3AiIBSAKiAVkC4gFqAyIBewNiAUwD4gFdBCIBbgRiAVwI4gFBD6IBUg/iAWMQIgF0EGIBRRDiAVYRIgFnEWIBeBGiAUkSIgFiALMBswDzAYQBcwGVAbMBpgHzAbcCMwGIArMBmQLzAaoDMwG7A3MBjAPzAbQQcwGFEPMBlhEzAacRcwG4EbMBiRIzAaIAhAIzAMQCBAFEAhUBhAImAcQCNwIEAggChAIZAsQCKgMEAjsDRAIFEMQCFhEEAicRRAI4EYQCCRIEAiIAlQJzANUCRAFVAlUBlQJmAdUCdwIVAkgClQJZAtUCagMVAlYRFQJnEVUCeBGVAkkSFQJiAKYCswDmAoQBZgKVAaYCpgHmArcCJgKIAqYCpxFmArgRpgKJEiYCogC3AvMA9wLEAXcC1QG3AuYB9wL4EbcCyRI3AuIAiANzAMgDRAFIA0kSCANiAJkDswDZA5gHmQOpB9kDuggZA4kSGQOiAKoD9gbqA8cHagPYB6oDywiqA9wI6gPJEioD4gC7BDYG+wQHB3sEGAe7BCkH+wQ6CDsECwi7BBwI+wQtCTsEPgl7BCUGjAS2BswEhwdMBJgHjASpB8wEuggMBK0JDAS+CUwEjwnMBKAKDASkC0wEtQuMBJAFHQThBV0E8gWdBMMGHQTUBl0E5QadBPYG3QTHB10E2AedBOkH3QTtCR0E/gldBM8J3QTgCh0E8QpdBMIK3QTTCx0E5AtdBPULnQTGDB0E1wxdBMkSHQTQBS4FIQVuBTIFrgUDBi4FFAZuBSUGrgU2Bu4FBwduBRgHrgUpB+4FOgguBQsIrgUcCO4FLQkuBT4JbgUPCe4FIAouBTEKbgUCCu4FEwsuBSQLbgU1C64FBgwuBRcMbgUoDK4FOQzuBQoNbgUbDa4FLA3uBT0OLgU4Ea4FCRIuBRAFPwVhBX8FcgW/BUMGPwVUBn8FZQa/BXYG/wVHB38FWAe/BX4JfwVPCf8FRgw/BVcMfwVoDL8FeQz/BUoNfwVbDb8FbA3/BX0OPwVODr8FXw7/BWcRfwV4Eb8FSRI/BWIAkAXuBFAF/wSQBdAFEAXhBVAF8gWQBcMGEAXUBlAF5QaQBfYG0AXoDJAF+QzQBcoNUAXbDZAF7A3QBf0OEAXODpAF3w7QBfAPEAXBD5AF1hEQBecRUAX4EZAFyRIQBeIAoQYzAOEGBAFhBgwD4QYdBCEGLgRhBj8EoQYQBSEGIQVhBjIFoQYDBiEGFAZhBiUGoQYoDKEGOQzhBgoNYQYbDaEGLA3hBj0OIQYODqEGHw7hBjAPIQYBD6EGEg/hBiMQIQY0EGEGBRDhBhYRIQYnEWEGOBGhBgkSIQYiALIGcwDyBkQBcgZVAbIGZgHyBncCMgZIArIGWQLyBmoDMgZ7A3IGTAPyBl0EMgZuBHIGfwSyBnIFsgZDBjIGVAZyBn0OMgZODrIGXw7yBnAPMgZBD7IGUg/yBmMQMgZWETIGZxFyBngRsgZJEjIGYgCDBvMAwwbEAUMG1QGDBuYBwwb3AgMG2QLDBuoDAwb7A0MGzAPDBt0EAwb9DgMGzg6DBt8OwwbwDwMGwQ+DBtIPwwbjEAMG9BBDBsUQwwbWEQMG5xFDBvgRgwbJEgMG4gCUBzMA1AcEAVQHFQGUByYB1Ac3AhQHCAKUBxkC1Ac7A1QHDAPUBw4OlAcfDtQHMA8UBwEPlAcSD9QHNBBUBxYRFAcnEVQHOBGUBwkSFAciAKUHcwDlB0QBZQdVAaUHZgHlB3cCJQdIAqUHWQLlB3sDZQdODqUHXw7lB3APJQdBD6UHUg/lB3QQZQdFEOUHVhElB2cRZQd4EaUHSRIlB2IAtgezAPYHhAF2B5UBtgemAfYHtwI2B4gCtgeZAvYHqgM2B7sDdgeBD7YHkg/2B6MQNge0EHYHhRD2B5YRNgenEXYHuBG2B4kSNgeiAIcIMwDHCAQBRwgVAYcIJgHHCDcCBwgIAocIGQLHCCoDBwg7A0cIEg/HCCMQBwg0EEcIBRDHCBYRBwgnEUcIOBGHCAkSBwgzANgIRAFYCFUBmAhmAdgIdwIYCEgCmAhZAtgIagMYCHsDWAhMA9gIUg/YCGMQGAh0EFgIRRDYCFYRGAhnEVgIeBGYCEkSGAhVAakIpgHpCLcCKQiIAqkImQLpCKoDKQi7A2kIjAPpCJIP6QijECkItBBpCIUQ6QiWESkIpxFpCLgRqQiJEikIpgH6CPcCOgjIAroI2QL6COoDOgj7A3oIzAP6CN0EOgjSD/oI4xA6CPQQegjFEPoI1hE6COcRegj4EboI5gHLCXcCCwlIAosJWQLLCWoDCwl7A0sJTAPLCV0ECwluBEsJfwSLCVAFCwlhBUsJcgWLCUMGCwlSD8sJYxALCXQQSwlFEMsJVhELCWcRSwl4EYsJZgHcCbcCHAmIApwJmQLcCaoDHAm7A1wJjAPcCZ0EHAmuBFwJvwScCZAFHAmhBVwJsgWcCYMGHAmUBlwJpQacCZgHnAmpB9wJuggcCYsInAmwDxwJgQ+cCZIP3AmjEBwJtBBcCYUQ3AmWERwJpxFcCbgRnAm","l":[[290.4,465.6,1],[1483.2,314.4,2],[1106.4,772.8,3]]}]};
  const GEO_PRIME=MOD+"_neo_suong_dia_do", GEO_NATIVE_UPPER=MOD+"_tra_dia_do_tam_gioi";
  function translateUpperFog(ctx){
    const {run,world}=ctx;
    if(!Array.isArray(run.vungDaMo)||!world.hasSlot(run.viTri))return;
    const def=GEOGRAPHIES.upper[edition(run,true).index],slots=world.slots;
    const add=(arr,seen,p,r)=>{
      if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
      const x=p.x,y=p.y,key=Math.round(x/14)+":"+Math.round(y/14);
      if(!seen.has(key)){seen.add(key);arr.push([x,y,Math.max(NEAR_FOG,Math.min(MAX_NEAR_FOG,r||NEAR_FOG))]);}
    };
    const discs=[],seen=new Set();
    add(discs,seen,world.slot(run.viTri),NEAR_FOG);
    const known=new Set(Array.isArray(run.daKhamPha)?run.daKhamPha:[]);
    for(const id of known)if(world.hasSlot(id))add(discs,seen,world.slot(id),NEAR_FOG);
    if(def&&typeof atob==="function"){
      const bytes=Uint8Array.from(atob(def.p),x=>x.charCodeAt(0));
      if(bytes.byteLength===slots.length*6){
        const p=new DataView(bytes.buffer);
        const old=slots.map((native,i)=>({x:p.getUint16(i*6,true)/10,y:p.getUint16(i*6+2,true)/10,native}));
        const lookup=spatialPoints(old,45);
        for(const row of run.vungDaMo){
          if(!Array.isArray(row))continue;
          const [x,y,r]=row,nearest=lookup(x,y,60);
          if(nearest)add(discs,seen,nearest.native,r);
        }
      }
    }
    if(discs.length)run.vungDaMo=discs;
  }
  const TENFOLD_DIR="/core/canh-gioi/ui/dia-do-10x/";
  const TENFOLD_SCALE=Math.sqrt(10);
  async function loadTenfold(tt){
    const w=tt.game.env.world,r=tt.state().run;
    if(!r||r.ketThuc||r.banDo!==w.id||!["1677-9o29bl",ASC_ATLAS_ID].includes(w.id))return null;
    const upper=w.id===ASC_ATLAS_ID,nuiMay=!upper&&tt.state().meta?.flags?.pntt_nui_may_v1===true,key=upper?"tien":nuiMay?"nui-may-v1":"pham", unmask=underLoadNotice(upper);
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),6000);
    const deadline=new Promise((_,reject)=>ctl.signal.addEventListener("abort",()=>reject(Error("Hết thời gian tải địa đồ 10×")),{once:true}));
    // Install the rejection observer before doing any asynchronous storage read.
    deadline.catch(()=>{});
    const image=new Image();
    let objectURL,realmURL;
    try{
      const paths=[key+(upper||nuiMay?".webp":".png"),key+".json",...(upper?["linh-ma.webp"]:[])];
      const saved=nuiMay?null:await Promise.race([readCutFromPack(paths.map(p=>"ui/dia-do-10x/"+p)),deadline]);
      if(ctl.signal.aborted)throw Error("Nền AI tải quá lâu.");
      if(saved?.[0]?.size)objectURL=URL.createObjectURL(saved[0]);
      const artReady=new Promise((yes,no)=>{
        image.onload=yes;image.onerror=()=>no(Error("Không đọc được nền AI."));
        ctl.signal.addEventListener("abort",()=>no(Error("Nền AI tải quá lâu.")),{once:true});
        image.src=objectURL??TENFOLD_DIR+paths[0];
      });
      const parseMapBytes=async body=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await body.arrayBuffer()));
      const defs=saved?.[1]?.size?parseMapBytes(saved[1]):fetch(TENFOLD_DIR+paths[1],{signal:ctl.signal}).then(a=>{
        if(!a.ok)throw Error("Không đọc được tọa độ địa đồ.");
        return parseMapBytes(a);
      });
      const lowerReady=upper?new Promise(yes=>{
        const img=new Image();
        const settle=ok=>{img.onload=img.onerror=null;yes(ok?img:null);};
        img.onload=()=>settle(true);img.onerror=()=>settle(false);
        ctl.signal.addEventListener("abort",()=>settle(false),{once:true});
        if(saved?.[2]?.size)realmURL=URL.createObjectURL(saved[2]);
        img.src=realmURL??TENFOLD_DIR+paths[2];
      }):null;
      const [raw,,lowerArt]=await Promise.race([Promise.all([defs,artReady,lowerReady]),deadline]);
      if(ascIdentity(tt.state().run)!==ascIdentity(r)||!tt.game.env.world||tt.game.env.world!==w){unmask();return null;}
      if(raw.worldId!==w.id||raw.originalCount!==w.slots.length||!raw.box?.every(Number.isFinite))throw Error("Địa đồ không đúng phiên bản game.");
      const coords=[],expected=upper?w.slots.filter(s=>ATLAS_ZONE[Number(s.id.slice(5))]==="t"):w.slots;
      for(const slot of expected){
        const row=raw.rows?.[slot.id];
        if(!row||!row.slice(0,5).every(Number.isFinite))throw Error("Thiếu tọa độ địa danh.");
        const [x,y,dat,flags,county,name]=row; coords.push({slot:slot.id,x,y,dat,flags,county,name:mapName(name)});
      }
      const venues=Object.fromEntries(Object.entries(raw.venues??{}).filter(([id,v])=>raw.rows[id]&&w.hasSlot(id)&&Array.isArray(v)&&Object.hasOwn(TENFOLD_VENUES,v[0])&&typeof v[1]==="string").map(([id,[kind,name]])=>[id,[kind,mapName(name)]]));
      return {upper,tenfold:true,title:upper?"Tiên Giới":nuiMay?"Quần Đảo Núi Mây":"Phàm Giới",coords,venues,water:raw.water.map(([x,y])=>({x,y})),labels:raw.labels.map(tag=>({...tag,name:mapName(tag.name)})),
        trees:raw.trees,borders:raw.borders,coast:raw.coast,box:raw.box,file:image.src,image,lowerArt,unmask,stamp:"10x/"+key+"/1",identity:ascIdentity(r)};
    }catch(e){unmask();modMapWarn(tt,e);return null;}
    finally{clearTimeout(timer);image.onload=null;image.onerror=null;if(objectURL)URL.revokeObjectURL(objectURL);if(realmURL)URL.revokeObjectURL(realmURL);}
  }
  function modMapWarn(tt,e){
    console.warn("Địa đồ 10×:",e);
    vktToast(tt.ui,"Chưa nạp được địa đồ 10×. Game giữ bản đồ cũ.");
  }
  function pointInAtlas(x,y,poly){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  const START_MANUAL="item.dan_khi_quyet";
  const START_BOOTS="item.truy_phong_ngoa";
  function grantStarterBoots(ctx,putInBag){
    const r=ctx?.run;
    if(!r||r.ketThuc||r.nhanVat?.canhGioi!==0||!phamRelicRealm(ctx)||
      typeof putInBag!=="function"||ctx.content?.items?.get(START_BOOTS)?.loai!=="phuong_tien")return;
    putInBag(ctx,START_BOOTS,1,"mod");
  }
  function installQuarterTravelTime(mod){
    // Patch the shared calculation: map ETA, eligibility and time spent use it.
    // Keep distance, travel range, fog and scripted encounter durations intact.
    try{mod.patch("core/world/travel","travelYears",orig=>function(...args){
      const years=orig.apply(this,args);
      return Number.isFinite(years)?years*.25:years;
    });}catch(err){mod.log("Chưa áp dụng được thời gian đi đường ×0,25: "+err.message);}
  }
  const QUYNH_ORIGIN=MOD+"_thai_giam";
  const QUYNH_TIERS=[
    ["Phàm phẩm",.10,.3],["Hoàng phẩm",.20,1],["Huyền phẩm",.30,1.5],
    ["Địa phẩm",.40,2],["Thiên phẩm",.50,3],["Tiên phẩm",.60,4],["Thần phẩm",.75,5]
  ];
  const quynhItem=i=>"item."+MOD+"_quynh_hoa_bao_dien_"+(i+1);
  const quynhItems=new Set(QUYNH_TIERS.map((_,i)=>quynhItem(i)));
  const isQuynh=r=>r?.nhanVat?.xuatThan===QUYNH_ORIGIN;
  const quynhTier=r=>Math.max(0,Math.min(6,Math.floor((Number(ascRank(r))||0)/2)));
  const START_TIPS="Bạn không thể tu luyện nếu không có “Dẫn Khí Quyết”.";
  const START_HOUSES={
    "origin.tieu_thuong": {name:"Nhà buôn",stone:300},
    "origin.con_buon": {name:"Thương buôn",stone:1200},
    "origin.the_gia": {stone:1500,exp:.20,manual:true},
    "origin.hoang_toc": {name:"Vương tộc",stone:2000,exp:.50,manual:true},
    "origin.linh_quan_ai": {name:"Lính biên ải",stone:100,soldier:true,noManual:true},
    "origin.nong_dan": {stone:0,noRing:true},
    "origin.thu_sinh_rot_khoa": {noManual:true},
    "origin.con_chau_tuan_bien": {stone:20,noManual:true},
    "origin.con_nuoi_mieu_than": {noManual:true,noArt:true,luck:5},
    "origin.tieu_dong": {stone:60},
    "origin.con_thay_lang": {stone:40},
    "origin.con_tho_ren": {stone:45}
  };
  function originStartingEffects(def,opt,expKey,itemById){
    const effects=[];
    for(const e of def.khoi_dau??[]){
      if(opt.stone!==undefined&&Object.hasOwn(e,"linh_thach"))continue;
      if(opt.noRing&&e.start_chain==="chain.nhan_co_tan_hon")continue;
      if(opt.noManual&&(e.linh_ngo===START_MANUAL||e.flag==="co_cong_phap"))continue;
      if(opt.noArt&&e.linh_ngo&&itemById(e.linh_ngo)?.loai==="cong_phap")continue;
      if(opt.luck&&e.stat&&Object.hasOwn(e.stat,"khi_van")){effects.push({...e,stat:{...e.stat,khi_van:opt.luck}});continue;}
      if(opt.soldier&&(e.linh_ngo==="item.khai_son_dao"||e.linh_ngo==="item.dang_bai"))continue;
      if(opt.soldier&&e.stat&&Object.hasOwn(e.stat,"can_cot"))effects.push({...e,stat:{...e.stat,can_cot:5}});
      else effects.push(e);
    }
    if(opt.stone>0)effects.unshift({linh_thach:opt.stone});
    if(opt.soldier)effects.push({linh_ngo:"item.thiet_kiem"},{linh_ngo:"item.thiet_diep_giap"});
    if(opt.manual&&!effects.some(e=>e.linh_ngo===START_MANUAL))effects.push({flag:"co_cong_phap"},{linh_ngo:START_MANUAL});
    if(opt.exp)effects.push({[expKey]:opt.exp});
    return effects;
  }
  function installStartingCultivation(tt,mod){
    const GATE_KEY=MOD+"_da_co_dan_khi", HERE=MOD+"_dan_khi_tong_mon", GIFT=MOD+"_phat_dan_khi",
      BOOST=MOD+"_gia_the_tu_vi", BOUND=MOD+"_quynh_hoa_khoi_dau", RECONCILE=MOD+"_dan_khi_cap_nhat", EV="ev."+MOD+"_dan_khi_mien_phi";
    const active=()=>tt.phase==="ready"&&tt.game?{run:tt.state().run,world:tt.game.env.world,content:tt.game.env.content}:{};
    const mortal=(r,w)=>!!r&&!r.ketThuc&&!!w&&r.banDo===w.id&&!isUpperMap(w.id);
    const early=(r,w)=>mortal(r,w)&&(r.nhanVat?.canhGioi??-1)===0;
    const knowsManual=r=>count(r?.nhanVat?.tuiDo?.[START_MANUAL])>0||
      !!r?.nhanVat?.kinhMach?.daLinhNgo?.includes(START_MANUAL)||
      !!r?.nhanVat?.kinhMach?.manh?.some(m=>m?.item===START_MANUAL);
    const knows=r=>isQuynh(r)||knowsManual(r);
    const memberSlot=r=>typeof r?.flags?.mon_phai==="string"&&r.flags.mon_phai||null;
    const discipleRank=r=>{
      const slot=memberSlot(r),m=r?.tongMon;
      // The native sect flag is authoritative; a location alone is never membership.
      if(!slot)return null;
      if(m?.slot!==slot)return 1; // Native legacy saves reconstruct this as Ngoại môn.
      return Number.isInteger(m.capBac)&&m.capBac>=0?m.capBac:null;
    };
    const needsGift=(r,w)=>mortal(r,w)&&discipleRank(r)!==null&&!knowsManual(r);
    const bodyArt=(c,id)=>{
      const def=c?.items?.get(id)??c?.items?.get(tt.itemBase?.(id)??id);
      return def?.loai==="cong_phap"&&(def.tag?.includes("the")||def.tag?.includes("the_tu"));
    };
    const sect=(w,id)=>{
      if(!id||!w?.hasSlot?.(id))return null;
      const d=w.info?.(id)?.diaDanh??w.diaDanh?.(w.slot?.(id)?.dia_danh??id);
      return d?.loai==="tong_mon"?d.ten:null;
    };
    const canLearn=(r,w)=>early(r,w)&&!memberSlot(r)&&!knows(r)&&!!sect(w,r.viTri);
    const admission={mon_phai:"khong",muc_thu_noi:"<= 0",phai_danh_vong:">= -59"};
    const freeChoice={text:"Xin làm tạp dịch để nhận Dẫn Khí Quyết (miễn phí)",
      requires:{...admission,[HERE]:true},effects:[{[GIFT]:true}]};
    const fx=tt.core["kernel/effects"]??coreWith(tt,"applyEffects");
    mod.addEffect(BOOST,(pct,ctx)=>{
      if(pct!==.20&&pct!==.50)return;
      const n=ctx.run.nhanVat;
      n.tucTue=(1+Math.max(0,Number(n.tucTue)||0))*(1+pct)-1;
    });
    const grant=ctx=>{
      if(knowsManual(ctx.run)||typeof fx?.applyEffects!=="function")return;
      const rank=discipleRank(ctx.run);
      if(rank===null)return;
      fx.applyEffects([{linh_ngo:START_MANUAL},{flag:"co_cong_phap"},
        {log:rank===0?"Tạp dịch được truyền Dẫn Khí Quyết miễn phí. Ngươi đã có thể bế quan.":
          "Sơn môn cấp Dẫn Khí Quyết cho đệ tử. Ngươi đã có thể bế quan."}],ctx);
    };
    function boundNeedsSync(r,c){
      if(!isQuynh(r)||r.ketThuc)return false;
      const i=quynhTier(r),id=quynhItem(i),n=r.nhanVat,k=n.kinhMach;
      return dataFor(r).quynhTier!==i||n.tuiDo?.[id]!==1||!n.lockedItems?.includes(id)||
        !k?.daLinhNgo?.includes(id)||k?.manh?.some(m=>quynhItems.has(m.item)||bodyArt(c,m.item));
    }
    function syncBound(ctx,announce){
      const r=ctx.run;if(!isQuynh(r)||r.ketThuc||!r.nhanVat.kinhMach)return;
      const i=quynhTier(r),id=quynhItem(i),n=r.nhanVat,k=n.kinhMach,d=dataFor(r),prior=d.quynhTier;
      if(prior!==i){
        const old=QUYNH_TIERS[prior]?.[1]??0;
        n.tucTue=(1+(Number(n.tucTue)||0))/(1+old)*(1+QUYNH_TIERS[i][1])-1;
        r.modData={...r.modData,[MOD]:{...d,quynhTier:i}};
        if(announce&&Number.isInteger(prior)&&i>prior)fx?.applyEffects?.([{log:"Quỳnh Hoa Bảo Điển tấn thăng "+QUYNH_TIERS[i][0]+"."}],ctx);
      }
      n.tuiDo??={};for(const x of quynhItems)if(x!==id)delete n.tuiDo[x];
      n.tuiDo[id]=1;
      n.lockedItems=[...(n.lockedItems??[]).filter(x=>!quynhItems.has(x)),id];
      k.daLinhNgo=[...(k.daLinhNgo??[]).filter(x=>!quynhItems.has(x)),id];
      if(k.manh?.some(m=>quynhItems.has(m.item)||bodyArt(ctx.content,m.item)))
        k.manh=k.manh.filter(m=>!quynhItems.has(m.item)&&!bodyArt(ctx.content,m.item));
    }
    mod.addEffect(BOUND,(_arg,ctx)=>syncBound(ctx,false));
    mod.addAction(RECONCILE,ctx=>{
      if(needsGift(ctx.run,ctx.world))grant(ctx);
      if(boundNeedsSync(ctx.run,ctx.content))syncBound(ctx,true);
      return "khong_tick";
    });
    mod.addContent({
      "player/xuat_than_thai_giam.yaml":[{
        id:"origin."+QUYNH_ORIGIN,ten:"Thái giám",trong_so:.5,xuat_phat_theo:{loai:["kinh_do"]},
        mo_ta:"Lớn lên trong nội đình, luyện Quỳnh Hoa Bảo Điển bản mệnh. Tặng Thiết Kiếm phàm phẩm, −5 Căn cốt. Không thể dùng công pháp Thể tu.",
        khoi_dau:[{linh_ngo:"item.thiet_kiem"},{stat:{can_cot:-5}},{flag:"co_cong_phap"},{[BOUND]:true}]
      }],
      "items/quynh_hoa_bao_dien.yaml":QUYNH_TIERS.map(([ten,toc,hoi],i)=>({
        id:quynhItem(i),ten:"Quỳnh Hoa Bảo Điển",loai:"cong_phap",pham_cap:i+1,canh_gioi:0,
        he:["vo_sac"],hinh:["X"],linh_luc:[.5,1,1.75,2.75,4,5.5,7.5][i],tag:["chi_khai_bao"],gia:0,
        mo_ta:ten+" · Công pháp bản mệnh, tự vận chuyển và không thể tháo. Tu luyện +"+Math.round(toc*100)+
          "%, hồi thêm "+String(hoi).replace(".",",")+" linh lực mỗi lượt chiến đấu. Cứ hai đại cảnh giới tăng một phẩm, tối đa Thần phẩm."
      }))
    });
    let transaction=null;
    mod.modify("playerSheet",({value})=>{
      if(!transaction&&tt.phase!=="ready")return value;
      const r=transaction?.run??tt.state().run;
      if(!isQuynh(r)||!Number.isFinite(value.spiritPerTurn))return value;
      return {...value,spiritPerTurn:value.spiritPerTurn+QUYNH_TIERS[quynhTier(r)][2]};
    });
    const patch={};
    for(const [id,opt] of Object.entries(START_HOUSES)){
      const base=mod.original(id);
      if(!base?.khoi_dau)throw Error("Không tìm thấy gia thế "+id);
      const note=[opt.stone!==undefined?opt.stone.toLocaleString("vi-VN")+" linh thạch":"",opt.exp?"+"+Math.round(opt.exp*100)+"% tu vi nhận được":"",
        opt.soldier?"+5 Căn cốt, Thiết Kiếm và Thiết Diệp Giáp phàm phẩm":"",opt.manual?"có Dẫn Khí Quyết":opt.noManual?"không có Dẫn Khí Quyết":"",opt.luck?"+5 Khí vận":""].filter(Boolean).join(" · ");
      patch[id]={...(opt.name?{ten:opt.name}:{}),mo_ta:(opt.soldier?"Từng trấn thủ biên ải, quen dùng kiếm và giáp.":base.mo_ta)+" Khởi đầu: "+note+".",khoi_dau:originStartingEffects(base,opt,BOOST,id=>mod.original(id))};
    }
    mod.addCondition(GATE_KEY,(_arg,ctx)=>!early(ctx.run,ctx.world)||knows(ctx.run),{describe:()=>START_TIPS});
    const RETREAT=["ev.song_tu","ev.son_mon_dong_kin","ev.tinh_that_phu_nguoi_nha","ev.tinh_that_thue"];
    function hasMeditation(steps){return steps?.some?.(e=>e&&typeof e==="object"&&Object.hasOwn(e,"be_quan"));}
    for(const id of RETREAT){
      const base=mod.original(id);if(!base)continue;
      const choices=(base.choices??[]).map(c=>hasMeditation(c.effects)||hasMeditation(c.success)||hasMeditation(c.partial)||hasMeditation(c.failure)?
        {...c,requires:{...c.requires,[GATE_KEY]:true}}:c);
      // Never lock opening an entire home/sect menu: gate only its sitting option.
      if(id==="ev.son_mon_dong_kin")choices.unshift({...freeChoice,hien_khi:{...admission,[HERE]:true}});
      patch[id]={choices};
    }
    const observeMountain="ev.ngoa_son_ngo_dao";
    const mountain=mod.original(observeMountain);
    if(Array.isArray(mountain?.choices)){
      const grantsCultivation=steps=>steps?.some?.(e=>e&&Object.hasOwn(e,"tu_luyen"));
      patch[observeMountain]={choices:mountain.choices.map(c=>
        [c.effects,c.success,c.partial,c.failure].some(grantsCultivation)?
          {...c,requires:{...c.requires,[GATE_KEY]:true}}:c)};
    }
    mod.patchContent(patch);
    const canJoin=ctx=>ctx.run.viTri===(ctx.noi??ctx.enc?.slot??ctx.run.viTri)&&canLearn(ctx.run,ctx.world);
    mod.addCondition(HERE,(_arg,ctx)=>canJoin(ctx));
    mod.addEffect(GIFT,(_value,ctx)=>{
      if(!canJoin(ctx)||typeof fx?.applyEffects!=="function")return;
      const home=ctx.run.viTri;
      fx.applyEffects([{gia_nhap_mon_phai:{cap_bac:0}}],ctx);
      if(memberSlot(ctx.run)===home&&discipleRank(ctx.run)===0)grant(ctx);
    });
    mod.addContent({"encounters/dan_khi_nhap_mon.yaml":[{
      id:EV,kind:"su_kien",weight:0,ten:"Xin làm tạp dịch · Dẫn Khí Quyết miễn phí",requires:{...admission,[HERE]:true},
      text:"Sơn môn có thể nhận ngươi làm tạp dịch và truyền Dẫn Khí Quyết. Khẩu quyết miễn phí, nhưng ngươi chưa phải đệ tử ngoại môn.",
      choices:[freeChoice,{text:"Rời đi",effects:[]}]
    }]});
    mod.modify("placeActivities",({slot,value})=>{
      const {run,world,content}=active();
      if(run?.viTri!==slot||!canLearn(run,world,content)||value.some(x=>x.id===EV))return value;
      return [{id:EV,kind:"tien_ich",group:"khac"},...value];
    });
    function nearestSect(r,w){
      const there=w?.hasSlot?.(r.viTri)&&w.slot(r.viTri);
      if(!there||there.ngoaiHai||there.dao)return null;
      const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&!p.ngoaiHai&&!p.haven&&!p.dao
        &&(!p.an||r.daKhamPha?.includes(p.id))&&(!w.tho||w.tho(there.id)===w.tho(p.id))
        &&(!w.cachNuoc||!w.cachNuoc(there.id,p.id));
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      const coast=w.geoV22?.coast, onAtlas=Array.isArray(coast)&&coast.length>=3&&pointInAtlas(there.x,there.y,coast);
      const dry=(a,b)=>{
        if(w.cachNuoc?.(a.id,b.id))return false;
        if(!onAtlas)return true;
        const steps=Math.max(1,Math.ceil(distance(a,b)/8));
        for(let i=0;i<=steps;i++){
          const f=i/steps;
          if(!pointInAtlas(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,coast))return false;
        }
        return true;
      };
      const slots=(w.slots??[]).filter(valid);
      const candidates=slots.flatMap(p=>{const name=sect(w,p.id);return name?[{p,name,d:distance(there,p)}]:[];})
        .sort((a,b)=>a.d-b.d||a.p.id.localeCompare(b.p.id));
      let best=null;
      for(const {p,name,d} of candidates){
        if(best&&d>=best.length)break;
        if(dry(there,p)){best={name,points:[there,p],length:d};break;}
        // Genuine headlands may need waypoints. Limit the local search so it never
        // freezes the map; omit an impossible leg rather than point out to sea.
        const corridor=slots.filter(q=>q.id!==there.id&&q.id!==p.id&&distance(q,there)+distance(q,p)<=d*1.9+45)
          .sort((a,b)=>distance(a,there)+distance(a,p)-distance(b,there)-distance(b,p)).slice(0,38);
        const pts=[there,p,...corridor],dist=pts.map(()=>Infinity),prior=[],seen=new Set();
        dist[0]=0;
        while(seen.size<pts.length){
          let j=-1;
          for(let i=0;i<pts.length;i++)if(!seen.has(i)&&Number.isFinite(dist[i])&&(j<0||dist[i]<dist[j]))j=i;
          if(j<0||j===1)break;
          seen.add(j);
          for(let i=1;i<pts.length;i++){
            if(seen.has(i))continue;
            const next=dist[j]+distance(pts[j],pts[i]);
            if(next<dist[i]&&(!best||next<best.length)&&dry(pts[j],pts[i])){dist[i]=next;prior[i]=j;}
          }
        }
        if(Number.isFinite(dist[1])&&(!best||dist[1]<best.length)){
          const route=[];for(let i=1;i!==undefined;i=prior[i])route.unshift(pts[i]);
          best={name,points:route,length:dist[1]};
        }
      }
      return best;
    }
    const installGuide=()=>mod.ui.addSlot("mapLayer",{id:"dan_khi_duong_moi",mount(layer,api){
      const map=api.map,cam=map?.cam,Graphics=api.pixi?.Graphics;
      if(!cam||!Graphics)return;
      const route=new Graphics(),front=map.pins?.root,screen=!!front;
      (front??layer).addChild(route);route.eventMode="none";route.label="Đường đến tông môn nhận Dẫn Khí Quyết";
      let selection=null,lastWorld=null,lastGeo=null,lastSlot=null,lastChart=null,needs=false,lastDraw="";
      function redraw(){
        const {run,world}=active(),show=early(run,world)&&!knows(run)&&!memberSlot(run)&&!run.realmTrip;
        if(show!==needs||world!==lastWorld||world?.geoV22!==lastGeo||run?.viTri!==lastSlot||run?.daKhamPha?.length!==lastChart){
          needs=show;lastWorld=world;lastGeo=world?.geoV22;lastSlot=run?.viTri;lastChart=run?.daKhamPha?.length;
          selection=show?nearestSect(run,world):null;
          lastDraw="";
        }
        const key=selection?.length>0?[cam.x,cam.y,cam.scale,cam.width,cam.height].join("|"):"off";
        if(lastDraw===key)return;
        lastDraw=key;route.clear();
        if(selection?.length>0){
          const scale=screen?1:Math.max(.05,cam.scale);
          const project=p=>screen?cam.worldToScreen(p.x,p.y):[p.x,p.y];
          const commands=[];
          for(let i=1;i<selection.points.length;i++){
            const [x,y]=project(selection.points[i-1]),[a,b]=project(selection.points[i]);
            const len=Math.hypot(a-x,b-y);
            if(!len)continue;
            // Clip the regular dash pattern before emitting graphics on large/zoomed maps.
            const sx=(a-x)/len,sy=(b-y)/len,dash=8/scale,step=15/scale;
            let start=Math.min(8/scale,len*.16),end=len;
            if(screen&&Number.isFinite(cam.width)&&Number.isFinite(cam.height)){
              let lo=0,hi=len;
              for(const [at,v,boundary] of [[x,sx,cam.width],[y,sy,cam.height]]){
                if(Math.abs(v)<1e-8){if(at<-12||at>boundary+12)hi=-1;continue;}
                const m=(-12-at)/v,n=(boundary+12-at)/v;
                lo=Math.max(lo,Math.min(m,n));hi=Math.min(hi,Math.max(m,n));
              }
              end=Math.min(hi,len);start+=Math.max(0,Math.floor((lo-start)/step))*step;
            }
            for(let j=start;j<end;j+=step){
              const k=Math.min(len,j+dash);
              commands.push([x+sx*j,y+sy*j,x+sx*k,y+sy*k]);
            }
          }
          for(const [width,color,alpha] of [[5,0x482d22,.85],[2.45,0xffd486,1]]){
            for(const [a,b,c,d] of commands)route.moveTo(a,b).lineTo(c,d);
            if(commands.length)route.stroke({width:width/scale,color,alpha,cap:"round"});
          }
          const [x,y]=project(selection.points.at(-1));
          route.circle(x,y,8/scale).stroke({width:4/scale,color:0x482d22,alpha:.9})
            .circle(x,y,8/scale).stroke({width:2/scale,color:0xffd486});
        }
        map.requestRender?.();
      }
      const off=tt.subscribe(redraw);
      const offCam=cam.onChange?.(redraw);
      redraw();
      return ()=>{if(typeof off==="function")off();if(typeof offCam==="function")offCam();else if(Array.isArray(cam.listeners)){const i=cam.listeners.indexOf(redraw);if(i>=0)cam.listeners.splice(i,1);}route.destroy();};
    }});
    let dialog=null,last=null,pending=0;
    function show(run,world,{protectedNow,missingManual}){
      if(dialog?.isConnected||typeof document.createElement!=="function")return false;
      const el=document.createElement("dialog");el.dataset.vktStartManual="true";
      const {note}=heavenPaper(el,protectedNow?"Bảo hộ tân thủ":"Dẫn Khí Quyết","vkt-manual-paper");
      const add=(tag,txt,parent=note)=>{const q=document.createElement(tag);q.textContent=txt;parent.append(q);return q;};
      if(protectedNow){
        const p=add("p","Thiên Đạo hộ ngươi cho đến khi đủ 10 năm hoặc chính thức gia nhập tông môn, tùy mốc nào đến trước. Trong thời gian này không gặp yêu thú hay sự kiện giao tranh.");p.style.margin="0 0 16px";
      }
      if(missingManual){
        const text=add("p",START_TIPS);text.style.cssText="font-weight:700;margin:0 0 10px;";
        add("p","Hãy đi tìm Dẫn Khí Quyết, hoặc đến sơn môn gần nhất xin làm tạp dịch để được truyền miễn phí.").style.margin="0 0 14px";
        const near=nearestSect(run,world);
        if(near){const p=add("p",near.length>0?"Tông môn gần nhất: "+near.name+". Theo đường nét đứt trên bản đồ.":"Ngươi đang ở "+near.name+". Hãy xin làm tạp dịch để nhận Dẫn Khí Quyết.");p.style.cssText="font-size:.86em;margin:0 0 15px;color:#634729;";}
      }
      const close=add("button","Đã hiểu");close.type="button";close.className="nut-chinh";close.style.cssText="display:block;margin:0 auto;min-height:44px;min-width:110px;font-size:18px";
      close.addEventListener("click",()=>el.close());
      el.addEventListener("close",()=>{if(dialog===el)dialog=null;el.remove();},{once:true});
      if(typeof el.showModal!=="function")return false;
      document.body.append(el);try{el.showModal();}catch(_){el.remove();return false;}
      dialog=el;return true;
    }
    return ()=>{
      installGuide();
      const contentMap=tt.game?.env?.content?.encounters;
      if(contentMap instanceof Map){
        const entries={"ev.be_quan":{"id":"ev.be_quan","kind":"tu_luyen","ten":"Bế quan","weight":0,"requires":{"be_quan_duoc":true},"text":"Tìm một chỗ yên tĩnh gần {dia_danh}, khoanh chân nhập định.\n","choices":[{"text":"Nhập định","effects":[{"be_quan":true}]},{"text":"Trảm tâm ma","hien_khi":{"all":[{"canh_gioi":[4,5]},{"duong_tu":"chinh"}]},"requires":{"tram_tam_ma":true},"effects":[{"tram_tam_ma":true}]},{"text":"Khổ tu sám hối ba năm","hien_khi":{"duong_tu":"chinh"},"requires":{"kho_tu_sam_hoi":true},"effects":[{"kho_tu_sam_hoi":true}]},{"text":"Thôi","effects":[]}]},"ev.dong_phu":{"id":"ev.dong_phu","kind":"tu_luyen","tien_ich":true,"nhom":"khac","dia_diem":true,"ten":"Động phủ","tags":{"noi":["dong_phu","tong_mon"]},"weight":5,"requires":{"co_dong_phu_tai_day":true},"text":"Cửa đá {dia_danh} mở ra theo pháp quyết của ngươi. Bên trong thạch thất, bồ đoàn, mấy luống linh điền sau vách.\n","choices":[{"text":"Bế quan","effects":[{"be_quan":true}]},{"text":"Đột phá","requires":{"be_quan_duoc":true,"any":[{"co_the_dot_pha":true},{"co_the_trung_ket":true}]},"effects":[{"dot_pha":true}]},{"text":"Kho đồ","effects":[{"mo_kho":true}]},{"text":"Linh điền","effects":[{"linh_dien":true}]},{"text":"Trận nhãn","effects":[{"tran_nhan":true}]},{"text":"Truyền tống trận","requires":{"co_truyen_tong":true},"effects":[{"mo_truyen_tong":true}]},{"text":"Khai sơn tại đây","requires":{"lap_tong_duoc":"cave"},"xac_nhan":{"tieu_de":"Khai sơn lập phái","noi_dung":"Nâng động phủ này thành sơn môn: tốn linh thạch và vài năm dựng, ngươi thành Chưởng môn. Kho, linh điền, trận nhãn của động phủ giữ nguyên.","dong_y":"Khai sơn"},"effects":[{"lap_the_luc_ta":"cave"},{"log":"Ngươi mở rộng thạch thất, sai người xây cổng đá chắn trước cửa động. Cổng dựng xong, cửa động thành hậu điện của một sơn môn. Bồ đoàn cũ vẫn nằm chỗ cũ, chỉ là ngoài vách giờ có tiếng đệ tử luyện kiếm.","if":{"dung_dau":"tong"}}]},{"text":"Bỏ động phủ này (kho, linh điền, trận nhãn mất theo)","requires":{"not":{"co_dong_phu_tai_day":"son_mon"}},"xac_nhan":{"tieu_de":"Bỏ động phủ","noi_dung":"Đồ trong kho, cây trong linh điền, trận bàn và quỹ trận nhãn mất theo, không lấy lại được.","dong_y":"Bỏ"},"effects":[{"bo_dong_phu":true}]},{"text":"Lui ra","effects":[]}]}};
        for(const id of ["ev.be_quan","ev.dong_phu"]){
          const live=contentMap.get(id),base=live??mod.original(id)??entries[id];
          if(!base)continue;
          if(!live)mod.log("Khôi phục hoạt động gốc "+id+".");
          const next={...base,
            ...(id==="ev.be_quan"?{requires:{...base.requires,be_quan_duoc:true}}:{}),
            choices:base.choices?.map(o=>hasMeditation(o.effects)?{...o,
              requires:{...o.requires,[GATE_KEY]:true}}:o)??entries[id].choices};
          contentMap.set(id,next);
        }
      }
      const game=tt.game,act=game?.act,native=game?.beQuan,canDo=game?.canDo,why=game?.cantDoReason;
      if(typeof act==="function")game.act=function(fn,...args){
        if(typeof fn!=="function")return act.call(this,fn,...args);
        return act.call(this,ctx=>{
          const prev=transaction;transaction=ctx;
          try{
            const out=fn(ctx);
            if(needsGift(ctx.run,ctx.world))grant(ctx);
            if(boundNeedsSync(ctx.run,ctx.content))syncBound(ctx,true);
            return out;
          }finally{transaction=prev;}
        },...args);
      };
      const locked=()=>{const {run,world}=active();return early(run,world)&&!knows(run);};
      if(typeof canDo==="function")game.canDo=function(id,...args){
        return id==="ev.be_quan"&&locked()?false:canDo.call(this,id,...args);
      };
      if(typeof why==="function")game.cantDoReason=function(id,...args){
        if(id!=="ev.be_quan")return why.call(this,id,...args);
        if(locked())return START_TIPS;
        const reason=why.call(this,id,...args);
        if(reason)return reason;
        const r=tt.state().run;
        if(r?.active)return r.active.done?"Hãy đóng kết quả đang mở rồi bế quan.":"Hãy xử lý hoặc rời sự kiện đang mở trước.";
        if(r?.tran)return "Hãy kết thúc trận đánh trước.";
        return canDo?.call(this,id)?undefined:"Chưa thể mở Bế quan tại đây.";
      };
      if(typeof native==="function")game.beQuan=function(...args){
        if(!locked())return native.apply(this,args);
      };
      for(const method of ["datManh","toggleItemLock","shopSell","vutVatPham","auctionConsign","catKho","storeInSect"]){
        const fn=game?.[method];if(typeof fn!=="function")continue;
        game[method]=function(arg,...args){
          const {run,content}=active(),id=method==="datManh"?arg?.item:arg;
          if(isQuynh(run)&&(quynhItems.has(id)||method==="datManh"&&bodyArt(content,id))){
            vktToast(tt.ui,quynhItems.has(id)?"Quỳnh Hoa Bảo Điển là công pháp bản mệnh, luôn tự vận chuyển.":"Thái giám không thể dùng công pháp Thể tu.");
            return;
          }
          return fn.call(this,arg,...args);
        };
      }
      let reconcile=null;
      function check(){
        const {run,world,content}=active();
        if(!run||run.ketThuc)return;
        const needs=needsGift(run,world)||boundNeedsSync(run,content);
        if(needs&&!tt.state().saveLock&&!game.locked&&!run.tran&&(!run.active||run.active.done)&&typeof game.modAction==="function"){
          const key=ascIdentity(run);
          if(reconcile!==key){
            reconcile=key;
            setTimeout(()=>{
              const now=active();
              if(now.run&&ascIdentity(now.run)===key&&!tt.state().saveLock&&!game.locked&&!now.run.tran&&
                 (!now.run.active||now.run.active.done))game.modAction(MOD,RECONCILE,true);
              else reconcile=null;
              check();
            },0);
          }
          return;
        }
        if(!needs)reconcile=null;
        if(!mortal(run,world)||run.tran||tt.state().saveLock||game.locked||run.active&&!run.active.done)return;
        const id=ascIdentity(run);
        if(last===id)return;
        const key=MOD+"_tan_thu_chi_v1:"+id;
        let noticeSeen=false,manualSeen=false;
        try{
          noticeSeen=!!localStorage.getItem(key);
          manualSeen=!!localStorage.getItem(MOD+"_dan_khi_seen_v2:"+id)||sessionStorage.getItem(MOD+"_dan_khi_seen")===id;
        }catch(_){}
        const flags=vktStartersNotice(vktNewbieProtected({run,world}),early(run,world)&&!knows(run),manualSeen,noticeSeen);
        if(!flags)return;
        if(document.querySelector(".mo-dau, [data-vkt-ink-transition], dialog[open]:not([data-vkt-start-manual])")){
          if(!pending)pending=setTimeout(()=>{pending=0;check();},600);
          return;
        }
        if(show(run,world,flags)){
          last=id;
          try{localStorage.setItem(key,"1");}catch(_){}
        }
      }
      tt.on("runStart",()=>setTimeout(check,500));tt.subscribe(check);setTimeout(check,400);
    };
  }
  const PHAM_TRIAL_DAN=[
    ["luyen_hu","Trấn Hồn Luyện Hư Đan","item.tran_hon_dan","item.han_ngoc_sam",.05,"trợ trấn Tâm ma"],
    ["hop_the","Ngộ Đạo Hợp Thể Đan","item.ngo_dao_tra","item.huyet_bo_de",.04,""],
    ["dai_thua","Tử Phủ Đại Thừa Đan","item.tu_phu_linh_qua","item.thien_nien_ha_thu_o",.04,"trợ vững căn cơ"]
  ];
  const PHAM_PILL_PREFIX="item."+MOD+"_pham_";
  const PHAM_PILL_BOOK_PREFIX="item."+MOD+"_dp_pham_";
  const PHAM_YEU_PREFIX="item."+MOD+"_pham_yeu_dan_";
  const phamYeuId=rank=>rank>5?PHAM_YEU_PREFIX+rank:"item.yeu_dan_"+rank;
  function installMortalPillContent(tt,mod,gate){
    const items=[],recipes=[];
    // These IDs appeared only in preview builds .68–.71. Keep them resolvable
    // for imported saves; do not attach recipes or inject new copies.
    for(const [old] of VKT_LATE_PILLS){
      const source=mod.original(old);
      if(source?.loai!=="dan_duoc")continue;
      const suffix=old.slice(5);
      for(const id of [PHAM_PILL_PREFIX+"hau_"+suffix,"item."+MOD+"_thuong_dan_"+suffix]){
        items.push({...source,id,tag:[...new Set([...(source.tag??[]),"chi_khai_bao"])]});
        try{
          const art=tt.assets?.get?.("item",old);
          if(art)tt.assets?.set?.("item",id,art);
        }catch{}
      }
    }
    for(const [idx,[key,title,sourceId,herb,bonus,extra]] of PHAM_TRIAL_DAN.entries()){
      const target=gate-3+idx,id=PHAM_PILL_PREFIX+key+"_dan",recipe="dp."+MOD+"_pham_"+key+"_dan";
      const source=mod.original(sourceId), aid=source?.dot_pha;
      const realmName=["Luyện Hư","Hợp Thể","Đại Thừa"][idx];
      const dot_pha={canh_gioi:target,ti_le:bonus};
      for(const effect of ["tam_ma","pham"])if(Number.isFinite(aid?.[effect])&&aid[effect]>0)dot_pha[effect]=aid[effect];
      items.push({id,ten:title,loai:"dan_duoc",pham_cap:4,canh_gioi:target-1,gia:12000+idx*5000,
        ...(Array.isArray(source?.he)?{he:[...source.he]}:{}),
        mo_ta:"Tinh chế từ "+(source?.ten??"đan dược phẩm cao")+" để xung kích "+realmName+". Tăng "+Math.round(bonus*100)+"% tỉ lệ thành công"+(extra?" và "+extra:"")+".",dot_pha},
        {id:PHAM_PILL_BOOK_PREFIX+key+"_dan",ten:title+" phương",loai:"don_phuong",pham_cap:4,canh_gioi:target-1,gia:4200+idx*1500,
          day:recipe,mo_ta:"Đan phương hỗ trợ xung kích đại cảnh giới ở Phàm Giới."});
      recipes.push({id:recipe,nghe:"luyen_dan",ten:title+" phương",ra:id,chu:[{id:herb,so:2+idx},{id:"item.yeu_dan_5",so:1}],
        hoa:"van",so:[1,1,1,1],linh_thach:350+idx*150,nguon:["tong_mon"],mo_ta:"Lấy một viên Ngũ Giai Yêu Đan dẫn dược; mỗi mẻ một viên."});
    }
    const names=["Lục","Thất","Bát","Cửu"];
    for(let rank=6;rank<=gate;rank++)items.push({id:phamYeuId(rank),ten:(names[rank-6]??rank)+" Giai Yêu Đan",
      loai:"yeu_tai",pham_cap:4,gia:4200+(rank-6)*450,mo_ta:"Yêu đan Địa phẩm tinh luyện từ Ngũ Giai Yêu Đan. Dùng để bế quan theo đúng giai.",
      luyen_hoa:{canh_gioi:rank,nam:5}});
    // Preserve saved item/recipe IDs and ongoing batches without offering
    // legacy mod pills in new inventory/recipe rolls.
    const retired=row=>({...row,tag:[...new Set([...(row.tag??[]),"chi_khai_bao"])]});
    mod.addContent({"items/vkt_pham_dan.yaml":VKT_ENABLE_ITEM_REWORK?items:items.map(retired),
      "recipes/vkt_pham_dan.yaml":VKT_ENABLE_ITEM_REWORK?recipes:recipes.map(row=>({...row,nguon:[]}))});
    const ACTION=MOD+"_tinh_luyen_yeu_dan";
    const bag=coreWith(tt,"nhanVaoTui");
    const price=rank=>({cores:2,stones:900*(rank-5)});
    function eligible(r,w){
      if(!VKT_ENABLE_ITEM_REWORK)return false;
      const rank=r?.nhanVat?.canhGioi;
      return !ascBusy(r)&&!isUpperMap(r.banDo??w?.id)&&rank>=6&&rank<=gate;
    }
    function canRefine(r,w,c){
      if(typeof bag?.nhanVaoTui!=="function"||typeof bag?.layKhoiTui!=="function"||!eligible(r,w)||!c?.items?.has(phamYeuId(r.nhanVat.canhGioi)))return false;
      const n=r.nhanVat,q=price(n.canhGioi);
      return count(n.tuiDo?.["item.yeu_dan_5"])>=q.cores&&n.linhThach>=q.stones;
    }
    mod.addAction(ACTION,(ctx,rank)=>{
      const r=ctx.run,n=r?.nhanVat;
      if(rank!==n?.canhGioi||!canRefine(r,ctx.world,ctx.content))return "khong_tick";
      const q=price(rank),id=phamYeuId(rank),old="item.yeu_dan_5";
      if(bag.layKhoiTui(ctx,old,q.cores,true)!==q.cores)throw Error("Không trừ được Ngũ Giai Yêu Đan.");
      n.linhThach-=q.stones;
      bag.nhanVaoTui(ctx,id,1,"mod");
      return "khong_tick";
    });
    return (line,r)=>{
      const g=tt.game;
      if(!eligible(r,g.env.world))return;
      const rank=r.nhanVat.canhGioi,q=price(rank);
      line("p","Tinh luyện yêu đan: "+q.cores+" Ngũ Giai Yêu Đan và "+q.stones.toLocaleString("vi-VN")+" linh thạch đổi lấy một yêu đan Địa phẩm cùng giai.");
      const b=line("button","Tinh luyện yêu đan cùng giai");
      b.type="button";b.disabled=tt.state().saveLock||g.locked||!canRefine(r,g.env.world,g.env.content);
      b.onclick=()=>g.modAction(MOD,ACTION,rank);
    };
  }

  const VKT_SECT_SHELVES=["tang_kinh_cac","bao_kho_phap_khi","don_tong","tang_kinh_khach","bao_kho_khach"];
  function installSectReadCache(tt){
    const ns=tt.core["encounter/encounter"];
    const sources=ns?.nguonLuaChon??ns?.__modPrivate?.nguonLuaChon??
      Object.values(tt.core).map(x=>x?.nguonLuaChon).find(x=>x instanceof Map);
    if(!(sources instanceof Map))return;
    for(const key of VKT_SECT_SHELVES){
      const native=sources.get(key);
      if(typeof native!=="function")continue;
      const memo=new WeakMap();
      sources.set(key,function(ctx,...args){
        if(!ctx?.readOnly||args.length)return native.call(this,ctx,...args);
        if(memo.has(ctx))return memo.get(ctx);
        const result=native.call(this,ctx);
        memo.set(ctx,result);
        return result;
      });
    }
  }
  const VKT_MORTAL_ITEM_GRADES=[0,1,2,2,3,3,4,4,8];
  function projectMortalGear(row){
    if(!row||!["cong_phap","phap_khi"].includes(row.loai)||quynhItems.has(row.id)||
       row.id.startsWith("item."+MOD+"_tan_quyen_"))return row;
    const n=row.pham_cap,newGrade=row.id===START_MANUAL?1:VKT_MORTAL_ITEM_GRADES[n];
    return Number.isInteger(newGrade)&&newGrade>0&&newGrade!==n?{...row,pham_cap:newGrade}:row;
  }
  // The odds are per eligible randomized grant, never per item unit or fixed quest reward.
  const VKT_NEWBIE_YEARS=10;
  function vktHasJoinedSect(r){
    return dataFor(r).newbieJoinedSect===true||
      typeof r?.flags?.mon_phai==="string"&&!!r.flags.mon_phai&&r.flags.mon_phai!=="khong"||
      !!r?.tongMon?.slot||!!r?.leftSect?.key;
  }
  function vktNewbieProtected(ctx){
    const {run:r,world}=ctx??{};
    if(!r?.nhanVat||r.ketThuc||r.tran||vktHasJoinedSect(r))return false;
    const id=r.banDo??world?.id;
    if(!id||isUpperMap(id)||!Number.isFinite(r.nam)||!Number.isFinite(r.namBatDau))return false;
    const elapsed=r.nam-r.namBatDau;
    return elapsed>=-1e-7&&elapsed<VKT_NEWBIE_YEARS-1e-7;
  }
  function vktHostileEncounter(row){
    if(!row?.id||row.id==="ev.nhiem_vu_tong_mon")return false;
    if(row.kind==="chien_dau")return true;
    if(Object.values(row.vars??{}).some(v=>v?.from==="enemy"&&v.loai==="yeu_thu"))return true;
    const scan=x=>{
      if(Array.isArray(x))return x.some(scan);
      if(!x||typeof x!=="object")return false;
      return Object.hasOwn(x,"combat")||Object.values(x).some(scan);
    };
    return scan(row.choices)||scan(row.on_enter)||scan(row.nodes)||scan(row.scenes)||scan(row.effects);
  }
  function installNewbieProtection(tt,mod){
    const key=MOD+"_tan_thu_10_nam";
    try{mod.patch("core/progress/tong_mon","vaoTongMon",orig=>function(ctx,slot,...args){
      const result=orig.call(this,ctx,slot,...args),r=ctx?.run;
      if(r&&!ctx.readOnly&&typeof slot==="string"&&r.flags?.mon_phai===slot){
        r.modData={...r.modData,[MOD]:{...dataFor(r),newbieJoinedSect:true}};
      }
      return result;
    });}catch(err){mod.log("Theo dõi gia nhập tông môn: "+err.message);}
    mod.addCondition(key,(_v,ctx)=>!vktNewbieProtected(ctx),{describe:()=>"Chỉ xuất hiện khi đã gia nhập tông môn hoặc đủ 10 năm."});
    // A native direct start resolves vars even if it skips requires. A synthetic
    // selector with no result stops that start before it replaces the live event.
    const engine=tt.core["encounter/encounter"]??coreWith(tt,"registerVarSource");
    const token=typeof engine?.registerVarSource==="function";
    if(token)engine.registerVarSource(key,ctx=>vktNewbieProtected(ctx)?[]:[key]);
    return ()=>{
      const map=tt.game?.env?.content?.encounters;
      if(map instanceof Map){
        const cached=new WeakMap();
        const project=row=>{
          if(!row||typeof row!=="object")return row;
          if(cached.has(row))return cached.get(row);
          const out=vktHostileEncounter(row)?{
            ...row,requires:{...row.requires,[key]:true},
            ...(token?{vars:{[key]:{from:key},...row.vars}}:{})
          }:row;
          cached.set(row,out);return out;
        };
        const get=map.get,entries=map.entries,values=map.values,each=map.forEach;
        map.get=function(id){return project(get.call(this,id));};
        map.entries=map[Symbol.iterator]=function*(){for(const [id,row] of entries.call(this))yield [id,project(row)];};
        map.values=function*(){for(const row of values.call(this))yield project(row);};
        map.forEach=function(cb,self){return each.call(this,(row,id)=>cb.call(self,project(row),id,this));};
      }
      // Cover a previously queued event and other direct combat effects. This
      // does not end an existing fight, award a win, or touch the player save.
      const combat=tt.core["kernel/effects"],guards=combat?.combatGuards??combat?.__modPrivate?.combatGuards
        ??coreWith(tt,"combatGuards")?.combatGuards;
      if(Array.isArray(guards))guards.push(ctx=>vktNewbieProtected(ctx));
      else{
        const reg=combat?.registry??combat?.__modPrivate?.registry,base=reg?.get?.("combat");
        if(typeof base==="function")reg.set("combat",function(value,ctx,...rest){
          if(vktNewbieProtected(ctx))return;
          return base.call(this,value,ctx,...rest);
        });
      }
    };
  }
  const VKT_DROP_TABLES={
    mortal:[[1,.95],[2,.985],[3,.995],[4,.9985],[5,.9995],[6,1]],
    upper:[[5,.95],[6,.99],[7,1]]
  };
  const VKT_DROP_TYPES=new Set(["cong_phap","phap_khi","nguyen_lieu","yeu_tai","linh_duoc","dan_duoc","phu_luc","dung_cu","don_phuong","tran_van","tran_ban","tru_vat","di_hoa","phuong_tien","dac_san","trung_thu","khac"]);
  const VKT_DROP_SPECIAL=new Set(["chi_khai_bao","rieng_bi_canh","di_bao","nghich","nghich_thien","bat_diet","theo_kiep"]);
  const VKT_DROP_MATS=new Set(["nguyen_lieu","yeu_tai","linh_duoc","dac_san"]);
  const VKT_DROP_STACKABLE=new Set([...VKT_DROP_MATS,"dan_duoc","phu_luc","tran_van","khac"]);
  const vktDropGrade=(upper,roll)=>(VKT_DROP_TABLES[upper?"upper":"mortal"].find(([,end])=>roll<end)?.[0]??7);
  // Longevity occupies a separate roll. It never enters grade substitution or
  // modifies existing stacks, crafting, gifts, shops, or ordinary healing.
  const VKT_LONGEVITY_CHANCE=0.00025;
  const VKT_LONGEVITY_WILD=new Set(["tu_dia","son_lam","rung","rung_ram","rung_cay","cam_dia"]);
  const vktLongevityVoidByEngine=new WeakMap();
  function vktIsLongevityPill(row){
    return row?.loai==="dan_duoc"&&Array.isArray(row.dung)&&row.dung.some(e=>Number(e?.tho_nguyen)>0);
  }
  function vktLongevityRow(ctx,id){
    const items=ctx?.content?.items;
    return typeof id==="string"?(items?.get(id)??items?.get(id.split("~")[0])):undefined;
  }
  function vktLongevityTerrain(ctx,tt,danger){
    const w=ctx?.world,r=ctx?.run,at=[ctx?.enc?.slot,ctx?.noi,r?.viTri].find(x=>x&&w?.hasSlot?.(x));
    if(!r||!at||r.ketThuc||ctx.readOnly)return false;
    const slot=w.slot(at),info=w.info?.(at);
    if(!slot||slot.ngoaiHai||w.haven?.(at)||slot.haven)return false;
    if(vktLongevityVoidByEngine.get(tt)?.(r,w,at))return true;
    const terrain=[info?.diaHinh,slot?.dia_hinh,info?.diaDanh?.loai].flat();
    return terrain.some(t=>VKT_LONGEVITY_WILD.has(t))||vktBeastTerrain(ctx,at,danger)==="wild";
  }
  function vktLongevityWorldGrade(ctx,row){
    const upper=isUpperMap(ctx.run?.banDo??ctx.world?.id);
    const g=Number(row?.pham_cap);
    return Number.isInteger(g)&&g>0&&g<=(upper?7:6)&&!row?.bat_diet&&!row?.tag?.includes("bat_diet");
  }
  function installLongevityDrops(tt,mod){
    const danger=tt.core["encounter/do_hiem"]??coreWith(tt,"doChenh");
    const busy=new WeakSet(),letting=new WeakSet(),catalogue=new WeakMap();
    let award=null;
    const eligible=ctx=>vktLongevityTerrain(ctx,tt,danger);
    const won=ctx=>{
      if(!eligible(ctx))return false;
      const rng=ctx.rngFor?.(MOD+":dan-tang-tho");
      return typeof rng?.next==="function"&&rng.next()<VKT_LONGEVITY_CHANCE;
    };
    const regular=(ctx,row)=>vktIsLongevityPill(row)&&vktLongevityWorldGrade(ctx,row);
    function awardBatch(ctx){
      if(!award||!ctx?.content?.items||ctx.enc?.hang||!won(ctx))return;
      const items=ctx.content.items,old=catalogue.get(items);
      let all=old?.size===items.size?old.rows:null;
      if(!all){
        all=[...Map.prototype.values.call(items)].filter(r=>vktIsLongevityPill(r)&&r.id&&!r.id.includes("~"));
        catalogue.set(items,{size:items.size,rows:all});
      }
      const available=all.filter(row=>regular(ctx,row)&&(!isUpperMap(ctx.run?.banDo??ctx.world?.id)||Number(row.pham_cap)>=5));
      if(!available.length)return;
      const rng=ctx.rngFor(MOD+":dan-tang-tho-loai");
      const i=Math.max(0,Math.min(available.length-1,Math.floor((rng?.next?.()??0)*available.length)));
      letting.add(ctx);
      try{award(available[i].id,ctx);}finally{letting.delete(ctx);}
    }
    function batch(orig,ctx,args){
      if(!ctx?.run||busy.has(ctx)||ctx.readOnly||ctx.enc?.hang)return orig(ctx,...args);
      busy.add(ctx);
      try{
        const result=orig(ctx,...args);
        const before={loot:ctx.lootTally,enemy:ctx.enemyDrop};
        // Use the normal add_item route but keep the return tally consistent.
        if(result?.items&&result?.kinds)ctx.lootTally=result;
        ctx.enemyDrop=true;
        try{awardBatch(ctx);}finally{ctx.lootTally=before.loot;ctx.enemyDrop=before.enemy;}
        return result;
      }finally{busy.delete(ctx);}
    }
    try{mod.patch("core/combat/loot","grantFightLoot",orig=>function(ctx,...args){
      // A fleeing enemy's half-reward path remains a real loot opportunity.
      return batch((c,...a)=>orig.call(this,c,...a),ctx,args);
    });}catch(e){console.warn("Đan tăng thọ: không móc được chiến lợi phẩm",e);}
    return ()=>{
      const fx=tt.core["kernel/effects"],reg=fx?.registry??fx?.__modPrivate?.registry;
      const arg=fx?.itemArg??fx?.__modPrivate?.itemArg,add=reg?.get?.("add_item");
      if(typeof add!=="function"||typeof arg!=="function")return;
      // Use the final registered implementation when granting, so ordinary
      // inventory correctness/log changes stay in force.
      award=(id,ctx)=>reg.get("add_item")({id,so:1},ctx);
      reg.set("add_item",function(value,ctx,...rest){
        if(!ctx?.run||ctx.readOnly||ctx.enc?.hang||letting.has(ctx))return add.call(this,value,ctx,...rest);
        const {id}=arg(ctx,value),row=vktLongevityRow(ctx,id);
        if(!vktIsLongevityPill(row))return add.call(this,value,ctx,...rest);
        if(busy.has(ctx)||!regular(ctx,row)||!won(ctx))return;
        return add.call(this,{id,so:1},ctx,...rest);
      });
      const rare=reg.get("roi_quy");
      if(typeof rare==="function")reg.set("roi_quy",function(value,ctx,...rest){
        if(!ctx?.run||ctx.readOnly||ctx.enc?.hang)return rare.call(this,value,ctx,...rest);
        const {id}=arg(ctx,value),row=vktLongevityRow(ctx,id);
        if(!vktIsLongevityPill(row))return rare.call(this,value,ctx,...rest);
        // The native handler narrates success before granting and applies its
        // own chance/luck. Roll exactly once here instead, before any message.
        if(busy.has(ctx)||!regular(ctx,row)||!won(ctx))return;
        letting.add(ctx);
        try{return award(id,ctx);}finally{letting.delete(ctx);}
      });
      const table=reg.get("roi_bang");
      if(typeof table==="function")reg.set("roi_bang",function(value,ctx,...rest){
        return batch(c=>table.call(this,value,c,...rest),ctx,[]);
      });
    };
  }
  const VKT_SCARCE_GEAR=new Set(["cong_phap","phap_khi"]);
  const VKT_DROP_SCARCITY=Object.freeze({gear:.02,goods:.12});
  function vktLootBucket(row){
    return VKT_SCARCE_GEAR.has(row?.loai)?"gear":"goods";
  }
  function installRealmLoot(tt,mod){
    const indexed=new WeakMap();
    const protectedDrop=row=>[HEAVEN_GIFT,HH_MONEY,HH_SHARD,START_MANUAL].includes(row?.id)||
      quynhItems.has(row?.id)||row?.id?.startsWith("item."+MOD+"_tan_quyen_")||
      row?.id?.startsWith(PHAM_PILL_PREFIX)||row?.id?.startsWith(PHAM_PILL_BOOK_PREFIX)||
      row?.theo_kiep||row?.bat_diet||row?.tag?.some(k=>VKT_DROP_SPECIAL.has(k));
    const ordinary=row=>row&&VKT_DROP_TYPES.has(row.loai)&&!vktIsLongevityPill(row)&&!protectedDrop(row)&&
      Number.isInteger(row.pham_cap)&&row.pham_cap>=1&&row.gia>0;
    // One roll per loot batch and category, not per enemy or drop candidate.
    const batches=new WeakMap(),selected=new WeakSet(),rareCtx=new WeakSet();
    const scarce=row=>row&&VKT_DROP_TYPES.has(row.loai)&&!protectedDrop(row)&&!vktIsLongevityPill(row);
    function allowance(ctx,row,tally=ctx?.lootTally,commit=false){
      if(!scarce(row)||!ctx?.run||ctx.readOnly||ctx.enc?.hang)return true;
      const key=tally&&typeof tally==="object"?tally:ctx;
      let batch=batches.get(key);
      if(!batch){batch={};batches.set(key,batch);}
      const kind=vktLootBucket(row);
      if(!batch[kind]){
        const rng=ctx.rngFor?.(MOD+":drop-scarcity:"+kind);
        batch[kind]={ok:typeof rng?.next!=="function"||rng.next()<VKT_DROP_SCARCITY[kind],used:false};
      }
      const result=batch[kind];
      if(!result.ok||result.used)return false;
      if(commit)result.used=true;
      return true;
    }
    function admitDraw(ctx,entry,tally){
      if(!entry||!ctx?.run||ctx.readOnly||ctx.enc?.hang)return entry;
      const row=vktLongevityRow(ctx,entry.id);
      if(!scarce(row))return entry;
      if(!allowance(ctx,row,tally,true))return undefined;
      const out={...entry,so:1};selected.add(out);return out;
    }
    for(const [name,ix] of [["drawLoot",4],["drawJackpot",4]]){
      try{mod.patch("core/combat/loot",name,orig=>function(ctx,...args){
        const result=orig.call(this,ctx,...args),tally=args[ix];
        return Array.isArray(result)?result.map(e=>admitDraw(ctx,e,tally)).filter(Boolean):admitDraw(ctx,result,tally);
      });}catch(err){mod.log("Giảm chiến lợi phẩm: "+name+" · "+err.message);}
    }
    function catalogue(items){
      const old=indexed.get(items);
      if(old?.size===items.size)return old.groups;
      const groups=new Map();
      for(const row of Map.prototype.values.call(items)){
        if(!ordinary(row)||row.pham_cap>7||!row.id||row.id.includes("~"))continue;
        const band=groups.get(row.pham_cap)??{all:[],types:new Map()};
        const list=band.types.get(row.loai)??[];
        list.push(row);band.types.set(row.loai,list);band.all.push(row);
        groups.set(row.pham_cap,band);
      }
      indexed.set(items,{size:items.size,groups});
      return groups;
    }
    function choose(ctx,id,qty){
      const items=ctx?.content?.items,run=ctx?.run;
      if(!items||!run||run.ketThuc||ctx.readOnly||typeof id!=="string")return id;
      const row=items.get(id)??items.get(id.split("~")[0]);
      if(!ordinary(row))return id;
      const rng=ctx.rngFor?.(MOD+":loot-grade");
      if(typeof rng?.next!=="function")return id;
      const upper=isUpperMap(run.banDo??ctx.world?.id),grade=vktDropGrade(upper,rng.next());
      if(row.pham_cap===grade)return id;
      const bands=catalogue(items);
      let band=bands.get(grade);
      if(!band)for(let i=grade-1;!band&&i>=(upper?5:1);i--)band=bands.get(i);
      if(!band)return row.pham_cap>7?null:id;
      let list=band.types.get(row.loai);
      if(!list?.length&&VKT_DROP_MATS.has(row.loai))list=band.all.filter(x=>VKT_DROP_MATS.has(x.loai));
      if(!list?.length)list=band.all.filter(x=>vktLootBucket(x)===vktLootBucket(row)&&(Number(qty)<=1||VKT_DROP_STACKABLE.has(x.loai)));
      if(!list.length)return row.pham_cap>7?null:id;
      const same=list.filter(x=>x.he?.some?.(k=>row.he?.includes?.(k))),picks=same.length?same:list;
      return picks[Math.min(picks.length-1,Math.floor(rng.next()*picks.length))]?.id??id;
    }
    // Change a randomized reward before the game names it and puts it in the bag.
    // Named quest, scene and inventory transfers must keep their original item IDs.
    return ()=>{
      const n=tt.core["kernel/effects"],reg=n?.registry??n?.__modPrivate?.registry,arg=n?.itemArg??n?.__modPrivate?.itemArg;
      const native=reg?.get?.("add_item");
      if(typeof native!=="function"||typeof arg!=="function")return;
      const rare=reg.get("roi_quy");
      if(typeof rare==="function")reg.set("roi_quy",function(value,ctx,effect,...rest){
        if(!ctx?.run||ctx.readOnly||ctx.enc?.hang)return rare.call(this,value,ctx,effect,...rest);
        const row=vktLongevityRow(ctx,arg(ctx,value)?.id);
        if(!scarce(row))return rare.call(this,value,ctx,effect,...rest);
        if(!allowance(ctx,row))return; // no false drop message or one-time flag
        const {loi:_oldName,...withoutPreface}=effect??{};
        rareCtx.add(ctx);
        try{return rare.call(this,value,ctx,withoutPreface,...rest);}
        finally{rareCtx.delete(ctx);}
      });
      reg.set("add_item",function(value,ctx,...rest){
        if(!ctx?.run||ctx.readOnly||ctx.enc?.hang||!ctx.enemyDrop&&!rareCtx.has(ctx)&&!selected.has(value))
          return native.call(this,value,ctx,...rest); // quest rewards and recovered gear
        const {id,so}=arg(ctx,value),row=vktLongevityRow(ctx,id);
        if(!scarce(row))return native.call(this,value,ctx,...rest);
        if(!selected.has(value)&&!allowance(ctx,row,undefined,true))return;
        const next=choose(ctx,id,1);
        if(next===null)return;
        return native.call(this,{id:next,so:1},ctx,...rest);
      });
    };
  }
  const discoveryId=id=>typeof id==="string"&&/^item\.[a-zA-Z0-9_.-]+(?:~.*)?$/.test(id)?id.split("~")[0]:null;
  function discoveryOwned(run){
    const n=run?.nhanVat,ids=new Set();
    const put=x=>{const id=discoveryId(typeof x==="string"?x:x?.item??x?.id);if(id)ids.add(id);};
    const bag=o=>{for(const [id,q] of Object.entries(o??{}))if(count(q)>0)put(id);};
    if(!n)return ids;
    bag(n.tuiDo);bag(n.choCat);bag(dataFor(run).phamGradeVault);
    for(const item of Object.values(n.trangBi??{}))put(item);
    for(const stone of n.kinhMach?.manh??[])put(stone);
    put(n.natal);put(dataFor(run).phamGradeNatal);
    for(const loc of Object.values(run.noiChon??{}))if(loc.chuNhan==="nguoi_choi")bag(loc.dongPhu?.kho);
    return ids;
  }
  function discoveryNext(n,realms){
    if(!Number.isInteger(n?.canhGioi)||n.canhGioi<0)return null;
    const rank=n.canhGioi,stage=Math.max(0,n.tieuCanhGioi??0);
    const qi=rank===1&&typeof realms.tuViCan==="function"?luyenKhiLayer(n,realms):null;
    if(qi&&qi.level<9)return {rank,stage,label:"Luyện Khí tầng "+(qi.level+1)};
    const major=rank===0||stage>=(realms.TIEU_MAX??3);
    const to=rank+(major?1:0),sub=major?0:stage+1,row=realms.CANH_GIOI?.[to];
    if(!row)return null;
    const minor=to===1?"tầng 1":realms.TIEU_CANH_GIOI?.[sub];
    return {rank:to,stage:sub,label:[row.ten,minor].filter(Boolean).join(" ")};
  }
  function discoveryPill(row,n,next){
    if(!next||row?.loai!=="dan_duoc"||(row.canh_gioi??0)>next.rank)return false;
    const rank=n.canhGioi;
    const a=row.dot_pha;
    if(a&&next.rank===rank+1&&(a.canh_gioi===undefined||a.canh_gioi===next.rank)&&
       (a.canh_gioi_toi_da===undefined||next.rank<=a.canh_gioi_toi_da))return true;
    const canTrain=rule=>rule&&(rule.canh_gioi??rank)>=rank&&(rule.canh_gioi??rank)<=next.rank&&
       (rule.tieu_canh_gioi===undefined||rule.tieu_canh_gioi<=next.stage);
    if(canTrain(row.tu_luyen))return true;
    return Array.isArray(row.dung)&&row.dung.some(e=>e&&(
      e.pha_binh_canh&&e.pha_binh_canh.canh_gioi===rank||
      e.tu_vi&&typeof e.tu_vi==="object"&&canTrain(e.tu_vi)||
      e.tu_luyen&&typeof e.tu_luyen==="object"&&canTrain(e.tu_luyen)));
  }
  function installItemDiscovery(tt,mod,realms){
    const KEY="itemDiscoveryV1",ACTION=MOD+"_item_discovery_v1";
    let life=null,pending=new Set(),queued=false,saving=false,nonce=0;
    const known=r=>new Set((Array.isArray(dataFor(r)[KEY])?dataFor(r)[KEY]:[]).map(discoveryId).filter(Boolean));
    const current=()=>tt.phase==="ready"?tt.state().run:null;
    const align=r=>{
      const key=r?ascIdentity(r):null;
      if(key!==life){pending=new Set();life=key;nonce++;}
    };
    mod.addAction(ACTION,(ctx,_arg,h)=>{
      if(!ctx.run||ctx.run.ketThuc||ascIdentity(ctx.run)!==life)return "khong_tick";
      const history=known(ctx.run);
      for(const id of pending)if(ctx.content.items.has(id))history.add(id);
      if(history.size>(h.data()?.[KEY]?.length??0))h.setData({...h.data(),[KEY]:[...history].sort()});
      return "khong_tick";
    });
    function schedule(){
      if(queued||saving||!pending.size)return;
      queued=true;
      queueMicrotask(()=>{
        queued=false;const r=current();align(r);
        if(!r||r.ketThuc||r.tran||tt.state().saveLock||tt.game.locked||!pending.size)return;
        const id=life; saving=true;
        const saved=()=>{if(life===id){const prev=known(current());for(const key of pending)if(prev.has(key))pending.delete(key);}saving=false;};
        try{const task=tt.game.modAction(MOD,ACTION);if(task?.then)task.then(saved,saved);else saved();}
        catch(_){saving=false;}
      });
    }
    const record=id=>{
      const r=current();align(r);id=discoveryId(id);
      if(!r||r.ketThuc||!id||!tt.game.env.content.items.has(id)||pending.has(id)||known(r).has(id))return;
      pending.add(id);nonce++;schedule();
    };
    const sample=()=>{
      const r=current();align(r);
      if(!r||r.ketThuc)return;
      const saved=known(r);
      for(const id of discoveryOwned(r)){
        if(saved.has(id)||pending.has(id))continue;
        pending.add(id);nonce++;
      }
      schedule();
    };
    for(const ev of ["itemGained","itemLost","itemUsed"])tt.on(ev,p=>record(p?.id));
    function mount(root){
      const doc=root.ownerDocument,make=(tag,title,parent=root)=>{
        const e=doc.createElement(tag);e.textContent=title??"";parent.append(e);return e;
      };
      const help=make("p","");
      const search=make("input","");search.type="search";search.placeholder="Tìm vật phẩm đã biết…";
      search.setAttribute("aria-label","Tìm vật phẩm đã biết");search.autocomplete="off";
      const list=make("div","");list.style.cssText="display:grid;gap:8px;margin:12px 0;";
      const more=make("button","Xem thêm");more.type="button";more.className="nut-phu";
      let limit=30,stamp="";
      function draw(force=false){
        const r=current();align(r);
        const items=r?tt.game.env.content.items:null;
        const next=discoveryNext(r?.nhanVat,realms);
        const key=[life,nonce,items?.size,next?.label,r?.banDo,r?.viTri,dataFor(r??{} )[KEY]?.length].join("|");
        if(!force&&key===stamp)return;
        stamp=key;list.replaceChildren();more.hidden=true;
        if(!r||!items){help.textContent="Chưa có kiếp đang chơi.";return;}
        help.textContent=next?"Hiện đồ đã sở hữu và đan hỗ trợ bước tới: "+next.label+".":"Chỉ hiện những vật phẩm đã từng sở hữu.";
        const discovered=known(r);
        for(const id of discoveryOwned(r))discovered.add(id);
        for(const id of pending)discovered.add(id);
        const query=normalize(search.value);
        const rows=[];
        for(const [id,row] of Map.prototype.entries.call(items)){
          if(!row?.ten||id.includes("~"))continue;
          const owned=discovered.has(id);
          if(!owned&&!discoveryPill(row,r.nhanVat,next))continue;
          if(query&&!normalize(row.ten).includes(query))continue;
          rows.push({row,owned});
        }
        rows.sort((a,b)=>Number(a.owned)-Number(b.owned)||a.row.ten.localeCompare(b.row.ten,"vi"));
        if(!rows.length){make("p","Chưa có vật phẩm phù hợp.",list);return;}
        for(const {row,owned} of rows.slice(0,limit)){
          const d=make("details",null,list),head=make("summary",row.ten,d);
          head.style.cursor="pointer";
          make("small",owned?"Đã từng sở hữu":"Đan hỗ trợ mốc kế tiếp",d);
          if(row.mo_ta)make("p",row.mo_ta,d);
          if(row.loai==="dan_duoc"){
            if(Number.isFinite(row.dot_pha?.ti_le))make("p","Hỗ trợ đột phá: +"+Math.round(row.dot_pha.ti_le*10000)/100+" điểm phần trăm (khi đúng cảnh giới).",d);
            if(Number.isFinite(row.tu_luyen?.toc_do))make("p","Tốc độ bế quan: +"+Math.round(row.tu_luyen.toc_do*10000)/100+"%.",d);
          }
        }
        more.hidden=rows.length<=limit;
      }
      search.addEventListener("input",()=>{limit=30;draw(true);});
      more.addEventListener("click",()=>{limit+=30;draw(true);});
      draw(true);
      return tt.subscribe(()=>draw());
    }
    mod.ui.addPanel({id:"tra_cuu_vat_pham",title:"Tra cứu vật phẩm",mount});
    return ()=>{tt.subscribe(sample);sample();};
  }
  // Scope this policy to a real Pham Gioi run; keep native item rows resolvable
  // internally so existing saves and scripted references remain readable.
  const phamRelicRealm=({run,world}={})=>!!run?.nhanVat&&!!(run.banDo??world?.id)&&!isUpperMap(run.banDo??world?.id);
  function phamRelicDenied(c,id,keepOwnedLongevity=false){
    if(!phamRelicRealm(c)||typeof id!=="string"||!id.startsWith("item."))return false;
    const m=c.content?.items;
    if(!(m instanceof Map))return false;
    const row=Map.prototype.get.call(m,id)??Map.prototype.get.call(m,id.split("~")[0]);
    if(keepOwnedLongevity&&vktIsLongevityPill(row)){
      const n=c.run.nhanVat,owned=count(n.tuiDo?.[id])+count(n.choCat?.[id])+count(n.tuiDo?.[row.id])+count(n.choCat?.[row.id]);
      if(owned>0)return false;
    }
    return !!row&&(Number(row.pham_cap)>=7||row.bat_diet===true||row.tag?.includes("bat_diet")===true);
  }
  function prunePhamRelics(c,apply=false){
    const r=c.run,n=r?.nhanVat, denied=id=>phamRelicDenied(c,id);
    if(!phamRelicRealm(c)||r.ketThuc||r.tran||c.readOnly)return 0;
    let touched=0;
    const remove=(obj,k)=>{touched++;if(apply)delete obj[k];};
    const bag=obj=>{for(const id of Object.keys(obj??{}))if(denied(id)&&!(count(obj[id])>0&&vktIsLongevityPill(vktLongevityRow(c,id))))remove(obj,id);};
    const list=(obj,k,check)=>{
      const a=obj?.[k];if(!Array.isArray(a)||!a.some(check))return;
      touched++;if(apply)obj[k]=a.filter(x=>!check(x));
    };
    bag(n.tuiDo);bag(n.choCat);bag(r.tongMon?.storage);
    for(const site of Object.values(r.noiChon??{}))if(site?.chuNhan==="nguoi_choi")bag(site.dongPhu?.kho);
    const d=dataFor(r);bag(d.phamGradeVault);
    if(denied(d.phamGradeNatal?.item)||Number(d.phamGradeNatal?.grade)>=7)remove(d,"phamGradeNatal");
    if(denied(n.natal?.item)||Number(n.natal?.grade)>=7)remove(n,"natal");
    for(const [slot,id] of Object.entries(n.trangBi??{}))if(denied(id))remove(n.trangBi,slot);
    list(n,"lockedItems",denied);list(n.kinhMach,"manh",x=>denied(x?.item));
    for(const o of [r.active?.loot?.vat,r.active?.hang?.vat])for(const id of Object.keys(o??{}))if(denied(id))remove(o,id);
    if(Array.isArray(r.orders)){
      const deniedOrders=r.orders.filter(o=>denied(o?.itemId));
      if(deniedOrders.length){
        touched++;
        if(apply){
          r.orders=r.orders.filter(o=>!denied(o?.itemId));
          n.linhThach=(n.linhThach??0)+deniedOrders.reduce((a,o)=>a+(Number.isSafeInteger(o.deposit)&&o.deposit>0?o.deposit:0),0);
        }
      }
    }
    return touched;
  }
  function installPhamRelicBan(tt,mod){
    const action=MOD+"_don_than_bat_diet";let tx=null;
    const guard=(ctx,{id})=>phamRelicDenied(ctx,id)?[]:undefined;
    const hook=tt.core["kernel/modHooks"]??coreWith(tt,"runItemGain");
    if(typeof hook?.addItemGainHook==="function")hook.addItemGainHook(guard);
    mod.addAction(action,ctx=>{prunePhamRelics(ctx,true);return "khong_tick";});
    return ()=>{
      const g=tt.game,items=g.env?.content?.items,recipes=g.env?.content?.donPhuong;
      const c=()=>tx??{run:tt.state().run,world:g.env?.world,content:g.env?.content};
      const denied=(id,ctx=c())=>phamRelicDenied(ctx,id);
      const wraps=(map,hide)=>{
        if(!(map instanceof Map))return;
        const entries=map.entries,values=map.values,keys=map.keys,each=map.forEach,get=map.get;
        map.entries=map[Symbol.iterator]=function*(){
          const a=c();for(const [k,v] of entries.call(this))if(!hide(k,v,a))yield [k,v];
        };
        map.values=function*(){const a=c();for(const v of values.call(this))if(!hide(v?.id,v,a))yield v;};
        map.keys=function*(){const a=c();for(const k of keys.call(this))if(!hide(k,get.call(this,k),a))yield k;};
        map.forEach=function(cb,thisArg){const a=c();return each.call(this,(v,k)=>{if(!hide(k,v,a))cb.call(thisArg,v,k,this);});};
      };
      wraps(items,(id,_row,a)=>phamRelicDenied(a,id,true));
      wraps(recipes,(_id,row,a)=>denied(row?.ra,a)||denied(row?.ra_cuc,a));
      const recipeDenied=(v,a)=>denied(v?.ra,a)||denied(v?.ra_cuc,a);
      if(recipes instanceof Map){
        const get=recipes.get,has=recipes.has;
        recipes.get=function(id){const row=get.call(this,id);return recipeDenied(row,c())?undefined:row;};
        recipes.has=function(id){return has.call(this,id)&&!recipeDenied(get.call(this,id),c());};
      }
      for(const name of ["read","act","natalAct"]){
        const fn=g[name];if(typeof fn!=="function")continue;
        g[name]=function(cb,...args){
          if(typeof cb!=="function")return fn.call(this,cb,...args);
          return fn.call(this,ctx=>{
            const last=tx;tx=ctx;
            try{
              if(name!=="read")prunePhamRelics(ctx,true);
              const val=cb(ctx);
              if(name!=="read")prunePhamRelics(ctx,true);
              return val;
            }finally{tx=last;}
          },...args);
        };
      }
      const note="Phàm Giới không có vật phẩm Thần phẩm hoặc Bất Diệt.";
      for(const name of ["useItem","datManh","deoTrangBi","shopOrder","auctionConsign","towerUsePill"]){
        const fn=g[name];if(typeof fn!=="function")continue;
        g[name]=function(arg,...args){
          if(phamRelicDenied(c(),name==="datManh"?arg?.item:arg,name==="useItem"||name==="towerUsePill")){vktToast(mod.ui,note);return;}
          return fn.call(this,arg,...args);
        };
      }
      const host=g.shopView;
      if(typeof host==="function"){
        function forbidden(index){return host.call(g)?.offers?.some(o=>o.index===index&&denied(o.itemId));}
        g.shopView=function(...args){
          const view=host.apply(this,args);
          return view&&phamRelicRealm(c())?{...view,offers:view.offers?.filter(o=>!denied(o.itemId))}:view;
        };
        for(const name of ["shopBuy","shopBuyQuote"]){
          const fn=g[name];if(typeof fn!=="function")continue;
          g[name]=function(i,...args){return forbidden(i)?(name==="shopBuyQuote"?0:vktToast(mod.ui,note)):fn.call(this,i,...args);};
        }
      }
      const auction=g.auctionView,bid=g.auctionBid;
      if(typeof auction==="function"){
        g.auctionView=function(...args){
          const view=auction.apply(this,args);
          if(!view||!phamRelicRealm(c()))return view;
          return {...view,...(denied(view.live?.itemId)?{live:null}:{}),
            ...Object.fromEntries(["offers","lots","upcoming","history"].filter(k=>Array.isArray(view[k]))
              .map(k=>[k,view[k].filter(x=>!denied(x?.itemId))]))};
        };
        if(typeof bid==="function")g.auctionBid=function(...args){return denied(auction.call(this)?.live?.itemId)?vktToast(mod.ui,note):bid.apply(this,args);};
      }
      const fx=tt.core["kernel/effects"],reg=fx?.registry??fx?.__modPrivate?.registry,arg=fx?.itemArg??fx?.__modPrivate?.itemArg;
      const native=reg?.get?.("add_item");
      if(typeof native==="function"&&typeof arg==="function")reg.set("add_item",function(value,ctx,...rest){
        if(phamRelicRealm(ctx)&&phamRelicDenied(ctx,arg(ctx,value)?.id))return;
        return native.call(this,value,ctx,...rest);
      });
      let queued=false;
      const check=()=>{
        if(queued||g.locked||tt.state().saveLock||!prunePhamRelics(c()))return;
        queued=true;
        queueMicrotask(()=>{
          try{
            if(!g.locked&&!tt.state().saveLock&&prunePhamRelics(c()))g.modAction(MOD,action);
          }finally{queued=false;}
        });
      };
      tt.on("runStart",check);tt.subscribe(check);check();
    };
  }
  function restoreSealedItemVault(ctx){
    const r=ctx.run,n=r?.nhanVat;
    if(!n||r.ketThuc||r.tran)return 0;
    const old=dataFor(r),stored=old.phamGradeVault??{},next={...old},remain=Object.create(null);
    let moved=0;
    for(const [id,num] of Object.entries(stored)){
      if(phamRelicDenied(ctx,id)){remain[id]=num;continue;}
      if(!Number.isSafeInteger(num)||num<=0||!id.startsWith("item.")||!ctx.content.items.has(id)){
        remain[id]=num;continue;
      }
      const pending=n.choCat??(n.choCat={}),previous=pending[id]??0;
      if(!Number.isSafeInteger(previous+num)){remain[id]=num;continue;}
      pending[id]=previous+num;moved+=num;
    }
    if(moved){
      if(Object.keys(remain).length)next.phamGradeVault=remain;else delete next.phamGradeVault;
    }
    if(old.phamGradeNatal&&!n.natal&&ctx.content.items.has(old.phamGradeNatal.item)&&
       !(phamRelicRealm(ctx)&&(phamRelicDenied(ctx,old.phamGradeNatal.item)||Number(old.phamGradeNatal.grade)>=7))){
      n.natal=structuredClone(old.phamGradeNatal);delete next.phamGradeNatal;moved++;
    }
    if(moved)r.modData={...r.modData,[MOD]:next};
    return moved;
  }
  function installItemVaultRestore(tt,mod){
    const action=MOD+"_tra_do_niem_phong";
    mod.addAction(action,ctx=>{restoreSealedItemVault(ctx);return "khong_tick";});
    return ()=>{
      let queued=null;
      const check=()=>{
        const {run:r,saveLock}=tt.state(),g=tt.game,c=g?.env?.content,n=r?.nhanVat;
        if(!n||r.ketThuc||r.tran||saveLock||g.locked||!c?.items)return;
        const d=dataFor(r),id=ascIdentity(r);
        const stored=Object.entries(d.phamGradeVault??{}).some(([k,v])=>k.startsWith("item.")&&Number.isSafeInteger(v)&&v>0&&c.items.has(k)&&!phamRelicDenied({run:r,world:g.env.world,content:c},k)&&Number.isSafeInteger((n.choCat?.[k]??0)+v));
        if(!(stored||d.phamGradeNatal&&!n.natal&&c.items.has(d.phamGradeNatal.item)&&!(phamRelicRealm({run:r,world:g.env.world})&&(phamRelicDenied({run:r,world:g.env.world,content:c},d.phamGradeNatal.item)||Number(d.phamGradeNatal.grade)>=7)))||queued===id)return;
        queued=id;queueMicrotask(()=>{
          try{
            const now=tt.state();
            if(ascIdentity(now.run)===id&&!now.saveLock&&!g.locked&&!now.run?.tran){
              g.modAction(MOD,action);
              g.flushSave?.();
            }
          }finally{queued=null;}
        });
      };
      tt.subscribe(check);tt.on("runStart",check);check();
    };
  }

  const TENFOLD_VENUES={
    court:{title:"Triều đình",icon:"御",color:0x9b4d32,action:"Xem cáo thị triều đình",
      desc:"Trước phủ có bảng việc dân sự. Một viên thư lại đang đối chiếu sổ vận lương.",
      task:"Giúp đối chiếu sổ vận lương",stat:"ngo_tinh",
      ok:"Thư lại đối lại sổ, xác nhận công việc rồi gửi một khoản thù lao.",fail:"Viên thư lại chỉ ra một chỗ ghi nhầm. Chuyến này không có công thưởng."},
    sect:{title:"Tông môn / Tiên môn",icon:"門",color:0x32614b,action:"Bái phỏng sơn môn",
      desc:"Đệ tử canh cổng mời khách dừng chân ở ngoại viện. Hôm nay có một buổi giảng đạo mở cho người lữ hành.",
      task:"Nghe giảng và luận đạo",stat:"ngo_tinh",
      ok:"Ngươi ngộ ra một nét trong phép vận tức của sơn môn.",fail:"Lời giảng sâu hơn dự liệu. Ngươi nghe hết, nhưng chưa thông."},
    school:{title:"Môn phái",icon:"劍",color:0x485b86,action:"Ghé sân luyện của môn phái",
      desc:"Trong sân ngoài, các đệ tử đang luyện thân pháp. Một người rời hàng, mời ngươi thử vài bước.",
      task:"Thử bộ pháp",stat:"than_phap",
      ok:"Mấy bước thử giúp ngươi nhận ra một chỗ thừa trong cách vận lực.",fail:"Ngươi trật nhịp ở bước cuối. Người kia thu thế và chỉ lại vị trí đặt chân."},
    holy:{title:"Thánh địa",icon:"聖",color:0x946c2f,action:"Thăm thánh địa",
      desc:"Sau lớp bia đá là một đàn cổ. Người giữ đàn cho phép khách lặng ngồi ở phía ngoài.",
      task:"Tĩnh tọa trước đàn cổ",stat:"dao_tam",
      ok:"Tạp niệm lắng xuống. Ngươi vận tức trọn một vòng mà không bị ngắt.",fail:"Tiếng gió làm tâm niệm xao động. Tu vi không tiến thêm."}
  };
  function installTenfoldVenues(tt,mod){
    const ids=Object.fromEntries(Object.keys(TENFOLD_VENUES).map(k=>[k,"ev."+MOD+"_dia_do_"+k]));
    const LOC=MOD+"_dia_do_diem", WORK=MOD+"_dia_do_tham";
    const realms=tt.core["kernel/realms"],fx=tt.core["kernel/effects"];
    const at=(w,r,s)=>r&&!r.ketThuc&&r.banDo===w?.id?w.geoV22?.venues?.[s]:null;
    function claimKey(w,slot){return w.id+"|"+slot;}
    const already=(r,w,slot)=>!!dataFor(r).tenfoldVisits?.[claimKey(w,slot)];
    mod.addCondition(LOC,(arg,ctx)=>{
      const {kind,fresh}=typeof arg==="string"?{kind:arg}:arg??{};
      const r=ctx.run,w=ctx.world,slot=ctx.enc?.slot??r?.viTri;
      return !!r&&r.viTri===slot&&at(w,r,slot)?.[0]===kind&&(!fresh||!already(r,w,slot));
    },{describe:()=>"Chỉ có thể làm một lần tại điểm này trong mỗi kiếp."});
    mod.addEffect(WORK,(out,ctx,_result,h)=>{
      const r=ctx.run,w=ctx.world,slot=ctx.enc?.slot??r?.viTri,site=at(w,r,slot);
      if(typeof fx?.applyEffects!=="function"||!site||r.viTri!==slot||site[0]!==out?.kind||already(r,w,slot)||typeof out?.ok!=="boolean")return;
      const now=h.data()??{}, def=TENFOLD_VENUES[site[0]];
      h.setData({...now,tenfoldVisits:{...(now.tenfoldVisits??{}),[claimKey(w,slot)]:true}});
      const notes=[{log:site[1]+": "+(out.ok?def.ok:def.fail)}];
      if(out.ok&&site[0]==="court")notes.push({linh_thach:w.geoV22.upper?28:10});
      else if(out.ok){
        const nv=r.nhanVat,cap=realms?.tuViCan?.(nv.canhGioi,nv.tieuCanhGioi);
        const gain=Math.min(Math.max(0,(Number(cap)||0)-(Number(nv.tuVi)||0)),Math.floor((Number(cap)||0)*(site[0]==="holy"?.005:.003)));
        if(gain>0)notes.push({tu_vi:gain});
      }
      fx.applyEffects(notes,ctx);
    });
    mod.addContent({"encounters/dia_do_10x_the_luc.yaml":Object.entries(TENFOLD_VENUES).map(([kind,d])=>({
      id:ids[kind],kind:"su_kien",weight:0,ten:d.action,text:d.desc,requires:{[LOC]:kind},
      choices:[
        {text:d.task,requires:{[LOC]:{kind,fresh:true}},check:{chi_so:d.stat,do_kho:"+1",theo_nguoi_choi:true},
          success:[{[WORK]:{kind,ok:true}}],partial:[{[WORK]:{kind,ok:false}}],failure:[{[WORK]:{kind,ok:false}}]},
        {text:"Rời đi",effects:[]}
      ]
    }))});
    const live=()=>tt.phase==="ready"&&tt.game?{world:tt.game.env.world,run:tt.state().run}:{};
    mod.modify("placeActivities",({slot,value})=>{
      const {world,run}=live(),site=at(world,run,slot),id=site?ids[site[0]]:null;
      if(!id||run.viTri!==slot||value.some(x=>x.id===id))return value;
      return [...value,{id,kind:"tien_ich",group:"khac"}];
    });
    mod.modify("mapTooltip",({slot,value})=>{
      const {world,run}=live(),site=at(world,run,slot);
      if(!site)return value;
      return [...value,site[1],"Đến điểm này để "+TENFOLD_VENUES[site[0]].action.toLocaleLowerCase("vi")+"."];
    });
  }
  function makeTenfoldVenueMarkers(api,w,gx){
    const {Container,Graphics,Text}=api.pixi,parent=new Container(),m=[];
    parent.eventMode="none";parent.label="Tông môn và triều đình";
    for(const [slot,[kind,name]] of Object.entries(gx.venues??{})){
      const def=TENFOLD_VENUES[kind],point=w.slot(slot),pin=new Container(),dot=new Graphics();
      pin.eventMode="none";pin.label=name;pin.position.set(point.x,point.y);
      dot.poly([0,-5.6,5.2,0,0,5.6,-5.2,0],true).fill({color:def.color,alpha:.9}).stroke({color:0xfff3ca,width:.85,alpha:.94});
      const glyph=new Text({text:def.icon,style:{fontFamily:"Georgia, serif",fontSize:6.2,fill:0xfff7dd}});
      glyph.anchor.set(.5);glyph.position.set(0,-.35);glyph.resolution=3;
      dot.position.set(7.5,-8.5);glyph.position.set(7.5,-9);pin.addChild(dot,glyph);
      const label=trackMapText(new Text({text:mapName(name),style:{fontFamily:VKT_TEXT_FONT,fontSize:8.8,fill:def.color,stroke:{color:0xfff5d9,width:1.6}}}));
      label.anchor.set(0,.5);label.position.set(16,-8.5);label.resolution=3;
      pin.addChild(label);pin.visible=false;label.visible=false;parent.addChild(pin);
      m.push({slot,point,pin,label});
    }
    let run,lastZoom,dirty=true;
    return {parent,update(zoom){
      const live=api.state().run,show=zoom>(gx.upper?1.7:1.3),names=zoom>(gx.upper?3.3:2.85);
      const level=(show?1:0)+(names?2:0);
      if(live===run&&level===lastZoom&&!dirty)return false;
      dirty=false;run=live;lastZoom=level;
      const here=run?.viTri,shown=new Set(run?.daKhamPha??[]);
      const discs=run?.vungDaMo??[];
      for(const item of m){
        const {point:p,slot}=item;
        const open=slot===here||shown.has(slot)||discs.some(([x,y,r])=>(x-p.x)**2+(y-p.y)**2<=r*r);
        item.pin.visible=!!run&&!run.ketThuc&&open&&(show||slot===here);
        item.label.visible=names||slot===here;
      }
      return true;
    }};
  }
  function mapNames10(w,gx){
    for(const p of gx.coords){
      if(!p.name)continue;
      const row=w.slot(p.slot), d=row?.dia_danh&&w.diaDanh(row.id);
      if(d&&!Object.values(ASC_ANCHOR).includes(row.id)){d.ten=mapName(p.name);d.ten_han=d.ten;}
    }
    w.infoCache?.clear();
  }
  function applyTenfoldUpper(tt,gx){
    const g=tt.game,w=g.env.world,map=tt.map, moved=new Map(), attached=new Map();
    const previous=w.slots.map(s=>({id:s.id,x:s.x,y:s.y,zone:ATLAS_ZONE[Number(s.id.slice(5))]}));
    const index=spatialPoints(previous,31);
    const move=(a,p)=>{if(a&&p){a.x=p.x;a.y=p.y;}};
    for(const p of gx.coords){
      const s=w.slot(p.slot);
      if(!s)throw Error("Thiếu địa điểm Tiên Giới.");
      moved.set(s.id,p);
      if(s.dia_danh)attached.set(s.dia_danh,p);
      move(s,p);
      s.ven_bien=!!(p.flags&1);
    }
    for(const d of w.data.diaDanh){
      const link=attached.get(d.id);
      if(link){move(d,link);continue;}
      if(d.id===ASC_MARKER||["bien","dai_duong"].includes(d.loai))continue;
      const nearest=index(d.x,d.y,125);if(nearest?.zone==="t")move(d,moved.get(nearest.id));
    }
    for(const s of w.havenSlots){
      const ref=w.haven(s.id),p=attached.get(ref?.neo);
      if(p){move(s,p);move(w.diaDanh(s.id),p);}
    }
    for(const s of w.seaSlots){
      if(!pointInAtlas(s.x,s.y,gx.coast))continue;
      const p={x:s.x,y:s.y}, centroid={x:gx.box[0]+gx.box[2]/2,y:gx.box[1]+gx.box[3]/2};
      let x=s.x,y=s.y,ok=false;
      for(let n=1;n<=72;n++){
        const a=Math.atan2(s.y-centroid.y,s.x-centroid.x)+.25;
        x=s.x+Math.cos(a)*n*8;y=s.y+Math.sin(a)*n*8;
        if(x<7||x>1913||y<7||y>1073)continue;
        if(!pointInAtlas(x,y,gx.coast)){ok=true;break;}
      }
      if(!ok)continue;
      p.x=x;p.y=y;
      move(s,p);move(w.seaPoint(s.id),p);move(g.env.content.seaPoints.get(s.id),p);
      map.seaPoints?.sprites?.get(s.id)?.position.set(x,y);
    }
    w.geoV22=gx;mapNames10(w,gx);
    const tx=map.labels?.items;
    for(const item of tx??[]){
      const d=item.diaDanh;
      if(d){move(item,d);item.text=d.ten;if(item.label)item.label.text=d.ten;}
      else {const nearest=index(item.x,item.y,125);if(nearest?.zone==="t")move(item,moved.get(nearest.id));}
    }
    if(map.nodes)map.nodes.runCache=undefined;
    map.diaDanhCache=undefined;map.pinCache=undefined;map.fogCache=undefined;
    map.focusPlayer(false,true);map.requestRender();
  }
  function capTenfoldCamera(cam,gx){
    const previous=cam.maxScale;
    // The atlas scale is geographic, not a reason to magnify every raster
    // pixel by sqrt(10) again. Leave enough room for close-up native labels.
    cam.maxScale=Math.max(cam.minScale??.5,Math.min(previous||10,gx.upper?5.8:5.2));
    if(cam.scale>cam.maxScale){
      const [x,y]=cam.screenToWorld(cam.width*.5,cam.height*.5);
      cam.centerOn(x,y,cam.maxScale);
    }
    return ()=>{cam.maxScale=previous;};
  }
  function improveTenfoldTargets(map,Graphics){
    const slots=map.slots,nativeUpdate=slots?.update,nativeAt=map.nodeAt;
    if(!slots?.root||typeof nativeUpdate!=="function"||typeof nativeAt!=="function")return ()=>{};
    const extra=new Graphics();extra.eventMode="none";slots.root.addChild(extra);
    let lastKey="";
    const ink=[0x7d7162,0x453937,0x83623a,0x3c6f59,0x4b6084,0x644672];
    function update(cam,...args){
      const result=nativeUpdate.call(this,cam,...args);
      const marks=this.visibleSlots??[];
      const key=cam.zoom<2.6?"off":[cam.x,cam.y,cam.scale,cam.width,cam.height,marks.map(m=>m.slot?.id).join(",")].join("|");
      if(key===lastKey)return result;
      lastKey=key;extra.clear();
      if(cam.zoom<2.6)return result;
      // Never add points in the clouds: draw only points selected by the
      // native map after its normal visibility/visited checks.
      const nodes=new Set(map.nodes?.visibleNodes?.map(n=>n.slot)??[]);
      for(const {slot,sx,sy} of marks){
        if(!slot||nodes.has(slot.id)||slot.ngoaiHai)continue;
        const color=ink[Math.min(ink.length-1,Math.max(0,Math.floor(slot.cap_nen??0)))]??ink[1];
        const radius=slot.co_dinh?6.5:4.7;
        if(slot.co_dinh){extra.circle(sx,sy,radius).stroke({color:0xf6ead2,width:2.65,alpha:.90});extra.circle(sx,sy,radius).stroke({color,width:1.30,alpha:.94});}
        else extra.circle(sx,sy,radius).fill({color,alpha:.93}).stroke({color:0xfff2d4,width:1.0,alpha:.96});
      }
      return result;
    }
    function pick(x,y,radius){
      const direct=nativeAt.call(this,x,y,radius);
      if(direct||radius!==undefined||this.realmMode||this.cam.zoom<2.6)return direct;
      let id=null,d=20*20;
      for(const n of this.nodes?.visibleNodes??[]){
        const q=(n.sx-x)**2+(n.sy-y)**2;
        if(q<d){d=q;id=n.slot;}
      }
      // Use a smaller hit area on simple dots, and select the nearest
      // actually visible point rather than selecting through fog.
      for(const n of slots.visibleSlots??[]){
        if(n.slot?.ngoaiHai)continue;
        const q=(n.sx-x)**2+(n.sy-y)**2;
        if(q<d&&q<15*15){d=q;id=n.slot.id;}
      }
      return id??direct;
    }
    slots.update=update;map.nodeAt=pick;
    return ()=>{
      if(slots.update===update)slots.update=nativeUpdate;
      if(map.nodeAt===pick)map.nodeAt=nativeAt;
      extra.destroy();
    };
  }
  function mountTenfold(layer,api,w,gx){
    const {Sprite,Texture,Graphics,Text}=api.pixi,map=api.map,cam=map.cam;
    const [x,y,width,height]=gx.box, texture=Texture.from(gx.image), paper=new Sprite(texture);
    paper.eventMode="none";paper.position.set(x,y);paper.width=width;paper.height=height;
    const root=map.tiles?.root??layer;
    if(!gx.upper&&root.filters?.some(f=>f.vktNativeInk))root.filters=root.filters.filter(f=>!f.vktNativeInk);
    const restoreZoom=capTenfoldCamera(cam,gx);
    const oldChildren=map.tiles?.base?.children??[],baseVisibility=oldChildren.map(c=>c.visible),stage=map.tiles?.tiles, stageVisible=stage?.visible;
    if(!gx.upper){oldChildren.forEach(c=>{c.visible=false;});if(stage)stage.visible=false;}
    root.addChild(paper);
    let lowerTex=null,lowerSprite=null;
    if(gx.upper&&gx.lowerArt){
      lowerTex=Texture.from(gx.lowerArt);lowerSprite=new Sprite(lowerTex);
      lowerSprite.eventMode="none";lowerSprite.position.set(0,450);lowerSprite.width=1920;lowerSprite.height=630;
      root.addChild(lowerSprite);
    }
    const restoreTargets=improveTenfoldTargets(map,Graphics);
    // Forests are already baked into the atlas. Avoid thousands of reactive
    // tree polygons on top of the same art at every close zoom.
    const boundaries=new Graphics(), region=new api.pixi.Container();
    boundaries.eventMode=region.eventMode="none";
    for(const [[a,b],[u,v]] of gx.upper?(gx.borders??[]):[]){
      const dx=u-a,dy=v-b;
      boundaries.moveTo(a,b).quadraticCurveTo(a+dx*.5-dy*.045,b+dy*.5+dx*.045,u,v);
    }
    boundaries.stroke({width:1.15,color:0x8c6641,alpha:.66});
    region.addChild(boundaries);
    for(const tag of gx.labels){
      const t=trackMapText(new Text({text:mapName(tag.name.toLocaleUpperCase("vi")),style:{fontFamily:VKT_TEXT_FONT,fontSize:14,fill:0x493322,letterSpacing:.6,stroke:{color:0xf6ead2,width:2}}}));
      t.anchor.set(.5);t.resolution=3;t.position.set(tag.x,tag.y-7);region.addChild(t);
    }
    const venues=makeTenfoldVenueMarkers(api,w,gx);
    layer.addChild(region,venues.parent);
    let labels=null;
    function refresh(){
      const zoom=cam.scale;
      const showRegions=zoom<(gx.upper?3.6:2.8);
      const redrawVenues=venues.update(zoom);
      if(labels!==showRegions||redrawVenues){region.visible=showRegions;labels=showRegions;map.requestRender();}
    }
    // Only poll the run a few times a second while idle; zoom events update
    // immediately and native map activity stays responsive.
    cam.onChange?.(refresh);
    const tick=setInterval(refresh,120);
    refresh();map.requestRender();
    return ()=>{
      clearInterval(tick);
      const i=cam.listeners?.indexOf(refresh)??-1;
      if(i>=0)cam.listeners.splice(i,1);
      restoreZoom();restoreTargets();
      lowerSprite?.destroy();lowerTex?.destroy(true);
      paper.destroy();region.destroy({children:true});venues.parent.destroy({children:true});texture.destroy(true);
      if(!gx.upper){oldChildren.forEach((c,i)=>{c.visible=baseVisibility[i];});if(stage)stage.visible=stageVisible;}
    };
  }
  function chooseGeography(tt){
    const g=tt.game,w=g.env.world,r=tt.state().run;
    if(!r||r.ketThuc||r.banDo!==w.id)return null;
    // The illustrated atlas in atlas/ (or atlas_compat/) is the upper-world map.
    const upper=false;
    if(w.id!=="1677-9o29bl"||dataFor(r).geoPham!==1)return null;
    const v=edition(r,upper),def=GEOGRAPHIES[v.group]?.[v.index];
    if(!def)return null;
    const parse=s=>{const chars=atob(s),bytes=Uint8Array.from(chars,x=>x.charCodeAt(0));return new DataView(bytes.buffer);};
    const p=parse(def.p), sea=parse(def.s);
    if(p.byteLength!==w.slots.length*6||sea.byteLength%4!==0)return null;
    const coords=w.slots.map((slot,i)=>({slot:idPoint(slot),
      x:p.getUint16(i*6,true)/10,y:p.getUint16(i*6+2,true)/10,
      dat:p.getUint8(i*6+4),flags:p.getUint8(i*6+5)}));
    function idPoint(slot){return slot.id;}
    const water=Array.from({length:sea.byteLength/4},(_,i)=>({x:sea.getUint16(i*4,true)/10,y:sea.getUint16(i*4+2,true)/10}));
    const file="/core/canh-gioi/ui/dia-do/"+v.group+"-"+(v.index+1)+".svg";
    return {upper,title:def.n,coords,water,labels:def.l,file,stamp:"22/"+v.group+"/"+v.index,identity:ascIdentity(r)};
  }
  function underLoadNotice(upper=false){
    // A custom map is optional. A slow image or suspended animation must
    // never keep an overlay over the native game.
    if(window.__pnttMapHandoff?.active||document.querySelector("[data-vkt-ink-transition]"))return ()=>{};
    const cover=document.createElement("div");
    cover.setAttribute("role","status");cover.dataset.diaDoMount="true";
    cover.textContent=upper?"Đang mở địa đồ Tam Giới…":"Đang mở địa đồ…";
    cover.style.cssText="position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483645;max-width:calc(100% - 24px);padding:6px 14px;border:1px solid #b4935e;border-radius:8px;background:#f6edda;color:#5a4329;font-size:14px;box-shadow:0 3px 12px #3c2c1633;pointer-events:none;";
    cover.style.fontFamily=VKT_TEXT_FONT;
    document.body.append(cover);
    const release=()=>{clearTimeout(timer);cover.remove();};
    const timer=setTimeout(release,6200);
    return release;
  }
  async function loadGeography(tt){
    const newer=await loadTenfold(tt);
    if(newer)return newer;
    const project=chooseGeography(tt);
    if(!project)return null;
    const unmask=underLoadNotice(project.upper),image=new Image();
    let objectURL;
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),3800);
    const deadline=new Promise((_,reject)=>ctl.signal.addEventListener("abort",()=>reject(Error("Hết thời gian tải bản đồ dự phòng")),{once:true}));
    deadline.catch(()=>{});
    try{
      const relative=project.file.slice(("/core/canh-gioi/").length);
      // Read the installed ZIP directly rather than requiring a service worker.
      const fallbackRead=readCutFromPack(relative);
      // Start URL fallback if the browser hasn't delivered the offline bytes promptly.
      const saved=await Promise.race([fallbackRead,new Promise(resolve=>setTimeout(()=>resolve(null),900)),deadline]);
      if(saved?.size)objectURL=URL.createObjectURL(saved);
      await Promise.race([new Promise((ok,no)=>{
        image.onload=ok;image.onerror=()=>no(Error("Không tìm thấy ảnh bản đồ."));
        image.src=objectURL??project.file;
      }),deadline]);
      if(ascIdentity(tt.state().run)!==project.identity){unmask();return null;}
      return {...project,image,unmask};
    }catch(e){
      unmask();
      vktToast(tt.ui,"Chưa tải được địa đồ mới. Tiếp tục bằng bản đồ hiện có.");
      console.warn("Địa đồ mới không tải được:",e);return null;
    }finally{
      clearTimeout(timer);image.onload=null;image.onerror=null;
      if(objectURL)URL.revokeObjectURL(objectURL);
    }
  }
  // A game can finish boot on the rebirth screen with no active run. The
  // native newRun event is also a map entry point, not just initial boot.
  function installGeographyLifecycle(tt,mod){
    let inFlight=null;
    const tried=new WeakMap();
    const supported=(w,r)=>!!w&&!!r&&!r.ketThuc&&r.banDo===w.id;
    const prime=(geo,r)=>{
      const {saveLock}=tt.state(),g=tt.game;
      if(geo&&!saveLock&&!g.locked&&dataFor(r).geoFog!==geo.stamp){
        g.modAction(MOD,GEO_PRIME,geo.stamp);g.flushSave?.();
      }
    };
    function refresh(){
      if(inFlight)return inFlight;
      const w=tt.game.env.world,r=tt.state().run;
      repairNativeMapNames(tt,w);
      if(!supported(w,r))return Promise.resolve(null);
      if(w.geoV22){prime(w.geoV22,r);return Promise.resolve(w.geoV22);}
      const key=ascIdentity(r);
      if(tried.get(w)===key)return Promise.resolve(null);
      tried.set(w,key);
      const release=window.__pnttMapHandoff?.begin();
      let geo=null;
      inFlight=(async()=>{
        try{
          geo=await loadGeography(tt);
          const live=tt.state().run;
          if(tt.game.env.world!==w||!supported(w,live)||ascIdentity(live)!==key)return null;
          applyEdition(tt);
          applyGeography(tt,geo);
          if(!isUpperMap(w.id)&&tt.map?.borders?.root)tt.map.borders.root.visible=false;
          if(geo?.tenfold){
            mod.ui.addSlot("mapLayer",{id:"dia_do_10x",mount(layer,api){
              if(tt.game.env.world!==w||w.geoV22!==geo)return;
              return mountTenfold(layer,api,w,geo);
            }});
          }
          if(!geo?.tenfold&&w.id===ASC_ATLAS_ID&&!tt.state().saveLock&&!tt.game.locked&&String(dataFor(live).geoFog??"").startsWith("22/upper/")){
            tt.game.modAction(MOD,GEO_NATIVE_UPPER,null);tt.game.flushSave?.();
          }
          prime(geo,tt.state().run);
          return geo;
        }catch(error){
          modMapWarn(tt,error);
          return null;
        }finally{
          inFlight=null;
          geo?.unmask();
          if(release){
            // Apply the final camera/tiles and submit one canvas frame under the cover.
            if(tt.map)tt.map.forceFrame=true;
            tt.map?.requestRender();
            requestAnimationFrame(()=>requestAnimationFrame(release));
          }
          const next=tt.state().run;
          if(supported(tt.game.env.world,next)&&(tt.game.env.world!==w||ascIdentity(next)!==key)){
            queueMicrotask(refresh);
          }
        }
      })();
      return inFlight;
    }
    tt.on("runStart",()=>{
      const release=window.__pnttMapHandoff?.begin();
      queueMicrotask(async()=>{
        try{await refresh();}
        finally{
          if(release){
            if(tt.map)tt.map.forceFrame=true;
            tt.map?.requestRender();
            requestAnimationFrame(()=>requestAnimationFrame(release));
          }
        }
      });
    });
    return refresh;
  }
  function spatialPoints(list,step){
    const w=128,bins=new Map();
    for(const p of list){
      const key=Math.floor(p.x/step)+w*Math.floor(p.y/step);
      const rows=bins.get(key)??[];rows.push(p);bins.set(key,rows);
    }
    return (x,y,max=step*2)=>{
      if(!Number.isFinite(x)||!Number.isFinite(y))return null;
      const lx=Math.floor(x/step),ly=Math.floor(y/step),span=Math.ceil(max/step);
      let best=null,limit=max*max;
      for(let row=ly-span;row<=ly+span;row++)for(let col=lx-span;col<=lx+span;col++){
        for(const p of bins.get(col+row*w)??[]){
          const dist=(x-p.x)**2+(y-p.y)**2;
          if(dist<limit){limit=dist;best=p;}
        }
      }
      return best;
    };
  }
  // Non-rendered land raster. Multi-source travel cost from existing capitals
  // gives every cell at most one sovereign and retains connected frontiers.
  function buildRoyalTerritories(coast,capitals,features,step=12){
    if(coast?.length<3||!capitals.length)return null;
    const x0=Math.floor(Math.min(...coast.map(p=>p[0]))/step)*step,
      y0=Math.floor(Math.min(...coast.map(p=>p[1]))/step)*step;
    const cols=1+Math.floor((Math.max(...coast.map(p=>p[0]))-x0)/step),
      rows=1+Math.floor((Math.max(...coast.map(p=>p[1]))-y0)/step), size=cols*rows;
    const land=new Uint8Array(size), barrier=new Float32Array(size), owner=new Int16Array(size),
      dist=new Float64Array(size);
    owner.fill(-1);dist.fill(Infinity);
    const index=spatialPoints(features,step*2), cx=i=>x0+((i%cols)+.5)*step, cy=i=>y0+(Math.floor(i/cols)+.5)*step;
    for(let i=0;i<size;i++){
      const x=cx(i),y=cy(i);
      if(!pointInAtlas(x,y,coast))continue;
      land[i]=1;
      const near=index(x,y,step*1.8);
      if(near)barrier[i]=near.cost*(1-Math.hypot(near.x-x,near.y-y)/(step*1.8));
    }
    const cells=[],costs=[];
    function push(i,cost){
      let j=cells.length;cells.push(i);costs.push(cost);
      while(j>0){
        const p=(j-1)>>1;if(costs[p]<=cost)break;
        cells[j]=cells[p];costs[j]=costs[p];j=p;
      }
      cells[j]=i;costs[j]=cost;
    }
    function pop(){
      const top=cells[0],distance=costs[0],i=cells.pop(),d=costs.pop();
      if(cells.length){
        let j=0;
        while(j*2+1<cells.length){
          let n=j*2+1;
          if(n+1<cells.length&&costs[n+1]<costs[n])n++;
          if(costs[n]>=d)break;
          cells[j]=cells[n];costs[j]=costs[n];j=n;
        }
        cells[j]=i;costs[j]=d;
      }
      return [top,distance];
    }
    const seats=[...capitals].sort((a,b)=>a.country.localeCompare(b.country));
    for(let s=0;s<seats.length;s++){
      const p=seats[s];let best=-1,score=Infinity;
      for(let i=0;i<size;i++)if(land[i]&&owner[i]<0){
        const d=(cx(i)-p.x)**2+(cy(i)-p.y)**2;
        if(d<score){best=i;score=d;}
      }
      if(best>=0){owner[best]=s;dist[best]=0;push(best,0);}
    }
    function visit(i,j,d){
      if(!land[j])return;
      // A ridge or river is costly to cross. Plains are cheap; do not turn
      // mountain or river cells into holes in the political map.
      const next=d+1+(barrier[i]+barrier[j])*.5+
        .12*(1+Math.sin(cx(j)*.071+cy(j)*.037));
      if(next>=dist[j]-1e-7)return;
      dist[j]=next;owner[j]=owner[i];push(j,next);
    }
    while(cells.length){
      const [i,d]=pop();if(d!==dist[i])continue;
      const col=i%cols,row=(i-col)/cols;
      if(col>0)visit(i,i-1,d);if(col+1<cols)visit(i,i+1,d);
      if(row>0)visit(i,i-cols,d);if(row+1<rows)visit(i,i+cols,d);
    }
    const capitalIndex=spatialPoints(seats,step);
    return (x,y)=>{
      if(!Number.isFinite(x)||!Number.isFinite(y)||!pointInAtlas(x,y,coast))return;
      const col=Math.floor((x-x0)/step),row=Math.floor((y-y0)/step);
      const current=col>=0&&col<cols&&row>=0&&row<rows?owner[row*cols+col]:-1;
      if(current>=0)return seats[current].country;
      // Small coastal slivers may be thinner than a cell; use a nearby owned
      // cell rather than treating the player as crossing a one-tile gap.
      let best=-1,limit=(step*3)**2;
      for(let r=Math.max(0,row-2);r<=Math.min(rows-1,row+2);r++)
        for(let c=Math.max(0,col-2);c<=Math.min(cols-1,col+2);c++){
          const i=r*cols+c;if(owner[i]<0)continue;
          const d=(x-cx(i))**2+(y-cy(i))**2;
          if(d<limit){limit=d;best=i;}
        }
      return best>=0?seats[owner[best]].country:capitalIndex(x,y,Math.hypot(cols,rows)*step)?.country;
    };
  }
  function installRoyalTerritories(w,gx,old,remap){
    if(gx.upper||!gx.coast?.length)return;
    const capitals=[],claimed=new Set(),features=[];
    for(const p of old){
      const q=remap.get(p.id);
      if(!q)continue;
      if(p.kind==="kinh_do"&&p.nuoc&&!claimed.has(p.nuoc)){
        capitals.push({x:q.x,y:q.y,country:p.nuoc});claimed.add(p.nuoc);
      }
      const cost={dinh:8,nui:6,song:6,dam:4,ho:4,thac:5,quan_ai:2}[p.kind];
      if(cost)features.push({x:q.x,y:q.y,cost});
    }
    const at=buildRoyalTerritories(gx.coast,capitals,features);
    if(!at)return;
    const seats=new Map(capitals.map(s=>[s.country,s]));
    const towns=new Map(old.filter(p=>p.kind==="kinh_do"&&p.nuoc).map(p=>[p.id,p.nuoc]));
    w.vktRoyalTerritory={
      at, forSlot(id){
        if(!w.hasSlot?.(id))return;
        const s=w.slot(id);
        if(!s||s.ngoaiHai||w.haven?.(id)||w.seaPoint?.(id))return;
        return towns.get(id)??at(s.x,s.y);
      },countries:[...seats.keys()]
    };
    document.dispatchEvent(new Event("vkt-royal-territory-ready"));
  }

  function applyGeography(tt,gx){
    if(!gx)return;
    if(gx.tenfold&&gx.upper)return applyTenfoldUpper(tt,gx);
    const g=tt.game,w=g.env.world,map=tt.map,data=w.data,c=g.env.content;
    const current=g.env.world.slots,remap=new Map(gx.coords.map(p=>[p.slot,p]));
    const old=current.map(s=>{
      const i=w.info(s.id);
      return {id:s.id,x:s.x,y:s.y,qi:s.cap_nen,nuoc:i.diaDanh?.loai==="kinh_do"?(i.diaDanh.the_luc??i.quocGia):i.quocGia,kind:i.diaDanh?.loai};
    });
    const oldIndex=spatialPoints(old,76);
    const byPlace=new Map(), usedWater=new Set();
    const findLand=(x,y)=>remap.get(oldIndex(x,y,205)?.id);
    const findWater=(x,y)=>{
      const aim=findLand(x,y)??{x,y};
      let best=-1,dist=Infinity;
      for(let j=0;j<gx.water.length;j++){
        if(usedWater.has(j))continue;
        const p=gx.water[j],d=(p.x-aim.x)**2+(p.y-aim.y)**2;
        if(d<dist){dist=d;best=j;}
      }
      if(best<0)return null;
      usedWater.add(best);return gx.water[best];
    };
    const coordinate=(to,p)=>{if(p&&to){to.x=p.x;to.y=p.y;}};
    for(const s of current){
      const p=remap.get(s.id);if(!p)throw Error("Địa đồ không khớp dữ liệu game.");
      if(s.dia_danh)byPlace.set(s.dia_danh,p);
      coordinate(s,p);s.dat=p.dat;s.ven_bien=!!(p.flags&1);s.tho=p.flags&2?"dong":"tay";
    }
    for(const row of data.diaDanh){
      const watery=["bien","dai_duong"].includes(row.loai);
      const p=byPlace.get(row.id)??(watery?findWater(row.x,row.y):findLand(row.x,row.y));
      coordinate(row,p);
      if(p?.flags!==undefined)row.tho=p.flags&2?"dong":"tay";
    }
    for(const s of w.seaSlots){
      const ref=w.seaPoint(s.id),p=findWater(s.x,s.y);
      coordinate(s,p);coordinate(ref,p);coordinate(c.seaPoints.get(s.id),p);
      if(p)map.seaPoints?.sprites?.get(s.id)?.position.set(p.x,p.y);
    }
    // Coastal hidden locations retain their original access/quest links.
    for(const s of w.havenSlots){
      const ref=w.haven(s.id),p=byPlace.get(ref?.neo);
      coordinate(s,p);coordinate(w.diaDanh(s.id),p);
      if(p){s.dat=p.dat;s.tho=p.flags&2?"dong":"tay";}
    }
    // Lookup flags and regional upkeep run against the new coastline. Rebuild
    // political lookup from the original affiliation of every relocated slot.
    w.geoV22=gx;w.seaBorderX=null;data.seaBorderX=null;
    if(gx.tenfold)mapNames10(w,gx);
    const political=old.map(s=>({...s,...remap.get(s.id)}));
    const lookup=spatialPoints(political,46);
    const townList=political.filter(p=>p.nuoc),territory=spatialPoints(townList,50);
    w.quocGiaTai=(x,y)=>lookup(x,y,66)?.nuoc??territory(x,y,26)?.nuoc;
    // Keep native political links for saved missions, offices and NPCs.
    // The map's private royal layer drives only territorial calendars.
    installRoyalTerritories(w,gx,old,remap);
    const oldMajor=w.majorCities, oldArrays=w.publicTeleports;
    const isMajor=w.slots.filter(s=>oldMajor.has(s.id)).map(s=>s.id);
    const tp=w.slots.filter(s=>oldArrays.has(s.id)).map(s=>s.id);
    const nativeAnchors=gx.upper?Object.values(ASC_ANCHOR):[];
    w.majorCities=new Set([...isMajor,...nativeAnchors]);w.publicTeleports=new Set([...tp,...nativeAnchors]);
    w.infoCache?.clear();
    for(const ctry of data.quocGia){
      if(!Array.isArray(ctry.nhan))continue;
      const p=findLand(...ctry.nhan);if(p)ctry.nhan=[p.x,p.y];
    }
    if(map.borders){map.borders.ranhGioi=[];map.borders.root.clear?.();}
    // Retile native qi sampling with the actual terrain instead of leaving
    // growth on an invisible old continent. Keep local qi and cultivation.
    const field=data.capNen;
    if(field&&Number.isInteger(field.cot)&&Number.isInteger(field.hang)&&Number.isFinite(field.buoc)){
      const step=16,cot=120,hang=68, v=[];
      for(let y=0;y<hang;y++)for(let x=0;x<cot;x++){
        const local=lookup((x+.5)*step,(y+.5)*step,38);
        v.push(local?Math.round(10*(Number(local.qi)||0)):30);
      }
      data.capNen={...field,cot,hang,buoc:step,v};
    }
    // Vanilla's optional heat-map image belongs to the old coordinates.
    // Keep the built-in Qi readouts, generated circles and gameplay, not that image.
    map.loadCapNen=()=>{};
    if(map.capNenOverlay)map.capNenOverlay.visible=false;
    for(const item of map.labels?.items??[]){
      const z=item.diaDanh;
      const pt=z??findLand(item.x,item.y);
      if(pt){item.x=pt.x;item.y=pt.y;}
      if(z){item.text=z.ten;if(item.label)item.label.text=z.ten;}
    }
    if(map.nodes)map.nodes.runCache=undefined;
    map.diaDanhCache=undefined;map.pinCache=undefined;map.fogCache=undefined;
    map.focusPlayer(false,true);map.requestRender();
  }
  const DAO_LABEL="Thiên đạo thế giới này đã để ý bạn";
  const HEAVEN_GIFT="item."+MOD+"_thien_dao_cam_khi", RENOUNCE_GOAL=10, HEAVEN_GIFT_CHANCE=0.01;
  const HEAVEN_GIFT_NOTE="Thiên Đạo đã để ý đến bạn. Từ nay bạn không thể tán công.";
  function tamGioiLifeReceipt(previous,meta,test,imported){
    if(test||imported)return null;
    if(!previous)return meta?.lifeReceiptV1?null:"first";
    const end=previous.ketThuc?.lyDo;
    if(!end)return null;
    if(end!=="tu_bo")return "death";
    return Number(previous.nhanVat?.canhGioi)>=1&&meta?.lastRenouncedLifeV10===ascIdentity(previous)?"renounce":null;
  }
  function tamGioiLifeVerified(r,meta){
    const entry=dataFor(r).lifeReceiptV1, ledger=meta?.modData?.[MOD]?.lifeReceiptV1;
    return !!r&&!!entry?.source&&entry.life===ascIdentity(r)&&ledger?.life===entry.life&&ledger?.source===entry.source;
  }
  function installHeavenNotice(tt,mod){
    const BIRTH=MOD+"_bat_dau_kiep";
    const warning=()=>vktToast(mod.ui,"Thiên Đạo đã để ý. Từ lần tán công thứ 11 liên tiếp, mỗi lần có 1% cơ hội nhận pháp khí ???.");
    const putInBag=coreWith(tt,"nhanVaoTui")?.nhanVaoTui;
    mod.addContent({"items/thien_dao_cam_khi.yaml":[{id:HEAVEN_GIFT,ten:"???",loai:"phap_khi",pham_cap:8,hinh:["X"],he:["vo_sac"],linh_luc:0,gia:0,goi_y:"???",mo_ta:HEAVEN_GIFT_NOTE}]});
    mod.modify("itemTooltip",({item,value})=>item===HEAVEN_GIFT&&Array.isArray(value)?value.map(()=>"???"):value);
    mod.modify("itemCard",({item,value})=>item===HEAVEN_GIFT?{...value,rows:[["???","???"]],extra:[],capLine:"???",pham:{label:"???",color:"#51423b"}}:value);
    mod.addAction(BIRTH,(ctx,opts,h)=>{
      const r=ctx.run,d=h.data()??{},m=h.metaData()??{};
      if(r.ketThuc||d.worldEdition)return "khong_tick";
      const final=opts?.testBirth!==true&&count(m.renounceStreakV10)>RENOUNCE_GOAL&&!m.renounceSealV10&&!!opts?.rollLife&&opts.rollLife===m.heavenRollWinLifeV11;
      const w=ctx.world, from=w.hasSlot(r.viTri)?w.slot(r.viTri):null;
      let born=from;
      if(final&&from&&!opts?.fromCode){
        const starts=coreWith(tt,"startCandidates")?.startCandidates;
        let legal;
        try{legal=starts?.(ctx.env??tt.game.env,r.nhanVat.xuatThan,ctx.meta);}catch(_){}
        const listed=Array.isArray(legal)?legal.map(p=>typeof p==="string"&&w.hasSlot(p)?w.slot(p):p).filter(p=>p?.id):[];
        const fit=(listed.length?listed:w.slots.filter(p=>p.xuat_phat?.includes(r.nhanVat.xuatThan))).filter(p=>!p.dao&&!p.an&&!p.ngoaiHai&&!p.haven);
        const weight=p=>Number(p?.cap_nen??0);
        const nearby=fit.filter(p=>p.dat===from.dat);
        born=[...(nearby.length?nearby:fit),from].sort((a,b)=>weight(b)-weight(a))[0];
        if(born&&born.id!==from.id){
          r.viTri=r.xuatPhat=born.id;
          r.daKhamPha=[born.id];r.vungDaMo=[[born.x,born.y,NEAR_FOG]];
          if(r.active?.slot===from.id)r.active.slot=born.id;
          for(const key of ["oNoi","gateInside"])if(r[key]===from.id)r[key]=born.id;
          if(Array.isArray(ctx.meta.xuatPhatGanDay))ctx.meta.xuatPhatGanDay=ctx.meta.xuatPhatGanDay.map(x=>x===from.id?born.id:x);
        }
      }
      if(final){
        if(!phamRelicRealm(ctx)){
          if(typeof putInBag==="function"&&!ctx.enc?.hang)putInBag(ctx,HEAVEN_GIFT,1,"mod");
          else {const bag=(r.nhanVat.tuiDo??={});bag[HEAVEN_GIFT]=(bag[HEAVEN_GIFT]??0)+1;}
        }
      }
      grantStarterBoots(ctx,putInBag);
      const receipt=["first","death","renounce"].includes(opts?.receipt)?{life:ascIdentity(r),source:opts.receipt}:null;
      h.setData({...h.data(),worldEdition:1,geoPham:1,lifeReceiptV1:receipt,...(final?{blessedByHeaven:true,heavenOrigin:r.xuatPhat,renounces:count(m.renounceStreakV10),heavenGiftGrantedV10:true}:{})});
      return "khong_tick";
    });
    mod.modify("spiritQi",({x,y,value})=>{
      if(tt.phase!=="ready")return value;
      const r=tt.state().run, w=tt.game.env.world,d=dataFor(r);
      if(!d.blessedByHeaven||!w.hasSlot(d.heavenOrigin)||isUpperMap(w.id)||!Number.isFinite(value))return value;
      const p=w.slot(d.heavenOrigin),dist=Math.hypot(x-p.x,y-p.y);
      return value+1.05*Math.max(0,1-dist/55);
    });
    return ()=>{
      const g=tt.game, giveUp=g.giveUp,newRun=g.newRun;
      let refuseLabelTime=0;
      const key="mod:"+MOD+":notice-birth";
      const meta=()=>tt.state().meta?.modData?.[MOD]??{};
      const blocked=r=>!!dataFor(r).heavenGiftGrantedV10||!!meta().renounceSealV10;
      const testing=r=>!g.oneLifeActive&&testUnlockedFor(r);
      try{if(sessionStorage.getItem(key)===ascIdentity(tt.state().run)){
        sessionStorage.removeItem(key);if(dataFor(tt.state().run).heavenGiftGrantedV10)setTimeout(()=>vktToast(mod.ui,HEAVEN_GIFT_NOTE),950);
      }}catch(_){}
      g.giveUp=function(...args){
        const r=tt.state().run;
        if(!r||r.ketThuc||this.locked||tt.state().saveLock)return;
        if(testing(r)){
          const result=giveUp.apply(this,args);
          const ended=tt.state().run;
          if(ascIdentity(ended)===ascIdentity(r)&&ended?.ketThuc?.lyDo==="tu_bo"){
            setTestRenounced(ended);setTestUnlock(null);
          }
          return result;
        }
        if(blocked(r)){vktToast(mod.ui,DAO_LABEL+". Không thể tán công.");return;}
        if(!vktRenounceRealmOK(r)){vktToast(mod.ui,vktRenounceNeedsQi);return;}
        const execute=()=>{
          const current=tt.state().run;
          if(!current||current.ketThuc||ascIdentity(current)!==ascIdentity(r)||this.locked||tt.state().saveLock||blocked(current)||!vktRenounceRealmOK(current))return;
          // The game's original death hook still performs all normal bookkeeping.
          const result=giveUp.apply(this,args);
          const dead=tt.state().run,life=ascIdentity(current);
          if(dead?.ketThuc?.lyDo!=="tu_bo"||ascIdentity(dead)!==life||meta().lastRenouncedLifeV10===life)return result;
          const next=count(meta().renounceStreakV10)+1;
          const won=next>RENOUNCE_GOAL&&Math.random()<HEAVEN_GIFT_CHANCE;
          this.ben(m=>{
            m.modData={...m.modData,[MOD]:{...m.modData?.[MOD],renounceStreakV10:next,lastRenouncedLifeV10:life,heavenRollWinLifeV11:won?life:null}};
          });
          if(next===RENOUNCE_GOAL)warning();
          return result;
        };
        return execute();
      };
      g.newRun=function(opts){
        const previous=tt.state(),old=previous.run;
        const testBirth=testRenounced(old)&&!this.oneLifeActive;
        const receipt=tamGioiLifeReceipt(old,meta(),testBirth,opts?.fromCode===true);
        if(blocked(old)&&old&&!old.ketThuc)return;
        if(this.locked||previous.saveLock)return;
        const result=newRun.call(this,opts);
        let r=tt.state().run;
        if(!r||r.ketThuc||r===old||ascIdentity(r)===ascIdentity(old))return result;
        if(testBirth)setTestRenounced(null);
        else         if((count(meta().renounceStreakV10)>0||meta().renounceSealV10)&&(old?.ketThuc?.lyDo!=="tu_bo"||meta().lastRenouncedLifeV10!==ascIdentity(old))){
          // A normal death opens a clean new streak, even after a rewarded life.
          this.ben(m=>{m.modData={...m.modData,[MOD]:{...m.modData?.[MOD],renounceStreakV10:0,lastRenouncedLifeV10:null,renounceSealV10:null,heavenRollWinLifeV11:null}};});
        }
        const rollLife=!testBirth&&old?.ketThuc?.lyDo==="tu_bo"&&meta().lastRenouncedLifeV10===ascIdentity(old)?ascIdentity(old):null;
        this.modAction(MOD,BIRTH,{fromCode:opts?.fromCode===true,testBirth,rollLife,receipt});
        r=tt.state().run;
        if(!r||!dataFor(r).worldEdition)return result;
        const recorded=dataFor(r).lifeReceiptV1;
        if(recorded?.life===ascIdentity(r)){
          this.ben(m=>{m.modData={...m.modData,[MOD]:{...m.modData?.[MOD],lifeReceiptV1:recorded}};});
        }
        this.flushSave?.();
        if(dataFor(r).heavenGiftGrantedV10){
          // Only ben() flushes Meta immediately. A regular action saves the
          // run but can leave an updated Meta only in memory until death.
          const seal=ascIdentity(r);
          this.ben(m=>{
            m.modData={...m.modData,[MOD]:{...m.modData?.[MOD],renounceSealV10:seal,heavenRollWinLifeV11:null}};
          });
          try{sessionStorage.setItem(key,seal);}catch(_){}
        }
        // Phàm Giới already has the native rebirth scene; the separate
        // ascension bridge handles returning from the upper atlas.
        if(dataFor(r).heavenGiftGrantedV10){
          try{sessionStorage.removeItem(key);}catch(_){}
          vktToast(mod.ui,HEAVEN_GIFT_NOTE);
        }
        return result;
      };
      const replaced=new WeakMap();
      const bind=()=>{
        const s=tt.state(),r=s.run,sealed=blocked(r);
        const hud=document.querySelector(".hud-trang-thai .hud-danh");
        let marker=hud?.querySelector("[data-vkt-life-unverified]");
        if(hud&&r&&!r.ketThuc&&!tamGioiLifeVerified(r,s.meta)){
          if(!marker){
            marker=document.createElement("small");marker.dataset.vktLifeUnverified="true";
            marker.className="hud-phu";marker.style.gridColumn="1 / -1";
            marker.textContent="Kiếp chơi chưa xác minh";
            marker.title="Không có bản ghi tạo kiếp từ Tam Giới. Tiến trình hiện tại vẫn chơi bình thường.";
            hud.append(marker);
          }
        }else marker?.remove();
        for(const button of document.querySelectorAll(".bnv-tan-cong, .mo-dau-nut")){
          if(!button.matches(".bnv-tan-cong")&&button.textContent.trim()!=="Tán công")continue;
          const previous=replaced.get(button);
          const work=tt.core?.["core/kernel/busy"];
          let busy=false;
          try{busy=!!r&&typeof work?.isBusy==="function"&&work.isBusy(r);}catch(_){}
          const basic=testing(r)?"":sealed?"Kiếp này đã nhận pháp khí của Thiên Đạo, không thể tán công.":r&&!vktRenounceRealmOK(r)?vktRenounceNeedsQi:"";
          const locked=!!(s.saveLock||g.locked||r?.ketThuc);
          if(basic){
            if(!previous)replaced.set(button,true);
            if(!button.disabled)button.disabled=true;
          }else if(previous){
            // The native disabled prop may not rerender if its computed value
            // stayed false throughout the realm change. Restore current state.
            button.disabled=busy||locked;
            replaced.delete(button);
          }
          if(!button.matches(".bnv-tan-cong"))continue;
          let why=button.nextElementSibling;
          if(!why?.matches("[data-vkt-renounce-hint]")){
            why=document.createElement("small");why.id="vkt-renounce-hint";why.className="hud-phu";
            why.dataset.vktRenounceHint="";why.setAttribute("role","note");
            why.style.cssText="display:block;font-size:.9em;line-height:1.44;margin-top:5px;padding:3px 1px";
            button.insertAdjacentElement("afterend",why);
          }
          if(button.getAttribute("aria-describedby")!==why.id)button.setAttribute("aria-describedby",why.id);
          const detail=basic||(button.disabled?(busy?"Đang có việc hoặc giao tranh. Hoàn tất rồi hãy tán công.":"Tạm khóa. Hãy chờ thao tác hiện tại kết thúc."):"Tự phế tu vi để kết thúc kiếp này. Game sẽ hỏi lại trước khi thực hiện.");
          if(why.textContent!==detail)why.textContent=detail;
        }
      };
      const paint=()=>{if(!refuseLabelTime)refuseLabelTime=requestAnimationFrame(()=>{refuseLabelTime=0;bind();});};
      const watch=new MutationObserver(paint);watch.observe(document.body,{childList:true,subtree:true,characterData:true});
      tt.subscribe(paint);paint();
    };
  }
  function installAtlasAtmosphere(tt,mod,minimum){
    const RADIUS=43,DURATION=5,PERIOD=82,GUARD=MOD+"_ho_phap_dieu_kien",DO=MOD+"_ho_phap_do";
    const START="ev."+MOD+"_xin_ho_phap",FOLLOW="ev."+MOD+"_dang_ho_phap",END="ev."+MOD+"_ket_ho_phap";
    const fx=tt.core["kernel/effects"];
    const taoTuVi=coreWith(tt,"addTuVi")?.addTuVi;
    const rngShifts=new Map();
    let live=false,candidateWorld=null,candidates=[],last=null;
    const safe=(r,w)=>!!r&&!r.ketThuc&&Number.isFinite(r.nam)&&!!w?.id&&(!isUpperMap(w.id)||ascRank(r)>=minimum);
    function rhythm(r){
      const key=ascIdentity(r);
      if(!rngShifts.has(key)){
        if(rngShifts.size>=8)rngShifts.clear();
        rngShifts.set(key,nameHash(r.seed+"|kinh-mach-dia-van")/4294967296);
      }
      const turns=r.nam+rngShifts.get(key);
      return Math.cos(2*Math.PI*(turns-Math.floor(turns)));
    }
    const local=(w,s)=>!!s&&!s.an&&!s.ngoaiHai&&!w.seaPoint?.(s.id)&&
      (!isUpperMap(w.id)||!!realmZone(w,s.id));
    function localPools(w){
      if(w===candidateWorld)return candidates;
      candidateWorld=w;const preferred=["kinh_do","thanh","thanh_tri","tong_mon","linh_mach","gia_toc"];
      const towns=w.slots.filter(s=>s.co_dinh&&local(w,s)&&preferred.includes(w.info(s.id).diaDanh?.loai));
      candidates=towns.length?towns:w.slots.filter(s=>local(w,s));
      return candidates;
    }
    const tideOffset=(r,w)=>(nameHash(r.seed+"|"+w.id+"|ngo-anh")%100000)/100000*PERIOD;
    function eraEvents(r,w,round,shift){
      const pool=localPools(w);
      if(!pool.length)return [];
      const tag=r.seed+"|"+w.id+"|ngu-tinh|"+round, start=round*PERIOD-shift;
      const count=nameHash(tag+"|count")%6===0?2:1, out=[];
      for(let j=0;j<count;j++){
        const key=tag+"|"+j,slot=pool[nameHash(key+"|loc")%pool.length];
        if(!slot||out.some(e=>e.slot===slot.id))continue;
        const chance=nameHash(key+"|rank")%100, other=nameHash(key+"|var");
        const upper=isUpperMap(w.id);
        const rank=upper?Math.min(22,minimum+(chance<60?other%6:chance<88?5+other%5:9+other%4)):
          Math.min(minimum-1,chance<52?1+other%3:chance<90?3+other%4:6+other%4);
        const opens=start+6+(nameHash(key+"|start")%6850)/100+(j?4.4:0);
        out.push({id:key,slot:slot.id,x:slot.x,y:slot.y,rank,opens,closes:opens+DURATION,guard:nameHash(key+"|ho-van")%3===0});
      }
      return out;
    }
    function during(r,w,a,b){
      if(!safe(r,w)||!Number.isFinite(a)||!Number.isFinite(b)||b<a)return [];
      const shift=tideOffset(r,w),first=Math.floor((a+shift)/PERIOD)-1,end=Math.floor((b+shift)/PERIOD);
      const out=[];
      for(let i=first;i<=end;i++){
        for(const e of eraEvents(r,w,i,shift))if(e.opens<=b&&e.closes>a)out.push(e);
      }
      return out;
    }
    function now(r,w){
      if(!safe(r,w))return [];
      if(last?.w===w&&last.seed===r.seed&&last.nam===r.nam)return last.visible;
      const visible=during(r,w,r.nam,r.nam);
      last={w,seed:r.seed,nam:r.nam,visible};return visible;
    }
    const at=(r,w,slot)=>now(r,w).find(e=>e.slot===slot);
    const jobs=r=>dataFor(r).guardWhorls??[];
    const stored=(r,w,slot)=>jobs(r).find(e=>e.map===w.id&&e.slot===slot&&!e.claimed);
    const benefit=(r,e)=>e.rank-ascRank(r)>=2;
    const spot=ctx=>({r:ctx.run,w:ctx.world,slot:ctx.enc?.slot??ctx.run.viTri});
    mod.addCondition(GUARD,(phase,ctx)=>{
      const {r,w,slot}=spot(ctx);
      if(!safe(r,w)||slot!==r.viTri)return false;
      const point=at(r,w,slot),job=stored(r,w,slot);
      if(phase==="join")return !!point?.guard&&!jobs(r).some(j=>j.id===point.id);
      if(phase==="waiting")return !!job&&r.nam<job.closes;
      if(phase==="settle")return !!job&&r.nam>=job.closes;
      if(phase==="patrol")return !!job&&r.nam<job.closes&&!job.attempted;
      return false;
    },{describe:()=>"Không còn việc hộ pháp ở đây."});
    mod.addEffect(DO,(kind,ctx,_effect,h)=>{
      const {r,w,slot}=spot(ctx);
      if(!safe(r,w)||slot!==r.viTri)return;
      const data=h.data()??{},point=at(r,w,slot),job=stored(r,w,slot);
      const bag=[...(data.guardWhorls??[])];
      if(kind==="join"&&point?.guard&&!bag.some(e=>e.id===point.id)){
        // Record locally only. No quest notice or map pin.
        while(bag.length>=12)bag.splice(Math.max(0,bag.findIndex(e=>e.claimed)),1);
        bag.push({id:point.id,map:w.id,slot,rank:point.rank,opens:point.opens,closes:point.closes,aid:0,attempted:false});
        h.setData({...data,guardWhorls:bag});
        return;
      }
      if(!job)return;
      const index=bag.findIndex(e=>e.id===job.id);
      if((kind==="ward"||kind==="miss")&&!job.attempted&&r.nam<job.closes){
        bag[index]={...job,attempted:true,aid:kind==="ward"?1:-1};
        h.setData({...data,guardWhorls:bag});
      }else if(kind==="settle"&&r.nam>=job.closes){
        const score=nameHash(job.id+"|ket-qua")%100, landed=score<Math.max(30,68+job.aid*12);
        bag[index]={...job,claimed:true,landed};
        h.setData({...data,guardWhorls:bag});
        // This narration is read only when the player explicitly asks here.
        const reward=Math.min(300,18+job.rank*6+(job.aid>0?12:0));
        fx.applyEffects(landed?[
          {log:"Tĩnh thất mở cửa. Người trong phòng đã vượt qua bình cảnh."},
          {linh_thach:reward}
        ]:[{log:"Trong tĩnh thất mọi thứ đã lặng. Người ấy không vượt qua bình cảnh lần này."}],ctx);
      }
    },{validate:v=>["join","ward","miss","settle"].includes(v)?undefined:"Bước hộ pháp không hợp lệ."});
    mod.addContent({"encounters/ho_phap_tinh_that.yaml":[
      {id:START,kind:"su_kien",weight:0,ten:"Hộ pháp bên tĩnh thất",
        requires:{[GUARD]:"join"},text:"Linh khí cuốn chậm về tĩnh thất. Người bên trong đang xung kích, nhờ ai đó giữ cho quanh cửa được yên tĩnh.",
        choices:[{text:"Nhận lời hộ pháp",effects:[{[DO]:"join"}]}, {text:"Lặng lẽ đi qua",effects:[]}]},
      {id:FOLLOW,kind:"su_kien",weight:0,ten:"Quanh tĩnh thất",
        requires:{[GUARD]:"waiting"},text:"Cửa vẫn đóng. Chưa ai biết việc xung kích bên trong sẽ thành hay bại.",
        choices:[{text:"Trấn giữ linh trận",requires:{[GUARD]:"patrol"},check:{chi_so:"dao_tam",do_kho:"+3"},
          success:[{[DO]:"ward"},{log:"Ngươi giữ được pháp trận yên ổn."}],
          failure:[{[DO]:"miss"},{log:"Linh văn rung khẽ rồi lắng xuống."}]},
        {text:"Để người ấy tĩnh tâm",effects:[]}]},
      {id:END,kind:"su_kien",weight:0,ten:"Hỏi thăm ở tĩnh thất",
        requires:{[GUARD]:"settle"},text:"Gió đã lặng. Ngươi quay lại hỏi về lần xung kích.",
        choices:[{text:"Hỏi kết quả",effects:[{[DO]:"settle"}]},{text:"Không quấy rầy",effects:[]}]}
    ]});
    mod.modify("placeActivities",({slot,value})=>{
      if(!live)return value;
      const r=tt.state().run,w=tt.game.env.world;
      if(!safe(r,w)||r.viTri!==slot)return value;
      const job=stored(r,w,slot),e=at(r,w,slot);
      const id=job?(r.nam<job.closes?FOLLOW:END):e?.guard&&!jobs(r).some(j=>j.id===e.id)?START:null;
      return id&&!value.some(x=>x.id===id)?[...value,{id,kind:"tien_ich",group:"khac"}]:value;
    });
    // The small tide may be inferred but is not visualized or announced.
    mod.modify("spiritQi",({slot,value})=>{
      if(!live||!slot||!Number.isFinite(value))return value;
      const w=tt.game.env.world,r=tt.state().run;
      if(!safe(r,w)||!w.hasSlot(slot)||!local(w,w.slot(slot)))return value;
      return Math.max(0,value+(isUpperMap(w.id)?6.8+1.45*rhythm(r):.18*rhythm(r)));
    });
    function whorlYears(r,w,slot,from,to){
      const anchor=w.slot(slot),segments=[];
      for(const e of during(r,w,from,to)){
        if(!benefit(r,e))continue;
        const d=Math.hypot(anchor.x-e.x,anchor.y-e.y),a=Math.max(from,e.opens),b=Math.min(to,e.closes);
        if(d>=RADIUS||b<=a)continue;
        const edge=1-d/RADIUS;
        segments.push({a,b,eff:edge*(.72+.28*edge)});
      }
      const boundaries=[...new Set(segments.flatMap(o=>[o.a,o.b]))].sort((a,b)=>a-b);
      let total=0;
      for(let i=1;i<boundaries.length;i++){
        const a=boundaries[i-1],b=boundaries[i];
        total+=(b-a)*Math.max(0,...segments.filter(q=>q.a<=a&&q.b>=b).map(q=>q.eff));
      }
      return total;
    }
    // Count only time actually spent in a native retreat, including an
    // interruption, instead of granting long sessions a whole-window buff.
    tt.on("timePass",()=>{});tt.on("cultivationGain",()=>{});
    function installActualGain(){
      const game=tt.game,act=game.act;
      if(typeof act!=="function"||typeof taoTuVi!=="function")return;
      game.act=function(fn,...args){
        if(typeof fn!=="function")return act.call(this,fn,...args);
        return act.call(this,ctx=>{
          const r=ctx.run,w=ctx.world,slot=r.viTri,rank=ascRank(r);
          const result=fn(ctx);
          if(!safe(r,w)||r.viTri!==slot||!w.hasSlot(slot)||!ctx.modEvents?.length)return result;
          const byRank={...r,nhanVat:{...r.nhanVat,canhGioi:rank}};
          let elapsed=0,weighted=0,extra=0;
          for(const evt of ctx.modEvents){
            if(evt.name==="timePass"&&Number(evt.payload?.years)>0){
              const t=evt.payload.year,y=evt.payload.years;
              elapsed+=y;weighted+=whorlYears(byRank,w,slot,t-y,t);
            }else if(evt.name==="cultivationGain"){
              if(evt.payload?.source==="be_quan"&&elapsed>0&&weighted>0){
                extra+=Math.max(0,Number(evt.payload.amount)||0)*Math.min(1,weighted/elapsed)*.6;
              }
              elapsed=0;weighted=0;
            }
          }
          if(extra>1e-7)taoTuVi(ctx,extra);
          return result;
        },...args);
      };
    }
    return ()=>{
      live=true;installActualGain();
      const w=tt.game.env.world;
      mod.ui.addSlot("mapLayer",{id:"mau_dat_tam_gioi",mount(layer,api){
        let disposed=false,texture,sprite,timer=0;
        const map=api.map,glow=new api.pixi.Container(),terrain=new api.pixi.Container(),effects=new Map();
        glow.eventMode=terrain.eventMode=layer.eventMode="none";layer.addChild(terrain,glow);
        const tiles=map.tiles?.root, baseFilters=tiles?.filters??[];
        let mortalInk=null;
        const terrainTextures=[];
        // Only mute the Phàm terrain art, not icons, labels, fog or realm auras.
        if(!w.geoV22&&!isUpperMap(w.id)&&tiles&&api.pixi.ColorMatrixFilter&&map.app?.renderer?.name!=="canvas"){
          mortalInk=new api.pixi.ColorMatrixFilter();
          mortalInk.saturate(-.46);mortalInk.vktNativeInk=true;
          tiles.filters=[...baseFilters,mortalInk];
        }
        const scenes=[]; // Do not cover the restored original upper-world art.
        const ed=edition(tt.state().run,isUpperMap(w.id));
        const regions=new api.pixi.Container();
        regions.eventMode="none"; terrain.addChild(regions);
        const variantImages=[];let cleanupGeography=()=>{};
        if(w.geoV22&&!w.geoV22.tenfold){
          const {Sprite,Texture,Text}=api.pixi,gx=w.geoV22;
          const t=Texture.from(gx.image),paper=new Sprite(t);
          paper.label="Địa đồ 4K "+gx.title;paper.eventMode="none";paper.width=1920;paper.height=1080;
          const baseTiles=map.tiles?.base,stageTiles=map.tiles?.tiles;
          const beneath=[...baseTiles?.children??[]];
          beneath.forEach(c=>{c.visible=false;});
          if(stageTiles)stageTiles.visible=false;
          baseTiles?.addChild(paper);
          const labels=continentNames(api.state().run,isUpperMap(w.id),gx.labels);
          for(const tag of labels){
            const label=trackMapText(new Text({text:mapName(tag.name.toLocaleUpperCase("vi")),style:{fontFamily:VKT_TEXT_FONT,fontSize:gx.upper?18:16,letterSpacing:2.1,fill:gx.upper?0x524029:0x504735,stroke:{color:0xf2e7cd,width:2.2}}}));
            label.anchor.set(.5);label.resolution=3;label.position.set(tag.x,tag.y);label.alpha=.82;regions.addChild(label);
          }
          terrainTextures.push(t);
          cleanupGeography=()=>{
            paper.destroy();beneath.forEach(c=>{c.visible=true;});
            if(stageTiles)stageTiles.visible=true;
          };
          map.requestRender();
        }else if(false&&ed.random){
          const {Sprite,Texture,Text}=api.pixi;
          const plates=new api.pixi.Container();plates.eventMode="none";terrain.addChildAt(plates,0);
          const title=EDITION_ART[ed.group][ed.index];
          const wash=new Image();variantImages.push(wash);
          wash.onload=()=>{
            if(disposed)return;
            const t=Texture.from(wash),p=new Sprite(t);
            p.eventMode="none";p.label="Màu mực "+title;p.width=1920;p.height=1080;
            terrainTextures.push(t);plates.addChildAt(p,0);map.requestRender();
          };
          wash.src="/core/canh-gioi/ui/nuoc-muc-"+ed.group+"-"+(ed.index+1)+".webp";
          for(let i=0;i<4;i++){
            const img=new Image();variantImages.push(img);
            img.onload=()=>{
              if(disposed)return;
              const t=Texture.from(img),p=new Sprite(t);
              p.eventMode="none";p.label="Địa đồ "+title+" · "+(i+1);
              p.position.set(i%2*960,Math.floor(i/2)*540);p.width=960;p.height=540;
              terrainTextures.push(t);plates.addChild(p);map.requestRender();
            };
            img.src="/core/canh-gioi/ui/dia-do-"+ed.group+"-"+(ed.index+1)+"-"+i+".svg";
          }
          if(Text){
            for(const tag of continentNames(tt.state().run,isUpperMap(w.id))){
              const label=trackMapText(new Text({text:mapName(tag.name.toLocaleUpperCase("vi")),style:{fontFamily:VKT_TEXT_FONT,fontSize:18,letterSpacing:2.6,fill:isUpperMap(w.id)?0x3c3325:0x3f3b31,stroke:{color:0xe9ddc6,width:1.1}}}));
              label.anchor.set(.5);label.resolution=3;label.position.set(tag.x,tag.y);label.alpha=.57;regions.addChild(label);
            }
          }
        }
        const image=null; // Keep the original ink tones in Tam Gioi.
        const qiOriginal=map.qi?.update;
        if(typeof qiOriginal==="function")map.qi.update=function(run,_on){return qiOriginal.call(this,run,false);};
        const motion=!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        function build(whorl,strong){
          const {Container,Graphics}=api.pixi;
          const g=new Container(), haze=new Graphics(), cloud=new Container();
          const ring=new Graphics(), eye=new Graphics(), mist=new Container();
          const side=realmZone(w,whorl.slot);
          const tint=strong?({tien:0xe5ac45,linh:0x58a984,ma:0xcf746b}[side]??0x6da298):0xa39c8e;
          const ink=strong?({tien:0x87714c,linh:0x4c7465,ma:0x875f56}[side]??0x4b7975):0x777263;
          const light=strong?0xfff0cf:0xe8e1cf,radius=strong?20.5:12;
          const seed=nameHash(whorl.id),phase=(seed%4096)/4096;
          const armCount=strong?3:2,startAngle=phase*Math.PI*2;
          g.label=strong?"Xoáy linh khí dồi dào":"Xoáy linh khí nhạt";
          g.eventMode="none";g.position.set(whorl.x,whorl.y);
          cloud.label="Dải mây bão";eye.label="Mắt bão";mist.label="Linh khí cuộn vào tâm";
          for(const layer of [haze,cloud,mist,eye]){layer.eventMode="none";g.addChild(layer);}
          cloud.addChild(ring);
          // Very thin atmospheric wash, leaving the centre and landmarks readable.
          for(const [size,alpha] of [[1.09,.033],[.94,.032],[.78,.036]]){
            haze.circle(0,0,radius*size).fill({color:tint,alpha:alpha*(strong?1:.46)});
          }
          const point=(arm,f,offset=0)=>{
            const a=startAngle+arm*(2*Math.PI/armCount)+f*5.23+offset;
            const r=radius*(.19+.81*f**1.32);
            return [r*Math.cos(a),r*Math.sin(a)];
          };
          function ribbon(graph,arm,a,b,width,color,alpha,offset=0){
            for(let k=0;k<=7;k++){
              const f=a+(b-a)*k/7,p=point(arm,f,offset);
              if(k===0)graph.moveTo(...p);else graph.lineTo(...p);
            }
            graph.stroke({color,width,alpha,cap:"round",join:"round"});
          }
          function ribbonShape(arm,from,to,scale,color,alpha,offset){
            const up=[],down=[],samples=44;
            for(let i=0;i<=samples;i++){
              const u=i/samples,f=from+(to-from)*u,[x,y]=point(arm,f,offset),
                [x0,y0]=point(arm,f-.002+.004*(f<=.002),offset),
                [x1,y1]=point(arm,f+.002,offset);
              const size=Math.max(.0001,Math.hypot(x1-x0,y1-y0));
              const nx=-(y1-y0)/size,ny=(x1-x0)/size;
              const swell=Math.sin(Math.PI*u)**.82*(.78+.22*Math.sin(startAngle+arm+u*11.6)**2);
              const width=scale*swell*(1-.29*u);
              up.push([x+nx*width,y+ny*width]);down.push([x-nx*width,y-ny*width]);
            }
            ring.moveTo(...up[0]);
            for(let i=1;i<up.length;i++)ring.lineTo(...up[i]);
            for(let i=down.length-1;i>=0;i--)ring.lineTo(...down[i]);
            ring.closePath().fill({color,alpha});
          }
          for(let arm=0;arm<armCount;arm++){
            const length=1-((seed >>> (arm*4))&7)*.017,opacity=strong?1:.55,w=strong?1:.69;
            ribbonShape(arm,.015,length,4.1*w,tint,.13*opacity,.025);
            ribbonShape(arm,.01,length-.035,2.64*w,ink,.21*opacity,.046);
            ribbonShape(arm,.006,length-.025,2.06*w,light,.61*opacity,-.047);
            ribbonShape(arm,.065,length-.115,.88*w,light,.64*opacity,-.095);
            // An outer filament breaks the symmetry of the cloud mass.
            ribbon(ring,arm,.62,length-.03,strong?.72:.48,tint,strong?.32:.18,.32);
          }
          for(const [r,width,col,op] of [[.204,2.5,tint,.22],[.166,1.08,ink,.54],[.186,.8,light,.72]]){
            eye.circle(0,0,radius*r).stroke({width:width*(strong?1:.65),color:col,alpha:op*(strong?1:.53)});
          }
          // Sparse motes drift inward along the wind bands; not just a spinning icon.
          const motes=[];
          for(let k=0;k<(strong?15:6);k++){
            const dot=new Graphics(), dust=(nameHash(whorl.id+"|mat|"+k)%997)/997;
            const s=(strong?.69:.42)+dust*(strong?.49:.29);
            dot.circle(0,0,s*2.2).fill({color:tint,alpha:.16});
            dot.circle(0,0,s).fill({color:light,alpha:.88});
            dot.eventMode="none";mist.addChild(dot);
            motes.push({dot,dust,arm:k%armCount,k});
          }
          const show=(ms,animated=true)=>{
            const t=animated?ms*.001:0;
            cloud.rotation=-t*(strong?.225:.164);
            haze.alpha=.94+.06*Math.sin(t*.8+startAngle);
            mist.rotation=cloud.rotation;
            for(const {dot,dust,arm,k} of motes){
              const z=dust+t*(.092+(k%4)*.012),u=z-Math.floor(z);
              const p=point(arm,1-u*.88,(dust-.5)*.27);
              dot.position.set(...p);
              dot.alpha=(strong?.86:.47)*Math.sin(Math.PI*u)**.76;
            }
          };
          show(0,false);
          return {g,show};
        }
        const covers=(p,r)=>!Array.isArray(r.vungDaMo)||r.vungDaMo.some(([x,y,z])=>((x-p.x)**2+(y-p.y)**2)<=z*z);
        const refresh=()=>{
          const r=api.state().run,all=now(r,w),desired=new Set(),cam=map.cam;
          let changed=false;
          for(const e of all){
            if(!covers(e,r)||e.x<cam.x-35||e.y<cam.y-35||e.x>cam.x+cam.width/cam.scale+35||e.y>cam.y+cam.height/cam.scale+35)continue;
            const strong=benefit(r,e),key=e.id+(strong?"|strong":"|weak");
            desired.add(key);
            if(!effects.has(key)){const entry=build(e,strong);glow.addChild(entry.g);effects.set(key,entry);changed=true;}
          }
          const ms=performance.now();
          for(const [id,entry] of effects){
            if(!desired.has(id)){effects.delete(id);entry.g.destroy({children:true});changed=true;continue;}
            if(motion&&!document.hidden){entry.show(ms);changed=true;}
          }
          if(changed)map.requestRender();
          clearTimeout(timer);
          if(!document.hidden)timer=setTimeout(refresh,effects.size&&motion?60:750);
        };
        const unsubscribe=api.subscribe(refresh);
        document.addEventListener("visibilitychange",refresh);refresh();
        return ()=>{
          disposed=true;clearTimeout(timer);cleanupGeography();
          if(image){image.onload=null;image.onerror=null;}
          unsubscribe();document.removeEventListener("visibilitychange",refresh);
          if(typeof qiOriginal==="function")map.qi.update=qiOriginal;
          for(const {g} of effects.values())g.destroy({children:true});
          effects.clear();glow.destroy();
          for(const picture of [...scenes,...variantImages])picture.onload=null;
          terrain.destroy({children:true});
          for(const piece of terrainTextures)piece.destroy(true);
          if(mortalInk){tiles.filters=(tiles.filters??[]).filter(f=>f!==mortalInk);mortalInk.destroy();}
          sprite?.destroy();texture?.destroy(true);
        };
      }});
    };
  }
  // Use the engine's own mist, but keep a compact opening at the actual
  // position rather than at the camera or at the last reported encounter.
  const NEAR_FOG=52, MAX_NEAR_FOG=69;
  function installCloudPaint(fog,readRun){
    if(!fog?.ctx||!fog.root||!fog.canvas||typeof fog.redraw!=="function")return;
    const {width,height}=fog.canvas,sx=fog.root.width/width,sy=fog.root.height/height;
    if(!(sx>0&&sy>0)||width*height>1000000)return;
    const ctx=fog.ctx, native=fog.redraw, total=width*height;
    const pixels=new Uint8ClampedArray(total*4), warpX=new Float32Array(total), warpY=new Float32Array(total);
    const tuft=new Float32Array(total), reveal=new Float32Array(total);
    const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
    const h=(x,y,k)=>{
      let v=Math.imul(x+147853,1597334677)^Math.imul(y+41791,3812015801)^Math.imul(k,811183);
      v^=v>>>15;v=Math.imul(v,2246822519);v^=v>>>13;
      return (v>>>0)/4294967295;
    };
    function n(x,y,key){
      const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
      const a=h(i,j,key)*(1-u)+h(i+1,j,key)*u,b=h(i,j+1,key)*(1-u)+h(i+1,j+1,key)*u;
      return a*(1-v)+b*v;
    }
    function cloud(x,y){
      const bend=(n(x/72,y/57,70)-.5)*25;
      const u=x+y*.18+bend,v=y-x*.08;
      return .54*n(u/81,v/49,13)+.27*n(u/33,v/23,18)+.13*n(u/13,v/9,97)+.06*n(u/5,v/4,77);
    }
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const k=j*width+i,x=(i+.5)*sx,y=(j+.5)*sy,c=cloud(x,y);
      const shade=Math.max(0,Math.min(1,.52+(c-cloud(x+8,y+8))*3.2+(c-.48)*.52));
      const vapor=smooth((c-.25)/.52);
      warpX[k]=(n(x/37,y/32,93)-.5)*24+(n(x/18,y/15,101)-.5)*12;
      warpY[k]=(n(x/35,y/29,27)-.5)*28+(n(x/16,y/14,48)-.5)*13;
      tuft[k]=(n(x/19,y/16,64)-.5)*.14+(n(x/42,y/31,28)-.5)*.12;
      const p=k*4;
      pixels[p]=221+32*shade+4*vapor;
      pixels[p+1]=218+32*shade+3*vapor;
      pixels[p+2]=207+39*shade+5*vapor;
      pixels[p+3]=140+78*vapor;
    }
    let ready=false,lastLen=0;
    function redraw(circles,start){
      if(!Array.isArray(circles))return native.call(this,circles,start);
      let offset=ready&&start>0&&start===lastLen&&start<=circles.length?start:0;
      let minX=width,minY=height,maxX=0,maxY=0;
      if(!offset){reveal.fill(0);minX=0;minY=0;maxX=width;maxY=height;}
      for(const c of circles.slice(offset)){
        const [x,y,r]=c??[];if(!Number.isFinite(x+y+r)||r<=0)continue;
        const pad=r+4,ax=Math.max(0,Math.floor((x-pad)/sx)),ay=Math.max(0,Math.floor((y-pad)/sy));
        const bx=Math.min(width,Math.ceil((x+pad)/sx)),by=Math.min(height,Math.ceil((y+pad)/sy));
        minX=Math.min(minX,ax);maxX=Math.max(maxX,bx);minY=Math.min(minY,ay);maxY=Math.max(maxY,by);
        for(let j=ay;j<by;j++)for(let i=ax;i<bx;i++){
          const k=j*width+i,dx=(i+.5)*sx-x,dy=(j+.5)*sy-y;
          const d0=Math.hypot(dx,dy);if(d0>=r)continue;
          // Fade across most of a reveal circle. One isolated discovery keeps a
          // light veil; surrounding discoveries blend into one clearer opening.
          const deformation=smooth((d0-r*.18)/(r*.72));
          const ripple=Math.max(-r*.12,Math.min(r*.12,(warpX[k]+warpY[k])*.23+tuft[k]*23));
          const edgeWidth=Math.max(3,r*.77+ripple*deformation);
          const core=.70+Math.min(1,r/110)*.20;
          const level=core*smooth((r-d0)/edgeWidth);
          reveal[k]+=level*(1-reveal[k]);
        }
      }
      const w=maxX-minX,hh=maxY-minY;
      if(w>0&&hh>0){
        const frame=ctx.createImageData(w,hh),a=frame.data;
        for(let j=0;j<hh;j++)for(let i=0;i<w;i++){
          const k=(minY+j)*width+minX+i,p=k*4,q=(j*w+i)*4;
          const open=reveal[k],thin=(1-open)**1.06;
          a[q]=pixels[p];a[q+1]=pixels[p+1];a[q+2]=pixels[p+2];
          a[q+3]=open>.985?0:Math.round(pixels[p+3]*thin);
        }
        ctx.putImageData(frame,minX,minY);
        fog.texture?.source?.update?.();
      }
      lastLen=circles.length;ready=true;
    }
    fog.redraw=redraw;
    const run=readRun();
    if(run&&!run.ketThuc&&Array.isArray(run.vungDaMo)&&fog.root.visible)try{
      redraw(run.vungDaMo,0);
    }catch(e){fog.redraw=native;console.warn("Mây khám phá:",e);}
  }
  function rescueEligible(targetRank, threatMax, year, last){
    if(!Number.isFinite(targetRank)||!Number.isFinite(threatMax)||targetRank>threatMax)return false;
    const gap=targetRank>=5?50:targetRank>=3?25:15;
    return !Number.isFinite(last)||year-last>=gap;
  }
  // One counter per item and incarnation; no cross-item or per-battle reset.
  const DOSE_CATEGORIES=new Set(["dan_duoc","linh_duoc","yeu_tai","nguyen_lieu","dac_san"]);
  const DOSE_NUMBERS=new Set(["thuong_the","heal","injury","tu_vi","tho_nguyen","tam_ma","dao_tam","khi_van","toc_do_tu_luyen"]);
  const DOSE_SPECIAL=new Set(["unlock_cell","recolor_cell","heal_cell","heal_breakthrough_scar","duong_pham"]);
  const DOSE_NOTICE="Đã dùng đủ 3 viên hồi phục trong trận này.";
  const RECOVERY_NEAR_FULL="Bạn đã gần lành lặn, không thể dùng đan dược này nữa.";
  const RECOVERY_WINDOW="Trong 5 năm chỉ được dùng tối đa 3 viên đan hồi phục ngoài giao tranh.";
  const RECOVERY_ONLY="Trong giao tranh chỉ dùng được đan hồi phục.";
  const RECOVERY_HIGH_FIRST="Hãy dùng đan hồi phục phẩm cao hơn trước.";
  const HEAL_STAGES=[0,.5,1,2]; // Thời gian hồi tự nhiên theo bậc thương thế của game gốc.
  const recoveryPower=(item,list=item?.dung)=>item?.loai==="dan_duoc"&&!exemptDemonCore(item)&&Array.isArray(list)?
    list.reduce((sum,e)=>sum+Math.max(0,Number(e?.heal)||0),0):0;
  function recoveryTimes(run){
    const row=run?.modData?.[MOD]?.recoveryWindow;
    if(!run||!Number.isFinite(run.nam)||row?.life!==doseKey(run)||!Array.isArray(row.years))return [];
    return row.years.filter(year=>Number.isFinite(year)&&year<=run.nam&&run.nam-year<5).slice(-3);
  }
  function recoveryBlock(run,character,item){
    const strength=recoveryPower(item);
    if(strength<=0)return;
    const wounds=Number(character?.thuongThe)||0;
    const fraction=Math.min(1,Math.max(0,Number(character?.lanhThuong)||0)/(HEAL_STAGES[wounds]||1));
    if(wounds-fraction+1e-8<strength)return RECOVERY_NEAR_FULL;
    if(recoveryTimes(run).length>=3)return RECOVERY_WINDOW;
  }
  function recordRecovery(run){
    if(!Number.isFinite(run?.nam))return;
    const data=(run.modData??={})[MOD]??={};
    data.recoveryWindow={life:doseKey(run),years:[...recoveryTimes(run),run.nam]};
  }
  const exemptDemonCore=item=>/^item\.(?:yeu_dan_|canh_gioi_hau_hoa_than_pham_yeu_dan_)\d+$/u.test(item?.id??"")||
    item?.tag?.includes?.("yeu_dan")===true;
  const isBattleRecovery=item=>item?.loai==="dan_duoc"&&!exemptDemonCore(item)&&!!item?.tran&&
    !["bao_phat","thuong_the","chieu","khong_che","bo_chay"].some(k=>!!item.tran[k])&&
    (Number(item.tran.khi_huyet)>0||Number(item.tran.linh_luc)>0);
  const managedDoseKey=(item,key)=>key!=="heal"||recoveryPower(item)<=0;
  function higherRecoveryAvailable(fight,item,items,estimate){
    const fighter=fight?.ta, grade=Number(item.pham_cap)||1;
    if(!fighter||!items)return false;
    const gains=row=>{
      if(typeof estimate==="function"){
        const value=estimate(fighter,row);
        return [value?.khiHuyet>0,value?.linhLuc>0];
      }
      return [
        fighter.khiHuyet<fighter.khiHuyetToiDa&&Number(row.tran?.khi_huyet)>0,
        fighter.linhLuc<fighter.linhLucToiDa&&Number(row.tran?.linh_luc)>0
      ];
    };
    const current=gains(item);
    return Object.entries(fighter.tui??{}).some(([id,n])=>{
      if(!(n>0)||id===item.id)return false;
      const row=items.get(id);
      if(!isBattleRecovery(row)||(Number(row.pham_cap)||1)<=grade)return false;
      const next=gains(row);
      return next.some(Boolean)&&current.every((useful,i)=>!useful||next[i]);
    });
  }
  function doseManaged(item,list=item?.dung){
    return DOSE_CATEGORIES.has(item?.loai)&&!exemptDemonCore(item)&&Array.isArray(list)&&
      list.some(effect=>effect&&Object.keys(effect).some(k=>managedDoseKey(item,k)&&(DOSE_NUMBERS.has(k)||DOSE_SPECIAL.has(k)||["stat","tu_luyen","pha_binh_canh"].includes(k))));
  }
  const doseRate=used=>used<3?1:used<5?.4:0;
  const doseKey=run=>JSON.stringify([run.kiep,run.seed]);
  function doses(run){
    if(!run)return null;
    const row=run.modData?.[MOD]?.doseLife;
    return row?.life===doseKey(run)&&row.used&&typeof row.used==="object"?row.used:null;
  }
  function doseCount(run,id){
    const n=doses(run)?.[id];
    return Number.isInteger(n)&&n>0?Math.min(5,n):0;
  }
  function recordDose(run,id,before){
    const data=(run.modData??={})[MOD]??={};
    const used=doses(run)??{};
    data.doseLife={life:doseKey(run),used:{...used,[id]:Math.min(5,before+1)}};
  }
  function scaleDoseEffect(effect,rate,roll){
    if(rate===1)return effect;
    if(!rate)return null;
    const numeric=(n,discrete=false)=>typeof n==="number"&&Number.isFinite(n)?
      (discrete?Math.sign(n)*Math.round(Math.abs(n)*rate):n*rate):n;
    const next={...effect};
    for(const [key,val] of Object.entries(effect)){
      if(DOSE_NUMBERS.has(key))next[key]=numeric(val,["heal","injury","thuong_the"].includes(key));
      else if(key==="stat"&&val&&typeof val==="object")next[key]=Object.fromEntries(Object.entries(val).map(([k,v])=>[k,numeric(v)]));
      else if(key==="tu_luyen")next[key]=typeof val==="number"?numeric(val):
        val&&typeof val==="object"?{...val,...typeof val.he_so==="number"?{he_so:numeric(val.he_so)}:{nam:numeric(val.nam)}}:val;
      else if(key==="pha_binh_canh"&&val&&typeof val==="object")next[key]={...val,phan:numeric(val.phan)};
      else if(DOSE_SPECIAL.has(key)&&!roll(rate))return null; // Indivisible benefit, e.g. unlock one meridian cell.
    }
    return next;
  }
  function installDoseLimits(tt,mod){
    if(typeof mod.patch!=="function")return;
    const paths=tt.src??{};
    const patch=(path,name,wrap)=>{
      if(typeof paths[path]?.[name]!=="function"||!Object.getOwnPropertyDescriptor(paths[path],name)?.set)return false;
      try{mod.patch(path,name,wrap);return true;}catch(e){console.warn("Giới hạn đan:",path,name,e);return false;}
    };
    const effects="core/kernel/effects", combat="core/combat/actions";
    const active=new WeakMap(), autoRuns=new WeakMap(), recoveryRuns=new WeakMap();
    const runFor=character=>{
      if(!character||typeof character!=="object")return;
      const local=recoveryRuns.get(character);
      if(local)return local;
      const ready=tt.phase==="ready"?tt.state().run:null;
      return ready?.nhanVat===character?ready:undefined;
    };
    for(const name of ["useItem","useItems"])patch(effects,name,orig=>function(ctx,...args){
      const character=ctx?.run?.nhanVat;
      if(!character)return orig.call(this,ctx,...args);
      const previous=recoveryRuns.get(character);
      recoveryRuns.set(character,ctx.run);
      try{return orig.call(this,ctx,...args);}
      finally{if(previous)recoveryRuns.set(character,previous);else recoveryRuns.delete(character);}
    });
    patch(effects,"healTooWeak",orig=>function(character,item,...args){
      return recoveryPower(item)>0?false:orig.call(this,character,item,...args);
    });
    const use=patch(effects,"applyUseEffects",orig=>function(ctx,item,list,...args){
      if(!ctx?.run)return orig.call(this,ctx,item,list,...args);
      const recovering=recoveryPower(item,list)>0, managed=doseManaged(item,list);
      const character=ctx.run.nhanVat;
      if(!recovering&&!managed)return orig.call(this,ctx,item,list,...args);
      // useItem checks before subtracting from inventory. Only direct healing participates in this window.
      if(recovering&&recoveryBlock(ctx.run,character,item))return;
      const n=managed?doseCount(ctx.run,item.id):0,rate=doseRate(n);
      if(managed&&!rate){
        if(!ctx.readOnly&&tt.phase==="ready")vktToast(tt.ui,"Đã dùng đủ 5 lần: phần tăng chỉ số của "+item.ten+" không còn tác dụng trong kiếp này.");
        if(!recovering)return;
      }
      const prev=active.get(ctx);
      active.set(ctx,item.id);
      if(managed&&rate&&!ctx.readOnly)recordDose(ctx.run,item.id,n);
      const roll=chance=>ctx.rngFor?.("tam_gioi_duoc_khang:"+item.id+":"+n)?.chance?.(chance)===true;
      const oldWounds=Number(character?.thuongThe)||0, oldHealing=Number(character?.lanhThuong)||0;
      try{
        const scaled=list.map(e=>{
          if(!recovering||typeof e?.heal!=="number")return scaleDoseEffect(e,rate,roll);
          const {heal,...rest}=e, other=scaleDoseEffect(rest,rate,roll);
          return {...other,heal};
        }).filter(Boolean);
        const result=orig.call(this,ctx,{...item,bo_qua_duoc_khang:true},scaled,...args);
        if(recovering&&(Number(character?.thuongThe)||0)<oldWounds){
          if(character.thuongThe===0)delete character.lanhThuong;
          else if(oldHealing>0)character.lanhThuong=oldHealing*(HEAL_STAGES[character.thuongThe]||0)/(HEAL_STAGES[oldWounds]||1);
          if(!ctx.readOnly)recordRecovery(ctx.run);
        }
        return result;
      }finally{
        if(prev!==undefined)active.set(ctx,prev);else active.delete(ctx);
      }
    });
    if(use){
      patch(effects,"applyCalm",orig=>function(ctx,value,...args){
        return active.has(ctx)?value:orig.call(this,ctx,value,...args);
      });
      patch(effects,"itemUseBlockReason",orig=>function(character,item,...args){
        const blocked=recoveryBlock(runFor(character),character,item);
        return blocked??orig.call(this,character,doseManaged(item)||recoveryPower(item)>0?{...item,bo_qua_duoc_khang:true}:item,...args);
      });
      patch(effects,"addTuViAutoBreak",orig=>function(ctx,...args){
        const bag=ctx?.run?.nhanVat?.tuiDo;
        if(!bag||typeof bag!=="object")return orig.call(this,ctx,...args);
        const prev=autoRuns.get(bag);autoRuns.set(bag,ctx.run);
        try{return orig.call(this,ctx,...args);}
        finally{if(prev)autoRuns.set(bag,prev);else autoRuns.delete(bag);}
      });
      patch(effects,"breakPills",orig=>function(content,selection,bag,realm,...args){
        const entries=orig.call(this,content,selection,bag,realm,...args);
        // No burn-through of an exhausted stack by automatic cultivation.
        const run=autoRuns.get(bag)??(tt.phase==="ready"?tt.state().run:null);
        if(!run||!Array.isArray(entries))return entries;
        return entries.filter(row=>!doseManaged(content?.items?.get(row.id))||doseCount(run,row.id)<5);
      });
      mod.modify("itemTooltip",({item,value})=>{
        if(tt.phase!=="ready"||!Array.isArray(value))return value;
        const run=tt.state().run,row=tt.game.env.content?.items?.get(item);
        if(!run)return value;
        const lines=[];
        if(recoveryPower(row)>0)lines.push("Đan hồi phục ngoài giao tranh: "+recoveryTimes(run).length+"/3 viên trong 5 năm.");
        if(doseManaged(row)){
          const used=doseCount(run,item), pct=Math.round(doseRate(used)*100);
          lines.push("Đã dùng trong kiếp này: "+used+"/5 · Lần tiếp theo: "+pct+"% tác dụng"+(recoveryPower(row)>0?" phần tăng chỉ số.":"."));
        }
        return lines.length?[...value,...lines]:value;
      });
    }
    // Recovery continues working at higher realms; this hook leaves all other item potency unchanged.
    patch(combat,"heSoPhamPhu",orig=>function(item,...args){
      return isBattleRecovery(item)?1:orig.call(this,item,...args);
    });
    patch(combat,"chanDungDo",orig=>function(fight,item,...args){
      const blocked=orig.call(this,fight,item,...args);
      if(blocked||tt.phase!=="ready")return blocked;
      if(!isBattleRecovery(item))return RECOVERY_ONLY;
      const items=tt.game.env.content?.items;
      let used=0;
      for(const [id,n] of Object.entries(fight?.ta?.tieuHao??{})){
        if(Number.isFinite(n)&&n>0&&isBattleRecovery(id===item.id?item:items?.get(id)))used+=n;
      }
      if(used>=3)return DOSE_NOTICE;
      if(higherRecoveryAvailable(fight,item,items,paths[combat]?.estimatePillRestore))return RECOVERY_HIGH_FIRST;
      return blocked;
    });
  }
  function installMeasuredRescues(mod){
    const RULE=MOD+"_nhan_mach_hop_canh";
    const flags="tam_gioi.cau_cuu.{doi_tuong}";
    const rows={
      "ev.ban_gap_nan":"yeu_thu","ev.dl_gap_nan":"yeu_thu",
      "ev.su_phu_gap_nan":"ke","ev.con_cau_cuu":"dich",
      "ev.do_de_cau_cuu":"dich","ev.ket_nghia_huyet_thu":"dich",
      "ev.oan_con_tin_the_luc":"ke","ev.con_ban_yeu_bi_san":"dich",
      "ev.con_ban_yeu_tru_ta":"dich"
    };
    const threats=new Map(),patch={};
    mod.addCondition(RULE,(id,ctx)=>{
      const threat=threats.get(id),r=ctx.run,idNpc=ctx.enc?.vars?.doi_tuong,n=r?.npc?.[idNpc];
      if(!threat||!n?.song)return false;
      const [max,relative]=threat;
      const ceiling=relative?Math.max(0,Number(r.nhanVat?.canhGioi)+max):max;
      return rescueEligible(Number(n.canhGioi),ceiling,r.nam,r.flags?.["tam_gioi.cau_cuu."+idNpc]);
    });
    const stamp={ghi_nam:flags};
    for(const [id,foe] of Object.entries(rows)){
      const row=mod.original(id),spec=row?.vars?.[foe],bounds=spec?.canh_gioi;
      if(!Array.isArray(bounds)||!Number.isFinite(bounds.at(-1))||!row?.choices?.length)continue;
      threats.set(id,[bounds.at(-1),spec.theo_nguoi_choi===true]);
      const choices=row.choices.map(choice=>{
        if(choice.check){
          const amended={...choice};
          for(const k of ["success","partial","failure"])if(Array.isArray(choice[k]))amended[k]=[stamp,...choice[k]];
          return amended;
        }
        return {...choice,effects:[stamp,...(choice.effects??[])]};
      });
      patch[id]={requires:{...row.requires,[RULE]:id},choices};
    }
    if(Object.keys(patch).length)mod.patchContent(patch);
  }
  function installLocalFog(tt,mod){
    const fogCore=tt.core["world/suong"]??coreWith(tt,"moSuongQuanh");
    const ACTION=MOD+"_suong_tai_cho";
    const radius=value=>Math.max(NEAR_FOG,Math.min(MAX_NEAR_FOG,Number.isFinite(value)?value:NEAR_FOG));
    mod.modify("fogRadius",({value})=>radius(value));
    const active=(r,w)=>!!r&&!r.ketThuc&&r.banDo===w?.id&&Array.isArray(r.vungDaMo)&&w.hasSlot(r.viTri);
    const clearDisc=(run,p,min=NEAR_FOG)=>run.vungDaMo.some(([x,y,r])=>
      r>=min&&Math.hypot(x-p.x,y-p.y)<=r-min+.0001);
    const getPoint=(run,world)=>active(run,world)?world.slot(run.viTri):null;

    mod.addAction(ACTION,ctx=>{
      const p=getPoint(ctx.run,ctx.world);
      if(p&&!clearDisc(ctx.run,p))fogCore?.moSuongQuanh?.(ctx);
      return "khong_tick";
    });
    // A load or map-ID handoff can render before the core has rebuilt its
    // explored circles. Bridge that first frame only, without altering the save.
    return ()=>{
      const game=tt.game,map=tt.map,fog=map?.fog;
      // Keep the native mask until there is time to prepare the decorative one.
      const paint=()=>{try{installCloudPaint(fog,()=>tt.state().run);map?.requestRender?.();}
        catch(e){console.warn("Dùng lớp sương gốc:",e);}};
      if(typeof window.requestIdleCallback==="function")window.requestIdleCallback(paint,{timeout:3000});
      else setTimeout(paint,240);
      if(typeof fogCore?.moSuongQuanh!=="function")return;
      let queued=false;
      const kick=()=>{
        const {run,saveLock}=tt.state(),p=getPoint(run,game.env.world);
        if(queued||!p||saveLock||game.locked||clearDisc(run,p))return;
        queued=true;
        queueMicrotask(()=>{
          try{
            const s=tt.state(),at=getPoint(s.run,game.env.world);
            if(at&&!s.saveLock&&!game.locked&&!clearDisc(s.run,at))game.modAction(MOD,ACTION);
          }finally{queued=false;}
        });
      };
      tt.subscribe(kick);kick();
    };
  }
  function pureVisualPack(pack){
    const files=pack?.files;
    if(!files||typeof files!=="object")return false;
    const keys=Object.keys(files);
    const image=/^(?:img|ui|art|images|textures|assets)\/(?:[^/]+\/)*[^/]+\.(?:png|webp|jpg|jpeg|svg|gif|avif)$/iu;
    const docs=/^(?:readme|license|licence|changelog|credits)(?:\.[a-z0-9]+)?$/iu;
    if(!keys.some(k=>image.test(k))||keys.some(k=>!image.test(k)&&!docs.test(k)&&!/^mod\.ya?ml$/u.test(k)))return false;
    const yaml=files["mod.yaml"]??files["mod.yml"];
    if(!yaml||!yaml.byteLength||yaml.byteLength>64000||files["mod.yaml"]&&files["mod.yml"])return false;
    const meta=new Set(["id","name","version","api_version","apiVersion","game_version","gameVersion","author","description","homepage","url","license"]);
    const empty=new Set(["requires","conflicts","overrides","options"]);
    const seen=new Set();let block=false,matched=false;
    for(const line of new TextDecoder().decode(yaml).replace(/^\uFEFF/u,"").split(/\r?\n/u)){
      if(/^\s*(?:#.*)?$/u.test(line))continue;
      if(block&&/^ +\S/u.test(line))continue;
      block=false;
      const m=line.match(/^([a-zA-Z_][\w-]*):[ \t]*(.*)$/u);
      if(!m||seen.has(m[1]))return false;
      const [,key,value]=m;seen.add(key);
      if(empty.has(key)){
        if(!/^(?:\[\]|\{\})(?:\s+#.*)?$/u.test(value))return false;
        continue;
      }
      if(!meta.has(key))return false;
      if(key==="id"){
        const declared=value.match(/^["']?([a-z0-9_]+)["']?(?:\s+#.*)?$/u)?.[1];
        if(declared!==pack.id)return false;
        matched=true;
      }else if(key==="description"&&/^[|>][+-]?(?:\s+#.*)?$/u.test(value))block=true;
      else if(/^[&*!|>{\[]/u.test(value))return false;
    }
    return matched;
  }
  function heavenlyRules(pack){
    if(pureVisualPack(pack))return {kind:"visual"};
    const files=pack?.files;
    if(!files||typeof files!=="object")return {kind:"unknown"};
    const read=k=>{
      const bytes=files[k];
      return bytes?.byteLength>0&&bytes.byteLength<=2500000?new TextDecoder().decode(bytes):"";
    };
    const yaml=read("mod.yaml")||read("mod.yml");
    // Detect actual save-writing gameplay handlers, not a display title.
    // Portrait selection and rendering may legitimately use helper actions.
    const reasons=new Set();
    for(const k of Object.keys(files).filter(k=>/\.m?js$/iu.test(k))){
      const code=read(k);
      if(/^[ \t]*mod\.addAction\(\s*['"]hoa_hinh_roll['"]/mu.test(code)&&
         /kho\.pills\s*=\s*Math\.min\(DAN_TOI_DA,\s*kho\.pills\s*\+\s*1\)/u.test(code)&&
         /mod\.addAction\(\s*['"]hoa_hinh_dung['"]/u.test(code))
        reasons.add("thêm Hóa Hình Đan và cơ chế rơi đan");
      if(/^[ \t]*mod\.addAction\(\s*['"]doi_gioi_dao_lu['"]/mu.test(code)&&
         /mate\.gioiTinh\s*=\s*newGender\s*;/u.test(code))
        reasons.add("cho đổi giới tính đạo lữ");
      if(/^[ \t]*mod\.patchContent\(\{\s*['"]ev\.song_tu['"]/mu.test(code)&&
         /cau_tu_duoc/u.test(code)&&/dang_vat/u.test(code))
        reasons.add("sửa điều kiện Cầu Tự");
    }
    if(reasons.size)return {kind:"rules",why:[...reasons].join("; ")};
    const fields=[
      ["balance","chỉnh các hệ số cân bằng của game"],
      ["realms","thêm hoặc đổi cảnh giới"],
      ["map","thay địa đồ hoặc tuyến đi lại của game"]
    ];
    for(const [field,why] of fields){
      const row=yaml.match(new RegExp("^"+field+":[ \t]*([^\r\n]*)","mu"));
      if(row&&!/^\s*(?:\{\}|\[\])\s*(?:#.*)?$/u.test(row[1])&&
        (!/^\s*(?:#.*)?$/u.test(row[1])||/^\s{1,}[^#\s]/u.test(yaml.slice(row.index+row[0].length).split(/\r?\n/u)[1]??"")))
        return {kind:"rules",why};
    }
    const patchLabels={
      chi_so:"chỉ số",chiSo:"chỉ số",sat_thuong:"sát thương",khi_huyet:"khí huyết",
      toc_do:"tốc độ tu luyện",dot_pha:"tỉ lệ đột phá",tu_vi:"tu vi",tho_nguyen:"tuổi thọ",
      gia:"giá vật phẩm",linh_thach:"linh thạch",linhThach:"linh thạch",drop:"tỉ lệ rơi đồ",
      loot:"phần thưởng",choices:"lựa chọn sự kiện",effects:"hiệu ứng trong game"
    };
    for(const [path,patch] of [["mod.yaml",(yaml.match(/^patch:[^\r\n]*(?:\r?\n[ \t][^\r\n]*)*/mu)||[])[0]??""],
      ...Object.keys(files).filter(k=>/^content\/patch\/.*\.ya?ml$/iu.test(k)).map(k=>[k,read(k)])]){
      const fields=[...new Set(patch.split(/\r?\n/u).map(row=>row.match(/^\s*['"]?([A-Za-z_]+)['"]?\s*:/u)?.[1]).filter(key=>Object.hasOwn(patchLabels,key)))];
      if(fields.length)return {kind:"rules",why:"sửa "+fields.slice(0,3).map(key=>patchLabels[key]).join(", ")+" ("+path.split("/").at(-1)+")"};
    }
    for(const k of Object.keys(files)){
      if(/^content\/(?:encounters|loot_tables|items|enemies|player|world)\//u.test(k)&&/\.ya?ml$|\.csv$/u.test(k))
        return {kind:"rules",why:"nạp thêm dữ liệu "+({"encounters":"sự kiện","loot_tables":"phần thưởng","items":"vật phẩm","enemies":"kẻ địch","player":"nhân vật","world":"thế giới"}[k.split("/")[1]])+" ("+k.split("/").at(-1).slice(0,60)+")"};
      if(/\.m?js$/iu.test(k)){
        const code=read(k);
        // Don't count merely mentioning an API in a comment or help string.
        // Match narrow, explicit registration statements only. Other code
        // remains "unknown"; a ZIP header is not proof of changed rules.
        for(const [api,why] of [
          ["addRealm","đăng ký cảnh giới mới"],
          ["addItemVariant","thêm biến thể vật phẩm"]
        ]){
          const call=new RegExp(String.raw`^[ \t]*(?:mod|handle)\.${api}\s*\(`,"mu");
          if(call.test(code))return {kind:"rules",why};
        }
        if(/^[ \t]*(?:mod|handle)\.modify\s*\(\s*["'](?:damage|playerSheet)["']/mu.test(code))
          return {kind:"rules",why:"đăng ký thay đổi sát thương hoặc chỉ số chiến đấu"};
      }
    }
    return {kind:"unknown"};
  }
  function installedPackages(){
    return new Promise(resolve=>{
      let ended=false,db;
      const finish=items=>{if(ended)return;ended=true;clearTimeout(timer);db?.close();resolve(items);};
      const timer=setTimeout(()=>finish([]),2500);
      try{
        const open=indexedDB.open("tu-tien-mods");
        open.onupgradeneeded=()=>open.transaction.abort();
        open.onerror=()=>finish([]);
        open.onsuccess=()=>{
          if(ended){open.result.close();return;}
          db=open.result;
          try{
            const read=db.transaction("mods","readonly").objectStore("mods").getAll();
            read.onsuccess=()=>finish(read.result??[]);read.onerror=()=>finish([]);
          }catch(_){finish([]);}
        };
      }catch(_){finish([]);}
    });
  }
  const HEAVEN_NOTICE_TITLE="Thiên đạo chỉ";
  const vktToast=(ui,text)=>ui?.toast?.(HEAVEN_NOTICE_TITLE+": "+text);
  const vktStartersNotice=(protectedNow,missingManual,manualSeen,noticeSeen)=>noticeSeen?null:
    protectedNow?{protectedNow,missingManual}:missingManual&&!manualSeen?{protectedNow,missingManual}:null;
  function heavenPaper(d,heading,variant=""){
    const doc=d.ownerDocument;
    d.classList.add("vkt-heaven-pronouncement");
    if(variant)d.classList.add(variant);
    d.lang="vi";
    d.style.fontFamily=VKT_TEXT_FONT;
    const style=doc.createElement("style");
    style.textContent=`
.vkt-heaven-pronouncement{position:fixed;inset:0;margin:auto;padding:0;box-sizing:border-box;width:min(392px,calc(100% - 32px));height:fit-content;max-height:calc(100% - 28px);min-height:0;border:1px solid #ae935b;border-radius:12px;overflow:auto;background:radial-gradient(ellipse at 48% 2%,#fffdf0 0%,#f6efd9 46%,#e9ddbf 100%);color:#342a1e;box-shadow:0 15px 48px #251a155c,inset 0 0 0 3px #fff9e6,inset 0 0 0 4px #d5c29b;outline:none;font-family:${VKT_TEXT_FONT};animation:vkt-heaven-note-in .34s cubic-bezier(.15,.7,.25,1) both}
.vkt-heaven-pronouncement::backdrop{background:#1e1b2333}
.vkt-heaven-note{position:relative;isolation:isolate;text-align:center;padding:25px 21px 26px}
.vkt-heaven-note-cloud{position:absolute;z-index:-1;inset:0;overflow:hidden;pointer-events:none;border-radius:11px;color:#aa8e5b}
.vkt-paper-native-art{height:clamp(55px,16vw,110px);margin:-16px -9px 4px;border-radius:5px 5px 0 0;background-size:cover;background-position:center 42%;mask-image:linear-gradient(180deg,#000 70%,transparent);pointer-events:none}
.vkt-heaven-note-cloud svg{position:absolute;width:165px;height:63px;max-width:49%;opacity:.43}
.vkt-heaven-note-cloud svg:nth-child(1){top:5px;left:-11px}.vkt-heaven-note-cloud svg:nth-child(2){bottom:3px;right:-9px;transform:rotate(180deg);opacity:.48}
.vkt-heaven-pronouncement h1{font-size:clamp(17px,4.8vw,24px);font-weight:700;letter-spacing:.075em;margin:0 0 .52em;color:#59381e}
.vkt-heaven-note-rule{display:block;height:1px;width:44%;margin:0 auto .74em;background:linear-gradient(90deg,transparent,#aa8e5b 35%,#aa8e5b 65%,transparent)}
.vkt-heaven-note p{font-size:clamp(15px,4vw,18px);line-height:1.46;margin:0;text-wrap:balance}
.vkt-heaven-note strong{display:block;color:#765026;margin:.12em 0;font-weight:700;overflow-wrap:anywhere}
.vkt-heaven-reason{display:block;margin:.8em auto 0;color:#624c35;font-size:.8em;line-height:1.4;max-width:29em}
dialog.vkt-ascension-paper{width:min(448px,calc(100% - 28px))}
dialog.vkt-ascension-paper::backdrop{background:rgba(249,238,209,.34);backdrop-filter:none}
.vkt-ascension-paper .vkt-heaven-note{padding:22px 19px}
.vkt-ascension-paper .vkt-heaven-note p{font-size:clamp(13px,3.45vw,15px);margin-top:.62em}
.vkt-ascension-paper .vkt-ascension-warning{color:#794423}
.vkt-ascension-actions{display:flex;flex-wrap:wrap;gap:7px;justify-content:center;margin-top:15px}
.vkt-ascension-actions button{min-height:37px;border:1px solid #b49866;border-radius:7px;padding:7px 11px;background:#fbf3dd;color:#51331d;font:inherit;font-size:.84rem;cursor:pointer}
.vkt-ascension-actions .vkt-ascension-confirm{background:#e6cf93;border-color:#a38148;font-weight:700}
.vkt-ascension-actions button:disabled{opacity:.55;cursor:not-allowed}
.vkt-ascension-actions button:focus-visible{outline:2px solid #875a20;outline-offset:2px}
@keyframes vkt-heaven-note-in{from{opacity:0;transform:translateY(5px) scale(.985)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.vkt-heaven-pronouncement{animation:none}}
`;
    const note=doc.createElement("section");note.className="vkt-heaven-note";
    const clouds=doc.createElement("div");
    clouds.className="vkt-heaven-note-cloud";clouds.setAttribute("aria-hidden","true");
    const ornament=`<svg width="165" height="63" viewBox="0 0 165 63" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M-10 21H24c5-11 14-13 21-7 3-10 15-13 22-5 4 4 4 7 4 10h22c7 0 8 10 0 10H72c-8 0-9 9-1 9h32c6 0 7 7 1 7H86c-8 0-8 9-1 9h49" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M-7 29h31c6 0 6-7 2-7m4 11h17c7 0 8-9 2-9-4 0-5 4-2 5M-8 42h24c8 0 8-7 3-7m7 12h34c6 0 6 8 0 8H42m50-23h27c7 0 8-8 1-8h-8M108 46h43" stroke="currentColor" stroke-width=".75" stroke-linecap="round"/>
      <path d="M-10 20h34c5-11 14-13 21-7 3-10 15-13 22-5 4 4 4 9 4 12h22c8 0 8 8 0 8H-10Z" fill="#e6d5ae" opacity=".42"/>
    </svg>`;
    clouds.innerHTML=ornament+ornament;
    const art=variant==="vkt-ascension-paper"?"nen/bc_thuong_hai_thien_cung.webp":
      variant==="vkt-hermit-paper"?"nen/bc_co_tu_dong_phu.webp":
      variant==="vkt-manual-paper"?"dao/tang_kinh_cac.webp":"nen/bc_thien_loi_tri.webp";
    const plate=doc.createElement("div");plate.className="vkt-paper-native-art";plate.setAttribute("aria-hidden","true");
    plate.style.backgroundImage='url("/img/canh/'+art+'")';
    d.setAttribute("aria-label",heading?HEAVEN_NOTICE_TITLE+" · "+heading:HEAVEN_NOTICE_TITLE);
    const title=doc.createElement("h1");title.textContent=HEAVEN_NOTICE_TITLE;
    const rule=doc.createElement("span");rule.className="vkt-heaven-note-rule";rule.setAttribute("aria-hidden","true");
    note.append(clouds,plate,title,rule);
    if(heading){const label=doc.createElement("h2");label.textContent=heading;
      label.style.cssText="margin:0 0 .7em;font-size:clamp(14px,4vw,17px);color:#765026;";note.append(label);}
    d.append(style,note);
    return {note};
  }
  // This build opts in to the official public release repository only.
  const COMMUNITY="community-v1";
  const UPSTREAM="https://raw.githubusercontent.com/HcmusKHTN/canh-gioi-va-tam-gioi-releases/main/";
  let communityChecked=false;
  const relVersion=x=>typeof x==="string"&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(x)?x.split(".").map(Number):null;
  const compareRelease=(a,b)=>{
    const aa=relVersion(a),bb=relVersion(b);if(!aa||!bb)return NaN;
    return (aa[0]-bb[0])||(aa[1]-bb[1])||(aa[2]-bb[2]);
  };
  const safeUpdatePath=p=>typeof p==="string"&&p.length<=210&&p.split("/").every(
    s=>s&&s!=="."&&s!==".."&&!/[\\?#%\u0000-\u001f]/u.test(s))&&
    /^(?:main\.js|mod\.ya?ml|README\.md|(?:content|img|ui|atlas|atlas_compat|Cảnh tiến cấp)\/[^?#]+)$/u.test(p);
  const updateSHA=async bytes=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(b=>b.toString(16).padStart(2,"0")).join("");
  async function updateBytes(url,limit){
    const r=await fetch(url,{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout?.(18000)});
    if(!r.ok||Number(r.headers.get("Content-Length"))>limit||!r.body)throw Error("missing or oversized update");
    const reader=r.body.getReader(),chunks=[];let size=0;
    try{
      for(;;){
        const item=await reader.read();if(item.done)break;
        size+=item.value.length;if(size>limit){await reader.cancel();throw Error("update too large");}
        chunks.push(item.value);
      }
    }finally{reader.releaseLock();}
    const bytes=new Uint8Array(size);let at=0;
    for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
    return bytes;
  }
  function replaceCommunityFiles(original,files,version){
    return new Promise((resolve,reject)=>{
      let db;
      const req=indexedDB.open("tu-tien-mods");
      const stop=()=>db?.close();
      req.onupgradeneeded=()=>req.transaction.abort();
      req.onerror=()=>{stop();reject(Error("mod store unavailable"));};
      req.onsuccess=()=>{
        db=req.result;
        let wrote=false;
        const tx=db.transaction("mods","readwrite"),table=tx.objectStore("mods"),get=table.get(MOD);
        tx.oncomplete=()=>{stop();resolve(wrote);};
        tx.onerror=tx.onabort=()=>{stop();reject(Error("update not saved"));};
        get.onsuccess=()=>{
          const latest=get.result, marker=latest?.files?.["community-channel.txt"];
          if(!marker||new TextDecoder().decode(marker).trim()!==COMMUNITY||
             latest.version!==original.version||latest.updatedAt!==original.updatedAt)return;
          table.put({...latest,version,updatedAt:Math.max(Date.now(),Number(latest.updatedAt||0)+1),files:{...latest.files,...files}});
          wrote=true;
        };
      };
    });
  }
  async function updateCommunity(tt){
    if(communityChecked)return;
    communityChecked=true;
    let performedInput=false;
    const mark=()=>{performedInput=true;};
    for(const event of ["pointerdown","keydown","touchstart"])window.addEventListener(event,mark,{capture:true,once:true,passive:true});
    const start=performance.now(), startRun=tt.state().run, startMeta=tt.state().meta;
    try{
      if(!crypto?.subtle)return;
      const original=(await installedPackages()).find(row=>row.id===MOD),marker=original?.files?.["community-channel.txt"];
      if(!marker||new TextDecoder().decode(marker).trim()!==COMMUNITY)return;
      const manifest=JSON.parse(new TextDecoder().decode(await updateBytes(UPSTREAM+"update.json",65536)));
      if(manifest?.id!==MOD||manifest.channel!==COMMUNITY||!(compareRelease(manifest.version,original.version)>0)||
        !(compareRelease(original.version,manifest.from)>=0)||!Array.isArray(manifest.files)||
        manifest.files.length<2||manifest.files.length>80)return;
      const paths=new Set();let total=0;
      for(const row of manifest.files){
        if(!row||!safeUpdatePath(row.path)||paths.has(row.path)||!Number.isSafeInteger(row.size)||
          row.size<1||row.size>25*1024*1024||typeof row.sha256!=="string"||!/^([a-f0-9]{64})$/u.test(row.sha256))return;
        paths.add(row.path);total+=row.size;
      }
      if(!paths.has("main.js")||!paths.has("mod.yaml")||total>80*1024*1024)return;
      const files=Object.create(null);
      for(const {path,size,sha256} of manifest.files){
        const url=UPSTREAM+"update/"+manifest.version+"/"+path.split("/").map(encodeURIComponent).join("/");
        const bytes=await updateBytes(url,size);
        if(bytes.length!==size||await updateSHA(bytes)!==sha256)throw Error("update integrity check failed");
        files[path]=bytes.buffer;
      }
      const yaml=new TextDecoder().decode(files["mod.yaml"]);
      if(yaml.match(/^id:\s*([\w]+)\s*$/m)?.[1]!==MOD||
         yaml.match(/^version:\s*["']?([\d.]+)["']?\s*$/m)?.[1]!==manifest.version)return;
      if(!await replaceCommunityFiles(original,files,manifest.version))return;
      navigator.serviceWorker?.controller?.postMessage({type:"mod-changed",id:MOD});
      const state=tt.state();
      if(!performedInput&&performance.now()-start<12000&&!state.saveLock&&!tt.game.locked&&
         !state.run?.active&&!state.run?.tran&&!state.run?.longAction&&
         state.run===startRun&&state.meta===startMeta&&!document.querySelector("dialog[open]")){
        tt.game.flushSave?.();location.reload();return;
      }
      vktToast(tt.ui,"Mod cộng đồng đã tải bản "+manifest.version+". Bản mới sẽ chạy khi bạn mở lại game.");
    }catch(e){
      console.info("[Cảnh Giới và Tam Giới] Giữ nguyên bản cộng đồng hiện tại:",e?.message);
    }finally{
      for(const event of ["pointerdown","keydown","touchstart"])window.removeEventListener(event,mark,true);
    }
  }
  function showHeavenPronouncement(name,reason,kind){
    const doc=document,d=doc.createElement("dialog");
    d.dataset.vktHeavenPronouncement="true";
    const {note}=heavenPaper(d,"");
    const line=doc.createElement("p");
    if(kind==="disabled_suspect"){
      const marked=doc.createElement("strong");
      marked.textContent="HỆ THỐNG NGHI VẤN: ["+String(name).normalize("NFC")+"]";
      line.append(marked,doc.createTextNode(" Thiên Đạo đã thấy dấu hiệu trái luật trong kiếp này."));
    }else if(name){
      const lead=doc.createElement("span");lead.textContent="Sâu kiến, ngươi nghĩ";
      const marked=doc.createElement("strong");marked.textContent="HỆ THỐNG: ["+String(name).normalize("NFC")+"]";
      const end=doc.createElement("span");end.textContent="của ngươi qua mặt được ta à?";
      line.append(lead,marked,end);
    }else line.textContent="Phát hiện nghi vấn có hệ thống, thà giết nhầm hơn bỏ sót.";
    note.append(line);
    if(reason){
      const why=doc.createElement("small");why.className="vkt-heaven-reason";
      why.textContent="Lý do: "+reason;note.append(why);
    }
    d.addEventListener("cancel",e=>e.preventDefault());
    doc.body.append(d);
    try{d.showModal();}catch(_){d.setAttribute("open","");}
    return {close(){if(d.open)d.close();d.remove();}};
  }
  // An ordinary canvas animation is a silent fallback on devices that
  // decline all HTML video autoplay. Atlases use frames from this same clip.
  const HEAVEN_SHEETS=Array.from({length:5},(_,i)=>"Cảnh tiến cấp/Canh-Thien-Dao-0"+(i+1)+".jpg");
  function showHeavenFrames(canvas,from,onReady,onFinish,onError,format=null){
    const {count,fps,seconds,w,h,sheets}=format??{count:137,fps:20,seconds:6.866667,w:640,h:354,sheets:HEAVEN_SHEETS};
    const cols=6,per=30;
    const doc=canvas.ownerDocument,ctx=canvas.getContext("2d",{alpha:false});
    const useMotion=!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let closed=false,frame=0,previous=0,time=Math.min(seconds-.06,Math.max(0,Number(from)||0)),last=-1;
    const sources=[],images=[];
    const close=()=>{
      if(closed)return;
      closed=true;window.cancelAnimationFrame(frame);
      doc.removeEventListener("visibilitychange",resetClock);
      for(const url of sources)URL.revokeObjectURL(url);
      for(const img of images){img.onload=img.onerror=null;img.removeAttribute("src");}
    };
    const failed=()=>{if(!closed){close();onError();}};
    const resetClock=()=>{previous=0;};
    function paint(){
      const idx=Math.min(count-1,Math.floor(time*fps));
      if(idx!==last){
        last=idx;
        const i=idx%per;
        ctx.drawImage(images[Math.floor(idx/per)],(i%cols)*w,Math.floor(i/cols)*h,w,h,0,0,w,h);
      }
      if(useMotion){
        const f=Math.min(1,Math.max(0,Math.min(time,seconds-time)/.26));
        canvas.style.opacity=String(f*f*(3-2*f));
      }
    }
    function tick(stamp){
      if(closed)return;
      if(!doc.hidden){
        if(previous)time=Math.min(seconds,time+Math.min(.12,(stamp-previous)/1000));
        previous=stamp;
        paint();
        if(time>=seconds){onFinish();return;}
      }else previous=0;
      frame=window.requestAnimationFrame(tick);
    }
    doc.addEventListener("visibilitychange",resetClock);
    if(!ctx){queueMicrotask(failed);return {close};}
    readCutFromPack(sheets).then(files=>{
      if(closed)return;
      if(!files||files.length!==sheets.length||files.some(file=>!file?.size))throw Error("missing frames");
      return Promise.all(files.map(file=>new Promise((resolve,reject)=>{
        const img=doc.createElement("img");images.push(img);
        img.onload=()=>{
          if(img.naturalWidth!==w*cols||img.naturalHeight!==h*5)reject(Error("invalid atlas"));
          else resolve();
        };
        img.onerror=reject;
        const url=URL.createObjectURL(file);sources.push(url);img.src=url;
      })));
    }).then(ok=>{
      if(!ok||closed)return;
      canvas.width=w;canvas.height=h;
      paint();onReady();frame=window.requestAnimationFrame(tick);
    }).catch(failed);
    return {close};
  }
  const HEAVEN_BASE_STATS={than_thuc:"Thần thức",ngo_tinh:"Ngộ tính",khi_van:"Khí vận",than_phap:"Thân pháp",can_cot:"Căn cốt",dao_tam:"Đạo tâm",tam_ma:"Tâm ma"};
  const HEAVEN_GAIN_LABEL={tu_vi:"Tu vi",linh_thach:"Linh thạch",tui_do:"Vật phẩm",thu_moi:"Ngự linh mới",thu_sua:"Sức mạnh ngự linh",
    tho_nguyen:"Thọ nguyên",tho_ti_le:"Hệ số thọ nguyên",tho_da_mat:"Thọ nguyên đã hao",cong_hien:"Điểm cống hiến",them_o:"Ô hành trang",
    tui_thu:"Sức chứa ngự linh",le_thu:"Bậc nghi thức",cong_thuc:"Đan phương",...HEAVEN_BASE_STATS};
  const HEAVEN_BODY_RULES={
    ti_le:"tỷ lệ xuất hiện",
    ti_le_xuat_than:"tỷ lệ theo xuất thân",
    gia_chon:"giá chọn thể chất",
    khuon:"kinh mạch",
    dac_tinh:"hiệu ứng thể chất",
    huyet_mach:"huyết mạch"
  };
  function heavenBodyYamlRules(source){
    const blocks=new Map();
    let key;
    for(const line of String(source??"").split(/\r?\n/u)){
      const match=line.match(/^(?:- | {2})([a-z_]+):(?: +|$)(.*)$/u);
      if(match){
        key=Object.hasOwn(HEAVEN_BODY_RULES,match[1])?match[1]:null;
        if(key)blocks.set(key,match[2].trimEnd());
      }else if(key&&/^ {4}/u.test(line))blocks.set(key,blocks.get(key)+"\n"+line.trimEnd());
    }
    return blocks;
  }
  function heavenBodyOutside(run,bodies,original){
    const id=run?.nhanVat?.theChat;
    if(typeof id!=="string"||!id.trim()||!bodies?.get?.("the_chat.pham_the"))return null;
    if(["tien_cot","ma_cot","ban_menh_tien_cot","ban_menh_ma_cot"].some(k=>id==="the_chat."+MOD+"_"+k))return null;
    try{
      // Don't decide until the native baseline is available.
      if(!original("the_chat.pham_the")||original(id))return null;
    }catch(_){return null;}
    return {id:MOD+"_the_chat_ngoai_luat",proof:"body_unlisted",body:id,bodyName:String(bodies.get(id)?.ten||id).slice(0,100)};
  }
  function heavenBodyCatalog(tt,content,active,original){
    if(!active.size||!content?.theChat)return null;
    // Only actual entries loaded by the game count; an installed or toggled package is not proof.
    const natives=typeof tt.yaml==="function"?tt.yaml:null;
    const ids=[...active.keys()].sort((a,b)=>b.length-a.length);
    let names;
    try{names=new Set(natives?.list?.("the_chat.")??[]);}catch(_){}
    const current=tt.state?.().run?.nhanVat?.theChat;
    const rows=typeof current==="string"&&content.theChat.has(current)?
      [[current,content.theChat.get(current)],...[...content.theChat].filter(([id])=>id!==current)]:content.theChat;
    for(const [id,row] of rows){
      if(typeof id!=="string"||!id.startsWith("the_chat.")||id.startsWith("the_chat."+MOD+"_")||!row)continue;
      const name=String(row.ten||id).slice(0,100);
      const owned=ids.find(key=>id.startsWith("the_chat."+key+"_"));
      let baseRow;
      try{baseRow=owned&&typeof original==="function"?original(id):undefined;}catch(_){continue;}
      if(owned&&typeof original==="function"&&!baseRow){
        return {id:owned,name:active.get(owned).name,proof:"body_catalog",body:id,bodyName:name,
          changes:["added"]};
      }
      if(!names?.has(id))continue;
      // Compare the original and merged gameplay data, not this mod's runtime rebalancing.
      let final,base;
      try{
        final=natives(id);
        const owner=final?.match(/^# đã sửa bởi mod: ([a-z0-9_]+) \(bản gốc:/mu)?.[1];
        if(!owner||!active.has(owner))continue;
        base=natives(id,{original:true});
        if(typeof base!=="string")continue;
        const before=heavenBodyYamlRules(base),after=heavenBodyYamlRules(final);
        const changes=Object.keys(HEAVEN_BODY_RULES).filter(k=>before.get(k)!==after.get(k));
        if(changes.length)return {id:owner,name:active.get(owner).name,proof:"body_catalog",body:id,bodyName:name,changes};
      }catch(_){}
    }
    return null;
  }
  const HEAVEN_STAT_LIMIT=100, HEAVEN_STAT_MS=2000;
  function bindHeavenStatAudit(tt,active){
    // Watch only named foreign hooks on the game's draft transaction.
    // Never infer cheating from the finished character sheet or HUD.
    const pick=(name,field,check)=>{
      const ns=tt.core[name];
      for(const v of [ns?.[field],ns?.__modPrivate?.[field]])if(check(v))return v;
      return Object.values(tt.core).map(x=>x?.[field]??x?.__modPrivate?.[field]).find(check);
    };
    const isMap=x=>x instanceof Map,isList=x=>Array.isArray(x);
    const actions=pick("kernel/modHooks","actions",isMap);
    const ticks=pick("kernel/time","hooks",isList);
    const finish=pick("encounter/encounter","finishHooks",isMap);
    const stats=Object.keys(HEAVEN_GAIN_LABEL),stack=[],wrapped=new WeakMap();
    const inventory=n=>Object.fromEntries(Object.entries(n.tuiDo??{}).filter(([,v])=>Number.isFinite(v)&&v>0));
    const numbers={tu_vi:"tuVi",linh_thach:"linhThach",tho_nguyen:"thoNguyenThem",tho_ti_le:"lifespanBonusPct",tho_da_mat:"lifespanLost",
      cong_hien:"congHien",them_o:"oTuiThem",tui_thu:"familiarBagLevel",le_thu:"ritualLevel"};
    const entries=x=>Array.isArray(x)?x:[];
    const idsOf=p=>entries(p).filter(x=>typeof x==="string");
    const addedIds=(old,list)=>{const before=new Set(old);return new Set(list.filter(id=>!before.has(id))).size;};
    const petSource=n=>entries(n.familiars).filter(x=>typeof x?.id==="string");
    const petProgress=n=>Object.fromEntries(petSource(n).map(x=>[x.id,{
      template:x.template,realm:x.realm,stage:x.stage,exp:x.exp,aptitude:x.aptitude,
      skillSlots:x.skillSlots,traitSlots:x.traitSlots,skills:idsOf(x.skills),traits:idsOf(x.traits)
    }]));
    const nativeBusy=r=>r.active||r.tran||r.longAction||r.realmTrip||r.tower?.active;
    function valueFor(n,k){
      if(k==="tui_do")return inventory(n);
      if(k==="thu_moi")return petSource(n).map(x=>x.id);
      if(k==="thu_sua")return petProgress(n);
      if(k==="cong_thuc")return idsOf(n.donPhuong);
      if(Object.hasOwn(numbers,k))return n[numbers[k]]??0;
      return n.chiSo?.[k];
    }
    const addedItems=(before,after)=>Object.entries(after).reduce((count,[id,v])=>count+Math.max(0,v-(Object.hasOwn(before,id)?before[id]:0)),0);
    const boostedPets=(before,after)=>Object.entries(after).filter(([id,n])=>{
      if(!Object.hasOwn(before,id))return false;
      const o=before[id];
      return typeof o.template==="string"&&typeof n.template==="string"&&o.template!==n.template||
        ["realm","exp","aptitude","skillSlots","traitSlots"].some(k=>n[k]>o[k])||
        n.realm===o.realm&&n.stage>o.stage||addedIds(o.skills,n.skills)>0||addedIds(o.traits,n.traits)>0;
    }).length;
    const countDelta=(key,old,value)=>key==="tui_do"?addedItems(old,value):key==="thu_sua"?boostedPets(old,value):
      key==="thu_moi"||key==="cong_thuc"?addedIds(old,value):key==="tho_da_mat"||key==="tam_ma"?old-value:value-old;
    const asId=x=>String(x).match(/^mod:([a-z0-9_]+):(?:tick|finish):\d+$/u)?.[1];
    function wrap(fn,id){
      if(!active.has(id)||id===MOD||typeof fn!=="function"||wrapped.get(fn)===id)return fn;
      const check=function(ctx,...args){
        const who=active.get(id);
        if(!who)return fn.call(this,ctx,...args);
        for(const parent of stack)parent.nested=true;
        const r=ctx?.run,n=r?.nhanVat, before=n?.chiSo;
        if(!before||r.ketThuc||ctx.readOnly||r===tt.state().run)return fn.call(this,ctx,...args);
        const realm=n.canhGioi,stage=n.tieuCanhGioi,body=n.theChat;
        const year=r.nam,age=n.tuoi,quiet=!nativeBusy(r);
        const old=quiet?stats.map(k=>valueFor(n,k)):null;
        const frame={nested:false};stack.push(frame);
        let result;
        try{result=fn.call(this,ctx,...args);}
        finally{stack.pop();}
        const next=r.nhanVat;
        if(frame.nested||r.ketThuc||!next?.chiSo)return result;
        const outside=quiet&&!nativeBusy(r)&&r.nam===year&&next.tuoi===age;
        const realmChanged=next.canhGioi!==realm||next.tieuCanhGioi!==stage;
        try{
          const now=performance.now(),boot=performance.timeOrigin;
          let record=null, verified=null;
          const d=dataFor(r),prior=d.thienStatWindow;
          const events=prior?.boot===boot&&prior?.realm===realm&&prior?.stage===stage&&Array.isArray(prior.entries)?
            prior.entries.filter(k=>Number.isFinite(k?.at)&&k.at>=now-HEAVEN_STAT_MS&&k.at<=now).slice(-64):[];
          for(let i=0;i<stats.length;i++){
            const k=stats[i];
            // Only count direct attributable mutations, not native rewards,
            // time advancement, or changes within native combat/events.
            if(!outside||realmChanged)continue;
            const amount=countDelta(k,old[i],valueFor(next,k));
            if(!Number.isFinite(amount)||amount<=0)continue;
            verified??={id,name:who.name,proof:"gain_hook",stat:k,delta:amount};
            if(k!=="tu_vi")continue;
            events.push({id,k,amount,at:now});
            const delta=events.filter(x=>x.id===id&&x.k===k&&x.amount>0).reduce((n,x)=>n+x.amount,0);
            if(delta>HEAVEN_STAT_LIMIT)record={id,name:who.name,proof:"surge_hook",stat:k,delta};
          }
          if(outside&&!realmChanged&&typeof body==="string"&&typeof next.theChat==="string"&&body!==next.theChat)
            verified={id,name:who.name,proof:"body_change",body:next.theChat};
          if(!verified)return result;
          const changed={...d,thienStatWindow:{boot,realm,stage,entries:events.slice(-72)}};
          const priorSentence=d.thienPhatMods?.sentence;
          if(!active.has(priorSentence?.id)||!["surge_hook","gain_hook","body_catalog","body_change"].includes(priorSentence?.proof)||
             record&&priorSentence.proof!=="surge_hook"){
            changed.thienPhatMods={...d.thienPhatMods,sentence:record??verified};
          }
          (r.modData??={})[MOD]=changed;
        }catch(_){/* The audit must never break the native action. */}
        return result;
      };
      wrapped.set(check,id);
      return check;
    }
    function refresh(){
      for(const [name,fn] of actions??[])actions.set(name,wrap(fn,String(name).split(":")[0]));
      if(Array.isArray(ticks))for(const row of ticks)if(row&&asId(row.name)&&active.has(asId(row.name)))row.fn=wrap(row.fn,asId(row.name));
      for(const [name,fn] of finish??[])if(asId(name)&&active.has(asId(name)))finish.set(name,wrap(fn,asId(name)));
    }
    refresh();
    return refresh;
  }
  const HEAVEN_GAMEPLAY_PREFIX=/^(?:the_chat|linh_can|origin|item|ev|enemy|skill|recipe|cong_phap|phap_khi|familiar|ngu_linh|sect|tong_mon|danh_hieu|npc|role|loot|school|school_line|chain|dp|chieu|mo_khoa|ho_quai|job|quan_he|dot_pha|realm|canh_gioi)\./u;
  const HEAVEN_PRESENTATION=/^(?:id|ten|ten_goi|mo_ta|mo_ta_ngan|ghi_chu|anh|anh_chan_dung|anh_nen|anh_dai_dien|avatar|portrait|chan_dung|tranh|icon|texture|sprite|mau_sac|font|audio|sfx|vfx)$/u;
  function heavenRuleBlocks(yaml){
    const out=new Map();
    let field=null;
    for(const line of String(yaml??"").split(/\r?\n/u)){
      const top=line.match(/^(?:- | {2})([a-z0-9_]+):(?: +|$)(.*)$/u);
      if(top){
        field=HEAVEN_PRESENTATION.test(top[1])?null:top[1];
        if(field)out.set(field,top[2].trimEnd());
      }else if(field&&/^ {4}/u.test(line))out.set(field,out.get(field)+"\n"+line.trimEnd());
    }
    return out;
  }
  function heavenSystemChange(yaml,id,active){
    const current=yaml(id);
    if(typeof current!=="string")return null;
    const patch=current.match(/^# đã sửa bởi mod: ([a-z0-9_]+) \(bản gốc:/mu)?.[1];
    const added=current.match(/^# file: mods\/([a-z0-9_]+)\/content\//mu)?.[1];
    const owner=patch??added;
    if(!active.has(owner))return null;
    if(!patch)return {id:owner,name:active.get(owner).name,proof:"system_rules",entry:id,fields:["added"]};
    const base=yaml(id,{original:true});
    if(typeof base!=="string")return null;
    const a=heavenRuleBlocks(base),b=heavenRuleBlocks(current);
    const fields=[...new Set([...a.keys(),...b.keys()])].filter(x=>a.get(x)!==b.get(x)).slice(0,5);
    return fields.length?{id:owner,name:active.get(owner).name,proof:"system_rules",entry:id,fields}:null;
  }
  const HEAVEN_MOD_SETTINGS="tu-tien:mods";
  const heavenModId=id=>typeof id==="string"&&/^[a-z0-9_]{1,40}$/u.test(id)&&id!==MOD;
  function heavenModSettings(storage){
    try{
      const raw=JSON.parse(storage.getItem(HEAVEN_MOD_SETTINGS)??"{}");
      return raw&&typeof raw==="object"&&!Array.isArray(raw)&&
        (raw.enabled==null||typeof raw.enabled==="object"&&!Array.isArray(raw.enabled))?raw:null;
    }catch(_){return null;}
  }
  function heavenForeignSnapshot(tt,game,storage){
    const config=heavenModSettings(storage),enabled=config?.enabled??{}, order=Array.isArray(config?.order)?config.order:[];
    const loaded=new Map();
    for(const row of [...(game.mods??[]),...(tt.mods??[])]){
      if(!heavenModId(row?.id))continue;
      loaded.set(row.id,{id:row.id,name:String(row.name||loaded.get(row.id)?.name||row.id).slice(0,100),loaded:true});
    }
    const pending=Object.keys(enabled).filter(id=>heavenModId(id)&&enabled[id]===true);
    for(const id of pending)if(!loaded.has(id))loaded.set(id,{id,name:id,loaded:false});
    return [...loaded.values()].map(row=>({...row,managed:!!config&&(Object.hasOwn(enabled,row.id)||order.includes(row.id))}));
  }
  function heavenDisabledCandidates(packs,config,loaded){
    if(!config||!Array.isArray(packs))return [];
    const enabled=config.enabled??{};
    return packs.flatMap(pack=>{
      const id=pack?.id;
      if(!heavenModId(id)||enabled[id]!==false||loaded.has(id))return [];
      const rules=heavenlyRules(pack);
      // Visual-only is not a candidate. Unclassified packages remain hints, not proof.
      if(rules.kind==="visual")return [];
      return [{id,name:String(pack.name??pack.manifest?.name??id).slice(0,100),rules}];
    }).sort((a,b)=>Number(b.rules.kind==="rules")-Number(a.rules.kind==="rules")||a.name.localeCompare(b.name,"vi"));
  }
  function heavenDisabledPresentation(evidence,candidates){
    if(!candidates.length)return {...evidence,kind:"unattributed"};
    const picks=candidates.slice(0,3),names=picks.map(p=>p.name).join(", ");
    const details=picks.filter(p=>p.rules.kind==="rules").map(p=>p.name+": "+p.rules.why).join("; ");
    return {...evidence,name:names,kind:"disabled_suspect",
      why:[evidence.why,"Mod cài kèm đang tắt"+(details?" ("+details+")":"")+". Chưa xác nhận mod nào gây ra dấu hiệu này."].filter(Boolean).join(" ")};
  }
  function heavenTurnOff(storage,rows){
    const config=heavenModSettings(storage);
    if(!config)return new Set();
    const off=new Set(rows.filter(row=>row.managed&&heavenModId(row.id)).map(row=>row.id));
    if(!off.size)return off;
    if([...off].every(id=>config.enabled?.[id]===false))return off;
    const enabled={...config.enabled};
    for(const id of off)enabled[id]=false;
    try{
      storage.setItem(HEAVEN_MOD_SETTINGS,JSON.stringify({...config,enabled}));
      return off;
    }catch(_){return new Set();}
  }
  const HEAVEN_DISCIPLE_BREACH="vkt_disciple_company";
  function heavenDiscipleCompany(run,hoaThanRank){
    const rank=ascRank(run);
    if(rank<0||rank>1||run.ketThuc||run.realmTrip||isUpperMap(run.banDo)||
       !Number.isInteger(hoaThanRank)||hoaThanRank<=1||
       !Array.isArray(run.companions)||run.companions.length<5||!run.npc)return null;
    // Use the native personal disciple condition AND the active companion
    // roster. Township disciples, escorts and duplicate IDs do not qualify.
    const ids=new Set();
    for(const companion of run.companions){
      const id=companion?.npc;
      if(typeof id!=="string"||ids.has(id)||!Object.hasOwn(run.npc,id))continue;
      const npc=run.npc[id];
      if(npc?.song!==true||npc.master!=="player"||npc.danhPhan!=="de_tu"||
         !Number.isInteger(npc.canhGioi)||npc.canhGioi<hoaThanRank)continue;
      ids.add(id);
    }
    return ids.size<5?null:{id:HEAVEN_DISCIPLE_BREACH,proof:"disciple_company",count:ids.size,rank};
  }
  const HEAVEN_DAO_LU_BREACH="vkt_dao_lu_company";
  function heavenDaoLuCompany(run,hoaThanRank){
    const rank=ascRank(run);
    if(rank<0||rank>1||run.ketThuc||run.realmTrip||isUpperMap(run.banDo)||
      !Number.isInteger(hoaThanRank)||hoaThanRank<=1||!run.npc)return null;
    let count=0;
    for(const npc of Object.values(run.npc)){
      if(npc?.song===true&&npc.danhPhan==="dao_lu"&&Number.isInteger(npc.canhGioi)&&npc.canhGioi>=hoaThanRank)count++;
    }
    return count<2?null:{id:HEAVEN_DAO_LU_BREACH,proof:"dao_lu_company",count,rank};
  }
  const HEAVEN_WALLET_BREACH="vkt_wallet_overflow";
  function heavenWalletOverflow(run){
    const balance=run?.nhanVat?.linhThach;
    // Above this limit individual stones can no longer be accounted for by the native wallet.
    return run&&!run.ketThuc&&Number.isFinite(balance)&&balance>Number.MAX_SAFE_INTEGER?
      {id:HEAVEN_WALLET_BREACH,proof:"wallet_overflow",balance}:null;
  }
  function heavenWalletEvidence(p,run){
    const actual=heavenWalletOverflow(run);
    if(!actual||p.id!==actual.id)return null;
    const total=new Intl.NumberFormat("vi-VN",{maximumFractionDigits:0}).format(actual.balance);
    return {id:actual.id,name:null,why:"Số dư Linh thạch trong bản lưu: "+total+". Vượt giới hạn tính tiền chính xác của game."};
  }
  const HEAVEN_CONFIRMED=new Set(["disciple_company","dao_lu_company","body_unlisted","body_catalog","body_change","surge_hook","gain_hook","wallet_overflow"]);
  function heavenStartFive(run,record,evidence){
    const start=run?.nam;
    if(!Number.isFinite(start)||run.ketThuc||!record?.id||!evidence?.why||!HEAVEN_CONFIRMED.has(record.proof))return null;
    return {life:ascIdentity(run),id:record.id,proof:record.proof,name:evidence.name??null,why:evidence.why,start,due:start+5};
  }
  function heavenScheduled(run,row){
    return run&&!run.ketThuc&&row?.life===ascIdentity(run)&&HEAVEN_CONFIRMED.has(row.proof)&&
      Number.isFinite(row.start)&&row.due===row.start+5&&typeof row.id==="string"&&typeof row.why==="string"?row:null;
  }
  function heavenDue(run,row){
    return !!heavenScheduled(run,row)&&Number.isFinite(run.nam)&&run.nam>=row.due;
  }
  function installCompatPenalty(tt,mod){
    const ladder=tt.core["kernel/realms"]?.CANH_GIOI;
    const hoaThanRank=ladder?.findIndex(row=>row.id==="hoa_than");
    const ID=MOD+"_thien_phat_mod", NOTE=MOD+"_thien_kiem_the_chat", nativeEnd=coreWith(tt,"endRun")?.endRun;
    let scene=null,verdict=false,scheduling=false;
    const active=new Map();
    let internal=false,reloading=false;
    let disabledScan=null,scanKey=null,scanReady=false,scanRows=[];
    const storage=globalThis.localStorage;
    const outside=(run,content)=>heavenBodyOutside(run,content?.theChat,id=>mod.original(id));
    const company=run=>heavenDiscipleCompany(run,hoaThanRank)??heavenDaoLuCompany(run,hoaThanRank);
    const proof=(p,run,content)=>{
      if(p?.proof==="wallet_overflow")return heavenWalletEvidence(p,run);
      if(p?.proof==="disciple_company"||p?.proof==="dao_lu_company"){
        const dao=p.proof==="dao_lu_company";
        const current=(dao?heavenDaoLuCompany:heavenDiscipleCompany)(run,hoaThanRank);
        if(!current||p.id!==current.id)return null;
        return {id:p.id,name:null,why:"Nhân vật "+(current.rank===0?"Phàm Nhân":"Luyện Khí")+
          (dao?" có ":" đang dẫn theo ")+current.count+(dao?" đạo lữ":" đệ tử")+" có tu vi Hóa Thần trở lên."};
      }
      if(p?.proof==="body_unlisted"){
        const current=outside(run,content);
        return current&&current.id===p.id&&current.body===p.body?
          {id:p.id,name:null,why:"Thể chất không thuộc danh sách hợp lệ: "+current.bodyName}:null;
      }
      if(!p||typeof p.id!=="string"||p.id===MOD)return null;
      if(p.proof==="system_rules"||p.proof==="foreign_enabled")return null;
      if(!active.has(p.id))return null;
      if(["body_catalog","body_change"].includes(p.proof)){
        if(typeof p.body!=="string"||!p.body.startsWith("the_chat."))return null;
        const who=active.get(p.id)??{id:p.id,name:String(p.name||p.id).slice(0,120)};
        if(p.proof==="body_change")return {...who,why:"đổi thể chất của nhân vật trái luật"};
        const changes=Array.isArray(p.changes)?p.changes:[];
        const fields=changes.filter(k=>Object.hasOwn(HEAVEN_BODY_RULES,k)).map(k=>HEAVEN_BODY_RULES[k]);
        if(!changes.includes("added")&&!fields.length)return null;
        const body=String(p.bodyName||p.body).slice(0,100);
        return {...who,why:changes.includes("added")?"thêm thể chất ngoài luật: "+body:"sửa "+fields.join(", ")+" của "+body};
      }
      if(!["surge_hook","gain_hook"].includes(p.proof))return null;
      const label=Object.hasOwn(HEAVEN_GAIN_LABEL,p.stat)?HEAVEN_GAIN_LABEL[p.stat]:null;
      const surge=p.proof==="surge_hook";
      if(!label||typeof p.id!=="string"||!Number.isFinite(p.delta)||p.delta<=0||
         (surge&&(p.stat!=="tu_vi"||p.delta<=HEAVEN_STAT_LIMIT)))return null;
      const who=active.get(p.id)??{id:p.id,name:String(p.name||p.id).slice(0,120)};
      const n=new Intl.NumberFormat("vi-VN",{maximumSignificantDigits:7}).format(p.delta);
      let description;
      if(surge)description="tăng vọt Tu vi (+"+n+" trong tối đa 2 giây)";
      else if(p.stat==="thu_moi")description="thêm Ngự linh trái luật (+"+n+")";
      else if(p.stat==="thu_sua")description="bơm sức mạnh Ngự linh ("+n+" con)";
      else if(p.stat==="tam_ma"||p.stat==="tho_da_mat")description="giảm "+label+" trái luật (−"+n+")";
      else if(["tui_do","cong_thuc","linh_thach"].includes(p.stat))description="thêm "+label+" trái luật (+"+n+")";
      else description="tăng "+label+" trái luật (+"+n+")";
      return {...who,why:description};
    };
    mod.addAction(NOTE,(ctx,_arg,h)=>{
      const r=ctx.run,d=h.data()??{},prev=d.thienPhatMods??{};
      if(r?.ketThuc||!Number.isFinite(r?.nam)||heavenScheduled(r,prev.confirmedV2))return "khong_tick";
      const p=prev.sentence;
      const verified=proof(p,r,ctx.content)?p:heavenWalletOverflow(r)??outside(r,ctx.content)??company(r)??heavenBodyCatalog(tt,ctx.content,active,id=>mod.original(id));
      const evidence=proof(verified,r,ctx.content);
      const confirmedV2=heavenStartFive(r,verified,evidence);
      if(confirmedV2)h.setData({...d,thienPhatMods:{...prev,sentence:verified,confirmedV2}});
      else if(p){const next={...prev};delete next.sentence;h.setData({...d,thienPhatMods:next});}
      return "khong_tick";
    });
    mod.addAction(ID,(ctx,id,h)=>{
      const caseRow=heavenScheduled(ctx.run,h.data()?.thienPhatMods?.confirmedV2);
      if(!verdict||caseRow?.id!==id||!heavenDue(ctx.run,caseRow)||ctx.run.ketThuc||typeof nativeEnd!=="function")return "khong_tick";
      if(ctx.run.dev?.immortal)delete ctx.run.dev.immortal;
      nativeEnd(ctx,"thien_kiep","Thiên Đạo");
      return "khong_tick";
    });
    return async ()=>{
      const game=tt.game;
      const refreshMods=()=>{
        const mods=new Map([...(game.mods??[]),...(tt.mods??[])].filter(m=>m?.id&&m.id!==MOD).map(m=>[m.id,m]));
        for(const id of active.keys())if(!mods.has(id))active.delete(id);
        for(const m of mods.values())active.set(m.id,{id:m.id,name:String(m.name||m.id).slice(0,120)});
      };
      refreshMods();
      const refreshAudit=bindHeavenStatAudit(tt,active);
      if(typeof nativeEnd!=="function")return;
      const dismiss=()=>{const d=scene;scene=null;d?.close();};
      function reloadClean(run){
        if(reloading||tt.state().saveLock||game.locked)return;
        if(run){
          game.flushSave?.();
          const disk=ascPeek(tt,storage);
          if(tt.state().saveFailed||!disk?.ketThuc||ascIdentity(disk)!==ascIdentity(run)){
            vktToast(tt.ui,"Đã đặt tắt mod ngoài. Hãy mở lại game sau khi lưu thành công.");
            return;
          }
        }
        if(typeof globalThis.location?.reload!=="function")return;
        reloading=true;
        setTimeout(()=>globalThis.location.reload(),120);
      }
      const nativeAct=game.act;
      if(typeof nativeAct==="function")game.act=function(...args){
        if(internal||verdict)return nativeAct.apply(this,args);
        if(reloading||scene)return;
        try{refreshMods();refreshAudit();}catch(_){}
        return nativeAct.apply(this,args);
      };
      function check(){
        scheduling=false;
        const {run,saveLock}=tt.state();
        if(saveLock||game.locked||reloading)return;
        if(!run||run.ketThuc){dismiss();return;}
        const content=game.env?.content;
        refreshMods();
        const prev=dataFor(run).thienPhatMods??{};
        let p=heavenScheduled(run,prev.confirmedV2);
        if(!p&&!scene&&(prev.sentence||heavenWalletOverflow(run)||outside(run,content)||company(run)||heavenBodyCatalog(tt,content,active,id=>mod.original(id)))){
          internal=true;
          try{game.modAction(MOD,NOTE);}finally{internal=false;}
          const live=tt.state().run;
          p=heavenScheduled(live,dataFor(live).thienPhatMods?.confirmedV2);
        }
        if(!p){dismiss();return;}
        if(scene||saveLock||game.locked||!heavenDue(tt.state().run,p))return;
        const evidence={name:p.name,why:p.why};
        if(document.querySelector("dialog[data-vkt-breakthrough-film], dialog[data-vkt-ascension], [data-vkt-ink-transition]")){setTimeout(queue,300);return;}
        const key=ascIdentity(run);
        let presentation={...evidence,kind:p.proof};
        if(!evidence.name){
          const keyNow=JSON.stringify([key,p.proof,p.id,heavenModSettings(storage)?.enabled]);
          if(scanKey!==keyNow){scanKey=keyNow;scanReady=false;scanRows=[];}
          if(!scanReady){
            if(disabledScan!==keyNow){
              disabledScan=keyNow;
              void installedPackages().then(packs=>{
                if(scanKey!==keyNow)return;
                const loaded=new Set(heavenForeignSnapshot(tt,game,storage).map(x=>x.id));
                scanRows=heavenDisabledCandidates(packs,heavenModSettings(storage),loaded);
              }).catch(()=>{}).finally(()=>{
                if(disabledScan===keyNow)disabledScan=null;
                if(scanKey===keyNow){scanReady=true;queue();}
              });
            }
            return;
          }
          presentation=heavenDisabledPresentation(evidence,scanRows);
        }
        const d=showHeavenPronouncement(presentation.name,presentation.why,presentation.kind);
        let disposed=false, warningOpen=true, wait, cut, ink;
        const closeWarning=()=>{if(warningOpen){warningOpen=false;d.close();}};
        const phase={close(){
          if(disposed)return;
          disposed=true;clearTimeout(wait);closeWarning();cut?.close();ink?.hide();
        }};
        scene=phase;
        game.flushSave?.();
        const valid=()=>{
          const r=tt.state().run;
          const current=heavenScheduled(r,dataFor(r).thienPhatMods?.confirmedV2);
          return scene===phase&&!r?.ketThuc&&ascIdentity(r)===key&&current?.id===p.id&&
            current.start===p.start&&heavenDue(r,current);
        };
        const finish=()=>{
          if(!valid()){if(scene===phase){dismiss();queue();}return;}
          if(tt.state().saveLock||game.locked){wait=setTimeout(finish,200);return;}
          verdict=true;
          try{game.modAction(MOD,ID,p.id);}finally{verdict=false;dismiss();}
          const dead=tt.state().run;
          if(ascIdentity(dead)===key&&dead?.ketThuc&&p.name){
            const rows=heavenForeignSnapshot(tt,game,storage).filter(x=>x.id===p.id);
            const off=heavenTurnOff(storage,rows);
            if(rows.some(x=>x.loaded&&off.has(x.id)))reloadClean(dead);
          }
        };
        const intoInk=()=>{
          if(!valid()){if(scene===phase){dismiss();queue();}return;}
          ink=inkTransition();ink.show("Thiên Đạo giáng phạt",false,true);
          cut?.close();cut=null;
          const delay=inkDelay();
          if(delay)wait=setTimeout(finish,delay);else finish();
        };
        wait=setTimeout(()=>{
          if(!valid()){if(scene===phase){dismiss();queue();}return;}
          closeWarning();
          intoInk();
        },5900);
      }
      function queue(){if(!scheduling){scheduling=true;queueMicrotask(check);}}
      tt.subscribe(queue);
      globalThis.addEventListener?.("storage",event=>{if(event.key===HEAVEN_MOD_SETTINGS)queue();});
      globalThis.document?.addEventListener?.("click",event=>{
        if(event.target?.closest?.('.mod-dong button[role="switch"]'))setTimeout(queue,0);
      },true);
      globalThis.setInterval?.(queue,250);
      queue();
    };
  }

  const ESCORTS={lieu:"Liễu Thần",eye:"Thiên Đạo",sect:"Tiền bối tông môn"};
  const arrivalSide=run=>activeBone(run)??(Object.hasOwn(ESCORTS,dataFor(run).skyEscort)?"tien":cultivationSide(run.nhanVat));
  function skyHash(s){
    let x=2166136261;
    for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);
    x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  function skyClaims(n,full,big,leader,mood,sealedEye=false){
    if(n.tieuCanhGioi<3)return [];
    const holy=n.theChat==="the_chat.hoang_co", eye=sealedEye||count(n.tuiDo?.[HEAVEN_GIFT])>0;
    return [...(holy?[["lieu",.001]]:[]),...(eye&&full?[["eye",.01]]:[]),
      ...(!holy&&!eye&&full&&big&&leader&&["normal","excited","invincible","fervor"].includes(mood)?[["sect",.0001]]:[])];
  }
  const RUMOR_NEWS=[
    ["hermit","Dấu vết truyền thừa",1500000],["sky","Lời đồn về con đường lên trời",2000000],
    ["void","Tin về ma khí dị thường",2500000],["hong","Dị vật từ thuở khai thiên",3000000]
  ];
  const rumorMoney=n=>n<1000?new Intl.NumberFormat("vi-VN").format(n):n<1000000?new Intl.NumberFormat("vi-VN",{maximumFractionDigits:3}).format(n/1000)+"k":new Intl.NumberFormat("vi-VN",{maximumFractionDigits:6}).format(n/1000000)+"M";
  function rumorMarketPrice(tt,ctx,id){
    const row=ctx?.content?.items?.get(id);
    if(!Number.isFinite(row?.gia)||row.gia<=0)return null;
    const market=coreWith(tt,"giaMua");
    if(!market)return null;
    let base;
    try{base=market.giaMua({...ctx,noi:ctx.run.viTri},id);}catch(_){return null;}
    return Number.isSafeInteger(base)&&base>0&&base<=Math.floor(Number.MAX_SAFE_INTEGER/100)?base*100:null;
  }
  const rumorBaseFee=kind=>RUMOR_NEWS.find(x=>x[0]===kind)?.[2]??1000000;
  function rumorLand(w,id){
    const p=w?.hasSlot?.(id)&&w.slot(id);
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return "";
    const [x,y,wi,h]=w.geoV22?.box??[0,0,1920,1080],dx=(p.x-x)/wi,dy=(p.y-y)/h;
    const east=dx<.41?"tây":dx>.59?"đông":"",north=dy<.41?"bắc":dy>.59?"nam":"";
    return north&&east?"ở phía "+east+" "+north:north||east?"ở phía "+(north||east):"đâu đó sâu trong đất liền";
  }
  function rumorTown(w,id){
    if(Object.values(ASC_ANCHOR).includes(id)&&isUpperMap(w?.id))return true;
    const s=w?.hasSlot?.(id)&&w.slot(id);
    if(!s||s.ngoaiHai)return false;
    const d=w.diaDanh?.(id)??w.info?.(id)?.diaDanh;
    return ["kinh_do","thanh","tran","thon","phuong_thi"].includes(d?.loai)||
      (/hoàng thành|thị trấn|phường thị|thôn|chợ/u.test(normalize(d?.ten))&&!/phế|tàn/u.test(normalize(d?.ten)));
  }
  function installVktRumorBroker(tt,mod){
    const EV="ev."+MOD+"_ke_dua_tin_co_duyen", CHECK=MOD+"_duyen_tin_co_hang", BUY=MOD+"_mua_tin_co_duyen";
    const providers=new Map(), fx=tt.core["kernel/effects"]?.applyEffects;
    const mark=(r,kind)=>dataFor(r).rumorNews?.[kind];
    function quote(r,w,kind,ctx){
      if(!r||r.ketThuc||r.tran||r.longAction||r.realmTrip||r.banDo!==w?.id||!rumorTown(w,r.viTri))return null;
      const source=providers.get(kind), c=ctx??(tt.game?.env?.content?{run:r,world:w,content:tt.game.env.content}:null), q=source?.quote(r,w,c);
      if(!q?.key||mark(r,kind)?.key===q.key)return null;
      return {...q,price:rumorMarketPrice(tt,c,q.itemId)??rumorBaseFee(kind)};
    }
    function buy(ctx,kind,h){
      const {run:r,world:w}=ctx,q=quote(r,w,kind,ctx);
      if(!q||r.active&&!r.active.done&&r.active.id!==EV)return "khong_tick";
      const n=r.nhanVat,source=providers.get(kind),hint=source?.hint(r,w,q);
      if(typeof hint!=="string"||!hint)return "khong_tick";
      if(!Number.isFinite(n?.linhThach)||n.linhThach<q.price){
        fx?.([{log:"Kẻ Đưa Tin: «Chưa đủ "+rumorMoney(q.price)+" linh thạch.»"}],ctx);return "khong_tick";
      }
      const d=h.data()??{},entry={key:q.key,text:hint,year:r.nam};
      const extra=source?.state?.(r,w,q,d,entry)??{};
      h.setData({...d,...extra,rumorNews:{...d.rumorNews,[kind]:entry}});
      n.linhThach-=q.price;
      fx?.([{log:"Kẻ Đưa Tin: «"+hint+"»"}],ctx);
      return "khong_tick";
    }
    mod.addCondition(CHECK,(arg,ctx)=>{
      if(arg==="any")return RUMOR_NEWS.some(([k])=>quote(ctx.run,ctx.world,k,ctx));
      return !!quote(ctx.run,ctx.world,arg,ctx);
    });
    mod.addEffect(BUY,(kind,ctx,_x,h)=>buy(ctx,kind,h));
    mod.addContent({"encounters/vkt_ke_dua_tin.yaml":[{
      id:EV,kind:"su_kien",weight:0,ten:"Kẻ Đưa Tin",requires:{[CHECK]:"any"},
      text:"Người dưới mái hiên khép quạt: «Ta bán lời đồn, không bán địa đồ. Tin đúng lúc thì quý, nghe xong có gặp được không là phần cơ duyên của ngươi.»",
      choices:[...RUMOR_NEWS.map(([k,label])=>({text:label,hidden:true,requires:{[CHECK]:k},effects:[{[BUY]:k}]})),{text:"Rời đi",effects:[]}]
    }]});
    mod.modify("placeActivities",({slot,value})=>{
      if(tt.phase!=="ready")return value;
      const r=tt.state().run,w=tt.game?.env?.world;
      return slot===r?.viTri&&!value.some(x=>x.id===EV)&&RUMOR_NEWS.some(([kind])=>quote(r,w,kind))?
        [...value,{id:EV,kind:"tien_ich",group:"khac"}]:value;
    });
    return {register(kind,source){providers.set(kind,source);},quote,buy,mark};
  }
  const NATIVE_PAID_RUMORS=[
    ["dong_phu",1500000,"Có người qua rặng đá cũ, nghe gió luồn ra từ nơi đáng lẽ kín bưng."],
    ["linh_duoc",1000000,"Lá rụng còn thơm. Nếu gặp dòng nước quanh sườn rậm, chịu khó nhìn dưới bóng cây."],
    ["khe_uoc",1250000,"Kẻ trốn nợ từng tìm bóng cây già để nghỉ. Thứ hắn giấu có lẽ không theo hắn xuống mồ."],
    ["dai_yeu",2500000,"Chỗ đá gãy có lúc chim thú im tiếng. Có vết thương lớn vẫn chưa khép hẳn."],
    ["que_mieu",1750000,"Quẻ nói rễ già ôm vật lạnh, nhưng không bảo là rễ nào."],
    ["xac_bang",2250000,"Ở dải gió lạnh có khe đá giữ được dấu chân rất lâu. Đừng tưởng mọi thứ dưới băng đều đã chết."]
  ];
  function installNativePaidRumors(tt,mod){
    const TAKE=MOD+"_mua_loi_don_xua",ALLOW=MOD+"_du_loi_don_xua", fx=tt.core["kernel/effects"]?.applyEffects;
    const native=coreWith(tt,"chainList")?.__modPrivate, slots=coreWith(tt,"spawnNode");
    if(typeof native?.openStep!=="function"||typeof native?.slotCuaBuoc!=="function"||typeof slots?.spawnNode!=="function")return;
    const jobs=new Map(), patch={}, docs=[],resolve=coreWith(tt,"resolveVars")?.resolveVars;
    const keys={dong_phu:"bao",linh_duoc:"linh_duoc",khe_uoc:"bao",que_mieu:"qua",xac_bang:"bao"};
    function allow(q,r){
      return q&&!dataFor(r).nativeRumorNews?.[q.key]&&!r.chains?.[q.newChain]&&!r.chains?.[q.originalId];
    }
    function offer(ctx,q){
      const {run:r,world:w}=ctx;
      if(!allow(q,r)||!ctx.content.chains.has(q.newChain))return null;
      const choiceSeed=[r.seed,r.viTri,q.key,Math.floor(r.nam)].join("|");
      let target,itemId;
      try{
        target=native.slotCuaBuoc({...ctx,rngFor:()=>({pick:list=>list[Math.floor(skyHash(choiceSeed)*list.length)]})},q.step,{slot:r.viTri});
        if(!target||target===r.viTri||!w.hasSlot(target)||w.slot(target)?.ngoaiHai||r.nodes?.[target]?.encounter)return null;
        if(q.reward){
          if(!resolve)return null;
          itemId=resolve(ctx,{...q.target,id:q.fin,vars:{[q.reward]:q.target.vars[q.reward]}},target,{},Math.floor(r.nam))?.[q.reward];
          if(!itemId)return null;
        }
      }catch(_){return null;}
      return {target,itemId,price:rumorMarketPrice(tt,ctx,itemId)??q.price};
    }
    function rewire(x,old,next){
      if(Array.isArray(x))return x.map(v=>rewire(v,old,next));
      if(x&&typeof x==="object")return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,rewire(v,old,next)]));
      return x===old?next:x;
    }
    for(const [key,price,words] of NATIVE_PAID_RUMORS){
      const offerId="ev.mua_tin_"+key,originalId="chain.mua_tin_"+key,newChain="chain."+MOD+"_loi_don_"+key;
      const offer=mod.original(offerId),chain=mod.original(originalId);
      const step=chain&&Object.values(chain.steps??{}).find(s=>String(s.encounter??"").endsWith("_toi"));
      const target=step&&mod.original(step.encounter);
      if(!offer||!chain||!step||!target)continue;
      const fin="ev."+MOD+"_loi_don_"+key+"_toi";
      const {requires:discard,...clean}=step;
      docs.push({...rewire(target,originalId,newChain),id:fin},
        {...chain,id:newChain,steps:{"1":{...clean,encounter:fin,tai:"truoc",tre_nam:[.05,.05]}}});
      jobs.set(key,{key,price,words,offerId,originalId,newChain,step,fin,target,reward:keys[key]});
      patch[offerId]={
        text:"Kẻ bán tin chỉ nhận linh thạch. Lời đồn chỉ ám chỉ một vùng, không chỉ tên nơi chốn và không có địa đồ kèm theo.",
        choices:[{text:"Nghe lời đồn",hidden:true,requires:{[ALLOW]:key},effects:[{[TAKE]:key}]},{text:"Không mua",effects:[]}]
      };
    }
    // Allow already-started old quests to finish using their unchanged chain.
    mod.addContent({"encounters/vkt_loi_don_co.yaml":docs});
    mod.patchContent(patch);
    mod.addCondition(ALLOW,(key,ctx)=>!!offer(ctx,jobs.get(key)));
    mod.addEffect(TAKE,(key,ctx,_effect,h)=>{
      const q=jobs.get(key),r=ctx.run,n=r.nhanVat,d=h.data()??{};
      if(!q||r.active?.id!==q.offerId||d.nativeRumorNews?.[key])return;
      const available=offer(ctx,q);
      if(!available){fx?.([{log:"Kẻ bán tin lắc đầu: «Cơ duyên chưa lộ, ta không lấy tiền.»"}],ctx);return;}
      const {target,itemId,price}=available;
      if(!Number.isFinite(n.linhThach)||n.linhThach<price){fx?.([{log:"Chưa đủ "+rumorMoney(price)+" linh thạch."}],ctx);return;}
      native.openStep(ctx,q.newChain,"1");
      const ongoing=r.chains?.[q.newChain];if(!ongoing)return;
      ongoing.slot=target;
      if(itemId)ongoing.vars={...ongoing.vars,[q.reward]:itemId};
      const ok=slots.spawnNode(ctx,target,q.fin,ongoing.vars?{vars:ongoing.vars}:void 0);
      if(!ok){delete r.chains[q.newChain];fx?.([{log:"Kẻ bán tin lắc đầu: «Cơ duyên đã đổi. Ta không lấy tiền.»"}],ctx);return;}
      ongoing.daSinh=true;
      const region=rumorLand(ctx.world,target);
      const text=q.words+(region?" Chỉ nghe nói "+region+".":" Ta không rõ hơn.");
      h.setData({...d,nativeRumorNews:{...d.nativeRumorNews,[key]:{text,year:r.nam}}});
      n.linhThach-=price;
      fx?.([{log:"Kẻ Đưa Tin: «"+text+"»"}],ctx);
    });
    return (ctx,ev)=>{const q=[...jobs.values()].find(q=>q.offerId===ev);return q&&offer(ctx,q);};
  }

  function rumorGreeting(run,realms,lifeMax){
    const n=run?.nhanVat,rank=n?.canhGioi,stage=n?.tieuCanhGioi,age=n?.tuoi;
    if(!n||run.ketThuc||!Number.isInteger(rank)||!Number.isInteger(stage))return "";
    const qi=rank===1&&typeof realms?.tuViCan==="function"?luyenKhiLayer(n,realms):null;
    const maxStage=Number.isInteger(realms?.TIEU_MAX)?realms.TIEU_MAX:3;
    const complete=rank>0&&(qi?qi.level>=9:stage>=maxStage);
    const left=lifeMax-age,near=Math.min(20,Math.max(5,lifeMax*.1));
    if(!complete&&Number.isFinite(lifeMax)&&Number.isFinite(age)&&left>0&&left<=near)
      return "Đạo hữu, có vẻ thọ nguyên của ngươi sắp cạn mà cảnh giới còn chưa viên mãn. Ta biết thứ ngươi cần ở đâu.";
    if(Number(n.thuongThe)>=2)
      return "Đạo hữu, vết thương còn chưa khép. Nếu vẫn muốn đi tìm cơ duyên, nghe ta nói hết rồi hãy quyết.";
    if(rank>0&&typeof realms?.tuViCan==="function"){
      const target=realms.tuViCan(rank,stage);
      if(Number.isFinite(target)&&target>0&&Number(n.tuVi)>=target*.9)
        return "Khí tức của ngươi đã chạm cửa ải. Có một dấu vết ta nghe được, biết đâu hợp với thứ ngươi đang thiếu.";
    }
    if(Number(n.chiSo?.tam_ma)>=50)
      return "Tâm ngươi chưa yên. Lời ta sắp nói là một đầu mối, đừng để nó thành thêm một chấp niệm.";
    if(Number(n.chiSo?.ngo_tinh)>=45)
      return "Đạo hữu nghe một câu mà hiểu được hai ý. Vậy ta chỉ kể phần mắt ta thấy, phần còn lại ngươi tự ngẫm.";
    return "";
  }
  function installRumorDialogue(tt,realms,broker,nativeQuote){
    const seller="ev."+MOD+"_ke_dua_tin_co_duyen";
    const old=new Set(NATIVE_PAID_RUMORS.map(([key])=>"ev.mua_tin_"+key));
    const life=coreWith(tt,"thoNguyenToiDa")?.thoNguyenToiDa;
    return ()=>{
      const game=tt.game,view=game?.encounterView;
      if(typeof view!=="function")return;
      game.encounterView=function(...args){
        const out=view.apply(this,args);
        if(!out||out.done||out.waiting||typeof out.text!=="string"||
          !(out.id===seller||old.has(out.id)))return out;
        const quotes=game.read?.(ctx=>out.id===seller?
          new Map(RUMOR_NEWS.map(([k,label])=>[label,broker?.quote(ctx.run,ctx.world,k,ctx)])):
          new Map([["Nghe lời đồn",nativeQuote?.(ctx,out.id)]]));
        const choices=out.choices?.map(x=>{
          const q=x.available&&quotes?.get(x.text);
          return q?{...x,text:x.text+" · "+rumorMoney(q.price)+" linh thạch"}:x;
        });
        if(!choices?.some(x=>x.available&&/linh thạch/u.test(x.text)))return out;
        const r=tt.state().run,n=r?.nhanVat;
        let max;
        // The game's lifespan calculation includes realm, buffs, and lifespan already lost.
        if(n&&typeof life==="function")try{max=life(n);}catch(_){}
        const greeting=rumorGreeting(r,realms,max);
        return {...out,choices,text:greeting?"Kẻ Đưa Tin hạ giọng: «"+greeting+"»\n\n"+out.text:out.text};
      };
    };
  }

  const SECRET_PILL="item."+MOD+"_dan_bi_an",
    SECRET_HINT="Cảm nhận được có thứ gì đó…",
    SECRET_AROMAS=["boi_nguyen_dan","cai_menh_dan","dich_cot_dan","hoan_nguyen_dan","duong_khi_dan","bang_phach_dan","hoa_anh_dan","dinh_than_dan"];
  const SECRET_ROOTS=["linh_can.thien","linh_can.bien_di","linh_can.ngu_hanh"];
  const SECRET_BODIES=["bach_thao","thiet_cot","kiem_cot","hoang_co","cuu_am","am_hon","huyen_vu","liet_duong","van_doc","cuu_u"].map(x=>"the_chat."+x);
  const SECRET_RATE=.75;
  const SECRET_MIN_SENSE=20, SECRET_MIN_FORTUNE=20;
  const vktRenounceRealmOK=r=>Number(r?.nhanVat?.canhGioi)>=1;
  const vktRenounceNeedsQi="Phải vào Luyện Khí mới được tán công.";
  const pillArtFor=r=>{
    const seed=r?.seed??"";
    return SECRET_AROMAS[(Math.floor(skyHash(seed+"|dan-an-icon")*SECRET_AROMAS.length)+
      Math.max(0,Math.floor(Number(r?.kiep)||0)))%SECRET_AROMAS.length];
  };
  function chooseSecretQuality(r,content){
    const n=r.nhanVat, seed=ascIdentity(r)+"|dan-an-pham-chat";
    const bodies=[...SECRET_BODIES,BODY_TIEN,BODY_MA].filter(id=>content.theChat.has(id));
    const roots=SECRET_ROOTS.filter(id=>content.linhCan.has(id));
    const choose=(all,now,key,fallback)=>{
      const other=all.filter(id=>id!==now);
      if(skyHash(seed+"|"+key+"-rare")>=SECRET_RATE||!other.length)return all.includes(now)?now:fallback;
      return other[Math.floor(skyHash(seed+"|"+key)*other.length)];
    };
    return {
      body:choose(bodies,n.theChat,"than",content.theChat.has(BODY_PHAM)?BODY_PHAM:n.theChat),
      root:choose(roots,"linh_can."+n.linhCan.pham,"can",content.linhCan.has("linh_can.song")?"linh_can.song":"linh_can."+n.linhCan.pham)
    };
  }
  function installSecretPill(tt,mod){
    const PRIME=MOD+"_an_dan", PICK=MOD+"_nhat_dan_bi_an", USE=MOD+"_dung_dan_bi_an";
    const EV="ev."+PICK, KEY="hiddenPillV1", Grade={label:"???",color:"#655447"};
    const roots=coreWith(tt,"rollElements"),stats=coreWith(tt,"effectiveStat");
    const fx=tt.core["kernel/effects"], danger=tt.core["encounter/do_hiem"];
    const state=r=>dataFor(r)[KEY],known=(r,w)=>{
      const d=state(r);
      return d?.life===ascIdentity(r)&&d?.world===w?.id?d:null;
    };
    const inMortalPillWorld=(r,w)=>!!r&&!!w?.id&&!r.ketThuc&&r.banDo===w.id&&!isUpperMap(w.id);
    function stat(n,k,c){
      try{const q=stats?.effectiveStat?.(n,k,c);if(Number.isFinite(q))return q;}catch(_){}
      return Number(n?.chiSo?.[k])||0;
    }
    const feels=(r,c)=>stat(r.nhanVat,"than_thuc",c)>=SECRET_MIN_SENSE&&
      stat(r.nhanVat,"khi_van",c)>=SECRET_MIN_FORTUNE;
    const at=(r,w,c,slot)=>{
      const d=known(r,w);
      return inMortalPillWorld(r,w)&&d?.slot===slot&&!d.picked&&feels(r,c);
    };
    const unseen=(r,w,slot)=>{
      if(r.viTri===slot||r.daKhamPha?.includes(slot))return false;
      const p=w.slot(slot);
      return !(r.vungDaMo??[]).some(([x,y,radius])=>(p.x-x)**2+(p.y-y)**2<=radius*radius);
    };
    function hide(r,w){
      const start=r.xuatPhat??r.viTri;
      const list=[];
      for(const p of w.slots??[]){
        if(p.an||p.ngoaiHai||p.id===start||p.haven||w.haven?.(p.id)||w.seaPoint?.(p.id))continue;
        const i=w.info(p.id), biomes=[p.dia_hinh,i?.diaHinh,i?.diaDanh?.loai].flat();
        const tier=Number(i?.capNen??p.cap_nen);
        if(!biomes.includes("tu_dia")&&!(Number.isFinite(tier)&&danger?.mucHiem?.(tier)?.id==="tu_dia"))continue;
        const d=w.distance(start,p.id);
        list.push({p,tier,distance:d});
      }
      const remote=list.filter(({distance})=>distance>=110);
      const pool=(remote.length?remote:list).sort((a,b)=>b.tier-a.tier||a.p.id.localeCompare(b.p.id));
      if(!pool.length)return "";
      const deep=pool.filter(q=>q.tier>=Math.max(1.51,pool[0].tier-.55));
      const usable=deep.length?deep:pool;
      return usable[Math.floor(skyHash(ascIdentity(r)+"|"+w.id+"|dan-an-diem")*usable.length)].p.id;
    }
    mod.addContent({
      "items/dan_bi_an.yaml":[{id:SECRET_PILL,ten:"???",loai:"dan_duoc",pham_cap:4,gia:0,
        tag:["chi_khai_bao","rieng_bi_canh"],mo_ta:"???",goi_y:"???",dung:[{[USE]:true}]}],
      "encounters/dau_hieu_tu_dia.yaml":[{
        id:EV,kind:"su_kien",tien_ich:true,weight:0,ten:SECRET_HINT,text:"Dưới lớp đất lạnh có một viên đan. Không có tên hay dấu hiệu nào để nhận ra dược tính.",
        requires:{[PICK]:true},choices:[{text:"Nhặt viên đan",effects:[{[PICK]:true}]},{text:"Rời đi",effects:[]}]
      }]
    });
    mod.modify("itemTooltip",({item,value})=>item===SECRET_PILL?["???"]:value);
    mod.modify("itemCard",({item,value})=>item===SECRET_PILL?{...value,rows:[["???","???"]],extra:[],capLine:"???",pham:Grade}:value);
    mod.modify("itemTile",({item,value})=>item===SECRET_PILL?{...value,pham:null,color:Grade.color}:value);
    mod.modify("itemUseBlock",({id,value})=>{
      if(id!==SECRET_PILL||tt.phase!=="ready")return value;
      const r=tt.state().run,d=state(r);
      return r?.tran?"Không thể dùng trong giao chiến.":d?.life===ascIdentity(r)&&d.picked&&!d.used?value:"Không thể dùng viên đan này.";
    });
    try{mod.patch("hud/art/assets","itemIcon",orig=>function(id,...args){
      if(id===SECRET_PILL){const chosen=pillArtFor(tt.phase==="ready"?tt.state().run:null);
        return orig.call(this,"item."+chosen,...args)??"/img/vat/dan_duoc/"+chosen+".webp";}
      return orig.call(this,id,...args);
    });}catch(e){mod.log("Đan bí ẩn: ảnh theo kiếp chưa tương thích.");}
    mod.addAction(PRIME,(ctx,_v,h)=>{
      const r=ctx.run,w=ctx.world;
      if(!inMortalPillWorld(r,w)||known(r,w)||ctx.readOnly)return "khong_tick";
      const slot=hide(r,w);
      h.setData({...h.data(),[KEY]:{life:ascIdentity(r),world:w.id,slot,picked:false,used:false}});
      return "khong_tick";
    });
    mod.addCondition(PICK,(_v,ctx)=>at(ctx.run,ctx.world,ctx.content,ctx.run?.viTri));
    mod.addEffect(PICK,(_v,ctx,_e,h)=>{
      const r=ctx.run,d=known(r,ctx.world),n=r.nhanVat;
      if(!at(r,ctx.world,ctx.content,r.viTri)||!d||ctx.readOnly||ctx.enc?.id!==EV||typeof fx?.applyEffects!=="function")return;
      const before=count(n.tuiDo?.[SECRET_PILL])+count(n.choCat?.[SECRET_PILL]);
      if(before>0)return;
      fx.applyEffects([{add_item:SECRET_PILL}],ctx);
      if(count(n.tuiDo?.[SECRET_PILL])+count(n.choCat?.[SECRET_PILL])===1)
        h.setData({...h.data(),[KEY]:{...d,picked:true}});
    });
    mod.addEffect(USE,(_v,ctx,_e,h)=>{
      const r=ctx.run,d=state(r),n=r?.nhanVat,c=ctx.content;
      const item=fx?.__modPrivate?.activeItem?.item;
      if(!n||!d||d.life!==ascIdentity(r)||!d.picked||d.used||r.tran||r.ketThuc||ctx.readOnly||
        (item?item.id!==SECRET_PILL:count(n.tuiDo?.[SECRET_PILL])!==0))return;
      const {body,root}=chooseSecretQuality(r,c),def=c.linhCan.get(root);
      if(!def||!c.theChat.has(body)||typeof roots?.rollElements!=="function")throw Error("Đan bí ẩn: không tìm thấy dữ liệu tư chất.");
      const rng=ctx.rngFor(MOD+"|dan-an-linh-can");
      const rootChange="linh_can."+n.linhCan.pham!==root;
      const next=rootChange?roots.rollElements(rng,def):n.linhCan;
      n.theChat=body;n.linhCan=next;
      h.setData({...h.data(),[KEY]:{...d,used:true}});
      fx?.applyEffects?.([{log:"Dược lực tan vào kinh mạch. Thể chất: "+c.theChat.get(body).ten+" · Linh căn: "+def.ten+"."}],ctx);
    });
    mod.modify("placeActivities",({slot,value})=>{
      if(tt.phase!=="ready"||!tt.game)return value;
      const r=tt.state().run,{world:w,content:c}=tt.game.env;
      return slot===r?.viTri&&at(r,w,c,slot)&&!value.some(x=>x.id===EV)?
        [...value,{id:EV,kind:"tien_ich",group:"khac"}]:value;
    });
    mod.modify("mapTooltip",({slot,value})=>{
      if(tt.phase!=="ready"||!tt.game)return value;
      const r=tt.state().run,{world:w,content:c}=tt.game.env;
      return at(r,w,c,slot)&&!unseen(r,w,slot)?[...value,SECRET_HINT]:value;
    });
    return ()=>{
      let queued=false;
      const check=()=>{
        if(queued)return;queued=true;
        queueMicrotask(()=>{
          queued=false;
          const s=tt.state(),g=tt.game,w=g.env.world,r=s.run;
          if(inMortalPillWorld(r,w)&&!known(r,w)&&!s.saveLock&&!g.locked&&!r.tran)
            g.modAction(MOD,PRIME);
        });
      };
      document.addEventListener("vkt-royal-territory-ready",check);
      tt.subscribe(check);check();
    };
  }

  const VKT_HOSPICE_TRAVEL_CAP=6/12;
  const VKT_HOSPICE_NO_TRAVEL="Đang trọng thương (hấp hối), không thể đi chuyến dài hơn 6 tháng. Hãy dưỡng thương hoặc chọn điểm gần hơn.";
  function vktBeastInjuryTier(player,opponents){
    if(!Number.isFinite(player?.canhGioi)||!Array.isArray(opponents)||!opponents.length||
      opponents.some(row=>!row||row.loai!=="yeu_thu"||!Number.isFinite(row.canh_gioi)))return null;
    const gap=Math.max(...opponents.map(row=>row.canh_gioi))-player.canhGioi;
    return gap<=-2?0:gap<=0?1:3;
  }
  function vktLongTravelWhileWounded(r,years){
    return (r?.nhanVat?.thuongThe??0)>=3&&Number.isFinite(years)&&years>VKT_HOSPICE_TRAVEL_CAP+1e-8;
  }
  function installInjuryAndTravel(tt,mod){
    const travel=tt.core["world/travel"], npc=tt.core["character/npc"], fx=tt.core["kernel/effects"];
    const inMotion=new WeakMap();
    let spareRealmDeath=0;
    const patch=(path,name,wrap)=>{
      try{mod.patch(path,name,wrap);return true;}catch(e){mod.log("Thương thế: "+name+" chưa tương thích ("+e.message+").");return false;}
    };
    function withTravel(ctx,callback){
      const r=ctx?.run;
      if(!r)return callback();
      const depth=inMotion.get(r)??0;
      inMotion.set(r,depth+1);
      try{return callback();}finally{if(depth)inMotion.set(r,depth);else inMotion.delete(r);}
    }
    patch("core/kernel/time","duongThuong",orig=>function(ctx,...args){
      if(inMotion.has(ctx?.run))return;
      return orig.call(this,ctx,...args);
    });
    patch("core/kernel/time","giaiThuongThe",orig=>function(n,...args){
      const text=orig.call(this,n,...args);
      return n?.thuongThe>=3&&typeof text==="string"?
        "Hấp hối: chỉ còn 1 khí huyết khi vào trận. "+VKT_HOSPICE_NO_TRAVEL+" Đi đường không hồi thương. "+text:text;
    });
    patch("core/combat/sheet","playerSheet",orig=>function(n,...args){
      const stats=orig.call(this,n,...args);
      return n?.thuongThe>=3&&stats?{...stats,hpOnEntry:1}:stats;
    });
    const canSpare=patch("core/combat/result","deathByRealmGap",orig=>function(...args){
      return spareRealmDeath>0?false:orig.apply(this,args);
    });
    patch("core/combat/combat","finishCombat",orig=>function(ctx,req,outcome,...args){
      const r=ctx?.run,n=r?.nhanVat;
      if(vktGuaranteedSmallBattle(ctx,req))return orig.call(this,ctx,req,outcome,...args);
      if(!n||ctx.readOnly||!req?.enemyId||!outcome||req.coLuat||req.tower||r.tran?.pvp||r.tran?.devTest||
        Number(n.thuongThe)>0||outcome.boChay||outcome.enemyFled)return orig.call(this,ctx,req,outcome,...args);
      const opponent=id=>npc?.timDich?.(ctx,id)??ctx.content?.enemies?.get(id);
      const all=[opponent(req.enemyId),...(req.kem??[]).map(x=>opponent(x.enemyId))];
      const grade=vktBeastInjuryTier(n,all);
      if(grade===null||outcome.tuTran&&(req.batBuoc||req.tuChien))return orig.call(this,ctx,req,outcome,...args);
      // Ordinary monster losses at full health follow the injury result. A
      // forced fight or later encounter while wounded retains native lethality.
      const spare=canSpare&&!req.batBuoc&&!req.tuChien&&!outcome.thang;
      const resolved={...outcome,thuongThe:grade,woundHealYears:0,...spare?{tuTran:false}:{}};
      if(spare)spareRealmDeath++;
      try{
        const result=orig.call(this,ctx,req,resolved,...args);
        if(!r.ketThuc&&grade>0){
          if(n.thuongThe===grade)delete n.lanhThuong;
          fx?.applyEffects?.([{log:grade===3?
            "Trọng thương sau trận: ngươi đang hấp hối, chỉ còn 1 khí huyết. Hãy dưỡng thương trước khi đi xa.":
            "Ngươi bị thương nhẹ sau trận."}],ctx);
        }
        return result;
      }finally{if(spare)spareRealmDeath--;}
    });
    patch("core/world/travel","travelTo",orig=>function(ctx,to,...args){
      if(ctx?.run&&to!==ctx.run.viTri&&ctx.run.nhanVat?.thuongThe>=3&&ctx.world?.hasSlot?.(to)&&
         vktLongTravelWhileWounded(ctx.run,travel?.travelYears?.(ctx,to))){
        const notify=tt.core["kernel/context"]?.baoNguoiChoi??coreWith(tt,"baoNguoiChoi")?.baoNguoiChoi;
        if(typeof notify==="function")notify(ctx,VKT_HOSPICE_NO_TRAVEL);
        else ctx.run.thongBao=VKT_HOSPICE_NO_TRAVEL;
        return "khong_tick";
      }
      return withTravel(ctx,()=>orig.call(this,ctx,to,...args));
    });
    // Native transmission lasts 0.05 year (less than one month); it still
    // counts as movement and does not advance wound recovery.
    patch("core/world/teleport","teleportTo",orig=>function(ctx,...args){
      return withTravel(ctx,()=>orig.call(this,ctx,...args));
    });
    mod.modify("travelBlock",({from,to,kind,value})=>{
      if(typeof value==="string"||kind!=="walk"||tt.phase!=="ready"||!tt.game)return value;
      const r=tt.state().run,env=tt.game.env;
      if(!r||r.ketThuc||r.nhanVat?.thuongThe<3||r.viTri!==from||!env?.world?.hasSlot?.(to))return value;
      try{
        return vktLongTravelWhileWounded(r,travel?.travelYears?.({...env,run:r,readOnly:true},to))?VKT_HOSPICE_NO_TRAVEL:value;
      }catch(_){return value;}
    });
  }

  const VKT_STORY_PREFIX="vkt_hoan_canh_";
  const VKT_STORY_SKIP=new Set(["ev.cong_pha_hoang_thanh","ev.cong_pha_phu_de","ev."+MOD+"_dan_khi_mien_phi"]);
  const VKT_STORY_EXIT=/^(?:bỏ chạy|rời (?:đi|khỏi|chỗ này|nơi này)|từ chối|không nhận|không tham gia|không can dự|để sau|đi tiếp|bỏ qua|lui về|quay về|rút lui|bỏ đi|chạy trốn)(?:$|[\s,.!])/iu;
  const VKT_STORY_NATIVE=new Map();
  const vktGo=goto_scene=>({goto_scene}),vktLog=log=>({log});
  const vktStoryChoice=(text,...effects)=>({text,effects});
  function legacyStoryTurn(row,requested){
    if(!row?.choices?.length||!["su_kien","chien_dau"].includes(row.kind)||VKT_STORY_SKIP.has(row.id))return null;
    const utility=/^ev[.](?:tk_nhan_canh_mo|cong_pha_|dao_boi_di_tich|hang_|van_thi_quat|san_yeu(?:_thu)?$|diet_sao_huyet|phe_tich_hoang_vu|giu_|xuat_chinh|ho_quoc_|hoang_thanh_vua|thach_dau|vuong_dinh_linh_viec|vt_|canh_|trieu_)/u.test(row.id);
    if(row.cua_hang||row.thu_mua||row.tien_ich&&!row.thuoc&&!row.nhiem_vu&&!utility.test(row.id)||
       row.choices.some(c=>typeof c?.text!=="string"))return null;
    const scenes=row.scenes??{},depths=new Map([["",0]]);
    const opts=key=>key?scenes[key]?.choices:row.choices;
    const isGo=(e)=>typeof e?.goto_scene==="string"&&e.goto_scene!=="start";
    for(const [key,depth] of depths){
      if(depth>=2)continue;
      for(const c of opts(key)??[]){
        const next=c.effects?.find(e=>isGo(e)&&!e.if&&!e.unless)?.goto_scene;
        if(next&&scenes[next]&&!depths.has(next))depths.set(next,depth+1);
      }
      for(const c of opts(key)??[])for(const prop of ["effects","success","partial","failure"])for(const e of c[prop]??[]){
        const next=e?.goto_scene;
        if(next&&next!=="start"&&scenes[next]&&!depths.has(next))depths.set(next,depth+1);
      }
    }
    let serial=0;
    for(const [key,depth] of depths){
      if(depth>=2)continue;
      for(const [index,c] of (opts(key)??[]).entries()){
        if(c.effects?.some(e=>e&&Object.hasOwn(e,MOD+"_phat_dan_khi"))||/^xin làm tạp dịch(?:\s|$)/iu.test(c.text))continue;
        if(VKT_STORY_EXIT.test(c.text.trim())&&!/[,;]\s*(?:rồi |sau đó )?(?:đi tìm|đi báo|báo tin|gọi|tìm|quay lại|cứu|đánh|bày|mang người)/iu.test(c.text))continue;
        const next=c.effects?.find(e=>isGo(e)&&!e.if&&!e.unless)?.goto_scene;
        if(next&&scenes[next])continue;
        const id=VKT_STORY_PREFIX+serial++;
        if([id,id+"_cuoi",id+"_cuoi_gap"].includes(requested))return {c,index,key};
      }
    }
    return null;
  }
  const VKT_AUTHORED_REPAIRS={
    "ev.qb_tin_don":row=>{
      const [pay,wine,dismiss]=row.choices;
      if(!dismiss?.effects?.length||!wine?.requires||!pay?.requires)return null;
      const routes=["tin_don_mat_giay","tin_don_binh_ruou",null];
      const finish=(choice,text,line)=>({...choice,text,effects:choice.effects.map(e=>
        typeof e.log==="string"?{...e,log:line}:e)});
      const buy=(line)=>finish(pay,"Trả {lt.1} linh thạch để nghe trọn chuyện",line);
      const drink=(line)=>finish(wine,"Rót rượu, hỏi đầu mối trước",line);
      return {routes,patch:{
        choices:[
          {...pay,effects:[vktGo(routes[0])]},
          {...wine,effects:[vktGo(routes[1])]},
          {...dismiss,effects:[vktLog("{doi_tuong} gấp mảnh giấy giấu vào tay áo. Vừa lúc ngươi bước qua cửa, người ấy đã ngồi sang bàn bên; vị khách ở đó trả tiền rồi lật đật đi ngay. Ngươi giữ được linh thạch, nhưng đầu mối đã sang tay người khác.")]}
        ],
        scenes:{
          ...row.scenes,
          [routes[0]]:{
            text:"{doi_tuong} đặt úp một tờ giấy xuống bàn. Một góc giấy dính bùn, trên nếp gấp còn in nửa dấu son. «Ta chép lại từ lời người tận mắt thấy. Ngươi muốn biết chỗ nào và ai có mặt, ta kể cả hai.»",
            choices:[
              buy("{doi_tuong} nhận tiền, lật mặt giấy và kể người nào đã tận mắt thấy chuyện. Ngươi ghi lại những đầu mối trước khi mảnh giấy được thu về."),
              drink("{doi_tuong} nâng chén thay cho nhận tiền. Đến chén thứ hai, người ấy chịu kể đầu mối đầu tiên, nhưng vẫn giấu tên người chứng kiến."),
              vktStoryChoice("Không mua, trả mảnh giấy",vktLog("{doi_tuong} kéo mảnh giấy khỏi tay ngươi rồi sang bàn khác. Ngươi không mất linh thạch, cũng không biết người chứng kiến là ai."))
            ]
          },
          [routes[1]]:{
            text:"Chủ quán vừa đặt vò rượu xuống thì có tiếng chân dừng sau bình phong. {doi_tuong} đẩy chén không về phía ngươi, nói nhỏ: «Ta chỉ kịp kể chỗ bắt đầu. Phần còn lại ngươi phải tự dò.»",
            choices:[
              drink("{doi_tuong} nhấp rượu, ghé tai ngươi nói mấy câu rồi lảng sang chuyện khác. Ngươi có một đầu mối, nhưng phải tự lần phần còn lại."),
              buy("{doi_tuong} kéo ngươi sang bàn trong góc. Sau khi đếm đủ linh thạch, người ấy kể trọn những gì người chứng kiến đã thấy."),
              vktStoryChoice("Không gọi rượu, ra cửa sau",vktLog("Chủ quán thu vò rượu chưa mở. Một người từ sau bình phong bước ra ngồi vào chỗ ngươi vừa bỏ; ngươi rời quán tay không."))
            ]
          },
          tin_don_da_bo_qua:{
            text:"{doi_tuong} đã gấp tờ giấy và chuyển sang ngồi bàn bên. Ngươi không bỏ ra đồng nào, nhưng mối tin ấy không còn chờ ngươi nữa.",
            choices:[vktStoryChoice("Rời quán",vktLog("Tin đồn sang tay người khác."))]
          }
        }
      }};
    },
    "ev.dien_trang_bu_nhin":row=>{
      const [watch,ask,burn,leave]=row.choices;
      if(!leave||!burn?.effects?.length||!watch?.effects?.length)return null;
      const routes=["bu_nhin_trong_dem","bu_nhin_ao_cu","bu_nhin_moi_lua",null];
      const noBurn=burn.effects.filter(e=>!e.log);
      return {routes,patch:{
        choices:[
          {...watch,effects:[...watch.effects.filter(e=>e.time!==undefined),vktGo(routes[0])]},
          {...ask,effects:[...(ask.effects??[]),vktGo(routes[1])]},
          {...burn,effects:[vktGo(routes[2])]},
          {...leave,effects:[vktLog("Ngươi đi thẳng qua bờ ruộng. Sáng hôm sau, chiếc nón lại ở đầu bờ phía tây. Đêm ấy nó đã làm gì, ngươi không còn cách nào biết được.")]}
        ],
        scenes:{
          ...row.scenes,
          [routes[0]]:{
            text:"Nửa đêm, bù nhìn tự nhấc chân khỏi luống rồi dựng lại từng bụi lúa bị gió quật. Đến cuối ruộng nó dừng trước một khóm lúa đổ sát mé mương. Một tay rơm chìa xuống; chiếc nón quay về phía ngươi như đang nhờ giúp.",
            choices:[
              vktStoryChoice("Lội xuống đỡ khóm lúa",{npc_relation:{npc:"{lao}",gia_tri:2}},vktLog("Ngươi đỡ rễ, nó chèn bùn vào gốc. Làm xong, bù nhìn nghiêng nón chào rồi đứng im. Sáng ra, {lao} chỉ hàng lúa còn nguyên, bảo bà nhà mình ngày trước cũng dặm đúng luống này.")),
              vktStoryChoice("Núp lại xem nó tự xoay xở",vktLog("Nó giằng co với khóm lúa đến sáng; nước cuốn mất nửa rễ. Ngươi biết vì sao bù nhìn đổi chỗ, nhưng ở cuối ruộng vẫn trống một khoảnh.")),
              vktStoryChoice("Rời bờ ruộng khi trời còn tối",vktLog("Ngươi lên đường trước canh tư. Sau lưng, tiếng rơm sột soạt vẫn vọng từ bờ mương; ngươi không thấy nó hoàn thành việc gì."))
            ]
          },
          [routes[1]]:{
            text:"{lao} lật gấu chiếc áo nâu trên bù nhìn. Đường chỉ xanh vẫn còn nguyên, chỉ có vạt áo tung ra vì gió. «Bà ấy khâu dấu này để tôi khỏi mặc nhầm áo. Đêm nào nó cũng đi đúng luống bà từng cấy.»",
            choices:[
              vktStoryChoice("Buộc lại vạt áo cho khỏi vướng lúa",{npc_relation:{npc:"{lao}",gia_tri:2}},vktLog("Ngươi dùng một sợi lạt cố định vạt áo. {lao} cảm ơn; tối ấy bù nhìn lội qua luống mà không mắc áo vào cọc.")),
              vktStoryChoice("Để nguyên chiếc áo, chào lão",vktLog("{lao} vuốt lại gấu áo rồi tự buộc nó. Ngươi rời ruộng, hiểu vì sao lão không nỡ thay con bù nhìn."))
            ]
          },
          [routes[2]]:{
            text:"Vừa thấy lửa bén vào đầu que, {lao} quỳ xuống chắn trước bù nhìn. «Nếu sợ nó hại người, hãy đợi xem tay nó làm gì. Đừng đốt cái áo của bà ấy.»",
            choices:[
              vktStoryChoice("Dập lửa trước mặt lão",vktLog("Ngươi dúi que lửa xuống bùn. {lao} đứng dậy, ôm chiếc áo nâu vào lòng. Hai người tách ra, không ai nói thêm.")),
              vktStoryChoice("Ném que lửa rồi bỏ đi",...noBurn,vktLog("{lao} giẫm tắt que lửa trước khi bén vào rơm. Áo còn nguyên. {lao} không nói với ngươi nữa; vừa sáng đã ra dựng lại hàng rào ở chỗ ngươi bước vào."))
            ]
          },
          bu_nhin_da_di_qua:{
            text:"Ngươi đã qua khỏi bờ ruộng. Khi ngoái lại, bù nhìn vẫn đứng giữa đồng; câu hỏi nó đi đâu trong đêm không còn ai trả lời.",
            choices:[vktStoryChoice("Đi tiếp",vktLog("Ngươi bỏ qua chuyện lạ ở bờ ruộng."))]
          }
        }
      }};
    }
  };
  function installAuthoredStoryRepairs(mod){
    const patch={};
    for(const [id,author] of Object.entries(VKT_AUTHORED_REPAIRS)){
      const row=mod.original(id),written=row&&author(row);if(!written)continue;
      VKT_STORY_NATIVE.set(id,{row,...written});
      patch[id]=written.patch;
    }
    if(Object.keys(patch).length)mod.patchContent(patch);
  }
  function storyType(row){
    const id=row.id??"";
    if(/trieu|chien_su|canh_cong|hoang_thanh|bao_ve|_ct_/u.test(id))return "siege";
    if(/treo_thuong|nhiem_vu|tong_vu|quan_ly|_tv_/u.test(id))return "mission";
    if(/bi_canh|di_tich|co_mo|tang_bao|co_quan|truyen_thua|_bcam_/u.test(id))return "ruin";
    if(/mua|ban_hang|thuong_hoi|giao_dich/u.test(id))return "trade";
    if(row.kind==="chien_dau"||/hoang_da|yeu_thu|ma_than|may_rung|_hd_/u.test(id))return "wild";
    return "people";
  }
  const VKT_STORY_IMAGES={
    siege:["quan_ai","kinh_do","thanh"],
    wild:["hoang_da","rung","nui"],
    people:["thon","tran","thanh"],
    ruin:["di_tich","phe_tich","dong_phu"],
    trade:["phuong_thi","mini.teahouse"],
    mission:["quan_ai","tong_mon","tran"]
  };
  const VKT_STORY_VIEWS=new Set([...Object.values(VKT_STORY_IMAGES).flat(),"bien","ho","song","dam","hoang_mac","dao","linh_mach","bi_canh"]);
  const VKT_STORY_ART_TAG="vkt_story_art:";
  function sceneForStory(row){
    const key=row.id??"",title=String(row.ten??"").toLowerCase(),where=[row.tags?.noi??[]].flat();
    const context=[
      [/(?:vuot_bien|dai_duong|_hai_vuc|vượt biển|hải vực)/iu,"bien"],
      [/(?:_ho_|ven_ho|bờ hồ|ven hồ|cá chép)/iu,"ho"],
      [/(?:_song_|ben_do|bến đò|lũ quét|sông)/iu,"song"],
      [/(?:_rung_|son_lam|rừng)/iu,"rung"],
      [/(?:_nui_|son_mach|vách núi)/iu,"nui"],
      [/(?:_dam_|đầm lầy)/iu,"dam"],
      [/(?:_hoang_mac_|sa mạc)/iu,"hoang_mac"],
      [/(?:hoang_thanh|kinh_do|hoàng cung|hoàng thành)/iu,"kinh_do"],
      [/(?:_cong_dem_tuyet|biên ải|biên giới|_quan_ai)/iu,"quan_ai"],
      [/(?:am_mo|co_mo|tàn tích|cổ mộ)/iu,"di_tich"],
      [/(?:_tong_mon|sư môn|sơn môn)/iu,"tong_mon"]
    ];
    const match=context.find(([re])=>re.test(key+" "+title));
    const byLocation=where.find(t=>VKT_STORY_VIEWS.has(t));
    const options=VKT_STORY_IMAGES[storyType(row)];
    return match?.[1]??byLocation??options[Math.floor(skyHash(key+"|tranh-truyen")*options.length)];
  }
  function storyMotionOK(){
    return typeof document!=="undefined"&&typeof Element!=="undefined"&&!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  }
  function storyFrameSnapshot(panel){
    if(!storyMotionOK()||!panel?.animate)return null;
    const r=panel.getBoundingClientRect();
    if(r.width<5||r.height<5)return null;
    const clone=panel.cloneNode(true),style=getComputedStyle(panel);
    clone.removeAttribute("id");clone.querySelectorAll("[id]").forEach(el=>el.removeAttribute("id"));
    clone.classList.add("vkt-story-exiting");clone.setAttribute("aria-hidden","true");clone.inert=true;
    Object.assign(clone.style,{position:"fixed",left:r.left+"px",top:r.top+"px",width:r.width+"px",
      height:r.height+"px",maxHeight:"none",maxWidth:"none",overflow:"hidden",boxSizing:"border-box",
      margin:"0",pointerEvents:"none",transform:"none",zIndex:"2147483000",
      border:style.border,boxShadow:style.boxShadow,background:style.background,display:style.display});
    clone.scrollTop=panel.scrollTop;
    return clone;
  }
  function slideStoryFrames(old,next){
    if(!storyMotionOK())return;
    const ease="cubic-bezier(.25,.7,.35,1)";
    if(old){
      document.body.append(old);
      const animation=old.animate([{opacity:1,translate:"0 0"},{opacity:0,translate:"0 30px"}],{duration:240,easing:ease,fill:"forwards"});
      animation.finished.then(()=>old.remove(),()=>old.remove());setTimeout(()=>old.remove(),420);
    }
    if(next)next.animate([{opacity:0,translate:"0 27px"},{opacity:1,translate:"0 0"}],{duration:290,delay:55,easing:ease,fill:"backwards"});
  }
  const VKT_UPPER_VOCAB={
    tien:[["Dẫn Khí Quyết","Dẫn Tiên Quyết"],["tông môn","Tiên Môn"],["sơn môn","Tiên Môn"],["Hoàng triều","Thiên Triều"],["triều đình","Thiên Đình"],["Hoàng cung","Tiên Cung"],["cấm vệ","Thiên Vệ"],["quốc sư","Thiên Sư"],["yêu thú","Tiên Vực Yêu Thú"],["tử địa","Tịch Tiên Tuyệt Vực"],["kẻ bán tin","Vân Hải Tín Sứ"]],
    ma:[["Dẫn Khí Quyết","Dẫn Ma Quyết"],["tông môn","Ma Tông"],["sơn môn","Ma Môn"],["Hoàng triều","Ma Triều"],["triều đình","Ma Đình"],["Hoàng cung","Ma Cung"],["cấm vệ","Huyết Vệ"],["quốc sư","Ma Sư"],["yêu thú","U Uyên Ma Thú"],["tử địa","Cửu U Tuyệt Vực"],["kẻ bán tin","U Uyên Tín Sứ"]],
    linh:[["Dẫn Khí Quyết","Dẫn Linh Quyết"],["tông môn","Linh Tông"],["sơn môn","Linh Môn"],["Hoàng triều","Vạn Linh Triều"],["triều đình","Linh Đình"],["Hoàng cung","Vạn Linh Điện"],["cấm vệ","Hộ Linh Vệ"],["quốc sư","Linh Sư"],["yêu thú","Linh Vực Yêu Thú"],["tử địa","Linh Khư Tuyệt Vực"],["kẻ bán tin","Linh Sơn Tín Sứ"]]
  };
  const VKT_UPPER_NAMES=new Map(Object.entries(VKT_UPPER_VOCAB).map(([side,list])=>[
    side,{names:new Map(list.map(([k,v])=>[normalize(k),v])),re:wholeNames(list.map(([k])=>k))}
  ]));
  function upperStoryRow(row,side){
    const t=VKT_UPPER_NAMES.get(side);if(!t)return row;
    const run=v=>typeof v==="string"?v.replace(t.re,m=>t.names.get(normalize(m))??m):v;
    const fields=(o,keys)=>{
      if(!o)return o; const next={...o};
      for(const k of keys)if(typeof next[k]==="string")next[k]=run(next[k]);
      return next;
    };
    const choice=c=>fields(c,["text","xac_nhan"]);
    const scene=x=>({...fields(x,["ten","text"]),...(Array.isArray(x.choices)?{choices:x.choices.map(choice)}:{}),
      ...(Array.isArray(x.text_theo)?{text_theo:x.text_theo.map(y=>fields(y,["text"]))}:{})});
    return {...scene(row),...(row.scenes?{scenes:Object.fromEntries(Object.entries(row.scenes).map(([k,x])=>[k,scene(x)]))}:{})};
  }
  const VKT_PAINTED={snow_gate:"tranh-gac-cong",palace_seal:"tranh-ngoc-ti",secret_ruins:"tranh-tu-dia"};
  const vktStoryUrl=view=>VKT_PAINTED[view]?"/img/canh/truyen/"+VKT_PAINTED[view]+".jpg":"/img/canh/nen/"+view+".webp";
  function installExpandedPlaybackSpeeds(tt,mod){
    const module="hud/fx/CombatFx";
    let bound=false,scheduled=false;
    const expand=()=>{
      if(bound)return true;
      try{
        const hook=globalThis.__tuTienPatch?.[module],index=typeof hook?.[0]==="string"?hook[0].split(",").indexOf("COMBAT_SPEEDS"):-1;
        const values=tt.core?.[module]?.COMBAT_SPEEDS??(index>=0?hook[1]()?.[index]:null);
        if(!Array.isArray(values)||Object.isFrozen(values)||!values.includes(1))return false;
        values.splice(0,values.length,1,2,3,4,5,6,7,8,9,10);
        bound=true;return true;
      }catch(_){return false;}
    };
    expand();
    return ()=>{
      if(!expand())mod.log("Chưa tìm thấy bộ phát trận tương thích với tốc độ ×1–×10.");
      if(typeof document==="undefined"||typeof MutationObserver!=="function")return;
      const update=()=>{
        scheduled=false;if(!expand())return;
        for(const n of document.querySelectorAll(".combat-automation .combat-automation-nut>button:first-child")){
          const tip="Tốc độ phát trận ×1 đến ×10 · Bấm để đổi mức";
          if(n.title!==tip)n.title=tip;
        }
      };
      const wake=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}};
      new MutationObserver(wake).observe(document.body,{childList:true,subtree:true});
      tt.subscribe?.(wake);wake();
    };
  }
  function installStoriesEverywhere(tt,mod){
    let lastSceneKey="",lastIllustration="";
    const nativeArt=()=>tt.phase==="ready"?tt.state().run?.active:null;
    const artState=()=>tt.phase==="ready"?tt.state().run:null;
    const sceneKey=a=>a?.id+"|"+(a?.done?"xong":a?.scene??"bat-dau");
    const candidatesFor=(row,active)=>{
      const detail=row.scenes?.[active?.scene]?.text;
      const selected=sceneForStory(detail?{...row,ten:detail}:row);
      const painted=row.id.includes("gac_cong_dem_tuyet")?"snow_gate":
        /hoang_thanh|phu_de|trieu_sau_ha_thanh/.test(row.id)?"palace_seal":
        /di_tich|co_mo|tang_bao|tu_dia/.test(row.id)?"secret_ruins":null;
      const language=storyType(row);
      return [...new Set([painted,selected,...VKT_STORY_IMAGES[language],"dong","di_tich"].filter(Boolean))];
    };
    try{mod.patch("hud/art/assets","sceneBig",orig=>function(id,...args){
      const active=nativeArt(),row=active&&tt.game?.env?.content?.encounters?.get(active.id);
      const tagged=typeof id==="string"&&id.startsWith(VKT_STORY_ART_TAG);
      if(row?.tranh===id&&(tagged||row.kind==="su_kien"||row.kind==="chien_dau")){
        const key=ascIdentity(artState())+"|"+sceneKey(active);
        if(lastSceneKey!==key){
          let next;
          if(!active.scene&&!active.done&&!tagged&&!VKT_PAINTED[candidatesFor(row,active)[0]])next=orig.call(this,id,...args);
          else{
            const all=candidatesFor(row,active);
            if(tagged&&!active.scene&&!active.done)all.unshift(id.slice(VKT_STORY_ART_TAG.length));
            const urls=[...new Set(all)].filter(view=>VKT_STORY_VIEWS.has(view)||VKT_PAINTED[view]).map(vktStoryUrl);
            next=urls.find(url=>url!==lastIllustration)??urls[0];
          }
          lastSceneKey=key;lastIllustration=next??"";
        }
        if(lastIllustration)return lastIllustration;
      }
      if(tagged){
        const view=id.slice(VKT_STORY_ART_TAG.length);
        if(VKT_STORY_VIEWS.has(view))return "/img/canh/nen/"+view+".webp";
      }
      return orig.call(this,id,...args);
    });}catch(e){mod.log("Minh họa truyện chưa tương thích với bản game này.");}

    // Add art without manufacturing extra choices. Only retain aliases for a
    // saved encounter already inside a removed confirmation scene.
    const seen=new WeakMap();
    function expand(){
      if(tt.phase!=="ready")return;
      const env=tt.game?.env,map=env?.content?.encounters,r=tt.state().run,w=env?.world;
      if(!map?.entries)return;
      const active=r?.active,legacy=typeof active?.scene==="string"&&active.scene.startsWith(VKT_STORY_PREFIX);
      const pending=legacy?active.id+"|"+active.scene:"";
      const side=r&&!r.ketThuc&&isUpperMap(w?.id)?realmZone(w,r.viTri)??cultivationSide(r.nhanVat):null;
      let cache=seen.get(map);
      if(cache?.side===side&&cache?.size===map.size&&cache?.pending===pending)return;
      if(!cache){cache={sources:new Map()};seen.set(map,cache);}
      cache.side=side;cache.size=map.size;cache.pending=pending;
      for(const [id,row] of map.entries()){
        let base=cache.sources.get(id);
        if(!base){
          const story=["su_kien","chien_dau"].includes(row.kind)&&!row.cua_hang&&!row.thu_mua&&
            (!row.tien_ich||row.id.includes("gac_cong"));
          base={row:story&&!row.tranh?{...row,tranh:VKT_STORY_ART_TAG+sceneForStory(row)}:row,story};
          cache.sources.set(id,base);
        }
        let body=base.row;
        if(legacy&&id===active.id&&!body.scenes?.[active.scene]){
          const notes=VKT_STORY_NATIVE.get(id);
          const turn=legacyStoryTurn(notes?.row??body,active.scene);
          const authored=turn&&!turn.key&&notes?
            body.scenes?.[notes.routes[turn.index]??(id==="ev.qb_tin_don"?"tin_don_da_bo_qua":"bu_nhin_da_di_qua")]:null;
          let alias=authored;
          if(!alias&&turn){
            const original=turn.key?body.scenes?.[turn.key]:body;
            alias={text:original?.text??body.text,choices:[turn.c,vktStoryChoice("Rời đi")]};
          }
          if(!alias)alias={text:body.text,choices:[vktStoryChoice("Rời đi")]};
          body={...body,scenes:{...body.scenes,[active.scene]:alias}};
        }
        const view=side&&base.story?upperStoryRow(body,side):body;
        if(view!==row)map.set(id,view);
      }
    }
    return ()=>{
      tt.subscribe(expand);expand();
      let pending=null,frame=0;
      document.addEventListener("click",ev=>{
        if(!storyMotionOK())return;
        const target=ev.target?.closest?.(".lua-chon-nut button:not([disabled])");
        const panel=target?.closest(".hud-encounter"),active=nativeArt();
        if(!panel||!active||active.done)return;
        const row=tt.game?.env?.content?.encounters?.get(active.id);
        if(!row?.tranh||!(row.kind==="su_kien"||row.kind==="chien_dau"))return;
        pending={key:sceneKey(active),old:storyFrameSnapshot(panel),until:performance.now()+1400,panel};
        setTimeout(()=>{if(pending?.until<=performance.now())pending=null;},1500);
      },true);
      const tick=()=>{
        if(!pending||frame)return;
        frame=requestAnimationFrame(()=>{
          frame=0;
          if(!pending)return;
          const active=nativeArt();
          if(!active||pending.until<performance.now()){pending=null;return;}
          if(sceneKey(active)===pending.key)return;
          const next=active.done?[...document.querySelectorAll(".hud-man .hud-popup[aria-modal=true]")].at(-1):
            document.querySelector(".hud-encounter");
          if(!next||(!active.done&&next===pending.panel&&!next.querySelector(".lua-chon-nut")))return;
          if(active.done&&!next.querySelector(".vkt-story-ending-art")){
            const row=tt.game?.env?.content?.encounters?.get(active.id);
            if(row){
              const url=candidatesFor(row,active).map(vktStoryUrl).find(x=>x!==lastIllustration);
              if(url){
                const a=document.createElement("img");a.className="vkt-story-ending-art";
                a.alt="";a.src=url;a.style.cssText="width:100%;max-height:145px;object-fit:cover;display:block;border-radius:6px";
                next.prepend(a);
              }
            }
          }
          const old=pending.old;pending=null;slideStoryFrames(old,next);
        });
      };
      tt.subscribe(tick);new MutationObserver(tick).observe(document.body,{childList:true,subtree:true});
    };
  }

  const VKT_IMPERIAL_KEY="imperialReignV1", VKT_CROWN_WIN="imperialVictoryV1";
  function imperialEra(n,run){
    const x=n?.chiSo??{}, temperament=normalize(n?.tinhCach??n?.tamTinh), mood=moodOf(run);
    const sign=(k,ok)=>Math.max(0,Math.min(100,Number(x[k])||0))+(ok?32:0);
    const choices=[
      ["Nhân Hòa",sign("dao_tam",/nhan|on_hoa|chan_thanh|luong/u.test(temperament))],
      ["Vũ Ninh",sign("can_cot",/cuong|hieu_chien|quyet_doan/u.test(temperament)||mood==="invincible")],
      ["Minh Đức",sign("ngo_tinh",/tram|can_trong|ly_tri/u.test(temperament))],
      ["Thiên Hưng",sign("khi_van",mood==="excited")],
      ["Uy Chấn",sign("tam_ma",cultivationSide(n)==="ma"||/tao_bao|lanh_khoc/u.test(temperament))]
    ];
    return choices.sort((a,b)=>b[1]-a[1]||skyHash(run.seed+"|"+b[0])-skyHash(run.seed+"|"+a[0]))[0][0];
  }
  function playerImperialReign(run,key){
    const record=dataFor(run)[VKT_IMPERIAL_KEY],court=run?.factionLive?.[key];
    return record?.key===key&&court?.fallen===undefined&&court?.dynasty?.since===record?.since&&court?.head===record?.head?record:null;
  }
  function imperialWinner(run,world){
    const win=dataFor(run)[VKT_CROWN_WIN],court=win&&run?.factionLive?.[win.key];
    return win&&run&&!run.ketThuc&&!run.tran&&!isUpperMap(run.banDo)&&world?.id===run.banDo&&
      run.viTri===win.slot&&court?.fallen===undefined&&court?.dynasty?.since===win.since&&court.head===win.head?win:null;
  }
  function candidateForCourt(run,key,slot,year){
    const adults=Object.entries(run.npc??{}).filter(([id,n])=>id!=="nguoi_choi"&&n?.song&&
      !n.race&&!n.seat&&!n.formerCourt&&!n.chuaGap&&n.noiGap===slot&&
      Number.isFinite(n.namSinh)&&run.nam-n.namSinh>=18&&!["ke_thu","tu_thu","phan_boi"].includes(n.danhPhan));
    adults.sort((a,b)=>skyHash([run.seed,key,year,a[0]].join("|"))-skyHash([run.seed,key,year,b[0]].join("|"))||a[0].localeCompare(b[0]));
    return adults[0]?.[0];
  }
  const IMPERIAL_SEAL="item."+MOD+"_ngoc_ti_de_vuong", LEGACY_IMPERIAL_LUCK=2;
  const COURT_WORKS={
    granary:["Kho lương",6000],
    dike:["Đê điều",8000],
    border:["Biên ải",10000]
  };
  const COURT_TIERS=[["Đô",3,2],["Hoàng Đô",6,3],["Đế Đô",9,4],["Thánh Đô",12,5]];
  const courtTierIndex=reign=>Number.isInteger(reign?.tier)?Math.min(COURT_TIERS.length-1,Math.max(0,reign.tier)):0;
  const courtTier=reign=>COURT_TIERS[courtTierIndex(reign)];
  const courtLevel=(reign,id)=>Math.max(0,Math.min(courtTier(reign)[1],Math.floor(Number(reign.works?.[id])||0)));
  const courtFull=reign=>Object.keys(COURT_WORKS).every(id=>courtLevel(reign,id)===courtTier(reign)[1]);
  const courtProtection=(reign,id)=>courtLevel(reign,id);
  const courtCaseCost=(reign,def)=>Math.ceil(def.cost*(1-Math.min(.6,.15*courtProtection(reign,def.work))));
  const COURT_CASES={
    revolt:{title:"Hoàng tử tạo phản",text:"Một hoàng tử gom phe trong triều và đòi giao Ngọc Tỉ.",cost:7000,penalty:33,work:"border",a:"Điều Cấm vệ trấn áp",b:"Tước binh quyền và nghị hòa"},
    invasion:{title:"Biên giới bị xâm lược",text:"Biên quân báo quân địch đã vượt ải. Quan giữ thành xin tiếp viện.",cost:9000,penalty:23,work:"border",a:"Điều viện binh",b:"Cố thủ và sơ tán dân"},
    flood:{title:"Đại hồng thủy",text:"Nước phá đê, làng hạ lưu xin mở kho cứu đói.",cost:6000,penalty:20,work:"dike",a:"Mở kho, tu sửa đê",b:"Dời dân lên đất cao"},
    drought:{title:"Hạn hán mất mùa",text:"Giếng cạn, dân đói kéo về kinh xin cứu tế.",cost:5000,penalty:17,work:"granary",a:"Phát chẩn từ quốc khố",b:"Giảm tô thuế vụ này"},
    corruption:{title:"Hộ bộ thiếu sổ",text:"Ngự sử dâng biểu: một khoản thu triều đình chưa được nhập kho.",cost:2500,penalty:12,work:"granary",a:"Phái người tra sổ",b:"Bắt chấn chỉnh và giám sát"}
  };
  function dynastyInput(value){
    const t=typeof value==="string"?value.normalize("NFC").trim().replace(/\s+/g," "):"";
    return t&&[...t].length<=18&&/^[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+)*$/u.test(t)?t:"";
  }
  function courtNext(r,reign,year){
    return year+12+Math.floor(14*skyHash([r.seed,reign.key,reign.since,year,"trieu-vu"].join("|")));
  }
  function courtDraft(r,reign,year){
    const options=Object.keys(COURT_CASES).filter(k=>k!==reign.lastCase);
    const kind=options[Math.floor(skyHash([r.seed,reign.key,year,"trieu-vu-kind"].join("|"))*options.length)];
    return {kind,by:year+5,opened:year};
  }
  function creditedImperialLuck(reign){
    const val=reign?.bonusPoints;
    return Number.isInteger(val)&&val>=0&&val<=5?val:reign?.bonus?LEGACY_IMPERIAL_LUCK:0;
  }
  function applyImperialLuck(r,reign,points){
    const before=creditedImperialLuck(reign);
    r.nhanVat.chiSo??={};
    r.nhanVat.chiSo.khi_van=Math.max(0,(Number(r.nhanVat.chiSo.khi_van)||0)-before)+points;
    return {...reign,bonus:points>0,bonusPoints:points};
  }
  const imperialLuckRow=r=>{
    const reign=dataFor(r)[VKT_IMPERIAL_KEY], points=creditedImperialLuck(reign);
    if(!reign||!points||!playerImperialReign(r,reign.key)||r.ketThuc||isUpperMap(r.banDo))return "";
    const base=Math.max(0,(Number(r.nhanVat?.chiSo?.khi_van)||0)-points);
    return base+"+"+points+" (Khí vận Hoàng triều)";
  };
  function setImperialRegalia(run,grant){
    const n=run.nhanVat;
    if(grant){
      n.tuiDo??={};n.tuiDo[IMPERIAL_SEAL]=1;
      n.lockedItems=[...new Set([...(n.lockedItems??[]),IMPERIAL_SEAL])];
      return;
    }
    for(const obj of [n.tuiDo,n.choCat,run.tongMon?.storage,
      ...Object.values(run.noiChon??{}).map(site=>site?.dongPhu?.kho)])if(obj)delete obj[IMPERIAL_SEAL];
    if(n.lockedItems)n.lockedItems=n.lockedItems.filter(i=>i!==IMPERIAL_SEAL);
    if(n.kinhMach?.manh)n.kinhMach.manh=n.kinhMach.manh.filter(x=>x?.item!==IMPERIAL_SEAL);
    if(n.kinhMach?.daLinhNgo)n.kinhMach.daLinhNgo=n.kinhMach.daLinhNgo.filter(x=>x!==IMPERIAL_SEAL);
    for(const [slot,id] of Object.entries(n.trangBi??{}))if(id===IMPERIAL_SEAL)delete n.trangBi[slot];
    if(n.natal?.item===IMPERIAL_SEAL)delete n.natal;
  }

  const VKT_COURT_TALES={
    revolt:[
      ["Giữ các cổng cung","Nội thị báo hoàng tử đang giữ Thái Miếu. Đám Cấm vệ ngoài sân chưa biết phải nghe lệnh ai.","Mở lối cho quan lại rời cung","Sân đã vắng. Một viên tướng mang ấn giả đi về phía Thái Miếu; chặn được hắn thì phe phản loạn mất chỗ dựa.","Bắt viên tướng trước Thái Miếu","Tước binh quyền, cho hoàng tử đường lui","Cấm vệ nhận Ngọc Tỉ thật. Phe phản loạn hạ giáo trước Thái Miếu.","Hoàng tử giao binh phù và rời kinh. Những kẻ đi theo vẫn còn người không phục."],
      ["Gọi hoàng tử ra đối chất","Hoàng tử không đến. Hắn cho người đem đến một dải áo máu và đòi xử kẻ đã tập kích người của hắn.","Cho mở sổ trực đêm","Hai cái tên bị sửa trong sổ trực. Một người đã trốn; kẻ còn lại đang đứng ngay trong hàng quan.","Công bố sổ trực trước bá quan","Ép phe hoàng tử giao binh phù để đổi lấy điều tra kín","Sổ trực được đối chiếu trước điện. Phe dựa vào lời vu cáo không thể động binh nữa.","Đổi được binh phù, nhưng lời đồn chưa dứt."]],
    invasion:[
      ["Thân ra giữ biên ải","Quân địch cắt đường vận lương. Nội thành còn đủ lương ba ngày, nhưng cửa nam đã bị vây.","Nhờ dân dẫn quân theo đường núi","Dân đưa quân ra sau doanh địch. Từ đây thấy chỗ buộc ngựa và một khe đủ để đưa dân tránh nạn.","Đánh mở đường tiếp viện","Dùng khe núi đưa dân đi, bỏ đồn ngoài","Đường lương được mở lại. Quân địch rút qua sông trước khi trời sáng.","Dân đã qua núi, nhưng đồn ngoài rơi vào tay địch."],
      ["Lệnh biên quân lùi về ải trong","Tướng giữ biên đáp rằng còn một đoàn dân chưa qua cầu. Lùi ngay thì cắt đứt đường về của họ.","Giữ cầu thêm một canh","Đoàn dân đã qua gần hết. Quân địch đẩy xe công thành tới đúng lúc cầu bắt đầu nứt.","Đưa viện binh qua cầu, đánh đẩy chúng","Đợi người cuối cùng rồi phá cầu","Viện binh giữ được đầu cầu, địch không còn đường áp thành.","Người qua hết, cầu bị phá. Biên quân phải bỏ vùng đất bên kia."]],
    flood:[
      ["Cho mở kho lương","Thuyền chở thóc về nhưng dân dưới hạ lưu không tới nhận. Nước đã chia làng thành hai cụm cô lập.","Chuyển thóc sang thuyền nhỏ","Một chiếc thuyền mắc cạn. Phía xa dân treo đèn xin cứu, còn thóc ướt đang bắt đầu hỏng.","Gọi người thông dòng, cứu dân và chuyển lương","Dùng thuyền còn lại cứu người trước","Thuyền thoát cạn, dân được đưa lên đê và nhận lương.","Dân sống sót lên được đất cao, nhưng nhiều lương thực bị cuốn mất."],
      ["Ra xem đoạn đê bị nứt","Dân phía tây bảo phá lạch cũ thì cứu được đê lớn. Dân phía đông sợ nước dồn thẳng xuống ruộng họ.","Cho người theo lạch cũ đo dòng","Lạch chạy qua đất bỏ hoang rồi mới tới ruộng. Nếu đào thêm một đoạn, có thể chuyển nước ra hồ cũ.","Đào nhánh chuyển nước ra hồ","Dời dân phía đông, giữ phần đê còn đứng","Nhánh mới rút được nước. Cả hai bờ giữ lại phần lớn ruộng.","Dân được đưa ra khỏi vùng ngập, nhưng vụ này mất ruộng."]],
    drought:[
      ["Xuống giếng cũ xem mạch nước","Đáy giếng chưa khô hẳn. Người đào giếng bảo đào sâu sẽ có nước, nhưng đá vôi rất dễ sụt.","Thả dây thử nền giếng","Dây vướng một mương dẫn cũ. Đào lại mương tốn người hơn nhưng tránh đào dưới nền đá yếu.","Huy động thợ khơi lại mương","Chia lượt lấy nước giếng","Mương cũ thông mạch, ruộng dưới dốc có nước trở lại.","Nước đủ dùng tạm. Vài làng phải bỏ bớt ruộng."],
      ["Hỏi các làng còn giữ được bao thóc","Hai làng khai hết thóc, riêng địa chủ vẫn có kho kín. Binh lính xin trưng thu ngay.","Cho kiểm kho cùng bô lão","Kho còn thóc giống. Nếu lấy hết, dân qua được tháng này nhưng sang năm không có giống gieo.","Mua thóc cứu đói, giữ lại giống","Hoãn thuế và chia một phần thóc","Dân có lương qua hạn và còn thóc để gieo vụ sau.","Dân thấy nhẹ thuế nhưng một số làng vẫn thiếu ăn."]],
    corruption:[
      ["Niêm phong sổ Hộ bộ","Trang có dấu triều bị thay bằng một tờ mới. Viên giữ kho nói bản sao còn ở trạm thuế.","Đón người giữ bản sao về kinh","Người giữ bản sao nhận ra chữ ký quan trên. Một đoàn xe đã chờ đưa ông ta rời trạm.","Bảo vệ nhân chứng, mở án công khai","Thu lại khoản thất thoát, đặt người giám sát","Bản sao được đọc trước điện. Dây sửa sổ bị bóc ra tới người đứng đầu.","Tiền được trả về kho, nhưng chưa lần ra hết kẻ chủ mưu."],
      ["Theo dấu xe chở hàng khỏi kho","Xe đi thẳng tới một bến sông không có tên trong lệnh. Người phu xin được rời đi nếu chịu chỉ đường.","Cho phu dẫn tới bến","Ba thuyền đã nhổ neo; chiếc chậm nhất còn mang dấu Hộ bộ. Có thể bắt tại bến hoặc để nó dẫn tới người thuê.","Theo thuyền tới chỗ giao hàng","Giữ chiếc thuyền lại, lập biên bản","Ngươi tìm được người đứng tên mua hàng cùng sổ giao nhận.","Thuyền và hàng bị giữ, kẻ ngoài bến trốn mất."]]
  };
  function courtTaleNode(p){
    const rows=VKT_COURT_TALES[p?.kind];if(!rows?.length)return null;
    if(!Number.isInteger(p.route))return {step:0,options:rows.map((a,i)=>({id:"route"+i,text:a[0]}))};
    const a=rows[p.route];if(!a)return null;
    return p.stage===2?{step:2,text:a[4],options:[
      {id:"a",text:a[5],outcome:a[7]},{id:"b",text:a[6],outcome:a[8]}]}:
      {step:1,text:a[1],options:[{id:"pursue",text:a[2]},{id:"b",text:"Khép việc tại đây",outcome:"Ngươi dừng trước khi kịp xử lý tận gốc. "+a[8]}]};
  }

  function installImperialCourt(tt,mod){
    const TAKE=MOD+"_lap_trieu_dai", ORDER=MOD+"_trieu_chinh", AFTER="vkt_trieu_sau_ha_thanh",
      SYNC=MOD+"_trieu_cap_nhat", UPGRADE=MOD+"_trieu_nang_cap", DECIDE=MOD+"_trieu_xu_ly", PROMOTE=MOD+"_trieu_thang_cap";
    const docs={"items/ngoc_ti_de_vuong.yaml":[{
      id:IMPERIAL_SEAL,ten:"Ngọc Tỉ Đế Vương",loai:"phap_khi",pham_cap:4,canh_gioi:2,
      he:["vo_sac"],hinh:["X","X"],linh_luc:2,gia:0,tag:["chi_khai_bao"],
      mo_ta:"Ấn Hoàng triều. Chỉ ban cho người đang giữ ngôi; mất ngôi thì Ngọc Tỉ bị thu hồi."
    }]};
    mod.addContent(docs);
    mod.modify("mapTooltip",({slot,value})=>{
      if(tt.phase!=="ready"||!Array.isArray(value))return value;
      const run=tt.state().run,reign=dataFor(run)[VKT_IMPERIAL_KEY];
      return !!slot&&reign?.slot===slot&&playerImperialReign(run,reign.key)&&!isUpperMap(run.banDo)?
        [...value,reign.dynastyName+" · "+courtTier(reign)[0]]:value;
    });
    mod.modify("statTooltip",({stat,value})=>{
      if(stat!=="khi_van"||tt.phase!=="ready")return value;
      const label=imperialLuckRow(tt.state().run);
      return label&&Array.isArray(value)?[label,...value]:value;
    });
    const native=tt.core["world/royal"], office=tt.core["character/preceptor"], siege=tt.core["combat/manorSiege"];
    const fx=tt.core["kernel/effects"], member=coreWith(tt,"materializeMember");
    const tell=(ctx,log)=>fx?.applyEffects?.([{log}],ctx);
    const title=r=>r?.nhanVat?.ten??"Tân đế";
    const notify=s=>queueMicrotask(()=>vktToast(tt.ui,s));
    const territoryKey=(r,w)=>{const land=w?.vktRoyalTerritory,country=land?land.forSlot(r.viTri):w?.info?.(r.viTri)?.quocGia;return country&&"royal:"+country;};
    try{mod.patch("core/world/royal","royalText",orig=>function(ctx,field,...args){
      const key=ctx.story?.faction??native?.royalOfPlace?.(ctx,ctx.run.oNoi??ctx.run.viTri);
      if(field==="hoang_de"&&key&&playerImperialReign(ctx.run,key))return title(ctx.run);
      return orig.call(this,ctx,field,...args);
    });}catch(e){mod.log("Lập triều: không hiện được danh xưng trong lời thoại gốc.");}
    function nameThrone(){
      const existing=document.querySelector("dialog[data-vkt-dynasty-name]");
      if(existing?.open)return;
      const r=tt.state().run;
      const win=imperialWinner(r,tt.game.env.world);if(!win)return;
      const d=document.createElement("dialog");
      d.dataset.vktDynastyName="true";
      d.style.cssText="max-width:min(92vw,440px);padding:1.5rem;border:1px solid #b4935e;background:#fbf2dd;color:#493322";
      const form=document.createElement("form"), label=document.createElement("label"),input=document.createElement("input");
      label.textContent="Đặt tên cho vương triều";input.placeholder="Ví dụ: Hàn";input.maxLength=28;input.required=true;
      input.style.cssText="display:block;width:100%;margin:.6rem 0";
      label.append(input);form.append(label);
      const confirm=document.createElement("button");confirm.type="submit";confirm.textContent="Đăng cơ";form.append(confirm);
      const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Để sau";
      cancel.onclick=()=>d.close();form.append(cancel);
      d.append(form);document.body.append(d);d.addEventListener("close",()=>d.remove(),{once:true});
      form.onsubmit=ev=>{
        ev.preventDefault();
        const name=dynastyInput(input.value);
        if(!name){input.setCustomValidity("Nhập tên vương triều từ 1 đến 18 chữ cái.");input.reportValidity();return;}
        tt.game.modAction(MOD,TAKE,{mode:"king",name});
        if(playerImperialReign(tt.state().run,win.key))d.close();
      };
      input.oninput=()=>input.setCustomValidity("");
      d.showModal();input.focus();
    }
    function choose(ctx,request,h,inScene=false){
      const mode=typeof request==="string"?request:request?.mode;
      const r=ctx.run,win=imperialWinner(r,ctx.world);
      if(!win||(!inScene&&r.active)||ctx.readOnly||!["king","minister","leave"].includes(mode))return "khong_tick";
      const d=h.data()??{},{key,since,slot}=win,court=r.factionLive[key],base={...d};
      delete base[VKT_CROWN_WIN];
      if(mode==="leave"){h.setData(base);return "khong_tick";}
      if(mode==="king"){
        const reign=d[VKT_IMPERIAL_KEY];
        if(reign&&playerImperialReign(r,reign.key)){notify("Ngươi đang giữ ngôi ở một triều khác.");return "khong_tick";}
        if(r.preceptor){notify("Hãy trả ấn Quốc sư trước khi đăng cơ.");return "khong_tick";}
        if(typeof request==="string"){queueMicrotask(nameThrone);return "khong_tick";}
        const name=dynastyInput(request.name);
        if(!name){notify("Hãy nhập tên vương triều hợp lệ.");return "khong_tick";}
        const era=imperialEra(r.nhanVat,r), dynastyName="Triều "+name;
        court.dynasty={...court.dynasty,name:dynastyName};
        if(!court.head){
          ((r.factionSeats??={})[key]??={})["leader.0"]={resumeYear:r.nam+1e6};
        }
        const newReign=applyImperialLuck(r,{key,since,slot,era,dynastyName,orders:0,head:court.head,works:{},tier:0},COURT_TIERS[0][2]);
        setImperialRegalia(r,true);
        h.setData({...base,[VKT_IMPERIAL_KEY]:{...newReign,nextCase:courtNext(r,newReign,Math.floor(r.nam))}});
        tell(ctx,title(r)+" đăng cơ, lập "+dynastyName+", lấy niên hiệu "+era+" nguyên niên.");
      }else{
        if(typeof office?.preceptorBlock!=="function"||typeof office?.acceptPreceptor!=="function"||typeof native?.enthrone!=="function"){
          notify("Bản game này chưa hỗ trợ phong Quốc sư.");return "khong_tick";
        }
        const block=office.preceptorBlock(ctx,key);
        if(block){notify(block);return "khong_tick";}
        const heir=candidateForCourt(r,key,slot,since)??member?.materializeMember?.(ctx,key,"leader.0");
        if(!heir||!r.npc?.[heir]?.song){notify("Chưa có người đủ điều kiện nhận ngôi.");return "khong_tick";}
        native.enthrone(ctx,key,heir,r.nam);
        if(court.head!==heir)return "khong_tick";
        office.acceptPreceptor(ctx,key);
        if(r.preceptor?.faction!==key)return "khong_tick";
        h.setData(base);
        tell(ctx,(r.npc[heir].ten??"Tân vương")+" lên ngôi. Ngươi nhận chức Quốc sư.");
      }
      return "khong_tick";
    }
    mod.addAction(TAKE,(ctx,mode,h)=>choose(ctx,mode,h));
    mod.addEffect(TAKE,(mode,ctx,_effect,h)=>choose(ctx,mode,h,true));
    const hall=mod.original("ev.cong_pha_hoang_thanh");
    if(hall?.scenes?.quoc_kho?.choices?.some(c=>c.effects?.some(e=>e.cong_pha_phu_de==="diet"))){
      const choices=hall.scenes.quoc_kho.choices.map(c=>c.effects?.some(e=>e.cong_pha_phu_de==="diet")?
        {...c,effects:[...c.effects,{goto_scene:AFTER}]}:c);
      const after={text:"Tiền triều đã mất. Trăm quan im lặng chờ ngươi định đoạt ngôi báu.",choices:[
        {text:"Đăng cơ, lập triều đại",effects:[{[TAKE]:"king"}]},
        {text:"Lập vua mới, nhận chức Quốc sư",effects:[{[TAKE]:"minister"}]},
        {text:"Không nhận ngôi",effects:[{[TAKE]:"leave"}]}
      ]};
      mod.patchContent({[hall.id]:{scenes:{...hall.scenes,quoc_kho:{...hall.scenes.quoc_kho,choices},[AFTER]:after}}});
    }
    mod.addAction(ORDER,(ctx,policy,h)=>{
      const r=ctx.run,d=h.data()??{},reign=d[VKT_IMPERIAL_KEY];
      if(!reign||!playerImperialReign(r,reign.key)||r.ketThuc||r.tran||r.active||r.viTri!==reign.slot||
        territoryKey(r,ctx.world)!==reign.key||!["relief","works"].includes(policy))return "khong_tick";
      const now=Math.floor(r.nam),court=r.factionLive[reign.key],relief=policy==="relief",cost=relief?3000:7000;
      if(reign.lastYear===now){notify("Mỗi năm chỉ ban một chiếu.");return "khong_tick";}
      if((r.nhanVat.linhThach??0)<cost){notify("Không đủ linh thạch để thi hành.");return "khong_tick";}
      r.nhanVat.linhThach-=cost;court.p=Math.min(100,Math.max(0,Number(court.p)||0)+(relief?5:9));
      h.setData({...d,[VKT_IMPERIAL_KEY]:{...reign,lastYear:now,orders:reign.orders+1,lastEdict:policy}});
      tell(ctx,relief?"Chiếu cứu tế đã ban. Lòng dân yên hơn.":"Chiếu tu sửa đê đường đã ban. Triều đình thêm ổn định.");
      return "khong_tick";
    });
    function loseCrown(ctx,d,reign,h,rebellion=false){
      const r=ctx.run, court=r.factionLive?.[reign.key];
      if(rebellion&&court?.dynasty?.since===reign.since){
        try{native?.changeDynasty?.(ctx,reign.key,{reason:"usurp"});}catch(_){}
        const seat=r.factionSeats?.[reign.key]?.["leader.0"];
        if(seat?.resumeYear>r.nam+1000)seat.resumeYear=r.nam;
      }
      if(creditedImperialLuck(reign))applyImperialLuck(r,reign,0);
      setImperialRegalia(r,false);
      const next={...d};delete next[VKT_IMPERIAL_KEY];h.setData(next);
      tell(ctx,"Ngôi vua đã mất. Ngọc Tỉ Đế Vương và khí vận Hoàng triều không còn.");
    }
    function updateCourt(ctx,_v,h){
      const r=ctx.run,d=h.data()??{},reign=d[VKT_IMPERIAL_KEY];
      if(!reign||r.tran||r.ketThuc||ctx.readOnly)return "khong_tick";
      if(!playerImperialReign(r,reign.key)||isUpperMap(r.banDo)){loseCrown(ctx,d,reign,h);return "khong_tick";}
      const year=Math.floor(r.nam),court=r.factionLive[reign.key],pending=reign.case;
      if(reign.bonusPoints!==courtTier(reign)[2]){
        const points=courtTier(reign)[2], before=creditedImperialLuck(reign);
        const adjusted=applyImperialLuck(r,reign,points);
        if(!before)setImperialRegalia(r,true);
        h.setData({...d,[VKT_IMPERIAL_KEY]:{...adjusted,works:reign.works??{},nextCase:reign.nextCase??courtNext(r,reign,year)}});
        return "khong_tick";
      }
      if(pending&&year>=pending.by){
        const def=COURT_CASES[pending.kind];
        court.p=Math.max(0,(Number(court.p)||0)-(def?.penalty??10));
        if(pending.kind==="revolt"&&court.p<25){loseCrown(ctx,d,reign,h,true);return "khong_tick";}
        h.setData({...d,[VKT_IMPERIAL_KEY]:{...reign,lastCase:pending.kind,case:null,nextCase:courtNext(r,reign,year)}});
        tell(ctx,(def?.title??"Triều vụ")+" không được xử lý đúng hạn. Quốc thế suy giảm.");
      }else if(!pending&&year>=(reign.nextCase??Infinity)){
        const next=courtDraft(r,reign,year),def=COURT_CASES[next.kind];
        h.setData({...d,[VKT_IMPERIAL_KEY]:{...reign,case:next}});
        tell(ctx,"Tấu khẩn: "+def.title+". "+def.text+" Có 5 năm để xử lý trong mục Triều đình.");
        notify("Triều vụ mới: "+def.title+".");
      }
      return "khong_tick";
    }
    mod.addAction(SYNC,updateCourt);
    const canRule=(r,ctx,record)=>record&&!r.ketThuc&&!r.tran&&!r.active&&!ctx.readOnly&&!isUpperMap(r.banDo)&&
      r.viTri===record.slot&&playerImperialReign(r,record.key);
    mod.addAction(UPGRADE,(ctx,work,h)=>{
      const r=ctx.run,d=h.data()??{},record=d[VKT_IMPERIAL_KEY],def=COURT_WORKS[work];
      if(!def||!canRule(r,ctx,record))return "khong_tick";
      const now=courtLevel(record,work),cost=def[1]*(now+1);
      if(now>=courtTier(record)[1]||(r.nhanVat.linhThach??0)<cost)return "khong_tick";
      r.nhanVat.linhThach-=cost;
      h.setData({...d,[VKT_IMPERIAL_KEY]:{...record,works:{...record.works,[work]:now+1}}});
      tell(ctx,def[0]+" đã lên cấp "+(now+1)+".");
      return "khong_tick";
    });
    mod.addAction(PROMOTE,(ctx,_value,h)=>{
      const r=ctx.run,d=h.data()??{},record=d[VKT_IMPERIAL_KEY];
      if(!canRule(r,ctx,record)||!courtFull(record))return "khong_tick";
      const next=courtTierIndex(record)+1;
      if(!COURT_TIERS[next])return "khong_tick";
      const [rank,cap,points]=COURT_TIERS[next];
      const upgraded=applyImperialLuck(r,{...record,tier:next},points);
      h.setData({...d,[VKT_IMPERIAL_KEY]:upgraded});
      tell(ctx,record.dynastyName+" thăng lên "+rank+". Công trình mở trần cấp "+cap+"; Khí vận Hoàng triều +"+points+".");
      return "khong_tick";
    });
    mod.addAction(DECIDE,(ctx,choice,h)=>{
      const r=ctx.run,d=h.data()??{},record=d[VKT_IMPERIAL_KEY],pending=record?.case,def=COURT_CASES[pending?.kind],node=courtTaleNode(pending);
      if(!def||!node||!canRule(r,ctx,record)||Math.floor(r.nam)>=pending.by)return "khong_tick";
      const option=node.options.find(x=>x.id===choice);
      if(choice!=="leave"&&!option)return "khong_tick";
      if(choice.startsWith("route")||choice==="pursue"){
        const next=choice==="pursue"?{...pending,stage:2}:{...pending,route:Number(choice.slice(5)),stage:1};
        h.setData({...d,[VKT_IMPERIAL_KEY]:{...record,case:next}});
        return "khong_tick";
      }
      if(choice==="leave"){
        const court=r.factionLive[record.key];
        court.p=Math.max(0,(Number(court.p)||0)-def.penalty);
        if(pending.kind==="revolt"&&court.p<25){loseCrown(ctx,d,record,h,true);return "khong_tick";}
        h.setData({...d,[VKT_IMPERIAL_KEY]:{...record,lastCase:pending.kind,case:null,nextCase:courtNext(r,record,Math.floor(r.nam))}});
        tell(ctx,"Ngươi bỏ mặc "+def.title.toLocaleLowerCase("vi")+". Quốc thế −"+def.penalty+".");
        return "khong_tick";
      }
      const protection=courtProtection(record,def.work),full=choice==="a",cost=full?courtCaseCost(record,def):0;
      if((r.nhanVat.linhThach??0)<cost){notify("Không đủ linh thạch cho phương án này.");return "khong_tick";}
      const court=r.factionLive[record.key],change=full?3+protection:-Math.max(2,Math.ceil(def.penalty/3)-2*protection);
      r.nhanVat.linhThach-=cost;court.p=Math.min(100,Math.max(0,(Number(court.p)||0)+change));
      h.setData({...d,[VKT_IMPERIAL_KEY]:{...record,lastCase:pending.kind,case:null,nextCase:courtNext(r,record,Math.floor(r.nam))}});
      tell(ctx,def.title+": "+option.outcome+" "+(change>=0?"Quốc thế ổn định hơn.":"Sự việc đã qua, nhưng quốc thế suy giảm."));
      return "khong_tick";
    });
    const drawnCourt=new WeakMap();
    function render(root){
      const state=tt.state(),r=state.run,w=tt.game.env.world,reign=dataFor(r)[VKT_IMPERIAL_KEY],win=imperialWinner(r,w);
      const story=reign?.case, previous=drawnCourt.get(root);
      const key=story?[story.kind,story.opened,story.route,story.stage].join("|"):"";
      const oldArt=root.querySelector("[data-vkt-court-scene]");
      const old=previous&&previous!==key?storyFrameSnapshot(oldArt):null;
      drawnCourt.set(root,key);
      const valid=reign&&playerImperialReign(r,reign.key)&&!r.ketThuc;
      const line=(kind,text)=>{const el=root.ownerDocument.createElement(kind);el.textContent=text;root.append(el);return el;};
      root.replaceChildren();
      if(!valid&&!win){line("p","Chưa có triều đình do ngươi nắm quyền.");return;}
      const button=(s,fn)=>{const b=line("button",s);b.type="button";b.disabled=!!(state.saveLock||tt.game.locked||r.active);b.onclick=fn;return b;};
      if(win&&!r.active){
        line("h3","Sau khi hạ thành");
        button("Đăng cơ, lập triều",()=>tt.game.modAction(MOD,TAKE,"king"));
        button("Đưa người khác lên ngôi, nhận chức Quốc sư",()=>tt.game.modAction(MOD,TAKE,"minister"));
        button("Không nhận ngôi",()=>tt.game.modAction(MOD,TAKE,"leave"));
      }
      if(valid){
        const [rank,cap]=courtTier(reign), next=COURT_TIERS[courtTierIndex(reign)+1];
        line("h3",reign.dynastyName+" · "+rank);
        line("p","Hoàng đế: "+title(r)+" · Niên hiệu "+reign.era);
        if(imperialLuckRow(r))line("p",imperialLuckRow(r));
        if(reign.case){
          const req=COURT_CASES[reign.case.kind];
          if(req){
            const chapter=root.ownerDocument.createElement("section");chapter.dataset.vktCourtScene="true";
            const heading=root.ownerDocument.createElement("h4");heading.textContent="Triều vụ: "+req.title;
            const picture=root.ownerDocument.createElement("img");
            const artByKind={revolt:["kinh_do","thanh","quan_ai"],invasion:["quan_ai","nui","song"],flood:["song","dam","thac"],
              drought:["dong","thon","linh_mach"],corruption:["thanh","kinh_do","phuong_thi"]};
            const node=courtTaleNode(story),order=artByKind[story.kind]??artByKind.revolt;
            const step=node?.step??0, route=story.route??0;
            const art=order[step===0?0:1+((step-1+route)%2)];
            picture.src="/img/canh/nen/"+art+".webp";picture.alt="Minh họa: "+req.title;picture.loading="lazy";
            picture.style.cssText="display:block;width:100%;max-height:160px;object-fit:cover;border-radius:6px";
            const copy=root.ownerDocument.createElement("p");
            copy.textContent=(node?.text??req.text)+" Hạn còn "+Math.max(0,story.by-Math.floor(r.nam))+" năm.";
            chapter.append(heading,picture,copy);root.append(chapter);
            if(old)slideStoryFrames(old,chapter);
            if(node&&r.viTri===reign.slot){
              const cost=courtCaseCost(reign,req);
              for(const opt of node.options){
                const tail=opt.id==="a"?" ("+cost.toLocaleString("vi")+" linh thạch)":opt.id==="b"?" (giảm ổn định)":"";
                button(opt.text+tail,()=>tt.game.modAction(MOD,DECIDE,opt.id));
              }
              button("Bỏ mặc triều vụ (quốc thế −"+req.penalty+")",()=>tt.game.modAction(MOD,DECIDE,"leave"));
            }
          }
        }
        line("p","Triều chính · Ổn định "+Math.round(Number(r.factionLive[reign.key].p)||0)+"/100 · Đã ban "+reign.orders+" chiếu");
        if(r.viTri!==reign.slot){line("p","Về Hoàng cung để thiết triều.");return;}
        button("Hộ bộ: Cứu tế (3k linh thạch)",()=>tt.game.modAction(MOD,ORDER,"relief"));
        button("Công bộ: Tu sửa đê đường (7k linh thạch)",()=>tt.game.modAction(MOD,ORDER,"works"));
        if(old&&!key)slideStoryFrames(old,null);
        line("h4","Công trình Hoàng triều");
        for(const [id,[name,price]] of Object.entries(COURT_WORKS)){
          const n=courtLevel(reign,id);
          const el=button(name+" · cấp "+n+"/"+cap+(n<cap?" · Nâng: "+(price*(n+1)).toLocaleString("vi")+" linh thạch":" · Tối đa"),
            ()=>tt.game.modAction(MOD,UPGRADE,id));
          el.disabled||=n>=cap||(r.nhanVat.linhThach??0)<price*(n+1);
        }
        if(next){
          const full=courtFull(reign);
          if(full)button("Thăng lên "+next[0]+" · Khí vận +"+next[2],()=>tt.game.modAction(MOD,PROMOTE));
          else line("p","Nâng toàn bộ công trình tới cấp "+cap+" để mở "+next[0]+".");
        }else line("p",courtFull(reign)?"Thánh Đô đã đạt tối đa.":"Thánh Đô là bậc cuối.");
      }
    }
    mod.ui.addPanel({id:"ngu_trieu",title:"Triều đình",mount(root){render(root);return tt.subscribe(()=>render(root));}});
    return ()=>{
      let queued=false;
      const check=()=>{
        if(queued)return;queued=true;
        queueMicrotask(()=>{
          queued=false;
          const s=tt.state(),r=s.run,reign=dataFor(r)[VKT_IMPERIAL_KEY];
          if(!reign||r.ketThuc||r.tran||r.active||s.saveLock||tt.game.locked)return;
          const year=Math.floor(r.nam);
          if(!playerImperialReign(r,reign.key)||isUpperMap(r.banDo)||reign.bonusPoints!==courtTier(reign)[2]||
            (reign.case?year>=reign.case.by:year>=(reign.nextCase??Infinity)))tt.game.modAction(MOD,SYNC);
        });
      };
      tt.subscribe?.(check);check();
      if(typeof document!=="undefined"&&document.body){
        const style=document.createElement("style");
        style.textContent='dd[data-vkt-court-luck],dd[data-vkt-court-luck]>*{font-size:0!important}dd[data-vkt-court-luck]::after{content:attr(data-vkt-court-luck);font-size:.85rem;line-height:1.35}';
        document.head.append(style);
        let frame=0;
        const draw=()=>{
          frame=0;
          const label=imperialLuckRow(tt.state().run);
          for(const dt of document.querySelectorAll(".hud-popup.bnv .bnv-ds dt")){
            const dd=dt.nextElementSibling;
            if(dd?.tagName!=="DD"||dt.textContent.trim()!=="Khí vận")continue;
            if(label){dd.dataset.vktCourtLuck=label;dd.setAttribute("aria-label",label);}
            else if(dd.hasAttribute("data-vkt-court-luck")){delete dd.dataset.vktCourtLuck;dd.removeAttribute("aria-label");}
          }
        };
        const redraw=()=>{if(!frame)frame=requestAnimationFrame(draw);};
        new MutationObserver(records=>{
          if(records.some(m=>m.target.parentElement?.closest(".bnv-ds")||
            [...m.addedNodes].some(el=>el.nodeType===1&&(el.classList.contains("bnv-ds")||el.querySelector(".bnv-ds")))))redraw();
        }).observe(document.body,{childList:true,subtree:true,characterData:true});
        tt.subscribe?.(redraw);redraw();
      }
      const registry=fx?.registry??fx?.__modPrivate?.registry, old=registry?.get?.("cong_pha_phu_de");
      if(typeof old!=="function"||typeof siege?.raidTargetHere!=="function"){mod.log("Lập triều: không tìm thấy kết quả công phá hoàng cung.");return;}
      registry.set("cong_pha_phu_de",function(value,ctx,...args){
        const r=ctx?.run,key=value==="diet"&&!ctx.readOnly&&r&&!isUpperMap(r.banDo)?siege.raidTargetHere(ctx):null;
        const before=key?.startsWith("royal:")?r.factionLive?.[key]?.dynasty:null;
        const result=old.call(this,value,ctx,...args);
        const court=before&&r.factionLive?.[key];
        if(court?.dynasty&&court.dynasty!==before&&!r.ketThuc&&court.fallen===undefined){
          r.modData={...r.modData,[MOD]:{...dataFor(r),[VKT_CROWN_WIN]:{key,since:court.dynasty.since,slot:r.viTri,head:court.head}}};
          notify("Hoàng cung đã thất thủ. Mở mục Triều đình để đăng cơ hoặc lập vua mới.");
        }
        return result;
      });
    };
  }

  const VKT_ERA_KEY="startEraV1";
  // Ming reign periods; the opening rolls no higher than year 20 or
  // the historical end of that era, whichever comes first.
  const VKT_ERAS=[
    ["Hồng Vũ",31],["Kiến Văn",4],["Vĩnh Lạc",22],["Hồng Hi",1],
    ["Tuyên Đức",10],["Chính Thống",14],["Cảnh Thái",7],["Thiên Thuận",8],
    ["Thành Hóa",23],["Hoằng Trị",18],["Chính Đức",16],["Gia Tĩnh",45],
    ["Long Khánh",6],["Vạn Lịch",48],["Thiên Khải",7],["Sùng Trinh",17]
  ];
  function pickStartingEra(seed){
    const key=String(seed)+"|nien-hieu-v1";
    const index=Math.floor(skyHash(key)*VKT_ERAS.length);
    return {index,year:1+Math.floor(skyHash(key+"|nam")*Math.min(20,VKT_ERAS[index][1]))};
  }
  function startingEraLabel(era){
    const item=VKT_ERAS[era?.index];
    if(!item||!Number.isInteger(era.year)||era.year<1||era.year>Math.min(20,item[1]))return "";
    return item[0]+(era.year===1?" nguyên niên":" năm thứ "+era.year);
  }
  function currentRoyalCalendar(life,world){
    if(!life||!world?.hasSlot?.(life.viTri)||!Number.isFinite(life.nam))return "";
    const slot=world.slot(life.viTri);
    if(!slot||slot.ngoaiHai||world.haven?.(life.viTri)||world.seaPoint?.(life.viTri))return "";
    const land=world.vktRoyalTerritory;
    const country=land?land.forSlot(life.viTri):world.info(life.viTri)?.quocGia;
    const key=country&&"royal:"+country, court=key&&life.factionLive?.[key], dynasty=court?.dynasty;
    if(!dynasty)return "";
    const records=(court.annals??[]).filter(a=>a?.[1]==="head"&&typeof a[2]==="string"&&
      Number.isFinite(a[0])&&a[0]<=life.nam&&(!Number.isFinite(dynasty.since)||a[0]>=dynasty.since));
    let last, match;
    for(const a of records){
      if(!last||a[0]>=last[0])last=a;
      if(a[2]===court.head&&(!match||a[0]>=match[0]))match=a;
    }
    const sovereign=playerImperialReign(life,key);
    const ruler=court.head??last?.[2]??"founding";
    // Some courts use virtual rulers until they are met; avoid materializing NPCs.
    const start=sovereign?.since??(court.head?match:last)?.[0]??dynasty.since;
    if(!Number.isFinite(start))return "";
    const year=Math.max(1,Math.floor(life.nam-start+1e-7)+1);
    const named=sovereign?(life.nhanVat?.ten??"Tân đế"):life.npc?.[ruler]?.ten??(ruler.startsWith("v:")?ruler.split(":").slice(2).join(":"):"");
    const eraIndex=Math.floor(skyHash([life.seed,key,dynasty.since,ruler].join("|")+"|nien-hieu-vua")*VKT_ERAS.length);
    const era=sovereign?.era??VKT_ERAS[eraIndex][0];
    const place=world.data?.quocGia?.find(row=>row.id===country)?.ten??dynasty.name??country;
    return {name:era,year,label:place+" · "+era+(year===1?" nguyên niên":" năm thứ "+year)+(named?" ("+named+")":"")};
  }

  function displayHudEra(local,born,year){
    if(local)return {name:local.name,year:local.year};
    if(!startingEraLabel(born)||!Number.isFinite(year))return null;
    return {name:VKT_ERAS[born.index][0],year:born.year+(Number.isFinite(born.at)?Math.max(0,Math.floor(year)-born.at):0)};
  }

  function installStartingEra(tt,mod){
    const ACTION=MOD+"_chon_nien_hieu_khoi_dau";
    let pending=null, queued=false, marker=null, clockNode=null;
    const style=document.createElement("style");
    style.textContent=`
      .hud-nam .so[data-vkt-regnal]{font-size:0;line-height:1;min-width:0}
      .hud-nam .so[data-vkt-regnal]::before{content:attr(data-vkt-regnal);display:block;font-size:clamp(14px,3vw,23px);line-height:1}
      .hud-nam .so[data-vkt-regnal]::after{content:attr(data-vkt-era);display:block;font-size:12px;line-height:1.2;white-space:normal;overflow-wrap:normal}
    `;
    const paintClock=(local,born,year)=>{
      const next=document.querySelector(".hud-trang-thai .hud-nam .so");
      const value=displayHudEra(local,born,year);
      if(clockNode&&(!value||clockNode!==next)){
        delete clockNode.dataset.vktRegnal;delete clockNode.dataset.vktEra;
        clockNode.removeAttribute("aria-label");clockNode=null;
      }
      if(!value||!next)return;
      clockNode=next;
      const text=String(value.year);
      if(next.dataset.vktRegnal!==text||next.dataset.vktEra!==value.name){
        next.dataset.vktRegnal=text;next.dataset.vktEra=value.name;
        next.setAttribute("aria-label","Năm "+text+" "+value.name);
      }
    };
    mod.addAction(ACTION,(ctx,_value,h)=>{
      const r=ctx.run,d=h.data()??{};
      if(!r?.ketThuc&&pending===ascIdentity(r)&&!startingEraLabel(d[VKT_ERA_KEY])){
        const era=pickStartingEra(pending);
        h.setData({...d,[VKT_ERA_KEY]:{...era,at:Math.floor(r.nam),born:r.xuatPhat??r.viTri}});
      }
      return "khong_tick";
    });
    const queue=()=>{
      if(queued)return;
      queued=true;
      queueMicrotask(()=>{
        queued=false;
        if(tt.phase!=="ready")return;
        const s=tt.state(),r=s.run;
        if(pending!==null&&pending===ascIdentity(r)&&!r.ketThuc&&!s.saveLock&&!tt.game.locked){
          if(!startingEraLabel(dataFor(r)[VKT_ERA_KEY])){
            try{tt.game.modAction(MOD,ACTION);}catch(_){}
          }
          if(startingEraLabel(dataFor(tt.state().run)[VKT_ERA_KEY]))pending=null;
        }
        const life=tt.state().run;
        const activeMortal=!!life&&!life.ketThuc&&!isUpperMap(life.banDo);
        const stored=activeMortal?dataFor(life)[VKT_ERA_KEY]:null;
        const born=stored??(activeMortal&&pending!==null&&pending===ascIdentity(life)?
          {...pickStartingEra(pending),at:Math.floor(life.nam),born:life.xuatPhat??life.viTri}:null);
        const era=startingEraLabel(born);
        const w=tt.game.env?.world;
        const founder=born?.born??life?.xuatPhat;
        const owner=id=>!id||!w?.hasSlot?.(id)?null:w.vktRoyalTerritory?.forSlot(id)??w.info(id)?.quocGia??null;
        const local=life&&!life.ketThuc&&!isUpperMap(life.banDo)?currentRoyalCalendar(life,w):"";
        const hasCourt=!!local&&life.viTri!==founder&&(!owner(founder)||owner(founder)!==owner(life.viTri));
        const royal=(!era||hasCourt)?local:null;
        paintClock(royal,era?born:null,life?.nam);
        const anchor=(royal||era)&&document.querySelector(".hud-trang-thai .hud-danh");
        if(!anchor){marker?.remove();marker=null;return;}
        if(!marker||marker.parentElement!==anchor){
          marker?.remove();
          marker=document.createElement("small");
          marker.className="hud-phu vkt-start-era";
          marker.style.cssText="display:block;flex:0 0 100%;line-height:1.3;grid-column:1/-1";
          anchor.append(marker);
        }
        const label=royal?.label??("Khởi đầu: "+era);
        if(marker.textContent!==label)marker.textContent=label;
      });
    };
    return ()=>{
      document.head.append(style);
      tt.on("runStart",()=>{
        const r=tt.state().run;
        pending=r&&!r.ketThuc&&!isUpperMap(r.banDo)&&typeof r.seed==="string"?ascIdentity(r):null;
        queue();
      });
      tt.subscribe(queue);
      document.addEventListener("vkt-royal-territory-ready",queue);
      new MutationObserver(records=>{
        if(records.some(x=>[...x.addedNodes].some(el=>el.nodeType===1&&
          (el.matches(".hud-danh,.hud-nam,.hud-nam .so")||el.querySelector(".hud-trang-thai .hud-danh,.hud-nam .so")))))queue();
      }).observe(document.body,{childList:true,subtree:true});
      queue();
    };
  }

  function installExtendedBreakthrough(tt,mod,ladder){
    const first=ladder.findIndex(row=>row.id==="hau_hoa_than_luyen_hu");
    if(first<0||typeof mod.patch!=="function")return;
    const module="core/progress/dot_pha";
    // The base table ends at Hóa Thần. Use its last coefficients only
    // when the native calculation actually returns an invalid extension row.
    try{mod.patch(module,"nguonTiLe",orig=>function(ctx,choice,...args){
      const rows=orig.call(this,ctx,choice,...args),r=ctx.run.nhanVat.canhGioi+1;
      if(r<first||!Array.isArray(rows))return rows;
      if(!rows.some(x=>!Number.isFinite(x.gt)))return rows;
      if(rows.some(x=>!Number.isFinite(x.gt)&&!["that_bai","thieu_dot","early"].includes(x.ma)))return rows;
      const early=rows.find(x=>x.ma==="early");
      const next=rows.filter(x=>!["cap","floor","early"].includes(x.ma)).map(x=>{
        if(Number.isFinite(x.gt))return x;
        if(x.ma==="that_bai")return {...x,gt:-.1*(Number(ctx.run.flags?.["dot_pha_that_bai."+r])||0)};
        return {...x,gt:.06*(Number(choice?.thieuDot)||0)};
      });
      const sum=next.reduce((a,x)=>a+x.gt,0), clamped=Math.max(0,Math.min(1,sum));
      if(sum!==clamped)next.push({ma:sum>1?"cap":"floor",ten:sum>1?"Kẹp về 100%":"Sàn 0%",gt:clamped-sum});
      if(early){
        const current=ctx.run.nhanVat;
        const earlyState=tt.core["progress/dot_pha"].trangThaiSom(current);
        const mult=earlyState===1?.8:.5;
        next.push({...early,gt:clamped*(mult-1)});
      }
      return next.filter(x=>x.gt!==0||x.ma==="goc");
    });}catch(e){mod.log("Không sửa được cách tính tỷ lệ đột phá mở rộng: "+e.message);}
    try{mod.patch(module,"lyDoChan",orig=>function(ctx,...args){
      const result=orig.call(this,ctx,...args);
      if(result!=="Quanh đây đang có biến, không sao tĩnh tâm")return result;
      return "Nơi này đang có biến cố. Hãy sang chỗ yên khác hoặc đợi biến cố kết thúc rồi xung kích lại";
    });}catch(e){mod.log("Không cập nhật được nhắc nhở khi xung kích: "+e.message);}
  }

  function installSkyRoute(tt,mod,gate,realms,broker){
    const SEEK=MOD+"_tien_lo_tim", BUY=MOD+"_tien_lo_tin", LIFT=MOD+"_tien_lo_tiep_dan", ROLL=MOD+"_tien_lo_nam";
    const factions=tt.core["world/faction_state"];
    const PERIOD=1000,WINDOW=100,IQ=30;
    const rnd=(r,k)=>skyHash(r.seed+"|tien-lo|"+k);
    const native=tt.core["progress/dot_pha"]?.resolveBreakthrough;
    const atGate=r=>!!r&&!r.ketThuc&&ascRank(r)===gate;
    const canSeek=r=>atGate(r)&&r.nhanVat.tieuCanhGioi>=2;
    const inPham=w=>!!w&&!isUpperMap(w.id);
    const notify=msg=>queueMicrotask(()=>vktToast(tt.ui,msg));
    const cache=new WeakMap();
    function labels(w,s){
      const d=w.diaDanh?.(s.id),i=w.info?.(s.id);
      return [s.kind,s.loai,s.dia_hinh,s.tags,s.ten,d?.kind,d?.loai,d?.type,d?.tags,d?.ten,i?.kind,i?.loai,i?.diaHinh,i?.ten].flat(2).filter(x=>typeof x==="string").map(normalize).join("|");
    }
    function getWindow(r,w){
      if(!canSeek(r)||!inPham(w)||!Number.isFinite(r.nam))return null;
      const offset=Math.floor(skyHash("tien-lo-calendar|"+w.id)*PERIOD), cycle=Math.floor((r.nam-offset)/PERIOD);
      if(r.nam>=cycle*PERIOD+offset+WINDOW)return null;
      if(!cache.has(w)){
        const land=(w.slots??[]).filter(s=>s?.id&&!s.ngoaiHai&&!s.xuat_phat);
        const ruins=land.filter(s=>/di.t[ií]ch|ph[eế].t[ií]ch|t[aà]n.t[ií]ch|c[oổ].m[oộ]|c[oổ].l[aă]ng|v[uư][oơ]ng.l[aă]ng/u.test(labels(w,s)));
        const wild=land.filter(s=>!w.diaDanh?.(s.id));
        cache.set(w,(ruins.length?ruins:wild.length?wild:land).map(s=>s.id).sort());
      }
      const slots=cache.get(w);
      return slots.length?{slot:slots[Math.floor(rnd(r,"ruin|"+w.id+"|"+cycle)*slots.length)],cycle}:null;
    }
    function city(w,slot){
      const s=w?.slot?.(slot);
      if(!s||s.ngoaiHai)return false;
      const k=labels(w,s);
      return /(?:^|\|)(?:thon|tran|thanh|kinh_do)(?:$|\|)|th[aà]nh|kinh.[dđ][oô]|th[iị].tr[aấ]n/u.test(k)
        || (!!w.diaDanh?.(slot)&&!/di.t[ií]ch|bi_canh|phe_tich|c[oổ].m[oộ]|lanh_dia_yeu|sao_huyet/u.test(k));
    }
    function bigSect(r,w,ctx){
      const a=r.tongMon;
      if(!a)return false;
      const id=typeof a==="string"?a:a.slot??a.id??a.key??a.place??a.sectId;
      const d=id?(factions?.placeAt?.(ctx,id)??w.diaDanh?.(id)):null;
      const dynamic=factions?.liveTang?.(ctx,d);
      if(dynamic)return dynamic==="dai_tong_mon";
      return [a.kind,a.loai,a.type,a.cap,d?.kind,d?.loai,d?.type,d?.tang].includes("dai_tong_mon");
    }
    function tryFind(ctx,h,fromEvent){
      const {run:r,world:w}=ctx,d=h.data()??{}, open=getWindow(r,w);
      if(!open||d.skyFound||open.slot!==(fromEvent?(r.active?.slot??r.viTri):r.viTri))return;
      const cs=r.nhanVat.chiSo??{},iq=count(cs.ngo_tinh),luck=count(cs.khi_van),year=Math.floor(r.nam);
      const key=open.cycle+":"+year;
      if(d.skyTried===key)return;
      const next={...d,skyTried:key};
      if(iq>=IQ&&rnd(r,"find|"+key)<Math.min(.65,.03+luck*.007+(iq-IQ)*.003)){
        next.skyFound={year,slot:open.slot};notify("Ngươi đã tìm được Tiên Lộ.");
      }else if(!fromEvent)notify(iq<IQ?"Trận văn quá khó hiểu. Ngộ tính chưa đủ.":"Dấu vết đã tắt. Cơ duyên chưa tới.");
      h.setData(next);
    }
    mod.addFinishHook((ctx,h)=>{
      const a=ctx.run.active, e=a&&ctx.content.encounters.get(a.id);
      if(e&&(e.kind==="bi_canh"||/co_mo|vuong_lang|phe_tich|truyen_thua_co_tu/u.test(a.id)))tryFind(ctx,h,true);
    });
    mod.addAction(SEEK,(ctx,_arg,h)=>{if(!ascBusy(ctx.run))tryFind(ctx,h,false);return "khong_tick";});
    broker?.register("sky",{
      quote(r,w){const open=getWindow(r,w),d=dataFor(r);
        return open&&!d.skyFound&&d.skyHint?.cycle!==open.cycle?{...open,key:w.id+"|"+open.cycle}:null;},
      hint(_r,w,q){const region=rumorLand(w,q.slot);return "Có lời đồn linh khí ngược chiều quanh tàn tích cổ"+(region?" "+region:"")+". Khi ánh trời đổi sắc, cứ để ý những vết trận đã phai.";},
      state(_r,_w,q,_d,entry){return {skyHint:{cycle:q.cycle,text:entry.text}};}
    });
    mod.addAction(BUY,(ctx,_arg,h)=>broker?.buy(ctx,"sky",h)??"khong_tick");
    let annualKey=null;
    const queued=[];
    let draining=false;
    tt.on("timePass",ev=>{
      const r=tt.state().run;
      if(!r||!Number.isFinite(ev?.year)||!Number.isFinite(ev?.years)||ev.years<=0)return;
      queued.push({year:ev.year,years:ev.years,life:ascIdentity(r)});
      if(draining)return;
      draining=true;
      queueMicrotask(()=>{
        draining=false;
        for(const entry of queued.splice(0)){
          const s=tt.state(),g=tt.game;
          if(!s.run||s.saveLock||g.locked||!atGate(s.run)||!inPham(g.env.world)||ascIdentity(s.run)!==entry.life)continue;
          if(Math.floor(entry.year+1e-7)<=Math.floor(entry.year-entry.years+1e-7))continue;
          annualKey=entry;
          try{g.modAction(MOD,ROLL,entry);}finally{annualKey=null;}
        }
      });
    });
    mod.addAction(ROLL,(ctx,ev,h)=>{
      const {run:r,world:w}=ctx,n=r.nhanVat,d=h.data()??{};
      if(!annualKey||ev?.year!==annualKey.year||ev?.years!==annualKey.years||!inPham(w)||!atGate(r)||r.realmTrip||d.skyOffer)return "khong_tick";
      const last=Math.min(Math.floor(r.nam+1e-7),Math.floor(ev.year+1e-7));
      const first=Math.max(Math.floor(ev.year-ev.years+1e-7)+1,(d.skyYear??-Infinity)+1);
      if(last<first)return "khong_tick";
      const opts=skyClaims(n,(n.tuVi??0)+1e-7>=realms.tuViCan(gate,3),bigSect(r,w,ctx),r.thienKieuBang?.ds?.[0]?.id==="nguoi_choi",moodOf(r),!!(count(n.tuiDo?.[HEAVEN_GIFT])+count(n.choCat?.[HEAVEN_GIFT])+count(dataFor(r).phamGradeVault?.[HEAVEN_GIFT])||dataFor(r).heavenGiftGrantedV10));
      const next={...d,skyYear:last};
      for(let y=first;y<=last&&opts.length&&!next.skyOffer;y++)
        for(const [k,p] of opts)if(rnd(r,"escort|"+k+"|"+y)<p){next.skyOffer=k;notify(ESCORTS[k]+" đã tới tiếp dẫn.");break;}
      h.setData(next);
      return "khong_tick";
    });
    let forcing=false;
    mod.modify("breakthroughChance",({realm,value})=>forcing&&realm===gate+1?1:value);
    mod.addAction(LIFT,(ctx,_arg,h)=>{
      const {run:r,world:w}=ctx,d=h.data()??{},k=d.skyOffer;
      if(!Object.hasOwn(ESCORTS,k)||!inPham(w)||!atGate(r)||r.nhanVat.tieuCanhGioi<3||ascBusy(r)||typeof native!=="function")return "khong_tick";
      h.setData({...d,skyEscort:k,skyOffer:null});
      forcing=true;
      try{native(ctx,{dan:[],thieuDot:0});}
      finally{forcing=false;if(ascRank(r)!==gate+1)h.setData({...h.data(),skyEscort:null,skyOffer:k});}
      return "khong_tick";
    });
    function render(line,r){
      if(!canSeek(r))return;
      const w=tt.game.env.world,d=dataFor(r),open=getWindow(r,w);
      const button=(title,id)=>{const b=line("button",title);b.type="button";b.disabled=ascBusy(r);b.onclick=()=>tt.game.modAction(MOD,id);};
      if(d.skyFound)line("p","Tiên Lộ: đã tìm thấy.");
      else{
        line("p","Phi thăng bình thường cần tìm Tiên Lộ.");
        if(open&&open.slot===r.viTri)button("Dò dấu vết tại tàn tích",SEEK);
        if(open&&d.skyHint?.cycle===open.cycle){
          const region=rumorLand(w,open.slot);
          line("p","Tin Tiên Lộ: "+(d.skyHint.text??("Linh khí có dấu lạ quanh một tàn tích"+(region?" "+region:"")+".")));
        }else{
          const quote=broker?.quote(r,w,"sky");
          if(quote)button("Mua lời đồn Tiên Lộ · "+rumorMoney(quote.price)+" linh thạch",BUY);
        }
      }
      if(Object.hasOwn(ESCORTS,d.skyOffer))button("Theo "+ESCORTS[d.skyOffer]+" lên Tiên Giới",LIFT);
    }
    return {render,ordinaryOK:r=>ascRank(r)!==gate||(canSeek(r)&&!!dataFor(r).skyFound)};
  }
  const VOID_LEAD=1000,VOID_SECT_LEAD=100,VOID_WINDOW=100,VOID_W=1920,VOID_H=1080;
  function voidCalendar(previous,now,rankOK,hasSect){
    const fresh=()=>({starts:now+VOID_LEAD,phase:"pending",rumor:true,sect:false});
    if(!previous)return {next:fresh(),signals:["rumor"]};
    const next={...previous},signals=[];
    if(next.phase==="pending"){
      if(now>=next.starts){
        if(!rankOK)return {next:fresh(),signals:["rumor"]};
        if(now>=next.starts+VOID_WINDOW){
          next.phase="expired";signals.push("expired");
        }else{
          next.phase="active";signals.push("active");
        }
      }else if(hasSect&&!next.sect&&now>=next.starts-VOID_SECT_LEAD){
        next.sect=true;signals.push("sect");
      }
    }else if(next.phase==="active"&&now>=next.starts+VOID_WINDOW){
      next.phase="expired";signals.push("expired");
    }
    // Warn anew after a quiet interval; the incursion itself always lasts one hundred years.
    if((next.phase==="expired"||next.phase==="closed")&&!next.foe&&now>=next.starts+2000)
      return {next:fresh(),signals:["rumor"]};
    return {next,signals};
  }
  // Route guides traced on the two 10× maps: edge ridges, ravines and the mapped trails below them.
  // Branches begin only once the parent reaches the matching fork.
  const VOID_TRACKS={
    pham:[
      [[0,94,[[137,242],[181,259],[222,320],[260,365],[295,418],[311,470],[351,504],[401,516],[440,495]]],
       [35,98,[[295,418],[268,459],[252,518],[257,580],[291,633],[318,646]]],
       [55,99,[[351,504],[375,563],[402,608],[449,635],[485,619]]]],
      [[0,92,[[475,140],[490,175],[516,207],[536,254],[543,305],[573,342],[627,365],[660,410]]],
       [30,98,[[543,305],[506,335],[462,365],[433,410],[427,460],[460,510]]],
       [54,99,[[627,365],[661,328],[711,315],[752,347],[784,384]]]]
    ],
    tien:[
      [[0,96,[[734,147],[707,180],[674,230],[646,262],[610,303],[568,337],[513,358],[461,391],[416,422]]],
       [37,98,[[610,303],[623,359],[656,409],[696,461],[717,507]]],
       [61,99,[[513,358],[534,420],[555,466],[541,517],[516,558]]]],
      [[0,95,[[116,137],[119,194],[156,249],[188,307],[228,346],[280,368],[317,420],[349,477],[376,533]]],
       [36,98,[[228,346],[192,400],[186,459],[207,510],[231,560]]],
       [56,99,[[317,420],[358,403],[407,410],[445,481],[478,530]]]]
    ]
  };
  function voidInLand(x,y,poly){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  function voidRoute(w,upper,index){
    const geo=w?.geoV22, coast=geo?.coast;
    if(!geo?.tenfold||!Array.isArray(coast)||coast.length<3||!geo.box?.every(Number.isFinite))return null;
    const [x,y,wi,h]=geo.box, rows=VOID_TRACKS[upper?"tien":"pham"][index];
    if(!rows)return null;
    const lines=rows.map(([start,end,points])=>{
      const coords=points.map(([u,v])=>[x+u*wi/1000,y+v*h/1000]);
      let distance=0;
      const nodes=coords.map(([u,v],i)=>{
        if(i)distance+=Math.hypot(u-coords[i-1][0],v-coords[i-1][1]);
        return [u,v,distance];
      });
      return {start,end,nodes,length:distance};
    });
    for(let j=1;j<lines.length;j++){
      const [u,v]=lines[j].nodes[0],fork=lines[0].nodes.find(p=>p[0]===u&&p[1]===v);
      if(fork)lines[j].start=Math.ceil(lines[0].end*fork[2]/lines[0].length);
    }
    return {coast,lines,scale:upper?.85:1};
  }
  function voidRoutePoint(line,d){
    const nodes=line.nodes;let j=1;
    while(j<nodes.length-1&&d>nodes[j][2])j++;
    const [a,b,m]=nodes[j-1],[c,e,n]=nodes[j];
    const t=(d-m)/Math.max(.001,n-m),k=Math.hypot(c-a,e-b)||1;
    return [a+(c-a)*t,b+(e-b)*t,(c-a)/k,(e-b)/k];
  }
  function voidRibbon(route,state,year){
    const age=Math.max(0,Math.floor(year-state.starts+1e-8));
    const out=[];
    for(let i=0;i<route.lines.length;i++){
      const line=route.lines[i];if(age<line.start)continue;
      const progress=Math.max(0,Math.min(1,(age-line.start)/(line.end-line.start)));
      const tip=Math.min(line.length,(i?4:14)+progress*(line.length-(i?4:14)));
      const step=Math.max(6,tip/44),samples=[],n=Math.max(1,Math.ceil(tip/step));
      for(let j=-1;j<=n+1;j++){
        const d=j===-1?-11:j===n+1?tip+10:j*tip/n;
        const [x,y,dx,dy]=voidRoutePoint(line,d);
        const amp=(i?9:15)+Math.min(1,age/99)*(i?8:12);
        const taper=j===-1||j===n+1?.12:j===0||j===n?.6:1;
        const a=amp*taper*route.scale;
        const l=a*(1+.24*Math.sin(d*.094+i)+.13*Math.cos(d*.17));
        const r=a*(.88+.22*Math.cos(d*.076+i)+.15*Math.sin(d*.27));
        samples.push({x,y,dx,dy,l,r});
      }
      out.push(samples);
    }
    return out;
  }
  function voidBanks(samples,size){
    return [...samples.map(p=>[p.x-p.dy*p.l*size,p.y+p.dx*p.l*size]),
      ...samples.slice().reverse().map(p=>[p.x+p.dy*p.r*size,p.y-p.dx*p.r*size])];
  }
  const VOID_RUMOR="Kẻ Đưa Tin hạ giọng: «Từ ngoài cửu thiên, có thứ đang gõ vào vách giới. Một nghìn năm nữa, vách ấy sẽ nứt. Thấy đất ngả tím mà chim thú lặng tiếng, chớ lầm đó là điềm lành.»";
  function installVoidInvasion(tt,mod,ladder,gate,broker){
    const rankHoa=ladder.findIndex(x=>x.id==="hoa_than");
    if(rankHoa<0)return;
    const EV="ev."+MOD+"_vuc_ngoai",CHECK=MOD+"_vuc_ngoai_here",FIGHT=MOD+"_vuc_ngoai_fight";
    const fx=tt.core["kernel/effects"]?.applyEffects;
    if(typeof fx!=="function")return;
    const eligible=(r,w)=>!!r&&!r.ketThuc&&!r.realmTrip&&Number.isFinite(r.nam)&&r.banDo===w?.id;
    const info=(r,w)=>dataFor(r).voidInvasion?.[w?.id];
    const save=(r,w,p)=>{const d=dataFor(r);(r.modData??={})[MOD]={...d,voidInvasion:{...d.voidInvasion,[w.id]:p}};};
    const land=(w,p)=>!!p?.id&&!p.ngoaiHai&&!p.an&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
      (!isUpperMap(w.id)||realmZone(w,p.id)==="tien");
    const active=(r,w)=>{const p=info(r,w);return eligible(r,w)&&ascRank(r)>=rankHoa&&p?.phase==="active"&&r.nam>=p.starts&&r.nam<p.starts+VOID_WINDOW&&p.edgeV===2&&p.slot&&p;};
    const routeCache=new WeakMap();
    function trail(w,index){
      const geo=w?.geoV22;if(!geo)return null;
      let q=routeCache.get(geo);if(!q){q=new Map();routeCache.set(geo,q);}
      if(!q.has(index))q.set(index,voidRoute(w,isUpperMap(w.id),index));
      return q.get(index);
    }
    broker?.register("void",{
      quote(r,w){const p=active(r,w);return p?{key:w.id+"|"+p.starts,slot:p.slot}:null;},
      hint(_r,w,q){const region=rumorLand(w,q.slot);return "Nghe đâu rặng núi"+(region?" "+region:" ngoài rìa")+" có bóng tím lẫn vào khe đá. Chim thú đã bỏ đi, mà khe núi vẫn như đang thở.";}
    });
    function affects(r,w,id){
      const p=active(r,w),to=p&&w.hasSlot?.(id)&&w.slot(id),route=p&&trail(w,p.track);
      if(!route||!land(w,to)||!voidInLand(to.x,to.y,route.coast))return false;
      return voidRibbon(route,p,r.nam).some(branch=>voidInLand(to.x,to.y,voidBanks(branch,1.18)));
    }
    vktLongevityVoidByEngine.set(tt,affects);
    function choose(r,w,p){
      const candidates=[];
      for(let i=0;i<2;i++){
        const route=trail(w,i);if(!route)continue;
        const line=route.lines[0],samples=[];
        for(let d=0;d<Math.min(180,line.length);d+=10)samples.push(voidRoutePoint(line,d));
        const slots=w.slots.filter(s=>land(w,s)&&!s.xuat_phat&&voidInLand(s.x,s.y,route.coast))
          .map(s=>[s,Math.min(...samples.map(([x,y])=>Math.hypot(x-s.x,y-s.y)))])
          .sort((a,b)=>a[1]-b[1]||String(a[0].id).localeCompare(String(b[0].id)));
        if(slots[0]&&slots[0][1]<75)candidates.push({track:i,slot:slots[0][0].id});
      }
      if(!candidates.length)return null;
      return candidates[Math.floor(skyHash(r.seed+"|vuc-ngoai|"+w.id+"|"+p.starts)*candidates.length)]??null;
    }
    const log=(ctx,msg)=>fx([{log:msg}],ctx);
    function update(ctx){
      const {run:r,world:w}=ctx;
      if(ctx.readOnly||!eligible(r,w))return;
      const prev=info(r,w);
      const {next,signals}=voidCalendar(prev,r.nam,ascRank(r)>=rankHoa,!!r.tongMon);
      const migrate=next.phase==="active"&&next.edgeV!==2;
      if(!signals.length&&!migrate)return;
      if(signals.includes("active")||migrate){
        // The route lives on the actual atlas, not the substitute canvas while art is loading.
        const origin=choose(r,w,next);
        if(!origin)return;
        Object.assign(next,origin,{edgeV:2});
      }
      save(r,w,next);
      for(const action of signals){
        if(action==="rumor")log(ctx,VOID_RUMOR);
        if(action==="sect"){
          const years=Math.max(1,Math.ceil(next.starts-r.nam));
          log(ctx,`Truyền lệnh tông môn: «Còn ${years} năm trước khi vách giới nứt. Đệ tử thu xếp trở về, lo hộ sơn trận. Khi thấy ma khí tím đen, không được tự tiện vượt qua.»`);
        }
        if(action==="active")log(ctx,"Nơi rặng núi ngoài rìa lục địa, ma khí tím đen rịn ra từ khe đá. Vực Ngoại Thiên Ma đã đến. Khe nứt sẽ mở trong một trăm năm; mỗi năm ma khí lại lấn sâu thêm.");
        if(action==="expired")log(ctx,"Một trăm năm đã qua. Khe Vực Ngoại khép miệng; ma khí còn sót lại tan khỏi địa đồ.");
      }
    }
    mod.addContent({"encounters/vkt_vuc_ngoai.yaml":[{
      id:EV,kind:"su_kien",weight:0,ten:"Vực Ngoại Thiên Ma xâm nhập",requires:{[CHECK]:true},
      text:"Mây tím bám thấp trên sườn núi. Trong khe nứt, một bóng đen lặng lẽ rút linh khí khỏi mạch đất. Bên kia màn sương thoáng hiện một đường sáng, rồi tắt.",
      choices:[{text:"Nghênh chiến Vực Ngoại Thiên Ma",effects:[{[FIGHT]:true}]},{text:"Lui khỏi vùng ma khí",effects:[]}]
    }]});
    mod.addCondition(CHECK,(_x,ctx)=>affects(ctx.run,ctx.world,ctx.run.viTri)&&!info(ctx.run,ctx.world)?.foe);
    mod.addEffect(FIGHT,(_x,ctx,_result,h)=>{
      const {run:r,world:w}=ctx,p=active(r,w);
      if(!p||p.foe||r.active?.id!==EV||!affects(r,w,r.viTri))return;
      const rank=Math.min(ladder.length-1,Math.max(rankHoa,ascRank(r)));
      const foe=h.createNpc({realm:rank,subRealm:Math.min(3,r.nhanVat.tieuCanhGioi??0),gender:"nam",place:r.viTri,name:"Vực Ngoại Thiên Ma",template:"npc.tan_tu_cao_tham"});
      if(!foe||!r.npc?.[foe])return;
      save(r,w,{...p,foe});
      fx([{combat:foe,muc:"boss",ten:"Vực Ngoại Thiên Ma",bat_buoc:true}],ctx);
    });
    function completeCombat(ctx){
      const {run:r,world:w}=ctx,p=info(r,w);
      if(!eligible(r,w)||!p?.foe)return;
      const outcome=ctx.modEvents?.find(e=>e.name==="combatEnd"&&e.payload?.enemies?.includes(p.foe));
      if(!outcome)return;
      const won=outcome.payload.result==="win";
      save(r,w,{...p,foe:null,phase:won?"closed":p.phase});
      const foe=r.npc?.[p.foe];if(foe){foe.song=false;foe.chuaGap=true;}
      if(!won)return;
      log(ctx,"Thiên Ma đã bị đánh tan. Khe nứt mất chỗ bám, ma khí rút khỏi vùng đất.");
      const d=dataFor(r),iq=count(r.nhanVat.chiSo?.ngo_tinh),luck=count(r.nhanVat.chiSo?.khi_van);
      if(!isUpperMap(w.id)&&ascRank(r)===gate&&r.nhanVat.tieuCanhGioi>=2&&!d.skyFound&&iq>=30&&
        skyHash(r.seed+"|vuc-ngoai-co-duyen|"+w.id+"|"+p.starts)<Math.min(.35,.06+luck*.006+(iq-30)*.003)){
        r.modData[MOD]={...d,skyFound:{year:r.nam,slot:r.viTri}};
        log(ctx,"Nơi khe nứt khép lại, ngươi ngộ ra một đoạn Tiên Lộ. Có đường lên trời, nhưng vẫn phải tự vượt Độ Kiếp.");
      }
    }
    tt.on("combatEnd",()=>{});
    mod.modify("placeActivities",({slot,value})=>{
      if(tt.phase!=="ready")return value;
      const r=tt.state().run,w=tt.game?.env?.world;
      return slot===r?.viTri&&affects(r,w,slot)&&!info(r,w)?.foe&&!value.some(v=>v.id===EV)?[...value,{id:EV,kind:"tien_ich",group:"khac"}]:value;
    });
    mod.modify("mapTooltip",({slot,value})=>{
      if(tt.phase!=="ready")return value;
      const r=tt.state().run,w=tt.game?.env?.world;
      return affects(r,w,slot)?[...value,"Vực Ngoại Thiên Ma chiếm đóng"]:value;
    });
    return ()=>{
      const g=tt.game,act=g.act;
      if(typeof act==="function")g.act=function(fn,...args){
        if(typeof fn!=="function")return act.call(this,fn,...args);
        return act.call(this,ctx=>{const result=fn(ctx);completeCombat(ctx);update(ctx);return result;},...args);
      };
      mod.ui.addSlot("mapLayer",{id:"vuc_ngoai_tim_den",mount(layer,api){
        const {Graphics}=api.pixi,map=api.map,gfx=new Graphics(),air=new Graphics(),clip=new Graphics();
        layer.eventMode=gfx.eventMode=air.eventMode=clip.eventMode="none";
        gfx.label="Vực Ngoại: lớp tím đen";air.label="Vệt gió và tà khí";layer.addChild(clip,gfx,air);gfx.mask=clip;
        const reduced=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
        const pulse=globalThis.performance?.now?.()??0;
        let wasReduced=null,hadAir=false;
        function stroke(p0,p1,p2,p3,color,alpha,width){
          if(alpha<.025)return;
          const [x,y]=p0;
          air.moveTo(x,y).bezierCurveTo(...p1,...p2,...p3).stroke({width,color,alpha,cap:"round"});
        }
        function renderAir(r,shapes,route){
          const still=!!reduced?.matches;
          if(still&&wasReduced&&hadAir===!!shapes?.length)return false;
          wasReduced=still;hadAir=!!shapes?.length;
          air.clear();
          if(still||!r||r.ketThuc)return true;
          const n=((globalThis.performance?.now?.()??0)-pulse)/1000;
          // Four short low-opacity wisps travel independently over the terrain.
          for(let i=0;i<4;i++){
            const speed=34+i*9,period=7.3+i*.91;
            const cycle=(n+i*2.07)/period,turn=Math.floor(cycle),t=cycle-turn;
            const seed=r.seed+"|wind|"+i+"|"+turn;
            const x=90+skyHash(seed+"|x")*1400+t*speed*period*.55;
            const y=95+skyHash(seed+"|y")*835+Math.sin(t*4+i)*11;
            const l=34+skyHash(seed+"|length")*36;
            const a=Math.pow(Math.sin(t*Math.PI),2)*.27;
            stroke([x,y],[x+l*.37,y-5],[x+l*.62,y-7],[x+l,y-3],0xe9e1cb,a,1.45);
            if(i%2===0)stroke([x+9,y+7],[x+l*.36,y+4],[x+l*.62,y+2],[x+l*.81,y+4],0xe9e1cb,a*.55,1);
          }
          // Corruption exhales inward from its front; each curl dissolves into clean air.
          if(shapes?.length){
            for(let i=0;i<7;i++){
              const row=shapes[i%shapes.length],f=(n/(2.6+i*.26)+i*.381)%1;
              const j=Math.max(0,row.length-2-(i%3)),p=row[j],d=f*(26+5*(i%3)),o=9*Math.sin(n*.7+i);
              const c=(u,v)=>[p.x+p.dx*u-p.dy*v,p.y+p.dy*u+p.dx*v];
              const p0=c(-5+d*.5,o),p1=c(4+d,o+10),p2=c(13+d,o-11),p3=c(20+d,o+2);
              if(!voidInLand(...p3,route.coast))continue;
              const alpha=Math.pow(Math.sin(f*Math.PI),1.3);
              stroke(p0,p1,p2,p3,0x21102e,.54*alpha,3.2-f*1.5);
              stroke(c(-5+d*.5,o+1.1),p1,p2,p3,0xb571dd,.55*alpha,1.3);
            }
          }
          return true;
        }
        let drawn=null,lastAir=-Infinity,shapes=[],drawnCoast=null;
        function polygon(g,points,color,alpha){
          for(let i=0;i<points.length;i++){if(i)g.lineTo(...points[i]);else g.moveTo(...points[i]);}
          g.closePath().fill({color,alpha});
        }
        const render=()=>{
          const r=api.state().run,w=tt.game?.env?.world,p=active(r,w),route=p&&trail(w,p.track);
          const key=route?w.id+":"+p.track+":"+p.starts+":"+Math.floor(r.nam-p.starts+1e-8):"off";
          const changed=key!==drawn||(route?.coast??null)!==drawnCoast;
          if(changed){
            drawn=key;gfx.clear();
            if((route?.coast??null)!==drawnCoast){
              drawnCoast=route?.coast??null;clip.clear();
              if(drawnCoast)polygon(clip,drawnCoast,0xffffff,1);
            }
            shapes=route?voidRibbon(route,p,r.nam):[];
            for(const [size,color,alpha] of [[1.60,0x8e51b8,.12],[1.34,0x682c91,.27],[1.10,0x451268,.53],[.82,0x230930,.62],[.52,0x100619,.63]])
              for(const branch of shapes)polygon(gfx,voidBanks(branch,size),color,alpha);
          }
          const t=globalThis.performance?.now?.()??0,animate=t-lastAir>=64||changed;
          const airChanged=animate&&renderAir(r,shapes,route);
          if(animate)lastAir=t;
          if(!changed&&!airChanged)return;
          map.requestRender();
        };
        const off=tt.subscribe(render);const timer=setInterval(()=>{if(!globalThis.document?.hidden)render();},70);render();
        return ()=>{clearInterval(timer);if(typeof off==="function")off();gfx.mask=null;clip.destroy();gfx.destroy();air.destroy();};
      }});
    };
  }

  const DAO_FRAGMENT_BASES=["item.am_diem_han_thi_chuong","item.am_duong_giao_thai_kinh","item.au_duong_linh_xa_thu","item.bach_co_phe_than","item.bach_khoi_tam_kinh","item.bach_mai_han_huong_quyet","item.bach_nguyet_toai_am","item.bang_kinh_ho_than_quyet","item.bao_phac_quyet","item.bich_lien_ho_phap","item.bich_truc_phan_chan","item.co_lan_tinh_tam_kinh","item.cot_lao_khon_hon","item.cuu_chuyen_huyen_hoa_cong","item.da_hanh_quyet","item.da_tuc_quyet","item.dan_ha_liet_diem_quyet","item.dan_hoa_chi","item.dia_hoa_on_lo_kinh","item.dia_mach_tu_linh_kinh","item.dien_mau_quyet","item.doan_mai_te_kich","item.doan_sinh_huyet_dao","item.doan_truong_chi_phap","item.doat_nguyen_ma_kinh","item.doc_co_chan_kinh","item.doc_co_co_hong_kiem","item.doc_hat_cong","item.dong_bi_thiet_cot","item.dong_phuong_han_nguyet_chi","item.duong_quy_kinh","item.giao_huyet_doc_trao","item.ha_hau_thu_tho_quyet","item.hac_anh_phan_khong","item.hac_sat_thi_giap","item.han_chung_thiet_cot_cong","item.han_chung_trao","item.hang_ma_chuong","item.hien_vien_tran_nhac_kiem","item.hoa_huyet_dai_phap","item.hoa_van_chuong","item.hoang_chung_nhiep_phach","item.hoi_phong_chuong","item.huyen_bang_tam_kinh","item.huyen_tan_kinh","item.huyet_co_bi_kinh","item.huyet_trao_cong","item.huyet_trieu_quyet","item.kho_moc_phung_xuan_quyet","item.khu_khoi_thuat","item.kim_cot_ngoc_tuy","item.kim_cuong_hang_ma_chuong","item.kim_dao_doat_am","item.kim_dao_khu_khoi_lenh","item.kim_dao_muc_thu_kinh","item.kim_suong_luyen_khi_kinh","item.kim_tuyet_thien_kinh","item.lam_chuong_tam_kinh","item.le_tinh_hoa_lo_kinh","item.liet_dia_quyen","item.liet_hoa_doan_cot","item.linh_kiem_dan_tam_kinh","item.linh_van_ngung_dan_quyet","item.loi_am_phan_tam_kinh","item.loi_nguc_quyet","item.loi_toi_cot_phap","item.luu_lien_doan_giap","item.luu_van_kiem_phap","item.luyen_phach_tam_kinh","item.ma_ho_doat_huyet_trao","item.ma_ho_thon_sat_kinh","item.me_tung_toa_co_tran","item.mi_anh_toa_tam_dao","item.minh_tuyen_tinh_kinh","item.mo_dung_pha_quan_kiem","item.muc_yeu_kinh","item.nam_cung_chi_thuy_kinh","item.ngan_mong_khoi_kinh","item.nghe_thuong_mi_vu","item.nghich_trieu_quyen","item.ngung_trieu_kinh","item.phan_nhac_kiem_quyet","item.phe_tam_doc_chi","item.phi_diep_thu","item.phi_sa_gian_kim_kinh","item.phieu_nhu_bo","item.phuc_ma_kim_cuong_quyen","item.phuc_thu_an_quyet","item.phuong_duc_doat_khi","item.phuong_duc_kiem_tam_kinh","item.quan_trieu_kinh","item.quy_phong_quyet","item.quy_tinh_phe_hon","item.quy_xa_trien_thu","item.suong_nhan_ngung_than_kinh","item.tai_than_tu_van_kinh","item.tam_hoi_chung_kiem","item.thai_chung_doat_tinh","item.than_ha_xung_tran_hong","item.thanh_loi_quyet","item.thanh_ngoc_tinh_phu","item.thi_sat_chan_kinh","item.thi_vuong_hieu_lenh","item.thien_ngoc_han_tuy_kinh","item.thiet_giap_thi_cong","item.thiet_khoi_thu_quan","item.thieu_hon_quyet","item.thu_thuy_kiem_quyet","item.thuc_phach_trao","item.thuy_ha_luyen_than_kinh","item.thuy_hac_kinh_khong","item.thuy_hoa_giao_kiem","item.thuy_hoa_tuong_te_kinh","item.thuy_moc_truong_thanh_kinh","item.tich_long_chan_hong","item.tien_dan_ho_menh_quyet","item.tien_dao_khoi_tam_kinh","item.tien_phach_tran_hon_phu","item.tinh_phuong_ho_tran","item.toa_long_thu","item.tran_ai_kiem_tran","item.trieu_am_toai_thach_quyen","item.trong_son_quyet","item.truy_menh_an","item.tu_cot_thuc_giap_cong","item.tu_huyen_me_tran","item.tuy_phong_quyet","item.tuyet_dao_bang_hoa_kinh","item.tuyet_dao_phong_son_tran","item.tuyet_lac_mai_kiem","item.u_chung_khu_thi_lenh","item.van_dao_phuc_ma_chuong","item.van_dao_thu_doat","item.van_duoc_tam_kinh","item.van_hai_kiem_tran","item.van_moc_truong_sinh_quyet","item.van_thu_te_minh","item.van_tinh_phu_vu","item.vo_thuong_thu","item.vu_van_thiet_ky_thuong","item.xich_tuoc_phu_luc"];
  const DAO_CAVE_ODDS=[.75,.19,.05,.008,.0017,.00029,.00001];
  const DAO_CAVE_PERIOD=120,DAO_CAVE_SPAN=32;
  const DAO_CAVE_TITLES=["Kim Đan","Nguyên Anh","Hóa Thần","Luyện Hư","Hợp Thể","Đại Thừa","Độ Kiếp"];
  function codexHalf(row,id){
    const halve=v=>Number.isFinite(v)&&v>0?v*.5:v;
    const numeric=(v,ignore=new Set())=>Array.isArray(v)?v.map(x=>numeric(x,ignore)):
      v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,ignore.has(k)?x:numeric(x,ignore)])):halve(v);
    const power=new Set(["uy","hoi","controlChance","chance","ratio","amount","flat","heal","damage","power","hpRatio","ceilRatio","perStack"]);
    const negatives=new Set(["cost","phi","turns","shieldTurns","controlTurns","maxStacks","stacks","tang","lenh","mark","kind","scope","loai","ten","id","nac","hieu","base"]);
    function effects(o){
      if(Array.isArray(o))return o.map(effects);
      if(!o||typeof o!=="object")return o;
      return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,negatives.has(k)?v:
        power.has(k)?(k==="ratio"&&Number.isFinite(v)&&v>1?1+(v-1)*.5:halve(v)):
        typeof v==="object"&&v!==null?effects(v):v]));
    }
    return {...row,id,ten:row.ten+" (Tàn khuyết)",
      mo_ta:"Địa phẩm tàn quyển. Chỉ còn một nửa hiệu quả của bản hoàn chỉnh. "+(row.mo_ta??""),
      ...(Number.isFinite(row.linh_luc)?{linh_luc:halve(row.linh_luc)}:{}),
      ...(row.bi_dong?{bi_dong:numeric(row.bi_dong)}:{}),
      ...(row.chieu?{chieu:effects(row.chieu)}:{})};
  }
  // Regrade only down-ranked fragments. The complete book and the native
  // catalogue keep their original data, even if they share an archetype.
  function balanceCodexFragment(base,row,id,catalogue){
    const normalized=base.pham_cap>row.pham_cap;
    const grade=normalized?Math.min(3,row.pham_cap):row.pham_cap;
    const fragment=codexHalf({...row,pham_cap:grade},id);
    const labels=["","Phàm","Hoàng","Huyền","Địa","Thiên","Tiên","Thần","Bất Diệt"];
    const tone=normalized?"Sức mạnh và giá trị được giới hạn theo công pháp cùng phẩm.":"Chỉ còn một nửa hiệu quả của bản hoàn chỉnh.";
    fragment.mo_ta=(labels[grade]??"")+" phẩm tàn quyển. "+tone+" "+(base.mo_ta??"");
    if(!normalized)return fragment;
    const style=it=>it.ngu_linh?.loai??"";
    const role=it=>it.chieu?.dang??"passive";
    const peers=catalogue.filter(it=>it.pham_cap===grade);
    const same=peers.filter(it=>style(it)===style(row)&&role(it)===role(row));
    const roleOnly=peers.filter(it=>role(it)===role(row));
    const group=same.length?same:roleOnly.length?roleOnly:peers;
    if(!group.length)return fragment;
    const prices=group.map(it=>it.gia).sort((a,b)=>a-b);
    fragment.gia=Math.min(fragment.gia,prices[(prices.length-1)>>1]);
    const top=xs=>Math.max(...xs.filter(Number.isFinite),0);
    const clip=(value,refs)=>{
      if(typeof value==="number")return value<=0?value:Math.min(value,top(refs));
      if(!value||Array.isArray(value)||typeof value!=="object")return value;
      return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,clip(v,refs.map(r=>r?.[k]))]));
    };
    fragment.canh_gioi=Math.min(fragment.canh_gioi??0,top(group.map(it=>it.canh_gioi)));
    if(Number.isFinite(fragment.linh_luc))fragment.linh_luc=clip(fragment.linh_luc,group.map(it=>it.linh_luc));
    if(fragment.bi_dong)fragment.bi_dong=clip(fragment.bi_dong,group.map(it=>it.bi_dong));
    // Preserve the identity and mechanics of the move; align supported
    // numeric power and spirit cost with native techniques of this role.
    if(fragment.chieu){
      const move=fragment.chieu, copies=group.map(it=>it.chieu).filter(Boolean), tuned={...move,hoi:row.chieu.hoi};
      const limits=["uy","phi","controlChance"];
      for(const k of limits){
        const max=top(copies.map(x=>x[k]));
        if(max&&Number.isFinite(tuned[k]))tuned[k]=Math.min(tuned[k],max);
      }
      if(Array.isArray(move.effects))tuned.effects=move.effects.map(fx=>{
        if(!fx?.kind)return fx;
        const comparable=copies.flatMap(ch=>ch.effects??[]).filter(x=>x?.kind===fx.kind);
        if(!comparable.length)return fx;
        const out={...fx};
        for(const k of ["chance","ratio","amount","flat","heal","damage","power","hpRatio","ceilRatio","perStack"]){
          const max=top(comparable.map(x=>x[k]));
          if(max&&Number.isFinite(out[k]))out[k]=Math.min(out[k],max);
        }
        return out;
      });
      fragment.chieu=tuned;
    }
    return fragment;
  }
  function installCodexAuctionPrice(tt,mod,ids){
    const path="core/encounter/auction", native=tt.src?.[path];
    if(!ids.size||typeof native?.lotBasePrice!=="function"||!Object.getOwnPropertyDescriptor(native,"consignBase")?.set)return;
    try{mod.patch(path,"consignBase",orig=>function(ctx,id,...rest){
      const paid=ctx?.run?.auctionBought?.[id];
      if(!ids.has(id)||!Array.isArray(paid)||!paid.length)return orig.call(this,ctx,id,...rest);
      const ceiling=native.lotBasePrice(ctx,id);
      if(!Number.isFinite(ceiling)||ceiling<=0||!paid.some(p=>p>ceiling))return orig.call(this,ctx,id,...rest);
      // Both the quote and the sale use this path. Leave historical payments intact.
      return orig.call(this,{...ctx,run:{...ctx.run,auctionBought:{...ctx.run.auctionBought,
        [id]:paid.map(p=>Math.min(p,ceiling))}}},id,...rest);
    });}catch(e){console.warn("Định giá tàn quyển:",e);}
  }
  function codexCaveRank(roll){let total=0;for(let i=0;i<DAO_CAVE_ODDS.length;i++){total+=DAO_CAVE_ODDS[i];if(roll<total)return i;}return DAO_CAVE_ODDS.length-1;}
  function codexCanEnter(player,owner){return Number.isFinite(player)&&Number.isFinite(owner)&&owner-player<2;}
  function installHermitCodices(tt,mod,ladder,gate,broker){
    const positions=["ket_dan","nguyen_anh","hoa_than","hau_hoa_than_luyen_hu","hau_hoa_than_hop_the","hau_hoa_than_dai_thua","hau_hoa_than_do_kiep"]
      .map(id=>ladder.findIndex(row=>row.id===id));
    if(positions.some(x=>x<0)||positions.at(-1)!==gate)return ()=>{};
    const docs=[],fragments=new Map(),origins=new Map(),fragmentRuntime=new Map();
    const exportIds=new Set(DAO_FRAGMENT_BASES);
    try{for(const id of tt.yaml?.list?.("item.")??[])exportIds.add(id);}catch(_){}
    // Register legal original templates first; apply fragment effects in ready.
    const catalogue=[...exportIds].map(id=>mod.original(id)).filter(it=>
      it?.loai==="cong_phap"&&it.gia>0&&!quynhItems.has(it.id));
    const repriced=new Set();
    for(const id of exportIds){
      const base=mod.original(id),row=projectMortalGear(base);
      if(row?.loai!=="cong_phap"||quynhItems.has(id)||base.pham_cap!==4&&row.pham_cap!==4)continue;
      const frag="item."+MOD+"_tan_quyen_"+id.slice(5);
      let copy=balanceCodexFragment(base,row,frag,catalogue);
      if(base.pham_cap>copy.pham_cap&&copy.gia<base.gia)repriced.add(frag);
      if(VKT_ENABLE_ITEM_REWORK&&row.pham_cap===4)fragments.set(id,frag);
      else copy={...copy,tag:[...new Set([...(copy.tag??[]),"chi_khai_bao"])]};
      origins.set(frag,id);
      fragmentRuntime.set(frag,copy);
      docs.push({...base,id:frag,ten:copy.ten,mo_ta:copy.mo_ta,tag:copy.tag??[]});
    }
    installCodexAuctionPrice(tt,mod,repriced);
    const EV=MOD+"_dong_phu_toa_hoa_",CHECK=MOD+"_cua_toa_hoa",OPEN=MOD+"_xem_cam_che",TAKE=MOD+"_nhan_chuyen_thua";
    const eventId=i=>"ev."+EV+i, skillset=coreWith(tt,"diaDanhTong"), inv=coreWith(tt,"nhanVaoTui");
    const fx=tt.core["kernel/effects"]?.applyEffects;
    const places=new WeakMap(), cache=new WeakMap();
    const ready=()=>tt.game?.env;
    let tx=null,rewarding=false;
    const pham=(r,w)=>!!r&&!r.ketThuc&&!isUpperMap(r.banDo??w?.id);
    const caveRun=(r,w)=>pham(r,w)&&r.banDo===w?.id&&!r.realmTrip&&Number.isFinite(r.nam);
    const gameCtx=()=>tx??(ready()?{run:tt.state().run,world:ready().world,content:ready().content}:null);
    function getCave(r,w){
      if(!VKT_ENABLE_ITEM_REWORK&&!r?.active?.id?.startsWith("ev."+EV))return null;
      if(!caveRun(r,w))return null;
      const epoch=Math.floor(r.nam/DAO_CAVE_PERIOD), key=[r.seed,w.id,epoch].join("|"),pick=s=>skyHash(key+"|toa-hoa|"+s);
      const first=epoch*DAO_CAVE_PERIOD+Math.floor(pick("offset")*77);
      if(r.nam<first||r.nam>=first+DAO_CAVE_SPAN||dataFor(r).lastHermitCave===key||pick("open")>=.30)return null;
      if(!places.has(w)){
        const land=(w.slots??[]).filter(p=>p.id&&!p.an&&!p.ngoaiHai&&!p.xuat_phat);
        const ruins=land.filter(p=>{
          const d=w.diaDanh?.(p.id)??w.info?.(p.id)?.diaDanh;
          return ["di_tich","phe_tich","bi_canh","dong_phu","nui","hang"].includes(d?.loai)||/động phủ|cổ mộ|tàn tích|sơn động/u.test(normalize(d?.ten));
        });
        places.set(w,(ruins.length?ruins:land.filter(p=>!p.dia_danh)).map(p=>p.id).sort());
      }
      const pool=places.get(w);if(!pool.length)return null;
      const i=codexCaveRank(pick("owner"));
      return {key,slot:pool[Math.floor(pick("place")*pool.length)],i,owner:positions[i],fortune:pick("fortune"),pick};
    }
    function inheritance(ctx,q){
      const catalog=ctx?.content?.items;
      if(!catalog)return null;
      if(!cache.has(ctx.content)){
        cache.set(ctx.content,[...Map.prototype.values.call(catalog)].filter(x=>x.loai==="cong_phap"&&!origins.has(x.id)&&
          !quynhItems.has(x.id)&&!x.thuoc&&!(x.tag??[]).some(t=>["chi_khai_bao","rieng_bi_canh","nghich"].includes(t))));
      }
      const fit=cache.get(ctx.content).filter(x=>(x.canh_gioi??0)<=q.owner);
      const best=Math.max(0,...fit.map(x=>Number(x.pham_cap)||1));
      const list=fit.filter(x=>(Number(x.pham_cap)||1)===best);
      list.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
      return list[Math.floor(q.pick("inheritance")*list.length)];
    }
    broker?.register("hermit",{
      quote(r,w,ctx){const q=getCave(r,w);return q?{key:q.key,slot:q.slot,itemId:inheritance(ctx,q)?.id}:null;},
      hint(_r,w,q){const region=rumorLand(w,q.slot);return "Có người thấy linh khí tắt lịm quanh một sơn động"+(region?" "+region:"")+". Tro lạnh mà trận văn chưa mờ. Có lẽ chủ nhà đã đi xa.";}
    });
    const caveAt=(ctx,i)=>{const q=getCave(ctx.run,ctx.world);return q?.i===i&&q.slot===ctx.run.viTri?q:null;};
    mod.addCondition(CHECK,(arg,ctx)=>{
      const q=caveAt(ctx,arg?.i);
      return !!q&&(arg.mode==="seen"||(arg.mode==="enter")===codexCanEnter(ascRank(ctx.run),q.owner));
    });
    mod.addEffect(OPEN,(i,ctx)=>{
      const q=caveAt(ctx,i);if(!q||codexCanEnter(ascRank(ctx.run),q.owner))return;
      queueMicrotask(()=>{
        const live=tt.state().run;
        if(live?.active?.id!==eventId(i)||document.querySelector("dialog[data-vkt-hermit-seal][open]"))return;
        const d=document.createElement("dialog");d.dataset.vktHermitSeal="true";d.setAttribute("aria-label","Cấm chế động phủ");
        const {note}=heavenPaper(d,"Cấm chế động phủ","vkt-hermit-paper");
        const p=document.createElement("p");p.textContent="Ở đây có tu sĩ "+DAO_CAVE_TITLES[i]+" tọa hóa. Cấm chế vẫn còn, tu vi của ngươi quá thấp, không thể vào.";note.append(p);
        const row=document.createElement("div");row.className="vkt-ascension-actions";
        const btn=document.createElement("button");btn.type="button";btn.textContent="Lui lại";btn.onclick=()=>d.close();row.append(btn);note.append(row);
        d.addEventListener("close",()=>d.remove(),{once:true});
        document.body.append(d);try{d.showModal();}catch(_){d.remove();}
      });
    });
    mod.addEffect(TAKE,(i,ctx,_e,h)=>{
      const r=ctx.run,q=caveAt(ctx,i);
      if(!q||!codexCanEnter(ascRank(r),q.owner)||r.active?.id!==eventId(i)||typeof inv?.nhanVaoTui!=="function")return;
      const luck=count(r.nhanVat.chiSo?.khi_van),wit=count(r.nhanVat.chiSo?.ngo_tinh);
      const chance=Math.min(.85,.27+i*.07+Math.min(.16,(luck+wit)*.002));
      if(q.fortune>=chance){
        h.setData({...h.data(),lastHermitCave:q.key});
        fx?.([{log:"Trong động phủ chỉ còn tro lạnh. Truyền thừa đã tán."}],ctx);return;
      }
      const found=inheritance(ctx,q);
      if(!found){h.setData({...h.data(),lastHermitCave:q.key});return;}
      const total=()=>count(r.nhanVat.tuiDo?.[found.id])+count(r.nhanVat.choCat?.[found.id]);
      const before=total(),enc=ctx.enc,drop=enc?.hang;
      // A native encounter with a shop inventory must not silently store the reward on its shelf.
      if(drop)return;
      try{rewarding=true;inv.nhanVaoTui(ctx,found.id,1,"other");}finally{rewarding=false;}
      if(total()<=before){
        fx?.([{log:"Túi không còn chỗ. Quyển công pháp vẫn ở động phủ."}],ctx);return;
      }
      h.setData({...h.data(),lastHermitCave:q.key});
      fx?.([{log:"Trong hộp đá còn một bản "+found.ten+" nguyên vẹn."+(count(r.nhanVat.choCat?.[found.id])?" Túi đầy, sách đã vào mục đồ chờ cất.":"")}],ctx);
    });
    mod.addContent({"items/vkt_tan_quyen.yaml":docs,"encounters/vkt_dong_phu_toa_hoa.yaml":positions.map((_,i)=>({
      id:eventId(i),kind:"su_kien",weight:0,ten:"Động phủ tọa hóa",requires:{[CHECK]:{i,mode:"seen"}},
      text:"Ở đây có tu sĩ "+DAO_CAVE_TITLES[i]+" tọa hóa. Trận văn còn sáng dưới lớp bụi, trong động phủ có thể còn truyền thừa.",
      choices:[
        {text:"Xem cấm chế",requires:{[CHECK]:{i,mode:"blocked"}},effects:[{[OPEN]:i},{repeat_choices:true}]},
        {text:"Qua cấm chế, tìm truyền thừa",requires:{[CHECK]:{i,mode:"enter"}},effects:[{[TAKE]:i}]},
        {text:"Rời đi",effects:[]}
      ]
    }))});
    mod.modify("placeActivities",({slot,value})=>{
      if(tt.phase!=="ready")return value;
      const c=gameCtx(),q=c&&getCave(c.run,c.world),id=q&&eventId(q.i);
      return slot===q?.slot&&c.run.viTri===slot&&!value.some(v=>v.id===id)?[...value,{id,kind:"tien_ich",group:"khac"}]:value;
    });
    mod.modify("mapTooltip",({slot,value})=>{
      if(tt.phase!=="ready")return value;
      const c=gameCtx(),q=c&&getCave(c.run,c.world);
      return slot&&slot===c?.run?.viTri&&slot===q?.slot?[...value,"Động phủ tọa hóa"]:value;
    });
    return ()=>{
      const liveItems=tt.game?.env?.content?.items;
      if(!liveItems)return;
      for(const [id,fragment] of fragmentRuntime)if(liveItems.has(id))liveItems.set(id,fragment);
    };
  }

  const VKT_ROAMING_BEAST_ENCOUNTERS=["ev.bc_dt_kiep_loi_xua_thu","ev.bc_dt_o_thu_giu_bao","ev.bc_gac_cong_dem_tuyet","ev.bc_hd_bang_nut","ev.bc_hd_bao_cat","ev.bc_hd_bong_ung","ev.bc_hd_cuu_kiem_khach","ev.bc_hd_dai_yeu_ve_hang","ev.bc_hd_danh_hoi_linh_khi","ev.bc_hd_gau_thuc_giac","ev.bc_hd_linh_duoc_chin","ev.bc_hd_soi_vay","ev.bc_hd_thu_me_tim_con","ev.bc_hd_thuy_yeu_keo_nguoi","ev.bc_hd_to_nhen","ev.bc_hd_tuan_son","ev.bc_thu_trieu_pha_cong","ev.bc_yeu_thu_so_cui","ev.bc_yeu_thu_vao_lang","ev.bq_bang_tim_hoi_am","ev.bq_dp_thu_dao_vach","ev.bq_dp_yeu_doi_dat","ev.bq_ho_suong_tanh","ev.bq_ho_tieng_hat","ev.bq_mac_cat_dong","ev.bq_mac_chuot_mo","ev.bq_rung_hoi_am","ev.bq_rung_to_nhen","ev.bq_son_bong_ung","ev.bq_son_chu_hang","ev.bq_yv_bay_nho","ev.bq_yv_tuan_lanh_dia","ev.chu_o_hang_trong","ev.chu_o_lanh_tho","ev.dc_bay_vay_lua_trai","ev.dc_bui_ram_dong","ev.dc_canh_bang_che_troi","ev.dc_cat_sut","ev.dc_hang_tru_bao_tuyet","ev.dc_suong_do","ev.dc_tho_san_chay_toi","ev.dc_thuy_quai_keo_chan","ev.dc_ung_sa_xuong","ev.hd_bang_ai_bang_thu_phi","ev.hd_bang_bai_nga_cu_tuong","ev.hd_bang_hang_hung_ngu_dong","ev.hd_bang_sam_duoi_bang","ev.hd_dao_dao_troi","ev.hd_dao_duong_da_duoi_trieu","ev.hd_dao_hai_thi","ev.hd_dy_bai_xac_sau_trieu","ev.hd_dy_hai_vuong_tranh_mach","ev.hd_dy_lang_duoi_mach_can","ev.hd_dy_thu_trieu_dau_song","ev.hd_dy_thuong_doan_giua_trieu","ev.hd_dy_vuong_chiem_mach","ev.hd_dy_vuong_trong_thuong","ev.hd_dy_yeu_su_thu_cong","ev.hd_ho_bia_tren_mai_rua","ev.hd_ho_giao_thuc_day","ev.hd_ho_ly_ngu_do_kiep","ev.hd_mac_chuot_buon_mo","ev.hd_mac_di_chi_duoi_cat","ev.hd_mac_mo_than_giu_nuoc","ev.hd_rung_cay_thanh_tinh","ev.hd_rung_cho_dem_yeu","ev.hd_rung_ken_nguoi","ev.hd_rung_vo_ho","ev.hd_son_dai_yeu_thuc_giac","ev.hd_son_yeu_nup_tranh_kiep","ev.hd_son_yeu_ruoc_dau","ev.hd_yeu_dem_quy","ev.hd_yeu_do_hoa_hinh","ev.hd_yeu_hoc_lam_nguoi","ev.hd_yeu_hung_loi_the","ev.hd_yeu_lang_vuong_mo_ban","ev.hd_yeu_non_bam_theo","ev.hd_yeu_ranh_gioi","ev.hd_yeu_tu_binh","ev.hd_yeu_van_bat_up","ev.hd_yeu_xu_an","ev.khoi_loi_ai_co","ev.khoi_loi_cam_che_co","ev.khoi_loi_lo_luyen_thi","ev.lc_thu_du_bai_lau","ev.linh_duoc_canh_giu","ev.linh_duoc_canh_giu_manh","ev.lm_thu_giu_mat_mach","ev.ls_di_san_cung_tho","ev.thon_soi_ve_lang","ev.tran_phu_xe_dem","ev.yeu_thu_lang_thang"];
  const VKT_BEAST_MOUNTAINS=new Set(["son_mach","nui","doi_nui","doi","dinh","khe_nui","son_coc"]);
  const VKT_BEAST_PLAINS=new Set(["hoang_nguyen","dong_bang","binh_nguyen","dong_co","dong_hoang"]);
  function vktBeastTerrain(ctx,slot,danger){
    const w=ctx?.world,r=ctx?.run;
    if(!slot||!r||!w?.hasSlot?.(slot))return "none";
    const p=w.slot(slot),i=w.info(slot);
    if(p.ngoaiHai||p.haven||w.haven?.(slot))return "none";
    const terrain=[i?.diaHinh,p.dia_hinh,i?.diaDanh?.loai].flat();
    if(terrain.includes("tu_dia")||terrain.some(t=>VKT_BEAST_MOUNTAINS.has(t))||
       danger?.mucHiem?.(danger.doChenh?.(ctx,r,slot))?.id==="tu_dia")return "wild";
    return terrain.some(t=>VKT_BEAST_PLAINS.has(t))?"plain":"none";
  }
  function installBeastTerritory(tt,mod){
    const danger=tt.core["encounter/do_hiem"]??coreWith(tt,"doChenh");
    const engine=tt.core["encounter/encounter"]??coreWith(tt,"registerVarHook");
    const gate=MOD+"_dia_hinh_yeu_thu",weakId="ev."+MOD+"_quai_nho_binh_nguyen";
    const weak="enemy."+MOD+"_dong_thu";
    const isWild=(ctx,slot)=>vktBeastTerrain(ctx,slot,danger)==="wild"&&!vktMortalBeastRun(ctx);
    const patch={};
    for(const id of VKT_ROAMING_BEAST_ENCOUNTERS){
      if(id===WINTER_GATE||storyIds.includes(id))continue;
      const row=mod.original(id);if(!row)continue;
      const choices=(row.choices??[]).map(c=>({...c,requires:{...c.requires,[gate]:"wild"}}));
      // Old saves may already have a roaming encounter queued there.
      choices.push({text:"Rời đi",effects:[]});
      patch[id]={requires:{...row.requires,[gate]:"wild"},choices};
    }
    mod.addCondition(gate,(mode,ctx)=>{
      const slot=ctx.noi||ctx.enc?.slot||ctx.run?.viTri;
      const land=vktBeastTerrain(ctx,slot,danger);
      if(mode==="wild")return land==="wild"&&!vktMortalBeastRun(ctx);
      if(land==="wild"&&mode==="plain")return vktMortalBeastRun(ctx);
      if(mode==="outside")return land!=="wild";
      // No global RNG consumption when refreshing or inspecting the map.
      return land==="plain"&&skyHash(ctx.run.seed+"|plain-beast|"+ctx.world.id+"|"+slot+"|"+Math.floor(ctx.run.nam))<.05;
    },{describe:()=>"Yêu thú thường chỉ xuất hiện ở đồi núi và Tử Địa."});
    if(Object.keys(patch).length)mod.patchContent(patch);
    mod.addContent({
      "enemies/vkt_dong_thu.yaml":[{
        id:weak,loai:"yeu_thu",ten:"Tiểu Dã Thử",mo_ta:"Dã thú đồng cỏ, chưa có tu vi.",canh_gioi:0,tieu_canh_gioi:0,
        tag:[SMALL_BEAST_TAG],chieu:["chieu.can_xe"],than_phap:3,he_so_suc:{khi_huyet:.50,sat_thuong:.50},roi:[]
      }],
      "encounters/vkt_quai_nho_binh_nguyen.yaml":[{
        id:weakId,kind:"chien_dau",ten:"Quái nhỏ ven đường",weight:1,limits:{hoi_chieu_nam:3},tags:{noi:["hoang_da","son_thuy"]},
        requires:{[gate]:"plain"},vars:{quai:{from:"enemy",loai:"yeu_thu",ids:[weak],tag:[SMALL_BEAST_TAG]}},
        text:"Cỏ ven lối mòn khẽ động. Một con dã thử nhỏ ló ra, trên mình chẳng có chút yêu khí.",
        choices:[{text:"Xua dã thử",effects:[{combat:"{quai}"}]},{text:"Đi tiếp",effects:[]}]
      }]
    });
    // Native bế quan can start the generic wanderer directly, bypassing encounter eligibility.
    // The exact live selector keeps this guard away from quests and other mods' selectors.
    const marked=ctx=>ctx.content?.encounters?.get("ev.yeu_thu_lang_thang");
    const allow=(ctx,v,slot)=>{
      const row=marked(ctx);
      return row?.requires?.[gate]!=="wild"||row.vars?.yeu_thu!==v||isWild(ctx,slot);
    };
    engine?.registerVarHook?.({chot:allow,gan:(ctx,_key,v,slot)=>allow(ctx,v,slot)});
  }
  const SMALL_BEAST_RANK=-1, SMALL_BEAST_TAG="rieng_bi_canh", SMALL_BEAST_LABEL="Quái nhỏ";
  const SMALL_BEAST_QUEST="ev."+MOD+"_dep_o_quai_nho";
  const smallBeastEnemyId=suffix=>"enemy."+MOD+"_tieu_"+suffix;
  const SMALL_BEAST_DEFS=[
    [smallBeastEnemyId("son_thu"),"Tiểu Sơn Thử","Mấy con chuột núi bới tung thóc của dân làng."],
    [smallBeastEnemyId("moc_yeu"),"Tiểu Mộc Yêu","Một đám mầm cây dị hóa quấn ngang lối mòn."],
    [smallBeastEnemyId("da_ho"),"Tiểu Dã Hồ","Một bầy hồ ly nhỏ lẻn xuống phá chuồng gia cầm."]
  ];
  const SMALL_BEAST_IDS=new Set(SMALL_BEAST_DEFS.map(([id])=>id));
  const SMALL_ROAMER="enemy."+MOD+"_dong_thu";
  const isSmallBeast=id=>id===SMALL_ROAMER||SMALL_BEAST_IDS.has(id);
  function vktMortalBeastRun(ctx){
    const r=ctx?.run;
    return !!r&&!r.ketThuc&&r.nhanVat?.canhGioi===0&&phamRelicRealm(ctx);
  }
  function vktGuaranteedSmallBattle(ctx,req){
    return vktMortalBeastRun(ctx)&&!req?.coLuat&&!req?.tower&&!ctx.run.tran?.pvp&&!ctx.run.tran?.devTest&&
      isSmallBeast(req?.enemyId)&&(req.kem??[]).every(x=>isSmallBeast(x.enemyId));
  }
  function installMortalBeastCombat(tt,mod){
    const combat=tt.core["combat/combat"]??coreWith(tt,"setCombatHandler");
    const enemies=coreWith(tt,"timDich"),text=coreWith(tt,"resolveRef");
    const log=tt.core["kernel/context"]?.log??coreWith(tt,"baoNguoiChoi")?.log;
    if(!Array.isArray(combat?.combatGuards)||typeof combat?.taoRequest!=="function"||typeof combat?.finishCombat!=="function"){
      mod.log("Chưa nạp được luật Quái nhỏ cho Phàm Nhân.");return;
    }
    combat.combatGuards.push((ctx,target,effect)=>{
      if(!vktMortalBeastRun(ctx)||ctx.readOnly||effect?.co_luat)return false;
      const resolve=ref=>{const token=typeof ref==="string"?/^\{(\w+)\}$/.exec(ref.trim()):null;
        return text?.resolveRef?.(ctx,ref)??(token?ctx.enc?.vars?.[token[1]]:ref);};
      const blocked=[resolve(target),...(Array.isArray(effect?.kem)?effect.kem:[]).map(x=>resolve(x.id))]
        .some(id=>id&&!isSmallBeast(id)&&(ctx.content?.enemies?.get(id)??enemies?.timDich?.(ctx,id))?.loai==="yeu_thu");
      if(blocked){
        if(ctx.enc?.nodeFlags)for(const id of ["won","lost","fled","enemy_fled"])delete ctx.enc.nodeFlags[id];
        log?.(ctx,"Phàm Nhân chỉ có thể đối chiến với Quái nhỏ.");
      }
      if(blocked)return true;
      if(!isSmallBeast(resolve(target))||vktNewbieProtected(ctx))return false;
      const req=combat.taoRequest(ctx,target,effect??{},ctx.rngFor?.(MOD+":small-battle"));
      if(!vktGuaranteedSmallBattle(ctx,req))return false;
      if(ctx.enc?.nodeFlags)for(const id of ["won","lost","fled","enemy_fled"])delete ctx.enc.nodeFlags[id];
      combat.finishCombat(ctx,req,{thang:true,tuTran:false,finalHpRatio:1,
        fallenEnemies:[req.enemyId,...(req.kem??[]).map(x=>x.enemyId)]});
      return true;
    });
  }
  const beastQuestRank=row=>SMALL_BEAST_IDS.has(row?.id)?SMALL_BEAST_RANK:row?.canh_gioi;
  function sectBoardRanks(rank,max){
    if(!Number.isInteger(rank)||rank<0)return [];
    const slots=rank<max?[rank+1,rank,rank]:[rank,rank];
    for(let d=1;d<=3;d++)slots.push(Math.max(SMALL_BEAST_RANK,rank-d));
    return slots;
  }
  function sectBoardRankChoices(preferred,cap){
    if(preferred>=cap)return [preferred];
    return [preferred,...Array.from({length:cap+1},(_,i)=>cap-1-i).filter(x=>x>=SMALL_BEAST_RANK&&x!==preferred)];
  }
  function installSectBoardRanks(tt,mod,ladder){
    const FX=MOD+"_dien_nhiem_vu_can_canh",board=coreWith(tt,"buildBounty");
    const kernel=tt.core["kernel/effects"],check=coreWith(tt,"checkCondition")?.checkCondition;
    const originals=["ev.nhiem_vu_tong_mon","ev.dien_nhiem_vu_khach"];
    if(typeof board?.buildBounty!=="function"||typeof board?.bountyRealm!=="function"||typeof kernel?.suspend!=="function")return;
    const smallBounty={bang:"tong_mon",ten:"Dẹp ổ quái ở {dia_danh}",cong_hien:6,han:2};
    mod.addContent({
      "enemies/vkt_quai_nho.yaml":SMALL_BEAST_DEFS.map(([id,ten,mo_ta])=>({
        id,ten,mo_ta,loai:"yeu_thu",canh_gioi:0,tieu_canh_gioi:0,tag:[SMALL_BEAST_TAG],
        chieu:["chieu.can_xe"],than_phap:5,he_so_suc:{khi_huyet:.50,sat_thuong:.50},roi:[]
      })),
      "encounters/vkt_quai_nho.yaml":[{
        id:SMALL_BEAST_QUEST,kind:"chien_dau",ten:"Dẹp ổ quái nhỏ",weight:0,
        vars:{quai:{from:"enemy",loai:"yeu_thu",ids:[...SMALL_BEAST_IDS],tag:[SMALL_BEAST_TAG],canh_gioi:[0,0]}},
        text:"Dọc lối mòn, {quai} và đồng loại đang quấy phá. Chúng là lũ quái nhỏ, chưa có tu vi.",
        choices:[
          {text:"Dẹp ổ quái",effects:[{combat:"{quai}",ten:"{quai} ("+SMALL_BEAST_LABEL+")"},{treo_thuong_xong:true,if:"won"}]},
          {text:"Rời đi",effects:[]}
        ]
      }]
    });
    mod.addEffect(FX,(_v,ctx,_effect,h)=>{
      const r=ctx.run,slot=r.viTri,cap=r.nhanVat?.canhGioi;
      if(!ctx.enc||!Number.isInteger(cap)||!ctx.world.hasSlot?.(slot))return;
      const d=h.data()??{},here=(r.noiChon??={})[slot]??((r.noiChon)[slot]={}),old=d.sectBoardCycle;
      const protectedNow=vktNewbieProtected(ctx);
      const beat=Math.floor(r.nam/4),stamp=["3-2-1-v2",r.banDo,slot,cap,beat,protectedNow?1:0].join("|");
      if(old?.[slot]===stamp&&Array.isArray(here.treoThuong?.viec)){
        here.treoThuong.nam=r.nam;
        kernel.suspend(ctx,"treo_thuong",{loai:"tong_mon"});return;
      }
      const rows=[...ctx.content.encounters.values()].filter(e=>{
        if(e.treo_thuong?.bang!=="tong_mon"||e.treo_thuong.ngoai_vu)return false;
        const rank=e.tags?.canh_gioi;
        if(Array.isArray(rank)&&(cap<rank[0]||cap>rank[1]))return false;
        return typeof check!=="function"||!e.requires||check(e.requires,{...ctx,enc:void 0,noi:slot});
      });
      const jobs=[],reserved=(r.viecNhan??[]).filter(x=>x?.slot);
      const realms=cap===0?(protectedNow?[]:Array(3).fill(SMALL_BEAST_RANK)):sectBoardRanks(cap,ladder.length-1);
      const small=ctx.content.encounters.get(SMALL_BEAST_QUEST);
      for(const [i,preferred] of realms.entries()){
        const occupied=[...reserved,...jobs];
        const ordered=rows.slice().sort((a,b)=>skyHash(r.seed+"|sect-job|"+stamp+"|"+i+"|"+a.id)-skyHash(r.seed+"|sect-job|"+stamp+"|"+i+"|"+b.id));
        let task;
        search:for(const rank of cap===0?[SMALL_BEAST_RANK]:sectBoardRankChoices(preferred,cap)){
          const lower=rank===SMALL_BEAST_RANK;
          const candidates=lower?(small?[{...small,treo_thuong:smallBounty}]:[]):ordered;
          for(const radius of [1,2,3,4,6]){
            for(const row of candidates){
              const offer=board.buildBounty(ctx,row,slot,occupied,lower?0:rank,radius);
              if(!offer||occupied.some(x=>x.slot===offer.slot||x.id===offer.id))continue;
              if(lower){
                if(offer.enc!==SMALL_BEAST_QUEST||!SMALL_BEAST_IDS.has(offer.vars?.quai))continue;
                const cut=offer.ten.lastIndexOf(" · ");
                task={...offer,ten:(cut>=0?offer.ten.slice(0,cut):offer.ten)+" · "+SMALL_BEAST_LABEL};
              }else if(board.bountyRealm(ctx,r,offer)===rank)task=offer;
              if(task)break search;
            }
          }
        }
        if(task)jobs.push(task);
      }
      here.treoThuong={nam:r.nam,viec:jobs};
      const stamps={...(old??{}),[slot]:stamp};
      const keys=Object.keys(stamps);for(const k of keys.slice(0,Math.max(0,keys.length-24)))delete stamps[k];
      h.setData({...d,sectBoardCycle:stamps});
      kernel.suspend(ctx,"treo_thuong",{loai:"tong_mon"});
    });
    const patch={};
    for(const id of originals){
      const e=mod.original(id);if(!e)continue;
      let n=0;
      const choices=(e.choices??[]).map(c=>{
        if(!c.effects?.some(f=>f.treo_thuong==="tong_mon"))return c;
        n++;return {...c,effects:c.effects.map(f=>f.treo_thuong==="tong_mon"?{[FX]:true}:f)};
      });
      if(n)patch[id]={choices};
    }
    return ()=>{
      const map=tt.game?.env?.content?.encounters;
      if(map instanceof Map){
        const id="ev.nhiem_vu_tong_mon",source=map.get(id)??mod.original(id)??{"id":"ev.nhiem_vu_tong_mon","kind":"tong_mon","tien_ich":true,"nhom":"su_vu","dia_diem":true,"mo_thang":true,"ten":"Điện nhiệm vụ","tags":{"noi":["tong_mon"]},"weight":6,"requires":{"mon_phai":true,"not":{"any":[{"dung_dau":"tong"},{"dung_dau":"lao_to"}]}},"vars":{"ke_trom":{"from":"enemy","theo_nguoi_choi":true,"loai":"tu_si","canh_gioi":[0,0]},"chap_su":{"from":"the_luc_nguoi","hang":"elder","cua":"ta"},"quyen_la":{"from":"item","loai":"cong_phap","canh_gioi":[-1,0]}},"text":"Điện nhiệm vụ của sư môn. Trên vách treo đầy ngọc giản: trừ yêu, diệt tà tu, truy bắt phản đồ, áp tải… {chap_su.goi} {chap_su} ngồi sau án, ai nhận việc gì thì ghi sổ việc ấy.\n","choices":[{"text":"Xem ngọc giản nhiệm vụ","effects":[{"treo_thuong":"tong_mon"}]},{"text":"Trấn thủ linh điền (2 năm)","thuong_truc":true,"effects":[{"tu_luyen":{"nam":2,"he_so":1}},{"cong_hien":{"so":10,"theo_canh_gioi":true}},{"goto_scene":"xam_pham","if":{"ngau_nhien":0.5}}]},{"text":"Quét dọn Tàng Kinh Các — làm như mọi khi","requires":{"cap_bac":"<= 1"},"hidden":true,"thuong_truc":true,"effects":[{"tu_luyen":{"nam":0.5,"he_so":0.5}},{"cong_hien":5},{"log":"Nửa năm lau giá sách, phủi bụi ngọc giản. Lúc nghỉ tay, ngươi lật trộm vài trang tâm đắc."},{"phuc_phan":{"nhom":"viec_vat_ngo_tinh","ti_le":[0.25],"cua_so_nam":3,"tran":1}},{"stat":{"ngo_tinh":1},"if":{"node_flag":"phuc.viec_vat_ngo_tinh"}}]},{"text":"Gánh nước linh tuyền — làm như mọi khi","requires":{"cap_bac":"<= 1"},"hidden":true,"thuong_truc":true,"effects":[{"tu_luyen":{"nam":0.5,"he_so":0.5}},{"cong_hien":5},{"log":"Ngày ngày gánh nước suối linh lên đỉnh, vai sưng rồi chai. Hàn khí trong nước thấm dần vào gân cốt."},{"phuc_phan":{"nhom":"viec_vat_can_cot","ti_le":[0.25],"cua_so_nam":3,"tran":1}},{"stat":{"can_cot":1},"if":{"node_flag":"phuc.viec_vat_can_cot"}}]},{"text":"Phụ việc đan phòng — làm như mọi khi","requires":{"all":[{"cap_bac":"<= 1"},{"not":{"phai_son_mon":["khi","kiem","phu","tran"]}}]},"hidden":true,"thuong_truc":true,"effects":[{"tu_luyen":{"nam":0.5,"he_so":0.5}},{"cong_hien":4},{"kinh_nghiem_nghe":{"luyen_dan":2}},{"log":"Nửa năm canh lửa, nghiền dược, rửa lò cho các sư huynh luyện đan. Mùi thuốc ám cả vào áo."}]},{"text":"Phụ việc khí phòng — làm như mọi khi","requires":{"all":[{"cap_bac":"<= 1"},{"phai_son_mon":["khi","kiem"]}]},"hidden":true,"thuong_truc":true,"effects":[{"tu_luyen":{"nam":0.5,"he_so":0.5}},{"cong_hien":4},{"kinh_nghiem_nghe":{"luyen_bao":2}},{"log":"Nửa năm kéo bễ, quai búa, tôi phôi cho khí phòng. Tay ngươi đã quen hơi lửa."}]},{"text":"Phụ việc phù đường — làm như mọi khi","requires":{"all":[{"cap_bac":"<= 1"},{"phai_son_mon":["phu","tran"]}]},"hidden":true,"thuong_truc":true,"effects":[{"tu_luyen":{"nam":0.5,"he_so":0.5}},{"cong_hien":4},{"kinh_nghiem_nghe":{"che_phu":2}},{"log":"Nửa năm mài chu sa, xén giấy phù, chép lại phù văn hỏng. Nét bút ngươi đã vững hơn."}]},{"text":"Về động phủ nghỉ ngơi","effects":[]},{"text":"Quét dọn Tàng Kinh Các — tự tay làm","requires":{"cap_bac":"<= 1"},"hien_khi":{"tat_mini_game":false},"hidden":true,"thuong_truc":true,"effects":[{"loi_choi":{"kieu":"viec_vat","viec":"quet_kinh_cac","ket":{"tot":[{"log":"Bốn quyển lạc tầng đều về đúng kệ, gáy sách thẳng một hàng. {chap_su} kiểm sổ xong, ghi thêm công."},{"cong_hien":8},{"phuc_phan":{"nhom":"viec_vat_ngo_tinh","ti_le":[0.25],"cua_so_nam":3,"tran":1}},{"stat":{"ngo_tinh":1},"if":{"node_flag":"phuc.viec_vat_ngo_tinh"}}],"dat":[{"log":"Nửa năm phủi bụi, xếp sách. Kệ sạch, sổ ghi đủ công."},{"cong_hien":5},{"phuc_phan":{"nhom":"viec_vat_ngo_tinh","ti_le":[0.25],"cua_so_nam":3,"tran":1}},{"stat":{"ngo_tinh":1},"if":{"node_flag":"phuc.viec_vat_ngo_tinh"}}],"hong":[{"log":"Sách còn lộn tầng, người sau phải xếp lại cả kệ. Công ghi chưa được nửa."},{"cong_hien":3},{"npc_relation":{"npc":"{chap_su}","gia_tri":-1},"if":{"not":{"var":"lc_bo_qua"}}}]}}},{"tu_luyen":{"nam":0.5,"he_so":0.5}},{"phuc_phan":{"nhom":"viec_vat_quyen_la","ti_le":[1],"cua_so_nam":5,"tran":1},"if":{"var":{"lc_tim_thay":"quyen_la"}}},{"add_item":"{quyen_la}","if":{"node_flag":"phuc.viec_vat_quyen_la"}},{"log":"Quyển gáy trống ngươi nhặt ra không có trong mục lục. {chap_su} lật qua mấy trang, phẩy tay cho ngươi giữ.","if":{"node_flag":"phuc.viec_vat_quyen_la"}},{"log":"Quyển gáy trống ngươi nhặt ra bị {chap_su} thu vào kho chờ tra lại.","if":{"all":[{"var":{"lc_tim_thay":"quyen_la"}},{"not_node_flag":"phuc.viec_vat_quyen_la"}]}}]},{"text":"Gánh nước linh tuyền — tự tay làm","requires":{"cap_bac":"<= 1"},"hien_khi":{"tat_mini_game":false},"hidden":true,"thuong_truc":true,"effects":[{"loi_choi":{"kieu":"viec_vat","viec":"ganh_nuoc","ket":{"tot":[{"log":"Hai thùng lên tới đỉnh còn đầy tận miệng. {chap_su} nghe kể, ghi thêm công."},{"cong_hien":8},{"phuc_phan":{"nhom":"viec_vat_can_cot","ti_le":[0.25],"cua_so_nam":3,"tran":1}},{"stat":{"can_cot":1},"if":{"node_flag":"phuc.viec_vat_can_cot"}}],"dat":[{"log":"Nửa năm gánh nước lên đỉnh, dọc đường sánh mất ít nhiều. Vai đã chai."},{"cong_hien":5},{"phuc_phan":{"nhom":"viec_vat_can_cot","ti_le":[0.25],"cua_so_nam":3,"tran":1}},{"stat":{"can_cot":1},"if":{"node_flag":"phuc.viec_vat_can_cot"}}],"hong":[{"log":"Mỗi chuyến sánh gần nửa thùng, bể linh tuyền trên đỉnh chẳng mấy khi đầy."},{"cong_hien":3},{"npc_relation":{"npc":"{chap_su}","gia_tri":-1},"if":{"not":{"var":"lc_bo_qua"}}}]}}},{"tu_luyen":{"nam":0.5,"he_so":0.5}}]},{"text":"Phụ việc đan phòng — tự tay làm","requires":{"all":[{"cap_bac":"<= 1"},{"not":{"phai_son_mon":["khi","kiem","phu","tran"]}}]},"hien_khi":{"tat_mini_game":false},"hidden":true,"thuong_truc":true,"effects":[{"loi_choi":{"kieu":"viec_vat","viec":"canh_lua","ket":{"tot":[{"log":"Ba lần đổi hỏa hầu, lửa đều nằm gọn trong dải. Sư huynh đứng lò để ngươi trông trọn mẻ sau."},{"cong_hien":6},{"kinh_nghiem_nghe":{"luyen_dan":3}}],"dat":[{"log":"Nửa năm quạt lửa, nghiền dược cho các sư huynh. Mẻ đan ra lò đủ số."},{"cong_hien":4},{"kinh_nghiem_nghe":{"luyen_dan":2}}],"hong":[{"log":"Củi bùng mấy lần, một mẻ đan khét đáy lò phải đổ đi."},{"cong_hien":2},{"kinh_nghiem_nghe":{"luyen_dan":1}},{"npc_relation":{"npc":"{chap_su}","gia_tri":-1},"if":{"not":{"var":"lc_bo_qua"}}}]}}},{"tu_luyen":{"nam":0.5,"he_so":0.5}}]},{"text":"Phụ việc khí phòng — tự tay làm","requires":{"all":[{"cap_bac":"<= 1"},{"phai_son_mon":["khi","kiem"]}]},"hien_khi":{"tat_mini_game":false},"hidden":true,"thuong_truc":true,"effects":[{"loi_choi":{"kieu":"viec_vat","viec":"canh_lua","ket":{"tot":[{"log":"Lửa lò rèn giữ đều suốt ba lượt nung, phôi ra lò không một vết rạn. Thợ cả gõ thử, tiếng thép trong veo."},{"cong_hien":6},{"kinh_nghiem_nghe":{"luyen_bao":3}}],"dat":[{"log":"Nửa năm canh lửa lò rèn, phôi ra lò đủ dùng."},{"cong_hien":4},{"kinh_nghiem_nghe":{"luyen_bao":2}}],"hong":[{"log":"Lửa lúc bùng lúc lụi, hai phôi nứt dọc sống bị gạt vào đống sắt vụn."},{"cong_hien":2},{"kinh_nghiem_nghe":{"luyen_bao":1}},{"npc_relation":{"npc":"{chap_su}","gia_tri":-1},"if":{"not":{"var":"lc_bo_qua"}}}]}}},{"tu_luyen":{"nam":0.5,"he_so":0.5}}]},{"text":"Phụ việc phù đường — tự tay làm","requires":{"all":[{"cap_bac":"<= 1"},{"phai_son_mon":["phu","tran"]}]},"hien_khi":{"tat_mini_game":false},"hidden":true,"thuong_truc":true,"effects":[{"loi_choi":{"kieu":"viec_vat","viec":"ve_phu","ket":{"tot":[{"log":"Mười đạo phù vẽ một lèo không đứt nét, đạo nào cũng tụ linh quang. Sư huynh coi phù đường đem ra làm mẫu."},{"cong_hien":6},{"kinh_nghiem_nghe":{"che_phu":3}}],"dat":[{"log":"Nửa năm mài chu sa, vẽ lại phù hỏng. Phù vẽ ra dùng được."},{"cong_hien":4},{"kinh_nghiem_nghe":{"che_phu":2}}],"hong":[{"log":"Nét lạc vương chu sa khắp giấy, phù vừa khô đã tắt linh quang. Cả xấp giấy phù bỏ đi."},{"cong_hien":2},{"kinh_nghiem_nghe":{"che_phu":1}},{"npc_relation":{"npc":"{chap_su}","gia_tri":-1},"if":{"not":{"var":"lc_bo_qua"}}}]}}},{"tu_luyen":{"nam":0.5,"he_so":0.5}}]}],"scenes":{"xam_pham":{"text":"Đêm cuối phiên trấn thủ, trận kỳ quanh linh điền rung lên. {ke_trom} đã lách qua khe trận, đang nhổ linh thảo bỏ vào túi.\n","choices":[{"text":"Ra tay bắt kẻ trộm","effects":[{"combat":"{ke_trom}"},{"cong_hien":{"so":15,"theo_canh_gioi":true},"if":"won"},{"danh_vong_lap":{"nuoc":1},"if":"won"},{"log":"Kẻ trộm ôm linh thảo vượt trận mà đi. {chap_su} ghi một chữ \"thất\" vào sổ.","if":"lost"}]},{"text":"Đánh động cho nó chạy","effects":[{"log":"Kẻ trộm giật mình bỏ chạy, rơi lại nửa túi linh thảo. Phiên trấn thủ xong, không công không tội."}]}]}}};
        const hall={...source,vars:{...source.vars},choices:(source.choices??[]).map((c,i)=>{
          if(!c.effects)return c;
          const effects=c.effects.map(e=>{
            if(e.treo_thuong==="tong_mon")return {[FX]:true};
            if(e.goto_scene==="xam_pham")return {...e,if:{all:[{var:"ke_trom"},...(e.if?[e.if]:[])]}};
            if(e.add_item==="{quyen_la}"||e.if?.node_flag==="phuc.viec_vat_quyen_la"&&e.log||
                e.if?.all?.some(x=>x.not_node_flag==="phuc.viec_vat_quyen_la")&&e.log)
              return {...e,if:{all:[{var:"quyen_la"},...(e.if?[e.if]:[])]}};
            return e;
          });
          return {...c,effects};
        })};
        for(const key of ["ke_trom","chap_su","quyen_la"])if(hall.vars[key])hall.vars[key]={...hall.vars[key],tuy_chon:true};
        hall.text="Điện nhiệm vụ của sư môn. Trên vách treo đầy ngọc giản; môn nhân nhận việc rồi ghi tên vào sổ.";
        const raid=hall.scenes?.xam_pham;
        if(raid)hall.scenes={...hall.scenes,xam_pham:{...raid,choices:raid.choices.map(c=>({...c,effects:c.effects?.map(e=>
          typeof e.log==="string"?{...e,log:e.log.replaceAll("{chap_su}","Chấp sự")}:e)}))}};
        map.set(id,hall);
        const guest="ev.dien_nhiem_vu_khach",g=map.get(guest);
        if(g&&patch[guest])map.set(guest,{...g,...patch[guest]});
      }
      // The original task UI also prints the engine's safe rank 0 underneath.
      // Show only the real task grade on the specific Quái nhỏ rows.
      const root=document.body;
      if(!root||typeof MutationObserver!=="function")return;
      const mortalTitle=String(ladder[0]?.ten??"Phàm Nhân").normalize("NFC").toLocaleLowerCase("vi");
      const fix=row=>{
        if(!row?.firstElementChild?.textContent?.trimEnd().endsWith(" · "+SMALL_BEAST_LABEL))return;
        for(const field of row.children){
          if(!field.classList.contains("hud-phu")||field.childNodes.length!==1||field.firstChild?.nodeType!==3)continue;
          const node=field.firstChild,parts=node.nodeValue.split(" · ");
          if(parts.length>=3&&parts[1].normalize("NFC").trim().toLocaleLowerCase("vi")===mortalTitle){
            parts.splice(1,1);node.nodeValue=parts.join(" · ");
          }
        }
      };
      for(const row of root.querySelectorAll(".tt-viec"))fix(row);
      const watch=new MutationObserver(records=>{
        const rows=new Set();
        for(const record of records){
          const owner=(record.target.nodeType===1?record.target:record.target.parentElement)?.closest(".tt-viec");
          if(owner)rows.add(owner);
          for(const added of record.addedNodes){
            if(added.nodeType!==1)continue;
            if(added.matches(".tt-viec"))rows.add(added);
            for(const row of added.querySelectorAll(".tt-viec"))rows.add(row);
          }
        }
        for(const row of rows)fix(row);
      });
      watch.observe(root,{childList:true,characterData:true,subtree:true});
    };
  }

  const HH_COURT={
    linh:{name:"Nhân Hoàng",palace:"Vạn Linh Thành",brief:"Cứu tế vùng biên",description:"Nhân Hoàng cần một người xét lại sổ cứu tế của dân vùng biên.",stat:"ngo_tinh"},
    ma:{name:"Ma Đế",palace:"Vạn Ma Điện",brief:"Trấn phù Ma Điện",description:"Ma Đế giao ngươi đối chiếu phù ấn trên trận trấn điện.",stat:"dao_tam"},
    tien:{name:"Tiên Đế",palace:"Thiên Cung",brief:"Khơi lại linh mạch",description:"Tiên Đế nhờ ngươi tìm mạch linh khí đang nghẽn dưới bậc Thiên Cung.",stat:"than_thuc"}
  };
  const HH_RUMOR="Ta nghe nói, nếu ngươi kết giao với Nhân Hoàng, Ma Đế và Tiên Đế, ngươi sẽ có được vật mình đang tìm.";
  const HH_KEEP=60,HH_RATE=10,HH_YEARS=1000;
  const HH_MONEY="item."+MOD+"_linh_tinh_cuc_pham",HH_SHARD="item."+MOD+"_manh_vo_hong_hoang";
  const HH_TEMPLATE="bc.khuon."+MOD+"_hong_hoang";
  const HH_STOPS={
    cua:["Thiên Môn Hồng Hoang","Lối vào tiểu giới. Khi cần trở lại Tam Giới, hãy quay về cổng."],
    dan:["Kim Ngao Đảo","Bên rìa đảo, thủy triều dạt qua thềm đá dẫn đến Bích Du Cung."],
    dien:["Bích Du Cung","Trên thềm điện còn vết trận cổ. Mỗi lần sóng rút, linh văn lại lộ ra thêm một nét."],
    loi:["Bàn Cổ Điện","Trong đại điện không có tượng, chỉ có một vết rìu tách đôi nền đá. Tiếng vang dưới chân như vọng từ buổi trời đất chưa phân."],
    thu:["Bất Chu Sơn","Sườn núi gãy, đá xếp chênh như cột trời đã đổ. Bên dưới khe đá còn dấu chân của cổ thú."],
    duoc:["Côn Luân","Mạch suối ngầm đưa linh khí từ chân núi lên từng rặng tùng cổ."],
    tram:["Tử Tiêu Cung","Đài đón khách đã vắng. Giữa mây vẫn còn thềm đá đủ chỗ để dừng chân định thần."],
    cam:["U Minh Huyết Hải","Nước đỏ lặng như gương. Một vòng phù chìm giữ cho thủy triều không tràn qua đường đá."]
  };
  function hhCycle(year){
    return Number.isFinite(year)&&year>=0?Math.floor(year/HH_YEARS):-1;
  }
  function hhPolicy(r,d,entry){
    return ascRank(r)!==entry||d?.entered===true;
  }
  function hhTrust(r,d){
    return Object.keys(HH_COURT).every(key=>{
      const npc=r?.npc?.[d?.rulers?.[key]];
      return !!npc?.song&&Number(npc.haoCam)>=HH_KEEP;
    });
  }
  function hhChance(seed,w,epoch){return skyHash(seed+"|hong-hoang|"+w+"|"+epoch)<.01;}
  function installHongHoang(tt,mod,ladder,upperMin,broker){
    const entry=ladder.findIndex(r=>r.id==="hau_hoa_than_dai_la_kim_tien");
    if(entry<upperMin)return {ordinaryOK:()=>true,render:()=>{}};
    const ACT=MOD+"_hong_hoang",REQUIRE=MOD+"_hong_hoang_court",REWARD=MOD+"_hong_hoang_trust";
    const GATE_EVENT="ev."+MOD+"_hong_hoang_mo_mon",ROOM_EVENTS=Object.fromEntries(Object.keys(HH_STOPS).map(k=>[k,"ev."+MOD+"_hong_hoang_"+k]));
    const startTrip=tt.core["realm_trip/trip"]?.startRealmTrip,fx=tt.core["kernel/effects"]?.applyEffects;
    const get=r=>dataFor(r).hongHoang??{}, fmt=x=>new Intl.NumberFormat("vi-VN").format(x);
    const eligible=(r,w)=>!!r&&!r.ketThuc&&isUpperMap(w?.id)&&r.banDo===w.id&&ascRank(r)>=upperMin;
    const readyRank=r=>ascRank(r)>=entry;
    const sideAt=slot=>Object.keys(ASC_ANCHOR).find(k=>ASC_ANCHOR[k]===slot);
    const tell=msg=>queueMicrotask(()=>vktToast(tt.ui,msg));
    const safe=r=>!ascBusy(r)&&!r.realmTrip;
    const bank=r=>Math.floor(count(r.nhanVat.tuiDo?.[HH_MONEY]));
    const keyItem=r=>count(r.nhanVat.tuiDo?.[HH_SHARD])>0;
    const ruler=(r,d,side)=>r.npc?.[d.rulers?.[side]];
    const store=(h,next)=>h.setData({...h.data(),hongHoang:next});
    const money=(r,id,value)=>{
      const bag=r.nhanVat.tuiDo??(r.nhanVat.tuiDo={});
      if(value>0)bag[id]=value;else delete bag[id];
    };
    const realmTag=HH_TEMPLATE.split(".").at(-1);
    const roomEvents=Object.entries(HH_STOPS).filter(([kind])=>kind!=="cua").map(([kind,[ten,text]])=>{
      const holy=kind==="loi",difficult=kind==="cam"||kind==="thu";
      return {id:ROOM_EVENTS[kind],kind:"su_kien",weight:0,ten,text,
        tags:holy?{noi:["bi_canh"]}:{noi:["bi_canh"],khu_bi_canh:[kind],bi_canh:[realmTag]},
        choices:difficult?[
          {text:"Dò đường qua vùng cổ cấm",check:{chi_so:kind==="cam"?"than_thuc":"than_phap",do_kho:"+4",theo_nguoi_choi:true},
            success:[{tu_vi:.75},{ngay_bi_canh:1},{log:"Ngươi tìm được lối qua và lĩnh hội một đường cổ văn."}],
            partial:[{ngay_bi_canh:2},{log:"Ngươi qua được, nhưng mất thêm thời gian."}],
            failure:[{injury:1},{ngay_bi_canh:2},{log:"Cổ cấm phản chấn. Ngươi phải lui lại chỉnh tức."}]},
          {text:"Lui lại",effects:[{ngay_bi_canh:{ngay:0,xong:false}}]}
        ]:[
          {text:holy?"Tham ngộ dấu khai thiên":"Dừng chân tham ngộ",check:{chi_so:holy?"dao_tam":"ngo_tinh",do_kho:holy?"+5":"+2",theo_nguoi_choi:true},
            success:[{tu_vi:holy?3:1},{ngay_bi_canh:1},{log:holy?"Ngươi lĩnh hội được một nét cổ ý khai thiên.":"Ngươi giữ lại một chút cảm ngộ nơi đây."}],
            failure:[{ngay_bi_canh:1},{log:"Cổ ý khó hiểu, hôm nay chưa lĩnh hội được."}],
            partial:[{ngay_bi_canh:1},{log:"Ngươi chỉ hiểu được phần nổi của đạo văn."}]},
          {text:"Đi tiếp",effects:[{ngay_bi_canh:0}]}
        ]};
    });
    const template={
      id:HH_TEMPLATE,ten:"Hồng Hoang · Khai Thiên Cổ Vực",loai:GATE_EVENT,
      so_khu:[17,20],han_ngay:54,ty_le:1,kieu_khu:{dan:1,dien:2,thu:3,duoc:2,tram:2,cam:2,duong:3},
      hieu_ung:{cam_bay:1,ap_che:1,linh_khi:1},nguoi:[0,0],thoat:"cua_ra",ban_do:"ban_do.nhieu_luc_dia",
      moc:{loi:["standing_stones"],dien:["standing_stones"],dan:["camp"],thu:["beast_den","cliff_cave"],duoc:["giant_spirit_tree"],tram:["cairn","hot_spring"],cam:["chained_pillar"],duong:["bone_bridge"],cua:["giant_tusk"]},
      moc_trong:["giant_ribcage","petrified_tree","meteor_crater"],
      dia_danh:Object.fromEntries(Object.entries(HH_STOPS).map(([k,v])=>[k,[v[0]]])),
      loi:ROOM_EVENTS.loi
    };
    const courtEvents=Object.entries(HH_COURT).map(([side,x])=>({
      id:"ev."+MOD+"_tham_"+side,kind:"su_kien",weight:0,ten:x.brief,text:x.description,
      requires:{[REQUIRE]:side},
      choices:[
        {text:"Nhận lời",check:{chi_so:x.stat,do_kho:"+2",theo_nguoi_choi:true},
          success:[{[REWARD]:{side,gain:23}}],partial:[{[REWARD]:{side,gain:12}}],failure:[{[REWARD]:{side,gain:0}}]},
        {text:"Lui ra",effects:[]}
      ]
    }));
    mod.addContent({
      "world/bi_canh/khuon/hong_hoang_mod.yaml":[template],
      "encounters/hong_hoang_mod.yaml":[{id:GATE_EVENT,kind:"bi_canh",weight:0,ten:"Thiên Môn Hồng Hoang",text:"Hư không tách ra, lộ đường vào cổ vực.",choices:[{text:"Lui lại",effects:[]}]},...courtEvents,...roomEvents],
      "items/hong_hoang_mod.yaml":[
        {id:HH_MONEY,ten:"Linh Tinh Cực Phẩm",loai:"nguyen_lieu",tag:["chi_khai_bao"],pham_cap:7,gia:0,mo_ta:"Linh tinh tinh luyện của Tam Giới. Không dùng để mua tin cơ duyên."},
        {id:HH_SHARD,ten:"Mảnh Vỡ Hồng Hoang",loai:"nguyen_lieu",tag:["chi_khai_bao"],pham_cap:8,gia:0,goi_y:"Vết tích của cổ vực Hồng Hoang.",mo_ta:"Một mảnh cổ giới. Mở đường tới Hồng Hoang tại một trong ba kinh đô Tam Giới."}
      ]
    });
    const cooldown=(r,d,side)=>Number.isFinite(d.service?.[side])&&r.nam-d.service[side]<20;
    mod.addCondition(REQUIRE,(side,ctx)=>{
      const r=ctx.run,w=ctx.world,d=get(r);
      return eligible(r,w)&&!!HH_COURT[side]&&sideAt(r.viTri)===side&&!!ruler(r,d,side)?.song&&!cooldown(r,d,side);
    });
    mod.addEffect(REWARD,(arg,ctx,_result,h)=>{
      const r=ctx.run,w=ctx.world,d=get(r),side=arg?.side,who=HH_COURT[side],npc=who&&ruler(r,d,side);
      if(!eligible(r,w)||sideAt(r.viTri)!==side||!npc?.song||cooldown(r,d,side)||![0,12,23].includes(arg.gain))return;
      npc.haoCam=Math.min(100,Number(npc.haoCam||0)+arg.gain);npc.namGapCuoi=r.nam;
      store(h,{...d,service:{...d.service,[side]:r.nam}});
      fx?.([{log:who.name+(arg.gain?" ghi nhận việc ngươi làm. Hảo cảm +"+arg.gain+".":" chưa hài lòng, không tăng hảo cảm.")}],ctx);
    });
    function pickRuin(r,w,epoch){
      const sealed=Object.values(ASC_ANCHOR);
      const list=w.slots.filter(s=>s?.id&&!s.ngoaiHai&&!s.an&&!sealed.includes(s.id)&&["di_tich","bi_canh"].includes(w.info(s.id).diaDanh?.loai)).map(s=>s.id).sort();
      return list.length?list[Math.floor(skyHash(r.seed+"|hong-hau|"+w.id+"|"+epoch)*list.length)]:null;
    }
    function hongRumorTarget(r,w){
      const epoch=hhCycle(r.nam);
      if(!eligible(r,w)||!readyRank(r)||epoch<0||!hhChance(r.seed,w.id,epoch))return null;
      const slot=pickRuin(r,w,epoch);return slot?{slot,key:w.id+"|"+epoch}:null;
    }
    broker?.register("hong",{
      quote(r,w){const d=get(r);const q=!d.informed&&!d.obtained&&!keyItem(r)?hongRumorTarget(r,w):null;return q?{...q,itemId:HH_SHARD}:null;},
      hint(){return HH_RUMOR;},
      state(r){return {hongHoang:{...get(r),informed:true}};}
    });
    mod.addAction(ACT,(ctx,arg,h)=>{
      if(!ctx?.run||!ctx.world)return "khong_tick";
      const r=ctx.run,w=ctx.world,d=get(r),side=sideAt(r.viTri),who=HH_COURT[side];
      if(!eligible(r,w)||!safe(r))return "khong_tick";
      if(arg==="seek"){
        if(d.hint?.slot!==r.viTri||d.hint.world!==w.id||!d.informed||!readyRank(r)||!hhTrust(r,d)||keyItem(r)||d.obtained)return "khong_tick";
        money(r,HH_SHARD,1);r.nhanVat.lockedItems=[...new Set([...(r.nhanVat.lockedItems??[]),HH_SHARD])];store(h,{...d,obtained:true});tell("Ngươi đã tìm được Mảnh Vỡ Hồng Hoang.");return "khong_tick";
      }
      if(!who)return "khong_tick";
      if(arg==="meet"){
        if(ruler(r,d,side)?.song)return "khong_tick";
        const rank=side==="ma"?entry:Math.min(ladder.length-1,entry+1);
        const id=h.createNpc({realm:rank,subRealm:3,gender:"nam",place:ASC_ANCHOR[side],name:who.name,template:"npc.tan_tu_cao_tham"});
        const npc=r.npc?.[id];if(!npc)return "khong_tick";npc.haoCam=10;npc.chuaGap=false;npc.namGapCuoi=r.nam;
        store(h,{...d,rulers:{...d.rulers,[side]:id}});tell("Ngươi đã bái kiến "+who.name+".");
      }else if(arg==="service"){
        if(ruler(r,d,side)?.song&&!cooldown(r,d,side))h.openEncounter("ev."+MOD+"_tham_"+side);
      }else if(arg==="exchange"){
        const cash=Math.floor(count(r.nhanVat.linhThach)),amount=Math.min(100000,Math.floor(cash/HH_RATE));
        if(amount<=0){tell("Cần ít nhất "+HH_RATE+" linh thạch để đổi.");return "khong_tick";}
        r.nhanVat.linhThach-=amount*HH_RATE;money(r,HH_MONEY,bank(r)+amount);tell("Đã đổi "+fmt(amount)+" Linh Tinh Cực Phẩm.");
      }else if(arg==="buy"){
        return broker?.buy(ctx,"hong",h)??"khong_tick";
      }else if(arg==="ask"){
        if(!d.informed||!readyRank(r)||!hhTrust(r,d)||d.hint||keyItem(r)||d.obtained)return "khong_tick";
        const epoch=hhCycle(r.nam);
        if(epoch<0||Number(d.lastCycle??-1)>=epoch){tell("Chưa đến lúc hỏi lại.");return "khong_tick";}
        const target=hhChance(r.seed,w.id,epoch)?pickRuin(r,w,epoch):null;
        if(target){
          store(h,{...d,lastCycle:epoch,hint:{world:w.id,slot:target}});
          tell("Ba người chỉ nhắc một tàn tích "+(rumorLand(w,target)||"ở miền xa")+". Tự ngươi phải lần tới.");
        }else{
          store(h,{...d,lastCycle:epoch});tell("Dấu vết vẫn chưa lộ.");
        }
      }else if(arg==="enter"){
        if(!d.obtained||!keyItem(r)||!readyRank(r)||!ctx.content.realmTemplates?.has(HH_TEMPLATE))return "khong_tick";
        if(typeof startTrip==="function")startTrip(ctx,HH_TEMPLATE,r.viTri);
        else fx?.([{vao_bi_canh:{khuon:HH_TEMPLATE}}],ctx);
        if(r.realmTrip?.template===HH_TEMPLATE){
          const placed=new Set();
          for(const z of r.realmTrip.zones??[]){
            if(!Object.hasOwn(HH_STOPS,z.kind)||placed.has(z.kind))continue;
            placed.add(z.kind);z.name=HH_STOPS[z.kind][0];
            if(z.kind!=="cua"){z.event=ROOM_EVENTS[z.kind];delete z.vars;}
          }
          store(h,{...d,entered:true});
        }
      }
      return "khong_tick";
    });
    mod.modify("mapTooltip",({slot,value})=>{
      if(tt.phase!=="ready")return value;
      const r=tt.state().run,w=tt.game.env.world,d=get(r);
      if(!eligible(r,w))return value;
      const side=sideAt(slot),who=HH_COURT[side];
      if(who)return [...value,who.palace+" · "+who.name];
      if(slot===r.viTri&&d.hint?.world===w.id&&d.hint.slot===slot&&!d.obtained&&hhTrust(r,d))return [...value,"Dấu vết được ba người chỉ dẫn"];
      return value;
    });
    function render(line,r,w){
      if(!eligible(r,w)||r.realmTrip)return;
      const d=get(r),who=HH_COURT[sideAt(r.viTri)],side=sideAt(r.viTri);
      const button=(label,arg,disabled=false)=>{
        const b=line("button",label);b.type="button";b.disabled=disabled||!safe(r);b.onclick=()=>tt.game.modAction(MOD,ACT,arg);
      };
      if(who){
        line("h3",who.palace+" · "+who.name);
        const npc=ruler(r,d,side);
        if(!npc?.song)button("Bái kiến "+who.name,"meet");
        else{
          line("p","Hảo cảm: "+Math.round(Number(npc.haoCam)||0)+" / 100");
          button(who.brief,"service",cooldown(r,d,side));
        }
        const quote=broker?.quote(r,w,"hong");
        if(quote)button("Mua lời đồn Hồng Hoang · "+rumorMoney(quote.price)+" linh thạch","buy",r.nhanVat.linhThach<quote.price);
        if(d.informed&&!d.hint&&!d.obtained&&readyRank(r)&&hhTrust(r,d))button("Hỏi về vật đang tìm","ask");
        if(keyItem(r))button("Mở Thiên Môn Hồng Hoang","enter",!readyRank(r));
      }
      if(d.informed){
        line("p",HH_RUMOR);
        if(d.hint&&!d.obtained&&d.hint.world===w.id&&hhTrust(r,d)&&w.hasSlot(d.hint.slot)){
          const region=rumorLand(w,d.hint.slot);
          line("p","Ba người chỉ nhắc một tàn tích "+(region||"ở miền xa")+".");
          if(d.hint.slot===r.viTri)button("Tìm vật được cất giấu","seek");
        }
      }
    }
    return {ordinaryOK:r=>hhPolicy(r,get(r),entry),render};
  }
  const BODY_TIEN="the_chat."+MOD+"_ban_menh_tien_cot",BODY_MA="the_chat."+MOD+"_ban_menh_ma_cot",BODY_PHAM="the_chat.pham_the";
  const activeBone=r=>[BODY_TIEN,"the_chat.tien_cot"].includes(r?.nhanVat?.theChat)?"tien":[BODY_MA,"the_chat.ma_cot"].includes(r?.nhanVat?.theChat)?"ma":null;
  const boneKill=/^(?:kết liễu|đồ sát|tàn sát)\b|^(?:kết liễu|đồ sát|tàn sát)(?:\s|[,.!]|$)/u;
  const boneMercy=/^(?:tha mạng|tha cho|tha hắn|tha người|thả người|phế tu vi|cướp rồi tha)(?:\s|[,.!]|$)/u;
  function boneBlocked(side,id,text=""){
    const t=normalize(text);
    return side==="tien"?(["ket_lieu","do_sat"].includes(id)||boneKill.test(t)):
      side==="ma"?(["tha","phe","cuop_tha"].includes(id)||boneMercy.test(t)):false;
  }
  function boneDamage(side,technique,target,base){
    if(!side)return base;
    const onSide=technique==="basic"||technique===side;
    const counters=side==="tien"?target==="ma":target==="tien";
    return base*(1+(((onSide?2:1)*(counters?2:1))-1)*.5);
  }
  function boneRelic(tt,r){
    const items=tt.game.env.content.items;
    return Object.entries(r.nhanVat?.tuiDo??{}).filter(([,quantity])=>count(quantity)>0).map(([id])=>{
      const it=items.get(id)??items.get(tt.itemBase?.(id)??"");
      return {id,it,grade:Number(it?.pham_cap??0),power:Number(it?.canh_gioi??0),price:Number(it?.gia??0)};
    }).filter(x=>x.it?.loai==="phap_khi"&&x.grade>=(isUpperMap(r.banDo)?7:MORTAL_GRADE)).sort((a,b)=>b.grade-a.grade||b.power-a.power||b.price-a.price||a.id.localeCompare(b.id))[0]??null;
  }
  const BAG_BUY_ACTION=MOD+"_mua_o_hanh_trang";
  const BAG_MONEY=new Intl.NumberFormat("vi-VN",{maximumFractionDigits:0});
  const boughtBagSlots=r=>{
    const n=dataFor(r).boughtBagSlots;
    return Number.isSafeInteger(n)&&n>=0?n:0;
  };
  function bagSlotPrice(bought){
    if(!Number.isSafeInteger(bought)||bought<0||bought>32)return null;
    const price=300n*(5n**BigInt(bought));
    return price<=BigInt(Number.MAX_SAFE_INTEGER)?Number(price):null;
  }
  function installBagShop(tt,mod){
    const empty="khong_tick";
    const noPurchase=(r,lock=false)=>lock||ascBusy(r);
    mod.addAction(BAG_BUY_ACTION,(ctx,expect,h)=>{
      const r=ctx.run,n=r?.nhanVat;
      if(!n||noPurchase(r)||!expect||expect.life!==ascIdentity(r))return empty;
      const b=boughtBagSlots(r),price=bagSlotPrice(b), balance=n.linhThach, slots=n.oTuiThem??0;
      if(price===null||expect.bought!==b||expect.price!==price||
         !Number.isFinite(balance)||balance>Number.MAX_SAFE_INTEGER||balance<price||
         !Number.isSafeInteger(slots)||slots<0||slots>=Number.MAX_SAFE_INTEGER)return empty;
      n.linhThach=balance-price;
      n.oTuiThem=slots+1;
      h.setData({...h.data(),boughtBagSlots:b+1});
      return empty;
    });
    let asking=false;
    const status=()=>{
      const state=tt.state(),r=state.run,bought=boughtBagSlots(r),price=bagSlotPrice(bought);
      const busy=noPurchase(r,state.saveLock||tt.game.locked);
      const afford=price!==null&&Number(r?.nhanVat?.linhThach)>=price;
      return {r,bought,price,busy,afford};
    };
    async function buy(){
      const s=status();
      if(asking||s.busy||!s.afford)return;
      asking=true;drawButtons();
      try{
        if(!await mod.ui.confirm({title:"Mua một ô hành trang",text:"Trả "+BAG_MONEY.format(s.price)+" linh thạch để nhận thêm 1 ô hành trang cho kiếp này?",ok:"Mua 1 ô"}))return;
        const t=status(),life=ascIdentity(s.r);
        if(t.busy||!t.afford||ascIdentity(t.r)!==life||t.bought!==s.bought||t.price!==s.price)return;
        tt.game.modAction(MOD,BAG_BUY_ACTION,{life,bought:s.bought,price:s.price});
        if(boughtBagSlots(tt.state().run)===s.bought+1){
          tt.game.flushSave?.();
          vktToast(tt.ui,"Đã mua thêm 1 ô hành trang.");
        }
      }catch(e){console.warn("Mua ô hành trang:",e);}
      finally{asking=false;drawButtons();}
    }
    const buttons=new Set();
    function drawButton(btn){
      const s=status();
      const label=s.price===null?"Mua ô · hết mức":"Mua ô · "+BAG_MONEY.format(s.price)+" LT";
      if(btn.textContent!==label)btn.textContent=label;
      const title=s.price===null?"Đã tới hạn số của game.":"Mua thêm một ô hành trang. Đã mua "+s.bought+" ô trong kiếp này.";
      if(btn.title!==title)btn.title=title;
      btn.disabled=!!(asking||s.busy||!s.afford);
    }
    function drawButtons(){
      for(const btn of buttons)btn.isConnected?drawButton(btn):buttons.delete(btn);
    }
    function create(doc){
      const button=doc.createElement("button");
      button.type="button";button.className="nut-phu";
      button.dataset.vktBuyBagSlot="true";
      button.style.cssText="white-space:nowrap;font-size:clamp(10px,2.8vw,13px);";
      button.addEventListener("click",buy);
      buttons.add(button);drawButton(button);
      return button;
    }
    function mount(root){
      const btn=create(root.ownerDocument),caption=root.ownerDocument.createElement("p");
      caption.textContent="Ô đầu 300 linh thạch. Mỗi ô sau có giá gấp 5 lần. Ô đã mua giữ khi phi thăng trong cùng kiếp.";
      root.append(caption,btn);
      const unsubscribe=tt.subscribe(()=>drawButton(btn));
      return ()=>{buttons.delete(btn);if(typeof unsubscribe==="function")unsubscribe();};
    }
    mod.ui.addPanel({id:"hanh_trang_mo_rong",title:"Mở rộng hành trang",mount});
    return ()=>{
      let queued=false;
      const render=()=>{
        queued=false;
        for(const header of document.querySelectorAll(".bnv-tieu-de-tui-nut")){
          if(!header.querySelector("[data-vkt-buy-bag-slot]"))header.prepend(create(header.ownerDocument));
        }
        drawButtons();
      };
      const schedule=()=>{if(!queued){queued=true;queueMicrotask(render);}};
      tt.subscribe(schedule);
      new MutationObserver(entries=>{
        if(entries.some(row=>[...row.addedNodes].some(n=>n.nodeType===1&&
          (n.matches?.(".bnv-tieu-de-tui-nut")||n.querySelector?.(".bnv-tieu-de-tui-nut")))))schedule();
      }).observe(document.body,{childList:true,subtree:true});render();
    };
  }
  const RARE_BIRTH_RATE=.10;
  const PLAIN_ORIGINS=new Set(["origin.nong_dan","origin.thu_sinh_rot_khoa","origin.tieu_dong"]);
  const ROOT_WEAK="linh_can."+MOD+"_phe";
  function addWeakBirthRoot(mod){
    mod.addContent({"player/vkt_phe_linh_can.yaml":[{
      id:ROOT_WEAK,ten:"Phế linh căn",mo_ta:"Linh khí khó tụ: tốc độ tu luyện ×0,65, đột phá giảm 8 điểm phần trăm.",
      so_he:[3,4],hat_moi_he:1,xam:.35,toc_do:.65,dot_pha:-.08,bac_dot_pha:-1,tong_mon:-15,
      ti_le_nac:[1,1,1,1,1]
    }]});
  }
  function restrictedBirthPlan(roll){
    const ordinaryOrigins=roll()>=RARE_BIRTH_RATE,ordinaryBody=roll()>=RARE_BIRTH_RATE;
    let weakRoot=null;
    if(roll()>=RARE_BIRTH_RATE){
      const weak=roll();
      weakRoot=weak<.70?"linh_can.tap":weak<.90?ROOT_WEAK:"linh_can.vo";
    }
    return {ordinaryOrigins,ordinaryBody,weakRoot};
  }
  function* halfOriginBodyWeights(rows,rate){
    const halfByOrigin=Object.create(null), replacements=new Map();
    for(const row of rows){
      if(row.id===BODY_PHAM||!row.ti_le_xuat_than)continue;
      const overrides={...row.ti_le_xuat_than};
      let changed=false;
      for(const [origin,weight] of Object.entries(overrides)){
        // Leave NPC weighting and any negative/neutral weights intact.
        if(origin==="enemy"||!Number.isFinite(weight)||weight<=(row.ti_le??0))continue;
        overrides[origin]=weight*.5;
        halfByOrigin[origin]=(halfByOrigin[origin]??0)+weight*.5*rate;
        changed=true;
      }
      if(changed)replacements.set(row.id,{...row,ti_le_xuat_than:overrides});
    }
    const ordinary=rows.find(row=>row.id===BODY_PHAM);
    if(!ordinary||!replacements.size){yield* rows;return;}
    const overrides={...ordinary.ti_le_xuat_than};
    for(const [id,weight] of Object.entries(halfByOrigin))overrides[id]=(overrides[id]??ordinary.ti_le)+weight;
    for(const row of rows)yield row===ordinary?{...row,ti_le_xuat_than:overrides}:replacements.get(row.id)??row;
  }
  function withRestrictedBirthRoll(content,plan,validOrigin,fn,bodyRate=1){
    const restorers=[];
    function project(map,key,value){
      const old=Object.getOwnPropertyDescriptor(map,key);
      Object.defineProperty(map,key,{value,configurable:true,writable:true});
      restorers.push(()=>{if(old)Object.defineProperty(map,key,old);else delete map[key];});
    }
    try{
      if(plan.ordinaryOrigins){
        const allowed=[...content.origins.keys()].filter(id=>PLAIN_ORIGINS.has(id)&&validOrigin(id));
        if(allowed.length)project(content.origins,"keys",function*(){yield* allowed;});
      }
      const rootValues=content.linhCan.values;
      let chosen=plan.weakRoot&&content.linhCan.get(plan.weakRoot);
      if(plan.weakRoot&&!chosen)chosen=content.linhCan.get("linh_can.tap");
      if(typeof rootValues==="function")project(content.linhCan,"values",function*(){
        if(chosen){yield {...chosen,thien_menh:true,ti_le_nac:[1,1,1,1,1]};return;}
        for(const row of rootValues.call(this))if(row.id!==ROOT_WEAK)yield row;
      });
      if(plan.ordinaryBody&&content.theChat.has(BODY_PHAM))project(content.theChat,"values",function*(){
        yield {...this.get(BODY_PHAM),ti_le:1,ti_le_xuat_than:undefined};
      });
      else if(content.theChat.has(BODY_PHAM)){
        const nativeBodyValues=content.theChat.values;
        project(content.theChat,"values",function*(){
          // Read lazily so Tiên Cốt/Ma Cốt's separate roll is still authoritative.
          yield* halfOriginBodyWeights([...nativeBodyValues.call(this)],bodyRate);
        });
      }
      return fn();
    }finally{
      for(const undo of restorers.reverse())undo();
    }
  }
  const HONG_HOANG_BODY_NAMES=Object.freeze({
    "the_chat.pham_the":"Phàm Thai",
    "the_chat.bach_thao":"Thần Nông Dược Thể",
    "the_chat.thiet_cot":"Huyền Thiết Chiến Thể",
    "the_chat.kiem_cot":"Thượng Thanh Kiếm Cốt",
    "the_chat.hoang_co":"Hồng Hoang Thánh Thể",
    "the_chat.cuu_am":"Thái Âm Tuyệt Mạch",
    "the_chat.am_hon":"U Minh Ngự Hồn Thể",
    "the_chat.huyen_vu":"Bắc Minh Huyền Giáp",
    "the_chat.liet_duong":"Kim Ô Dương Thể",
    "the_chat.van_doc":"Vạn Độc Cổ Thể",
    "the_chat.cuu_u":"Cửu U Đoạt Sinh Thể"
  });
  function setHongHoangBodyNames(content){
    const bodies=content?.theChat;
    if(!bodies)return;
    for(const [id,ten] of Object.entries(HONG_HOANG_BODY_NAMES)){
      const row=bodies.get(id);
      if(row&&row.ten!==ten)bodies.set(id,{...row,ten});
    }
  }
  const HALF_BODY_KEYS=new Set([
    "duoc_khang","dan_tran","khi_huyet","khang_doc","ho_the","ho_the_nguong",
    "the_uy_luc","khang_hieu_ung","kiem_uy_luc","hoan_my_khi_huyet","toc_do",
    "khang_bang","khang_hoa","ho_the_tran","doc_uy_luc","doc_duong","doat_sinh"
  ]);
  const halfBodyBonuses=Object.freeze({bang:.15,am:.15});
  function halfPositiveFields(fields){
    return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Number.isFinite(v)&&v>0?v*.5:v]));
  }
  function weakenBodyDefinition(row){
    let {dac_tinh,huyet_mach,mo_ta}=row;
    if(dac_tinh){
      dac_tinh={...dac_tinh};
      for(const key of HALF_BODY_KEYS){
        if(Number.isFinite(dac_tinh[key])&&dac_tinh[key]>0)dac_tinh[key]*=.5;
      }
      if(dac_tinh.phan_phe>0&&dac_tinh.phan_phe<1)dac_tinh.phan_phe=(dac_tinh.phan_phe+1)*.5;
      if(dac_tinh.uy_luc_he)dac_tinh.uy_luc_he=halfPositiveFields(dac_tinh.uy_luc_he);
      // Default meridian cap is 5. Only halve the bonus, not the base capacity.
      if(dac_tinh.kinh_lo_toi_da===7)dac_tinh.kinh_lo_toi_da=6;
      for(const [he,amount] of Object.entries(halfBodyBonuses)){
        if(dac_tinh["ep_"+he]===.3)dac_tinh["ep_"+he]=amount;
      }
    }
    if(huyet_mach){
      // These are already loaded runtime values; native catalog schema expects
      // its original two whole aptitude points, so never rewrite the file.
      huyet_mach={...huyet_mach};
      for(const k of ["so_truong","uy_luc_he"])if(huyet_mach[k])huyet_mach[k]=halfPositiveFields(huyet_mach[k]);
      for(const k of ["khang_doc","khang_hieu_ung"])if(huyet_mach[k]>0)huyet_mach[k]*=.5;
    }
    if(row.id==="the_chat.bach_thao")mo_ta=mo_ta?.replace("50%","25%");
    if([BODY_TIEN,BODY_MA].includes(row.id))mo_ta=mo_ta?.replace("50%","25%");
    return {...row,...(dac_tinh&&{dac_tinh}),...(huyet_mach&&{huyet_mach}),...(mo_ta!==undefined&&{mo_ta})};
  }
  const bodyBalanceApplied=new WeakSet();
  function rebalanceBodyCatalog(content){
    const bodies=content?.theChat;
    if(!bodies||bodyBalanceApplied.has(bodies))return;
    for(const [id,row] of bodies){
      if(id.startsWith("the_chat.")&&(row.dac_tinh||row.huyet_mach))bodies.set(id,weakenBodyDefinition(row));
    }
    bodyBalanceApplied.add(bodies);
  }
  function installRandomBirth(tt){
    const g=tt.game,c=g.env.content;
    const obsolete=new Set([TIEN_BONE,MA_BONE]);
    for(const [id,row] of c.origins)if(row.can_mo_khoa)c.origins.set(id,{...row,can_mo_khoa:false});
    for(const [id,row] of c.theChat){
      if(obsolete.has(id))c.theChat.set(id,{...row,ti_le:0,ti_le_xuat_than:undefined});
      else if(id.startsWith("the_chat.huyet_")&&!(row.ti_le>0))c.theChat.set(id,{...row,ti_le:.05});
    }
    const sources=coreWith(tt,"startCandidates");
    const canStart=(env,id,meta)=>{try{return !!sources?.startCandidates?.(env,id,meta)?.length;}catch(_){return false;}};
    const deathHooks=tt.core["kernel/time"]?.afterPlayerDeath??coreWith(tt,"endRun")?.afterPlayerDeath;
    // Lộ phí repeat normally spends points in the game's death transaction.
    // Stop that purchase without removing any current-life buffs.
    if(Array.isArray(deathHooks))deathHooks.push(ctx=>{
      if(ctx.run?.ketThuc&&ctx.meta)delete ctx.meta.repeatFare;
    });
    const native=g.newRun;
    g.newRun=function(opts,...rest){
      const state=tt.state();
      if(this.locked||state.saveLock||state.run&&!state.run.ketThuc)return;
      const meta=state.meta;
      const afterLife=!!(state.run?.ketThuc||!state.run&&Number(meta?.kiep)>0);
      const reset=afterLife?["moKhoa","thienMenh","nextLifeGoods","repeatFare"]:["thienMenh"];
      // Native newRun synchronously clones this meta and commits its own clone
      // only on success. Restore the prior object even when birth is denied.
      const before=reset.filter(k=>meta&&Object.hasOwn(meta,k)).map(k=>[k,meta[k]]);
      // Keep the chosen game difficulty, not the previous run's seed or birth settings.
      const options={difficulty:opts?.difficulty??"normal",gioiTinh:Math.random()<.5?"nam":"nu"};
      if(typeof opts?.noGateFees==="boolean")options.noGateFees=opts.noGateFees;
      const patched=[];
      try{
        for(const [k] of before)delete meta[k];
        if(sources?.startCandidates)for(const [id,row] of c.origins){
          const elder=row.xuat_phat_theo==="truong_lao";
          const hasElder=elder&&Array.isArray(meta?.truongLao)&&meta.truongLao.length>0;
          if((!elder||hasElder)&&canStart(this.env,id.slice(7),meta))continue;
          let kinds=elder?["tong_mon"]:row.xuat_phat_theo?.loai??(row.xuat_phat_theo?.dia_danh?["tong_mon"]:["kinh_do","thanh","tran","thon"]);
          if(!this.env.world.slots.some(s=>!s.an&&kinds.includes(this.env.world.info(s.id).diaDanh?.loai)))
            kinds=["kinh_do","thanh","tran","thon","tong_mon"];
          patched.push([id,row]);c.origins.set(id,{...row,xuat_phat_theo:{loai:kinds}});
          if(!canStart(this.env,id.slice(7),meta))c.origins.set(id,{...row,xuat_phat_theo:undefined});
        }
        const plan=restrictedBirthPlan(Math.random);
        options.vktPlainBody=plan.ordinaryBody;
        const validOrigin=id=>!sources?.startCandidates||canStart(this.env,id.slice(7),meta);
        const rebirth=coreWith(tt,"khoiDauLuanHoi");
        const rate=(options.difficulty==="oneLife"?1:Number(rebirth?.khoiDauLuanHoi(meta)?.heSoDiThe))||1;
        return withRestrictedBirthRoll(c,plan,validOrigin,()=>native.call(this,options,...rest),rate);
      }finally{
        for(const [id,row] of patched)c.origins.set(id,row);
        for(const [k,value] of before)meta[k]=value;
      }
    };
  }
  const VKT_TIGER_TERRAIN=new Set(["rung_ram","rung","rung_cay","son_lam","rung_thua","son_mach","nui","doi_nui","dinh_nui"]);
  function vktTigerTerrain(w,to){
    if(!to||!w?.hasSlot?.(to))return false;
    const p=w.slot(to),i=w.info(to),d=i?.diaDanh;
    if(p?.an||p?.ngoaiHai||p?.haven||w.haven?.(to))return false;
    if(["tong_mon","thanh_tri","kinh_do","thanh","tran","thon","lang","phuong_thi","quan_ai","sao_huyet"].includes(d?.loai))return false;
    const values=[i?.diaHinh,p?.dia_hinh,d?.dia_hinh,d?.loai].flat();
    return values.some(t=>VKT_TIGER_TERRAIN.has(t));
  }
  function installFirstForestTiger(tt,mod){
    const action=MOD+"_ho_vuong_rung_dau";
    const get=r=>r?.modData?.[MOD]?.firstForestTiger;
    const seen=m=>m?.modData?.[MOD]?.forestTigerSeen===true;
    const held=s=>s?.stage==="film"||s?.stage==="flee"||s?.stage==="aftermath";
    const logFx=tt.core["kernel/effects"];
    mod.addAction(action,(ctx,arg,h)=>{
      const before=get(ctx.run);
      let next;
      if(arg?.op==="open"&&!seen(ctx.meta)&&(!before||before.stage==="armed")&&!ctx.run.active&&!ctx.run.tran&&
        !ctx.run.ketThuc&&!ctx.run.realmTrip&&vktTigerTerrain(ctx.world,arg.to))
        next={stage:"film",from:ctx.run.viTri};
      if(arg?.op==="played"&&before?.stage==="film")next={...before,stage:"flee"};
      if(arg?.op==="flee"&&before?.stage==="flee"){
        next={...before,stage:"aftermath"};
        logFx?.applyEffects?.([{log:"Ngươi chạy ra bìa rừng. Hổ Vương dừng lại ở gốc đa, không đuổi theo."}],ctx);
      }
      if(arg?.op==="done"&&before?.stage==="aftermath")next={stage:"done"};
      if(next)h.setData({...h.data(),firstForestTiger:next});
      return "khong_tick";
    });
    return ()=>{
      const g=tt.game,nativeBirth=g.newRun,nativeEnter=g.enterNode,nativeAct=g.act;
      let internal=0,present=null,timer=0;
      const remember=()=>{
        if(!seen(g.state.meta))g.ben(meta=>{
          meta.modData={...meta.modData,[MOD]:{...meta.modData?.[MOD],forestTigerSeen:true}};
        });
      };
      const step=(op,to)=>{
        internal++;try{
          const before=get(g.state.run)?.stage,result=g.modAction(MOD,action,{op,to});
          if(op==="played"&&before==="film"&&get(g.state.run)?.stage==="flee")remember();
          return result;
        }finally{internal--;queue();}
      };
      g.act=function(...args){if(!internal&&held(get(g.state.run)))return;return nativeAct.apply(this,args);};
      g.newRun=function(opts,...args){
        if(held(get(g.state.run)))return;
        if(get(g.state.run)?.stage==="done")remember();
        return nativeBirth.call(this,opts,...args);
      };
      g.enterNode=function(to,...args){
        const r=g.state.run,state=get(r),w=g.env.world;
        if(held(state))return;
        if(!seen(g.state.meta)&&(!state||state.stage==="armed")&&r?.nhanVat&&!r.active&&!r.ketThuc&&!r.tran&&!r.realmTrip&&!g.locked&&
          !g.state.saveLock&&vktTigerTerrain(w,to)&&!g.travelBlockReason?.(to)){
          step("open",to);
          if(held(get(g.state.run)))return;
        }
        return nativeEnter.call(this,to,...args);
      };
      function queue(delay=0){if(!timer)timer=setTimeout(()=>{timer=0;sync();},delay);}
      function sync(){
        const r=g.state.run,s=get(r),key=r&&!r.ketThuc&&held(s)?ascIdentity(r)+"|"+s.stage:null;
        if(["flee","aftermath","done"].includes(s?.stage))remember();
        if(present?.key===key)return;
        if(present){present.close();present=null;}
        if(!key)return;
        if(document.hidden||document.querySelector("dialog[open]")){queue(200);return;}
        if(s.stage==="film"){step("played");return;}
        const d=document.createElement("dialog");d.dataset.vktTigerStory=s.stage;
        const {note}=heavenPaper(d,"Qua nhầm đất Sơn Vương","vkt-hermit-paper");
        d.setAttribute("aria-label","Qua nhầm đất Sơn Vương");
        const lines=s.stage==="flee"?[
          "Vừa qua gốc đa, ngươi thấy một con nai nằm nguyên bên lối mòn. Không có dấu nó giãy, cũng chẳng có con gì dám tới ăn. Bấy giờ ngươi mới nhận ra: từ lúc bước vào rừng, chưa nghe một tiếng chim.",
          "Trên mỏm đá, Hổ Vương mở mắt. Nó không nhìn con nai. Nó nhìn ngươi."
        ]:["Ngươi lùi được hai bước thì nghe móng nó cào xuống đá. Khi chạy ra tới bìa rừng, ngoảnh lại, nó đã đứng ngay bên gốc đa mà không đuổi thêm. Nó chỉ muốn đuổi ngươi khỏi đất của nó."];
        for(const t of lines){const p=document.createElement("p");p.textContent=t;p.style.marginBottom="12px";note.append(p);}
        const buttons=document.createElement("div");buttons.className="vkt-ascension-actions";
        const b=document.createElement("button");b.type="button";b.className="vkt-ascension-confirm";
        b.textContent=s.stage==="flee"?"Chạy ngược ra bìa rừng":"Rời bìa rừng";
        b.onclick=()=>step(s.stage==="flee"?"flee":"done");
        d.addEventListener("cancel",e=>e.preventDefault());
        buttons.append(b);note.append(buttons);document.body.append(d);d.showModal();
        if(s.stage==="flee")dissolveFromCutscene(note);
        present={key,close(){if(d.open)d.close();d.remove();}};
      }
      tt.subscribe(queue);document.addEventListener("visibilitychange",()=>queue());queue();
    };
  }
  function installBones(tt,mod){
    // Both bones use the ordinary meridian template. The separate birth roll
    // is independent of origin bonuses and never replaces a paid body choice.
    const nativeBirth=tt.core["progress/luan_hoi"]?.birthChoice;
    const afterDeath=tt.core["kernel/time"]?.afterPlayerDeath;
    const outcomes=tt.core["combat/win_hooks"]?.sauXuTri;
    const phamTemplate=mod.original(BODY_PHAM);
    if(!phamTemplate?.khuon)throw Error("Không tìm thấy mẫu kinh mạch để thêm Tiên Cốt/Ma Cốt.");
    const definitions=[
      [BODY_TIEN,"Tiên Cốt","Tu luyện nhanh hơn 50%. Hợp chính pháp, khắc Ma Đạo; không kết liễu hay đồ sát."],
      [BODY_MA,"Ma Cốt","Tu luyện nhanh hơn 50%. Hợp ma công, khắc Chính Đạo; không tha mạng hay phế tu vi."]
    ].map(([id,ten,mo_ta])=>({...phamTemplate,id,ten,mo_ta,ti_le:0,gia_chon:999999999,dac_tinh:{toc_do:.5}}));
    mod.addContent({"player/the_chat_canh_gioi.yaml":definitions});
    let transaction=null, currentChoice=null, lethalReq=null;
    const occult=new Set(["ma","ta","hop_hoan","thi","quy","thi_hon"]);
    const words=x=>[x?.path,x?.chinh_ma,x?.phe,x?.kieuTuSi,x?.phai,...(Array.isArray(x?.tag)?x.tag:[])];
    function sideOf(x){
      if(!x)return null;
      if(x.theChat===BODY_MA||words(x).some(k=>occult.has(k)))return "ma";
      if(x.theChat===BODY_TIEN||words(x).some(k=>["chinh","chinh_dao","tien","kiem","phat"].includes(k)))return "tien";
      return null;
    }
    function person(r,id){
      const env=tt.game?.env;
      return r?.npc?.[id]??env?.content?.enemies?.get?.(id)??null;
    }
    function styleFrom(content,id){
      if(!id)return "basic";
      const it=content?.skills?.get?.(id)??content?.items?.get?.(id)
        ??content?.items?.get?.(tt.itemBase?.(id)??"");
      return sideOf(it)??"neutral";
    }
    mod.modify("damage",({attacker,target,skill,value})=>{
      if(attacker?.ma!=="ta"||!transaction&&tt.phase!=="ready")return value;
      const r=transaction?.run??tt.state().run, side=activeBone(r);
      if(!side)return value;
      const content=transaction?.content??tt.game.env.content, req=r?.tran?.req;
      const ids=[req?.enemyId,...(req?.kem??[]).map(x=>x.enemyId)].filter(Boolean);
      const foe=person(r,target?.ma)??ids.map(id=>person(r,id)).find(x=>x?.ten===target?.ten)??null;
      return boneDamage(side,styleFrom(content,skill?.id),sideOf(foe),value);
    });
    return ()=>{
      const g=tt.game, c=g.env.content, act=g.act, birth=g.newRun, view=g.encounterView;
      const pham=c.theChat?.get(BODY_PHAM);
      if(!pham){mod.log("Không tìm thấy mẫu Phàm Thể; Tiên Cốt/Ma Cốt chưa được nạp.");return;}
      for(const def of definitions)if(!c.theChat.has(def.id))c.theChat.set(def.id,def);
      g.newRun=function(opts,...rest){
        if(opts?.fromCode||opts?.vktPlainBody||this.locked||tt.state().saveLock||
          nativeBirth?.(tt.state().meta,c)?.constitution)return birth.call(this,opts,...rest);
        const die=opts?.seed?skyHash(opts.seed+"|cot-v1"):Math.random();
        const body=die<.01?BODY_TIEN:die<.02?BODY_MA:null;
        if(!body)return birth.call(this,opts,...rest);
        const old=[...c.theChat];
        try{
          for(const [id,row] of old)c.theChat.set(id,{...row,ti_le:id===body?1:0,ti_le_xuat_than:undefined});
          return birth.call(this,opts,...rest);
        }finally{for(const [id,row] of old)c.theChat.set(id,row);}
      };
      if(Array.isArray(afterDeath))afterDeath.push((ctx,reason)=>{
        const r=ctx.run;
        if(reason!=="tu_tran"||activeBone(r)!=="tien")return;
        const req=r.tran?.req??lethalReq,id=req?.enemyId,foe=person(r,id);
        const rank=Number(foe?.canhGioi??foe?.canh_gioi);
        if(Number.isFinite(rank)&&rank>=ascRank(r)+2)r.nhanVat.theChat=BODY_PHAM;
      });
      if(Array.isArray(outcomes))outcomes.push((ctx,id)=>{
        if(transaction!==ctx)return false;
        if(["tha","phe","cuop_tha"].includes(id))currentChoice=id;
        return false;
      });
      g.act=function(fn,...args){
        if(typeof fn!=="function")return act.call(this,fn,...args);
        return act.call(this,ctx=>{
          const rp=transaction,priorChoice=currentChoice,priorReq=lethalReq,r=ctx.run,n=r.nhanVat;
          const side=activeBone(r),before=count(n.chiSo?.tam_ma),kills=count(r.lifeStats?.namedKills);
          const oldActive=r.active, oldTranscript=oldActive?.transcript?.length??0;
          transaction=ctx;lethalReq=r.tran?.req??r.active?.waiting?.data?.req??null;
          try{
            const result=fn(ctx),added=Math.max(0,count(r.lifeStats?.namedKills)-kills);
            const transcript=(oldActive?.transcript??[]).slice(oldTranscript);
            const good=transcript.some(choiceIsHelp)||/^(?:cứu|giúp|chữa|cho thuốc|hộ pháp|ban phát|bố thí)/u.test(normalize(currentChoice));
            const mercy=["tha","phe","cuop_tha"].includes(currentChoice)||boneMercy.test(normalize(currentChoice));
            if(side==="tien"&&!r.ketThuc&&n.chiSo){
              const now=count(n.chiSo.tam_ma);
              if(added)n.chiSo.tam_ma=Math.max(now,before+Math.ceil(Math.max(added,now-before)*1.5));
              else if(now<before&&!good)n.chiSo.tam_ma=before;
            }
            if(side==="ma"&&!r.ketThuc&&(added||mercy)){
              const d=dataFor(r), maTinh=Math.max(0,count(d.maTinh)+added-(mercy?1:0));
              r.modData={...r.modData,[MOD]:{...d,maTinh}};
            }
            return result;
          }finally{transaction=rp;currentChoice=priorChoice;lethalReq=priorReq;}
        },...args);
      };
      const filtered=rows=>Array.isArray(rows)?rows.filter(x=>!boneBlocked(activeBone(tt.state().run),x.id,x.text??x.ten)):rows;
      for(const [getter,click] of [["cachXuTri","xuTri"],["pursuitOptions","choosePursuit"]]){
        const get=g[getter],go=g[click];
        if(typeof get!=="function"||typeof go!=="function")continue;
        g[getter]=function(...x){return filtered(get.apply(this,x));};
        g[click]=function(id,...x){
          const raw=get.call(this)?.find(y=>y.id===id);
          if(boneBlocked(activeBone(tt.state().run),id,raw?.text??raw?.ten))return;
          const prev=currentChoice;currentChoice=id;
          try{return go.call(this,id,...x);}finally{currentChoice=prev;}
        };
      }
      if(typeof view==="function"){
        g.encounterView=function(...x){
          const raw=view.apply(this,x);
          return raw?{...raw,choices:filtered(raw.choices),thuongTruc:filtered(raw.thuongTruc)}:raw;
        };
        const choose=g.choose;
        if(typeof choose==="function")g.choose=function(index,...x){
          const raw=view.call(this), row=[...(raw?.choices??[]),...(raw?.thuongTruc??[])].find(y=>y.index===index);
          if(boneBlocked(activeBone(tt.state().run),row?.id,row?.text))return;
          const prev=currentChoice;currentChoice=row?.text;
          try{return choose.call(this,index,...x);}finally{currentChoice=prev;}
        };
      }
    };
  }
  const VKT_CULTIVATION_SCALE=.1, VKT_ACTION_TIME_SCALE=.5;
  function installTimeRebalance(tt,mod){
    const diff=tt.core["balance/difficulty"],travel=tt.core["balance/travel"];
    const combat=tt.core["balance/combat"],fx=tt.core["kernel/effects"];
    const settings={};
    const modes=Object.entries(diff?.DIFFICULTY_MODES??{});
    const factor=(path,v,m)=>{if(Number.isFinite(v)&&v>0)settings[path]=v*m;};
    for(const [mode,values] of modes)factor("difficulty.DIFFICULTY_MODES."+mode+".cultivationSpeed",values?.cultivationSpeed,VKT_CULTIVATION_SCALE);
    for(const key of ["TRAVEL_YEARS_PER_UNIT","TRAVEL_MIN_YEARS"])
      factor("travel."+key,travel?.[key],VKT_ACTION_TIME_SCALE);
    for(const key of ["COMBAT_YEARS_PER_ROUND","COMBAT_YEARS_MAX"])
      factor("combat."+key,combat?.[key],VKT_ACTION_TIME_SCALE);
    if(Object.keys(settings).length)mod.setBalance(settings);
    const registry=fx?.registry??fx?.__modPrivate?.registry;
    const oldTime=registry?.get?.("time");
    const skip=new Set(["ev.dot_pha","ev.be_quan","ev.luyen_che"]);
    // Time costs inside event effects only. The native handler retains all
    // world ticks, notices, natural aging and rule checks at the adjusted cost.
    if(typeof oldTime==="function"&&!oldTime.vktHalfTime&&typeof fx?.registerEffect==="function"){
      const time=function(amount,ctx,...args){
        const id=ctx?.enc?.id??ctx?.run?.active?.id;
        if(id&&!skip.has(id)&&!ctx?.crafting&&!ctx?.tuLuyen){
          const years=Number(amount);
          if(Number.isFinite(years)&&years>0)amount=years*VKT_ACTION_TIME_SCALE;
        }
        return oldTime.call(this,amount,ctx,...args);
      };
      time.vktHalfTime=true;
      fx.registerEffect("time",time);
    }else if(typeof oldTime!=="function")mod.log("Không tìm thấy hiệu ứng thời gian sự kiện trong bản game này.");
    return ()=>{
      if(modes.length&&typeof diff?.applyDifficulty==="function"){
        const mode=tt.state().run?.difficulty??diff.currentDifficultyMode?.()??"normal";
        if(modes.some(([key])=>key===mode))diff.applyDifficulty(mode);
      }
    };
  }

  // Local QA switch for this ZIP, not an account/admin credential.
  const TEST_UNLOCK_KEY="mod:"+MOD+":test-unlocked-pntt-02615", TEST_RENOUNCE_KEY="mod:"+MOD+":test-renounced";
  let unlockedFor=null,testRenouncedFor=null;
  try { unlockedFor=sessionStorage.getItem(TEST_UNLOCK_KEY);testRenouncedFor=sessionStorage.getItem(TEST_RENOUNCE_KEY); }catch(_){}
  const testUnlockedFor=run=>!!run&&ascIdentity(run)===unlockedFor;
  function setTestUnlock(run){
    unlockedFor=ascIdentity(run)||null;
    try{if(unlockedFor)sessionStorage.setItem(TEST_UNLOCK_KEY,unlockedFor);else sessionStorage.removeItem(TEST_UNLOCK_KEY);}catch(_){}
    document.dispatchEvent(new Event("vkt-test-mode-change"));
  }
  function setTestRenounced(run){
    testRenouncedFor=ascIdentity(run)||null;
    try{if(testRenouncedFor)sessionStorage.setItem(TEST_RENOUNCE_KEY,testRenouncedFor);else sessionStorage.removeItem(TEST_RENOUNCE_KEY);}catch(_){}
  }
  const testRenounced=run=>!!run&&run.ketThuc?.lyDo==="tu_bo"&&testRenouncedFor===ascIdentity(run);
  function installTestBreakthrough(tt,mod,ladder,gate,rankMigration){
    const ACTION=MOD+"_test_dot_pha";
    const CODE_HASH="d38f9f79451dff1bdcee443b084923f42fe8ff4725e3c45aca351cb735012cc4";
    const native=tt.core["progress/dot_pha"]?.resolveBreakthrough;
    let forcedRealm=null, clicking=false;
    const isUnlocked=testUnlockedFor;
    const canTest=(unlockOnly=false)=> {
      if(document.querySelector("dialog.pn-ket-dan-film[open]")) return "Chờ hết hoạt cảnh đột phá trước.";
      const {run,saveLock}=tt.state();
      if(!run||run.ketThuc) return "Cần một kiếp đang chơi.";
      if(typeof native!=="function") return "Phiên bản game này chưa hỗ trợ nút test.";
      if(saveLock||tt.game.locked) return "Đóng tab game còn mở rồi thử lại.";
      if(tt.game.oneLifeActive) return "Không bật test trong kiếp chơi một mạng.";
      if(rankMigration.needs(run)) return "Chờ nâng cấp bản lưu trước.";
      if(ascBusy(run)||run.tamMa) return "Đóng sự kiện, kết thúc trận hoặc dừng hoạt động đang chạy trước.";
      if(ascRank(run)>=gate+1&&tt.game.env.world.id!==ASC_ATLAS_ID) return "Chờ chuyển sang Tam Giới rồi thử tiếp.";
      if(!unlockOnly&&!ladder[ascRank(run)+1]) return "Đã tới đại cảnh giới cuối.";
      return "";
    };
    mod.modify("breakthroughChance",({realm,value})=>realm===forcedRealm?1:value);
    mod.addAction(ACTION,(ctx,expected,h)=>{
      const run=ctx.run, n=run.nhanVat, oldRank=ascRank(run);
      if(clicking!==true || !isUnlocked(run)||expected!==oldRank||canTest()||ascBusy(run)) return "khong_tick";
      const d=h.data()??{};
      if(oldRank===gate&&!valid(d.route)){
        const a=snapshot(run,ctx.content.encounters);
        // Only when a test save has not earned any route. This never
        // changes the native body/path used to choose the destination.
        if(!a.auto) h.setData({...d,route:"thien"});
      }
      const had=Object.hasOwn(run.flags,"co_cong_phap"), prior=run.flags.co_cong_phap;
      try{
        if(oldRank===0)run.flags.co_cong_phap=true;
        forcedRealm=oldRank+1;
        if(native(ctx,{dan:[],thieuDot:0})!=="thanh_cong"||n.canhGioi!==oldRank+1)
          throw new Error("Nút test chưa đột phá được; tiến trình chưa bị đổi.");
      }finally{
        forcedRealm=null;
        if(oldRank===0){if(had)run.flags.co_cong_phap=prior;else delete run.flags.co_cong_phap;}
      }
      h.setData({...h.data(),didTestBreakthrough:true});
      return "khong_tick";
    });
    return root=>{
      const doc=root.ownerDocument;
      let taps=0, lastTap=0, formOpen=false, feedback="", draft="", rebirthFor=null;
      const wrap=doc.createElement("section");
      wrap.style.cssText="text-align:right;margin-top:12px";
      const refresh=()=>{
        const active=tt.state().run, rank=ascRank(active), why=canTest();
        const hadFocus=doc.activeElement?.dataset?.testField==="true";
        wrap.replaceChildren();
        const make=(parent,tag,txt)=>{
          const el=doc.createElement(tag);if(txt)el.textContent=txt;parent.append(el);return el;
        };
        if(dataFor(active).didTestBreakthrough) make(wrap,"small","Kiếp này đã dùng đột phá test. ");
        if(isUnlocked(active)){
          const btn=make(wrap,"button",ladder[rank+1]?(rank===gate?"Phi thăng test":"Đột phá test")+" → "+ladder[rank+1].ten:"Đột phá test");
          btn.type="button";btn.disabled=!!why||clicking;
          btn.onclick=()=>{
            if(clicking||canTest())return;
            clicking=true;btn.disabled=true;
            try{
              tt.game.modAction(MOD,ACTION,rank);
              if(ascRank(tt.state().run)===rank+1){
                tt.game.flushSave?.();
                const current=tt.state().run;
                const note="Đột phá test thành công: "+ladder[rank+1].ten+".";
                if(rank!==gate&&ascIdentity(current)===unlockedFor&&rank!==2)vktToast(tt.ui,note);
              }
            }finally{clicking=false;refresh();}
          };
          const rebirth=make(wrap,"button","Luân hồi lại");
          const rebirthReason=()=>canTest(true)||(typeof tt.game.giveUp==="function"?"":"Chưa thể mở Luân hồi.");
          rebirth.type="button";rebirth.style.marginLeft="8px";
          rebirth.disabled=clicking||!!rebirthReason();
          rebirth.onclick=()=>{
            const run=tt.state().run;
            if(clicking||!isUnlocked(run)||rebirthReason())return;
            rebirthFor=ascIdentity(run);refresh();
            wrap.querySelector("[data-confirm-rebirth]")?.focus();
          };
          if(rebirthFor===ascIdentity(active)){
            const ask=make(wrap,"div");
            ask.setAttribute("role","group");ask.setAttribute("aria-label","Xác nhận kết thúc kiếp hiện tại");
            make(ask,"p","Kết thúc kiếp này để luân hồi? Tiến trình của kiếp này sẽ dừng, không xoá hồ sơ.");
            const cancel=make(ask,"button","Giữ kiếp này");
            cancel.type="button";cancel.onclick=()=>{rebirthFor=null;refresh();};
            const confirm=make(ask,"button","Xác nhận Luân hồi");
            confirm.type="button";confirm.dataset.confirmRebirth="true";
            confirm.style.marginLeft="8px";confirm.disabled=rebirth.disabled;
            confirm.onclick=()=>{
              const run=tt.state().run;
              if(clicking||!isUnlocked(run)||ascIdentity(run)!==rebirthFor||rebirthReason())return;
              clicking=true;rebirthFor=null;confirm.disabled=true;
              try {tt.game.giveUp();if(tt.state().run?.ketThuc)tt.game.flushSave?.();}
              finally {clicking=false;refresh();}
            };
          }
          const close=make(wrap,"button","Tắt test");
          close.type="button";close.style.marginLeft="8px";
          close.onclick=()=>{
            setTestUnlock(null);
            formOpen=false;feedback="";taps=0;lastTap=0;rebirthFor=null;refresh();
          };
          make(wrap,"p","Bản tester: dùng hồ sơ trình duyệt và kiếp chơi riêng. Tắt test để thử điều kiện chơi thật.");
          if(why) make(wrap,"p",why);
        }else{
          const bang=make(wrap,"button","!");
          bang.type="button";bang.setAttribute("aria-label","Dấu chấm than");
          bang.style.cssText="font-size:11px;min-width:19px;padding:0 4px;opacity:.6;";
          bang.onclick=()=>{
            const now=Date.now();taps=now-lastTap<=1800?taps+1:1;lastTap=now;
            if(taps===5){formOpen=true;taps=0;refresh();wrap.querySelector("input")?.focus();}
          };
          if(formOpen){
            const form=make(wrap,"form");
            form.style.cssText="margin-top:8px";
            make(form,"p","Mỗi lần bấm Đột phá test lên một đại cảnh giới trong kiếp hiện tại.");
            const input=make(form,"input");
            input.type="password";input.setAttribute("aria-label","Mã test");
            input.dataset.testField="true";input.placeholder="Nhập mã test";input.autocomplete="off";
            input.maxLength=32;input.value=draft;input.oninput=()=>{draft=input.value;};
            const enter=make(form,"button","Mở test");enter.type="submit";
            enter.style.marginLeft="8px";
            form.onsubmit=async e=>{
              e.preventDefault();
              const reason=canTest(true);
              if(!globalThis.crypto?.subtle){feedback="Mở game bằng HTTPS để kiểm tra mã test.";refresh();return;}
              const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(draft.trim().toLowerCase()))),b=>b.toString(16).padStart(2,"0")).join("");
              if(hash!==CODE_HASH){feedback="Mã không đúng.";draft="";refresh();return;}
              if(reason){feedback=reason;refresh();return;}
              setTestUnlock(tt.state().run);
              draft="";feedback="";formOpen=false;
              refresh();
            };
            if(feedback){const status=make(form,"p",feedback);status.setAttribute("role","status");}
            if(hadFocus)input.focus();
          }
        }
      };
      return {wrap,refresh};
    };
  }
  const VKT_HERO_PRESETS = [
  // === 18 NAM TU SĨ & YÊU TỘC ===
  { id: 'nam_kiem', gender: 'nam', label: 'Bạch Y Kiếm Tiên' },
  { id: 'nam_bach_kiem', gender: 'nam', label: 'Bạch Phát Kiếm Khách' },
  { id: 'nam_loi_tu', gender: 'nam', label: 'Tử Điện Lôi Tu' },
  { id: 'nam_hoa_tu', gender: 'nam', label: 'Xích Viêm Hỏa Tu' },
  { id: 'nam_phap', gender: 'nam', label: 'Thanh Lam Pháp Tu' },
  { id: 'nam_tran_su', gender: 'nam', label: 'Thiên Cơ Trận Sư' },
  { id: 'nam_dan_su', gender: 'nam', label: 'Thanh Ngọc Đan Sư' },
  { id: 'nam_doc_tu', gender: 'nam', label: 'U Lục Độc Tu' },
  { id: 'nam_ma', gender: 'nam', label: 'Huyền Y Ma Tôn' },
  { id: 'nam_am_sat', gender: 'nam', label: 'U Ảnh Thích Khách' },
  { id: 'nam_phat_tu', gender: 'nam', label: 'Kim Cương Phật Tu' },
  { id: 'nam_the', gender: 'nam', label: 'Lãng Khách Thể Tu' },
  { id: 'nam_tan_tu', gender: 'nam', label: 'Tiêu Dao Tán Tu' },
  { id: 'nam_lao_to', gender: 'nam', label: 'Lão Tổ Hạc Bào' },
  { id: 'yt_long_nam', gender: 'nam', label: 'Thanh Long Yêu Tộc' },
  { id: 'yt_ho_nam', gender: 'nam', label: 'Bạch Hổ Yêu Tướng' },
  { id: 'yt_lang_nam', gender: 'nam', label: 'Lang Vương Yêu Tộc' },
  // === 18 NỮ TU SĨ & YÊU TỘC ===
  { id: 'nu_kiem', gender: 'nu', label: 'Thanh Trúc Kiếm Tiên' },
  { id: 'nu_bang_tu', gender: 'nu', label: 'Hàn Băng Tiên Tử' },
  { id: 'nu_hoa_tu', gender: 'nu', label: 'Chu Tước Hỏa Nữ' },
  { id: 'nu_loi_tu', gender: 'nu', label: 'Cửu Thiên Lôi Nữ' },
  { id: 'nu_tien_tu', gender: 'nu', label: 'Nguyệt Bạch Tiên Tử' },
  { id: 'nu_duoc_tien', gender: 'nu', label: 'Dược Tiên Áo Ngọc' },
  { id: 'nu_cam_tu', gender: 'nu', label: 'Tố Cầm Âm Tu' },
  { id: 'nu_doc_tu', gender: 'nu', label: 'Mỹ Nhân Độc Sư' },
  { id: 'nu_hop_hoan', gender: 'nu', label: 'Hợp Hoan Mị Tiên' },
  { id: 'nu_hh_tayvuc', gender: 'nu', label: 'Hợp Hoan Tây Vực' },
  { id: 'nu_ma', gender: 'nu', label: 'Huyết Nguyệt Ma Nữ' },
  { id: 'nu_thich_khach', gender: 'nu', label: 'Hắc Dạ Ảnh Nữ' },
  { id: 'nu_the_tu', gender: 'nu', label: 'Nữ Hiệp Võ Tu' },
  { id: 'nu_ni_co', gender: 'nu', label: 'Tịnh Tâm Ni Cô' },
  { id: 'nu_trung_quy', gender: 'nu', label: 'Quý Phụ Tử Y' },
  { id: 'nu_lao_ba', gender: 'nu', label: 'Thái Thượng Lão Bà' },
  { id: 'yt_ho_nu', gender: 'nu', label: 'Hồ Tộc Mỹ Nhân' },
  { id: 'yt_xa_nu', gender: 'nu', label: 'Thanh Xà Yêu Nữ' },
  { id: 'yt_phuong_nu', gender: 'nu', label: 'Phượng Hoàng Yêu Hậu' },
  ];
  // Tranh chân dung nhân vật chính: Thái Bình Dương.
  function installMainPortraits(tt,mod){
    if(tt.mods?.some(x=>x.id==="van_kiep_hoa_do_giam"&&!x.crashed&&!x.disabled))return ()=>{};
    const urls=new Map(), savedSrc=new WeakMap();
    const path=(kind,id)=>"ui/hero_"+kind+"/"+id+".webp";
    const baseKey="mod:"+MOD+":hero:";
    const defaultKey="mod:"+MOD+":hero_default";
    const valid=id=>VKT_HERO_PRESETS.some(h=>h.id===id);
    const run=()=>tt.phase==="ready"?tt.state()?.run:null;
    let memoryId=null,queued=false;
    function selected(){
      const r=run();
      let id;
      try{id=(r?.seed&&localStorage.getItem(baseKey+r.seed))||r?.modData?.[MOD]?.heroId||localStorage.getItem(defaultKey);}
      catch(_){}
      return memoryId&&memoryId.seed===(r?.seed??null)?memoryId.id:valid(id)?id:null;
    }
    function applyImage(img,url){
      const now=img.getAttribute("src"),prev=savedSrc.get(img);
      if(!url){
        if(prev&&now===prev.applied)img.setAttribute("src",prev.original);
        savedSrc.delete(img);
        return;
      }
      if(now!==url){
        savedSrc.set(img,{original:prev&&now===prev.applied?prev.original:now??"",applied:url});
        img.setAttribute("src",url);
      }
    }
    function repaint(){
      const id=selected(), body=id?urls.get(path("body",id)):null;
      for(const im of document.querySelectorAll("#hud .bnv-giua img.km-nguoi"))applyImage(im,body);
    }
    function schedule(){
      if(queued)return;
      queued=true;requestAnimationFrame(()=>{queued=false;repaint();});
    }
    return async ()=>{
      const packAsset=async name=>{
        const url=mod.assetUrl?.(name);
        if(url)try{const r=await fetch(url);if(r.ok)return await r.blob();}catch(_){}
        return readCutFromPack(name);
      };
      const manifest=await packAsset("ui/hoa-do-giam.json");
      if(!manifest)return;
      const {rows,sizes}=JSON.parse(await manifest.text());
      if(!rows||!Array.isArray(sizes)||!sizes.length||sizes.length>8)return;
      const entries=Object.entries(rows).filter(([name])=>/^ui\/hero_(?:body|avatar)\/[a-z0-9_]+\.webp$/u.test(name));
      const needed=[...new Set(entries.map(([,r])=>r[0]))];
      const bins=new Map(await Promise.all(needed.map(async i=>[i,await packAsset("ui/hoa-do-giam-"+i+".bin")])));
      if(needed.some(i=>bins.get(i)?.size!==sizes[i]))return;
      for(const [name,[i,offset,size]] of entries){
        const bin=bins.get(i);
        if(bin&&offset>=0&&size>0&&offset+size<=bin.size)urls.set(name,URL.createObjectURL(bin.slice(offset,offset+size,"image/webp")));
      }
      const presets=VKT_HERO_PRESETS.filter(h=>urls.has(path("avatar",h.id))&&urls.has(path("body",h.id)));
      if(!presets.length)return;
      mod.ui.addPanel({
        id:"tao_nhan_vat_panel",title:"Tạo hình nhân vật",
        mount(el){
          const grid=document.createElement("div");grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(82px,100%),1fr));gap:6px";
          const buttons=new Map();
          const update=()=>{const id=selected();for(const [key,b] of buttons)b.setAttribute("aria-pressed",String(id===key));};
          const choose=id=>{
            const seed=run()?.seed??null;
            memoryId={seed,id};
            try{
              if(id){if(seed)localStorage.setItem(baseKey+seed,id);localStorage.setItem(defaultKey,id);}
              else{if(seed)localStorage.setItem(baseKey+seed,"__game_default__");localStorage.setItem(defaultKey,"__game_default__");}
            }catch(_){}
            update();schedule();
          };
          const reset=document.createElement("button");reset.type="button";reset.className="nut-phu";reset.textContent="Dùng hình mặc định";reset.onclick=()=>choose(null);
          for(const h of presets){
            const btn=document.createElement("button");btn.type="button";btn.className="nut-phu";
            btn.style.cssText="display:grid;justify-items:center;align-content:start;min-width:0;gap:4px;padding:5px;white-space:normal";
            const img=document.createElement("img");img.src=urls.get(path("avatar",h.id));img.alt="";img.loading="lazy";img.style.cssText="width:68px;max-width:100%;aspect-ratio:1;object-fit:cover;border-radius:5px";
            const title=document.createElement("span");title.textContent=h.label;
            btn.append(img,title);btn.onclick=()=>choose(h.id);buttons.set(h.id,btn);grid.append(btn);
          }
          el.append(reset,grid);update();
        }
      });
      tt.subscribe(schedule);
      new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["src"]});
      schedule();
    };
  }

  let ready;
  (window.phamNhanBuiltinQueue ??= []).push({
    id: MOD,
    boot(tt, mod) {
      const realms = tt.core["kernel/realms"];
      const ladder = realms?.CANH_GIOI;
      const gate = Array.isArray(ladder) ? ladder.findIndex(x=>x.id===GATE) : -1;
      const slots = gate >= 0 ? ladder.slice(gate+1,gate+14) : [];
      if (slots.length !== 13 || slots.some(x=>!x.id.startsWith("hau_hoa_than_"))) {
        mod.log("Không tìm thấy thang cảnh giới của gói này. Thử chỉ bật một mod thêm cảnh giới.");
        return;
      }
      const mainPortraitsReady=installMainPortraits(tt,mod);
      const mortalBoot=!isUpperMap(ascPeek(tt,localStorage)?.banDo);
      if(mortalBoot)configureLatePillBalance(tt,mod);
      if(VKT_ENABLE_ITEM_REWORK&&!mortalBoot)mod.setBalance({"cultivation.DUOC_KHANG_GOC":0.55,"cultivation.SO_DAN_BE_QUAN":1});
      const timeRebalanceReady=mortalBoot?()=>{}:installTimeRebalance(tt,mod);
      const mortalRetreatReady=installMortalRetreatLimit(tt,mod,gate,ladder);
      mod.setBalance({"familiar.FAMILIAR_BODY_DISCOUNT":0.10});
      const rankMigration=installRankMigration(tt,mod,gate);
      const mountTest=installTestBreakthrough(tt,mod,ladder,gate,rankMigration);
      const seaReady=installRealmTravel(tt,mod,gate+1,ladder);
      mod.modify("travelDistance",({from,to,value})=>{
        if(tt.phase!=="ready")return value;
        const w=tt.game?.env?.world,gx=w?.geoV22;
        if(!gx?.tenfold||!Number.isFinite(value))return value;
        if(gx.upper&&(realmZone(w,from)!=="tien"||realmZone(w,to)!=="tien"))return value;
        return value*TENFOLD_SCALE;
      });
      installQuarterTravelTime(mod);
      const heavenReady=installHeavenNotice(tt,mod);
      const upperStats=installUpperStats(tt,mod,gate+1,ladder);
      const ascension=installAscension(tt,mod,gate+1,ladder,upperStats);
      const broker=installVktRumorBroker(tt,mod);
      const nativeQuote=installNativePaidRumors(tt,mod);
      const rumorDialogueReady=installRumorDialogue(tt,realms,broker,nativeQuote);
      installExtendedBreakthrough(tt,mod,ladder);
      const sky=installSkyRoute(tt,mod,gate,realms,broker);
      const voidReady=installVoidInvasion(tt,mod,ladder,gate,broker);
      const hong=installHongHoang(tt,mod,ladder,gate+1,broker);
      const tigerReady=installFirstForestTiger(tt,mod);
      const bonesReady=installBones(tt,mod);
      const mood=installBattleMind(tt,mod);
      installTenfoldVenues(tt,mod);
      const playbackReady=installExpandedPlaybackSpeeds(tt,mod);
      const storyReady=installStoriesEverywhere(tt,mod);
      const imperialReady=installImperialCourt(tt,mod);
      const startingEra=installStartingEra(tt,mod);
      const startCultivation=installStartingCultivation(tt,mod);
      const restoreItemVault=installItemVaultRestore(tt,mod);
      const mortalPills=installMortalPillContent(tt,mod,gate);
      addWeakBirthRoot(mod);
      const hermitReady=installHermitCodices(tt,mod,ladder,gate,broker);
      installBeastTerritory(tt,mod);
      installWinterGate(tt,mod);
      installStoryScenes(tt,mod);
      installAuthoredStoryRepairs(mod);
      const sectBoardReady=installSectBoardRanks(tt,mod,ladder);
      const itemDiscovery=VKT_ENABLE_ITEM_REWORK?installItemDiscovery(tt,mod,realms):()=>{};
      const newbieProtection=installNewbieProtection(tt,mod);
      const phamRelicBan=installPhamRelicBan(tt,mod);
      const realmLoot=installRealmLoot(tt,mod);
      const longevityDrops=installLongevityDrops(tt,mod);
      const aliases=installUpperItemNames(tt,mod,gate+1,ladder,true);
      const atmosphere=installAtlasAtmosphere(tt,mod,gate+1);
      const settleFog=installLocalFog(tt,mod);
      installMeasuredRescues(mod);
      installDoseLimits(tt,mod);
      installInjuryAndTravel(tt,mod);
      const secretPillReady=installSecretPill(tt,mod);
      const compatPenalty=installCompatPenalty(tt,mod);
      mod.addAction(GEO_NATIVE_UPPER,(ctx,_arg,h)=>{
        const d=h.data()??{},r=ctx.run;
        if(ctx.world.id!==ASC_ATLAS_ID||r.ketThuc||r.banDo!==ctx.world.id||!String(d.geoFog??"").startsWith("22/upper/"))return "khong_tick";
        translateUpperFog(ctx);
        h.setData({...d,geoFog:"atlas-native-v1",geoUpper:0});
        return "khong_tick";
      });
      mod.addAction(GEO_PRIME,(ctx,stamp,h)=>{
        const r=ctx.run,p=ctx.world.geoV22,old=h.data()??{};
        if(!p||stamp!==p.stamp||old.geoFog===stamp||!ctx.world.hasSlot(r.viTri))return "khong_tick";
        const point=ctx.world.slot(r.viTri);
        if(Array.isArray(r.vungDaMo)){
          if(p.tenfold){
            const relevant=new Set(p.coords.map(x=>x.slot));
            const preserve=p.upper?r.vungDaMo.filter(([x,y])=>!pointInAtlas(x,y,p.coast)&&y>p.box[3]-15):[];
            const visited=[...new Set([...(r.daKhamPha??[]),r.viTri])].filter(id=>relevant.has(id)&&ctx.world.hasSlot(id));
            const fog=visited.map(id=>{const at=ctx.world.slot(id);return [at.x,at.y,NEAR_FOG/TENFOLD_SCALE];});
            r.vungDaMo=[...preserve,...fog];
            if(!r.vungDaMo.length)r.vungDaMo=[[point.x,point.y,NEAR_FOG]];
          }else r.vungDaMo=[[point.x,point.y,NEAR_FOG]];
        }
        h.setData({...old,geoFog:stamp});
        return "khong_tick";
      });
      const realmStatus=installRealmFactions(tt,mod,gate+1,rankMigration.needs);
      const enableNpcFloor = installNativeNpcFloor(tt,mod,gate+1,rankMigration.needs);
      const names = slots.map(x=>x.ten);
      let projected = null;
      let shown;
      const apply = route => {
        if (shown === route) return;
        shown = route;
        slots.forEach((x,i)=>{x.ten=label(names[i],i,route)});
      };
      const applyState = state => {
        const run = state?.run;
        const realm = run?.nhanVat?.canhGioi;
        if (!run || run.ketThuc || rankMigration.needs(run) || realm < gate) {
          projected = null; apply(null); return;
        }
        const a = snapshot(run,tt.content.encounters);
        if (realm === gate) projected = a.route || a.auto;
        apply(a.route || (realm === gate ? a.auto : projected || a.auto || "cu"));
      };
      const remember = (ctx,value,h) => {
        if (!(ctx.run?.nhanVat?.canhGioi > gate)) return "khong_tick";
        const d = h.data() ?? {};
        if (!valid(d.route)) {
          const a = snapshot(ctx.run,ctx.content.encounters);
          h.setData({...d,route:valid(value) ? value : (a.auto || "cu")});
        }
        return "khong_tick";
      };
      mod.addAction(LOCK,remember);
      mod.addFinishHook((ctx,h)=>{
        let d=h.data() ?? {};
        const run=ctx.run, enc=run.active;
        if (enc && ctx.content.encounters.get(enc.id)?.kind === "su_kien"
          && Array.isArray(enc.transcript) && enc.transcript.some(choiceIsHelp)) {
          const help=originalHelp(d);
          if (!help.includes(enc.id)) {
            d={...d,help:[...help,enc.id]};
            h.setData(d);
          }
        }
        if (run.nhanVat.canhGioi>gate && !rankMigration.needs(run) && !valid(d.route)) {
          const a=snapshot(run,ctx.content.encounters);
          h.setData({...d,route:projected || a.auto || "cu"});
        }
      });
      const original = mod.original("ev.dot_pha");
      if (original?.requires && typeof original.requires === "object") {
        mod.addCondition(CHECK, (_value,ctx)=>{
          if(rankMigration.needs(ctx.run))return false;
          if(ascension.held(ctx.run,ctx.world))return false;
          if (ctx.run.nhanVat.canhGioi !== gate) return true;
          const a=snapshot(ctx.run,ctx.content.encounters);
          return !!(a.route || a.auto);
        }, {describe:()=> "Chưa định Đạo Lộ. Mở bảng Đạo Lộ để xem điều kiện."});
        const QI_GATE=MOD+"_luyen_khi_tang_chin";
        mod.addCondition(QI_GATE,(_value,ctx)=>{
          const layer=luyenKhiLayer(ctx.run.nhanVat,realms);
          return !layer||layer.level>=9;
        },{describe:()=>"Cần đạt Luyện Khí tầng 9 mới xung kích Trúc Cơ."});
        const SKY_GATE=MOD+"_tien_lo_bat_buoc";
        mod.addCondition(SKY_GATE,(_value,ctx)=>sky.ordinaryOK(ctx.run),{describe:()=>"Cần tìm Tiên Lộ và đạt Độ Kiếp Hậu kỳ trở lên."});
        const HH_GATE=MOD+"_hong_hoang_bat_buoc";
        mod.addCondition(HH_GATE,(_value,ctx)=>hong.ordinaryOK(ctx.run),{describe:()=>"Cần từng bước vào Hồng Hoang mới có thể vượt cảnh giới này."});
        mod.patchContent({"ev.dot_pha":{requires:{...original.requires,[CHECK]:true,[QI_GATE]:true,[SKY_GATE]:true,[HH_GATE]:true}}});
      }
      tt.on("breakthrough",ev=>{
        if (!ev.success || ev.realm !== gate+1) return;
        const run=tt.state().run;
        if (!run || run.ketThuc || rankMigration.needs(run) || valid(dataFor(run).route)) return;
        tt.game.modAction(MOD,LOCK,projected);
      });
      const mount = root => {
        const test=mountTest(root);
        const render = () => {
          const run=tt.state().run;
          root.replaceChildren();
          const line=(tag,t)=>{const el=root.ownerDocument.createElement(tag);el.textContent=t;root.append(el);return el;};
          if (!run) { line("p","Chưa có kiếp đang chơi.");return; }
          const a=snapshot(run,tt.content.encounters);
          if(rankMigration.needs(run)){
            line("p",rankMigration.status()||"Đang chuyển cảnh giới cũ sang thang mới.");
            if(rankMigration.status()){
              const retry=line("button","Thử nâng cấp bản lưu lại");retry.type="button";retry.onclick=rankMigration.retry;
            }
            return;
          }
          line("p",realmStatus());
          line("p",mood.status());
          if(tt.game.env.world.geoV22)line("p","Địa đồ: "+tt.game.env.world.geoV22.title);
          const layer=luyenKhiLayer(run.nhanVat,realms);
          if(layer)line("p",`Luyện Khí tầng ${layer.level}/9 · tu vi tầng hiện tại ${layer.progress}%`);
          if(ascension.held(run)){
            line("p","Đang ở lại Phàm Giới. Di chuyển và giao chiến hao tuổi thọ gấp đôi.");
            const resume=line("button","Mở lại Phi thăng");resume.type="button";resume.disabled=ascBusy(run);resume.onclick=ascension.resume;
          }
          mortalPills(line,run);
          for(const [kind] of RUMOR_NEWS){
            const hint=broker.mark(run,kind);
            if(hint?.text&&kind!=="sky"&&kind!=="hong")line("p","Lời đồn đã mua: "+hint.text);
          }
          sky.render(line,run);
          hong.render(line,run,tt.game.env.world);
          if(activeBone(run)==="ma")line("p","Ma tính: "+count(dataFor(run).maTinh));
          if(ascRank(run)===gate&&!ascBusy(run)){
            const up=line("button","Phi thăng");up.type="button";
            up.disabled=!tt.game.canDo("ev.dot_pha");
            up.onclick=()=>tt.game.dotPha();
          }
          if(tt.game.env.world.id===ASC_ATLAS_ID)line("p","Qua giới: dùng Truyền Tống Trận tại Thiên Cung, Vạn Ma Điện hoặc Vạn Linh Thành. Cố bay sẽ gặp Đại Yêu Chi Tổ.");

          if(ascension.status()){
            line("p",ascension.status());
            const retry=line("button","Thử chuyển bản đồ lại");retry.type="button";retry.onclick=ascension.retry;
          }
          line("h3",a.route?"Đã chọn: "+TITLE[a.route]:"Dự kiến: "+(TITLE[a.auto] || "Chưa đủ điều kiện"));
          line("p","Phân nhánh và phi thăng khi vượt Độ Kiếp Kỳ. Sau khi chốt, Đạo Lộ không đổi trong kiếp này.");
          line("p",`Ngộ tính: ${a.insight} · Tâm ma: ${a.demons} · Sự kiện: ${a.events} · Giúp người: ${a.helpful} · Hạ NPC: ${a.kills}`); 
          for (const [tag,key,t] of [
            ["Ma Đạo","ma","Game ghi nhận đang tu Tà đạo. Không xét số người đã giết."],
            ["Địa Đạo","dia","Đang tu chính và đã giết ít nhất một NPC được game ghi nhận."],
            ["Nhân Đạo","nhan","Đang tu chính, chưa giết NPC, có ít nhất 3 sự kiện giúp người khác nhau và Tâm ma bằng 0."],
            ["Thiên Đạo","thien","Đang tu chính, Ngộ tính từ 20 và đã hoàn tất không quá 12 sự kiện."]
          ]) line("p",(a.auto===key?"✓ ":"")+tag+": "+t);
          if (a.route === "ma" || (!a.route && a.auto === "ma")) line("p","Luyện Hư → Hợp Thể → Đại Thừa → Độ Kiếp Kỳ → "+MA.join(" → "));
          root.append(test.wrap);test.refresh();
        };
        render();
        return tt.subscribe(render);
      };
      const bagShopReady=installBagShop(tt,mod);
      mod.ui.addPanel({id:"dao_lo",title:"Đạo Lộ",mount});
      mod.ui.addSlot("characterTab",{id:"dao_lo",title:"Đạo Lộ",mount});
      // The ready phase runs before the first game HUD render.
      ready = () => {
        tigerReady();
        let started=false;
        rankMigration.ensure(()=>{
          if(started)return;
          started=true;
          void (async()=>{
          const later=(name,fn)=>setTimeout(()=>Promise.resolve().then(fn).catch(e=>console.warn(name,e)),0);
          later("Kiểm tra tương thích mod:",compatPenalty);
          timeRebalanceReady();
          sectBoardReady?.();
          warmVktTypography();
          warmVktMapNames(tt);
          const refreshGeography=installGeographyLifecycle(tt,mod);
          refreshGeography().catch(error=>console.warn("Địa đồ bổ sung:",error));
          upperStats.ready();
          enableNpcFloor();
          applyState(tt.state());
          tt.subscribe(applyState);
          ascension.ready();
          seaReady();
          voidReady?.();
          heavenReady();
          bonesReady();
          rumorDialogueReady();
          rebalanceBodyCatalog(tt.game.env.content);
          setHongHoangBodyNames(tt.game.env.content);
          mood.ready();
          aliases();
        phamRelicBan();
        realmLoot();
        longevityDrops();
        newbieProtection();
        installMortalBeastCombat(tt,mod);
        itemDiscovery();
        mortalRetreatReady();
          atmosphere();
          settleFog();
          installProgressLabels(tt,gate,realms);
          installRealmTitleLayout();
          startCultivation();
          hermitReady();
          restoreItemVault();
          installSectReadCache(tt);
          installRandomBirth(tt);
          bagShopReady();
          installShortStats();
          // Standalone assets are shipped with the game, not updated from the community mod feed.
          })().catch(error=>{
            document.querySelector("[data-dia-do-mount]")?.remove();
            console.warn("Tính năng bổ sung chưa nạp được:",error);
          });
          Promise.resolve(mainPortraitsReady()).catch(err=>console.warn("Chưa nạp được chân dung:",err));
          startingEra();
          imperialReady?.();
          playbackReady?.();          storyReady?.();
          secretPillReady?.();
          // The standalone game uses its built-in breakthrough animation.
        });
      };
    },
    ready() { if (ready) ready(); }
  });
})();




