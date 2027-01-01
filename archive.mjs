import {canonical,digest} from "./core/domain.mjs";
import {need} from "./amounts.mjs";
const format="DIA-FINANCE/1",space="dia-finance-f1";
export async function archive(db,action,file,validate){
 const current=(await db.prepare("SELECT * FROM finance_journal ORDER BY seq").all()).results;
 if(action==="export"){
  const payload={format,space,rows:current};
  return {...payload,sha256:await digest(canonical(payload))}
 }
 need(file?.format===format&&file.space===space&&Array.isArray(file.rows)&&file.rows.length,"نسخه یا فضای فایل معتبر نیست");
 const {rows,sha256}=file;
 need(sha256===await digest(canonical({format,space,rows})),"کنترل صحت فایل ناموفق بود");
 const latest=new Map(),keys=new Set();
 for(const [i,r] of rows.entries()){
  const d=JSON.parse(r.body);
  need(r.seq===i+1&&d.receipt===r.seq&&r.obj===d.id&&!keys.has(r.req)&&d.rev===(latest.get(d.id)?.rev||0)+1&&/^[a-f0-9-]{36}$/.test(d.id),"توالی یا شناسه نسخه‌ها معتبر نیست");
  latest.set(d.id,d);keys.add(r.req)
 }
 const summary=validate([...latest.values()]);
 need(current.length<=rows.length&&current.every((r,i)=>canonical(r)===canonical(rows[i])),"دفتر مقصد گردش متفاوت دارد. بازیابی فقط روی دفتر خالی یا ادامه همین سابقه ممکن است",409);
 if(action==="restore"&&current.length<rows.length){
  const q=await db.prepare(`INSERT INTO finance_journal(seq,req,hash,actor,via,at,obj,action,body)
 SELECT value->>'seq',value->>'req',value->>'hash',value->>'actor',value->>'via',value->>'at',value->>'obj',value->>'action',value->>'body'
 FROM json_each(?) WHERE (SELECT COALESCE(MAX(seq),0) FROM finance_journal)=?`).bind(JSON.stringify(rows.slice(current.length)),current.length).run();
  need(q.meta.changes===rows.length-current.length,"دفتر تغییر کرده است. دوباره بررسی کنید",409)
 }
 return {count:rows.length,objects:latest.size,missing:rows.length-current.length,summary}
}
