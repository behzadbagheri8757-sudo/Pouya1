import {archive} from "./archive.mjs";


import {digest} from "./core/domain.mjs";
import {Refusal,need} from "./amounts.mjs";
import {write,dashboard,validateBook} from "./ledger.mjs";
import font from "./public/fa.woff2";
import css from "./style.css";
import client from "./dist/client.txt";
const space="dia-finance-f1",version="V2.0.6-F6";
const headers={"cache-control":"private,no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY"};
const json=(x,status=200)=>Response.json(x,{status,headers});
async function payload(r){
 need(r.headers.get("content-type")?.split(";")[0].trim()==="application/json", "JSON",415);
 const b=await r.arrayBuffer();need(b.byteLength<16000000,"حجم زیاد است",413);
 try{return JSON.parse(new TextDecoder().decode(b))}catch{throw new Refusal("JSON",400)}
}
export async function serve(r,env,user,origin,rpc,mode){ try{
 const u=new URL(r.url),h=r.headers;
 need(!u.search&&!["x-space","x-workspace","x-dia-space","x-http-method-override"].some(k=>h.has(k)),"مقصد نامعتبر است",400);
 const actor=await digest(space+"|"+user.id),path=u.pathname;
 if(path==="/"&&r.method==="GET"){
  const nonce=crypto.randomUUID().replaceAll("-","");
  return new Response(`<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#16181c"><title>دفتر مالی | دیا صنعت</title><style nonce="${nonce}">@font-face{font-family:Vazir;src:url(${font}) format("woff2");font-display:swap}${css}</style></head><body><div id="app"><p class="loading">در حال خواندن دفتر…</p></div><div id="message" role="status" hidden></div><script nonce="${nonce}">${client}</script></body></html>`,{headers:{...headers,"content-type":"text/html; charset=utf-8","content-security-policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; font-src data:; connect-src 'self'; img-src data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})
 }
 if(rpc&&path==="/mcp"&&r.method==="POST")return await rpc(env.DB,actor,await payload(r));
 need(path==="/api"&&r.method==="POST","درخواست ناشناخته",404);
 need(h.get("origin")===origin&&h.get("x-finance")===space&&(!h.has("sec-fetch-site")||h.get("sec-fetch-site")==="same-origin"),"ثبت فقط از سایت مالک",403);
 const {action,key,args}=await payload(r);
 if(mode&&mode!=="live")need(["read","history","receipt","export","inspect"].includes(action)||mode==="import"&&action==="restore","دفتر در حالت تطبیق و فقط خواندنی است",403);
 if(mode==="live")need(action!=="restore","برای بازیابی ابتدا حالت انتقال را فعال کنید",403);
 if(["export","inspect","restore"].includes(action))return json(await archive(env.DB,action,args?.file,validateBook));
 if(action==="read")return json({version,space,mode,...await dashboard(env.DB)});
 if(action==="receipt"){
  const row=await env.DB.prepare("SELECT seq FROM finance_journal WHERE req=? AND actor=?").bind(args.key,actor).first();
  return json({found:!!row,receipt:row?.seq})
 }
 if(action==="history"){
  need(typeof args.id==="string","شناسه سند");
  const rows=await env.DB.prepare("SELECT action,body FROM finance_journal WHERE obj=? ORDER BY seq DESC").bind(args.id).all();
  return json({history:rows.results.map(x=>({action:x.action,doc:JSON.parse(x.body)}))})
 }
 return json(await write(env.DB,actor,"owner",action,key,args))
 }catch(e){return e instanceof Refusal?json({error:e.message},e.status):json({error:"اتصال موقتاً برقرار نیست. دوباره تلاش کنید."},503)}
}
