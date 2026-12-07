const campaign="coronation-v1";
const origins=new Set(["https://hcmuskhtn.github.io","https://pham-nhan-tu-tien.github.io"]);
const encoding=new TextEncoder();
const render=(body,status,headers={})=>Response.json(body,{status,headers:{"Cache-Control":"no-store","Vary":"Origin",...headers}});
async function digest(secret,ip,namespace) {
  const key=await crypto.subtle.importKey("raw",encoding.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes=new Uint8Array(await crypto.subtle.sign("HMAC",key,encoding.encode(namespace+"\n"+ip)));
  return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
}
export default {
  async fetch(request,env){
    if(new URL(request.url).pathname!=="/v1/claim")return render({granted:false},404);
    const origin=request.headers.get("Origin");
    if(!origins.has(origin))return render({granted:false},403);
    const cors={"Access-Control-Allow-Origin":origin};
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{
      ...cors,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"X-PNTT-Trial","Access-Control-Max-Age":"600","Vary":"Origin"}});
    const proof=request.headers.get("X-PNTT-Trial");
    if(request.method==="GET"?proof!==campaign:request.method!=="POST"||proof!=="coronation-finished-v1")
      return render({granted:false},405,cors);
    // Do not trust addresses from request bodies, query parameters or X-Forwarded-For.
    const ip=request.headers.get("CF-Connecting-IP")?.toLowerCase();
    if(!ip||ip.length>64||!(/^[0-9a-f:.]+$/.test(ip))||!env.CORONATION_HMAC||env.CORONATION_HMAC.length<32||!env.CLAIMS)
      return render({granted:false},503,cors);
    try{
      const namespace=env.CORONATION_SMOKE==="1"?campaign+"-smoke":campaign;
      const fingerprint=await digest(env.CORONATION_HMAC,ip,namespace);
      if(request.method==="GET"){
        const used=await env.CLAIMS.prepare("SELECT 1 AS used FROM coronation_claims WHERE campaign = ? AND fingerprint = ?").bind(namespace,fingerprint).first();
        return render({available:!used},200,cors);
      }
      const result=await env.CLAIMS.prepare("INSERT INTO coronation_claims(campaign,fingerprint) VALUES (?,?) ON CONFLICT(campaign,fingerprint) DO NOTHING").bind(namespace,fingerprint).run();
      return render({granted:result.meta.changes===1},200,cors);
    }catch{return render({granted:false},503,cors);}
  }
};
