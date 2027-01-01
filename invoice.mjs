import {total,fmt,round,micros} from "./amounts.mjs";
const ones="صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده".split(" ");
const tens=["","","بیست","سی","چهل","پنجاه","شصت","هفتاد","هشتاد","نود"];
const hundreds=["","یکصد","دویست","سیصد","چهارصد","پانصد","ششصد","هفتصد","هشتصد","نهصد"];
const scales=["","هزار","میلیون","میلیارد","تریلیون","کوادریلیون","کوینتیلیون","سکستیلیون","سپتیلیون","اکتیلیون","نانیلیون","دسیلیون","آندسیلیون","دودسیلیون","تریدسیلیون"];
export function words(value){
 if(value==null)return "مبلغ نامعلوم";
 let x=BigInt(value),parts=[];
 for(let i=0;x>0n;x/=1000n,i++){
  const n=Number(x%1000n),r=n%100;if(!n)continue;
  const s=[hundreds[Math.floor(n/100)],r<20?r?ones[r]:"":[tens[Math.floor(r/10)],r%10?ones[r%10]:""].filter(Boolean).join(" و ")].filter(Boolean).join(" و ");
  parts.unshift([s,scales[i]].filter(Boolean).join(" "))
 }
 return (parts.join(" و ")||"صفر")+" ریال"
}
export function options(d){
 const mode=(a,b)=>a?b?"both":"line":b?"shared":"none";
 return {discountMode:d.discountMode??mode(d.lines.some(x=>+x.off),+d.discount),freightMode:d.freightMode??mode(d.lines.some(x=>+x.freight),+d.shipping)}
}
export const has=(mode,type)=>mode===type||mode==="both";
export function base(l){
 if(l.net!=null)return BigInt(l.net)+BigInt(l.dShare)-BigInt(l.fShare)-BigInt(l.freight);
 return l.gross==null?null:BigInt(l.gross)-BigInt(l.off)
}
export const unit=l=>base(l)===null?null:round(base(l)*1000000n,micros(l.qty));
const fa=s=>String(s).replace(/[0-9]/g,c=>"۰۱۲۳۴۵۶۷۸۹"[c]).replace(".","٫");
export function table(d){
 const detailed=d.lines.some(l=>BigInt(l.off)>0n);
 const cols=["ردیف","شرح","واحد","مقدار",...detailed?["فی اولیه","تخفیف","فی خالص"]:["فی"],"جمع مبلغ"];
 const labor=l=>l.source==="service"||["labor","wage"].includes(d.kind);
 const groups=[d.lines.filter(l=>!labor(l)),d.lines.filter(labor)].filter(g=>g.length);
 const sections=[];
 if(groups.length>1){
  let start=0;
  for(const g of groups){
   sections.push({label:labor(g[0])?"اجرت و خدمات":"کالا و تجهیزات",start,end:start+g.length-1,subtotal:fmt(g.some(l=>base(l)==null)?null:total(g,base))});
   start+=g.length
  }
 }
 const rows=groups.flat().map((l,i)=>[fa(i+1),l.name,l.unit,fa(l.qty),fmt(l.price),...detailed?[fmt(l.off),fmt(unit(l))]:[],fmt(base(l))]);
 const sums=[],freight=total(d.lines,l=>l.freight);
 if(d.due!=null){
  const subtotal=total(d.lines,base);
  if(subtotal-BigInt(d.discount)+BigInt(d.shipping)+freight+BigInt(d.tax)!==BigInt(d.due))throw Error("جمع ردیف‌ها با سند یکسان نیست");
  if(subtotal&&[d.discount,d.shipping,freight,d.tax].some(x=>BigInt(x)))sums.push(["جمع ردیف‌ها",fmt(subtotal)])
 }
 for(const [k,n] of [["تخفیف کلی",d.discount],["حمل مشترک",d.shipping],["حمل اختصاصی",freight],["مالیات",d.tax]])if(BigInt(n))sums.push([k,fmt(k==="تخفیف کلی"?-BigInt(n):n)]);
 sums.push(["مبلغ نهایی · ریال",fmt(d.due)]);
 return {cols,rows,sections,sums,words:words(d.due)}
}
