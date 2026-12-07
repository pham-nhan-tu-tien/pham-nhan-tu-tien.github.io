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
    this.doc=doc;this.tagName=tag;this.children=[];this.attributes=new Map();this.listeners=new Map();this.dataset={};this.open=false;this.disabled=false;this.textContent="";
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
  click() { if(!this.disabled)this.onclick?.(); }
  find(fn) { if(fn(this))return this;for(const c of this.children){const out=c.find(fn);if(out)return out;}return null; }
}
function createFixture() {
  const doc={createElement(tag){return new Element(this,tag);}, createElementNS(ns,tag){return this.createElement(tag);},getElementById(id){return this.documentElement.find(e=>e.id===id)}};
  doc.documentElement=doc.createElement("html");doc.body=doc.createElement("body");doc.head=doc.createElement("head");doc.documentElement.append(doc.head,doc.body);
  const map=doc.createElement("div"),hud=doc.createElement("div"),prior=doc.createElement("button");
  map.id="map";hud.id="hud";hud.append(prior);doc.body.append(map,hud);prior.focus();
  const events = new Map(), timers=new Map();let ix=0;
  const window={document:doc, location:{href:"https://example.org/choi/",origin:"https://example.org"},
    addEventListener(k,fn){events.set(k,fn)},removeEventListener(k){events.delete(k)},
    setTimeout(fn){const i=++ix;timers.set(i,fn);return i;},clearTimeout(i){timers.delete(i)},
    cancelAnimationFrame(i){timers.delete(i);},
    performance:{now:()=>0},
    requestAnimationFrame(fn){const i=++ix;timers.set(i,()=>fn(2000));return i;},
    matchMedia:()=>({matches:true}),
  };
  runInNewContext(readFileSync(path.resolve(__dirname,"../royal-trial.js"),"utf8"),{window,Promise,URL,AbortController,console});
  const d=()=>doc.getElementById("pntt-royal-trial"),b=()=>d()?.find(e=>e.className==="trial-action");
  const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve()};
  const advance=async()=>{const batch=[...timers];for(const [i,fn] of batch){if(timers.delete(i))fn();}await flush();};
  return {window,doc,prior,map,hud,events,d,b,api:window.PNTTRoyalTrial,advance,flush};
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
  assert.equal(d().find(e=>e.attributes.get("class")==="trial-line").tagName,"path");
  assert.equal(d().find(e=>e.className==="trial-action").tagName,"button");
  b().click();assert.equal(d().dataset.ptPhase,"walking");await advance();
  assert.equal(d().dataset.ptPhase,"battle");assert.equal(b().textContent,"Đánh vào Hoàng thành");
  for (let i=0;i<3;i++){b().click();await advance();}
  assert.equal(d().dataset.ptPhase,"choice");assert.equal(b().textContent,"Lên làm vua");
  b().click();assert.equal(plays,1,"movie starts synchronously in the choice gesture");
  await flush();assert.equal(d().dataset.ptPhase,"reveal");
  const words=d().find(e=>e.className==="trial-words");assert.equal(words.textContent,"Ta muốn làm HOÀNG ĐẾ");
  const seen=[];
  for(let i=0;i<4;i++){seen.push(d()?.dataset.ptPhase);await advance();}
  assert.ok(seen.includes("return"));
  assert.equal(await p,true);
  assert.equal(d(),null);
  assert.ok(!map.hasAttribute("inert")&&!hud.hasAttribute("inert"));
  assert.equal(doc.activeElement,prior);
  assert.equal(JSON.stringify(run),before,"exact original save object unchanged");

  const interrupted=api.start({...opts,claim:()=>true});await flush();assert.ok(d());
  events.get("pagehide")();assert.equal(await interrupted,false);assert.equal(d(),null);
  assert.equal(JSON.stringify(run),before);
  console.log("Royal trial: nearest eligible capital, one claim, deterministic battle, video fallback, phrase, exact save untouched and pagehide cleanup passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
