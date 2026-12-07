const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const base=fs.readFileSync('game-ui.js','utf8'), mod=fs.readFileSync('tam-gioi.js','utf8');
const part=base.slice(base.indexOf('function pnttActiveRoyalReign'),base.indexOf('function UMe('));
const handles=mod.slice(mod.indexOf('    const factionRel=tt.core["world/faction_rel"], faction=tt.core["world/faction"],'),mod.indexOf('    try{mod.patch("core/world/royal","royalText"'));
const addAction=new Map(), relations=new Map(), effects=[];
const ns='canh_gioi_hau_hoa_than', key='royal:hcm', slot='imperial-capital';
const run={seed:'test-royal',nam:40,viTri:slot,nhanVat:{canhGioi:4,gioiTinh:'nam'},npc:{},
  factionLive:{[key]:{dynasty:{since:39}},localGuild:{},other:{}},factionOverlay:{localMansion:{slot}},
  active:{id:'ev.shop',slot},noiChon:{[slot]:{daMua:{}}}};
const reign={key,slot,since:39};
run.modData={[ns]:{imperialReignV1:reign}};
const royalContext={run,world:{info:()=>({diaDanh:{id:'azgaar:burg:17'}}),data:{diaDanh:[{id:'legacyClan',loai:'gia_toc',burg:17}]}},
  content:{npc:new Map([['npc.thanh_vien_the_luc',{tuoi:[20,30]}],['npc.nguoi_o_thon_tran',{tuoi:[19,30]}]]),
    encounters:new Map([['ev.shop',{kind:'cua_hang'}]]),items:new Map([['cheap',{gia:1999}],['exact',{gia:2000}],['costly',{gia:6500}]])}};
const tt={core:{
 'world/faction_rel':{getRel:(_,a,b)=>relations.get(a+'|'+b),setRel:(_,a,b,v)=>relations.set(a+'|'+b,v)},
 'world/faction':{factionHome:(_,k)=>k==='localGuild'?slot:'elsewhere'},
 'world/faction_gen':{genDefsAt:()=>[{key:'localGenerated'}],burgOf:()=>17},
 'character/npc':{taoNpc:(ctx,template,_,options)=>{assert.equal(ctx.enc.slot,slot);const id='npc.'+Object.keys(run.npc).length;run.npc[id]={song:true,canhGioi:options.canhGioi,ten:options.ten,gioiTinh:options.gioiTinh,theLuc:'foreign'};return id;}},
 'character/family':{conceiveBlock:()=>undefined}}};
let roll=false;const vmContext={
 tt,mod:{addAction:(k,fn)=>addAction.set(k,fn)},fx:{applyEffects:f=>effects.push(...f)},
 HEIR:'heir',notify:()=>{},VKT_IMPERIAL_KEY:'imperialReignV1',playerImperialReign:(r,k)=>r.modData[ns].imperialReignV1,
 ce:{fromSeed:()=>({chance:p=>{assert.equal(p,.015);return roll}})},Pe:e=>e.run.viTri,TI:(e,id)=>e+'|'+id
};
const f=vm.runInNewContext(part+handles+';({pnttActiveRoyalReign,pnttRoyalCity,pnttRoyalShopPay,pnttRoyalAuctionPay,pnttRoyalGuardRows,pnttRoyalGuardView,pnttRoyalFactionFriendly,syncRoyalHousehold,palaceNeedsSync})',vmContext);
assert.equal(f.pnttActiveRoyalReign(run),reign);assert.equal(f.pnttRoyalShopPay(royalContext,'cheap',380,400,0),200);
roll=true;assert.equal(f.pnttRoyalShopPay(royalContext,'cheap',1999,1900,0),0);
assert.equal(f.pnttRoyalShopPay(royalContext,'cheap',2000,1900,0),950);
assert.equal(f.pnttRoyalShopPay(royalContext,'exact',1800,1800,0),900);
assert.equal(f.pnttRoyalShopPay(royalContext,'costly',1000,1000,0),500);
assert.equal(f.pnttRoyalAuctionPay(royalContext,1000),400);
run.active.slot='old';assert.equal(f.pnttRoyalAuctionPay(royalContext,1000),800);
assert.equal(f.pnttRoyalShopPay(royalContext,'cheap',380,400,0),400);
run.active.slot=slot;
assert.equal(f.palaceNeedsSync(run,reign),true);
relations.set(key+'|localGuild',{kind:'enemy'});
const throne=f.syncRoyalHousehold(royalContext,reign);run.modData[ns].imperialReignV1=throne;
assert.equal(f.palaceNeedsSync(run,throne),false);
assert.equal(throne.household.guards.length,2);assert.equal(throne.household.consorts.length,2);
assert(throne.household.guards.every(id=>run.npc[id].canhGioi===3));
assert(throne.household.consorts.every(id=>run.npc[id].home===slot&&run.npc[id].danhPhan==='dao_lu'&&run.npc[id].gioiTinh==='nu'));
assert.equal(f.pnttRoyalGuardRows(run).length,2);
assert.equal(relations.get(key+'|localGuild').kind,'ally');
assert.equal(relations.get(key+'|localMansion').kind,'ally');
assert.equal(relations.get(key+'|localGenerated').kind,'ally');
assert.equal(relations.get(key+'|legacyClan').kind,'ally');
assert.equal(relations.has(key+'|other'),false);
assert.equal(throne.household.allianceBefore.localGuild.kind,'enemy');
assert.equal(f.pnttRoyalFactionFriendly(run,{theLuc:'localGenerated'}),true);
assert.equal(f.pnttRoyalFactionFriendly(run,{theLuc:'other'}),false);
const action=addAction.get('heir'), h={data:()=>run.modData[ns]};
const partner=throne.household.consorts[0];
delete run.active;
action(royalContext,partner,h);assert.equal(effects[0].cau_tu,partner);
run.viTri='outside'; action(royalContext,partner,h);assert.equal(effects.length,1);
run.nhanVat.canhGioi=5;
assert.equal(f.pnttRoyalGuardView(run,run.npc[throne.household.guards[0]]).canhGioi,4);
assert.equal(f.palaceNeedsSync(run,throne),true);
run.nhanVat.canhGioi=0;
assert.equal(f.pnttRoyalGuardView(run,run.npc[throne.household.guards[0]]).canhGioi,0);
run.factionLive[key].dynasty={since:41};
assert.equal(f.pnttActiveRoyalReign(run),null);
assert.equal(f.pnttRoyalGuardRows(run).length,0);
assert.equal(f.pnttRoyalAuctionPay(royalContext,1000),1000);
assert.equal(f.pnttRoyalFactionFriendly(run,{theLuc:'legacyClan'}),false);
console.log("PASS royal household, rules, realm scaling, local alliances, conception gating, commerce boundaries, stacked prices, throne loss");
