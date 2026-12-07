/* PNTT only. The ordinary game keeps authority over the saved reign. */
(function () {
  "use strict";
  let active;
  const current = (selector)=>document.querySelector(selector);
  function play() {
    if (active) return active;
    const task = new Promise((resolve)=>{
      const d=document.createElement("dialog");
      d.className="pntt-coronation";d.setAttribute("aria-label","Hoạt cảnh Đăng cơ");
      d.style.cssText="position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#000;color:#fff";
      const v=document.createElement("video");
      v.preload="auto";v.playsInline=true;v.disablePictureInPicture=true;
      v.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000";
      const prompt=document.createElement("div");
      prompt.style.cssText="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(86vw,28rem);text-align:center;padding:1rem;background:#16181be8;border:1px solid #888;border-radius:.35rem";
      const status=document.createElement("p"),start=document.createElement("button"),fallback=document.createElement("button"),sound=document.createElement("button");
      status.setAttribute("role","status");start.textContent="Phát hoạt cảnh";fallback.textContent="Tiếp tục không xem phim";
      for (const b of [start,fallback,sound]) { b.type="button"; b.style.color="#171717";b.style.background="#eee";b.style.margin=".25rem"; }
      sound.textContent="Bật âm thanh";
      sound.style.position="absolute";sound.style.bottom="max(.6rem, env(safe-area-inset-bottom))";sound.style.right="max(.6rem, env(safe-area-inset-right))";
      prompt.append(status,start,fallback);d.append(v,prompt,sound);
      const selected=matchMedia("(orientation: portrait)").matches?"doc":"ngang";
      const base="/media/dang-co-v1/", src=base+selected+".mp4";
      let done=false, stalled=0, generation=0, source=src, fallbackUsed=false;
      const clear=()=>{clearTimeout(stalled);stalled=0;};
      const finish=(watched)=>{
        if(done)return;done=true;clear();v.pause();d.remove();
        v.removeAttribute("src");v.load();resolve(watched);
      };
      function notice(message,action,escape){
        prompt.hidden=false;status.textContent=message;start.textContent=action||"Phát hoạt cảnh";start.hidden=!action;fallback.hidden=!escape;sound.hidden=true;
      }
      const fail=()=>{
        if(done)return;clear();
        if(selected==="doc"&&!fallbackUsed){fallbackUsed=true;source=base+"ngang.mp4";begin(true);return;}
        notice("Chưa tải được hoạt cảnh Đăng cơ.","Tải lại",true);
      };
      function loading(buffering){
        clear();
        if(!buffering||!prompt.hidden)notice("Đang tải hoạt cảnh Đăng cơ…",null,false);
        stalled=setTimeout(()=>{if(!done)notice("Hoạt cảnh tải chậm. Có thể thử lại hoặc tiếp tục chơi.","Tải lại",true);},18000);
      }
      function begin(reset){
        const n=++generation;
        if(reset){v.src=source;v.load();}
        loading(false);
        Promise.resolve(v.play()).catch(err=>{
          if(done||n!==generation||err?.name==="AbortError")return;
          if(err?.name==="NotAllowedError"){
            clear();notice("Bấm để xem hoạt cảnh Đăng cơ.","Phát hoạt cảnh",false);
          }else fail();
        });
      }
      start.onclick=()=>begin(!fallback.hidden);
      fallback.onclick=()=>finish(false);
      sound.onclick=()=>{v.muted=false;sound.hidden=true;};
      d.addEventListener("cancel",e=>e.preventDefault());
      v.addEventListener("ended",()=>finish(true));
      v.addEventListener("error",fail);
      v.addEventListener("waiting",()=>loading(v.currentTime>0));
      v.addEventListener("playing",()=>{clear();prompt.hidden=true;sound.hidden=!v.muted;});
      v.addEventListener("pause",()=>{if(!done&&!v.ended&&v.currentTime>0&&!document.hidden)notice("Hoạt cảnh đang tạm dừng.","Phát tiếp",false);});
      document.body.append(d); d.showModal();
      v.muted=!!(navigator.userActivation&&!navigator.userActivation.isActive);
      v.src=src;begin(false);
    }).catch(()=>{current(".pntt-coronation")?.remove();return false;});
    active=task.finally(()=>{active=null;});
    return active;
  }

  // Separate launch surface: no game state, storage or player data is sent.
  // When no server URL is configured, don't prompt, guess an IP or block play.
  let trialChecked=false;
  const atlas="/core/canh-gioi/ui/dia-do-10x/nui-may-v1";
  async function earthlyTrial() {
    // An ascended character can still see the prologue as a memory of Phàm Giới.
    // The synthetic survey never includes their inventory, location or run.
    const res=await fetch(atlas+".json",{credentials:"same-origin",signal:AbortSignal.timeout(3500)});
    if(!res.ok)return null;
    const raw=await res.json(),slots=[],names=new Map();
    for(const [id,at] of Object.entries(raw.rows??{})){
      const [x,y,land,,,name]=at;
      if(!land||!Number.isFinite(x)||!Number.isFinite(y)||!name)continue;
      const capital=/(?:Hoàng Thành|Hoàng Đô|Đế Đô|Kinh Đô)/iu.test(name);
      if(!capital)continue;
      slots.push({id,x,y});names.set(id,{ten:name,loai:"kinh_do"});
    }
    if(!slots.length)return null;
    slots.push({id:"trial.entry",x:1007,y:693});
    return {world:{slots,info:id=>({diaDanh:names.get(id)})},run:{viTri:"trial.entry"},mapBox:raw.box};
  }
  async function maybeStart({world,run,guard,upper=false}={}){
    if(trialChecked||!world||!run||!window.PNTTRoyalTrial?.start||(!upper&&!world.geoV22)||run.tran||run.active||run.ketThuc||run.realmTrip)return false;
    trialChecked=true;
    try{
      const cfg=await fetch("/royal-trial-config.json",{cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(2000)});
      if(!cfg.ok)return false;
      const {endpoint}=await cfg.json();
      if(typeof endpoint!=="string"||!endpoint)return false;
      const url=new URL(endpoint);
      if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/v1/claim"||url.search||url.hash)return false;
      const claim=async({signal}={})=>{
        try{
          const response=await fetch(url,{method:"POST",headers:{"X-PNTT-Trial":"coronation-v1"},credentials:"omit",cache:"no-store",signal:signal||AbortSignal.timeout(3000)});
          return response.ok&&(await response.json())?.granted===true;
        }catch(_){return false;}
      };
      const ctx=upper?await earthlyTrial():{world,run,mapBox:world.geoV22?.box};
      if(!ctx)return false;
      return await window.PNTTRoyalTrial.start({...ctx,claim,guard,mapUrl:atlas+".webp"});
    }catch(_){return false;}
  }
  window.PNTTCoronation=Object.freeze({play,maybeStart});
})();
