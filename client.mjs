import {table,base,unit,words,options,has} from "./invoice.mjs";
import {incoming,modeOf,stocked,partyValue,balances,paidTo,available,cleared,jalali,micros,round,kinds,modes,purposes,selling,payment,price,today,fmt,sign,total,effective,documents,stockCode,stockValue,rate,pieces,fraction,report,openAmount,latin,amount} from "./amounts.mjs";
import {download,printInvoice,nativePrint} from "./pdf.mjs";
const $=s=>document.querySelector(s),root=$("#app"),notice=$("#message"),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fa=x=>String(x??"").replace(/[0-9]/g,c=>"۰۱۲۳۴۵۶۷۸۹"[c]).replace(/\./g,"٫");
const paths={cart:"M3 4h3l3 12h10l2-9H7 M10 20h1 M18 20h1",wrench:"M4 17l9-9a5 5 0 0 1 6-6l-4 4 3 3 4-4a5 5 0 0 1-6 6l-9 9a2 2 0 0 1-3-3",bill:"M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h6",people:"M15 20v-1a6 6 0 0 0-12 0v1 M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 5a4 4 0 0 1 0 7 M18 15q4 1 4 5",cash:"M3 5h16v4H3a2 2 0 0 1 0-4 M3 5Q2 5 2 8v10q0 2 2 2h17V9h-3 M21 13h-5v3h5",project:"M3 8h18v12H3z M9 8V4h6v4 M3 12q9 4 18 0 M12 13v3",stock:"M12 2l10 5-10 5L2 7z M2 7v10l10 5 10-5V7 M12 12v10 M7 4.5l10 5",plus:"M12 4v16 M4 12h16",refresh:"M20 6v5h-5 M4 18v-5h5 M20 11a8 8 0 0 0-15-3 M4 13a8 8 0 0 0 15 3",search:"M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5",close:"M6 6l12 12M18 6L6 18",ok:"M4 13l5 5L20 6",edit:"M4 16L17 3l4 4-13 13H4z M14 6l4 4",print:"M6 9V3h12v6M6 17H3V9h18v8h-3 M6 14h12v7H6z",calendar:"M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M9 15h1 M14 15h1",log:"M3 12a9 9 0 1 0 3-7L3 8 M3 3v5h5 M12 7v5l3 2",box:"M4 4h16v16H4z M4 10h16 M10 10v10"};
const icon=k=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const logo="";const tabs={bill:"فاکتورها",cash:"دریافت و پرداخت",people:"طرف‌حساب‌ها",project:"پروژه‌ها",stock:"انبار"};
const roles={client:"مشتری",vendor:"تأمین‌کننده",both:"مشتری و تأمین‌کننده"};
let data={all:[],stock:[]},list=[],tab="bill",view="home",doc,edit,historyRows=[],filter="all",year=today().slice(0,4),busy=false,request,lastTimer,inlineKey,search="";
const get=id=>data.all.find(x=>x.id===id),label=id=>get(id)?.name||"بدون پروژه",money=n=>`<bdi class="amount">${fmt(n)}</bdi>`,rials=n=>money(n)+' <small>ریال</small>';
const btn=(a,t,c="",i="",id="")=>`<button type="button" class="${c}" data-act="${a}" data-id="${esc(id)}">${i?icon(i):""}${t}</button>`;
const field=(key,title,val="",attr="")=>`<label>${title}<input name="${key}" value="${esc(val)}" ${attr}></label>`;
const pick=(key,title,values,val,attr="")=>`<label>${title}<select name="${key}" ${attr}>${Object.entries(values).map(([v,t])=>`<option value="${esc(v)}" ${v===val?"selected":""}>${esc(t)}</option>`).join("")}</select></label>`;
const named=type=>Object.fromEntries(data.all.filter(d=>!d.archived&&d.type===type).map(x=>[x.id,x.name]));
const dt=(date,key="date",title="تاریخ شمسی")=>`<div class="datebox"><label>${title}<input readonly name="${key}" value="${esc(date)}" dir="ltr" placeholder="انتخاب تاریخ" data-calendar="${key}"></label>${btn("calendar","تقویم","quiet","calendar",key)}</div>`;
const pathsService={self:"اجرای شخصی",staff:"نیروی حقوق‌بگیر",sub:"پیمانکار فرعی"};
function routes(){return `<div class="services">${Object.entries(pathsService).map(([v,n])=>btn("service",n,"soft","project",v)).join("")}</div>`}
function calendar(k){
 const input=$("[name="+k+"]"),box=$("#picker");
 let [y,m,d]=(input.value||today()).split("/").map(Number);
 const months="فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split(" ");
 function render(){
 let max=31;while(max>28){try{jalali(y+"/"+m+"/"+max);break}catch{max--}}
 const fmt=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{timeZone:"Asia/Tehran",day:"numeric",month:"numeric"});
 const nowruz=[19,20,21,22].map(a=>new Date(Date.UTC(y+621,2,a,12))).find(x=>fmt.format(x)==="1/1");
 const offset=nowruz?(nowruz.getUTCDay()+1+(m<=7?(m-1)*31:186+(m-7)*30))%7:0;
 const opt=(n,v,t)=>`<option value="${n}" ${n===v?"selected":""}>${t}</option>`;
 box.innerHTML=`<div class="lineTop"><select aria-label="ماه">${months.map((t,i)=>opt(i+1,m,t)).join("")}</select><select aria-label="سال">${Array.from({length:200},(_,i)=>opt(1300+i,y,fa(1300+i))).join("")}</select></div><div class="days">${["ش","ی","د","س","چ","پ","ج"].map(x=>"<small>"+x+"</small>").join("")}${"<span></span>".repeat(offset)}${Array.from({length:max},(_,i)=>`<button value="${i+1}" class="${i+1===d?"primary":""}">${fa(i+1)}</button>`).join("")}</div><div class="actions"><button value="today">امروز ایران</button>${["earned","laborDate","until"].includes(k)?'<button value="clear">پاک کردن</button>':""}<button value="cancel">انصراف</button></div>`;
 const [mo,yr]=box.querySelectorAll("select");
 mo.onchange=yr.onchange=()=>{m=+mo.value;y=+yr.value;d=0;render()}
 }
 box.onclick=e=>{const el=e.target.closest("button");if(!el)return;const v=el.value;
 if(v!=="cancel")input.value=v==="today"?today():v==="clear"?"":jalali(y+"/"+m+"/"+v);
 box.close();cacheForms()};
 render();box.showModal()
}
const kindName=d=>(d.quote?"پیش‌فاکتور · ":"")+(d.returnOf?"برگشت از ":d.exchange?"تعویض · ":d.replaces?"اصلاحی · ":"")+kinds[d.kind||get(d.returnOf)?.kind];
const converted=d=>d.quote&&data.all.some(x=>x.fromQuote===d.id);
const state=d=>d.voided?"باطل":converted(d)?"تبدیل‌شده":d.state==="draft"?"پیش‌نویس":d.state==="discarded"?"بایگانی":list.some(x=>x.id===d.id)?"قطعی":"اصلاح‌شده";
const badge=d=>`${d.approx?"نیازمند بازبینی ":""}<span class="badge ${d.state}">${state(d)}${d.origin==="mcp"?" · جوجو":""}</span>`;
const empty=t=>`<div class="blank">${t}</div>`;
function flash(msg,bad=false){notice.hidden=false;notice.className=bad?"error":"";notice.textContent=msg;clearTimeout(lastTimer);lastTimer=setTimeout(()=>notice.hidden=true,bad?8000:3500)}
const localRoot="dia-finance-f1:form:",localKey=()=>localRoot+operation;
let operation=crypto.randomUUID(),trail=[],moving=false;
function cacheForms(){
 if(view!=="editor"&&!$("#modal"))return;
 try{
  if(view==="editor")capture();
  const f=$("#modal"),params=f?Object.fromEntries(new FormData(f)):null;
  if(params)for(const k of ["physical","approved","ownerCorrection"])delete params[k];
  const snapshot={tab,view,doc:doc?.id||doc,edit:view==="editor"?edit:null,params,cmd:f?.dataset.cmd,ref:f?.dataset.id,record:f?.dataset.record,rev:get(f?.dataset.id||f?.dataset.record||doc?.id)?.rev,request,inlineKey};
  localStorage.setItem(localKey(),JSON.stringify(snapshot))
 }catch{flash("ذخیره محلی ممکن نیست. پیش‌نویس را در دفتر ذخیره کنید.",true)}
}
function forget(){try{localStorage.removeItem(localKey())}catch{}operation=crypto.randomUUID();request=null}
function resumes(){
 try{return Object.keys(localStorage).filter(k=>k.startsWith(localRoot)).map(k=>{
 const r=JSON.parse(localStorage.getItem(k)),name=r.params?.no||r.params?.name||r.edit?.data?.no||tabs[r.tab];
 return '<div class="actions">'+btn("resume","ادامه فرم · "+esc(name),"soft","edit",k)+btn("dropForm","کنارگذاری","quiet","close",k)+"</div>"
 }).join("")}catch{return ""}
}
async function resume(k){
 const r=JSON.parse(localStorage.getItem(k));operation=k.slice(localRoot.length);tab=r.tab;edit=r.edit;request=r.request;inlineKey=r.inlineKey;
 if(request?.key){
  const prior=await api("receipt",{key:request.key});
  if(prior.found){forget();await refresh();go();flash("قبلاً ذخیره شد · رسید "+fa(prior.receipt));return}
 }
 const current=get(r.ref||r.record||r.doc);
 if(current&&r.rev&&current.rev!==r.rev)throw Error("نسخه مرجع تغییر کرده است. فرم محلی محفوظ است. ابتدا سند را بررسی کنید");
 view=r.view;doc=get(r.doc)||r.doc;draw();
 if(!r.cmd)return;
 const x=get(r.ref),v=r.params;
 if(r.cmd==="move")stockForm(v.op,findStock(v.sku),{id:r.ref,data:v,approx:!!v.approx});
 else if(["project","party"].includes(r.cmd))directory(r.cmd,v,x);
 else if(r.cmd==="post")confirmation();
 else if(["entry","account","category"].includes(r.cmd))extraForm(r.cmd,{...v,id:r.record});
 else if(r.cmd==="void")voidForm(get(r.record));
 else if(r.cmd==="allocate")linkForm(doc);
 else if(r.cmd==="item")itemForm(findStock(doc));
 else if(r.cmd==="refund")modal("بازپرداخت",tiny("value","ریال",v.value)+acct(),"refund");
 else if(r.cmd==="check")modal("وضعیت چک",pick("status","وضعیت",checks,v.status),"check");
 else if(r.cmd==="recognize")modal(reason(doc),dt(v.date),"recognize");
 else if(r.cmd==="convert")conversion(doc);
 else return flash("سند را باز کنید و عملیات را ادامه دهید",true);
 const f=$("#modal");
 for(const [n,val] of Object.entries(v))if(f.elements[n]&&f.elements[n].type!=="checkbox")f.elements[n].value=val;
 if(r.cmd==="move")showValue()
}
function downloadFile(blob,name){
 const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function csv(){
 const rows=[["نوع","تاریخ","شناسه","شماره یا نام","طرف","پروژه","مقدار","ریال","وضعیت"],...data.all.map(x=>[x.type,x.date,x.id,x.no||x.name,label(x.party),label(x.project),x.qty,x.due??x.value,x.state||x.op])];
 for(const m of data.stock)rows.push(["مانده کالا",m.last,m.sku,m.name,"","",m.qty,m.value,m.quality]);
 for(const x of data.all.filter(x=>x.type==="project"))rows.push(["سود پروژه",year,x.id,x.name,"","","",report(effective(data.all),x.id,year).profit]);
 const cell=v=>'"'+String(v??"").replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"';
 downloadFile(new Blob(["\ufeff"+rows.map(row=>row.map(cell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}),"DIA.csv")
}
function bookMenu(){
 modal("اطلاعات دفتر",(data.mode?'<button data-act="logout">خروج از حساب</button>':"")+btn("export","خروجی کامل JSON","primary")+btn("csv","گزارش CSV","soft")+'<label>بررسی فایل بازیابی<input type="file" id="file" accept=".json"></label><div id="check"></div>'+btn("archives","بایگانی و سوابق","quiet"))
}
let inspected;
root.addEventListener("change",e=>{if(e.target.id==="file")run(async()=>{
 inspected=null;$("#check").textContent="";
 const file=JSON.parse(await e.target.files[0].text()),v=await api("inspect",{file});inspected=file;
 $("#check").innerHTML=fa(v.count)+" نسخه · "+fa(v.objects)+" رکورد · "+fa(v.summary.stock)+" کالا · "+fa(v.missing)+" نسخه جدید"+(v.missing&&data.mode==="import"?btn("restore","تأیید بازیابی","primary"):"")
})});

async function api(action,args={},key){
 const r=await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json","X-Finance":"dia-finance-f1"},body:JSON.stringify({action,args,key}),signal:AbortSignal.timeout?.(25000)});
 const body=await r.json();if(r.status===401&&data.mode){cacheForms();location.replace("/");throw Error("برای ادامه دوباره وارد شوید")}if(!r.ok)throw Error(body.error||"ارتباط ناموفق بود");return body
}
async function refresh(){data=await api("read");list=documents(data.all)}
function go(v="home",s){
 if(view==="editor"||$("#modal")){if(!moving)cacheForms();operation=crypto.randomUUID()}
 if(!moving&&v!=="home"){trail.push({view,doc,tab,filter,search,page,year,y:window.scrollY,edit});history.pushState({level:trail.length},"")}
 if(v==="home"&&!moving)trail=[];
 moving=false;view=v;doc=s;request=null;draw();window.scrollTo(0,0)
}
function back(){
 cacheForms();operation=crypto.randomUUID();request=null;
 const last=trail.pop();if(!last){moving=true;go();return}
 ({view,doc,tab,filter,search,page,year,edit}=last);
 if(doc?.id&&view!=="old")doc=get(doc.id)||doc;
 draw();window.scrollTo(0,last.y)
}
window.addEventListener("popstate",back);
window.addEventListener("pagehide",cacheForms);
window.addEventListener("pageshow",e=>{if(e.persisted&&data.mode)location.reload()});
document.addEventListener("visibilitychange",()=>{if(document.hidden)cacheForms()});
root.addEventListener("input",cacheForms);root.addEventListener("change",cacheForms);

let page=0;
function home(t){page=0;tab=t;filter="all";search="";go()}
function frame(body){
 const nav=Object.entries(tabs).map(([k,t])=>btn("nav",`<span>${k==="cash"?'دریافت و پرداخت':t}</span>`,tab===k?"active":"",k,k)).join("");
 root.innerHTML=`<header><div class="bar"><div class="brand">${logo}<div><b>دیا صنعت</b><small>دفتر مالی</small></div></div><nav>${nav}</nav><div class="tools">${btn("book","دفتر","quiet","log")}<span>${icon("calendar")} ${fa(today())}</span>${btn("refresh","<span>به‌روزرسانی</span>","round","refresh")}</div></div></header><main>${body}</main><footer>دیا صنعت　·　دفتر خصوصی مالک　·　V2.0.6-F6</footer><dialog id="dialog"></dialog><dialog id="picker"></dialog>`
}
const heading=(title,act="",sub="")=>`<div class="head"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:""}</div><div class="actions">${act}</div></div>`;
const close=()=>btn("back","بازگشت","quiet","close");
const card=(label,x,cls="")=>`<div class="metric ${cls}"><span>${label}</span><strong>${rials(x)}</strong></div>`;
function pending(project){
 const extra=data.all.filter(d=>d.state==="draft"&&["buy","wage"].includes(d.kind)&&d.mode==="order"&&d.date.startsWith(year)&&(!project||d.project===project));
 if(!extra.length)return "";
 const count=extra.filter(d=>d.due===null).length;
 return `<div class="info">سود فعلی موقت است. ${fa(extra.length)} سند هزینه هنوز تأیید نشده است.${count?" تعداد هزینه‌های با قیمت نامعلوم "+fa(count):""}</div>`
}
const selector=()=>pick("year","سال مالی",Object.fromEntries(["",...new Set([today().slice(0,4),...data.all.flatMap(d=>[d.date,d.earned,d.laborDate].filter(Boolean).map(x=>x.slice(0,4)))])].map(v=>[v,fa(v)||"همه سال‌ها"])),year);
const ops={loss:"خسارت",waste:"ضایعات عادی",surplus:"مازاد خرید پروژه",receive:"ورود فیزیکی",open:"موجودی اولیه",use:"مصرف پروژه / برش",back:"برگشت سالم",plus:"اصلاح افزایشی",minus:"اصلاح کاهشی"};
const physical='<label class="check"><input name="physical" type="checkbox" required>این کالای کاری من است و قبلاً ثبت نشده</label>';
function stockCard(m){
 const actions=["receive","use","back","plus","minus","loss","waste"].map(k=>btn("move",ops[k],"soft","",k)).join("");
 return heading(esc(m.name),close(),esc(m.sku)+" · "+modes[m.mode])+ `<section class="panel pad"><h2>${fa(m.qty)} ${esc(m.unit)}　·　ارزش ${rials(m.value)}</h2><p>${m.mode==="stock"?"میانگین":"فی"} ${m.qty==="0"?"—":rials(rate(m.value,m.qty))} · ${esc(itemMeta(m)?.category||m.category)}${qualityLabel(m.quality)}</p><div class="actions">${actions}${mini("item","ویرایش کالا")}</div></section><section class="panel pad"><h2>کاردکس کالا</h2>${m.log.slice().reverse().map(x=>{
 const d=get(x.id);return `<div class="item"><div class="grow"><b>${ops[x.op]||x.op} · ${esc(x.no)}</b><small>${x.date} · ${esc(label(x.project))}</small><small>${d.type==="move"?esc([d.note,d.reviewer,d.proof,d.source&&get(d.source)?.no].filter(Boolean).join(" · ")):""}　فی ${rials(rate(x.value,x.qty))} · کل ${rials(x.value)}</small></div><div class="end"><b>${x.out?"خروج":"ورود"} ${fa(x.qty)}</b><small>مانده ${fa(x.balance)}</small>${d.type==="move"?mini("amendMove","اصلاح",x.id)+mini("void","ابطال",x.id)+mini("audit","سوابق",x.id):mini("open","سند",x.id)}</div></div>`
 }).join("")}</section>`
}
const findStock=sku=>data.stock.find(m=>stockCode(m.sku)===stockCode(sku));
const targets={void:"پیشنهاد ابطال",allocate:"پیشنهاد تخصیص",move:"انبار",party:"طرف‌حساب",project:"پروژه"};
function inbox(){
 const drafts=data.all.filter(x=>!x.archived&&x.type==="proposal"&&(!x.data.record||get(x.data.record)?.rev===x.data.rev)||x.type==="doc"&&x.state==="draft"&&!converted(x)&&x.origin==="mcp");
 if(!drafts.length)return "";
 return `<details class="panel pad"><summary>پیش‌نویس‌های عملیات و جوجو · ${fa(drafts.length)}</summary>${drafts.map(x=>x.type==="doc"?docRow(x):btn("proposal",targets[x.target]+" · "+(ops[x.data.op]||"")+" "+esc(x.data.name)+" "+esc(x.data.no)+(x.approx?" · نیازمند بازبینی":"") ,"item","edit",x.id)+mini("hide","رد پیشنهاد",x.id)).join("")}</details>`
}
function costTrace(project){
 const rows=effective(data.all).filter(x=>(!project||project===x.project)&&(!year||(["move","entry"].includes(x.type)?x.date:x.earned)?.startsWith(year))&&(x.type==="move"||x.type==="entry"&&x.op!=="transfer"||x.earned&&(selling(x.kind)?stocked(x):x.lines?.some(l=>modeOf(x,l)==="order"))));
 if(!rows.length)return "";
 return `<details class="panel pad"><summary>ریز هزینه‌های سال · ${rials(report(rows,project,year).cost)}</summary>${rows.map(x=>{
 if(x.type==="entry")return btn("editExtra",esc(extrasTitle[x.op]+" · "+x.date)+" "+rials(x.value),"item","cash",x.id);const m=x.type==="move",cost=report([x],project,year).cost;
 return btn(m?"card":"open",esc((m?ops[x.op]+" "+x.name:kindName(x))+" · "+x.no+" · "+(m?x.date:x.earned)+" · "+label(x.project))+"　"+rials(cost),"item","log",m?findStock(x.sku)?.sku:x.id)
 }).join("")}</details>`
}
function draftActions(x,stock=false){
 if(stock)return `<label class="check"><input name="approx" type="checkbox" ${x?.approx?"checked":""}>مقادیر تقریبی در پیش‌نویس</label>${btn("keep","ذخیره پیش‌نویس بدون اثر","soft","edit")}`;
 return `<label class="check"><input name="approx" type="checkbox" ${x?.approx?"checked":""}>نیازمند بازبینی · برای ثبت قطعی پس از بررسی بردارید</label>${btn("keep","ذخیره پیش‌نویس بدون اثر","soft","edit")}`
}
function stockForm(op,m,x){
 const a=x?.data||{},idx=findStock(a.sku);
 const catalog=data.stock.filter(v=>op==="back"?v.log.some(l=>l.op==="use"):true);
 const existing=op==="open"?"":pick("existing","انتخاب از انبار",{"":"کالای جدید / انتخاب کنید",...Object.fromEntries(catalog.map(v=>[v.sku,v.sku+" · "+v.name+" · "+v.qty+" "+v.unit]))},m?.sku||"");
 const fields=existing+["sku","name","unit"].map(k=>field(k,{sku:"کد کالا",name:"نام کالا",unit:"واحد ثابت مانند متر یا شاخه"}[k],m?.[k]??a[k],m?"readonly required":"required")).join("")+field("category","دسته کالا",m?.category||a.category,m?.category?"readonly":"")+pick("mode","ارزش‌گذاری",m?{[m.mode]:modes[m.mode]}:{stock:modes.stock,lot:modes.lot},m?.mode||a.mode||"stock");
 const piecesBox=!m&&["receive","open"].includes(op)?`<details id="pieces" ${a.lengths?"open":""}><summary>چند شاخه یا تکه با طول جدا</summary><p>روش ردیابی‌پذیر و واحد متر را انتخاب کنید. مقدار را خالی بگذارید و فی هر متر را بدهید. برای هر طول، کد جدا با پسوند متوالی ساخته می‌شود.</p>${field("lengths","طول‌ها با فاصله، مثلاً ۶ ۴٫۵ ۲",a.lengths)}</details>`:"";
 modal(ops[op],`<input type="hidden" name="op" value="${op}">${fields}${dt(a.date||today())}${field("no","مرجع یکتا",a.no||"WH-"+crypto.randomUUID().slice(0,13),"required")}${tiny("qty","مقدار واقعی",a.qty,"decimal","مقدار")}${piecesBox}
 ${op==="surplus"?pick("supply","ردیف خرید پروژه",{"":"انتخاب خرید",...Object.fromEntries(list.filter(b=>b.kind==="buy"&&b.project&&!b.returnOf).flatMap(b=>b.lines.map((l,i)=>[b.id+":"+i,b.no+" · "+l.name+" · "+l.qty]).filter((v,i)=>modeOf(b,b.lines[i])==="order"&&b.lines[i].source!=="service")))},a.source?a.source+":"+(a.sourceLine||0):"","required"):["use","waste"].includes(op)?pick("project","پروژه",{"":"انتخاب پروژه",...named("project")},a.project,"required"):op==="back"?pick("source","حواله مصرف",{"":"انتخاب حواله",...Object.fromEntries(((m||idx)?.log||[]).filter(l=>l.op==="use").map(l=>[l.id,l.no+" · "+label(l.project)+" · "+l.qty]))},a.source,"required"):["minus","waste","loss"].includes(op)?"":pick("quality","وضعیت بهای خرید",qualityText,a.quality||"firm")+tiny("price","فی خرید · ریال",a.price,"numeric","فی هر واحد")+tiny("value","یا بهای کل مستند · ریال",a.value,"numeric","جایگزین فی")}
 ${field("note","شرح اختیاری",a.note)}${get(x?.id)?.type==="move"?"":draftActions(x,true)}<div class="info" id="effect" aria-live="polite"></div>${physical}`,"move","تأیید مالک و ثبت گردش");
 const f=$("#modal");f.dataset.id=x?.id||"";
 f.elements.existing?.addEventListener("change",()=>{
  const next=findStock(f.elements.existing.value),d=Object.fromEntries(new FormData(f));
  for(const k of ["name","unit","sku","category","mode","source"])delete d[k];
  if(next&&d.lengths){if(!confirm("انتخاب کد موجود، طول‌های جدا را پاک می‌کند. ادامه؟")){f.elements.existing.value=m?.sku||"";return}delete d.lengths}
  stockForm(op,next,{id:x?.id,data:d,approx:!!d.approx})
 });
 if(f.elements.supply)f.elements.supply.onchange=()=>{const [id,i]=f.elements.supply.value.split(":"),l=get(id)?.lines[i];if(l){f.querySelector("[name=name]").value=l.name;f.elements.unit.value=l.unit}};
 f.oninput=f.onchange=showValue;showValue()
}
function showValue(){
 const f=$("#modal"),a=Object.fromEntries(new FormData(f)),m=findStock(a.sku),el=$("#effect");
 try{
  if(f.elements.price){
   const unknown=a.quality==="unknown";
   for(const k of ["price","value"]){f.elements[k].disabled=unknown;f.elements[k].parentElement.hidden=unknown}
   if(unknown){micros(a.qty);el.textContent="بهای نامشخص · مقدار "+fa(fraction(micros(a.qty)))+" "+a.unit+" · سود نامشخص";return true}
  }
  if(a.op==="surplus"){const [id,i]=a.supply.split(":"),l=get(id)?.lines[i];if(!l)throw Error("خرید را انتخاب کنید");el.innerHTML="ارزش انتقال "+rials(round(BigInt(l.net)*micros(a.qty),micros(l.qty)));return true}
  if(!incoming(a.op)&&(m?.value===null||get(f.dataset.id)?.type==="move"||a.date<m?.last)){
   micros(a.qty);el.textContent="ارزش در ترتیب تاریخی پس از کنترل سرور بازسازی می‌شود";return true
  }
  const parts=pieces(a),values=parts.map(p=>stockValue(p,m,data.all)),value=total(values);
  const q=total(parts,p=>micros(p.qty)),out=["use","minus","loss","waste"].includes(a.op);
  const before=m&&m.qty!=="0"?micros(m.qty):0n,after=before+(out?-q:q);
  const project=a.op==="back"?get(a.source)?.project:a.project;
  el.innerHTML=`${a.approx?"مقادیر تقریبی‌اند. با ثبت نهایی، مقدار و بهای زیر را تأیید می‌کنید.<br>":""}<b>${ops[a.op]} · ${fa(fraction(q))} ${esc(a.unit)}</b><br>فی ${rials(a.price?amount(a.price):round(value*1000000n,q))} · جمع ${rials(value)}<br>مانده بعد از ثبت ${fa(fraction(after))} · ارزش ${rials(BigInt(m?.value||0)+(out?-value:value))}${project?"<br>هزینه "+esc(label(project))+" · "+(out?"افزایش ":"کاهش ")+rials(value):""}${a.lengths?parts.map((p,i)=>"<br>"+esc(p.sku)+" · "+fa(fraction(micros(p.qty)))+" متر · "+rials(values[i])).join(""):""}`;
  return true
 }catch(e){el.textContent=e.message;return false}
}
function proposalArgs(f,final){
 const d=Object.fromEntries(new FormData(f)),prev=get(f.dataset.id),target=f.dataset.cmd,approx=!!d.approx;
 delete d.approx;delete d.existing;
 if(d.supply){const [id,i]=d.supply.split(":");d.source=id;d.sourceLine=Number(i);d.project=get(id).project;delete d.supply}
 if(!final)delete d.physical;
 if(final&&target!=="move"&&approx)throw Error("پس از بررسی مقادیر، تیک نیازمند بازبینی را بردارید");
 if(final&&target==="move"&&!showValue())throw Error($("#effect").textContent);
 if(prev?.type==="move"){if(!final)throw Error("اصلاح با ثبت نهایی ذخیره می‌شود");return save("amendMove",{...identity(prev),data:d})}
 if(final&&!prev)return save(target,{...d,head:data.head});
 return save(final?"approve":"propose",{target,data:d,approx,...prev?{id:prev.id,rev:prev.rev}:{},...final?{head:data.head,approved:true}:{}})
}
const methods={cash:"نقد",bank:"واریز بانکی",check:"چک"};
const checks={pending:"در انتظار",cleared:"وصول / پاس شده",bounced:"برگشتی",void:"باطل"};
const extrasTitle={entry:"گردش حساب",account:"حساب جدید",category:"دسته هزینه",expense:"هزینه",transfer:"انتقال",salary:"فیش حقوق"};
const identity=x=>({id:x.id,rev:x.rev});
const autoNo=()=>today().replaceAll("/","")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
const qualityText={firm:"قطعی",estimate:"تقریبی",unknown:"نامشخص"};
const qualityLabel=q=>q&&q!=="firm"?" · "+qualityText[q]:"";
const accounts=()=>({cash:"صندوق نقد",...named("account")});
const acct=(k="account",v="cash",label="حساب")=>pick(k,label,accounts(),v,"required");
const lineSources={stock:"از انبار",order:"خرید مخصوص پروژه",service:"اجرت و خدمات"};
function cashFields(d){
 return acct("account",d.account)+pick("method","روش پرداخت",methods,d.method||"cash")+(d.method==="check"?field("checkNo","شماره چک",d.checkNo,"required")+dt(d.maturity||today(),"maturity","سررسید")+pick("checkState","وضعیت",checks,d.checkState||"pending"):"")
}
function extraForm(cmd,v={}){
 const op=v.op||"expense";
 const fields=cmd==="entry"?'<input type="hidden" name="op" value="'+op+'">'+dt(v.date||today())+tiny("value","مبلغ ریال",v.value)+(op==="salary"?pick("party","نیرو",named("party"),v.party,"required"):acct("account",v.account))+(op==="transfer"?acct("to",v.to,"حساب مقصد"):op==="expense"?pick("category","دسته",{"سایر":"سایر","بنزین":"بنزین","اینترنت":"اینترنت","اجاره":"اجاره",...named("category")},v.category)+pick("project","پروژه",{"":"عمومی",...named("project")},v.project):"")+field("note",op==="salary"?"شناسه یکتای فیش · بخش تخصیص‌نیافته هزینه عمومی است":"شرح",v.note):field("name","نام",v.name,"required")+(cmd==="account"?pick("kind","نوع",{bank:"بانک",cash:"صندوق",other:"سایر"},v.kind):"");
 modal(cmd==="entry"?extrasTitle[op]:extrasTitle[cmd],fields,cmd,"ثبت");
 if(v.id)$("#modal").dataset.record=v.id
}
const mini=(a,title,id)=>btn(a,title,"quiet","",id);
function financial(){
 const bs=balances(data.all),overhead=new Map(effective(data.all).filter(x=>x.op==="salary").map(x=>[x.id,x.value]));
 const names=accounts(),entries=data.all.filter(x=>x.type==="entry"&&!x.voided&&x.date.startsWith(year));
 const due=list.filter(d=>!payment(d.kind)&&!d.returnOf&&openAmount(d,list)>0n);
 const paper=list.filter(x=>x.method==="check").sort((a,b)=>a.maturity.localeCompare(b.maturity));
 const funds=list.filter(x=>payment(x.kind)&&cleared(x)&&x.purpose!=="invoice"&&available(x)>0n);
 const group=(title,rows)=>'<details class="panel pad"><summary>'+title+'</summary>'+rows.join("")+'</details>';
 const pending=kind=>total(paper.filter(x=>x.kind===kind&&x.checkState==="pending"),x=>x.due);
 return '<div class="actions">'+btn("extra","ثبت هزینه","soft","plus","expense")+mini("extra","انتقال","transfer")+mini("extra","حساب جدید","account")+'</div>'+
 group("حساب‌ها · موجودی قابل استفاده",Object.entries(names).map(([id,n])=>'<p>'+esc(n)+"　"+rials(bs.get(id)||0n)+(id==="cash"?"":mini("editExtra","ویرایش",id)+mini("hide","بایگانی",id))+'</p>'))+
 group("چک‌ها · دریافت "+fmt(pending("in"))+" / پرداخت "+fmt(pending("out"))+" ریال",paper.map(x=>btn("open",esc(x.checkNo)+" · "+x.maturity+" · "+checks[x.checkState]+" · "+kinds[x.kind]+" "+rials(x.due),"item","cash",x.id)))+
 group("مانده‌های باز همه سال‌ها · "+fa(due.length),due.map(x=>btn("open",esc(kinds[x.kind]+" "+x.no+" · "+label(x.party))+" "+rials(openAmount(x,list)),"item","bill",x.id)))+
 group("اعتبار و وجوه تخصیص‌نیافته",funds.map(x=>btn("open",esc(purposes[x.purpose]+" · "+label(x.party))+" "+rials(available(x)),"item","cash",x.id)))+
 group("هزینه‌ها و انتقال‌های دوره",[mini("extra","فیش حقوق","salary"),mini("extra","دسته جدید","category"),...data.all.filter(x=>x.type==="category"&&!x.archived).map(x=>mini("editExtra",esc(x.name),x.id)+mini("hide","بایگانی",x.id)),...entries.reverse().map(x=>'<p>'+esc(extrasTitle[x.op]+" · "+x.date+" · "+(get(x.category)?.name||x.category||"")+" "+x.note)+" "+rials(x.value)+(x.op==="salary"?" · تخصیص‌نیافته "+rials(overhead.get(x.id)):"")+mini("editExtra","ویرایش",x.id)+mini("void","ابطال",x.id)+'</p>')])
}
function docActions(d){
 let s=mini("amend","ویرایش قطعی",d.id)+mini("void",d.earned||d.laborDate||payment(d.kind)?"ابطال":"لغو سفارش",d.id);
 if(payment(d.kind)){
  s+='<p>'+esc(accounts()[d.account||"cash"]||get(d.account)?.name)+" · "+methods[d.method||"cash"]+"</p>";
  if(d.method==="check")s+=mini("check",checks[d.checkState]+" · "+esc(d.checkNo)+" · "+d.maturity,d.id);
  if(d.purpose!=="invoice"&&cleared(d))s+='<p>تخصیص '+rials(total(d.allocations||[],x=>x.value))+" · آزاد "+rials(available(d))+"</p>"+mini("allocate","تنظیم تخصیص",d.id)+mini("refund","استرداد",d.id)
 }
 if(d.returnOf)s+=mini("refund","بازپرداخت یا اعتبار",d.id);
 if(d.refunded)s+='<p>مسترد شده '+rials(d.refunded)+'</p>';
 return s
}
function linkForm(d){
 const rows=list.filter(x=>!payment(x.kind)&&!x.returnOf&&x.party===d.party&&selling(x.kind)===(d.kind==="in")&&x.due!=null);
 modal("تخصیص دستی",'<p>کل وجه '+rials(d.due)+' · برای آزادسازی خالی بگذارید</p>'+rows.map(x=>tiny("alloc_"+x.id,esc(x.no)+" · ظرفیت "+fmt(openAmount(x,list.filter(z=>z.id!==d.id))),d.allocations?.find(a=>a.invoice===x.id)?.value)).join("")+(d.purpose==="guarantee"?'<label class="check"><input type="checkbox" name="release" '+(d.released?"checked":"")+'>تبدیل مانده به اعتبار عادی</label>':""),"allocate")
}
function voidForm(x){
 const paid=paidTo(x.id,list);
 modal("ابطال ثبت",'<p>'+esc(x.no||x.name||extrasTitle[x.op])+' · سابقه حفظ می‌شود.</p>'+field("why","دلیل اختیاری")+(!x.earned&&paid>0n?pick("disposition","مبلغ "+fmt(paid)+" ریال",{"":"انتخاب کنید",credit:"اعتبار برای آینده",refund:"استرداد"},"","required")+acct():""),"void","تأیید ابطال");
 $("#modal").dataset.record=x.id
}
function conversion(d){
 modal("صدور فاکتور قطعی",`<p>${esc(label(d.party))} · ${rials(d.due)}</p>${field("no","شماره فاکتور قطعی",autoNo(),"required")}${dt(today())}<label class="check"><input type="checkbox" required name="approved">${stocked(d)?"تحویل فیزیکی و ثبت قطعی":"صدور قطعی و ثبت طلب"} را تأیید می‌کنم</label>`,"convert","صدور")
}
function archivePage(){
 const hidden=data.all.filter(x=>x.archived||x.voided||x.state==="discarded");
 return heading("بایگانی",close())+hidden.map(x=>'<section class="panel pad">'+esc(x.name||x.no||x.data?.name||x.note||x.date)+(x.voided?" · باطل‌شده":mini("unhide","بازگرداندن",x.id))+mini("audit","سوابق",x.id)+'</section>').join("")
}
async function audit(x){
 const rows=(await api("history",{id:x.id})).history;
 modal("سابقه ثبت",rows.map(({doc:v})=>'<p>نسخه '+fa(v.rev)+" · "+esc([v.date,v.no,v.name,v.note,v.why,v.data?.name,v.qty,v.unit].filter(Boolean).join(" · "))+" "+rials(v.value??v.due)+'</p>').join(""))
}
function itemForm(m){
 const x=itemMeta(m);
 modal("مشخصات کالا",field("name","عنوان نمایشی",x?.name||m.name,"required")+field("category","دسته",x?.category||m.category)+(m.qty==="0"?'<label class="check"><input name="archived" type="checkbox">بایگانی کالا</label>':""),"item")
}
const itemMeta=m=>data.all.find(x=>x.type==="item"&&stockCode(x.sku)===stockCode(m.sku));

function dashboard(){
 const docs=list.filter(x=>x.date.startsWith(year)&&cleared(x)),group=docs.filter(x=>payment(x.kind)===(tab==="cash"));
 const sum=ks=>group.some(x=>ks.includes(x.kind)&&x.due==null)?null:total(group.filter(x=>ks.includes(x.kind)),x=>BigInt(x.due)*(x.returnOf?-1n:1n));
 const uncertain=list.some(x=>x.due==null),estimate=list.some(x=>x.quality==="estimate");
 const balances=new Map();
 for(const x of list)if(x.due!=null)balances.set(x.party,(balances.get(x.party)||0n)+partyValue(x));
 const net=id=>balances.get(id)||0n;
 const acc=data.all.filter(x=>x.type==="party").map(x=>net(x.id)),claims=total(acc.filter(x=>x>0n)),debts=-total(acc.filter(x=>x<0n));
 const primary=tab==="bill"?btn("new","فاکتور جدید","primary","plus"):tab==="cash"?btn("new","ثبت گردش","primary","plus"):tab==="stock"?btn("stockNew","ورود کالا","primary","plus"):btn("create",tab==="people"?"طرف‌حساب جدید":"پروژه جدید","primary","plus","",);
 const profit=report(effective(data.all),null,year);
 let stats=tab==="bill"?card("فروش و اجرت • با مالیات",sum(["sale","labor"]),"lead")+card("خرید و اجرت پرداختی",sum(["buy","wage"]))+card("مطالبات کل دفتر",claims):
 tab==="cash"?card("جمع دریافت",sum(["in"]),"lead")+card("جمع پرداخت",sum(["out"]))+card("خالص گردش",sum(["in"])-sum(["out"])):
 tab==="project"?card("درآمد شناسایی‌شده",profit.revenue,"lead")+card("هزینه تأییدشده",profit.cost)+card("سود ثبت‌شده"+qualityLabel(profit.quality),profit.profit):
 tab==="people"?card("مطالبات",claims,"lead")+card("بدهی",debts)+card("خالص مانده",claims-debts):"";
 if(uncertain&&tab==="people")stats=card("مانده تا تعیین قیمت خرید",null,"lead");
 const withYear=["bill","cash","project"].includes(tab);
 const filters=tab==="bill"||tab==="cash"?`<div class="segments">${Object.entries({all:"همه",quotes:"پیش‌فاکتور",draft:"پیش‌نویس",posted:"قطعی",archive:"بایگانی"}).map(([k,v])=>btn("filter",v+(k==="draft"?` <b>${fa(data.all.filter(x=>x.state==="draft"&&!converted(x)&&payment(x.kind)===(tab==="cash")&&x.date.startsWith(year)).length)}</b>`:""),k===filter?"sel":"","",k)).join("")}</div>`:"";
 return heading(tabs[tab],primary)+(uncertain||estimate?'<p class="info">مانده‌ها تا تعیین قیمت خرید '+(uncertain?"ناقص‌اند":"تقریبی‌اند")+"</p>":"")+(data.mode&&data.mode!=="live"?'<p class="info">حالت تطبیق · ثبت در دفتر غیرفعال است</p>':"")+resumes()+inbox()+(tab==="cash"?financial():"")+(["people","project"].includes(tab)?previewBox():"")+(tab==="bill"?btn("quotes","پیش‌فاکتور جدید","soft","plus")+routes():tab==="stock"?'<div class="actions">'+mini("move","انتقال مازاد","surplus")+btn("move","موجودی اولیه","soft","","open")+btn("create","پروژه جدید","soft")+'</div>':"")+`${withYear?`<div class="year">${selector()}<small>مبالغ به ریال</small></div>`:""}${stats?`<div class="stats">${stats}</div>`:""}${tab==="project"?(profit.loss?card("خسارت",profit.loss):"")+costTrace()+pending():""}<section class="panel"><div class="toolbar">${filters}<div class="search">${icon("search")}<input name="search" value="${esc(search)}" placeholder="جست‌وجو در ${tabs[tab]}…" aria-label="جست‌وجو"></div></div><div id="rows">${rows()}</div></section>`
}
const item=(id,title,sub,amt,meta="",ic=tab)=>`<button class="item" type="button" data-act="open" data-id="${esc(id)}"><span class="ico">${icon(ic)}</span><span class="grow"><b>${title}</b><small>${sub}</small></span><span class="end"><b>${amt}</b><small>${meta}</small></span></button>`;
const docRow=(d,signs=false)=>item(d.id,esc(label(d.party))+" · "+kindName(d),esc(fa(d.no))+"　"+fa(d.date)+(d.project?" · "+esc(label(d.project)):""),rials(signs?partyValue(d):d.due),badge(d),payment(d.kind)?"cash":"bill");
function rows(){
 const clean=s=>latin(s).replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/[\s‌-]/g,"").toLowerCase(),query=clean(search),match=s=>clean(s).includes(query);
 let html="";
 if(tab==="stock"){
 html=data.stock.filter(m=>(!itemMeta(m)?.archived||m.qty!=="0")&&match(m.sku+m.name+m.unit+(m.category||"")+(itemMeta(m)?.name||""))).map(m=>`<button class="item" data-act="card" data-id="${esc(m.sku)}"><span class="ico">${icon("stock")}</span><span class="grow"><b>${esc(itemMeta(m)?.name||m.name)}</b><small>${esc(m.sku)} · ${modes[m.mode]} · ${esc(itemMeta(m)?.category||m.category)}${qualityLabel(m.quality)}</small></span><span class="end"><b>${fa(m.qty)} ${esc(m.unit)}</b><small>فی ${m.qty==="0"?"—":rials(rate(m.value,m.qty))}<br>ارزش ${rials(m.value)}</small></span></button>`).join("")
 }else if(tab==="people"||tab==="project"){
 const found=data.all.filter(x=>!x.archived&&x.type===(tab==="people"?"party":"project")&&match(x.name+" "+(x.phone||x.ref||"")+" "+x.id+" "+(roles[x.role]||""))).reverse();
 page=Math.min(page,Math.max(0,Math.ceil(found.length/25)-1));
 html=found.slice(page*25,page*25+25).map(x=>{
  const person=tab==="people",v=person?list.some(d=>d.party===x.id&&d.due==null)?null:total(list.filter(d=>d.party===x.id),d=>partyValue(d)):report(effective(data.all),x.id,year).profit;
  return item(x.id,esc(x.name),person?roles[x.role]+" "+esc(x.phone):esc(x.ref),rials(person&&v<0n?-v:v),person?v===null?"در انتظار قیمت":v===0n?"تسویه":v>0n?"طلب ما":"بدهی ما":"سود ثبت‌شده")
 }).join("")
 if(found.length>25)html+='<div class="actions pad">'+(page?btn("page","قبلی","soft","",page-1):"")+fa(page+1)+" / "+fa(Math.ceil(found.length/25))+(found.length>(page+1)*25?btn("page","بعدی","soft","",page+1):"")+"</div>";
 }else html=data.all.filter(d=>d.type==="doc"&&!d.voided&&d.date.startsWith(year)&&payment(d.kind)===(tab==="cash")&&match(d.no+label(d.party)+label(d.project)+kindName(d))&&(filter==="quotes"?d.quote:filter==="all"?["قطعی","پیش‌نویس","تبدیل‌شده"].includes(state(d)):filter==="archive"?["بایگانی","اصلاح‌شده"].includes(state(d)):filter==="posted"?state(d)==="قطعی":state(d)==="پیش‌نویس")).reverse().map(d=>docRow(d)).join("");
 if(html)return html;
 if(search||filter!=="all")return empty("موردی پیدا نشد");
 const copy={bill:["هنوز فاکتوری ثبت نشده","برای شروع، نوع فاکتور را انتخاب کنید."],cash:["گردشی ثبت نشده","دریافت، پرداخت و تسویه جزئی را از اینجا ثبت کنید."],people:["هنوز طرف‌حسابی ندارید","مشتری یا تأمین‌کننده خود را اضافه کنید."],project:["هنوز پروژه‌ای ندارید","خرید و فروش را به پروژه مرتبط کنید تا سود آن را ببینید."],stock:["موجودی ثبت نشده","ورود واقعی یا موجودی اولیه را ثبت کنید."]}[tab];
 return `<div class="blank"><svg class="art" viewBox="0 0 160 110" fill="none" aria-hidden="true"><ellipse cx="76" cy="93" rx="63" ry="8" fill="#e1eeed"/><rect x="28" y="21" width="65" height="72" rx="9" fill="#b4d7cc" transform="rotate(-12 28 21)"/><path d="M55 8h46l18 18v62a6 6 0 0 1-6 6H55a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6" fill="white" stroke="#22695d" stroke-width="2.5"/><path d="M100 8v14q0 5 5 5h14" fill="#cbe4dc" stroke="#22695d" stroke-width="2"/><path d="M63 37h40M63 50h40M63 63h23M63 76h15" stroke="#81b7aa" stroke-width="4" stroke-linecap="round"/><circle cx="116" cy="80" r="19" fill="#eab96b"/><path d="M107 80h18m-9-9v18" stroke="#754612" stroke-width="3" stroke-linecap="round"/></svg><h2>${copy[0]}</h2><p>${copy[1]}</p>${tab==="bill"?`<div class="actions">${["sale","buy"].map(k=>btn("kind",kinds[k],"soft","",k)).join("")}</div>`:""}</div>`
}

const tiny=(k,t,v,mode="numeric",ph="۰")=>field(k,t,v??"",`inputmode="${mode}" placeholder="${ph}" maxlength="45" dir="ltr"`);
const reason=(d)=>d.kind==="sale"?"تحویل کالا":"تأیید صورت‌وضعیت";
const blankLine=()=>({qty:"1",price:"",unit:"عدد"});
function fresh(kind,base={}){
 return {kind,date:today(),party:"",project:"",no:autoNo(),note:"",...(payment(kind)?{purpose:"other",due:"",settle:""}:{mode:"order",lines:[blankLine()]}),...base}
}
function start(data,d=null){if(data.lines)Object.assign(data,options(data));edit={id:d?.id||"",rev:d?.rev||0,taxOn:!!+data.tax,data:JSON.parse(JSON.stringify(data))};go("editor")}
function extras(d,key,label,line,shared){
 const mode=d[key];
 return `<div><label class="check"><input type="checkbox" data-switch="${key}" ${mode!=="none"?"checked":""}>${label}</label>${mode==="none"?"":pick(key,"نوع", {line,shared,both:"هر دو"},mode)}</div>`
}
function lineForm(l,i){
 const d=edit.data,source=l.source||d.mode,physicalLine=["stock","lot"].includes(source),rd=has(d.discountMode,"line"),rf=has(d.freightMode,"line");
 return `<article class="line" data-num="${i}"><div class="lineTop"><b>ردیف ${fa(i+1)}</b>${edit.data.lines.length>1?btn("remove","حذف ردیف","quiet","close",i):""}</div><div class="grid lines">
 ${["sale","buy"].includes(d.kind)?'<div class="source '+source+'">'+icon(source==="service"?"wrench":physicalLine?"box":"cart")+pick("source","نوع ردیف",{...lineSources,lot:"از انبار · ردیابی‌پذیر"},source)+'</div>':""}
 ${physicalLine?pick("selectSku","انتخاب کالای انبار",{"":"انتخاب / ورود دستی",...Object.fromEntries(data.stock.filter(m=>m.mode===source&&(!itemMeta(m)?.archived||m.qty!=="0"||m.sku===l.sku)).map(m=>[m.sku,m.sku+" · "+m.name+" · "+m.qty+" "+m.unit]))},l.sku):""}
 ${field("name","شرح کالا یا خدمت",l.name,'required maxlength="100"') }${physicalLine?field("sku","کد کالا / سریال",l.sku,"required"):""}
 ${tiny("qty","مقدار",l.qty,"decimal","۱٫۵")}${field("unit","واحد",l.unit,'required maxlength="40"')}
 ${["sale","buy"].includes(d.kind)?tiny("listPrice","قیمت لیست · اختیاری",l.listPrice,"numeric","ثبت نشده"):""}
 ${tiny("price",rd?"فی اولیه":"فی",l.price,"numeric","نامعلوم")}${rd?tiny("off","تخفیف ردیف",l.off):""}${rf?tiny("freight","حمل اختصاصی",l.freight):""}</div><div class="subtotal" id="sum${i}"></div></article>`
}
const choose=(k,t,type,val)=>`<div class="choose">${pick(k,t,{"":type==="party"?"انتخاب طرف‌حساب":"بدون پروژه",...named(type)},val,type==="party"?"required":"")}${btn("inline","افزودن","quiet","plus",type)}</div>`;
function editor(){
 const d=edit.data,c=payment(d.kind),ret=get(d.returnOf),earn=selling(d.kind)&&!d.quote,invoice=c&&d.purpose==="invoice";
 const options=Object.fromEntries(list.filter(x=>!payment(x.kind)&&!x.returnOf&&selling(x.kind)===(d.kind==="in")&&(x.id===d.settle||openAmount(x,list)>0n)).map(x=>[x.id,kinds[x.kind]+" "+x.no+" · "+label(x.party)+" · "+fmt(openAmount(x,list.filter(z=>z.id!==edit.id)))+" ریال"]));
 const linked=get(d.settle);
 const party=ret||invoice||d.replaces||d.exchange?`<div class="both info">${esc(label(ret?.party||linked?.party||d.party))} · ${esc(label(ret?.project||linked?.project||d.project))}</div>`:choose("party","طرف‌حساب","party",d.party)+choose("project","پروژه","project",d.project);
 let items="";
 if(ret)items=`<section class="panel pad"><h2>برگشت از سند ${esc(fa(ret.no))}</h2><p>مبلغ هر ردیف به نسبت مقدار برگشت و سهم هزینه‌های سند اصلی محاسبه می‌شود.</p><div class="grid">${ret.lines.map((l,i)=>tiny("q"+i,l.name?esc(l.name)+" · "+fa(l.qty)+" "+esc(l.unit):"",d.qtys[i],"decimal")).join("")}</div></section>`;
 else if(!c)items=`<section class="panel pad"><div class="lineTop"><h2>اقلام فاکتور</h2><small>قیمت‌ها به ریال</small></div>${d.lines.map(lineForm).join("")}${btn("add","افزودن ردیف","soft","plus")}</section>
 <section class="panel pad"><h2>جمع و هزینه‌ها</h2><div class="grid three">${has(d.discountMode,"shared")?tiny("discount","تخفیف کلی",d.discount):""}${has(d.freightMode,"shared")?tiny("shipping","حمل مشترک",d.shipping):""}<label class="check"><input type="checkbox" name="taxOn" ${edit.taxOn?"checked":""}>مالیات دارد</label>${edit.taxOn?tiny("tax","مالیات",d.tax):""}</div><div id="calc"></div></section>`;
 const correcting=get(edit.id)?.state==="posted";
 return heading(correcting?"اصلاح سند قطعی":(edit.id?"ویرایش پیش‌نویس":"ثبت "+(c||d.quote?"":"فاکتور "))+kindName(d)+(d.service?" · "+pathsService[d.service]:""),close())+`<form id="editor">${c||ret||d.service==="staff"&&d.kind==="wage"?"":`<section class="panel pad grid toggles">${extras(d,"discountMode","تخفیف دارد","ردیفی","کلی")}${extras(d,"freightMode","هزینه حمل دارد","اختصاصی اقلام","مشترک")}</section>`}<section class="panel pad"><div class="grid">
 ${field("no",c?"شماره / پیگیری":"شماره فاکتور",d.no,'required maxlength="100"') }${dt(d.date)}${d.quote?dt(d.until||"","until","اعتبار تا (اختیاری)"):""}
 ${c?pick("purpose","بابت",purposes,d.purpose)+tiny("due","مبلغ ریال",d.due)+cashFields(d):""}
 ${invoice?`<div class="both">${pick("settle","فاکتور باز",{"":"انتخاب فاکتور",...options},d.settle,"required")}</div>`:""}${party}
 ${!ret&&!c?`${d.kind==="buy"?pick("quality","وضعیت قیمت",qualityText,d.quality||"firm"):""}${earn?dt(d.earned,"earned","تاریخ "+reason(d)+" (اختیاری)"):""}`:""}
 ${earn&&d.kind==="sale"&&d.lines?.some(l=>l.source==="service")?dt(d.laborDate||"","laborDate","تأیید خدمات · خالی یعنی در انتظار"):""}
 ${d.service==="self"?tiny("ownerCost","ارزش زمان مالک · اختیاری و داخلی",d.ownerCost,"numeric","بدون اثر بر بدهی"):""}
 ${d.service&&d.kind==="wage"?field("evidence",d.service==="staff"?"شناسه یکتای تخصیص کارکرد · ساعت یا روز × نرخ":"مرجع قرارداد پیمانکار",d.evidence,"required"):""}
 ${d.kind==="wage"?field("stage","مرحله اجرا",d.stage)+(d.service==="staff"?tiny("monthly","حقوق ماهانه اختیاری",d.monthly)+tiny("days","روزهای مبنای واقعی",d.days,"decimal")+pick("payroll","کسر از فیش حقوق",{"":"کارکرد مستقل",...Object.fromEntries(data.all.filter(x=>x.op==="salary"&&!x.voided).map(x=>[x.id,label(x.party)+" · "+x.note]))},d.payroll):""):""}
 ${d.replaces?field("why","علت اصلاح",d.why):""}
 <div class="both">${field("note","یادداشت داخلی",d.note,'maxlength="240"')}</div>
 ${c||ret?"":field("invoiceNote","توضیحات روی فاکتور",d.invoiceNote,'maxlength="240"')}
 </div>${earn&&!ret?`<p>با خالی ماندن تاریخ ${reason(d)}، مبلغ تا ثبت آن وارد درآمد پروژه نمی‌شود.</p>`:""}</section>
 ${d.quote?'<label class="check"><input name="approx" type="checkbox" '+(d.approx?"checked":"")+'>نیازمند بازبینی</label>':""}${items}${correcting&&(ret?stocked(ret):stocked(d))?physical:""}<div class="save"><small>اثر مالی فقط پس از تأیید مالک</small><button class="primary" type="submit">${icon("bill")} ${correcting?"ثبت نسخه اصلاحی":"ذخیره پیش‌نویس"}</button></div></form>`
}
function capture(){
 const f=$("#editor");if(!f)return;
 const d=edit.data,o=new FormData(f);if(d.quote)d.approx=o.has("approx");
 for(const k of ["laborDate","payroll","quality","stage","monthly","days","account","method","checkNo","checkState","maturity","until","invoiceNote","ownerCost","evidence","no","date","note","party","project","mode","earned","why","discount","tax","shipping","purpose","due","settle"])if(o.has(k))d[k]=o.get(k);
 if(d.returnOf)d.qtys=d.qtys.map((x,i)=>o.get("q"+i));
 else if(!payment(d.kind)){
  d.lines=Array.from(f.querySelectorAll(".line"),row=>Object.fromEntries(Array.from(row.querySelectorAll('input,select[name="source"]'),n=>[n.name,n.value])))
 }else if(d.purpose!=="invoice")d.settle=""
}
function recalc(){
 if(!$("#calc"))return;
 capture();const d=edit.data;
 for(const el of document.querySelectorAll(".subtotal"))el.textContent="";
 try{
  const c=price(d);c.lines.forEach((v,i)=>$("#sum"+i).innerHTML=(has(d.discountMode,"line")?"فی خالص　"+rials(unit(v))+"　":"")+"جمع مبلغ　"+rials(base(v)));
  $("#calc").innerHTML=`<div class="tot"><span>مبلغ نهایی</span><strong>${rials(c.due)}</strong></div>`;
 }catch(e){$("#calc").textContent=e.message}
}
function printData(d){
 const p=get(d.party),service=["labor","wage"].includes(d.kind)||d.lines?.every(l=>l.source==="service"),seller=selling(d.kind)||d.kind==="in",cash=payment(d.kind);
 const name=[p.name,p.phone].filter(Boolean).join("   ");
 const mixed=d.lines?.some(l=>l.source==="service")&&d.lines.some(l=>l.source!=="service");
 const title=mixed?(d.quote?"پیش‌فاکتور کالا و خدمات":(d.returnOf?"برگشت · ":"")+"فاکتور کالا و خدمات"):d.quote?"پیش‌فاکتور "+(service?"خدمات":"کالا"):service?(d.returnOf?"برگشت · ":"")+(selling(d.kind)?"فاکتور فروش خدمات":d.service==="staff"?"کارکرد و دستمزد":"فاکتور خرید خدمات"):cash?kindName(d):"فاکتور "+kindName(d)+" کالا";
 return {title,state:state(d),no:d.no,date:d.date,parties:cash?[["طرف‌حساب",name]]:[["فروشنده",seller?"دیا صنعت":name],["خریدار",seller?name:"دیا صنعت"]],project:label(d.project),
 ...cash?{cols:["بابت","جمع مبلغ"],rows:[[purposes[d.purpose],fmt(d.due)]],sums:[["مبلغ نهایی · ریال",fmt(d.due)]],words:words(d.due)}:table(d),note:[d.quote&&d.until?"اعتبار تا "+d.until:"",d.invoiceNote].filter(Boolean).join(" · ")}
}
function paper(d){
 const p=printData(d);
 return `<article class="paper panel pad"><div class="paperTop"><b>دیا صنعت</b><strong class="badge">${p.state}</strong></div><h2>${p.title}</h2><div class="numbers"><b>شماره　<bdi>${esc(p.no)}</bdi></b><b>تاریخ　<bdi>${p.date}</bdi></b></div><div class="facts">${[...p.parties,["پروژه",p.project]].map(([k,v])=>`<span>${k}　${esc(v)}</span>`).join("")}</div><div class="table detailed"><table><thead><tr>${p.cols.map(s=>`<th>${s}</th>`).join("")}</tr></thead><tbody>${p.rows.map((row,index)=>{
 const head=p.sections?.find(g=>g.start===index),end=p.sections?.find(g=>g.end===index);
 return `${head?'<tr><th colspan="'+p.cols.length+'">'+head.label+'</th></tr>':""}<tr>${row.map((s,i)=>`<td data-label="${p.cols[i]}">${esc(s)}</td>`).join("")}</tr>${end?'<tr><th colspan="'+(p.cols.length-1)+'">جمع '+end.label+'</th><td>'+end.subtotal+'</td></tr>':""}`}).join("")}</tbody></table></div><div class="summaries">${p.sums.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join("")}<p>${p.words}</p></div><p>${esc(p.note)}</p></article>`
}
function detail(d,old=false){
 const posted=state(d)==="قطعی",draft=d.state==="draft",c=payment(d.kind);
 let controls="",text="";
 if(!old&&draft&&!converted(d)){
 controls=(d.quote?btn("convert","تبدیل به فاکتور قطعی","primary","ok"):btn("confirm","تأیید و ثبت قطعی","primary","ok"))+btn("edit","ویرایش","soft","edit")+btn("discard","بایگانی","quiet");
 if(d.approx)text="نیازمند بازبینی · پس از ویرایش و کنترل، تیک را بردارید.";else if(d.quote)text="بدون اثر مالی و انباری تا صدور فاکتور قطعی.";
 if(d.due===null&&d.quality!=="unknown")text="قیمت نامعلوم است. برای تأیید، قیمت همه ردیف‌ها لازم است.";
 if(d.replaces)text+=" با تأیید مالک نسخه اصلاحی ثبت و اصل سند در سابقه حفظ می‌شود."
 }
 if(!old&&posted&&!c){
  if(!d.returnOf){
   const rem=openAmount(d,list);text="مانده این فاکتور　"+rials(rem);
   if(rem>0n)controls+=btn("settle",selling(d.kind)?"ثبت دریافت":"ثبت پرداخت","primary","cash");
   if(selling(d.kind)&&!d.earned)controls+=btn("recognize","ثبت "+reason(d),"soft","ok");
   if(d.earned&&d.due!=null)controls+=btn("return","مرجوعی / تعویض","soft");
   if(!stocked(d)&&d.mode==="order"&&!d.exchange&&!list.some(x=>x.returnOf===d.id||x.settle===d.id))controls+=btn("correct","پیش‌نویس اصلاحی","quiet","edit");
   else text+="<p>برای تغییر سند دارای گردش مرتبط، از مرجوعی و در صورت نیاز تعویض استفاده کنید.</p>"
  }else if(!data.all.some(x=>x.exchange===d.id&&x.state!=="discarded"))controls=btn("exchange","صدور فاکتور جایگزین","primary","plus")
 }
 if(!old&&posted)controls+=docActions(d);
 if(d.laborDate!==undefined)text+=" · تأیید خدمات "+(fa(d.laborDate)||"در انتظار");
 if(d.quality&&d.quality!=="firm")text+=" · بها "+qualityText[d.quality];
 if(!old&&!c&&!d.returnOf)controls+=mini("copy","کپی سند");
 const related=old?[]:data.all.filter(x=>x.type==="doc"&&x.id!==d.id&&(x.fromQuote===d.id||d.fromQuote===x.id||[x.settle,x.returnOf,x.exchange,x.replaces,d.settle,d.returnOf,d.exchange,d.replaces].some((v,i)=>v===(i<4?d.id:x.id))));
 return heading(old?"نسخه پیشین":kindName(d)+(d.service?" · "+pathsService[d.service]:""),close())+paper(d)+`<section class="panel pad noprint"><p>رسید ${fa(d.receipt)} · نسخه ${fa(d.rev)}　${pathsService[d.service]||""} ${esc(d.evidence)} ${d.ownerCost?"زمان مالک "+fmt(d.ownerCost)+" ریال":""} ${esc(d.note)} ${esc(d.why)}</p>${text?`<div class="info">${text}</div>`:""}<div class="actions">${controls}${btn("print","چاپ","quiet","print")}${btn("pdf","PDF","quiet","bill")}${old?"":btn("history","سوابق","quiet","log")}</div>${d.review?`<p>بازبینی مستقل　${esc(d.review.reviewer)} · ${esc(d.review.proof)}</p>`:""}</section>${related.length?`<section class="panel pad noprint"><h2>اسناد مرتبط</h2>${related.map(x=>docRow(x)).join("")}</section>`:""}`
}

function profile(x){
 const party=x.type==="party";
 const a=list.filter(d=>party?d.party===x.id:d.project===x.id).sort((a,b)=>a.date.localeCompare(b.date)||a.receipt-b.receipt);
 const p=report(effective(data.all),x.id,year);
 let debit=0n,credit=0n;const uncertain=a.some(x=>x.due==null),estimated=a.some(x=>x.quality==="estimate");
 const items=a.map(d=>{
  if(!party)return docRow(d);
  const v=partyValue(d);if(v==null)return docRow(d);if(v>0n)debit+=v;else credit-=v;
  return item(d.id,kindName(d)+" · "+esc(fa(d.no)),fa(d.date)+" · "+(d.purpose?purposes[d.purpose]:esc(label(d.project))),rials(v),uncertain?"مانده نامعلوم":(estimated?"تقریبی ":"مانده ")+fmt(debit-credit),payment(d.kind)?"cash":"bill")
 }).join("");
 return heading(esc(x.name),close()+(party?btn("changeParty","ویرایش مشخصات","soft","edit"):mini("editProject","ویرایش پروژه"))+mini("hide","بایگانی",x.id),party?roles[x.role]+"　"+esc(x.phone)+"　"+esc(x.note)+"<br><bdi>"+esc(x.id)+"</bdi>":esc(x.ref))+(!party?`<div class="year">${selector()}<small>سال شناسایی</small></div>`:"")+`<div class="stats">${party?uncertain?card("مانده نامشخص",null):card(estimated?"مانده تقریبی":debit>=credit?"طلب ما":"بدهی ما",debit>=credit?debit-credit:credit-debit,"lead")+card("بدهکار",debit)+card("بستانکار",credit):card("سود ثبت‌شده"+qualityLabel(p.quality),p.profit,"lead")+card("درآمد",p.revenue)+card("هزینه تأییدشده",p.cost)}</div>${party?"":costTrace(x.id)+pending(x.id)}${!party&&p.internal?`<p>ارزش زمان مالک　${rials(p.internal)} · سود پس از کسر زمان　${rials(p.adjusted)}</p>`:""}<section class="panel pad"><h2>${party?"گردش حساب":"اسناد پروژه"} · همه سال‌ها</h2><p>${party?"مانده مثبت، طلب ماست. مبلغ منفی، بستانکاری طرف‌حساب است.":"فروش تحویل‌شده و اجرت تأییدشده مبنای درآمد هستند. مالیات و وجوه دریافتی در سود منظور نمی‌شوند."}</p>${items||empty("هنوز گردش قطعی ثبت نشده است.")}</section>`
}
window.addEventListener("beforeprint",()=>{if(view==="doc"||view==="old")nativePrint(printData(doc))});
function draw(){
 $("#a4")?.remove();
 if(view==="archives")frame(archivePage());
 if(view==="stock")frame(stockCard(data.stock.find(x=>x.sku===doc)));
 if(view==="home")frame(dashboard());
 if(view==="editor"){frame(editor());recalc()}
 if(view==="doc"||view==="old")frame(detail(doc,view==="old"));
 if(view==="profile")frame(profile(doc));
 if(view==="history")frame(heading("تاریخچه سند",close())+`<section class="panel">${historyRows.map(({doc:d,action:a},i)=>`<button type="button" class="item" data-act="old" data-id="${i}"><span class="ico">${icon("log")}</span><span class="grow"><b>نسخه ${fa(d.rev)} · ${{draft:"پیش‌نویس",post:"تأیید",convert:"تبدیل پیش‌فاکتور",amend:"اصلاح",allocate:"تخصیص",refund:"استرداد",check:"تغییر وضعیت چک",archive:"بایگانی",void:"ابطال",recognize:"شناسایی درآمد",discard:"بایگانی"}[a]}</b><small>${new Date(d.at).toLocaleString("fa-IR",{timeZone:"Asia/Tehran"})} · ${d.via==="mcp"?"جوجو":"مالک"}</small></span><b>${rials(d.due)}</b></button>`).join("")}</section>`)
}
function modal(title,content,act="",submit="ذخیره"){
 const el=$("#dialog");
 el.innerHTML=`<div class="lineTop"><h2>${title}</h2>${btn("dismiss","بستن","quiet","close")}</div>${act?`<form id="modal" data-cmd="${act}"><div class="stack">${content}<button class="primary" type="submit">${submit}</button></div></form>`:content}`;
 el.showModal()
}
function directory(type,x={},proposal){
 inlineKey=type;
 modal(x.id?"ویرایش مشخصات":type==="party"?"طرف‌حساب جدید":"پروژه جدید",field("name","نام",x.name,'required maxlength="100"')+(type==="party"?pick("role","نوع همکاری",roles,x.role||"both")+field("phone","شماره تماس",x.phone,'type="tel" dir="ltr"')+field("note","توضیحات",x.note):field("ref","شناسه پروژه قبلی (اختیاری)",x.ref))+(proposal?draftActions(proposal)+'<div class="info">ایجاد پرونده با مشخصات بالا · بدون اثر مالی یا انباری</div>':""),type,proposal?"تأیید مالک و ایجاد":"ذخیره")
 if(proposal)$("#modal").dataset.id=proposal.id
}
function confirmation(){
 const d=doc;
 if(d.due===null&&d.quality!=="unknown")throw Error("ابتدا قیمت نامعلوم را کامل کنید.");
 const proof=d.replaces?`<p>علت اصلاح · ${esc(d.why)}</p><input type="hidden" name="ownerCorrection" value="on">`:"";
 const effect=payment(d.kind)?"گردش وجه مستقل":!stocked(d)?"بدون گردش انبار":(selling(d.kind)!==!!d.returnOf?"خروج":"ورود")+" انبار · "+d.lines.filter(l=>modeOf(d,l)!=="order").map(l=>esc(l.sku)+" "+fa(l.qty)+" "+esc(l.unit)).join("، ");
 modal("تأیید نهایی",`<div class="info">${kindName(d)} · ${esc(fa(d.no))}<br>${esc(label(d.party))} · ${esc(label(d.project))}<br>نسخه ${fa(d.rev)} · ${rials(d.due)}</div><p>${effect}</p>${proof}${stocked(d)?'<small>برای کالای مصرف‌شده، خروج انباری دوباره ثبت نکنید.</small>'+field("physicalRef","مرجع یکتای گردش فیزیکی",d.no,"required")+physical:""}`,"post","تأیید مالک و ثبت قطعی")
}
async function run(fn){
 if(busy)return;busy=true;root.setAttribute("aria-busy","true");
 try{await fn()}catch(err){
 const msg=err instanceof SyntaxError?"پاسخ یا فایل معتبر نیست. دوباره بررسی کنید.":err instanceof TypeError||err.name==="TimeoutError"?"پاسخ دریافت نشد. همان درخواست را دوباره بفرستید.":(/[آ-ی]/.test(err.message)?err.message:"عملیات انجام نشد. ورودی را بررسی و دوباره تلاش کنید.");
 if($("#dialog")?.open){const e=$("#dialog .err")||document.createElement("p");e.className="err";e.textContent=msg;$("#dialog").append(e)}else flash(msg,true)
 if(request&&(err instanceof TypeError||err.name==="TimeoutError"||err instanceof SyntaxError)){
  const box=$("#dialog")?.open?$("#dialog"):root.querySelector("main");
  if(box&&!box.querySelector("[data-act=resend]"))box.insertAdjacentHTML("afterbegin",btn("resend","بررسی و تلاش مجدد","primary"))
 }
 }finally{busy=false;root.removeAttribute("aria-busy")}
}
async function save(action,args){
 const body=JSON.stringify({action,args});
 if(!request||request.body!==body)request={body,key:crypto.randomUUID()};
 const pending=operation;
 cacheForms();const res=await api(action,args,request.key);
 await refresh();
 if(operation!==pending){flash("ثبت انجام شد · رسید "+fa(res.record.receipt));return}
 forget();moving=true;trail=[];const d=get(res.record.id);if(d.type==="doc"){year=d.date.slice(0,4);search="";filter="all"}
 if(["void","archive","entry","account","category","item"].includes(action))go();
 else if(d.type==="proposal")go();
 else if(d.type==="move"){home("stock")}else if(d.type==="party"||d.type==="project"){
  if(view==="editor"){moving=false;edit.data[inlineKey]=d.id;draw();cacheForms()}else go("profile",d)
 }else{tab=payment(d.kind)?"cash":"bill";go("doc",d)}
 flash((res.replayed?"قبلاً ثبت شده":"ذخیره شد")+" · رسید "+fa(res.record.receipt))
}
root.addEventListener("submit",e=>{
 e.preventDefault();const f=e.target;
 run(async()=>{
  if(f.id==="editor"){
   capture();
   if(get(edit.id)?.state==="posted"){
    const {physical,...data}=edit.data;
    return save("amend",{id:edit.id,rev:edit.rev,data,physical:f.elements.physical?.checked?"on":undefined})
   }
   await save("draft",{id:edit.id,rev:edit.rev,data:edit.data});return
  }
  const action=f.dataset.cmd,o=Object.fromEntries(new FormData(f));
  if(action==="item"){const m=findStock(doc),x=itemMeta(m);return save(action,{...o,sku:m.sku,archived:!!o.archived,...x?identity(x):{}})}
  if(["account","category","entry","void"].includes(action))return save(action,{...o,...f.dataset.record?identity(get(f.dataset.record)):{}});
  if(action==="allocate")return save(action,{...identity(doc),release:!!o.release,allocations:Object.entries(o).filter(([k,v])=>k.startsWith("alloc_")&&v).map(([k,value])=>({invoice:k.slice(6),value}))});
  if(action==="move"||f.dataset.id)return proposalArgs(f,true);
  if(action==="party"||action==="project")return save(action,view==="profile"?{...o,id:doc.id,rev:doc.rev}:o);


  return save(action,{id:doc.id,rev:doc.rev,...o})
 })
});
root.addEventListener("input",e=>{
 if(e.target.name==="search"){page=0;search=e.target.value;$("#rows").innerHTML=rows()}
 if(e.target.form?.id==="editor"&&e.target.tagName==="INPUT")recalc()
});
root.addEventListener("change",e=>{
 const k=e.target.name;
 if(k==="taxOn"){
  capture();if(!e.target.checked&&+latin(edit.data.tax)&&!confirm("مبلغ مالیات حذف شود؟")){draw();return}
  edit.taxOn=e.target.checked;if(!edit.taxOn)edit.data.tax="0";draw();cacheForms();return
 }
 if(k==="method"){capture();if(edit.data.method!=="check")for(const name of ["checkNo","maturity","checkState"])delete edit.data[name];draw();cacheForms();return}
 if(k==="year"){year=e.target.value;draw();return}
 if(e.target.form?.id!=="editor")return;
 if(k==="source"){
  capture();const l=edit.data.lines[Number(e.target.closest(".line").dataset.num)];delete l.sku;draw();cacheForms();return
 }
 if(k==="selectSku"){
  const m=findStock(e.target.value);if(!m)return;
  capture();const l=edit.data.lines[Number(e.target.closest(".line").dataset.num)];
  Object.assign(l,{name:m.name,unit:m.unit,sku:m.sku});draw();cacheForms();return
 }
 const option=e.target.dataset.switch||k;
 if(["discountMode","freightMode"].includes(option)){
  capture();const d=edit.data,disc=option==="discountMode",l=disc?"off":"freight",g=disc?"discount":"shipping";
  const mode=e.target.dataset.switch?(e.target.checked?(disc?"line":"shared"):"none"):e.target.value;
  const nonzero=v=>v&& !/^0+$/.test(latin(v));
  if((!has(mode,"line")&&d.lines.some(x=>nonzero(x[l]))||!has(mode,"shared")&&nonzero(d[g]))&&!confirm("این تغییر مبالغ واردشده در بخش غیرفعال را از پیش‌نویس حذف می‌کند. ادامه می‌دهید؟")){draw();return}
  if(!has(mode,"line"))for(const x of d.lines)delete x[l];
  if(!has(mode,"shared"))d[g]="0";
  d[option]=mode;draw();cacheForms();return
 }
 if(["mode","purpose","settle"].includes(k)){
  capture();const d=edit.data;
  if(k==="settle"){const x=get(d.settle);d.party=x?.party||"";d.project=x?.project||"";d.due=x?String(openAmount(x,list)):""}
  if(k==="purpose"){d.settle="";d.due=""}
  draw()
 }
});
function raw(d){
 const take=(x,fields)=>Object.fromEntries(fields.split(" ").filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]));
 if(d.returnOf)return take(d,"returnOf no date qtys note");
 if(payment(d.kind))return take(d,"kind party project no date note due purpose settle account method checkState checkNo maturity");
 return {...take(d,"kind party project no date note mode earned laborDate payroll shipping tax discount replaces why exchange service ownerCost stage monthly days quality evidence quote approx until invoiceNote discountMode freightMode"),lines:d.lines.map(l=>take(l,"name unit qty price off freight sku source listPrice"))}
}
root.addEventListener("click",e=>{
 if(e.target.dataset.calendar){calendar(e.target.dataset.calendar);return}
 const b=e.target.closest("button[data-act]");if(!b||busy)return;
 const {act:a,id}=b.dataset,d=doc;
 run(async()=>{
 switch(a){
 case "extra":extraForm(["account","category"].includes(id)?id:"entry",{op:id});break;
 case "editExtra":extraForm(get(id).type,get(id));break;
 case "archives":go("archives");break;
 case "audit":await audit(get(id));break;
 case "editProject":directory("project",d);break;
 case "item":itemForm(findStock(d));break;
 case "void":voidForm(get(id));break;
 case "amend":start(raw(d),d);break;
 case "amendMove":{const x=get(id);stockForm(x.op,null,{id,data:{...x,value:x.price||!incoming(x.op)?"":x.value,qty:x.lengths?"":x.qty}});break}
 case "hide":case "unhide":{
 const x=get(id);
 if(x.type==="item")await save("item",{...identity(x),sku:x.sku,name:x.name,category:x.category,archived:false});
 else await save("archive",{...identity(x),archived:a==="hide"});break}
 case "allocate":linkForm(d);break;
 case "check":modal("وضعیت چک",pick("status","وضعیت",checks,d.checkState),"check");break;
 case "refund":modal("بازپرداخت",tiny("value","مبلغ کل مسترد شده · صفر برای حفظ اعتبار",d.refunded||"0")+acct("account",d.refundAccount),"refund");break;
 case "copy":{const copy=raw(d);for(const k of ["replaces","exchange","earned","laborDate","payroll","why","until","evidence"])delete copy[k];start({...copy,no:autoNo(),date:today()});break}
 case "logout":{cacheForms();const r=await fetch("/logout",{method:"POST",redirect:"manual"});if(r.type==="opaqueredirect"||r.ok)location.replace("/");else throw Error("خروج انجام نشد");break}
 case "book":bookMenu();break;
 case "export":downloadFile(new Blob([JSON.stringify(await api("export"))],{type:"application/json"}),"DIA-F6.json");break;
 case "csv":csv();break;
 case "restore":await api("restore",{file:inspected});await refresh();home("bill");break;
 case "resume":await resume(id);break;
 case "dropForm":localStorage.removeItem(id);draw();break;
 case "calendar":calendar(id);break;
 case "service":if(id==="self")start(fresh("labor",{service:id,lines:[{...blankLine(),unit:"خدمت"}]}));else modal(pathsService[id],btn("serviceSale","فروش خدمات به مشتری","primary","",id)+btn("serviceCost",id==="staff"?"تخصیص دستمزد به پروژه":"خرید خدمات از پیمانکار","soft","",id));break;
 case "serviceSale":start(fresh("labor",{service:id,lines:[{...blankLine(),unit:"خدمت"}]}));break;
 case "serviceCost":start(fresh("wage",{service:id,lines:[{...blankLine(),unit:id==="staff"?"ساعت":"خدمت"}]}));break;
 case "dismiss":cacheForms();$("#dialog").close();$("#dialog").innerHTML="";operation=crypto.randomUUID();break;
 case "nav":home(id);break;
 case "back":
  if(trail.length&&history.state?.level)await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);window.removeEventListener("popstate",done);resolve()};
   const timer=setTimeout(done,1500);
   window.addEventListener("popstate",done,{once:true});history.back()
  });else back();
  break;
 case "refresh":if(view==="editor")capture();await refresh();if(view==="doc"||view==="profile")doc=get(d.id);draw();flash("دفتر به‌روز شد");break;
 case "quotes":modal("پیش‌فاکتور",btn("quote","فروش کالا","soft","","sale")+Object.entries(pathsService).map(([v,n])=>btn("quote","خدمات · "+n,"soft","",v)).join(""));break;
 case "quote":start(id==="sale"?fresh("sale",{quote:true}):fresh("labor",{quote:true,service:id,lines:[{...blankLine(),unit:"خدمت"}]}));break;
 case "convert":conversion(d);break;
 case "new":modal(tab==="bill"?"نوع فاکتور":"نوع گردش",(tab==="bill"?routes():"")+`<div class="grid">${Object.keys(kinds).filter(k=>payment(k)===(tab==="cash")&&!["labor","wage"].includes(k)).map(k=>btn("kind",kinds[k],"soft",tab,k)).join("")}</div>`);break;
 case "kind":if(["labor","wage"].includes(id))modal("نوع اجرا",routes());else start(fresh(id));break;
 case "keep":await proposalArgs($("#modal"),false);break;
 case "proposal":{const x=get(id);if(x.data.record){
 const record=get(x.data.record);go("doc",record);
 if(x.target==="void"){voidForm(record);$("#modal [name=why]").value=x.data.note}
 else linkForm({...record,allocations:x.data.allocations})
 }else if(x.target==="move")stockForm(x.data.op,findStock(x.data.sku),x);else directory(x.target,x.data,x);break}
 case "stockNew":stockForm("receive");break;
 case "card":go("stock",id);break;
 case "move":stockForm(id,data.stock.find(x=>x.sku===doc));break;
 case "page":page=+id;draw();break;
 case "changeParty":directory("party",doc);break;
 case "create":directory(tab==="people"?"party":"project");break;
 case "inline":capture();directory(id);break;
 case "filter":filter=id;draw();break;
 case "add":capture();if(edit.data.lines.length>=40)throw Error("حداکثر ۴۰ ردیف");edit.data.lines.push({...blankLine(),unit:edit.data.service==="staff"&&edit.data.kind==="wage"?"ساعت":edit.data.lines.at(-1).unit});draw();$(".line:last-of-type input").focus();break;
 case "remove":capture();edit.data.lines.splice(Number(id),1);draw();cacheForms();break;
 case "open":{const x=get(id);go(x.type==="doc"?"doc":"profile",x);break}
 case "edit":start(raw(d),d);break;
 case "correct":start({...raw(d),replaces:d.id,why:""});break;
 case "settle":start(fresh(selling(d.kind)?"in":"out",{party:d.party,project:d.project,due:String(openAmount(d,list)),purpose:"invoice",settle:d.id}));break;
 case "recognize":modal(reason(d),dt(today()),"recognize","تأیید شناسایی درآمد");break;
 case "confirm":confirmation();break;
 case "discard":modal("بایگانی پیش‌نویس","<p>سند بدون اثر مالی در سوابق می‌ماند.</p>","discard","تأیید بایگانی");break;
 case "return":start({returnOf:d.id,no:autoNo(),date:today(),qtys:d.lines.map(()=>"")});break;
 case "exchange":start(fresh(d.kind,{service:d.service,mode:d.mode,exchange:d.id,party:d.party,project:d.project}));break;
 case "print":await printInvoice(printData(d));break;
 case "pdf":await download(printData(d));break;
 case "history":historyRows=(await api("history",{id:d.id})).history;go("history",d);break;
 case "old":go("old",historyRows[Number(id)].doc);break;
 case "resend":{const r=JSON.parse(request.body);await save(r.action,r.args);break}
 case "retry":await init();break;
 }
 })
});
async function init(){try{await refresh();draw()}catch{root.innerHTML=`<div class="blank">دریافت دفتر انجام نشد. با حساب مالک وارد شوید.${btn("retry","تلاش مجدد","primary","refresh")}</div>`}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!busy&&view==="home")run(async()=>{await refresh();draw()})});
run(init);


function previewBox(){
 return `<details class="panel pad"><summary>پیش‌نمایش محلی · بدون انتقال</summary><p>خروجی JSON پروژه‌های DIA یا متن دفتر موقت با سه ستون جداشده با تب (نام، تلفن، نقش). تطبیق احتمالی است.</p><input type="file" accept=".json,.txt,.tsv" id="mapping"><div id="mapped"></div></details>`
}
root.addEventListener("change",async e=>{
 if(e.target.id!=="mapping"||!e.target.files.length)return;
 const target=$("#mapped"),file=e.target.files[0];
 try{
  const text=await file.text(),rows=[];
  if(file.name.toLowerCase().endsWith(".json")){
   const b=JSON.parse(text);
   for(const copy of b.copies||[b]){
    const latest=new Map((copy.manifest||copy).events.map(x=>[x.id,x]));
    for(const x of latest.values())if(x.k===1&&!x.removed){
     rows.push(["project",x.data.name,x.id]);
     if(x.data.client)rows.push(["party",x.data.client,x.data.phone||"","مشتری"])
    }
   }
  }else for(const row of text.trim().split(/\r?\n/))rows.push(["party",...row.split("\t")]);
  target.innerHTML=rows.map(([type,n,ref,r])=>{
   const matches=data.all.filter(x=>x.type===type&&(x.name===n||ref&&ref===(x.phone||x.ref)));
   return `<p>${type==="project"?"پروژه":"طرف‌حساب"} · ${esc(n)} · ${esc(ref)} ${esc(r)}<br>${matches.length?matches.map(x=>esc(x.name)+" · "+esc(x.id)).join(" / "):"بدون تطبیق"}</p>`
  }).join("")||"موردی پیدا نشد"
 }catch{target.textContent="ساختار فایل پشتیبانی نمی‌شود"}
})
