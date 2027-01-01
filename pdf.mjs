// Browser-shaped Persian glyphs keep RTL layout portable across iPhone PDF viewers.
export function encodePDF(images){
 const txt=new TextEncoder(),buf=[],offsets=[0];let len=0;
 function add(s){const raw=typeof s==="string"?txt.encode(s):s;buf.push(raw);len+=raw.byteLength}
 function obj(i,s){offsets[i]=len;add(i+" 0 obj\n"+s+"\n")}
 add("%PDF-1.4\n%\u00ff\u00ff\u00ff\n");
 obj(1,"<< /Type /Catalog /Pages 2 0 R >>\nendobj");
 obj(2,"<< /Type /Pages /Count "+images.length+" /Kids ["+images.map((_,i)=>(i*3+3)+" 0 R").join(" ")+"] >>\nendobj");
 images.forEach((img,i)=>{
  const p=i*3+3,cmd="q 595 0 0 842 0 0 cm /J Do Q\n";
  obj(p,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /J "+(p+1)+" 0 R >> >> /Contents "+(p+2)+" 0 R >>\nendobj");
  obj(p+1,"<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+img.length+" >>\nstream");add(img);add("\nendstream\nendobj\n");
  obj(p+2,"<< /Length "+cmd.length+" >>\nstream\n"+cmd+"endstream\nendobj")
 });
 const xref=len;add("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
 offsets.slice(1).forEach(n=>add(String(n).padStart(10,"0")+" 00000 n \n"));
 add("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
 return new Blob(buf,{type:"application/pdf"})
}
const ink="#16181C",muted="#555F6A",edge="#BCC3CA",soft="#F1F3F5";
const fa=x=>String(x).replace(/[0-9]/g,c=>"۰۱۲۳۴۵۶۷۸۹"[c]);
export function render(p,canvas){
 canvas.width=1190;canvas.height=1684;
 const c=canvas.getContext("2d"),pages=[];
 const widths=p.cols.length===8?[68,259,75,85,138,124,135,166]:p.cols.length===6?[70,370,103,110,183,214]:[836,214];
 const left=70,right=1120,amt=widths.at(-1),end=left+amt-13;
 let y=0;
 function font(sz=22,bold=false,latin=false){
  c.font=(bold?"bold ":"")+sz+"px "+(latin?"Arial, DejaVu Sans, Vazir":"Vazir, Arial, DejaVu Sans")+", sans-serif"
 }
 function text(v,x,base,sz=22,color=ink,bold=false,max=1040,align="right",latin=false){
  font(sz,bold,latin);c.textAlign=align;c.direction=latin?"ltr":"rtl";c.fillStyle=color;c.fillText(String(v),x,base,max)
 }
 function line(x,y,w,h=0,color=edge){c.strokeStyle=color;c.lineWidth=1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y+h);c.stroke()}
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function wrap(v,w,size=22){
  font(size);let s="",out=[];
  for(const word of String(v).split(/(\s+)/)){
   if(!word)continue;
   if(s&&c.measureText(s+word).width>w){out.push(s.trim());s=""}
   if(!s&&!word.trim())continue;
   for(const ch of word){if(ch==="\n"||c.measureText(s+ch).width>w){out.push(s.trim());s=""}if(ch!=="\n")s+=ch}
  }return [...out,s.trim()]
 }
 function top(){
  rect(0,0,1190,1684,"white");rect(1113,73,7,76,"#F2A900");
  text("DIA SANAT",1090,94,24,muted,true,220,"right",true);
  text(p.title,1090,148,38,ink,true,470);
  if(p.state!=="قطعی"){rect(438,111,152,47,soft);text(p.state,514,143,21,muted,false,135,"center")}
  text("شماره فاکتور",368,98,20,muted);text("تاریخ شمسی",368,146,20,muted);
  text(p.no,70,98,24,ink,true,165,"left",true);text(p.date,70,146,24,ink,true,165,"left",true);
  line(left,181,1050,0,ink);y=181;
  if(!pages.length){
   const pairs=p.parties.map(([k,v])=>[k,wrap(v,480,24)]);
   pairs.forEach(([k,ls],i)=>{const x=1110-i*535;text(k,x,229,20,muted);ls.forEach((s,j)=>text(s,x,272+j*36,24,ink,true,480))});
   y=299+36*(Math.max(...pairs.map(v=>v[1].length))-1);
   if(pairs.length>1)line(595,205,0,y-229);
   line(left,y,1050);text("پروژه",1110,y+41,20,muted);text(p.project,1024,y+41,22,ink,false,695);
   text("مبالغ به ریال",left,y+41,20,muted,false,220,"left");y+=72
  }else{y+=47;text("ادامه فاکتور   ·   "+p.project,right,y-14,19,muted,false,770);text("مبالغ به ریال",left,y-14,19,muted,false,210,"left")}
 }
 function footer(){
  line(left,1577,1050);text("دیا صنعت",right,1621,21,muted,true);
  text("صفحه "+fa(pages.length+1),left,1621,20,muted,false,220,"left");
  pages.push(canvas.toDataURL("image/jpeg",.96))
 }
 function row(cells,h,header=false){
  if(header)rect(left,y,1050,h,soft);
  let x=right;line(left,y,1050);
  cells.forEach((ls,i)=>{
   line(x,y,0,h);
   const w=widths[i],mid=y+h/2+8-(ls.length-1)*16;
   ls.forEach((s,j)=>text(s,i===0?x-w/2:x-13,mid+j*32,header?20:22,ink,header||i===cells.length-1,w-22,i===0?"center":"right"));
   x-=w
  });
  line(left,y,0,h);y+=h;line(left,y,1050)
 }
 const header=()=>row(p.cols.map(v=>[v]),60,true);
 const note=p.note?wrap(p.note,898):[];
 const spell=wrap(p.words,531,22);
 const block=p.sums.length*49+spell.length*34+176+note.length*32;
 top();header();
 p.rows.forEach((r,i)=>{
  const cells=r.map((v,k)=>k===1&&p.cols.length>2||k===2&&p.cols.length>2||p.cols.length===2&&k===0?wrap(v,widths[k]-26):[v]);
  const h=Math.max(p.rows.length===1?105:65,Math.max(...cells.map(v=>v.length))*32+24);
  const start=p.sections?.find(g=>g.start===i),finish=p.sections?.find(g=>g.end===i);
  const need=h+(start?45:0)+(finish?48:0);
  if(y+need>1520||i===p.rows.length-1&&y+need+block>1540&&y>470){footer();top();header()}
  if(start){
   rect(left,y,1050,45,soft);text(start.label,right-13,y+30,22,ink,true);y+=45
  }
  row(cells,h);
  if(finish){
   text("جمع "+finish.label,right-13,y+31,21,ink,true);text(finish.subtotal,end,y+31,22,ink,true,amt-22);
   line(left,y,0,48);line(right,y,0,48);line(left+amt,y,0,48);y+=48;line(left,y,1050)
  }
 });
 if(y+block>1540){footer();top()}
 const sy=y;
 p.sums.forEach(([k,n],i)=>{
  const last=i===p.sums.length-1;
  if(last)rect(left,y,535,49,soft);
  text(k,left+520,y+32,last?23:21,last?ink:muted,last,520-amt);
  text(n,end,y+32,last?24:22,ink,last,amt-22);
  y+=49;line(left,y,535,0,last?ink:edge)
 });
 line(left,sy,0,y-sy);line(left+amt,sy,0,y-sy);line(left+535,sy,0,y-sy);
 y+=36;spell.forEach(s=>{text(s,605,y,22,ink,true,531);y+=34});
 if(note.length){text("توضیحات",right,y+10,20,muted);note.forEach(s=>{text(s,982,y+10,22,ink,false,900);y+=32});y+=16}
 y+=28;line(left,y,1050);text("مهر و امضای فروشنده",right,y+40,20,muted);text("امضای خریدار",535,y+40,20,muted);
 footer();canvas.width=1;canvas.height=1;return pages
}
async function sheets(p){await document.fonts.ready;return render(p,document.createElement("canvas"))}
export async function download(p){
 const images=(await sheets(p)).map(url=>Uint8Array.from(atob(url.split(",")[1]),c=>c.charCodeAt(0)));
 const url=URL.createObjectURL(encodePDF(images)),a=document.createElement("a");
 a.href=url;a.download="DIA-"+String(p.no).replace(/[^a-zA-Z0-9۰-۹_-]/g,"_")+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),90000)
}
function mount(pages){
 document.getElementById("a4")?.remove();
 const box=document.createElement("div");box.id="a4";document.body.append(box);
 window.addEventListener("afterprint",()=>box.remove(),{once:true});
 const images=pages.map(src=>{const img=document.createElement("img");img.src=src;box.append(img);return img});
 return {box,images}
}
export function nativePrint(p){
 if(!document.getElementById("a4"))mount(render(p,document.createElement("canvas")))
}
export async function printInvoice(p){
 const {box,images}=mount(await sheets(p));
 try{
  await Promise.all(images.map(img=>img.decode()));
  window.print()
 }catch(e){box.remove();throw e}
}
