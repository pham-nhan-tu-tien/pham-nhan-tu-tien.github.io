"use strict";
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");

const PHRASE="Ta muốn làm HOÀNG ĐẾ";
const { routeFor, fitFigure } = require("../royal-trial.js");
for(const ink of [{left:25,top:50,right:75,bottom:140},{left:36,top:70,right:84,bottom:170}]){
  const fit=fitFigure({width:100,height:200},{width:100,height:200},ink,290,310);
  assert.ok(Math.abs(fit.scale*(ink.bottom-ink.top)-306)<1e-7,"art reaches the top and preserves the feet");
  assert.ok(Math.abs(fit.y-(200-ink.bottom)*fit.scale+2)<1e-7,"empty foot padding is removed");
}
assert.equal(fitFigure({width:0,height:10},{width:100,height:200},{},20,20),null);
const at = { id:"origin",x:10,y:10,loai:"rung",ten:"Rừng" };
const nearTown = { id:"town",x:10,y:14,loai:"thanh",ten:"Tử Ảnh Thành" };
const capital = { id:"capital",x:45,y:45,loai:"kinh_do",ten:"Hàn Châu Hoàng Thành" };
const nearer = { id:"nearer",x:20,y:20,loai:"thanh",ten:"ĐẾ ĐÔ Bích Hải",the_luc:"bich_hai" };
const old = { id:"hidden",x:12,y:12,an:true,loai:"kinh_do",ten:"Ẩn Đế đô" };
const world = { slots:[at,nearTown,capital,nearer,old],info(id){ return {diaDanh:this.slots.find(x=>x.id===id)}; },geoV22:{box:[0,0,100,200]} };
const run = { viTri:"origin", nhanVat:{ten:"Bạch Hàn",canhGioi:0},nam:312,tuiDo:[{id:"truyen_kiem",quantity:1}] };
assert.equal(routeFor(world,run).target.id,"nearer","closest visible capital outranks towns");
assert.equal(routeFor(world,{...run,factionLive:{"royal:bich_hai":{fallen:5}}}).target.id,"capital");
assert.equal(routeFor({...world,slots:[at,nearTown]},run).target.id,"town");
assert.equal(routeFor(world,{viTri:"unknown"}),null);
assert.equal(routeFor({...world,slots:[at]},run),null);
assert.deepEqual(routeFor(world,{viTri:"nearer"}).origin,{x:20,y:20});

// Exercise the actual Pixi sect-guide mount with a real trial-lock transition.
{
  const core=readFileSync(path.resolve(__dirname,"../tam-gioi.js"),"utf8");
  const guide=core.slice(core.indexOf("    const installGuide=()=>mod.ui.addSlot"),core.indexOf("    let dialog=null,last=null,pending=0;"));
  let lock=false, notify, watched, disconnected=false, cameraChange, graphic, rendered=0, ownsManual=false;
  const root={hasAttribute:key=>key==="data-pntt-royal-lock"&&lock};
  const mod={ui:{addSlot(kind,slot){return slot.mount({addChild(g){graphic=g}},{
    map:{cam:{scale:1,onChange(fn){cameraChange=fn}},requestRender(){rendered++}},
    pixi:{Graphics:class{
      constructor(){this.visible=true;this.strokes=0}
      clear(){this.strokes=0} moveTo(){return this} lineTo(){return this}
      circle(){return this} stroke(){this.strokes++;return this} destroy(){}
    }}
  })}}};
  const unmount=runInNewContext(guide+"\ninstallGuide()",{
    mod,tt:{subscribe(){}},document:{documentElement:root},
    MutationObserver:class{
      constructor(fn){notify=fn}
      observe(el,opts){watched=[el,...opts.attributeFilter]}
      disconnect(){disconnected=true}
    },
    active:()=>({run,world}),early:()=>true,knows:()=>ownsManual,
    memberSlot:()=>false,nearestSect:()=>({length:13,points:[at,nearer]})
  });
  assert.deepEqual(watched,[root,"data-pntt-royal-lock"]);
  assert.ok(graphic.visible&&graphic.strokes>0,"normal map draws the sect route");
  const before=rendered;
  lock=true;notify();cameraChange();
  assert.equal(graphic.visible,false,"the sect line stays hidden while the trial map zooms");
  assert.ok(rendered>before,"hiding the line refreshes the canvas");
  lock=false;notify();
  assert.ok(graphic.visible&&graphic.strokes>0,"the eligible route returns on exit");
  lock=true;notify();ownsManual=true;lock=false;notify();
  assert.equal(graphic.strokes,0,"a no-longer-eligible route does not reappear");
  unmount();assert.ok(disconnected);
}

// The first trial turn uses the native automation without an extra click.
{
  const source=readFileSync(path.resolve(__dirname,"../game-ui.js"),"utf8");
  const body=source.slice(source.indexOf("function pnttRoyalTrialSpeed("),source.indexOf("function pnttRoyalTrialResult("));
  let selected,scheduled,choice;
  const nativeAuto=runInNewContext(body+"\npnttRoyalTrialSpeed",{
    j:{useState(initial){return [selected??initial,next=>{selected=next}]},useEffect(fn){fn()}},
    Se:()=>({env:{content:{}}}),Xpe:()=>action=>{choice=action},
    Y$e:()=>({loai:"ket_luot"}),Zfi:{},
    setTimeout(fn){scheduled=fn;return 1},clearTimeout(){},
    l:{jsx:(_tag,props)=>props,jsxs:(_tag,props)=>props}
  });
  const first=nativeAuto({s:{},busy:false,paused:false});
  assert.equal(first.children[0].children,"Tốc độ ×5");
  assert.equal(first.children[1]["aria-pressed"],true);
  scheduled();assert.equal(choice.loai,"ket_luot");
  first.children[1].onClick();
  scheduled=null;
  nativeAuto({s:{},busy:false,paused:false});
  assert.equal(scheduled,null,"Dừng tự đánh leaves manual controls intact");
}

// A rapid actor change must render only the incoming image in the trial;
 // reduced-motion can suppress animationend and otherwise leave the old image.
{
  const source=readFileSync(path.resolve(__dirname,"../game-ui.js"),"utf8");
  const body=source.slice(source.indexOf("function ndt("),source.indexOf("function d3n("));
  const portrait=runInNewContext(body+"\nndt",{
    j:{useState(){return [{cur:"old.webp",old:"older.webp"},()=>assert.fail("the trial does not keep old layers")]}},
    l:{jsx:(tag,props)=>({tag,...props})}
  });
  const actor=portrait({src:"current.webp",name:"Nhân vật",instant:true});
  assert.equal(actor.tag,"img");assert.equal(actor.src,"current.webp");assert.equal(actor.className,"chan-dung");
}

// Trial victory has no loot or continuation screen; losses keep the normal exit.
{
  const source=readFileSync(path.resolve(__dirname,"../game-ui.js"),"utf8");
  const result=source.slice(source.indexOf("function pnttRoyalTrialResult("),source.indexOf("function Qpe(",source.indexOf("function pnttRoyalTrialResult(")));
  let scheduled, ended=0;
  const component=runInNewContext(result+"\npnttRoyalTrialResult",{
    j:{useEffect(effect){scheduled=effect}},
    l:{jsx:(tag,props)=>({tag,...props}),jsxs:(tag,props)=>({tag,...props})}
  });
  assert.equal(component({s:{ketThuc:"thang"},end:()=>ended++}),null);
  scheduled();assert.equal(ended,1);
  const loss=component({s:{ketThuc:"thua",nhatKy:[]},end:()=>ended++});
  scheduled();assert.equal(ended,1);
  assert.equal(loss.children[0].children,"Thua trận");
}
class Element {
  constructor(doc,tag) {
    this.doc=doc;this.tagName=tag;this.children=[];this.attributes=new Map();this.listeners=new Map();this.dataset={};this.style={};this.open=false;this.disabled=false;this.textContent="";
  }
  append(...e) { for(const el of e){el.parent=this;this.children.push(el);} }
  setAttribute(n,v) { this.attributes.set(n,String(v));if(n==="open")this.open=true; }
  hasAttribute(n) { return this.attributes.has(n); }
  removeAttribute(n) { this.attributes.delete(n);if(n==="open")this.open=false; }
  showModal() { this.open=true; }
  close() {
    this.open=false;
    this.listeners.get("close")?.({preventDefault(){}});
  }
  remove() { const p=this.parent;if(p)p.children.splice(p.children.indexOf(this),1);this.parent=null; }
  addEventListener(k,fn) { this.listeners.set(k,fn); }
  focus() { this.doc.activeElement=this; }
  get isConnected() { return !!this.parent; }
  contains(el) { return !!this.find(n=>n===el); }
  click() { if(!this.disabled)this.onclick?.(); }
  find(fn) { if(fn(this))return this;for(const c of this.children){const out=c.find(fn);if(out)return out;}return null; }
}
function createFixture(reducedMotion=true) {
  const doc={createElement(tag){return new Element(this,tag);}, createElementNS(ns,tag){return this.createElement(tag);},getElementById(id){return this.documentElement.find(e=>e.id===id)}};
  doc.documentElement=doc.createElement("html");doc.body=doc.createElement("body");doc.head=doc.createElement("head");doc.documentElement.append(doc.head,doc.body);
  const map=doc.createElement("div"),hud=doc.createElement("div"),prior=doc.createElement("button");
  map.id="map";hud.id="hud";hud.append(prior);doc.body.append(map,hud);prior.focus();
  const events = new Map(), timers=new Map(), delays=[];let ix=0;
  const window={document:doc, location:{href:"https://example.org/choi/",origin:"https://example.org"},
    addEventListener(k,fn){events.set(k,fn)},removeEventListener(k){events.delete(k)},
    setTimeout(fn,ms){const i=++ix;delays.push(ms);timers.set(i,fn);return i;},clearTimeout(i){timers.delete(i)},
    cancelAnimationFrame(i){timers.delete(i);},
    performance:{now:()=>0},
    requestAnimationFrame(fn){const i=++ix;timers.set(i,()=>fn(2000));return i;},
    matchMedia:()=>({matches:reducedMotion}),
  };
  runInNewContext(readFileSync(path.resolve(__dirname,"../royal-trial.js"),"utf8"),{window,Promise,URL,AbortController,console});
  const d=()=>doc.getElementById("pntt-royal-trial"),b=()=>d()?.find(e=>e.className==="trial-action");
  const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve()};
  const advance=async()=>{const batch=[...timers];for(const [i,fn] of batch){if(timers.delete(i))fn();}await flush();};
  return {window,doc,prior,map,hud,events,delays,d,b,api:window.PNTTRoyalTrial,advance,flush};
}
(async()=>{
  const {api,d,b,doc,advance,flush,map,hud,prior,events}=createFixture();
  const before=JSON.stringify(run);
  let claims=0, plays=0;
  const opts={world,run,play:()=>{plays++;assert.equal(d().dataset.ptPhase,"movie");assert.ok(map.hasAttribute("inert"));return false;}};
  assert.equal(await api.start({...opts,claim:()=>false}),false,"denied network doesn't mount trial");
  assert.equal(d(),null);
  assert.equal(await api.start({...opts,guard:()=>false,claim:()=>{throw Error("stale save must not claim");}}),false);
  let sameRun=true, release;
  const stale=api.start({...opts,guard:()=>sameRun,claim:()=>new Promise(resolve=>{release=resolve;})});
  await flush();
  assert.equal(d(),null,"no overlay while awaiting eligibility");
  assert.equal(map.hasAttribute("inert"),false);
  sameRun=false;release(true);
  assert.equal(await stale,false,"do not mount into a different save after awaiting the claim");
  assert.equal(d(),null);
  const p=api.start({...opts,claim:async({signal})=>{assert.equal(signal.aborted,false);claims++;return {granted:true};}});
  const q=api.start({...opts,claim:()=>{throw Error("second claim must not be called");}});
  assert.equal(p,q,"coalesce consecutive requests before API resolves");
  await flush();
  assert.equal(claims,1);
  assert.equal(d().dataset.ptPhase,"map");
  assert.equal(b().textContent,"Đi đến ĐẾ ĐÔ Bích Hải");
  assert.ok(hud.hasAttribute("inert"));
  assert.ok(doc.documentElement.hasAttribute("data-pntt-royal-lock"));
  const hudAction=doc.createElement("button");hud.append(hudAction);
  let outsideBlocked=0;
  const outside={target:hudAction,preventDefault(){outsideBlocked++},stopImmediatePropagation(){outsideBlocked++}};
  for(const type of ["pointerdown","click","touchstart","wheel"])events.get(type)(outside);
  assert.equal(outsideBlocked,8,"all input to the ordinary HUD must be blocked");
  events.get("click")({...outside,target:b()});assert.equal(outsideBlocked,8);
  assert.equal(d().find(e=>e.attributes.get("class")==="trial-line").tagName,"path");
  assert.equal(d().find(e=>e.className==="trial-action").tagName,"button");
  b().click();assert.equal(d().dataset.ptPhase,"walking");await advance();
  assert.equal(d().dataset.ptPhase,"battle");assert.equal(b().textContent,"Đánh vào Hoàng thành");
  for (let i=0;i<3;i++){b().click();await advance();}
  assert.equal(d().dataset.ptPhase,"succession");
  d().find(e=>e.className==="trial-enthrone").click();assert.equal(plays,1,"movie starts synchronously in the choice gesture");
  await flush();assert.equal(d().dataset.ptPhase,"reveal");
  const words=d().find(e=>e.className==="trial-words");assert.equal(words.attributes.get("aria-label"),"Ta muốn làm HOÀNG ĐẾ");
  const embers=d().find(e=>e.className==="trial-fire");
  assert.equal(embers.attributes.get("aria-hidden"),"true");
  assert.equal(embers.children.length,2);
  assert.ok(embers.children.every(e=>e.tagName==="video"&&e.muted&&e.hasAttribute("playsinline")&&e.src.endsWith(".mp4")&&e.poster.endsWith(".jpg")));
  const messageLine=words.children[0];
  await advance();
  assert.equal(messageLine.textContent,"T");
  for(let i=1;i<PHRASE.length;i++){
    await advance();
    assert.equal(messageLine.textContent,PHRASE.slice(0,i+1),"type exactly one character at a time");
  }
  await advance();
  const seen=[];
  for(let i=0;i<3;i++){seen.push(d()?.dataset.ptPhase);await advance();}
  assert.ok(seen.includes("return"));
  assert.equal(await p,true);
  assert.equal(d(),null);
  assert.ok(!map.hasAttribute("inert")&&!hud.hasAttribute("inert"));
  assert.ok(!doc.documentElement.hasAttribute("data-pntt-royal-lock"));
  events.get("click")(outside);assert.equal(outsideBlocked,8,"normal HUD input returns after the trial");
  assert.equal(doc.activeElement,prior);
  assert.equal(JSON.stringify(run),before,"exact original save object unchanged");

  const interrupted=api.start({...opts,claim:()=>true});await flush();assert.ok(d());
  events.get("pagehide")();assert.equal(await interrupted,false);assert.equal(d(),null);
  assert.equal(JSON.stringify(run),before);
  // The live game mode retains the original atlas and asks for actual
  // capital-marker clicks instead of switching to the fogged fixture map.
  const actual=createFixture();
  const N=actual.doc.createElement("canvas");actual.map.append(N);
  let restored=0,framed=0;
  const live=actual.api.start({world,run,claim:()=>true,play:()=>false,
    nativeMap:{frame(t){framed++;assert.equal(t.id,"nearer");return ()=>{restored++}},project:()=>[344,252],
      manors(t){assert.equal(t.id,"nearer");return [{name:"Phủ Lâm",tier:"Thế gia",detail:"Trúc Cơ"},{name:"Thế lực trong thành",detail:"2 phủ"}]},
      palace(){return {members:[{name:"Lý Thi",title:"Quốc sư"}]}}}});
  await actual.flush();
  assert.equal(actual.d().dataset.ptNative,"true");
  assert.equal(actual.d().find(e=>e.attributes.get("class")==="trial-world"),null);
  assert.equal(framed,1);
  const marker=actual.d().find(e=>e.className==="trial-capital");
  const msg=actual.d().find(e=>e.className?.includes("trial-city-notice"));
  assert.match(msg.className,/hud-khung hud-encounter co-tranh/);
  assert.ok(msg&&msg.find(e=>e.textContent==="Hãy đánh vào Hoàng thành, ta sẽ giúp ngươi lên vị trí đó…"));
  assert.ok(msg.hasAttribute("aria-hidden")&&!msg.hasAttribute("data-pt-visible"));
  assert.equal(marker.disabled,true);
  assert.ok(actual.delays.includes(3000));
  await actual.advance();
  assert.ok(msg.hasAttribute("data-pt-visible")&&!msg.hasAttribute("aria-hidden"));
  assert.ok(actual.delays.includes(8650),"give players eight seconds to read after the fade");
  marker.click();
  assert.equal(actual.d().dataset.ptPhase,"map");
  await actual.advance();
  assert.ok(!msg.hidden&&!msg.hasAttribute("data-pt-visible")&&marker.disabled,"keep the popup mounted during its fade-out");
  assert.ok(actual.delays.includes(700));
  await actual.advance();
  assert.ok(msg.hidden&&!marker.disabled);
  assert.equal(actual.doc.activeElement,marker);
  assert.equal(marker.attributes.get("aria-label"),"Chọn Đế Đô");
  assert.equal(marker.children.length,3,"pin, label, and one instruction arrow");
  const mapArrow=marker.find(e=>e.attributes.get("class")?.includes("trial-guide-arrow-map"));
  assert.equal(mapArrow.find(e=>e.tagName==="path").attributes.get("fill"),"#dc303a");
  assert.equal(marker.find(e=>e.tagName==="img")?.src,"/img/node/kinh_do.webp");
  assert.equal(marker.find(e=>e.className==="trial-native-pin-label")?.textContent,"Đế Đô");
  assert.match(marker.attributes.get("style"),/background:none!important/,"global ink styling must not paint the hit area");
  assert.equal(actual.d().find(e=>e.attributes.get("class")==="trial-guide-end"),null,"no extra endpoint highlight");
  assert.equal(marker.find(el=>el.textContent===nearer.ten),null,"do not duplicate the capital name on the map");
  assert.equal(marker.style.left,"344px");assert.equal(marker.style.top,"252px");
  assert.equal(actual.b().disabled,true);
  let blocked=0;
  actual.d().listeners.get("click")({target:actual.d(),preventDefault(){blocked++},stopImmediatePropagation(){blocked++}});
  assert.equal(blocked,2);assert.equal(actual.d().dataset.ptPhase,"map");
  actual.d().listeners.get("click")({target:marker,preventDefault(){assert.fail("should allow chosen capital")},stopImmediatePropagation(){}});
  marker.click();assert.equal(actual.d().dataset.ptPhase,"city");
  const palace=actual.d().find(e=>e.className?.includes("trial-palace-entry"));
  assert.equal(palace.textContent,"Hoàng thành");
  assert.ok(palace.find(e=>e.attributes.get("class")?.includes("trial-guide-arrow-palace")));
  const city=actual.d().find(e=>e.className?.includes("trial-city"));
  assert.ok(!city.contains(msg),"announcement is in a separate popup");
  assert.ok(msg.hidden&&!palace.disabled,"the opening message does not interrupt the city a second time");
  assert.ok(actual.d().find(e=>e.attributes.get("class")==="trial-guide-route")?.attributes.get("d")?.startsWith("M "));
  const group=city.find(e=>e.className==="phu-group");
  assert.ok(group.find(e=>e.tagName==="div"&&e.textContent==="Phủ đệ"),"the section stays expanded and is not a toggle");
  assert.ok(group.find(e=>e.textContent==="Phủ Lâm")?.disabled);
  assert.ok(group.find(e=>e.textContent==="Thế lực trong thành")?.disabled);
  for(const omitted of ["Thường nhật","Người ở đây","Thăm dò","Rời đi","Xin cung phụng","Rời khỏi"])assert.ok(!city.find(e=>e.textContent===omitted));
  palace.click();assert.equal(actual.d().dataset.ptPhase,"palace");
  const royalPopup=actual.d().find(e=>e.className?.includes("co-tranh trial-palace"));
  const ink=royalPopup.find(e=>e.className==="trial-court-ink trial-ink-block");
  assert.ok(ink.find(e=>e.textContent==="Lý Thi"));
  assert.ok(royalPopup.find(e=>e.className==="trial-palace-story trial-ink-block")?.find(e=>e.className==="trial-palace-note"));
  const pool=e=>e.attributes.get("class")==="trial-ink-pool";
  const storyInk=royalPopup.find(e=>e.className==="trial-palace-story trial-ink-block").find(pool);
  assert.ok(ink.find(pool)&&storyInk);
  assert.notEqual(ink.find(pool).attributes.get("viewBox"),storyInk.attributes.get("viewBox"));
  const siege=royalPopup.find(e=>e.className?.includes("trial-siege"));
  assert.equal(siege.textContent,"Đánh vào Hoàng thành");
  assert.equal(actual.doc.activeElement,siege);
  assert.ok(actual.d().find(e=>e.className==="trial-combat").hidden);
  for(const omitted of ["Xin cung phụng","Rời khỏi"])assert.ok(!actual.d().find(e=>e.textContent===omitted));
  const siegeClick=actual.d().listeners.get("click");
  for(const other of [city,palace,marker]){
    let denied=0;
    siegeClick({target:other,preventDefault(){denied++},stopImmediatePropagation(){denied++}});
    assert.equal(denied,2,"only the siege button is actionable at the palace");
  }
  siegeClick({target:siege,preventDefault(){assert.fail("should allow the siege button")},stopImmediatePropagation(){}});
  assert.equal(actual.map.children[0],N);
  siege.click();await actual.advance();
  for(let i=0;i<2;i++){actual.b().click();await actual.advance()}
  actual.d().find(e=>e.className==="trial-enthrone").click();await actual.flush();
  for(let i=0;i<4+PHRASE.length;i++)await actual.advance();
  assert.equal(await live,true);assert.equal(restored,1);
  assert.ok(!actual.map.hasAttribute("inert"));
  assert.equal(JSON.stringify(run),before);
  for(const [win,decline] of [[false,false],[true,false],[true,true]]){
    const native=createFixture(false);
    let finish, prepared=0, cancelled=0, claims=0, films=0, restored=0, endFilm;
    const launch=native.api.start({world,run,claim:()=>{claims++;return true},play:()=>{
      films++;return new Promise(resolve=>{endFilm=resolve;});
    },
      nativeMap:{frame(){return ()=>{
        restored++;
        if(win)assert.equal(native.d().dataset.ptPhase,"reveal","camera returns under the black screen, before fade-out");
      };},project:()=>[344,252],prepareCombat(t){
        prepared++;assert.equal(t.id,"nearer");
        return (mount,done)=>{
          assert.equal(mount.className,"trial-native-battle");
          finish=done;return ()=>{cancelled++};
        }
      }}});
    await native.flush();
    assert.equal(prepared,1);assert.equal(claims,1);
    for(let i=0;i<3;i++)await native.advance();
    native.d().find(e=>e.className==="trial-capital").click();
    native.d().find(e=>e.className?.includes("trial-palace-entry")).click();
    native.d().find(e=>e.className?.includes("trial-siege")).click();
    assert.equal(native.d().dataset.ptPhase,"native-battle");
    assert.equal(films,0);
    finish(win);
    if(!win){
      assert.equal(native.b().textContent,"Trở về");
      native.b().click();
    }else{
      assert.equal(native.d().dataset.ptPhase,"succession");
      const box=native.d().find(e=>e.className?.includes("trial-succession"));
      const emperor=box.find(e=>e.className==="trial-enthrone"),yieldBtn=box.find(e=>e.className==="trial-yield");
      const story=box.find(e=>e.tagName==="p");
      assert.match(story.textContent,/Quốc sư đã bại, hôn quân bị đuổi xuống đài/);
      assert.equal(emperor.textContent,"Lên làm Hoàng Đế");
      assert.equal(yieldBtn.textContent,"Nhường ngôi cho người khác");
      assert.equal(yieldBtn.attributes.get("style"),undefined,"secondary choice inherits the same ink background");
      assert.ok(box.find(e=>e.className==="trial-succession-list")?.find(e=>e===emperor));
      for(const label of ["Rời đi","Bỏ chạy","Trở về"])assert.ok(!box.find(e=>e.textContent===label));
      const key=native.events.get("keydown");
      const ev=(key,target)=>({key,target,type:"keydown",preventDefault(){},stopImmediatePropagation(){}});
      key(ev("Tab",emperor));assert.equal(native.doc.activeElement,yieldBtn);
      if(decline){
        yieldBtn.click();
        assert.equal(native.d().dataset.ptPhase,"succession-plea");
        assert.match(story.textContent,/không ai thuận lời/);
        assert.equal(films,0);assert.equal(native.doc.activeElement,emperor);
        assert.equal(yieldBtn.disabled,true);assert.equal(yieldBtn.parent.parent.parent.hidden,true);
        key(ev("2",emperor));assert.equal(films,0);
      }
      key(ev("Escape",emperor));assert.equal(films,0);
      native.delays.length=0;
      emperor.click();assert.equal(films,1);
      await native.flush();
      assert.equal(native.d().dataset.ptPhase,"movie");
      assert.deepEqual(native.delays,[],"the phrase cannot start before video ends");
      endFilm();
      await native.flush();
      assert.equal(native.d().dataset.ptPhase,"reveal");
      assert.equal(native.d().hasAttribute("data-pt-words"),false);
      await native.advance();
      assert.equal(native.d().hasAttribute("data-pt-words"),true);
      for(let i=0;i<PHRASE.length;i++)await native.advance();
      assert.equal(native.d().find(e=>e.className==="trial-typed-line").textContent,PHRASE);
      await native.advance();
      assert.equal(native.d().hasAttribute("data-pt-words"),false);
      assert.equal(native.d().find(e=>e.className==="trial-typed-line").textContent,PHRASE,"finished letters stay present during the fade");
      assert.equal(native.d().dataset.ptPhase,"reveal","the veil stays black while the words fade out");
      assert.equal(restored,0);
      await native.advance();
      assert.equal(native.d().dataset.ptPhase,"return","the map starts fading in only after the words disappear");
      assert.equal(restored,1);
      assert.ok(native.map.hasAttribute("inert"),"wait for the map fade before enabling controls");
      assert.deepEqual(native.delays,[650,...Array(PHRASE.length).fill(85),6000,1260,3560]);
      await native.advance();
    }
    await native.flush();
    assert.equal(await launch,win);assert.equal(films,win?1:0);
    assert.equal(cancelled,0);assert.equal(restored,1);assert.ok(!native.map.hasAttribute("inert"));assert.equal(JSON.stringify(run),before);
  }
  for(const phaseOfExit of ["battle","loss","movie","phrase","completed"]){
    const delayed=createFixture();
    let available=0, spent=0, allowed=true, fightStarted=0, battleEnd, filmEnd;
    const delayedOpts={world,run,play:()=>new Promise(resolve=>{filmEnd=resolve}),guard:()=>allowed,
      nativeMap:{frame(){},project:()=>[344,252],prepareCombat(){return (_mount,done)=>{fightStarted++;battleEnd=done;return ()=>{}}}},
      check:()=>{available++;return true},claim:()=>{spent++;return true}};
    const blockedAfterCheck=delayed.api.start(delayedOpts);
    allowed=false;await delayed.flush();
    assert.equal(await blockedAfterCheck,false);assert.equal(available,1);assert.equal(spent,0);
    allowed=true;
    const deferred=delayed.api.start(delayedOpts);
    await delayed.flush();
    assert.equal(delayed.d().dataset.ptPhase,"map");assert.equal(spent,0);
    for(let i=0;i<3;i++)await delayed.advance();
    delayed.d().find(e=>e.className==="trial-capital").click();
    delayed.d().find(e=>e.className?.includes("trial-palace-entry")).click();
    assert.equal(spent,0);
    delayed.d().find(e=>e.className?.includes("trial-siege")).click();
    await delayed.flush();
    assert.equal(fightStarted,1);assert.equal(spent,0);
    if(phaseOfExit==="battle"){
      delayed.events.get("pagehide")();
    }else if(phaseOfExit==="loss"){
      battleEnd(false);delayed.b().click();
    }else{
      battleEnd(true);
      delayed.d().find(e=>e.className==="trial-enthrone").click();
      assert.equal(delayed.d().dataset.ptPhase,"movie");assert.equal(spent,0);
      if(phaseOfExit==="movie"){
        delayed.events.get("pagehide")();
      }else{
        filmEnd(true);await delayed.flush();
        assert.equal(spent,0,"the video alone cannot count as completing the trial");
        await delayed.advance(); // fade-in starts
        assert.equal(delayed.d().hasAttribute("data-pt-words"),true);
        if(phaseOfExit==="phrase")delayed.events.get("pagehide")();
        else{
          assert.equal(spent,0);
          for(let i=0;i<PHRASE.length;i++)await delayed.advance();
          assert.equal(spent,0);
          await delayed.advance(); // words begin fading against the black veil
          assert.equal(delayed.d().hasAttribute("data-pt-words"),false);
          assert.equal(spent,0,"a partially faded phrase cannot spend the trial");
          await delayed.advance(); // only now can the black veil fade
          assert.equal(spent,1);
          assert.equal(delayed.d().dataset.ptPhase,"return");
          await delayed.advance();
        }
      }
    }
    assert.equal(await deferred,phaseOfExit==="completed");
    assert.equal(spent,phaseOfExit==="completed"?1:0);
  }
  const offscreen=createFixture();
  let shift=0,restores=0,zoom=[],drags=[];
  const offscreenRun=offscreen.api.start({world,run,claim:()=>true,play:()=>false,nativeMap:{
    frame(){return ()=>{if(shift)restores++}},
    project(row){return row.id==="nearer"?[1400+shift,350]:[344+shift,252]},
    bounds:()=>({left:0,top:0,right:800,bottom:600}),
    zoomAt:(...args)=>zoom.push(args),
    panBy:(...args)=>{drags.push(args);shift+=args[0];}
  }});
  await offscreen.flush();for(let i=0;i<3;i++)await offscreen.advance();
  const edge=offscreen.d().find(e=>e.className==="trial-capital");
  assert.equal(shift,0,"mounting the guide must not move the camera");
  let dragBlocked=0;
  const pointer=(type,target,x,y,pointerType="mouse")=>offscreen.d().listeners.get(type)({
    target,button:0,buttons:1,isPrimary:true,pointerId:42,pointerType,clientX:x,clientY:y,detail:1,
    preventDefault(){dragBlocked++},stopImmediatePropagation(){}
  });
  pointer("pointerdown",edge,100,100);
  pointer("pointermove",edge,103,102);
  assert.deepEqual(drags,[],"a small wobble remains a click");
  pointer("pointermove",edge,120,90);
  pointer("pointerup",edge,120,90);
  const beforeDragClick=dragBlocked;
  pointer("click",edge,120,90);
  assert.equal(dragBlocked,beforeDragClick+1,"dragging on the endpoint cannot open it");
  assert.deepEqual(drags,[[20,-10]]);
  pointer("pointerdown",offscreen.d(),20,40,"touch");
  pointer("pointermove",offscreen.d(),30,50,"touch");
  pointer("pointerup",offscreen.d(),30,50,"touch");
  assert.deepEqual(drags,[[20,-10],[10,10]],"one finger moves the camera");
  const touch=(type,n)=>offscreen.d().listeners.get(type)({type,touches:[{clientX:20,clientY:40},{clientX:n,clientY:40}],preventDefault(){},stopImmediatePropagation(){}});
  offscreen.d().listeners.get("wheel")({target:offscreen.d(),clientX:120,clientY:130,deltaY:-120,deltaMode:0,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(zoom.length,1);assert.deepEqual(zoom[0].slice(0,2),[120,130]);assert.ok(zoom[0][2]>1);
  touch("touchstart",40);touch("touchmove",60);
  assert.deepEqual(zoom[1],[40,40,2]);
  assert.equal(offscreen.d().dataset.ptPhase,"map");
  assert.ok(edge.hasAttribute("data-pt-offscreen"),"no pin appears at the viewport edge");
  assert.equal(edge.style.left,"1430px");
  const line=offscreen.d().find(e=>e.attributes.get("class")==="trial-guide-route");
  assert.match(line.attributes.get("d"),/L 1430 350$/,"the line keeps pointing to the real coordinates");
  assert.equal(offscreen.d().find(e=>e.attributes.get("class")==="trial-guide-fog"),null);
  edge.click();assert.equal(shift,30);assert.equal(offscreen.d().dataset.ptPhase,"map");
  pointer("pointerdown",offscreen.d(),730,200);
  pointer("pointermove",offscreen.d(),30,200);
  pointer("pointerup",offscreen.d(),30,200);
  assert.equal(edge.style.left,"730px","the pin follows the drag without waiting a frame");
  assert.match(line.attributes.get("d"),/L 730 350$/);
  assert.ok(!edge.hasAttribute("data-pt-offscreen"),"the marker appears at the real destination");
  edge.click();assert.equal(offscreen.d().dataset.ptPhase,"city");
  offscreen.events.get("pagehide")();
  assert.equal(await offscreenRun,false);assert.equal(restores,1);
  // A capital under the Tình trạng panel cannot overlay or capture clicks.
  const collision=createFixture();
  let delta=0, markFrame;
  const status=collision.doc.createElement("aside");
  status.getBoundingClientRect=()=>({left:0,top:60,right:235,bottom:145});
  collision.hud.querySelectorAll=()=>[status];
  const collisionRun=collision.api.start({world,run,claim:()=>true,play:()=>false,nativeMap:{
    frame(){},project(row){return row.id==="nearer"?[90+delta,97]:[310+delta,232]},
    bounds:()=>({left:0,top:0,right:900,bottom:600}),
    onPaint(fn){markFrame=fn;return ()=>{}}
  }});
  await collision.flush();for(let i=0;i<3;i++)await collision.advance();
  const hiddenPin=collision.d().find(e=>e.className==="trial-capital");
  const cutouts=collision.d().find(e=>e.attributes.get("class")==="trial-guide-hud-cutouts");
  assert.ok(hiddenPin.hasAttribute("data-pt-behind-hud"));
  assert.equal(hiddenPin.style.left,"90px","do not move the actual capital out from under the HUD");
  assert.equal(cutouts.children[0].attributes.get("width"),"241","cut the status panel out of the route");
  hiddenPin.click();assert.equal(collision.d().dataset.ptPhase,"map");
  delta=220;markFrame();
  assert.ok(!hiddenPin.hasAttribute("data-pt-behind-hud"));
  assert.equal(hiddenPin.style.left,"310px");
  hiddenPin.click();assert.equal(collision.d().dataset.ptPhase,"city");
  collision.events.get("pagehide")();assert.equal(await collisionRun,false);
  const synced=createFixture();
  let cameraX=0,present,detached=0;
  const syncedTrial=synced.api.start({world,run,claim:()=>true,play:()=>false,nativeMap:{
    frame(){},project:p=>[p.x+cameraX,p.y],
    onPaint(fn){present=fn;return ()=>{detached++;present=null}},
    panBy(dx){cameraX+=dx}
  }});
  await synced.flush();
  const syncedPin=synced.d().find(e=>e.className==="trial-capital");
  for(const [type,clientX] of [["pointerdown",50],["pointermove",100]]){
    synced.d().listeners.get(type)({target:synced.d(),button:0,buttons:1,pointerId:1,pointerType:"mouse",clientX,clientY:50,
      preventDefault(){},stopImmediatePropagation(){}});
  }
  assert.equal(cameraX,50);
  for(let i=0;i<3;i++)await synced.advance();
  assert.equal(syncedPin.style.left,"20px","the overlay must not move ahead of a skipped canvas frame");
  present();
  assert.equal(syncedPin.style.left,"70px","the overlay updates at the presented map frame");
  syncedPin.click();
  assert.equal(detached,1,"leaving the map detaches the canvas callback");
  synced.events.get("pagehide")();
  assert.equal(await syncedTrial,false);
  const notReady=createFixture();
  assert.equal(await notReady.api.start({world,run,play(){},claim(){assert.fail("Unready combat may not spend the trial")},
    nativeMap:{prepareCombat:()=>null}}),false);
  assert.equal(routeFor({...world,slots:[at,nearTown]},run,null,true),null,"don't show a fake capital on an unrelated map");
  console.log("Royal trial: nearest eligible capital, one claim, native battle, both succession paths, video fallback, phrase, exact save untouched and pagehide cleanup passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
