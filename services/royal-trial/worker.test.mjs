import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {DatabaseSync} from "node:sqlite";
import {test} from "node:test";
import worker from "./worker.mjs";
const sites=["https://hcmuskhtn.github.io","https://pham-nhan-tu-tien.github.io"];
const db=new DatabaseSync(":memory:");
db.exec(await readFile(new URL("./schema.sql",import.meta.url),"utf8"));
const env={CORONATION_HMAC:"fixture_secret_not_for_production_abcd1234",CLAIMS:{
  prepare(sql){return{bind(...args){return{async run(){return{meta:db.prepare(sql).run(...args)}}}}}}
}};
const req=(origin=sites[0],ip="192.0.2.23",headers={},method="POST")=>new Request("https://example.workers.dev/v1/claim",{method,headers:{
  Origin:origin,...(ip?{"CF-Connecting-IP":ip}:{}),"X-PNTT-Trial":"coronation-v1",...headers}});
test("one network gets one claim across both domains; concurrent claims atomic",async()=>{
  const out=await Promise.all([sites[0],sites[1],sites[0]].map(origin=>worker.fetch(req(origin),env)));
  assert.equal((await Promise.all(out.map(res=>res.json()))).filter(x=>x.granted).length,1);
  const next=await worker.fetch(req(sites[1],"192.0.2.24"),env);
  assert.equal((await next.json()).granted,true);
  const rows=db.prepare("SELECT * FROM coronation_claims").all();
  assert.equal(rows.length,2);
  assert.ok(rows.every(x=>/^[0-9a-f]{64}$/.test(x.fingerprint)&&!x.fingerprint.includes("192.0.2.")));
});
test("no header spoof fallback, missing config fails closed, foreign origin rejected",async()=>{
  assert.equal((await worker.fetch(req("https://unrelated.invalid"),env)).status,403);
  assert.equal((await worker.fetch(req(sites[0],null,{"X-Forwarded-For":"203.0.113.2"}),env)).status,503);
  assert.equal((await worker.fetch(req(),{})).status,503);
  const preflight=await worker.fetch(req(sites[1],null,{},"OPTIONS"),env);
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get("access-control-allow-origin"),sites[1]);
  assert.equal((await worker.fetch(req(sites[0],"192.0.2.23",{"X-Forwarded-For":"203.0.113.99"}),env)).status,200);
  assert.equal(db.prepare("SELECT count(*) AS n FROM coronation_claims").get().n,2);
});
