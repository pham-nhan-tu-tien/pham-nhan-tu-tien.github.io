const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const moduleCode=fs.readFileSync(require("node:path").join(__dirname,"../web/pntt-coronation.js"),"utf8");
function fixture(orientation="landscape",rejectOnce=false,config=null,grant=false){
  let elems=[],plays=0,claims=0,timers=new Map(),id=0;
  const element=tag=>{
    const events={};
    const e={tag,children:[],style:{},hidden:false,open:false,setAttribute(){},removeAttribute(){},focus(){},
      append(...nodes){this.children.push(...nodes)},remove(){elems=elems.filter(n=>n!==e);e.open=false},showModal(){e.open=true},
      addEventListener(name,fn){(events[name]??=[]).push(fn)},emit(name,ctx={}){for(const fn of events[name]??[])fn(ctx)}
    };
    if(tag==="video")Object.assign(e,{paused:true,play(){
      if(++plays===1&&rejectOnce)return Promise.reject({name:"NotAllowedError"});
      this.paused=false;this.emit("playing");return Promise.resolve();
    },pause(){this.paused=true},load(){}});
    return e;
  };
  const document={createElement:element,querySelector:()=>elems.at(-1),body:{append(d){elems.push(d)}}};
  const context={window:{
    PNTTRoyalTrial:{start:async ({check,claim})=>{if(!(await check()))return false;claims++;return await claim()}}
  },navigator:{userActivation:{isActive:false}},document,matchMedia:()=>({matches:orientation==="portrait"}),
  setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id},clearTimeout:(k)=>timers.delete(k),AbortSignal,URL,
  fetch:async(url,init)=>{
    if(url==="/royal-trial-config.json")return {ok:true,json:async()=>({endpoint:config})};
    assert.equal(url.href,"https://royal-check.example/v1/claim");assert.equal(init.credentials,"omit");assert.ok(["GET","POST"].includes(init.method));
    assert.equal(init.headers["X-PNTT-Trial"],init.method==="GET"?"coronation-v1":"coronation-finished-v1");
    assert.equal(init.body,undefined);return {ok:true,json:async()=>init.method==="GET"?{available:grant}:{granted:grant}};
  }};
  vm.runInNewContext(moduleCode,context);
  const p=context.window.PNTTCoronation;
  return {p,dialog:()=>elems.at(-1),claims:()=>claims,plays:()=>plays,
    fire(delay){for(const [i,t] of [...timers])if(t.delay===delay){timers.delete(i);t.fn()}}};
}
test("king opens one modal; actual end releases caller, no skip while healthy",async()=>{
  const f=fixture(),pending=f.p.play();
  assert.equal(pending,f.p.play());
  const d=f.dialog(),v=d.children[0],prompt=d.children[1];
  assert.equal(v.src,"/media/dang-co-v1/ngang.mp4");assert.equal(v.muted,true);
  assert.equal(prompt.hidden,true);
  v.emit("ended");assert.equal(await pending,true);assert.equal(f.dialog(),undefined);
});
test("portrait tap, missing portrait retries landscape, then provides continue",async()=>{
  const f=fixture("portrait",true),pending=f.p.play(),d=f.dialog();
  const [v,p]=d.children,[,start,fallback]=p.children;
  assert.equal(v.src,"/media/dang-co-v1/doc.mp4");await new Promise(setImmediate);
  assert.equal(start.hidden,false);assert.equal(fallback.hidden,true);
  start.onclick();assert.equal(f.plays(),2);
  v.emit("error");assert.equal(v.src,"/media/dang-co-v1/ngang.mp4");
  v.emit("error");assert.equal(fallback.hidden,false);
  fallback.onclick();assert.equal(await pending,false);
});
test("disabled config never claims; enabled path runs once and sends no save",async()=>{
  const world={geoV22:{box:[0,0,1,1]}},run={seed:123,nhanVat:{ten:"Original"}};
  const before=JSON.stringify(run),off=fixture();
  assert.equal(await off.p.maybeStart({world,run}),false);assert.equal(off.claims(),0);
  const on=fixture("landscape",false,"https://royal-check.example/v1/claim",true);
  assert.equal(await on.p.maybeStart({world,run}),true);
  assert.equal(await on.p.maybeStart({world,run}),false);assert.equal(on.claims(),1);
  assert.equal(JSON.stringify(run),before);
});
test("real throne name waits for cinema and rechecks original siege token",async()=>{
  const file=fs.readFileSync(require("node:path").join(__dirname,"../tam-gioi.js"),"utf8");
  const start=file.indexOf("    let openingCoronation=false;");
  const end=file.indexOf("    function nameThrone(){",start);
  assert.ok(start>=0&&end>start);
  let finish,played=0,named=0;const run={seed:3,win:{key:"royal:foo",since:16,slot:"imperial-345"}};
  const context={document:{querySelector:()=>null},tt:{phase:"ready",state:()=>({run}),game:{env:{world:{}}}},
    window:{PNTTCoronation:{play(){played++;return new Promise(resolve=>finish=resolve)}}},
    ascIdentity:r=>r.seed,imperialWinner:r=>r.win,nameThrone:()=>named++};
  vm.runInNewContext(file.slice(start,end)+"\nthis.choose=coronationThenName;",context);
  const token={...run.win};
  const p=context.choose(3,token);assert.equal(played,1);assert.equal(named,0);
  await context.choose(3,token);assert.equal(played,1);
  finish(true);await p;assert.equal(named,1);
  const q=context.choose(3,token);run.win={...token,since:17};
  finish(true);await q;assert.equal(named,1);
});
test("shipped Núi Mây map has native capitals for the tutorial",()=>{
  const path=require("node:path"),root=path.join(__dirname,"..");
  const map=JSON.parse(fs.readFileSync(path.join(root,"web/core/canh-gioi/ui/dia-do-10x/nui-may-v1.json")));
  const slots=Object.entries(map.rows).flatMap(([id,[x,y,land,,,name]])=>
    land&&name&&/(?:Hoàng Thành|Hoàng Đô|Đế Đô|Kinh Đô)/iu.test(name)?[{id,x,y,ten:name,loai:"kinh_do"}]:[]);
  assert.ok(slots.length>0);
  slots.push({id:"trial.entry",x:1007,y:693});
  const route=require(path.join(root,"royal-trial.js")).routeFor({slots},{viTri:"trial.entry"},map.box);
  assert.ok(route?.target?.name);
  assert.ok(route.target.x>0&&route.target.y>0);
});
