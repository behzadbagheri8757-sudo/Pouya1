import {ownerHash} from "./core/owner.mjs";
import {identity} from "./core/access.mjs";
import {serve} from "./app.mjs";
import {Refusal,need,documents,stockCode,openAmount,payment,today} from "./amounts.mjs";
import {write,dashboard,read} from "./ledger.mjs";
const origin="https://dia-sanat-finance.hummingcouch64.chatgpt.site",space="dia-finance-f1",version="V2.0.6-F6";
const headers={"cache-control":"private,no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY"};
const json=(x,status=200)=>Response.json(x,{status,headers});
const object=(properties,required=Object.keys(properties))=>({type:"object",properties,required,additionalProperties:false});
const str=(description="")=>({type:"string",description}),one=(...values)=>({type:"string",enum:values});
const dest={space:one(space)},req={...dest,request_key:str("Unique 10–90 character id, ASCII letters, digits, _ or -. Reuse for identical retry only.")};
const fields={no:str("Invoice number"),date:str("Jalali YYYY/MM/DD"),party:str("Party UUID from catalog"),project:str("Project UUID or empty"),note:str()};
const line=object({name:str(),unit:str(),qty:str("Positive decimal e.g. 1.5"),price:str("Integer unit price IRR. Empty string when unknown, never assume zero"),off:str("Entire row discount IRR"),freight:str("Actual freight for this row IRR"),sku:str("Required for stock / lot")},["name","unit","qty","price"]);
const tool=(name,description,inputSchema,readOnlyHint=false)=>({name,description,inputSchema,annotations:{readOnlyHint,destructiveHint:false,idempotentHint:true,openWorldHint:false}});
const tools=[
 tool("finance_catalog","Private finance desk. List project IDs, party IDs, stock codes and unsettled invoices. Read before drafting.",object(dest),true),
 tool("draft_finance_invoice","Create a financial draft only. sale is goods revenue, buy purchase, labor contract revenue, wage paid work. Use order for project work, stock for homogeneous goods, lot for individually tracked items. Shared shipping excludes actual row freight. Do not invent amounts.",object({...req,...fields,service:one("self","staff","sub"),ownerCost:str("Optional internal owner time cost in IRR only for self labor"),evidence:str("Allocation or contractor reference for staff or sub wage"),kind:one("sale","buy","labor","wage"),mode:one("order","stock","lot"),lines:{type:"array",minItems:1,maxItems:40,items:line},discount:str("Global discount in IRR"),shipping:str("Shared freight in IRR"),tax:str("Tax IRR"),earned:str("Only if delivered or statement approved, Jalali date. Otherwise empty.")},["space","request_key","kind","no","date","party","project","mode","lines"])),
 tool("draft_cash_entry","Prepare a receipt or payment for owner review. Never posts to the ledger.",object({...req,...fields,kind:one("in","out"),purpose:one("invoice","advance","guarantee","other"),due:str("Positive IRR"),settle:str("Invoice ID if purpose invoice. Otherwise empty")},["space","request_key","kind","purpose","due","no","date","party","project"])),
 tool("get_finance_draft","Read a specific document and approval state by draft ID.",object({...dest,id:str()}),true),
 tool("draft_stock_move","Save only a stock proposal. Use catalog SKU and project/source IDs. For new receipts supply name, unit and mode. Use either unit price or documented total IRR. For separate tracked lengths use lengths in metres separated by spaces and price per metre, omit qty. No approval or reviewer fields.",object({...req,op:one("open","receive","use","back","plus","minus"),sku:str(),mode:one("stock","lot"),name:str(),unit:str(),category:str(),qty:str(),price:str(),value:str(),lengths:str(),date:fields.date,no:str(),project:fields.project,source:str("Use movement ID from catalog"),note:str(),approx:{type:"boolean"}},["space","request_key","op","sku","date"])),
 tool("draft_party","Propose a new customer or vendor for owner approval. Check catalog first.",object({...req,name:str(),role:one("client","vendor","both"),phone:str(),note:str(),approx:{type:"boolean"}},["space","request_key","name","role"])),
 tool("draft_project","Propose a new project for owner approval.",object({...req,name:str(),ref:str(),approx:{type:"boolean"}},["space","request_key","name"])),
 tool("draft_quote","Draft only a sales or services quotation. Select party and project from catalog. No financial or stock effect.",object({...req,...fields,kind:one("sale","labor"),service:one("self","staff","sub"),until:str(),lines:{type:"array",items:line,minItems:1,maxItems:40},discount:str(),shipping:str(),tax:str(),invoiceNote:str(),approx:{type:"boolean"}},["space","request_key","no","date","party","project","kind","lines"])),
 tool("revise_own_draft","Edit only an untouched assistant draft. Supply full replacement document or proposal data with its current revision.",object({...req,id:str(),rev:{type:"integer"},data:{type:"object"}})),
 tool("cancel_own_draft","Archive one of your own unapproved drafts. No posted transaction can be changed.",object({...req,id:str(),rev:{type:"integer"}})),
 tool("draft_return","Propose a return, one quantity per original line, use 0 for excluded lines.",object({...req,returnOf:str(),date:fields.date,no:str(),qtys:{type:"array",items:str()}})),
 tool("suggest_change","Propose a void or advance allocation only. No posting. Owner must inspect the linked record.",object({...req,target:one("void","allocate"),record:str(),rev:{type:"integer"},note:str(),allocations:{type:"array",items:object({invoice:str(),value:str()})}},["space","request_key","target","record","rev"])),

];
async function rpc(db,actor,msg){
 const id=msg?.id??null,ok=result=>json({jsonrpc:"2.0",id,result}),bad=(code,message)=>json({jsonrpc:"2.0",id,error:{code,message}});
 if(msg?.jsonrpc!=="2.0"||!(Number.isSafeInteger(id)||typeof id==="string"))return bad(-32600,"Invalid request");
 if(msg.method==="server/discover")return ok({supportedVersions:["2026-07-28"],capabilities:{tools:{}}});
 if(msg.method==="tools/list")return ok({tools});
 if(msg.method!=="tools/call")return bad(-32601,"Not found");
 const answer=(value,isError=false)=>ok({isError,content:[{type:"text",text:JSON.stringify({space,version,...value})}]});
 try{
  const {name,arguments:a}=msg.params||{},t=tools.find(x=>x.name===name);
  need(t&&a?.space===space&&t.inputSchema.required.every(k=>Object.hasOwn(a,k))&&Object.keys(a).every(k=>Object.hasOwn(t.inputSchema.properties,k)),"مقصد یا ابزار معتبر نیست");
  if(name==="finance_catalog"){
   const {all,stock}=await dashboard(db),list=documents(all);
   return answer({availableTools:tools.map(t=>t.name),today:today(),parties:all.filter(d=>d.type==="party").map(({id,name,role})=>({id,name,role})),projects:all.filter(d=>d.type==="project").map(({id,name})=>({id,name})),proposals:all.filter(x=>x.type==="proposal"&&!x.archived).map(({id,target,rev,approx})=>({id,target,rev,approx})),stock:stock.map(({sku,name,unit,mode,qty,category,log})=>({sku,name,unit,mode,qty,category,issues:log.filter(x=>x.op==="use").map(({id,no,qty,project})=>({id,no,qty,project}))})),open:list.filter(d=>!payment(d.kind)&&!d.returnOf&&openAmount(d,list)>0n).map(d=>({id:d.id,no:d.no,party:d.party,project:d.project,kind:d.kind,due:String(openAmount(d,list))}))})
  }
  if(name==="get_finance_draft"){
    const d=(await read(db)).all.find(x=>x.id===a.id&&(x.type==="doc"||x.type==="proposal"||x.origin==="mcp"));need(d,"سند پیدا نشد");
    const {review,reviewed,reviewer,proof,...doc}=d;return answer({doc})
  }
  const {space:ignored,request_key,...data}=a;
  if(["revise_own_draft","cancel_own_draft","suggest_change","draft_return"].includes(name)){
   const action={revise_own_draft:"reviseSuggestion",cancel_own_draft:"dropSuggestion",suggest_change:"suggest",draft_return:"draft"}[name];
   return answer({...await write(db,actor,"mcp",action,request_key,action==="draft"?{data}:data),review:origin+"/"})
  }
  if(["draft_party","draft_project","draft_stock_move"].includes(name)){
   const target=name==="draft_stock_move"?"move":name.slice(6),{approx=false,...fields}=data;
   if(target==="move"){
    need(typeof fields.sku==="string","کد نامعتبر است");
    const m=(await dashboard(db)).stock.find(x=>stockCode(x.sku)===stockCode(fields.sku));
    if(m)for(const k of ["mode","name","unit","category"])fields[k]??=m[k];
    fields.no??="WH-"+request_key
   }
   return answer({...await write(db,actor,"mcp","propose",request_key,{target,data:fields,approx}),review:origin+"/"})
  }
  if(name==="draft_quote")Object.assign(data,{quote:true,mode:"order"});
  need(t.inputSchema.properties.kind.enum.includes(data.kind),"نوع سند نادرست است");
  return answer({...await write(db,actor,"mcp","draft",request_key,{data}),review:origin+"/"})
 }catch(e){return answer({error:e instanceof Refusal?e.message:"خطای موقت"},true)}
}
export default {async fetch(r,env){
const h=r.headers; let user;try{user=await identity(h,ownerHash)}catch(e){return json({error:"فقط مالک"},e.status===401?401:403)}
 return serve(r,env,user,origin,rpc)
}};
