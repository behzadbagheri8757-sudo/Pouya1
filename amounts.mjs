import {numberText} from "./core/input.mjs";
export const kinds={sale:"فروش",buy:"خرید",labor:"اجرت دریافتی",wage:"اجرت پرداختی",in:"دریافت",out:"پرداخت"};
export const modes={order:"سفارشی",stock:"موجودی همگن",lot:"قلم ردیابی‌پذیر"};
export const purposes={invoice:"تسویه فاکتور",advance:"پیش‌دریافت / پیش‌پرداخت",guarantee:"تضمین",other:"علی‌الحساب"};
export const payment=k=>k==="in"||k==="out";
export const selling=k=>k==="sale"||k==="labor";
export const latin=s=>String(s).replace(/[۰-۹٠-٩]/g,x=>x.charCodeAt(0)%16);
export class Refusal extends Error{constructor(message,status=422){super(message);this.status=status}}
export function need(c,msg="اطلاعات سند معتبر نیست",n){if(!c)throw new Refusal(msg,n)}
export function amount(v,unknown=false){
 if(unknown&&(v===""||v==null))return null;
 const n=numberText(v,"amount");need(n!==null&&n.length<=24,"مبلغ باید ریال صحیح و بدون ابهام باشد");
 return String(BigInt(n));
}
const scale=1000000n;
export function micros(q){
 const n=numberText(q,"qty");need(n!==null,"مقدار مبهم است. اعشار را مانند ۱٫۵ وارد کنید.");
 const [w,f=""]=n.split(".");
 const x=BigInt(w)*scale+BigInt(f.padEnd(6,"0"));need(x>0n,"مقدار باید مثبت باشد");return x
}
export function fraction(n){return String(n/scale)+(n%scale?"."+String(n%scale).padStart(6,"0").replace(/0+$/,""):"")}
export const round=(n,d)=>(n+d/2n)/d;
export const total=(xs,f=x=>x)=>xs.reduce((s,x)=>s+BigInt(f(x)),0n);
function split(n,ws){
 const sum=total(ws);
 if(!n)return ws.map(()=>0n);
 need(sum>0n,"برای توزیع مبلغ مشترک، ارزش اقلام لازم است");
 const parts=ws.map(w=>n*w/sum);
 const order=ws.map((w,i)=>({i,r:w*n%sum})).sort((a,b)=>a.r===b.r?a.i-b.i:a.r>b.r?1:-1);
 for(let i=0;i<Number(n-total(ws,w=>w*n/sum));i++)parts[order[i].i]++;
 return parts
}
// Item discount is an absolute rial amount on the full row. Round once per row.
export function price(input){
 const lines=input.lines.map(v=>{
   const qty=micros(v.qty),unit=amount(v.price,true),off=amount(v.off||"0"),freight=amount(v.freight||"0");
   const gross=unit===null?null:round(qty*BigInt(unit),scale);
   need(gross===null||gross>=BigInt(off),"تخفیف ردیف از مبلغ آن بیشتر است");
   return {...v,qty:fraction(qty),price:unit,off,freight,gross:gross===null?null:String(gross)}
 });
 const discount=amount(input.discount||"0"),shipping=amount(input.shipping||"0"),tax=amount(input.tax||"0");
 const base={...input,lines,discount,shipping,tax};
 if(lines.some(l=>l.price===null))return {...base,net:null,due:null};
 const ws=lines.map(l=>BigInt(l.gross)-BigInt(l.off));
 need(BigInt(discount)<=total(ws),"تخفیف کلی از مبلغ فاکتور بیشتر است");
 const ds=split(BigInt(discount),ws),fs=split(BigInt(shipping),ws),ts=split(BigInt(tax),ws.map((w,i)=>w-ds[i]+fs[i]+BigInt(lines[i].freight)));
 lines.forEach((l,i)=>Object.assign(l,{dShare:String(ds[i]),fShare:String(fs[i]),tShare:String(ts[i]),net:String(ws[i]-ds[i]+fs[i]+BigInt(l.freight))}));
 const net=total(lines,l=>l.net);
 return {...base,net:String(net),due:String(net+BigInt(tax))}
}
export function today(){
 const p=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Tehran"}).formatToParts(new Date());
 return ["year","month","day"].map(k=>p.find(x=>x.type===k).value).join("/")
}
export function jalali(s){
 const m=/^(1[34]\d\d)[/-](\d\d?)[/-](\d\d?)$/.exec(latin(s));
 need(m,"تاریخ شمسی مانند ۱۴۰۵/۰۱/۱۵ وارد شود");
 const [y,mo,d]=m.slice(1).map(Number);
 let max=mo<=6?31:mo<12?30:29;
 if(mo===12&&d===30){
  const fmt=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{month:"numeric",day:"numeric",year:"numeric",timeZone:"Asia/Tehran"});
  if([18,19,20,21,22].some(a=>fmt.format(new Date(Date.UTC(y+622,2,a,12)))==="12/30/"+y+" AP"||fmt.format(new Date(Date.UTC(y+622,2,a,12))).split(" ")[0]==="12/30/"+y))max=30
 }
 need(mo>0&&mo<=12&&d>0&&d<=max,"تاریخ شمسی نامعتبر است");return [y,mo,d].map(n=>String(n).padStart(2,"0")).join("/")
}
export const fmt=n=>n===null||n===undefined?"نامعلوم":BigInt(n).toLocaleString("fa-IR");
export const sign=d=>BigInt((selling(d.kind)||d.kind==="out"?1:-1)*(d.returnOf?-1:1));
export const modeOf=(d,l)=>l.source==="service"?"order":l.source||d.mode;
export const stocked=d=>!!d.lines?.some(l=>["lot","stock"].includes(modeOf(d,l)));
export const cleared=d=>d.method!=="check"||d.checkState==="cleared";
export const documents=docs=>{
 const posted=docs.filter(d=>d.state==="posted"&&!d.voided),old=new Set(posted.map(d=>d.replaces).filter(Boolean));
 return posted.filter(d=>!old.has(d.id))
};
export function effective(docs){
 const active=documents(docs),allocated=new Map();
 for(const x of active)if(x.payroll)allocated.set(x.payroll,(allocated.get(x.payroll)||0n)+BigInt(x.net)*(x.returnOf?-1n:1n));
 return [...active,...docs.filter(d=>!d.voided&&(d.type==="move"&&["use","back","loss","waste","surplus"].includes(d.op)||d.type==="entry")).map(x=>x.op==="salary"?{...x,value:String(BigInt(x.value)-(allocated.get(x.id)||0n))}:x)]
}
export const paidTo=(id,all)=>total(all.filter(x=>payment(x.kind)&&cleared(x)),x=>x.settle===id?x.due:total((x.allocations||[]).filter(a=>a.invoice===id),a=>a.value));
export function openAmount(d,all){
 if(d.due==null)return null;
 const v=BigInt(d.due)-paidTo(d.id,all)-total(all.filter(x=>x.returnOf===d.id),x=>x.due);
 return v>0n?v:0n
}
export const available=d=>BigInt(d.due)-total(d.allocations||[],a=>a.value)-BigInt(d.refunded||0);
export const partyValue=d=>d.due==null?null:payment(d.kind)&&!cleared(d)?0n:sign(d)*(payment(d.kind)&&d.purpose==="guarantee"&&!d.released?total(d.allocations||[],a=>a.value):BigInt(d.due)-BigInt(d.refunded||0));
export function balances(all){
 const sums=new Map(),add=(k,n)=>sums.set(k||"cash",(sums.get(k||"cash")||0n)+n);
 for(const x of effective(all)){
  if(payment(x.kind)&&cleared(x))add(x.account,BigInt(x.due)*(x.kind==="in"?1n:-1n));
  if(x.type==="entry"){
   if(x.op!=="salary")add(x.account,-BigInt(x.value));
   if(x.op==="transfer")add(x.to,BigInt(x.value))
  }
 }
 for(const x of all)if(x.refunded&&!x.voided)add(x.refundAccount,BigInt(x.refunded)*(x.kind==="in"||selling(x.kind)?-1n:1n));
 return sums
}
export function report(list,project,year){
 let revenue=0n,cost=0n,internal=0n,loss=0n,quality="firm";
 function charge(v,q,s=1n){
  if(v==null||q==="unknown")quality="unknown";
  else{cost+=s*BigInt(v);if(q==="estimate"&&quality==="firm")quality=q}
 }
 for(const d of list){
  if(project&&d.project!==project)continue;
  if(d.type==="entry"||d.type==="move"){
   if(year&&!d.date.startsWith(year))continue;
   if(d.op==="transfer")continue;
   if(d.op==="loss"&&d.value!=null)loss+=BigInt(d.value);
   charge(d.value,d.quality,["back","surplus"].includes(d.op)?-1n:1n);
   continue
  }
  if(d.ownerCost&&(!year||d.date.startsWith(year)))internal+=BigInt(d.ownerCost);
  if(payment(d.kind))continue;
  const s=d.returnOf?-1n:1n;
  for(const l of d.lines){
   const when=l.source==="service"&&d.kind==="sale"?d.laborDate??d.earned:d.earned;
   if(!when||year&&!when.startsWith(year))continue;
   if(selling(d.kind))revenue+=s*BigInt(l.net);
   if(modeOf(d,l)==="order"&&!selling(d.kind))charge(l.net,d.quality,s);
   if(modeOf(d,l)!=="order"&&selling(d.kind))charge(l.cost,l.quality,s)
  }
 }
 const profit=quality==="unknown"?null:revenue-cost;
 return {revenue,cost:profit==null?null:cost,internal,profit,adjusted:profit==null?null:profit-internal,...quality!=="firm"?{quality}:{},...loss?{loss}:{}}
}
// All stock calculations use millionths of a unit and whole rials.
export const rate=(value,qty)=>value==null?null:round(BigInt(value)*scale,micros(qty));
export const incoming=op=>["open","receive","plus"].includes(op);
export const stockCode=s=>latin(String(s).normalize("NFKC")).replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/[\s\u200c]/g,"").toLowerCase();
export function stockValue(a,m,all){
 const q=micros(a.qty);
 if(incoming(a.op)){
  need(!(a.price&&a.value),"فقط فی یا بهای کل را ثبت کنید");
  need(a.price||a.value,"قیمت نامعلوم است. فی یا بهای کل مستند لازم است");
  return a.price?round(BigInt(amount(a.price))*q,scale):BigInt(amount(a.value))
 }
 if(a.op==="back"){
  const src=all.find(x=>x.type==="move"&&x.id===a.source&&x.op==="use"&&x.mode===a.mode&&stockCode(x.sku)===stockCode(a.sku));
  need(src,"حواله مصرف معتبر نیست");
  const prior=all.filter(x=>x.type==="move"&&x.op==="back"&&x.source===src.id);
  const left=micros(src.qty)-total(prior,x=>micros(x.qty));
  need(q<=left,"برگشت بیش از مصرف باقی‌مانده است");
  return round((BigInt(src.value)-total(prior,x=>x.value))*q,left)
 }
 const available=typeof m?.qty==="bigint"?m.qty:m&&m.qty!=="0"?micros(m.qty):0n;
 need(q<=available,"موجودی کافی نیست");
 return round(BigInt(m.value)*q,available)
}
export function pieces(a){
 if(!a.lengths?.trim())return [a];
 need(a.unit==="متر"&&a.mode==="lot"&&["open","receive"].includes(a.op),"طول‌های جدا فقط برای ورود ردیابی‌پذیر به متر است");
 need(a.price&&!a.value&&!a.qty,"برای چند تکه فقط فی مشترک هر متر و طول‌های جدا ثبت شود");
 return a.lengths.trim().split(/[\s؛;]+/).map((qty,i)=>({...a,qty,sku:a.sku+"-"+(i+1)}))
}
