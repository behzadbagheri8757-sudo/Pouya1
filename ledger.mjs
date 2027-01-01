import {z} from "zod";
import {modeOf,stocked,cleared,available,paidTo,balances,report,effective,amount,need,jalali,latin,micros,fraction,round,price,total,payment,selling,documents,stockValue,pieces,incoming,openAmount,today,Refusal} from "./amounts.mjs";
import {canonical,digest} from "./core/domain.mjs";
const text=n=>z.string().trim().max(n).refine(v=>!/[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/.test(v));
const name=z.string().trim().min(1).max(100).pipe(text(100)),num=z.string().trim().max(64),optional=text(240).default("");
const id=z.string().uuid(),opt=id.or(z.literal("")).default("");
const common={party:id,project:opt,no:name,date:text(16),note:optional};
const line=z.object({source:z.enum(["order","stock","lot","service"]).optional(),listPrice:num.optional(),name,unit:name,qty:num,price:num.nullable(),off:num.default("0"),freight:num.default("0"),sku:text(60).default("")}).strict();
const choice=z.enum(["none","line","shared","both"]).optional();
const bill=z.object({laborDate:text(16).optional(),payroll:opt.optional(),quality:z.enum(["firm","estimate","unknown"]).optional(),stage:text(100).optional(),monthly:num.optional(),days:num.optional(),quote:z.literal(true).optional(),approx:z.boolean().optional(),until:text(16).optional(),discountMode:choice,freightMode:choice,invoiceNote:text(240).optional(),...common,service:z.enum(["self","staff","sub"]).optional(),ownerCost:num.optional(),evidence:optional.optional(),kind:z.enum(["sale","buy","labor","wage"]),mode:z.enum(["order","stock","lot"]),lines:z.array(line).min(1).max(40),
 discount:num.default("0"),shipping:num.default("0"),tax:num.default("0"),earned:text(16).default(""),exchange:opt,replaces:opt,why:optional}).strict();
const checkState=z.enum(["pending","cleared","bounced","void"]);
const cash=z.object({...common,account:name.optional(),method:z.enum(["cash","bank","check"]).optional(),checkNo:text(80).optional(),maturity:text(16).optional(),checkState:checkState.optional(),kind:z.enum(["in","out"]),purpose:z.enum(["invoice","advance","guarantee","other"]),settle:opt,due:num}).strict();
const credit=z.object({no:name,date:text(16),returnOf:id,qtys:z.array(num).max(40),note:optional}).strict();
const revision={id,rev:z.number().int().positive()};
const proposal={target:z.enum(["party","project","move"]),data:z.record(z.string(),z.unknown()),approx:z.boolean().default(false)};
const optionalRev={id:id.optional(),rev:z.number().int().positive().optional()};
const actions={
 reviseSuggestion:z.object({...revision,data:z.record(z.string(),z.unknown())}).strict(),
 dropSuggestion:z.object(revision).strict(),
 suggest:z.object({target:z.enum(["void","allocate"]),record:id,rev:z.number().int().positive(),note:optional,allocations:z.array(z.object({invoice:id,value:num})).default([])}).strict(),
 account:z.object({...optionalRev,name,kind:z.enum(["bank","cash","other"])}).strict(),
 category:z.object({...optionalRev,name}).strict(),
 entry:z.object({...optionalRev,op:z.enum(["expense","transfer","salary"]),account:name.optional(),to:text(80).optional(),category:text(100).optional(),value:num,project:opt,party:opt,date:text(16),note:optional}).strict(),
 archive:z.object({...revision,archived:z.boolean()}).strict(),
 item:z.object({...optionalRev,sku:name,name,category:text(80),archived:z.boolean()}).strict(),
 void:z.object({...revision,why:optional,disposition:z.enum(["credit","refund"]).optional(),account:text(80).optional()}).strict(),
 amend:z.object({...revision,data:z.record(z.string(),z.unknown()),physical:z.string().optional(),physicalRef:text(100).optional()}).strict(),
 amendMove:z.object({...revision,data:z.record(z.string(),z.unknown())}).strict(),
 allocate:z.object({...revision,allocations:z.array(z.object({invoice:id,value:num})),release:z.boolean().default(false)}).strict(),
 refund:z.object({...revision,value:num,account:name}).strict(),
 check:z.object({...revision,status:checkState}).strict(),

 propose:z.object({...proposal,id:opt,rev:z.number().int().nonnegative().default(0)}).strict(),
 approve:z.object({...revision,...proposal,head:z.number().int(),approved:z.literal(true)}).strict(),
 move:z.object({head:z.number().int().optional(),price:num.optional(),category:text(80).optional(),lengths:text(1000).optional(),quality:z.enum(["firm","unknown","estimate"]).optional(),sourceLine:z.number().int().nonnegative().optional(),op:z.enum(["open","receive","use","back","plus","minus","loss","waste","surplus"]),mode:z.enum(["stock","lot"]),name,unit:name,sku:name,qty:num.default(""),date:text(16),no:name,project:opt,source:opt,value:num.default(""),note:optional,reviewer:optional,proof:optional,reviewed:z.boolean().default(false),physical:z.literal("on")}).strict(),
 party:z.object({id:id.optional(),rev:z.number().int().positive().optional(),name,role:z.enum(["client","vendor","both"]),phone:text(40).default(""),note:optional}).strict(),
 project:z.object({...optionalRev,name,ref:text(100).default("")}).strict(),
 draft:z.object({id:opt,rev:z.number().int().nonnegative().default(0),data:z.union([bill,cash,credit])}).strict(),
 post:z.object({...revision,ownerCorrection:z.literal("on").optional(),physicalRef:name.optional(),physical:z.string().optional(),reviewer:optional,proof:optional,reviewed:z.boolean().default(false)}).strict(),
 convert:z.object({...revision,no:name,date:text(16),approved:z.literal("on")}).strict(),
 discard:z.object(revision).strict(),
 recognize:z.object({...revision,date:text(16)}).strict()
};
export const keySchema=z.string().regex(/^[A-Za-z0-9_-]{10,90}$/);
const normal=s=>latin(s.normalize("NFKC")).replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/[\s\u200c]/g,"").toLowerCase();
const physicalRows=all=>all.filter(x=>!x.voided&&(x.type==="move"||x.type==="doc"&&x.state==="posted"&&stocked(x)));
const movementDraft=actions.move.omit({head:true,physical:true,proof:true,reviewer:true,reviewed:true});
const outgoing=op=>["use","minus","loss","waste"].includes(op);
function move(a,all){
 const date=jalali(a.date);
 need(date<=today()&&normal(a.sku)&&normal(a.no),"تاریخ، کد یا شماره گردش معتبر نیست");
 if(["use","surplus"].includes(a.op))need(all.some(x=>x.type==="project"&&x.id===a.project),"پروژه الزامی است");
 const lines=pieces(a).map(p=>{
  const q=micros(p.qty);
  need(p.sku.length<=100&&(!["شاخه"].includes(p.unit)||q%1000000n===0n),"طول برش را به متر ثبت کنید");
  const v=incoming(a.op)&&a.quality!=="unknown"?String(stockValue(p)):null;
  return {sku:p.sku,name:p.name,unit:p.unit,qty:fraction(q),net:v,cost:v}
 });
 return {...a,qty:fraction(total(lines,l=>micros(l.qty))),value:lines[0].net===null?null:String(total(lines,l=>l.net)),date,type:"move",kind:outgoing(a.op)?"sale":"buy",lines}
}
const status=(a,b)=>a==="unknown"||b==="unknown"?"unknown":a==="estimate"||b==="estimate"?"estimate":"firm";
const day=d=>d.type==="doc"&&selling(d.kind)?d.earned||d.date:d.date;
function replay(all){
 const map=new Map(),refs=new Set(),done=[],used=new Map(),surplus=new Map();
 const active=[...documents(all),...all.filter(x=>x.type==="move"&&!x.voided)].filter(d=>!payment(d.kind));
 active.sort((a,b)=>day(a).localeCompare(day(b))||(a.position||a.receipt)-(b.position||b.receipt));
 for(const d of active){
  const isMove=d.type==="move";
  if(d.returnOf){
   const src=done.find(x=>x.id===d.returnOf);
   need(src,"ابتدا مرجوعی وابسته را اصلاح یا باطل کنید");
   const next=makeReturn(rawOf(d),done);
   Object.assign(d,next)
  }
  if(stocked(d)){
   const ref=normal(d.physicalRef||d.no);
   need(!refs.has(ref),"مرجع گردش انبار تکراری است",409);refs.add(ref)
  }
  for(const l of d.lines){
   const mode=modeOf(d,l);if(mode==="order")continue;
   const code=normal(l.sku),q=micros(l.qty),out=selling(d.kind)!==!!d.returnOf;
   need(code&&(!selling(d.kind)||isMove||d.earned),"کد و تاریخ تحویل کالای انباری الزامی است");
   const m=map.get(code)||{mode,sku:l.sku,unit:l.unit,name:l.name,qty:0n,value:0n,quality:"firm",last:"",log:[]};
   need(m.mode===mode&&m.unit===l.unit&&normal(m.name)===normal(l.name),"نام، روش یا واحد با سابقه کد "+l.sku+" یکسان نیست");
   need(l.unit!=="شاخه"||q%1000000n===0n,"برش را به متر ثبت کنید");
   if(d.op==="open")need(!m.log.length,"افتتاح باید نخستین گردش باشد");
   if(d.op==="plus")need(m.log.length,"کالا برای اصلاح یافت نشد");
   if(mode==="lot"&&!out&&!d.returnOf&&!["back","plus"].includes(d.op))need(!m.log.length,"این شناسه قطعه تکراری است");
   let value=l.net,quality=d.quality||"firm";
   if(out){
    need(q<=m.qty,"موجودی "+l.name+" در "+day(d)+" برای سند "+d.no+" کافی نیست. ابتدا گردش وابسته را اصلاح کنید");
    if(!d.returnOf){
     quality=m.quality;
     value=m.value===null?null:String(round(m.value*q,m.qty));l.cost=value;l.quality=quality
    }
   }else if(d.op==="back"||d.op==="surplus"){
    const src=done.find(x=>x.id===d.source);
    const back=d.op==="back";
    need(src&&(back?src.op==="use"&&normal(src.sku)===code:src.kind==="buy"&&src.type==="doc"&&!src.returnOf&&src.project===d.project),"گردش مبدأ یافت نشد یا بعد از گردش وابسته است");
    const line=src.lines[back?0:d.sourceLine||0];
    need(line&&line.unit===l.unit&&(back||modeOf(src,line)==="order"&&line.source!=="service"&&normal(line.name)===normal(l.name)),"ردیف خرید و کالا سازگار نیست");
    const key=src.id+":"+(d.sourceLine||0),prior=used.get(key)||0n,full=micros(line.qty);
    need(prior+q<=full,"برگشت یا مازاد بیش از مقدار مبدأ است");
    used.set(key,prior+q);
    const v=back?src.value:line.net;
    value=v==null?null:String(round(BigInt(v)*(prior+q),full)-round(BigInt(v)*prior,full));
    if(!back)surplus.set(key,{src,index:d.sourceLine||0,q:prior+q});
    quality=src.quality;d.project=src.project
   }else if(d.returnOf){value=l.cost;quality=l.quality}
   if(isMove){l.cost=l.net=value;if(!incoming(d.op))d.quality=quality||"firm"}
   m.qty+=out?-q:q;
   m.value=m.value==null||value==null?null:m.value+(out?-1n:1n)*BigInt(value);
   m.quality=status(m.quality,quality);
   need(m.value==null||m.value>=0n&&(m.qty!==0n||!m.value),"ارزش مانده با برگشت سازگار نیست");
   if(!m.qty){m.value=0n;m.quality="firm"}
   if(d.category)m.category=d.category;
   m.last=day(d);
   m.log.push({id:d.id,date:m.last,no:d.physicalRef||d.no,op:d.op||(d.returnOf?"برگشت فاکتور":d.kind==="buy"?"خرید":"فروش"),project:d.project,qty:l.qty,out,value,balance:fraction(m.qty)});
   map.set(code,m)
  }
  if(isMove)d.value=d.lines.some(l=>l.net==null)?null:String(total(d.lines,l=>l.net));
  done.push(d)
 }
 for(const {src,index,q} of surplus.values())need(q+total(done.filter(x=>x.returnOf===src.id).flatMap(x=>x.lines).filter(l=>l.line===index),l=>micros(l.qty))<=micros(src.lines[index].qty),"کالای منتقل‌شده را نمی‌توان دوباره برگشت داد");
 return map
}
function makeReturn(a,posts){
 const src=posts.find(x=>x.id===a.returnOf);
 need(src&&!payment(src.kind)&&!src.returnOf&&src.earned,"سند اصلی باید قطعی و شناسایی‌شده باشد");
 need(a.qtys.length===src.lines.length&&a.date>=src.earned,"تاریخ یا ردیف مرجوعی نامعتبر است");
 need(src.due!=null,"قیمت خرید باید مشخص شود");
 const old=posts.filter(x=>x.returnOf===src.id).flatMap(x=>x.lines),lines=[];
 src.lines.forEach((l,i)=>{
  if(!a.qtys[i]||/^0+$/.test(latin(a.qtys[i])))return;
  const q=micros(a.qtys[i]),full=micros(l.qty),prev=total(old.filter(x=>x.line===i),x=>micros(x.qty));
  need(prev+q<=full,"مقدار برگشت بیش از باقی‌مانده است");
  if(l.source==="service"&&src.laborDate!==undefined)need(src.laborDate&&a.date>=src.laborDate,"تاریخ تأیید خدمات را ابتدا ثبت یا اصلاح کنید");
  const x={...l,line:i,qty:fraction(q)};
  for(const k of ["gross","off","freight","dShare","fShare","tShare","net","cost"]){
   if(l[k]!=null)x[k]=String(round(BigInt(l[k])*(prev+q),full)-round(BigInt(l[k])*prev,full))
  }
  lines.push(x)
 });
 need(lines.length,"حداقل یک مقدار برای برگشت ثبت کنید");
 const sum=k=>total(lines,l=>l[k]);
 return {...a,...(src.service?{service:src.service}:{}),...(src.payroll?{payroll:src.payroll}:{}),kind:src.kind,party:src.party,project:src.project,mode:src.mode,earned:a.date,lines,net:String(sum("net")),tax:String(sum("tShare")),discount:String(sum("dShare")),shipping:String(sum("fShare")),due:String(sum("net")+sum("tShare"))}
}
function prepare(raw,all,posted,final){
 const a={...raw,date:jalali(raw.date),no:latin(raw.no)};
 if(final)need(a.date<=today(),"تاریخ قطعی نمی‌تواند در آینده باشد");
 if(a.returnOf)return makeReturn(a,posted);
 const p=all.find(x=>x.id===a.party&&x.type==="party");
 need(p,"طرف‌حساب را انتخاب کنید");need(!a.project||all.some(x=>x.id===a.project&&x.type==="project"),"پروژه یافت نشد");
 if(payment(a.kind)){
  if(a.method==="check"){
   need(a.checkNo&&a.maturity&&a.checkState,"شماره و سررسید چک الزامی است");a.maturity=jalali(a.maturity);
   need(a.maturity>=a.date,"سررسید قبل از صدور است")
  }
  const due=amount(a.due);need(BigInt(due)>0n,"مبلغ باید مثبت باشد");
  if(a.purpose==="invoice"){
   const src=posted.find(x=>x.id===a.settle);
   need(src&&src.due!=null&&!payment(src.kind)&&!src.returnOf&&selling(src.kind)===(a.kind==="in")&&src.party===a.party&&src.project===a.project,"فاکتور و طرف‌حساب پرداخت هم‌خوان نیستند");
   need(a.date>=src.date&&BigInt(due)<=openAmount(src,posted),"مبلغ بیشتر از مانده یا تاریخ پیش از فاکتور است")
  }else need(!a.settle,"پیوند تسویه مجاز نیست");
  return {...a,due}
 }
 need(p.role==="both"||p.role===(selling(a.kind)?"client":"vendor"),"نوع طرف‌حساب با فاکتور نمی‌خواند");
 need(a.mode==="order"||["buy","sale"].includes(a.kind),"اجرت، گردش موجودی ندارد");
 need(a.lines.every(l=>modeOf(a,l)==="order"||normal(l.sku)),"کد کالا یا شناسه اختصاصی لازم است");
 if(a.quality)need(a.kind==="buy","وضعیت بهای خرید فقط برای خرید است");
 if(a.quality==="unknown")need(a.kind==="buy"&&a.lines.every(l=>l.price==null||l.price===""),"برای قیمت معلوم وضعیت را از نامشخص تغییر دهید");
 if(a.service){
  need(["labor","wage"].includes(a.kind)&&a.mode==="order","خدمات فقط به صورت سفارشی است");
  if(a.kind==="wage"){
   need(a.service!=="self"&&a.project&&a.evidence?.trim(),"پروژه و مرجع مستند هزینه الزامی است");
   if(a.service==="staff"){
    need(a.lines.every(l=>["ساعت","روز"].includes(l.unit)&&!BigInt(amount(l.off||"0"))&&!BigInt(amount(l.freight||"0")))&&[a.shipping,a.tax,a.discount].every(n=>amount(n||"0")==="0"),"دستمزد بر پایه ساعت واقعی و نرخ ساعتی بدون مالیات، حمل یا تخفیف ثبت شود");
    need(!posted.some(x=>x.service==="staff"&&x.kind==="wage"&&x.id!==a.replaces&&x.party===a.party&&normal(x.evidence||"")===normal(a.evidence)),"این تخصیص قبلاً ثبت شده است",409)
   }
  }
 }
 if(a.ownerCost!==undefined){
  need(a.service==="self"&&a.kind==="labor","هزینه داخلی فقط برای اجرای شخصی است");
  a.ownerCost=amount(a.ownerCost,true)??""
 }
 if(a.quote){
  need(["sale","labor"].includes(a.kind)&&a.mode==="order"&&!a.earned&&!a.replaces&&!a.exchange,"پیش‌فاکتور فقط برای فروش یا اجرت سفارشی است");
  if(a.until){a.until=jalali(a.until);need(a.until>=a.date,"اعتبار پیش از تاریخ پیش‌فاکتور است")}
 }else need(!a.until,"اعتبار فقط برای پیش‌فاکتور است");
 const earned=selling(a.kind)?a.earned?jalali(a.earned):"":a.date;
 need(!earned||earned>=a.date&&(!final||earned<=today()),"تاریخ تحویل یا تأیید نامعتبر است");
 need(!a.replaces||!a.exchange,"سند تعویضی قابل جایگزینی مستقیم نیست");
 if(a.replaces){
  const x=posted.find(x=>x.id===a.replaces);
  need(x&&!payment(x.kind)&&!x.returnOf&&!x.exchange&&x.kind===a.kind&&x.mode==="order"&&a.mode==="order"&&x.party===a.party&&x.project===a.project&&x.no===a.no&&x.date===a.date,"اصلاح فقط با هویت یکسان برای سند سفارشی مجاز است");
  need(!posted.some(d=>d.settle===x.id||d.returnOf===x.id),"سند وابسته دارد. از مسیر برگشت استفاده کنید");

 }
 if(a.exchange){
  const x=posted.find(x=>x.id===a.exchange);
  need(x&&x.returnOf&&x.party===a.party&&x.project===a.project&&x.kind===a.kind&&a.date>=x.date,"تعویض با برگشت مرتبط سازگار نیست")
 }
 if(a.payroll)need(a.service==="staff"&&a.kind==="wage","فیش فقط برای کارکرد نیرو است");
 if(a.kind==="sale"&&a.lines.some(l=>l.source==="service")&&!a.quote){
  a.laborDate=a.laborDate?jalali(a.laborDate):"";
  need(!a.laborDate||a.laborDate>=a.date&&(!final||a.laborDate<=today()),"تاریخ تأیید خدمات معتبر نیست");
 }else delete a.laborDate;
 if(a.monthly){
  need(a.kind==="wage"&&a.service==="staff"&&a.lines.every(l=>l.unit==="روز"),"مبنای کارکرد روزانه لازم است");
  const daily=round(BigInt(amount(a.monthly))*1000000n,micros(a.days));
  for(const l of a.lines)l.price=String(daily)
 }
 for(const l of a.lines)if(l.listPrice)l.listPrice=amount(l.listPrice);
 const doc=price({...a,earned});
 for(const [mode,lineKey,key] of [[doc.discountMode,"off","discount"],[doc.freightMode,"freight","shipping"]]){
  if(mode===undefined)continue;
  need((["line","both"].includes(mode)||doc.lines.every(l=>l[lineKey]==="0"))&&(["shared","both"].includes(mode)||doc[key]==="0"),"مبلغ پنهان مجاز نیست")
 }
 if(final){
  need(doc.due!==null||doc.kind==="buy"&&doc.quality==="unknown"&&doc.lines.every(l=>l.price==null&&modeOf(doc,l)!=="order")&&!BigInt(doc.discount)&&!BigInt(doc.shipping)&&!BigInt(doc.tax),"قیمت نامعلوم است. سند در پیش‌نویس می‌ماند");
  need(!stocked(doc)||earned,"فروش از موجودی نیازمند تحویل است")
 }
 return doc
}
function numberGuard(d,all,cur){
 const scope=x=>(x.quote?"Q":"F")+x.kind+"|"+(x.returnOf?"r":"b")+"|"+x.date.slice(0,4)+"|"+(x.kind==="buy"||x.kind==="wage"?x.party:"")+"|"+normal(x.no);
 const live=[...documents(all),...all.filter(x=>x.state==="draft")].filter(x=>x.id!==cur);
 need(!live.some(x=>x.id!==d.replaces&&scope(x)===scope(d)),"شماره سند در این سال تکراری است",409);
 need(!d.exchange||!live.some(x=>x.exchange===d.exchange),"برای این برگشت قبلاً تعویض ثبت شده است",409)
}
export function rawOf(d){
 if(d.returnOf)return {returnOf:d.returnOf,no:d.no,date:d.date,qtys:d.qtys,note:d.note};
 const shape=payment(d.kind)?cash:bill;
 const pick=(o,s)=>Object.fromEntries(Object.keys(s.shape).filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 const a=pick(d,shape);if(a.lines)a.lines=a.lines.map(l=>pick(l,line));return a
}
const ref=v=>v==="cash"||!v;
function journalChange(action,input,all,cur,posted){
 const {id,rev,...v}=input,others=all.filter(x=>x!==cur);
 if(id)need(cur&&cur.rev===rev,"نسخه قدیمی است. دفتر را به‌روزرسانی کنید",409);
 if(action==="entry"){
  need(!id||cur.type==="entry"&&!cur.voided,"گردش معتبر نیست");
  const date=jalali(v.date),value=amount(v.value);
  need(date<=today()&&BigInt(value)>0n,"تاریخ یا مبلغ نامعتبر است");
  if(v.op!=="salary")need(v.account,"حساب را انتخاب کنید");
  if(v.op==="transfer")need(v.to&&v.account!==v.to,"حساب‌ها باید متفاوت باشند");
  if(v.op==="salary")need(v.party&&v.note&&all.some(x=>x.type==="party"&&x.id===v.party)&&!others.some(x=>!x.voided&&x.party===v.party&&(x.op==="salary"&&x.note===v.note||x.kind==="wage"&&x.evidence===v.note)),"نیرو و مرجع یکتای کارکرد لازم است");
  return {...v,date,value,type:"entry"}
 }
 if(["account","category"].includes(action)){
  need(!id||action===cur.type,"نوع داده متفاوت است");
  need(!others.some(x=>x.type===action&&normal(x.name)===normal(v.name)),"نام تکراری است",409);
  return {...v,type:action}
 }
 if(action==="item"){
  const code=normal(v.sku),m=replay(all).get(code);
  need(m&&(!id||cur.type==="item"&&normal(cur.sku)===code)&&!others.some(x=>x.type==="item"&&normal(x.sku)===code),"کد معتبر نیست");
  need(!v.archived||!m.qty,"ابتدا موجودی این کالا را تعیین تکلیف کنید");
  return {...v,type:"item"}
 }
 if(action==="archive"){
  need(["party","project","account","category","proposal"].includes(cur.type)||cur.type==="doc"&&["draft","discarded"].includes(cur.state),"امکان بایگانی وجود ندارد");
  if(cur.type==="doc"){
   if(!v.archived)numberGuard(cur,all,id);
   return {...cur,state:v.archived?"discarded":"draft"}
  }
  return {...cur,archived:v.archived}
 }
 need(!cur.voided,"این گردش قبلاً باطل شده است",409);
 if(action==="void"){
  need(["move","entry"].includes(cur.type)||posted.some(x=>x.id===id),"فقط ثبت قطعی قابل ابطال است");
  const funds=posted.filter(x=>payment(x.kind)&&(x.settle===id||x.allocations?.some(a=>a.invoice===id)));
  if(funds.length){
   need(!cur.earned&&!cur.laborDate&&v.disposition,"ابتدا تسویه را آزاد کنید یا برای سفارش تحویل نشده وضعیت بیعانه را انتخاب کنید");
   need(funds.every(cleared),"ابتدا چک مرتبط را تعیین تکلیف کنید")
  }
  return {...cur,voided:true,why:v.why,cancel:v.disposition,refundAccount:v.account}
 }
 if(action==="amendMove"){
  need(cur.type==="move","گردش یافت نشد");
  const parsed=actions.move.safeParse(v.data);need(parsed.success,"اطلاعات گردش ناقص است");
  return move(parsed.data,others)
 }
 need(posted.some(x=>x.id===id),"این سند فعال نیست");
 if(action==="amend"){
  const parsed=actions.draft.shape.data.safeParse(v.data);
  need(parsed.success,"مشخصات سند ناقص است");
  const a=parsed.data;
  need(!a.quote&&a.returnOf===cur.returnOf&&(a.kind===cur.kind||cur.returnOf||payment(a.kind)&&payment(cur.kind))&&a.replaces===cur.replaces&&a.exchange===cur.exchange,"هویت سند ناسازگار است");
  const d=prepare(cur.replaces?{...a,replaces:""}:a,others,posted.filter(x=>x.id!==id),true);
  if(cur.replaces)d.replaces=cur.replaces;
  numberGuard(d,all,id);
  if(stocked(d))need(v.physical==="on","گردش واقعی را تأیید کنید");
  return {...d,type:"doc",state:"posted",origin:cur.origin,fromQuote:cur.fromQuote,quoteRev:cur.quoteRev,physicalRef:stocked(d)?v.physicalRef||cur.physicalRef||d.no:undefined,allocations:cur.allocations,released:cur.released,refunded:cur.refunded,refundAccount:cur.refundAccount}
 }
 if(action==="allocate"){
  need(payment(cur.kind)&&["advance","guarantee","other"].includes(cur.purpose)&&cleared(cur),"این مبلغ قابل تخصیص نیست");
  const allocations=v.allocations.map(x=>({...x,value:amount(x.value)}));
  need(new Set(allocations.map(x=>x.invoice)).size===allocations.length,"تخصیص تکراری");
  return {...cur,allocations,released:cur.purpose==="guarantee"&&!!v.release}
 }
 if(action==="refund"){
  need(cur.returnOf||payment(cur.kind)&&cur.purpose!=="invoice"&&cleared(cur),"مرجوعی یا وجه قابل استرداد نیست");
  return {...cur,refunded:amount(v.value),refundAccount:v.account}
 }
 if(action==="check"){
  need(cur.method==="check","چک یافت نشد");
  return {...cur,checkState:v.status}
 }
}
function reconcile(all){
 const docs=documents(all),find=id=>all.find(x=>x.id===id);
 const account=v=>need(ref(v)||find(v)?.type==="account","حساب یافت نشد");
 for(const x of all){
  if(x.voided)continue;
  if(x.project)need(find(x.project)?.type==="project","پروژه یافت نشد");
  if(x.type==="entry"||payment(x.kind)){account(x.account);account(x.to)}
  if(x.refunded)account(x.refundAccount);
  if(x.op==="salary")need(!docs.some(d=>d.kind==="wage"&&d.party===x.party&&d.evidence&&normal(d.evidence)===normal(x.note)),"شناسه فیش و تخصیص باید جدا باشند")
 }
 for(const d of docs.filter(x=>x.payroll)){
  const pool=find(d.payroll);
  need(pool?.op==="salary"&&!pool.voided&&pool.party===d.party,"فیش حقوق وابسته است. ابتدا تخصیص نیرو را اصلاح کنید")
 }
 for(const x of effective(all))if(x.op==="salary")need(BigInt(x.value)>=0n,"کارکرد تخصیصی بیش از مبلغ فیش حقوق است");
 for(const d of docs.filter(x=>payment(x.kind))){
  need(!BigInt(d.refunded||0)||cleared(d)&&d.purpose!=="invoice","ابتدا استرداد را آزاد کنید");
  need(available(d)>=0n,"تخصیص و استرداد بیش از مانده است");
  need(!d.allocations?.length||d.purpose!=="invoice"&&cleared(d),"ابتدا تخصیص‌های قبلی را آزاد کنید");
  for(const a of d.settle?[{invoice:d.settle}]:d.allocations||[]){
   const x=docs.find(x=>x.id===a.invoice);
   need(x&&!x.returnOf&&!payment(x.kind)&&x.party===d.party&&selling(x.kind)===(d.kind==="in")&&x.due!=null,"تخصیص یا تسویه وابسته را ابتدا اصلاح کنید");
   if(d.settle)need(d.date>=x.date&&d.project===x.project,"تاریخ یا پروژه تسویه وابسته ناسازگار است")
  }
 }
 for(const d of docs.filter(x=>!payment(x.kind)&&!x.returnOf)){
  const paid=paidTo(d.id,docs),returns=docs.filter(x=>x.returnOf===d.id);
  if(d.due==null){need(!paid&&!returns.length,"ابتدا بهای خرید را قطعی کنید");continue}
  need(paid<=BigInt(d.due),"تخصیص بیشتر از مبلغ سند است");
  const refunded=total(returns,x=>x.refunded||0),credit=paid+total(returns,x=>x.due)-BigInt(d.due);
  need(!refunded||refunded<=credit,"استرداد بیشتر از اعتبار مرجوعی است");
  for(const r of returns)need(BigInt(r.refunded||0)<=BigInt(r.due),"بازپرداخت از مرجوعی بیشتر است")
 }
}
function releaseOrders(all){
 const cancelled=all.filter(x=>x.voided&&x.cancel);
 for(const d of cancelled){
  for(const x of all.filter(x=>payment(x.kind)&&!x.voided)){
   const value=x.settle===d.id?x.due:x.allocations?.find(a=>a.invoice===d.id)?.value;
   if(!value)continue;
   if(x.settle===d.id){x.purpose="advance";x.settle=""}
   x.allocations=(x.allocations||[]).filter(a=>a.invoice!==d.id);
   if(d.cancel==="refund"){x.refunded=String(BigInt(x.refunded||0)+BigInt(value));x.refundAccount=d.refundAccount}
  }
 }
}

function evolve(action,input,all,via){
 const cur=all.find(x=>x.id===input.id),posted=documents(all);
 if(action==="suggest"){
  const target=posted.find(x=>x.id===input.record);
  need(target&&target.rev===input.rev,"سند یا نسخه نامعتبر است");
  return {type:"proposal",origin:via,target:input.target,data:{...input,name:target.no}}
 }
 if(["reviseSuggestion","dropSuggestion"].includes(action)){
  need(cur?.via==="mcp"&&cur.origin==="mcp"&&!cur.archived&&(cur.type==="proposal"||cur.type==="doc"&&cur.state==="draft")&&cur.rev===input.rev&&!all.some(x=>x.fromQuote===cur.id),"فقط پیش‌نویس دست‌نخورده خود دستیار قابل تغییر است",409);
  if(action==="dropSuggestion")return {...cur,...cur.type==="proposal"?{archived:true}:{state:"discarded"}};
  const schema=cur.type==="doc"?actions.draft:actions.propose;
  const parsed=schema.safeParse({...input,...cur.type==="proposal"?{target:cur.target,approx:cur.approx}:{}});
  need(parsed.success,"اطلاعات پیش‌نویس کامل نیست");
  return evolve(cur.type==="doc"?"draft":"propose",parsed.data,all,via)
 }
 if(["void","archive","amendMove","amend","refund","check","allocate","account","category","entry","item"].includes(action))return journalChange(action,input,all,cur,posted);
 const rev=()=>need(cur&&cur.type==="doc"&&cur.rev===input.rev,"نسخه تغییر کرده است. سند را بازخوانی کنید",409);
 if(action==="propose"||action==="approve"){
  const {target,data,approx}=input;
  if(input.id)need(cur?.type==="proposal"&&cur.rev===input.rev&&cur.target===target,"این نسخه دیگر قابل ثبت نیست",409);
  else need(!input.rev,"نسخه نامعتبر است");
  const schema=target==="move"&&action==="propose"?movementDraft:actions[target];
  const parsed=schema.safeParse(data);
  need(parsed.success&&!data.id&&!data.rev,"مشخصات پیش‌نویس کامل نیست");
  const obj=parsed.data;
  if(action==="approve"){
   need(!approx||target==="move"&&obj.physical==="on","ابتدا مقادیر تقریبی را بررسی کنید");
   return {...evolve(target,obj,all,"owner"),origin:cur.origin,...target==="move"&&approx?{confirmedEstimate:true}:{}}
  }
  if(target==="move"){
   obj.date=jalali(obj.date);
   const m=replay(all).get(normal(obj.sku));
   need(m||["open","receive"].includes(obj.op),"کد کالا را از فهرست انتخاب کنید");
   if(m)need(normal(obj.name)===normal(m.name)&&obj.unit===m.unit,"نام یا واحد با کاتالوگ متفاوت است");
   if(obj.op==="use")need(all.some(x=>x.type==="project"&&x.id===obj.project),"پروژه نامعتبر است");
   if(obj.op!=="surplus"&&obj.quality!=="unknown"&&(!incoming(obj.op)||obj.price||obj.value))for(const part of pieces(obj))stockValue(part,m,all);
   else if(obj.qty)micros(obj.qty);
   need(!all.some(x=>x.id!==input.id&&(!x.archived&&x.target==="move"&&normal(x.data.no)===normal(obj.no)||x.type==="move"&&normal(x.no)===normal(obj.no))),"مرجع تکراری است",409)
  }else{
   evolve(target,obj,all,"owner");
   need(!all.some(x=>x.id!==input.id&&!x.archived&&x.target===target&&normal(x.data.name)===normal(obj.name)),"پیش‌نویس همنام وجود دارد",409)
  }
  return {type:"proposal",target,data:obj,approx,origin:cur?.origin||via}
 }
 if(action==="move")return move(input,all);
 if(action==="party"||action==="project"){
  if(input.id||input.rev)need(cur?.type===action&&cur.rev===input.rev,"مشخصات تغییر کرده است",409);
  const phone=s=>normal(s||"").replace(/[-()]/g,"").replace(/^(\+98|0098)/,"0");
  if(action==="party"&&phone(input.phone))need(!all.some(x=>x.type==="party"&&x.id!==input.id&&phone(x.phone)===phone(input.phone)),"شماره تماس تکراری است",409);
  need(normal(input.name)&&!all.some(x=>x.type===action&&x.id!==input.id&&(normal(x.name)===normal(input.name)||action==="project"&&input.ref&&x.ref===input.ref)),"نام یا مرجع تکراری است",409);
  return {...input,type:action}
 }
 if(cur?.quote)need(!all.some(x=>x.fromQuote===cur.id),"پیش‌فاکتور قبلاً تبدیل شده است",409);
 if(action==="draft"){
  if(input.id){rev();need(cur.state==="draft","سند بسته است",409)}
  const d=prepare(input.data,all,posted,false);numberGuard(d,all,input.id);
  if(cur)need(cur.quote===d.quote&&cur.kind===d.kind&&cur.returnOf===d.returnOf&&cur.replaces===d.replaces&&cur.exchange===d.exchange,"نوع سند را تغییر ندهید");
  return {...d,type:"doc",state:"draft",origin:cur?.origin||via}
 }
 rev();
 if(action==="convert"){
  need(!cur.approx,"ابتدا اطلاعات تقریبی را در ویرایش تأیید کنید");
  need(cur.quote&&cur.state==="draft","فقط پیش‌فاکتور باز قابل تبدیل است");
  const date=jalali(input.date);
  need(date>=cur.date&&(!cur.until||today()<=cur.until),"تاریخ صدور یا اعتبار را بررسی کنید");
  const {quote,until,...raw}=rawOf(cur);
  const d=prepare({...raw,no:input.no,date,earned:stocked(cur)?date:""},all,posted,true);
  need(d.due===cur.due&&canonical(d.lines)===canonical(cur.lines),"مبلغ تغییر کرده است",409);
  numberGuard(d,all);
  return {...d,type:"doc",state:"posted",origin:via,fromQuote:cur.id,quoteRev:cur.rev}
 }
 if(action==="recognize"){
  need(posted.some(x=>x.id===cur.id)&&selling(cur.kind)&&!cur.earned,"درآمد قبلاً شناسایی شده یا سند مجاز نیست",409);
  const earned=jalali(input.date);need(earned>=cur.date&&earned<=today(),"تاریخ تأیید نادرست است");
  return {...cur,earned}
 }
 need(cur.state==="draft","سند قبلاً تعیین تکلیف شده است",409);
 if(action==="discard")return {...cur,state:"discarded"};
 need(!cur.approx,"ابتدا مقادیر تقریبی را بررسی کنید");
 need(!cur.quote,"از مسیر تبدیل پیش‌فاکتور استفاده کنید",403);
 const d=prepare(rawOf(cur),all,posted,true);
 need(canonical(rawOf(cur))===canonical(rawOf(d))&&d.due===cur.due&&canonical(d.lines||[])===canonical(cur.lines||[]),"مبلغ یا مبنای سند تغییر کرده است",409);
 numberGuard(d,all,input.id);
 if(d.replaces){
  need(input.ownerCorrection==="on","تأیید مالک برای اصلاح سند لازم است",403);
  if(input.reviewer||input.proof)d.review={reviewer:input.reviewer,proof:input.proof}
 }
 if(!payment(d.kind)&&stocked(d)){need(input.physical==="on","تأیید گردش فیزیکی لازم است");
  d.physicalRef=input.physicalRef||d.no;
  const refs=[normal(d.physicalRef),normal(d.no)];
  need(refs[0]&&!physicalRows(all).some(x=>refs.includes(normal(x.physicalRef||x.no))||refs.includes(normal(x.no))),"مرجع قبلاً در کاردکس ثبت شده است",409);
  }
 return {...d,type:"doc",state:"posted",origin:cur.origin}
}
export async function read(db){
 const rows=(await db.prepare("SELECT seq,body FROM finance_journal WHERE seq IN (SELECT MAX(seq) FROM finance_journal GROUP BY obj) ORDER BY seq").all()).results;
 const all=rows.map(r=>JSON.parse(r.body));releaseOrders(all);replay(all);
 return {head:rows.at(-1)?.seq||0,all}
}
export async function dashboard(db){
 const {head,all}=await read(db);
 return {head,all,stock:[...replay(all).values()].map(m=>({...m,qty:fraction(m.qty),value:m.value==null?null:String(m.value)}))}
}
export async function write(db,actor,via,action,key,args){
 need(Object.hasOwn(actions,action)&&keySchema.safeParse(key).success,"درخواست نامعتبر است");
 need(via==="owner"||via==="mcp"&&(["reviseSuggestion","dropSuggestion","suggest"].includes(action)||["propose","draft"].includes(action)&&!args.id&&!args.data?.replaces&&!args.data?.exchange),"اجازه این عمل را ندارید",403);
 const parsed=actions[action].safeParse(args);
 need(parsed.success,"فیلدهای الزامی و قالب ورودی را بررسی کنید");
 const input=parsed.data,hash=await digest(canonical({actor,via,action,input}));
 const prior=await db.prepare("SELECT hash,body FROM finance_journal WHERE req=?").bind(key).first();
 if(prior){
  need(prior.hash===hash,"کلید تکراری با اطلاعات متفاوت",409);
  return {record:JSON.parse(prior.body),replayed:true}
 }
 const {head,all}=await read(db);
 if(action==="approve"||action==="move"&&args.head!=null)need(args.head===head,"گردش جدید ثبت شده است. دفتر را تازه و مبلغ را بررسی کنید",409);
 if(action==="allocate"){
  for(const alloc of input.allocations){
   const bills=documents(all),inv=bills.find(x=>x.id===alloc.invoice);
   need(inv&&inv.due!=null&&BigInt(amount(alloc.value))<=openAmount(inv,bills.filter(x=>x.id!==input.id)),"تخصیص بیشتر از مانده فاکتور است")
  }
 }
 const d=evolve(action,input,all,via);
 const obj=action==="convert"?crypto.randomUUID():input.id||crypto.randomUUID(),at=new Date().toISOString();
 const record={...d,id:obj,rev:["convert","suggest"].includes(action)?1:(input.rev||0)+1,receipt:head+1,at,via};
 if(curPosition(all,obj))record.position=curPosition(all,obj);
 validateBook([...all.filter(x=>x.id!==obj),record]);
 const q=db.prepare("INSERT INTO finance_journal(seq,req,hash,actor,via,at,obj,action,body) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(MAX(seq),0) FROM finance_journal)=? ON CONFLICT DO NOTHING").bind(head+1,key,hash,actor,via,at,obj,action,JSON.stringify(record),head);
 const result=await q.run();
 if(!result.meta.changes){
   const old=await db.prepare("SELECT hash,body FROM finance_journal WHERE req=?").bind(key).first();
   if(old?.hash===hash)return {record:JSON.parse(old.body),replayed:true};
   throw new Refusal("ثبت هم‌زمان رخ داد. دوباره وضعیت را بررسی کنید",409)
 }
 return {record,replayed:false}
}

function curPosition(all,id){const x=all.find(v=>v.id===id);return x&&(x.state==="posted"||x.type==="move")?(x.position||x.receipt):null}
export function validateBook(all){
 releaseOrders(all);const stock=replay(all);reconcile(all);
 const docs=documents(all);
 for(const d of docs){
  need(all.some(x=>x.id===d.party&&x.type==="party"),"طرف‌حساب وابسته یافت نشد");
  if(d.exchange)need(docs.some(x=>x.id===d.exchange&&x.returnOf),"ابتدا سند جایگزین را اصلاح کنید")
 }
 return {stock:stock.size,balances:[...balances(all)].map(([k,v])=>[k,String(v)]),profit:String(report(effective(all)).profit)}
}
