"use strict";
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");

const { routeFor } = require("../royal-trial.js");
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
  const words=d().find(e=>e.className==="trial-words");assert.equal(words.textContent,"Ta muốn làm HOÀNG ĐẾ");
  const seen=[];
  for(let i=0;i<4;i++){seen.push(d()?.dataset.ptPhase);await advance();}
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
    nativeMap:{frame(t){framed++;assert.equal(t.id,"nearer");return ()=>{restored++}},project:()=>[344,252]}});
  await actual.flush();
  assert.equal(actual.d().dataset.ptNative,"true");
  assert.equal(actual.d().find(e=>e.attributes.get("class")==="trial-world"),null);
  assert.equal(framed,1);
  const marker=actual.d().find(e=>e.className==="trial-capital");
  assert.equal(actual.doc.activeElement,marker);
  assert.equal(marker.style.left,"344px");assert.equal(marker.style.top,"252px");
  assert.equal(actual.b().disabled,true);
  let blocked=0;
  actual.d().listeners.get("click")({target:actual.d(),preventDefault(){blocked++},stopImmediatePropagation(){blocked++}});
  assert.equal(blocked,2);assert.equal(actual.d().dataset.ptPhase,"map");
  actual.d().listeners.get("click")({target:marker,preventDefault(){assert.fail("should allow chosen capital")},stopImmediatePropagation(){}});
  marker.click();assert.equal(actual.d().dataset.ptPhase,"city");
  const palace=actual.d().find(e=>e.className?.includes("trial-palace-entry"));
  assert.equal(palace.textContent,"Hoàng thành");
  const city=actual.d().find(e=>e.className?.includes("trial-city"));
  const msg=actual.d().find(e=>e.className==="trial-city-notice");
  assert.ok(msg&&!msg.hidden&&msg.find(e=>e.textContent==="Hãy đánh vào Hoàng thành, ta sẽ giúp ngươi lên vị trí đó…"));
  assert.ok(!city.contains(msg),"announcement is in a separate popup");
  assert.equal(palace.disabled,true);
  await actual.advance();
  assert.ok(msg.hidden&&!palace.disabled);
  assert.ok(actual.d().find(e=>e.attributes.get("class")==="trial-guide-route")?.attributes.get("d")?.startsWith("M "));
  for(const omitted of ["Phủ đệ","Thường nhật","Người ở đây","Thăm dò","Rời đi","Xin cung phụng","Rời khỏi"])assert.ok(!city.find(e=>e.textContent===omitted));
  palace.click();assert.equal(actual.b().textContent,"Đánh vào Hoàng thành");
  assert.equal(actual.doc.activeElement,actual.b());
  assert.ok(actual.d().find(e=>e.className==="trial-combat").hidden);
  for(const omitted of ["Xin cung phụng","Rời khỏi"])assert.ok(!actual.d().find(e=>e.textContent===omitted));
  const siegeClick=actual.d().listeners.get("click");
  for(const other of [city,palace,marker]){
    let denied=0;
    siegeClick({target:other,preventDefault(){denied++},stopImmediatePropagation(){denied++}});
    assert.equal(denied,2,"only the siege button is actionable at the palace");
  }
  siegeClick({target:actual.b(),preventDefault(){assert.fail("should allow the siege button")},stopImmediatePropagation(){}});
  assert.equal(actual.map.children[0],N);
  for(let i=0;i<3;i++){actual.b().click();await actual.advance()}
  actual.d().find(e=>e.className==="trial-enthrone").click();await actual.flush();
  for(let i=0;i<4;i++)await actual.advance();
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
    native.d().find(e=>e.className==="trial-capital").click();
    await native.advance();
    native.d().find(e=>e.className?.includes("trial-palace-entry")).click();
    native.b().click();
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
      assert.deepEqual(native.delays,[],"the 15-second beat cannot start before video ends");
      endFilm();
      await native.flush();
      assert.equal(native.d().dataset.ptPhase,"reveal");
      assert.equal(native.d().hasAttribute("data-pt-words"),false);
      await native.advance();
      assert.equal(native.d().hasAttribute("data-pt-words"),true);
      await native.advance();
      assert.equal(native.d().hasAttribute("data-pt-words"),false);
      assert.equal(restored,0);
      await native.advance();
      assert.equal(native.d().dataset.ptPhase,"return");
      assert.equal(restored,1);
      assert.ok(native.map.hasAttribute("inert"),"wait for the map fade before enabling controls");
      assert.deepEqual(native.delays,[650,18300,3360,3560]);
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
    delayed.d().find(e=>e.className==="trial-capital").click();
    await delayed.advance();
    delayed.d().find(e=>e.className?.includes("trial-palace-entry")).click();
    assert.equal(spent,0);
    delayed.b().click();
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
          await delayed.advance(); // words still fading away
          assert.equal(spent,0);
          await delayed.advance(); // end of words
          assert.equal(spent,1);
          assert.equal(delayed.d().dataset.ptPhase,"return");
          await delayed.advance();
        }
      }
    }
    assert.equal(await deferred,phaseOfExit==="completed");
    assert.equal(spent,phaseOfExit==="completed"?1:0);
  }
  const notReady=createFixture();
  assert.equal(await notReady.api.start({world,run,play(){},claim(){assert.fail("Unready combat may not spend the trial")},
    nativeMap:{prepareCombat:()=>null}}),false);
  assert.equal(routeFor({...world,slots:[at,nearTown]},run,null,true),null,"don't show a fake capital on an unrelated map");
  console.log("Royal trial: nearest eligible capital, one claim, native battle, both succession paths, video fallback, phrase, exact save untouched and pagehide cleanup passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
