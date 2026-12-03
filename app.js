/* PGD Gas Distributors — Invoicing System */
"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const LS_KEY = "pgd_invoice_v2";
const fmt = n => "R " + Number(n||0).toLocaleString("en-ZA",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtShort = n => "R " + Math.round(Number(n||0)).toLocaleString("en-ZA");
const localISO = d => { const z=new Date(d.getTime()-d.getTimezoneOffset()*60000); return z.toISOString().slice(0,10); };
const today = () => localISO(new Date());
const addDays = (iso,n) => { const d=new Date(iso+"T00:00:00"); d.setDate(d.getDate()+n); return localISO(d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- Company defaults (PGD invoice book + pgdgas.co.za) — all editable in Settings ---------- */
const DEFAULT_BANKS=[
  {bank:"First National Bank",type:"Cheque",account:"62667340104",branch:"250611"},
  {bank:"Capitec",type:"Business Acc",account:"1053 2251 64",branch:"450105"}];
/* PGD's standard product list — seeded once into Products, then fully editable/removable. Prices start at 0 (set your own). */
const DEFAULT_PRODUCTS=["9kg LP Gas","12kg LP Gas","14kg LP Gas","19kg LP Gas","19kg Forklift LP Gas","48kg LP Gas SV","48kg LP Gas DV","Empty Cylinders"];
const DEFAULT_SETTINGS = {
  company:"PGD Gas Distributors", tagline:"Fast, Efficient & Reliable",
  address:"30 Houthammers Road\nDevland, Ext 1, 2013",
  contactName:"Edward", phone:"073 138 2268", phone2:"072 615 8799", whatsapp:"27731382268",
  email:"pgas200@yahoo.com", email2:"info@pgdgas.co.za", website:"www.PGDgas.co.za",
  instagram:"@pgd_gasdistributors", vatRate:15, vatNumber:"4590281913", regNumber:"2012/027971/07",
  banks:DEFAULT_BANKS, paymentMethods:["EFT","COD"], invoicePrefix:"PGD-", quotePrefix:"PGD-QT-",
  terms:"Payment due within 7 days. Cylinder exchange subject to compatibility and availability.",
  footer:"PGD Gas Distributors · Safe supply, clear communication and approved use. · pgdgas.co.za",
  nextSeq:1001,
  quoteNext:501
};
/* Values that shipped as defaults before profile v2 — only these get upgraded (user edits are never overwritten). */
const OLD_DEFAULTS={tagline:"Joburg South LPG Supply",address:"Houthamer Rd, Devland, Johannesburg South, Gauteng, South Africa",email:"info@pgdgas.co.za",email2:"pgas200@yahoo.com"};
function seed(){ return {settings:{...DEFAULT_SETTINGS,profileVersion:2}, customers:[], products:[], invoices:[]}; }

/* ---------- State ---------- */
let state;
try{ state = JSON.parse(localStorage.getItem(LS_KEY)) || seed(); }catch(e){ state = seed(); }
/* Keep nextSeq/quoteNext above every existing document number (after load or import). */
function syncSeq(){ let max=0; state.invoices.forEach(i=>{ if(i.kind==="quote") return; const m=String(i.number||"").match(/(\d+)\s*$/); if(m) max=Math.max(max,+m[1]); });
  state.settings.nextSeq=Math.max(+state.settings.nextSeq||1001, max+1); }
function syncQSeq(){ let max=0; state.invoices.forEach(i=>{ if(i.kind!=="quote") return; const m=String(i.number||"").match(/(\d+)\s*$/); if(m) max=Math.max(max,+m[1]); });
  state.settings.quoteNext=Math.max(+state.settings.quoteNext||501, max+1); }
/* Normalise any loaded/imported state: fill new settings, upgrade old defaults, freeze VAT per invoice, seed products once. */
function normalizeState(){
  const raw=state.settings||{};
  const st={...DEFAULT_SETTINGS,...raw};
  if((+raw.profileVersion||1)<2){
    Object.entries(OLD_DEFAULTS).forEach(([k,v])=>{ if(raw[k]===v||!raw[k]) st[k]=DEFAULT_SETTINGS[k]; });
    if(!raw.vatNumber) st.vatNumber=DEFAULT_SETTINGS.vatNumber;
    st.profileVersion=2;
  }
  if(!Array.isArray(raw.banks)){
    const banks=[]; if(raw.bank||raw.account) banks.push({bank:raw.bank||"",type:"",account:raw.account||"",branch:raw.branch||""});
    DEFAULT_BANKS.forEach(b=>{ if(!banks.some(x=>String(x.account).replace(/\s/g,"")===b.account.replace(/\s/g,""))) banks.push(b); });
    st.banks=banks;
  }
  st.banks=st.banks.map(b=>({bank:b.bank||"",type:b.type||"",account:b.account||"",branch:b.branch||""}));
  st.paymentMethods=(Array.isArray(raw.paymentMethods)?raw.paymentMethods:DEFAULT_SETTINGS.paymentMethods).filter(Boolean).map(String);
  delete st.bank; delete st.account; delete st.branch;
  state.settings=st;
  state.customers=Array.isArray(state.customers)?state.customers:[];
  state.products=Array.isArray(state.products)?state.products:[];
  state.invoices=Array.isArray(state.invoices)?state.invoices:[];
  state.invoices.forEach(i=>{ i.items=Array.isArray(i.items)?i.items:[]; i.payments=Array.isArray(i.payments)?i.payments:[];
    i.payments.forEach(p=>{ p.amount=+p.amount||0; p.id=p.id||uid(); });
    if(i.vatRate===""||i.vatRate==null||isNaN(+i.vatRate)) i.vatRate=+st.vatRate;   // old invoices keep the rate they were issued at
    i.payMethods=Array.isArray(i.payMethods)?i.payMethods:[]; i.payDetails=i.payDetails||""; });
  if(!st.productsSeeded){
    DEFAULT_PRODUCTS.forEach(n=>{ if(!state.products.some(p=>String(p.name).toLowerCase()===n.toLowerCase()))
      state.products.push({id:uid(),name:n,sku:"",price:0,vat:true,cat:n==="Empty Cylinders"?"Cylinders":"LP Gas"}); });
    st.productsSeeded=true;
  }
  syncSeq();
}
normalizeState();
function save(){ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
const custById = id => state.customers.find(c=>c.id===id);
const prodById = id => state.products.find(p=>p.id===id);

/* ---------- Helpers ---------- */
const vatOf=inv=>{ const v=inv&&inv.vatRate; return (v===""||v==null||isNaN(+v))?+state.settings.vatRate:+v; };
const phones=s=>[s.phone,s.phone2].filter(Boolean).join(" / ");
const contactLine=s=>phones(s)?`${s.contactName?s.contactName+": ":"Tel: "}${phones(s)}`:"";
const bankText=s=>(s.banks||[]).filter(b=>b.bank||b.account).map(b=>`${b.bank}${b.type?` (${b.type})`:""} · Acc: ${b.account}${b.branch?` · Branch: ${b.branch}`:""}`).join("\n");
const fmtDate=iso=>{ if(!iso) return ""; const [y,m,d]=String(iso).split("-"); return d?`${d}/${m}/${y}`:iso; };
const pfx=()=>state.settings.invoicePrefix??"PGD-";
const pfxQ=()=>state.settings.quotePrefix??"PGD-QT-";
const docLabel=i=>i&&i.kind==="quote"?"Quotation":"Invoice";

/* ---------- Invoice math ---------- */
function calc(inv){
  const rate = vatOf(inv)/100;
  let sub=0, vat=0;
  inv.items.forEach(it=>{ const line=(+it.qty||0)*(+it.price||0); sub+=line; if(it.vat) vat+=line*rate; });
  const disc = +inv.discount||0;
  const total = Math.max(0, sub + vat - disc);
  const paid = (inv.payments||[]).reduce((s,p)=>s+(+p.amount||0),0);
  const balance = Math.max(0, total - paid);
  return {sub, vat, disc, total, paid, balance};
}
function statusOf(inv){
  const {balance} = calc(inv);
  if(inv.status==="draft") return "draft";
  if(balance<=0.005) return "paid";
  if(inv.due < today()) return "overdue";
  if((inv.payments||[]).length) return "partial";
  return "sent";
}
/* Keep stored status consistent with the money: fully paid -> paid, unpaid "paid" -> sent. */
function normalizeStatus(inv){
  if(inv.status==="draft") return;
  const {balance} = calc(inv);
  if(balance<=0.005) inv.status="paid";
  else if(inv.status==="paid") inv.status="sent";
}
function peekNumber(kind){ if(kind==="quote"){ syncQSeq(); return pfxQ() + state.settings.quoteNext; } syncSeq(); return pfx() + state.settings.nextSeq; }
function nextNumber(kind){ const n=peekNumber(kind); if(kind==="quote") state.settings.quoteNext++; else state.settings.nextSeq++; return n; }
/* Validate + write one invoice to state and storage. Returns false (with toast) if invalid. */
function persistInvoice(inv){
  if(!inv.customerId || !custById(inv.customerId)){ toast("Select a customer — use + Customer to add one."); return false; }
  inv.items=inv.items.filter(i=>i.name.trim()||i.price);
  if(!inv.items.length){ inv.items=[{productId:"",name:"",qty:1,price:0,vat:true}]; toast("Add at least one line item with a description."); return false; }
  if(inv.items.some(i=>!i.name.trim())){ toast("Every line item needs a description."); return false; }
  if(!inv.date){ toast("Set an issue date."); return false; }
  if(!inv.due) inv.due=inv.date;
  const clash=state.invoices.find(i=>i.id!==inv.id && i.number===inv.number);
  if(clash){ inv.number=nextNumber(inv.kind); toast("Number already used — reassigned to "+inv.number); }
  else if(inv.number===peekNumber(inv.kind)){ if(inv.kind==="quote") state.settings.quoteNext++; else state.settings.nextSeq++; }
  syncSeq(); normalizeStatus(inv); if(inv.status==="paid") inv.nextFollowUp="";
  const ix=state.invoices.findIndex(i=>i.id===inv.id);
  const copy=JSON.parse(JSON.stringify(inv));
  if(ix>=0) state.invoices[ix]=copy; else state.invoices.push(copy);
  save(); return true;
}

/* ---------- Toast ---------- */
let toastT;
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove("show"),2600); }

/* ---------- Router ---------- */
let view="dashboard", editingId=null;
const FILTER0={q:"",status:"all",from:"",to:"",customer:"",product:""};
let filter={...FILTER0}, payFilter={month:""}, selected=new Set();
/* Jump to the invoice list with a preset filter (used by charts, lists, bell). */
function showInvoices(f){ filter={...FILTER0,...f}; selected.clear(); go("invoices"); }
function showPayments(month){ payFilter={month:month||""}; go("payments"); }
const TITLES={dashboard:["Dashboard","Overview of sales, payments and outstanding invoices."],
  invoices:["Invoices","Create, send, track and export PGD Gas invoices."],
  customers:["Customers","Homes, restaurants, caterers and local trade."],
  products:["Services & Products","LPG cylinders, exchanges, delivery and accessories."],
  payments:["Payments","All payments received across invoices."],
  reports:["Reports","Revenue, outstanding balances and customer insights."],
  settings:["Settings & Backup","Company profile, VAT, terms and data import/export."]};
function go(v){ view=v; $$(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
  $("#view-title").textContent=TITLES[v][0]; $("#view-sub").textContent=TITLES[v][1];
  closeSidebar(); render(); window.scrollTo({top:0}); }
$$(".nav-btn").forEach(b=>b.onclick=()=>go(b.dataset.view));
function closeSidebar(){ $("#sidebar").classList.remove("open"); $("#sidebar-scrim").classList.add("hidden"); }
$("#menu-btn").onclick=()=>{ $("#sidebar").classList.toggle("open"); $("#sidebar-scrim").classList.toggle("hidden"); };
$("#sidebar-scrim").onclick=closeSidebar;
$("#new-invoice-btn").onclick=()=>openInvoice();
$("#new-invoice-btn-2").onclick=()=>openInvoice();
$("#global-search").addEventListener("keydown",e=>{ if(e.key==="Enter") showInvoices({q:e.target.value}); });
$("#bell-btn").onclick=()=>showInvoices({status:"followup"});

/* ---------- Dashboard ---------- */
function renderDashboard(){
  const invs=state.invoices.filter(i=>i.kind!=="quote");
  const totalInvoiced=invs.reduce((s,i)=>s+calc(i).total,0);
  const collected=invs.reduce((s,i)=>s+calc(i).paid,0);
  const overdueVal=invs.filter(i=>statusOf(i)==="overdue").reduce((s,i)=>s+calc(i).balance,0);
  const dueVal=invs.filter(i=>["sent","partial"].includes(statusOf(i))).reduce((s,i)=>s+calc(i).balance,0);
  const hasData=invs.length>0;

  /* Donut segments — shares of invoiced value, always sum to 100% */
  const pct = v => totalInvoiced>0 ? Math.max(0, v/totalInvoiced*100) : 0;
  const draftVal = Math.max(0, totalInvoiced - collected - dueVal - overdueVal);
  const segs=[
    {label:"Paid", color:"#4ed3a5", pct:pct(collected), val:collected, go:"paid"},
    {label:"Due Date", color:"#f6a042", pct:pct(dueVal), val:dueVal, go:"due"},
    {label:"Overdue", color:"#eb596e", pct:pct(overdueVal), val:overdueVal, go:"overdue"},
    {label:"Invoiced", color:"#4585eb", pct:pct(draftVal), val:draftVal, go:"draft"}
  ];
  const donut = donutSVG(segs);

  /* Payments bar chart — last 6 months collected */
  const months=[]; const now=new Date();
  for(let k=5;k>=0;k--){ const d=new Date(now.getFullYear(),now.getMonth()-k,1); months.push({key:localISO(d).slice(0,7), label:d.toLocaleDateString("en-ZA",{month:"short"})}); }
  /* Bucket by the date money came in (payment date), not the invoice date. */
  const vals=months.map(m=>invs.reduce((s,i)=>s+(i.payments||[]).filter(p=>String(p.date).slice(0,7)===m.key).reduce((a,p)=>a+(+p.amount||0),0),0));
  const maxV=Math.max(...vals,1);
  const step = maxV>=1000 ? 1000 : maxV>=100 ? 100 : 10;
  const yTicks=[1,.75,.5,.25,0].map(f=>Math.round(maxV*f/step)*step);

  /* Top paying customers */
  const byCust={};
  invs.forEach(i=>{ const c=custById(i.customerId); if(!c) return; byCust[c.id]=byCust[c.id]||{id:c.id,name:c.name,paid:0}; byCust[c.id].paid+=calc(i).paid; });
  const topCust=Object.values(byCust).filter(c=>c.paid>0).sort((a,b)=>b.paid-a.paid).slice(0,5);

  /* Top selling products */
  const byProd={};
  invs.forEach(i=>i.items.forEach(it=>{ if(!it.name) return; byProd[it.name]=byProd[it.name]||{name:it.name,price:it.price,rev:0,qty:0}; byProd[it.name].rev+=(+it.qty||0)*(+it.price||0); byProd[it.name].qty+=+it.qty||0; }));
  const topProd=Object.values(byProd).sort((a,b)=>b.rev-a.rev).slice(0,5);

  /* Activity timeline */
  const events=[];
  invs.forEach(inv=>{ const t=calc(inv);
    events.push({date:inv.date,type:"generated",inv,amount:t.total});
    if(inv.status!=="draft") events.push({date:inv.date,type:"sent",inv,amount:t.total});
    (inv.payments||[]).forEach(p=>events.push({date:p.date,type:"paid",inv,amount:p.amount}));
  });
  events.sort((a,b)=>b.date.localeCompare(a.date));
  const act=events.slice(0,6);

  const emptyCTA = `<div class="dash-card px-[24px] py-[26px] mb-[20px] flex flex-wrap items-center gap-4">
    <div class="flex-1 min-w-[220px]">
      <div class="text-[16px] font-semibold text-[#3b4859]">Welcome to PGD Gas Invoicing</div>
      <div class="text-[13px] text-[#7b889b] mt-[2px]">Your system is empty and ready. Add your products and customers, then create your first invoice.</div>
    </div>
    <button class="btn btn-red" onclick="openInvoice()">+ Create Invoice</button>
    <button class="btn btn-outline" onclick="go('products')">Add Products</button>
    <button class="btn btn-outline" onclick="go('customers')">Add Customers</button>
  </div>`;

  $("#view").innerHTML=`
  ${hasData?"":emptyCTA}
  <div class="grid grid-cols-1 xl:grid-cols-12 gap-[20px] items-stretch">
    <div class="xl:col-span-8 flex flex-col gap-[20px]">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-[20px]">
        <section class="dash-card px-[24px] pt-[22px] pb-[22px] flex flex-col justify-between min-h-[346px]">
          <div class="flex items-center justify-between">
            <h2 class="text-[17px] font-medium text-[#3b4859]">Invoices</h2>
            <span class="text-[12px] font-medium text-[#5a687c]">All time</span>
          </div>
          <div class="relative flex items-center justify-center my-[14px]">
            ${donut}
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none" id="donut-center">
              <span class="text-[20px] font-semibold text-[#3b4859] tracking-[-0.01em] leading-tight">${fmtShort(totalInvoiced)}</span>
              <span class="text-[13px] text-[#99a7ba] mt-[3px]">invoiced</span>
              <span class="text-[11px] text-[#4c84e8] mt-[4px] pointer-events-auto cursor-pointer" data-go="all">View all →</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-[4px] px-[2px]">
            ${segs.map(s=>`<button class="legend-btn flex items-center gap-[7px]" data-go="${s.go}" title="${s.label}: ${fmt(s.val)} (${Math.round(s.pct)}%) — click to view"><span class="w-[11px] h-[11px] rounded-[3px] inline-block shrink-0" style="background:${s.color}"></span><span class="text-[11.5px] font-medium text-[#5a687c]">${s.label}</span></button>`).join("")}
          </div>
        </section>

        <section class="dash-card px-[24px] pt-[22px] pb-[22px] flex flex-col justify-between min-h-[346px]">
          <div class="flex items-center justify-between mb-[14px]">
            <h2 class="text-[17px] font-medium text-[#3b4859]">Payments</h2>
            <span class="text-[12px] font-medium text-[#5a687c]">Last 6 Months</span>
          </div>
          <div class="flex-1 flex flex-col justify-end pt-[8px]">
            <div class="relative h-[206px] w-full flex">
              <div class="w-[44px] h-full flex flex-col justify-between text-right pr-[10px] text-[11px] font-medium text-[#7b889b] select-none leading-none">
                ${yTicks.map(t=>`<span>${t>=1000?Math.round(t/1000)+"K":t}</span>`).join("")}
              </div>
              <div class="relative flex-1 h-full">
                <div class="absolute inset-0 flex flex-col justify-between pointer-events-none">
                  <div class="w-full border-t border-[#eef2f8]"></div><div class="w-full border-t border-[#eef2f8]"></div><div class="w-full border-t border-[#eef2f8]"></div><div class="w-full border-t border-[#eef2f8]"></div><div class="w-full border-t border-[#eef2f8]"></div>
                </div>
                <div class="relative z-10 h-full grid grid-cols-6 items-end px-[6px]">
                  ${vals.map((v,i)=>`<button class="bar-col flex justify-center h-full items-end" data-month="${months[i].key}" title="${months[i].label}: ${fmt(v)} collected — click to view payments"><div class="bar w-[16px] bg-[#52d6a6] rounded-t-[6px]" style="height:${Math.max(2,v/maxV*100)}%"><span class="bar-tip">${fmtShort(v)}</span></div></button>`).join("")}
                </div>
              </div>
            </div>
            <div class="flex mt-[12px]">
              <div class="w-[44px] shrink-0"></div>
              <div class="flex-1 grid grid-cols-6 px-[6px] text-center text-[11.5px] font-medium text-[#5a687c]">${months.map(m=>`<button class="hover:text-[#4c84e8]" data-month="${m.key}">${m.label}</button>`).join("")}</div>
            </div>
          </div>
        </section>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-[20px]">
        <section class="dash-card px-[24px] pt-[22px] pb-[18px] flex flex-col justify-between">
          <h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Top Paying Customers</h2>
          ${topCust.length?`<div class="divide-y divide-[#f0f3f8]">${topCust.map((c,i)=>`
            <div class="py-[13.5px] flex items-center justify-between text-[12.5px] click-row" data-custgo="${c.id}" title="View invoices for ${esc(c.name)}">
              <div class="flex items-center gap-[18px] min-w-0"><span class="w-[12px] text-[#6c7a8e] font-medium shrink-0">${i+1}</span><span class="text-[#4c84e8] font-medium truncate">${esc(c.name)}</span></div>
              <span class="text-[#3b4859] font-medium tabular-nums ml-3 shrink-0">${fmt(c.paid)}</span>
            </div>`).join("")}</div>`:`<div class="empty">No payments yet.</div>`}
        </section>

        <section class="dash-card px-[24px] pt-[22px] pb-[18px] flex flex-col justify-between">
          <h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Top Selling Services/Products</h2>
          ${topProd.length?`<div class="divide-y divide-[#f0f3f8]">${topProd.map((p,i)=>`
            <div class="py-[13.5px] flex items-center justify-between text-[12.5px] gap-2 click-row" data-prodgo="${esc(p.name)}" title="View invoices containing ${esc(p.name)}">
              <div class="flex items-center gap-[16px] min-w-0 flex-1"><span class="w-[12px] text-[#6c7a8e] font-medium shrink-0">${i+1}</span><span class="text-[#4c84e8] font-medium truncate">${esc(p.name)}</span></div>
              <div class="flex items-center gap-[22px] shrink-0">
                <span class="text-[#5a687c] tabular-nums">${fmt(p.price)}</span>
                <span class="text-[#3b4859] font-medium tabular-nums w-[76px] text-right">${fmt(p.rev)}</span>
              </div>
            </div>`).join("")}</div>`:`<div class="empty">No sales yet.</div>`}
        </section>
      </div>
    </div>

    <section class="xl:col-span-4 dash-card px-[22px] pt-[22px] pb-[22px] flex flex-col">
      <h2 class="text-[17px] font-medium text-[#3b4859] mb-[18px]">Activity</h2>
      ${act.length?`<div class="relative flex-1 flex flex-col justify-between gap-[14px]">
        <div class="absolute top-[14px] bottom-[28px] left-[79px] w-[1.5px] bg-[#e5eaf2] pointer-events-none"></div>
        ${act.map(e=>activityItem(e)).join("")}
      </div>`:`<div class="empty">Invoice activity will appear here.</div>`}
    </section>
  </div>`;
  $$("#view [data-go]").forEach(b=>b.onclick=()=>showInvoices({status:b.dataset.go}));
  $$("#view [data-month]").forEach(b=>b.onclick=()=>showPayments(b.dataset.month));
  $$("#view [data-custgo]").forEach(b=>b.onclick=()=>showInvoices({customer:b.dataset.custgo}));
  $$("#view [data-prodgo]").forEach(b=>b.onclick=()=>showInvoices({product:b.dataset.prodgo}));
  $$("#view [data-actinv]").forEach(b=>b.onclick=()=>openInvoice(b.dataset.actinv));
  /* Donut hover: show segment value in the centre. */
  const center=$("#donut-center"), centerHTML=center?center.innerHTML:"";
  $$("#view .donut-seg").forEach(el=>{ const sg=segs[+el.dataset.i];
    el.onmouseenter=()=>{ center.innerHTML=`<span class="text-[18px] font-semibold" style="color:${sg.color}">${fmtShort(sg.val)}</span><span class="text-[12.5px] text-[#5a687c] mt-[3px]">${sg.label} · ${Math.round(sg.pct)}%</span><span class="text-[11px] text-[#4c84e8] mt-[4px]">Click to view</span>`; };
    el.onmouseleave=()=>{ center.innerHTML=centerHTML; $$("#view #donut-center [data-go]").forEach(b=>b.onclick=()=>showInvoices({status:"all"})); };
    el.onclick=()=>showInvoices({status:sg.go}); });
  updateBell();
}
function donutSVG(segs){
  const r=78, C=2*Math.PI*r; let off=0;
  const circles=segs.map((s,i)=>({...s,i})).filter(s=>s.pct>0.5).map(s=>{ const len=s.pct/100*C; const el=`<circle class="donut-seg" data-i="${s.i}" cx="100" cy="100" r="${r}" fill="none" stroke="${s.color}" stroke-width="16" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${s.label}: ${fmt(s.val)} (${Math.round(s.pct)}%)</title></circle>`; off+=len; return el; }).join("");
  return `<svg class="w-[196px] h-[196px] donut-shadow" viewBox="0 0 200 200"><g transform="rotate(-90 100 100)">${circles||`<circle cx="100" cy="100" r="${r}" fill="none" stroke="#eef2f8" stroke-width="16"/>`}</g></svg>`;
}
function activityItem(e){
  const icons={sent:`<svg class="w-[13px] h-[13px] text-[#4585eb]" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`,
    paid:`<svg class="w-[13px] h-[13px] text-[#4ed3a5]" viewBox="0 0 24 24" fill="currentColor"><path d="M13 4h-2v8H7l5 5 5-5h-4V4zm-7 15v2h12v-2H6z"/></svg>`,
    generated:`<svg class="w-[13px] h-[13px] text-[#f6a042]" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>`};
  const titles={sent:"Invoice Sent",paid:"Payment Received",generated:"Invoice Generated"};
  const d=new Date(e.date+"T00:00:00");
  const dateStr=d.toLocaleDateString("en-GB",{day:"2-digit",month:"2-digit",year:"numeric"});
  const c=custById(e.inv.customerId);
  return `<div class="relative flex items-start gap-[11px]">
    <div class="w-[54px] shrink-0 text-right pt-[2px] leading-tight">
      <div class="text-[11px] font-medium text-[#6c7a8e] mt-[1px]">${dateStr}</div>
    </div>
    <div class="relative z-10 w-[28px] h-[28px] rounded-full bg-white border border-[#e6ecf5] flex items-center justify-center shrink-0">${icons[e.type]}</div>
    <div class="flex-1 min-w-0 border border-[#e6ecf5] rounded-[5px] px-[13px] py-[9px] bg-white click-row" data-actinv="${e.inv.id}" title="Open invoice ${esc(e.inv.number)}">
      <div class="text-[12.5px] font-semibold text-[#3b4859] leading-snug">${titles[e.type]}</div>
      <p class="text-[11px] text-[#6c7a8e] leading-[1.45] mt-[2px] break-words">
        Invoice <span class="text-[#4585eb] font-medium">${esc(e.inv.number)}</span> of <strong class="font-semibold text-[#3b4859]">${fmt(e.amount)}</strong>${c?` for ${esc(c.name)}`:""}${e.type==="paid"?" has been paid and added to your account.":e.type==="sent"?" has been sent to the customer.":" has been generated and is ready to be sent."}
      </p>
    </div>
  </div>`;
}
function updateBell(){
  const n=state.invoices.filter(needsFollowUp).length;
  const b=$("#bell-badge"); b.textContent=n; b.classList.toggle("show",n>0); b.classList.toggle("hidden",n===0);
}

/* ---------- Invoices list ---------- */
/* Status groups used by filter tabs, charts and bulk actions. */
const STATUS_TABS=[
  {id:"all",label:"All"},
  {id:"outstanding",label:"Not paid"},
  {id:"overdue",label:"Overdue"},
  {id:"due",label:"Due (not late)"},
  {id:"partial",label:"Part paid"},
  {id:"followup",label:"Follow-up due"},
  {id:"paid",label:"Paid"},
  {id:"draft",label:"Draft"}];
const daysLate=inv=>{ const d=Math.floor((new Date(today()+"T00:00:00")-new Date(inv.due+"T00:00:00"))/864e5); return d>0?d:0; };
const lastFollowUp=inv=>(inv.followUps||[]).slice(-1)[0];
function needsFollowUp(inv){ const st=statusOf(inv); if(!["sent","partial","overdue"].includes(st)) return false;
  if(inv.nextFollowUp) return inv.nextFollowUp<=today();
  return st==="overdue"; }
function matchStatus(inv,f){ const st=statusOf(inv);
  switch(f){ case "all": return true;
    case "outstanding": return ["sent","partial","overdue"].includes(st);
    case "due": return ["sent","partial"].includes(st);
    case "followup": return needsFollowUp(inv);
    default: return st===f; } }
function filteredInvoices(f=filter){
  let list=[...state.invoices].sort((a,b)=>b.date.localeCompare(a.date)||b.number.localeCompare(a.number));
  if(f.customer) list=list.filter(i=>i.customerId===f.customer);
  if(f.product) list=list.filter(i=>i.items.some(it=>it.name===f.product));
  if(f.from) list=list.filter(i=>i.date>=f.from);
  if(f.to) list=list.filter(i=>i.date<=f.to);
  if(f.q){ const q=f.q.toLowerCase(); list=list.filter(i=>i.number.toLowerCase().includes(q)||((custById(i.customerId)||{}).name||"").toLowerCase().includes(q)); }
  return list;
}
function renderInvoices(){
  const base=filteredInvoices();
  const list=base.filter(i=>matchStatus(i,filter.status));
  [...selected].forEach(id=>{ if(!list.some(i=>i.id===id)) selected.delete(id); });
  const tabs=STATUS_TABS.map(t=>{ const l=base.filter(i=>matchStatus(i,t.id)); const amt=l.filter(i=>i.kind!=="quote").reduce((s,i)=>s+(t.id==="paid"||t.id==="all"||t.id==="draft"?calc(i).total:calc(i).balance),0);
    return {...t,n:l.length,amt}; });
  const chips=[];
  if(filter.customer){ const c=custById(filter.customer); chips.push(["customer","Customer: "+(c?c.name:"?")]); }
  if(filter.product) chips.push(["product","Item: "+filter.product]);
  if(filter.q) chips.push(["q","Search: "+filter.q]);
  if(filter.from||filter.to) chips.push(["dates","Dates: "+(filter.from||"…")+" → "+(filter.to||"…")]);
  const tot=list.filter(i=>i.kind!=="quote").reduce((a,i)=>{ const t=calc(i); a.total+=t.total; a.paid+=t.paid; a.bal+=t.balance; return a; },{total:0,paid:0,bal:0});
  const allSel=list.length>0 && list.every(i=>selected.has(i.id));
  $("#view").innerHTML=`
  <div class="status-tabs mb-[14px]">${tabs.map(t=>`<button class="stab ${filter.status===t.id?"active":""} stab-${t.id}" data-tab="${t.id}">
     <span class="stab-label">${t.label}</span><span class="stab-n">${t.n}</span>${t.id!=="all"&&t.id!=="draft"?`<span class="stab-amt">${fmtShort(t.amt)}</span>`:""}</button>`).join("")}</div>
  <div class="flex flex-wrap gap-3 mb-[12px] items-center">
    <input class="field flex-1 min-w-[180px]" id="f-q" placeholder="Search invoice # or customer…" value="${esc(filter.q)}">
    <select class="field w-auto" id="f-cust"><option value="">All customers</option>${state.customers.map(c=>`<option value="${c.id}" ${filter.customer===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select>
    <input type="date" class="field w-auto" id="f-from" value="${filter.from}" title="Issued from">
    <input type="date" class="field w-auto" id="f-to" value="${filter.to}" title="Issued to">
    <button class="btn btn-red" id="f-new">+ New Invoice</button>
    <button class="btn btn-outline" id="f-csv">Export CSV</button>
  </div>
  ${chips.length?`<div class="flex flex-wrap gap-2 mb-[12px]">${chips.map(([k,l])=>`<span class="chip">${esc(l)}<button data-chip="${k}" title="Remove filter">✕</button></span>`).join("")}<button class="btn-ghost" id="f-clear">Clear all filters</button></div>`:""}
  <div id="bulk-bar" class="bulk-bar ${selected.size?"":"hidden"}">
    <strong><span id="bulk-n">${selected.size}</span> selected</strong>
    <button class="btn btn-sm btn-outline" data-bulk="sent">Mark sent</button>
    <button class="btn btn-sm btn-outline" data-bulk="paid">Mark paid</button>
    <button class="btn btn-sm btn-outline" data-bulk="draft">Mark draft</button>
    <button class="btn btn-sm btn-outline" data-bulk="followup">Log follow-up</button>
    <button class="btn btn-sm btn-outline" data-bulk="export">Export</button>
    <button class="btn btn-sm btn-outline" style="color:#eb596e" data-bulk="delete">Delete</button>
    <button class="btn-ghost ml-auto" data-bulk="none">Clear selection</button>
  </div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto">
  ${list.length? `<table class="tbl"><thead><tr><th style="width:28px"><input type="checkbox" id="sel-all" ${allSel?"checked":""} title="Select all"></th><th>Invoice</th><th>Customer</th><th>Issued</th><th>Due</th><th class="num-r">Total</th><th class="num-r">Balance</th><th>Status</th><th>Follow-up</th><th></th></tr></thead><tbody>
  ${list.map(i=>{const c=custById(i.customerId);const t=calc(i);const st=statusOf(i);const late=daysLate(i);const lf=lastFollowUp(i);const owing=["sent","partial","overdue"].includes(st);
    return `<tr class="${selected.has(i.id)?"row-sel":""}">
    <td><input type="checkbox" class="sel" data-id="${i.id}" ${selected.has(i.id)?"checked":""}></td>
    <td><button class="btn-ghost p-0 font-semibold" data-open="${i.id}">${esc(i.number)}${i.kind==="quote"?' <span class="quote-tag">QUOTE</span>':""}</button></td>
    <td>${c?`<button class="btn-ghost p-0 text-left" data-cust="${c.id}" title="Show all invoices for this customer">${esc(c.name)}</button>`:"—"}<div class="text-[12px] text-[#7b889b]">${esc(c?c.area||"":"")}</div></td>
    <td>${i.date}</td><td>${i.due}${owing&&late?`<div class="text-[11.5px] text-[#eb596e] font-semibold">${late} day${late>1?"s":""} late</div>`:""}</td>
    <td class="num-r">${fmt(t.total)}</td><td class="num-r"><strong>${fmt(t.balance)}</strong>${t.paid>0&&t.balance>0?`<div class="text-[11.5px] text-[#7b889b]">paid ${fmt(t.paid)}</div>`:""}</td>
    <td><select class="status-sel pill ${st}" data-status="${i.id}" title="Change status">
      <option value="draft" ${st==="draft"?"selected":""}>Draft</option>
      <option value="sent" ${st==="sent"?"selected":""}>Sent</option>
      ${st==="partial"?'<option value="partial" selected>Part paid</option>':""}
      ${st==="overdue"?'<option value="overdue" selected>Overdue</option>':""}
      <option value="paid" ${st==="paid"?"selected":""}>Paid</option>
      ${owing?'<option value="__pay">Record payment…</option>':""}</select></td>
    <td class="text-[12px]">${lf?`<div class="text-[#3b4859]">${esc(lf.method)} · ${lf.date}</div>`:owing?'<div class="text-[#99a7ba]">Not contacted</div>':""}
      ${owing&&i.nextFollowUp?`<div class="${i.nextFollowUp<=today()?"text-[#eb596e] font-semibold":"text-[#7b889b]"}">Next: ${i.nextFollowUp}</div>`:""}</td>
    <td style="white-space:nowrap">${owing?`<button class="btn btn-sm btn-blue" data-fu="${i.id}">Follow up</button>`:""}
    <button class="btn-ghost" data-pdf="${i.id}">PDF</button>
    <button class="btn-ghost" style="color:#eb596e" data-del="${i.id}">Delete</button></td></tr>`;}).join("")}
  </tbody><tfoot><tr><td></td><td colspan="4" class="text-[12px] font-semibold text-[#7b889b]">${list.length} invoice${list.length===1?"":"s"} shown</td><td class="num-r font-semibold">${fmt(tot.total)}</td><td class="num-r font-semibold">${fmt(tot.bal)}</td><td colspan="3"></td></tr></tfoot></table>`
  : `<div class="empty">${state.invoices.length?`No invoices match these filters. <button class="btn-ghost" id="f-clear2">Clear filters</button>`:`No invoices yet. <button class="btn-ghost" onclick="openInvoice()">Create your first invoice →</button>`}</div>`}
  </div>`;
  const redraw=()=>renderInvoices();
  $$("[data-tab]").forEach(b=>b.onclick=()=>{ filter.status=b.dataset.tab; selected.clear(); redraw(); });
  $("#f-q").oninput=e=>{filter.q=e.target.value;redraw();const el=$("#f-q");el.focus();el.setSelectionRange(el.value.length,el.value.length);};
  $("#f-cust").onchange=e=>{filter.customer=e.target.value;redraw();};
  $("#f-from").onchange=e=>{filter.from=e.target.value;redraw();};
  $("#f-to").onchange=e=>{filter.to=e.target.value;redraw();};
  $$("[data-chip]").forEach(b=>b.onclick=()=>{ const k=b.dataset.chip; if(k==="dates"){filter.from="";filter.to="";} else filter[k]=""; redraw(); });
  [$("#f-clear"),$("#f-clear2")].forEach(b=>b&&(b.onclick=()=>{ filter={...FILTER0}; redraw(); }));
  $("#f-new").onclick=()=>openInvoice();
  $("#f-csv").onclick=()=>exportInvoicesCSV(list);
  $$("[data-open]").forEach(b=>b.onclick=()=>openInvoice(b.dataset.open));
  $$("[data-cust]").forEach(b=>b.onclick=()=>{ filter.customer=b.dataset.cust; redraw(); });
  $$("[data-pdf]").forEach(b=>b.onclick=()=>printInvoice(b.dataset.pdf));
  $$("[data-fu]").forEach(b=>b.onclick=()=>openFollowUp(b.dataset.fu));
  $$("[data-del]").forEach(b=>b.onclick=()=>{ if(confirm("Delete this invoice?")){ state.invoices=state.invoices.filter(i=>i.id!==b.dataset.del); selected.delete(b.dataset.del); save(); render(); toast("Invoice deleted."); }});
  $$("[data-status]").forEach(sel=>sel.onchange=()=>{ const id=sel.dataset.status; if(sel.value==="__pay"){ openInvoice(id); setTimeout(()=>$("#e-pay-amt")?.focus(),50); return; } setStatus([id],sel.value); });
  $$(".sel").forEach(cb=>cb.onchange=()=>{ cb.checked?selected.add(cb.dataset.id):selected.delete(cb.dataset.id); redraw(); });
  const sa=$("#sel-all"); if(sa) sa.onchange=()=>{ list.forEach(i=>sa.checked?selected.add(i.id):selected.delete(i.id)); redraw(); };
  $$("[data-bulk]").forEach(b=>b.onclick=()=>{ const ids=[...selected]; const a=b.dataset.bulk;
    if(a==="none"){ selected.clear(); return redraw(); }
    if(!ids.length) return;
    if(a==="export") return exportInvoicesCSV(state.invoices.filter(i=>selected.has(i.id)));
    if(a==="delete"){ if(!confirm(`Delete ${ids.length} invoice(s)? This cannot be undone.`)) return; state.invoices=state.invoices.filter(i=>!selected.has(i.id)); selected.clear(); save(); render(); return toast(ids.length+" invoice(s) deleted."); }
    if(a==="followup") return openFollowUp(ids);
    setStatus(ids,a); });
}

/* Change status for one or many invoices — keeps money and status consistent. */
function setStatus(ids,status){
  const invs=ids.map(id=>state.invoices.find(i=>i.id===id)).filter(Boolean);
  if(status==="paid"){
    const owing=invs.filter(i=>calc(i).balance>0.005);
    const sum=owing.reduce((s,i)=>s+calc(i).balance,0);
    if(owing.length && !confirm(`Mark ${invs.length>1?invs.length+" invoices":"this invoice"} as paid?\nA payment of ${fmt(sum)} will be recorded for the outstanding balance${owing.length>1?"s":""} (dated today).`)) return render();
    owing.forEach(i=>{ i.payments.push({id:uid(),date:today(),amount:Math.round(calc(i).balance*100)/100,method:"Other",ref:"Marked paid"}); });
    invs.forEach(i=>{ i.status="paid"; i.nextFollowUp=""; });
  } else {
    const locked=invs.filter(i=>calc(i).balance<=0.005 && calc(i).total>0 && i.payments.length);
    if(locked.length && !confirm(`${locked.length} invoice(s) are fully paid. Remove their payments and mark as ${status}?`)) return render();
    locked.forEach(i=>{ i.payments=[]; });
    invs.forEach(i=>{ i.status=status; });
  }
  invs.forEach(normalizeStatus);
  save(); render(); toast(`${invs.length} invoice${invs.length>1?"s":""} marked ${status}.`);
}

/* ---------- Follow-ups (reminders for outstanding invoices) ---------- */
const waNumber=ph=>{ let d=String(ph||"").replace(/\D/g,""); if(d.startsWith("0")) d="27"+d.slice(1); return d.length>=11?d:""; };
function reminderText(inv){ const c=custById(inv.customerId)||{}; const t=calc(inv); const late=daysLate(inv); const s=state.settings;
  return `Hi ${c.name||"there"},\n\nThis is a friendly reminder from ${s.company} that invoice ${inv.number} has an outstanding balance of ${fmt(t.balance)}${late?`, which was due on ${inv.due} (${late} day${late>1?"s":""} ago)`:`, due on ${inv.due}`}.\n\n${bankText(s)?`Banking details:\n${bankText(s)}\nReference: ${inv.number}\n\n`:""}If you have already paid, please send us the proof of payment. Thank you!\n${s.company} · ${phones(s)} · ${s.email}`; }
function openFollowUp(idOrIds){
  const ids=Array.isArray(idOrIds)?idOrIds:[idOrIds];
  const invs=ids.map(id=>state.invoices.find(i=>i.id===id)).filter(i=>i&&calc(i).balance>0.005&&i.status!=="draft");
  if(!invs.length) return toast("Only sent invoices with money owing can be followed up.");
  const single=invs.length===1, inv=invs[0], c=custById(inv.customerId)||{}, t=calc(inv);
  $("#modal-title").textContent=single?`Follow up · ${inv.number}`:`Log follow-up · ${invs.length} invoices`;
  $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  const history=single?(inv.followUps||[]).slice().reverse():[];
  const wa=waNumber(c.phone);
  $("#modal-body").innerHTML=`
  ${single?`<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
    <div class="fu-stat"><span>Customer</span><strong>${esc(c.name||"—")}</strong><em>${esc(c.phone||"no phone")}</em></div>
    <div class="fu-stat"><span>Balance</span><strong style="color:#d8232a">${fmt(t.balance)}</strong><em>of ${fmt(t.total)}</em></div>
    <div class="fu-stat"><span>Due</span><strong>${inv.due}</strong><em>${daysLate(inv)?daysLate(inv)+" days late":"not late yet"}</em></div>
    <div class="fu-stat"><span>Contacted</span><strong>${(inv.followUps||[]).length}×</strong><em>${lastFollowUp(inv)?"last "+lastFollowUp(inv).date:"never"}</em></div></div>
  <label class="flabel">Reminder message</label>
  <textarea class="field" id="fu-msg" rows="7">${esc(reminderText(inv))}</textarea>
  <div class="flex gap-2 flex-wrap mt-3">
    <button class="btn btn-blue" id="fu-wa">WhatsApp ${wa?"customer":"(choose contact)"}</button>
    ${c.email?`<button class="btn btn-outline" id="fu-mail">Email</button>`:""}
    ${c.phone?`<a class="btn btn-outline" href="tel:${esc(c.phone)}" id="fu-call">Call ${esc(c.phone)}</a>`:""}
    <button class="btn btn-outline" id="fu-copy">Copy message</button>
  </div>`:`<div class="mb-4 text-[13px] text-[#5a687c]">${invs.map(i=>`<div class="flex justify-between py-1 border-b border-[#f0f3f8]"><span><strong>${esc(i.number)}</strong> · ${esc((custById(i.customerId)||{}).name||"")}</span><span>${fmt(calc(i).balance)}</span></div>`).join("")}</div>`}
  <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Log this follow-up</h3>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
    <div><label class="flabel">Contacted by</label><select class="field" id="fu-method"><option>WhatsApp</option><option>Call</option><option>Email</option><option>SMS</option><option>In person</option></select></div>
    <div><label class="flabel">Outcome</label><select class="field" id="fu-outcome"><option>Reminder sent</option><option>Promised to pay</option><option>No answer</option><option>Disputed</option><option>Paid — awaiting proof</option></select></div>
    <div><label class="flabel">Next follow-up</label><input type="date" class="field" id="fu-next" value="${addDays(today(),3)}"></div>
    <div class="sm:col-span-3"><label class="flabel">Note</label><input class="field" id="fu-note" placeholder="e.g. Will pay on Friday"></div>
  </div>
  <div class="flex gap-2 justify-end mt-5 flex-wrap">
    ${single?`<button class="btn btn-outline" id="fu-open">Open invoice</button>`:""}
    <button class="btn btn-red" id="fu-save">Save follow-up</button></div>
  ${history.length?`<h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">History</h3>${history.map(h=>`<div class="fu-hist"><strong>${h.date}</strong> · ${esc(h.method)} · ${esc(h.outcome||"")}${h.note?` — ${esc(h.note)}`:""}${h.next?`<span class="text-[#7b889b]"> · next ${h.next}</span>`:""}</div>`).join("")}`:""}`;
  const msg=()=>$("#fu-msg").value;
  if(single){
    $("#fu-wa").onclick=()=>{ window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg())}`,"_blank"); $("#fu-method").value="WhatsApp"; $("#fu-outcome").value="Reminder sent"; };
    if($("#fu-mail")) $("#fu-mail").onclick=()=>{ window.location.href=`mailto:${c.email}?subject=${encodeURIComponent("Payment reminder: invoice "+inv.number)}&body=${encodeURIComponent(msg())}`; $("#fu-method").value="Email"; };
    if($("#fu-call")) $("#fu-call").addEventListener("click",()=>{ $("#fu-method").value="Call"; });
    $("#fu-copy").onclick=()=>{ (navigator.clipboard?navigator.clipboard.writeText(msg()):Promise.reject()).then(()=>toast("Message copied."),()=>{ $("#fu-msg").select(); document.execCommand&&document.execCommand("copy"); toast("Message copied."); }); };
    $("#fu-open").onclick=()=>openInvoice(inv.id);
  }
  $("#fu-save").onclick=()=>{ const entry={date:today(),method:$("#fu-method").value,outcome:$("#fu-outcome").value,note:$("#fu-note").value.trim(),next:$("#fu-next").value};
    invs.forEach(i=>{ i.followUps=i.followUps||[]; i.followUps.push({id:uid(),...entry}); i.nextFollowUp=entry.next; });
    save(); closeModal(); render(); toast(`Follow-up logged for ${invs.length} invoice${invs.length>1?"s":""}.`); };
}

/* ---------- Invoice editor ---------- */
function openInvoice(id){
  editingId=id||null;
  const inv=id? JSON.parse(JSON.stringify(state.invoices.find(i=>i.id===id))) : {id:uid(),number:peekNumber(),customerId:state.customers[0]?.id||"",date:today(),due:addDays(today(),7),items:[{productId:"",name:"",qty:1,price:0,vat:true}],discount:0,vatRate:+state.settings.vatRate,payMethods:[],payDetails:"",status:"draft",notes:"",payments:[]};
  $("#modal-title").textContent=id? docLabel(inv)+" "+inv.number : "New Invoice or Quotation";
  $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  renderEditor(inv);
}
function closeModal(){ $("#modal").classList.remove("open"); $("#modal").classList.add("hidden"); editingId=null; }
$("#modal-close").onclick=closeModal;
$("#modal").addEventListener("click",e=>{ if(e.target.id==="modal") closeModal(); });

function renderEditor(inv){
  const custOpts=state.customers.map(c=>`<option value="${c.id}" ${inv.customerId===c.id?"selected":""}>${esc(c.name)} (${esc(c.type)})</option>`).join("");
  const prodOpts=state.products.map(p=>`<option value="${p.id}">${esc(p.name)} — ${fmt(p.price)}</option>`).join("");
  inv.payMethods=Array.isArray(inv.payMethods)?inv.payMethods:[];
  const methods=[...new Set([...(state.settings.paymentMethods||[]),...inv.payMethods])];
  const payOpts=[...new Set([...(state.settings.paymentMethods||[]),"Cash","Card","Other"])];
  $("#modal-body").innerHTML=`
  <div class="flex items-center justify-between gap-2 mb-3 flex-wrap">
    <div class="kind-seg" role="group" aria-label="Document type">
      <button type="button" class="kind-btn ${inv.kind==="quote"?"":"on"}" id="e-kind-inv">Invoice</button>
      <button type="button" class="kind-btn ${inv.kind==="quote"?"on":""}" id="e-kind-quote">Quotation</button>
    </div>
    <button type="button" class="btn btn-outline btn-sm" id="e-scan" title="Fill the form from a photo or screenshot">Scan document</button>
  </div>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div><label class="flabel">${inv.kind==="quote"?"Quotation number":"Invoice number"}</label><input class="field" id="e-number" value="${esc(inv.number)}"></div>
    <div><label class="flabel">Status</label><select class="field" id="e-status">${["draft","sent","paid","partial","overdue"].map(s=>`<option ${inv.status===s?"selected":""}>${s}</option>`).join("")}</select></div>
    <div><label class="flabel">Customer</label>
      <div class="flex gap-2"><select class="field" id="e-customer">${custOpts||'<option value="">— No customers yet —</option>'}</select>
      <button class="btn btn-outline btn-sm shrink-0" id="e-add-cust" title="Add a new customer">+ Customer</button></div></div>
    <div><label class="flabel">Issue date</label><input type="date" class="field" id="e-date" value="${inv.date}"></div>
    <div><label class="flabel">Due date</label><input type="date" class="field" id="e-due" value="${inv.due}"></div>
    <div><label class="flabel">Notes</label><input class="field" id="e-notes" value="${esc(inv.notes||"")}" placeholder="e.g. Cylinder exchange — 14kg"></div>
  </div>
  <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Method of payment</h3>
  <div class="flex flex-wrap gap-2 items-center">
    ${methods.map(m=>`<label class="pm-chip"><input type="checkbox" class="pm-cb" value="${esc(m)}" ${inv.payMethods.includes(m)?"checked":""}><span>${esc(m)}</span></label>`).join("")}
    <span class="flex gap-2 items-center"><input class="field" id="e-pm-new" placeholder="Add a method, e.g. SnapScan" style="width:210px"><button class="btn btn-outline btn-sm" id="e-pm-add">+ Add method</button></span>
  </div>
  <input class="field mt-2" id="e-paydetails" value="${esc(inv.payDetails||"")}" placeholder="Payment details (optional), e.g. EFT ref 11858 · cash on delivery">
  <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Line items</h3>
  <div class="overflow-x-auto"><table class="tbl"><thead><tr><th style="width:38%">Description</th><th>Qty</th><th>Unit price</th><th>VAT</th><th class="num-r">Total</th><th></th></tr></thead>
  <tbody id="e-items">${inv.items.map((it,idx)=>itemRow(it,idx,prodOpts)).join("")}</tbody></table></div>
  <button class="btn btn-outline btn-sm mt-3" id="e-add">+ Add item</button>
  ${state.products.length?`<div class="flex flex-wrap gap-2 items-center mt-3"><span class="text-[11px] font-semibold text-[#7b889b] uppercase tracking-[.5px] mr-1">Quick add</span>${state.products.map(p=>`<button class="qa-chip" data-qa="${p.id}" title="${p.price?fmt(p.price):"No price set yet"}">+ ${esc(p.name)}</button>`).join("")}</div>`:""}
  <div class="ml-auto w-[300px] max-w-full mt-4">
    <div class="flex justify-between py-1 text-[13.5px]"><span>Sub-total <span class="text-[#99a7ba]">(excl. VAT)</span></span><span id="t-sub"></span></div>
    <div class="flex justify-between py-1 text-[13.5px] items-center"><span class="flex items-center gap-1">VAT @ <input id="e-vatrate" class="field" style="width:66px;height:30px;text-align:right;padding:0 8px" type="number" min="0" step="0.1" value="${vatOf(inv)}"> %</span><span id="t-vat"></span></div>
    <div class="flex justify-between py-1 text-[13.5px] items-center"><span>Discount</span><input id="e-discount" class="field" style="width:110px;text-align:right" type="number" min="0" step="0.01" value="${inv.discount||0}"></div>
    <div class="flex justify-between py-2 text-[17px] font-bold text-[#3b4859] border-t-2 border-[#4374e0] mt-1"><span>Total <span class="text-[12px] font-medium text-[#99a7ba]">(incl. VAT)</span></span><span id="t-total"></span></div>
    <div class="flex justify-between py-1 text-[13.5px]"><span>Paid</span><span id="t-paid"></span></div>
    <div class="flex justify-between py-1 text-[13.5px]"><span>Balance due</span><strong id="t-bal"></strong></div>
  </div>
  <div ${inv.kind==="quote"?'style="display:none"':""}>
  <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Payments received</h3>
  <div id="e-payments">${(inv.payments||[]).map(p=>`<div class="flex gap-2 mb-2 items-center text-[13px] pay-row"><input class="field w-auto" type="date" value="${p.date}" disabled><input class="field" style="width:110px" value="${esc(p.method||"EFT")}" disabled><input class="field" style="width:130px" value="${fmt(p.amount)}" disabled><span class="text-[#7b889b] flex-1">${esc(p.ref||"")}</span><button class="btn-ghost pay-del" style="color:#eb596e" data-pid="${p.id}" title="Remove payment">✕</button></div>`).join("")||'<div class="text-[#7b889b] text-[13px]">No payments recorded yet.</div>'}</div>
  <div class="flex gap-2 flex-wrap mt-2">
    <input type="date" class="field w-auto" id="e-pay-date" value="${today()}">
    <input type="number" class="field" id="e-pay-amt" placeholder="Amount" style="width:140px" min="0" step="0.01">
    <select class="field" id="e-pay-method" style="width:130px">${payOpts.map(m=>`<option ${inv.payMethods[0]===m?"selected":""}>${esc(m)}</option>`).join("")}</select>
    <input class="field" id="e-pay-ref" placeholder="Reference (optional)" style="width:190px">
    <button class="btn btn-blue btn-sm" id="e-pay-add">Record payment</button>
    <button class="btn btn-outline btn-sm" id="e-pay-full">Pay full balance</button>
  </div>
  </div>
  <div class="flex gap-2 justify-end mt-6 flex-wrap">
    <button class="btn btn-outline" id="e-wa">Send via WhatsApp</button>
    <button class="btn btn-outline" id="e-pdf">Print / PDF</button>
    <button class="btn btn-red" id="e-save">${inv.kind==="quote"?"Save quotation":"Save invoice"}</button>
  </div>`;
  const collect=()=>{ inv.number=$("#e-number").value.trim()||inv.number; inv.status=$("#e-status").value;
    inv.customerId=$("#e-customer").value; inv.date=$("#e-date").value; inv.due=$("#e-due").value; inv.notes=$("#e-notes").value;
    inv.discount=+($("#e-discount")?.value||0);
    const vr=parseFloat($("#e-vatrate").value); inv.vatRate=isNaN(vr)||vr<0?+state.settings.vatRate:vr;
    inv.payMethods=$$("#modal-body .pm-cb").filter(c=>c.checked).map(c=>c.value); inv.payDetails=$("#e-paydetails").value.trim();
    inv.items=$$("#e-items tr").map(tr=>({productId:tr.dataset.pid||"",name:tr.querySelector(".it-name").value,qty:+tr.querySelector(".it-qty").value||0,price:+tr.querySelector(".it-price").value||0,vat:tr.querySelector(".it-vat").checked})); };
  const refresh=()=>{ collect(); const t=calc(inv);
    $("#t-sub").textContent=fmt(t.sub); $("#t-vat").textContent=fmt(t.vat);
    $("#t-total").textContent=fmt(t.total); $("#t-paid").textContent=fmt(t.paid); $("#t-bal").textContent=fmt(t.balance);
    $$("#e-items tr").forEach(tr=>{ tr.querySelector(".it-line").textContent=fmt((+tr.querySelector(".it-qty").value||0)*(+tr.querySelector(".it-price").value||0)); }); };
  /* Single handler assignment — never stacks, discount input never re-created (focus safe). */
  $("#modal-body").oninput=e=>{ if(e.target.closest("#e-items")||e.target.id==="e-discount"||e.target.id==="e-vatrate") refresh(); };
  const setKind=k=>{ collect(); if((inv.kind==="quote")!==(k==="quote")){ inv.kind=k==="quote"?"quote":"invoice"; inv.number=peekNumber(inv.kind); }
    $("#modal-title").textContent=editingId? docLabel(inv)+" "+inv.number : "New Invoice or Quotation";
    renderEditor(inv); };
  $("#e-kind-inv").onclick=()=>setKind("invoice");
  $("#e-kind-quote").onclick=()=>setKind("quote");
  $("#e-scan").onclick=()=>{ collect(); renderScan(inv); };
  $("#e-pm-add").onclick=()=>{ const name=$("#e-pm-new").value.trim(); if(!name) return toast("Type a payment method first.");
    collect(); const st=state.settings; let canon=st.paymentMethods.find(m=>m.toLowerCase()===name.toLowerCase());
    if(!canon){ canon=name; st.paymentMethods.push(name); save(); }
    if(!inv.payMethods.includes(canon)) inv.payMethods.push(canon); renderEditor(inv); toast(`Payment method "${canon}" added.`); };
  $("#e-pm-new").onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); $("#e-pm-add").click(); } };
  $$("#modal-body [data-qa]").forEach(b=>b.onclick=()=>{ collect(); const p=prodById(b.dataset.qa); if(!p) return;
    const ex=inv.items.find(i=>i.productId===p.id);
    if(ex) ex.qty=(+ex.qty||0)+1;
    else { const line={productId:p.id,name:p.name,qty:1,price:p.price,vat:p.vat}; const blank=inv.items.findIndex(i=>!String(i.name).trim()&&!(+i.price));
      if(blank>=0) inv.items[blank]=line; else inv.items.push(line); }
    renderEditor(inv); });
  $("#e-add").onclick=()=>{ collect(); inv.items.push({productId:"",name:"",qty:1,price:0,vat:true}); renderEditor(inv); };
  $("#e-add-cust").onclick=()=>{ collect(); const title=$("#modal-title").textContent;
    editCustomer(null,newId=>{ inv.customerId=newId; $("#modal-title").textContent=title; renderEditor(inv); },()=>{ $("#modal-title").textContent=title; renderEditor(inv); }); };
  $$("#e-items .it-prod").forEach(sel=>sel.onchange=()=>{ const p=prodById(sel.value); const tr=sel.closest("tr");
    tr.dataset.pid=sel.value; if(p){tr.querySelector(".it-name").value=p.name; tr.querySelector(".it-price").value=p.price; tr.querySelector(".it-vat").checked=p.vat;} refresh(); });
  $$("#e-items .it-del").forEach(b=>b.onclick=()=>{ collect(); inv.items.splice(+b.dataset.idx,1); if(!inv.items.length) inv.items.push({productId:"",name:"",qty:1,price:0,vat:true}); renderEditor(inv); });
  const addPayment=amt=>{ amt=Math.round(amt*100)/100; if(!amt||amt<=0) return toast("Enter a payment amount.");
    collect(); const bal=calc(inv).balance;
    if(amt>bal+0.005 && !confirm(`Payment ${fmt(amt)} is more than the balance ${fmt(bal)}. Record anyway?`)) return;
    inv.payments.push({id:uid(),date:$("#e-pay-date").value||today(),amount:amt,method:$("#e-pay-method").value,ref:$("#e-pay-ref").value.trim()});
    if(inv.status==="draft") inv.status="sent";
    normalizeStatus(inv);
    /* Payments are saved straight away so they never get lost if the editor is closed. */
    const stored=persistInvoice(inv); renderEditor(inv); if(stored){ editingId=inv.id; $("#modal-title").textContent=docLabel(inv)+" "+inv.number; render(); }
    toast("Payment recorded: "+fmt(amt)+(stored?"":" — save the invoice to keep it")); };
  $("#e-pay-add").onclick=()=>addPayment(+$("#e-pay-amt").value);
  $("#e-pay-full").onclick=()=>{ collect(); const bal=calc(inv).balance; if(bal<=0.005) return toast("Nothing outstanding on this invoice."); addPayment(bal); };
  $$("#e-payments .pay-del").forEach(b=>b.onclick=()=>{ if(!confirm("Remove this payment?")) return; collect();
    inv.payments=inv.payments.filter(p=>p.id!==b.dataset.pid);
    if(inv.status==="paid") inv.status="sent"; normalizeStatus(inv);
    if(state.invoices.some(i=>i.id===inv.id)){ persistInvoice(inv); render(); }
    renderEditor(inv); toast("Payment removed."); });
  $("#e-save").onclick=()=>{ collect();
    const bal=calc(inv).balance;
    if(inv.status==="paid" && bal>0.005){
      if(!confirm(`Mark as paid? A ${$("#e-pay-method").value} payment of ${fmt(bal)} will be recorded for the balance.`)) return;
      inv.payments.push({id:uid(),date:today(),amount:Math.round(bal*100)/100,method:$("#e-pay-method").value,ref:"Marked paid"});
    }
    if(!persistInvoice(inv)) return renderEditor(inv);
    closeModal(); render(); toast(docLabel(inv)+" "+inv.number+" saved."); };
  $("#e-pdf").onclick=()=>{ collect(); if(!persistInvoice(inv)) return; editingId=inv.id; render(); printInvoice(inv.id); };
  $("#e-wa").onclick=()=>{ collect(); const c=custById(inv.customerId); const t=calc(inv); const st=state.settings;
    const lines=inv.items.map(i=>`• ${i.name} x${i.qty} — ${fmt(i.qty*i.price)}`).join("\n");
    const msg=`Hi ${c?c.name:"there"},\n\n${docLabel(inv)} ${inv.number} from ${st.company}\n${lines}\n\nTotal: ${fmt(t.total)}\nPaid: ${fmt(t.paid)}\nBalance due: ${fmt(t.balance)}\nDue date: ${inv.due}${bankText(st)?`\n\nBanking details:\n${bankText(st)}`:""}\n\nThank you for your business!\n${st.company} · ${phones(st)} · ${st.email}`;
    window.open(`https://wa.me/${waNumber(c&&c.phone)}?text=${encodeURIComponent(msg)}`,"_blank"); };
  refresh();
}
function itemRow(it,idx,prodOpts){
  return `<tr data-pid="${esc(it.productId||"")}">
    <td><select class="field it-prod mb-1"><option value="">— Choose product —</option>${it.productId?prodOpts.replace(`value="${it.productId}"`,`value="${it.productId}" selected`):prodOpts}</select>
    <input class="field it-name" value="${esc(it.name)}" placeholder="Description"></td>
    <td><input class="field it-qty" type="number" min="0" step="any" value="${it.qty}"></td>
    <td><input class="field it-price" type="number" min="0" step="0.01" value="${it.price}"></td>
    <td><input class="it-vat" type="checkbox" ${it.vat?"checked":""} style="width:auto"></td>
    <td class="num-r it-line" style="white-space:nowrap">${fmt((+it.qty||0)*(+it.price||0))}</td>
    <td><button class="btn-ghost it-del" style="color:#eb596e" data-idx="${idx}" title="Remove line">✕</button></td></tr>`;
}

/* ---------- Document scanning (OCR) ---------- */
/* Scan a photo/screenshot of an invoice, quotation or delivery note and
   pre-fill the editor. Runs fully in-browser (tesseract.js; the engine is
   self-hosted in /ocr so no internet is needed at runtime). Nothing is
   applied to the form until the user verifies the extracted fields. */
let scanTessP=null, scanPasteHandler=null;
function loadTesseract(){
  if(window.Tesseract) return Promise.resolve();
  if(!scanTessP) scanTessP=new Promise((res,rej)=>{ const s=document.createElement("script");
    s.src="ocr/tesseract.min.js"; s.onload=res; s.onerror=()=>{ scanTessP=null; rej(new Error("Could not load the OCR engine (ocr/tesseract.min.js).")); };
    document.head.appendChild(s); });
  return scanTessP;
}
const SCAN_MONTHS="jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
function scanToISO(s){ s=String(s).trim().replace(/\.$/,"");
  let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if(m) return m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");
  m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);          /* SA day-first */
  if(m){ const y=m[3].length===2?("20"+m[3]):m[3]; return y+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"); }
  m=s.match(new RegExp("^(\\d{1,2})\\s+("+SCAN_MONTHS+")[a-z]*\\s+(\\d{4})$","i"));
  if(m){ const mo=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(m[2].toLowerCase())+1; return m[3]+"-"+String(mo).padStart(2,"0")+"-"+m[1].padStart(2,"0"); }
  return null; }
function scanToNum(s){ s=String(s).replace(/[^\d.,]/g,"").trim();
  if(/,/.test(s)&&/\./.test(s)) s=s.replace(/,/g,"");
  else if(/,(\d{2})$/.test(s)) s=s.replace(/\./g,"").replace(",",".");
  else s=s.replace(/,/g,"");
  return Number(s)||0; }
function parseDocText(text){
  const lines=String(text||"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const out={items:[]};
  const moneyRe=/(?:R|ZAR|USD|\$|€)?\s?\d[\d ,]*(?:[.,]\d{2})/g;
  const lastMoney=l=>{ const ms=l.match(moneyRe); return ms?ms[ms.length-1]:null; };
  const dateRe=new RegExp("(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2})|(\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{2,4})|(\\d{1,2}\\s+("+SCAN_MONTHS+")[a-z]*\\.?\\s+\\d{4})","gi");
  const dates=[]; for(const m of text.matchAll(dateRe)){ const iso=scanToISO(m[0]); if(iso&&!dates.includes(iso)) dates.push(iso); }
  if(dates.length) out.date=dates[0];
  if(dates.length>1) out.due=dates[dates.length-1];
  const nm=text.match(/(?:invoice|quotation|quote|document|doc)\s*(?:no\.?|number|#)?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{2,})/i);
  if(nm && !["NO","NUMBER","DATE","TO","FROM","THE"].includes(nm[1].toUpperCase())) out.number=nm[1].toUpperCase();
  for(const l of lines){ const money=lastMoney(l); if(!money) continue;
    if(/^(total\s+(due|amount)|amount\s+due|balance\s+due|grand\s+total|total)\b/i.test(l)&&out.total===undefined) out.total=scanToNum(money);
    else if(/^sub\s?total\b/i.test(l)&&out.subtotal===undefined) out.subtotal=scanToNum(money); }
  lines.forEach(l=>{ if(out.items.length>=10) return;
    if(/^(sub\s?total|total|amount|balance|vat|tax|due|date|invoice|quotation|quote|bill|payment|terms|page|thank|billed|description|grand)/i.test(l)) return;
    const money=lastMoney(l); if(!money) return;
    const price0=scanToNum(money); if(price0<=0) return;
    let rest=l.slice(0,l.lastIndexOf(money)).replace(/[\s@=:\-RZ$€]+$/i,"").trimEnd();
    let qty=null, price=price0, name="";
    const nx=rest.match(/^(\d+(?:[.,]\d+)?)\s*[xX×]\s+(.*)$/);
    if(nx){ qty=scanToNum(nx[1]); name=nx[2].split(/@/)[0]; }
    else{ const pm=[...rest.matchAll(moneyRe)];
      if(pm.length){ const pmLast=pm[pm.length-1][0]; price=scanToNum(pmLast);
        rest=rest.slice(0,rest.lastIndexOf(pmLast)).replace(/[\s@=:\-RZ$€]+$/i,"").trimEnd(); }
      const nums=rest.match(/\d+(?:[.,]\d+)?/g)||[];
      if(nums.length){ const q=nums[nums.length-1];
        const qe=q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
        name=rest.replace(new RegExp("[\\s\\-xX×]*"+qe+"\\s*$"),""); qty=scanToNum(q);
      } else name=rest; }
    name=(name||"").replace(/\s+/g," ").replace(/^[\s\-:|]+/,"").replace(/[\s\-:|,]+$/,"").trim();
    if(!qty||qty<=0) qty=1;
    if(qty>1&&Math.abs(price*qty-price0)>Math.max(0.01*price0,0.01)) price=Math.round((price0/qty)*100)/100;
    if(name.length>=3) out.items.push({name:name.slice(0,60),qty,price}); });
  if(!out.items.length&&out.total>0) out.items.push({name:"Scanned item",qty:1,price:out.total});
  const ci=lines.findIndex(l=>/^(billed to|bill to|invoice to|client|customer|sold to)\b[:\s]/i.test(l));
  if(ci>=0){ const same=lines[ci].split(/:(.+)/)[1];
    const cand=(same&&same.trim().length>=3?same.trim():(lines[ci+1]||"").replace(/^[:\-]+/,"").trim());
    if(cand&&cand.length>=3) out.customer=cand.slice(0,60); }
  return out; }
function matchCustomer(name){ if(!name) return "";
  const n=String(name).toLowerCase();
  const exact=state.customers.find(c=>c.name.toLowerCase()===n);
  if(exact) return exact.id;
  const part=state.customers.find(c=>c.name.toLowerCase().includes(n)||n.includes(c.name.toLowerCase()));
  return part?part.id:""; }
function renderScan(inv){
  if(scanPasteHandler){ window.removeEventListener("paste",scanPasteHandler); scanPasteHandler=null; }
  $("#modal-title").textContent="Scan document";
  $("#modal-body").innerHTML=`
  <p class="text-[13px] text-[#5a687c] mb-3">Upload, drag or paste (<b>Ctrl+V</b>) a screenshot or photo of an invoice, quotation or delivery note. The text is read in your browser — and nothing is applied until you verify it below.</p>
  <div id="sc-stage">
    <div class="scan-drop" id="sc-drop" role="button" tabindex="0" aria-label="Choose an image to scan">
      <div class="font-semibold">Drop an image here or click to browse</div>
      <div class="text-[12px] mt-1">Screenshots work great — clear, straight-on, good lighting.</div>
    </div>
    <input type="file" id="sc-file" accept="image/*" class="hidden">
  </div>
  <div id="sc-work" class="hidden">
    <img class="scan-preview" id="sc-img" alt="Document to scan">
    <div class="scan-bar"><div id="sc-bar" style="width:0%"></div></div>
    <p class="text-[12px] text-[#7b889b] text-center" id="sc-status">Ready to scan.</p>
    <div class="flex justify-end gap-2 mt-2"><button class="btn btn-outline btn-sm" id="sc-again">Choose another image</button>
    <button class="btn btn-blue btn-sm" id="sc-run">Extract details</button></div>
  </div>
  <div id="sc-fields" class="hidden"></div>
  <div class="flex justify-start mt-4"><button class="btn btn-outline" id="sc-back">← Back to ${docLabel(inv).toLowerCase()}</button></div>`;
  const stage=$("#sc-stage"), work=$("#sc-work"), fields=$("#sc-fields");
  let imgData=null;
  const readFile=f=>{ if(!f||!/^image\//.test(f.type)){ toast("Choose an image (PNG, JPG or screenshot)."); return; }
    const fr=new FileReader(); fr.onload=()=>{ imgData=fr.result; $("#sc-img").src=imgData;
      stage.classList.add("hidden"); work.classList.remove("hidden"); fields.classList.add("hidden"); fields.innerHTML="";
      $("#sc-bar").style.width="0%"; $("#sc-status").textContent="Ready to scan."; };
    fr.readAsDataURL(f); };
  $("#sc-drop").onclick=()=>$("#sc-file").click();
  $("#sc-drop").onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); $("#sc-file").click(); } };
  $("#sc-file").onchange=e=>readFile(e.target.files[0]);
  $("#sc-drop").ondragover=e=>{ e.preventDefault(); $("#sc-drop").classList.add("drag"); };
  $("#sc-drop").ondragleave=()=>$("#sc-drop").classList.remove("drag");
  $("#sc-drop").ondrop=e=>{ e.preventDefault(); $("#sc-drop").classList.remove("drag"); readFile(e.dataTransfer.files[0]); };
  scanPasteHandler=e=>{ if(!$("#sc-work")){ window.removeEventListener("paste",scanPasteHandler); scanPasteHandler=null; return; }
    const f=[...(e.clipboardData?.files||[])][0]; if(f) readFile(f); };
  window.addEventListener("paste",scanPasteHandler);
  $("#sc-again").onclick=()=>$("#sc-file").click();
  const back=()=>{ if(scanPasteHandler){ window.removeEventListener("paste",scanPasteHandler); scanPasteHandler=null; }
    $("#modal-title").textContent=editingId? docLabel(inv)+" "+inv.number : "New Invoice or Quotation";
    renderEditor(inv); };
  $("#sc-back").onclick=back;
  $("#sc-run").onclick=async()=>{
    if(!imgData) return toast("Add an image first — upload, drag or paste a screenshot.");
    $("#sc-run").disabled=true; $("#sc-bar").style.width="8%"; $("#sc-status").textContent="Loading the OCR engine…";
    try{
      await loadTesseract();
      const worker=await window.Tesseract.createWorker("eng",1,{workerPath:"ocr/worker.min.js",corePath:"ocr/",langPath:"ocr/lang",gzip:true,
        logger:m=>{ if(m.status==="recognizing text"){ $("#sc-bar").style.width=Math.round(8+(m.progress||0)*92)+"%"; $("#sc-status").textContent="Reading the document… "+Math.round((m.progress||0)*100)+"%"; } }});
      const {data}=await worker.recognize(imgData);
      await worker.terminate();
      const parsed=parseDocText(data?.text||"");
      const found=(parsed.items?.length?1:0)+(parsed.customer?1:0)+(parsed.number?1:0)+(parsed.date?1:0);
      if(!found) throw new Error("No obvious details found — try a sharper, larger screenshot, or fill the form manually.");
      drawFields(parsed);
      $("#sc-status").textContent="Verify the extracted details, untick anything wrong, then apply.";
      $("#sc-run").disabled=false;
    }catch(e){ $("#sc-run").disabled=false; $("#sc-bar").style.width="0%"; $("#sc-status").textContent=""; toast(e?.message||"Could not run the scanner. You can fill the form manually."); }
  };
  const drawFields=p=>{
    const custId=matchCustomer(p.customer);
    let rows=`
    <div class="scan-field"><input type="checkbox" id="sc-c-cust" ${custId?"checked":""}><label>Customer</label>
      ${custId?`<select class="field" id="sc-cust">${state.customers.map(c=>`<option value="${c.id}" ${custId===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select>`
        :`<span class="text-[12px] text-[#7b889b]">${p.customer?esc(p.customer)+" — no matching customer, pick one on the form":"not found on the document"}</span>`}</div>
    <div class="scan-field"><input type="checkbox" id="sc-c-num" ${p.number?"checked":""}><label>Doc number</label><input class="field" id="sc-num" value="${esc(p.number||"")}"></div>
    <div class="scan-field"><input type="checkbox" id="sc-c-date" ${p.date?"checked":""}><label>Issue date</label><input type="date" class="field" id="sc-date" value="${p.date||""}"></div>
    <div class="scan-field"><input type="checkbox" id="sc-c-due" ${p.due?"checked":""}><label>${inv.kind==="quote"?"Valid until":"Due date"}</label><input type="date" class="field" id="sc-due" value="${p.due||""}"></div>`;
    (p.items||[]).forEach((it,i)=>{ rows+=`
    <div class="scan-field"><input type="checkbox" class="sc-c-item" checked><label>Line ${i+1}</label>
      <input class="field" style="flex:2" data-si-name="${i}" value="${esc(it.name)}" placeholder="Description">
      <input class="field" style="width:74px" type="number" min="0" step="any" data-si-qty="${i}" value="${it.qty}" placeholder="Qty">
      <input class="field" style="width:104px" type="number" min="0" step="0.01" data-si-price="${i}" value="${it.price}" placeholder="Price"></div>`; });
    fields.innerHTML=rows+`<div class="flex justify-end mt-3"><button class="btn btn-red" id="sc-apply">Apply verified details</button></div>`;
    fields.classList.remove("hidden"); work.classList.add("hidden");
    $("#sc-apply").onclick=()=>{
      if($("#sc-c-cust").checked&&$("#sc-cust")) inv.customerId=$("#sc-cust").value;
      if($("#sc-c-num").checked&&$("#sc-num").value.trim()) inv.number=$("#sc-num").value.trim();
      if($("#sc-c-date").checked&&$("#sc-date").value) inv.date=$("#sc-date").value;
      if($("#sc-c-due").checked&&$("#sc-due").value) inv.due=$("#sc-due").value;
      if($$(".sc-c-item").some(c=>c.checked)){
        const items=(p.items||[]).map((it,i)=>({productId:"",name:String($('[data-si-name="'+i+'"]')?.value??it.name).trim(),
          qty:+($('[data-si-qty="'+i+'"]')?.value??it.qty)||0, price:+($('[data-si-price="'+i+'"]')?.value??it.price)||0, vat:true}));
        inv.items=items.filter(it=>it.name&&it.qty>0);
        if(!inv.items.length) inv.items=[{productId:"",name:"",qty:1,price:0,vat:true}];
      }
      back(); toast("Scanned details applied — please verify them on the form.");
    };
  };
}

/* ---------- Print / PDF invoice ---------- */

/* Branded invoice layout (PGD invoice-book structure). Used for print/PDF and on-screen preview. */
function invoiceHTML(inv,custOverride){
  const c=custOverride||custById(inv.customerId)||{}; const t=calc(inv); const st=statusOf(inv); const s=state.settings;
  const picked=Array.isArray(inv.payMethods)?inv.payMethods:[];
  const methods=[...new Set([...(s.paymentMethods||[]),...picked])];
  const banks=(s.banks||[]).filter(b=>b.bank||b.account);
  const emails=[s.email,s.email2].filter(Boolean);
  const reg=[s.vatNumber?`VAT No. ${esc(s.vatNumber)}`:"",s.regNumber?`CK: ${esc(s.regNumber)}`:""].filter(Boolean).join('<span class="sep">|</span>');
  const kv=(k,v)=>`<div class="kv"><span>${k}</span><b>${v||"&nbsp;"}</b></div>`;
  return `<div class="inv">
    <div class="inv-top">
      <div class="inv-brand"><img src="logo.png?v=3" alt="${esc(s.company)}">${s.tagline?`<div class="inv-tag">${esc(s.tagline)}</div>`:""}</div>
      <div class="inv-co"><div class="inv-co-name">${esc(s.company)}</div>${esc(s.address).replace(/\n/g,"<br>")}
        ${contactLine(s)?`<br>${esc(contactLine(s))}`:""}${emails.length?`<br>Email: ${emails.map(esc).join(" · ")}`:""}${s.website?`<br>Website: ${esc(s.website)}`:""}</div>
      <div class="inv-no"><div class="inv-title">${inv.kind==="quote"?"QUOTATION":"INVOICE"}</div><div class="inv-n"><span>N°</span> ${esc(inv.number)}</div>
        ${st==="paid"?'<span class="paid-stamp">PAID</span>':""}</div>
    </div>
    ${reg?`<div class="inv-reg">${reg}</div>`:""}
    <div class="inv-boxes">
      <div class="inv-box"><h4>Customer details</h4>
        ${kv("Date:",fmtDate(inv.date))}${kv("Name:",esc(c.name||""))}${kv("Tel:",esc(c.phone||""))}${kv("Address:",esc([c.address,c.area].filter(Boolean).join(", ")))}
        ${c.email?kv("Email:",esc(c.email)):""}${c.vatNo?kv("VAT No:",esc(c.vatNo)):""}</div>
      <div class="inv-box"><h4>Method of payment</h4>
        <div class="pm">${methods.map(m=>{ const on=picked.includes(m); return `<span class="pm-i"><i class="cb${on?" on":""}">${on?"&#10003;":""}</i>${esc(m)}</span>`; }).join("")}</div>
        <div class="pm-d"><span>Details:</span> ${esc(inv.payDetails||"")}</div>
        <div class="inv-dates">Issued: <b>${fmtDate(inv.date)}</b> &nbsp;·&nbsp; Due: <b>${fmtDate(inv.due)}</b> &nbsp;·&nbsp; Status: <b>${st.toUpperCase()}</b></div></div>
    </div>
    <table><thead><tr><th class="c-qty">QTY</th><th>DESCRIPTION</th><th class="num-r">UNIT PRICE</th><th class="num-r">TOTAL</th></tr></thead><tbody>
    ${inv.items.map(it=>`<tr><td class="c-qty">${esc(it.qty)}</td><td>${esc(it.name)}${it.vat?` <span class="vat-tag">(VAT)</span>`:""}</td><td class="num-r">${fmt(it.price)}</td><td class="num-r">${fmt((+it.qty||0)*(+it.price||0))}</td></tr>`).join("")}
    </tbody></table>
    <div class="inv-bottom">
      <div>${banks.length?`<h4>Banking details</h4><div class="bank-grid">${banks.map(b=>`<div class="bank"><b>${esc(b.bank)}</b>${b.type?`<div><span>Type:</span> ${esc(b.type)}</div>`:""}<div><span>Acc No:</span> ${esc(b.account)}</div>${b.branch?`<div><span>Branch code:</span> ${esc(b.branch)}</div>`:""}</div>`).join("")}</div>`:""}</div>
      <div class="tot"><div class="row"><span>SUB-TOTAL</span><span>${fmt(t.sub)}</span></div>
        <div class="row"><span>VAT @ ${vatOf(inv)}%</span><span>${fmt(t.vat)}</span></div>
        ${t.disc?`<div class="row"><span>DISCOUNT</span><span>-${fmt(t.disc)}</span></div>`:""}
        <div class="row grand"><span>TOTAL</span><span>${fmt(t.total)}</span></div>
        <div class="row"><span>Paid</span><span>${fmt(t.paid)}</span></div>
        <div class="row"><span><strong>Balance due</strong></span><strong>${fmt(t.balance)}</strong></div></div>
    </div>
    ${inv.notes?`<p class="inv-notes"><strong>Notes:</strong> ${esc(inv.notes)}</p>`:""}
    <div class="inv-sign"><div><span>Received in good order by:</span><i></i></div><div><span>Signature:</span><i></i></div><div><span>Date:</span><i></i></div></div>
    <div class="inv-foot"><strong>Terms:</strong> ${esc(s.terms)}<br><strong>Safety:</strong> Keep cylinders upright in a well-ventilated area, away from heat and ignition sources. Use approved appliances, regulators and connections, and follow manufacturer instructions.<br>${esc(s.footer)}${s.instagram?` · ${esc(s.instagram)}`:""}</div>
  </div>`;
}
function printInvoice(id){
  const inv=state.invoices.find(i=>i.id===id); if(!inv) return;
  $("#print-area").innerHTML=invoiceHTML(inv);
  setTimeout(()=>window.print(),60);
}
/* On-screen preview — latest invoice, or a blank sample so the layout can be checked before any invoice exists. */
function previewInvoice(){
  const latest=[...state.invoices].sort((a,b)=>b.date.localeCompare(a.date)||b.number.localeCompare(a.number))[0];
  const s=state.settings;
  const inv=latest||{id:"sample",number:peekNumber(),date:today(),due:addDays(today(),7),discount:0,vatRate:+s.vatRate,status:"draft",notes:"",payments:[],
    payMethods:s.paymentMethods.slice(0,1),payDetails:"",items:(state.products.length?state.products.slice(0,2):[{name:"9kg LP Gas",price:0,vat:true}]).map(p=>({name:p.name,qty:1,price:p.price,vat:p.vat}))};
  $("#modal-title").textContent=latest?`${docLabel(inv)} preview · ${inv.number}`:"Invoice preview (sample)"; $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  $("#modal-body").innerHTML=`<div class="inv-preview">${invoiceHTML(inv,latest?null:{name:"Customer name",phone:"Customer phone",address:"Customer address"})}</div>
    <div class="flex justify-end gap-2 mt-4"><button class="btn btn-outline" id="pv-close">Close</button>${latest?`<button class="btn btn-red" id="pv-print">Print / PDF</button>`:""}</div>`;
  $("#pv-close").onclick=closeModal; if(latest) $("#pv-print").onclick=()=>printInvoice(latest.id);
}

/* ---------- Customers ---------- */
function renderCustomers(){
  $("#view").innerHTML=`<div class="flex flex-wrap gap-3 mb-[18px] items-center">
    <input class="field flex-1 min-w-[180px]" id="c-q" placeholder="Search customers…">
    <button class="btn btn-red" id="c-new">+ Add Customer</button>
    <button class="btn btn-outline" id="c-csv">Export CSV</button></div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto" id="c-table"></div>`;
  const draw=q=>{ const list=state.customers.filter(c=>!q||(c.name+c.area+c.type).toLowerCase().includes(q.toLowerCase()));
    $("#c-table").innerHTML=list.length?`<table class="tbl"><thead><tr><th>Customer</th><th>Type</th><th>Area</th><th>Phone</th><th>Email</th><th class="num-r">Invoices</th><th class="num-r">Outstanding</th><th></th></tr></thead><tbody>
    ${list.map(c=>{const invs=state.invoices.filter(i=>i.customerId===c.id);const out=invs.reduce((s,i)=>s+calc(i).balance,0);
      return `<tr><td><button class="btn-ghost p-0 font-semibold text-left" data-cinv="${c.id}" title="View invoices">${esc(c.name)}</button></td><td>${esc(c.type)}</td><td>${esc(c.area)}</td><td>${esc(c.phone)}</td><td>${esc(c.email)}</td><td class="num-r">${invs.length?`<button class="btn-ghost p-0" data-cinv="${c.id}">${invs.length}</button>`:0}</td><td class="num-r">${out>0?`<button class="btn-ghost p-0 font-semibold" style="color:#d8232a" data-cout="${c.id}" title="View unpaid invoices">${fmt(out)}</button>`:fmt(out)}</td>
      <td style="white-space:nowrap"><button class="btn-ghost" data-edit="${c.id}">Edit</button><button class="btn-ghost" style="color:#eb596e" data-del="${c.id}">Delete</button></td></tr>`;}).join("")}
    </tbody></table>`:`<div class="empty">No customers yet. <button class="btn-ghost" onclick="editCustomer()">Add your first customer →</button></div>`;
    $$("[data-edit]").forEach(b=>b.onclick=()=>editCustomer(b.dataset.edit));
    $$("[data-cinv]").forEach(b=>b.onclick=()=>showInvoices({customer:b.dataset.cinv}));
    $$("[data-cout]").forEach(b=>b.onclick=()=>showInvoices({customer:b.dataset.cout,status:"outstanding"}));
    $$("[data-del]").forEach(b=>b.onclick=()=>{ const n=state.invoices.filter(i=>i.customerId===b.dataset.del).length;
      if(n) return toast(`Can't delete — customer has ${n} invoice(s). Delete those first.`);
      if(confirm("Delete this customer?")){ state.customers=state.customers.filter(c=>c.id!==b.dataset.del); save(); draw($("#c-q").value); toast("Customer deleted."); }}); };
  $("#c-q").oninput=e=>draw(e.target.value); draw("");
  $("#c-new").onclick=()=>editCustomer();
  $("#c-csv").onclick=()=>downloadCSV("pgd-customers.csv",["Name","Type","Area","Phone","Email","Address","VAT No"],state.customers.map(c=>[c.name,c.type,c.area,c.phone,c.email,c.address,c.vatNo||""]));
}
function editCustomer(id,onSaved,onCancel){
  const c=id? {...state.customers.find(x=>x.id===id)} : {id:uid(),name:"",type:"Home",phone:"",email:"",area:"",address:"",vatNo:""};
  $("#modal-title").textContent=id?"Edit Customer":"New Customer"; $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  $("#modal-body").innerHTML=`<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="sm:col-span-2"><label class="flabel">Name / Business</label><input class="field" id="cu-name" value="${esc(c.name)}"></div>
    <div><label class="flabel">Type</label><select class="field" id="cu-type">${["Home","Restaurant","Caterer","Trade","Other"].map(t=>`<option ${c.type===t?"selected":""}>${t}</option>`).join("")}</select></div>
    <div><label class="flabel">Area / Suburb</label><input class="field" id="cu-area" value="${esc(c.area)}" placeholder="e.g. Devland"></div>
    <div><label class="flabel">Phone</label><input class="field" id="cu-phone" value="${esc(c.phone)}"></div>
    <div><label class="flabel">Email</label><input class="field" id="cu-email" value="${esc(c.email)}"></div>
    <div><label class="flabel">Address</label><input class="field" id="cu-address" value="${esc(c.address)}"></div>
    <div><label class="flabel">Customer VAT No. (optional)</label><input class="field" id="cu-vatno" value="${esc(c.vatNo||"")}"></div></div>
  <div class="flex justify-end gap-2 mt-6">${onCancel?'<button class="btn btn-outline" id="cu-cancel">Back to invoice</button>':""}<button class="btn btn-red" id="cu-save">Save customer</button></div>`;
  if(onCancel) $("#cu-cancel").onclick=onCancel;
  $("#cu-save").onclick=()=>{ c.name=$("#cu-name").value.trim(); if(!c.name) return toast("Enter a name.");
    c.type=$("#cu-type").value; c.area=$("#cu-area").value; c.phone=$("#cu-phone").value; c.email=$("#cu-email").value; c.address=$("#cu-address").value; c.vatNo=$("#cu-vatno").value.trim();
    const ix=state.customers.findIndex(x=>x.id===c.id); if(ix>=0) state.customers[ix]=c; else state.customers.push(c);
    save(); if(onSaved){ onSaved(c.id); toast("Customer added."); } else { closeModal(); render(); toast("Customer saved."); } };
}

/* ---------- Products ---------- */
function renderProducts(){
  $("#view").innerHTML=`<div class="flex flex-wrap gap-3 mb-[18px] items-center">
    <button class="btn btn-red" id="p-new">+ Add Product / Service</button>
    <button class="btn btn-outline" id="p-csv">Export CSV</button>
    <button class="btn btn-outline" id="p-std" title="Re-adds any of the standard PGD products you removed">Restore standard PGD products</button></div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto">${state.products.length?`<table class="tbl"><thead><tr><th>Item</th><th>SKU</th><th>Category</th><th class="num-r">Price</th><th>VAT</th><th></th></tr></thead><tbody>
  ${state.products.map(p=>`<tr><td><span class="text-[#4c84e8] font-semibold">${esc(p.name)}</span></td><td>${esc(p.sku)}</td><td>${esc(p.cat)}</td><td class="num-r">${fmt(p.price)}</td><td>${p.vat?"Yes":"No"}</td>
  <td style="white-space:nowrap"><button class="btn-ghost" data-edit="${p.id}">Edit</button><button class="btn-ghost" style="color:#eb596e" data-del="${p.id}">Delete</button></td></tr>`).join("")}
  </tbody></table>`:`<div class="empty">No products yet. <button class="btn-ghost" onclick="editProduct()">Add your first product →</button> or use “Restore standard PGD products”.</div>`}</div>`;
  $("#p-new").onclick=()=>editProduct();
  $("#p-std").onclick=()=>{ let n=0; DEFAULT_PRODUCTS.forEach(nm=>{ if(!state.products.some(p=>String(p.name).toLowerCase()===nm.toLowerCase())){ state.products.push({id:uid(),name:nm,sku:"",price:0,vat:true,cat:nm==="Empty Cylinders"?"Cylinders":"LP Gas"}); n++; }});
    save(); render(); toast(n?`${n} standard product(s) added — set their prices.`:"All standard products are already in your list."); };
  $("#p-csv").onclick=()=>downloadCSV("pgd-products.csv",["Name","SKU","Category","Price","VAT"],state.products.map(p=>[p.name,p.sku,p.cat,p.price,p.vat?"Yes":"No"]));
  $$("[data-edit]").forEach(b=>b.onclick=()=>editProduct(b.dataset.edit));
  $$("[data-del]").forEach(b=>b.onclick=()=>{ if(confirm("Delete this product?")){ state.products=state.products.filter(p=>p.id!==b.dataset.del); save(); render(); }});
}
function editProduct(id){
  const p=id? {...state.products.find(x=>x.id===id)} : {id:uid(),name:"",sku:"",price:0,vat:true,cat:"Cylinders"};
  $("#modal-title").textContent=id?"Edit Product":"New Product / Service"; $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  $("#modal-body").innerHTML=`<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="sm:col-span-2"><label class="flabel">Name</label><input class="field" id="pr-name" value="${esc(p.name)}" placeholder="e.g. 14kg LP Gas"></div>
    <div><label class="flabel">SKU</label><input class="field" id="pr-sku" value="${esc(p.sku)}"></div>
    <div><label class="flabel">Category</label><input class="field" id="pr-cat" value="${esc(p.cat)}"></div>
    <div><label class="flabel">Price (R)</label><input class="field" id="pr-price" type="number" min="0" step="0.01" value="${p.price}"></div>
    <div><label class="flabel">VAT applicable</label><select class="field" id="pr-vat"><option value="1" ${p.vat?"selected":""}>Yes</option><option value="0" ${!p.vat?"selected":""}>No</option></select></div></div>
  <div class="flex justify-end mt-6"><button class="btn btn-red" id="pr-save">Save</button></div>`;
  $("#pr-save").onclick=()=>{ p.name=$("#pr-name").value.trim(); if(!p.name) return toast("Enter a name.");
    p.sku=$("#pr-sku").value; p.cat=$("#pr-cat").value; p.price=+$("#pr-price").value||0; p.vat=$("#pr-vat").value==="1";
    const ix=state.products.findIndex(x=>x.id===p.id); if(ix>=0) state.products[ix]=p; else state.products.push(p);
    save(); closeModal(); render(); toast("Saved."); };
}

/* ---------- Payments ---------- */
function renderPayments(){
  let rows=[];
  state.invoices.forEach(i=>{(i.payments||[]).forEach(p=>rows.push({inv:i,...p}));});
  const monthsAvail=[...new Set(rows.map(r=>String(r.date).slice(0,7)))].sort().reverse();
  if(payFilter.month) rows=rows.filter(r=>String(r.date).slice(0,7)===payFilter.month);
  const monthLabel=m=>new Date(m+"-01T00:00:00").toLocaleDateString("en-ZA",{month:"long",year:"numeric"});
  rows.sort((a,b)=>b.date.localeCompare(a.date));
  const total=rows.reduce((s,r)=>s+(+r.amount||0),0);
  $("#view").innerHTML=`
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-[20px] mb-[20px]">
    <div class="dash-card px-[24px] py-[20px]"><div class="text-[11px] font-semibold tracking-[.6px] text-[#7b889b]">${payFilter.month?"COLLECTED · "+monthLabel(payFilter.month).toUpperCase():"TOTAL COLLECTED"}</div><div class="text-[24px] font-semibold text-[#3b4859] mt-1">${fmt(total)}</div><div class="text-[12px] text-[#7b889b]">${rows.length} payments</div></div>
    <div class="dash-card px-[24px] py-[20px]"><div class="text-[11px] font-semibold tracking-[.6px] text-[#7b889b]">OUTSTANDING</div><div class="text-[24px] font-semibold text-[#3b4859] mt-1">${fmt(state.invoices.reduce((s,i)=>s+calc(i).balance,0))}</div><div class="text-[12px] text-[#7b889b]"><button class="btn-ghost p-0" data-pgo="outstanding">View unpaid invoices →</button></div></div>
    <div class="dash-card px-[24px] py-[20px]"><div class="text-[11px] font-semibold tracking-[.6px] text-[#7b889b]">OVERDUE</div><div class="text-[24px] font-semibold text-[#eb596e] mt-1">${fmt(state.invoices.filter(i=>statusOf(i)==="overdue").reduce((s,i)=>s+calc(i).balance,0))}</div><div class="text-[12px] text-[#7b889b]">${state.invoices.filter(i=>statusOf(i)==="overdue").length} invoices past due · <button class="btn-ghost p-0" data-pgo="overdue">View →</button></div></div>
  </div>
  <div class="flex flex-wrap gap-3 mb-[14px] items-center"><select class="field w-auto" id="pay-month"><option value="">All months</option>${monthsAvail.map(m=>`<option value="${m}" ${payFilter.month===m?"selected":""}>${monthLabel(m)}</option>`).join("")}</select>
  ${payFilter.month?`<span class="chip">${monthLabel(payFilter.month)}<button id="pay-clear">✕</button></span>`:""}</div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto">${rows.length?`<table class="tbl"><thead><tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Method</th><th>Reference</th><th class="num-r">Amount</th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td>${r.date}</td><td><button class="btn-ghost p-0 font-semibold" data-open="${r.inv.id}">${esc(r.inv.number)}</button></td><td>${esc((custById(r.inv.customerId)||{}).name||"—")}</td><td>${esc(r.method)}</td><td>${esc(r.ref||"—")}</td><td class="num-r">${fmt(r.amount)}</td></tr>`).join("")}
  </tbody></table>`:`<div class="empty">No payments recorded yet.</div>`}</div>`;
  $("#pay-month").onchange=e=>{ payFilter.month=e.target.value; renderPayments(); };
  if($("#pay-clear")) $("#pay-clear").onclick=()=>{ payFilter.month=""; renderPayments(); };
  $$("#view [data-pgo]").forEach(b=>b.onclick=()=>showInvoices({status:b.dataset.pgo}));
  $$("#view [data-open]").forEach(b=>b.onclick=()=>openInvoice(b.dataset.open));
}

/* ---------- Reports ---------- */
function renderReports(){
  const byCust={};
  state.invoices.forEach(i=>{ const c=custById(i.customerId); const k=c?c.name:"Unknown"; byCust[k]=byCust[k]||{total:0,paid:0,bal:0,n:0}; const t=calc(i); byCust[k].total+=t.total; byCust[k].paid+=t.paid; byCust[k].bal+=t.balance; byCust[k].n++; });
  const top=Object.entries(byCust).sort((a,b)=>b[1].total-a[1].total).slice(0,8);
  const byType={}; state.customers.forEach(c=>{ byType[c.type]=(byType[c.type]||0)+1; });
  const overdueList=state.invoices.filter(i=>statusOf(i)==="overdue");
  $("#view").innerHTML=`
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-[20px]">
    <div class="dash-card px-[24px] pt-[22px] pb-[18px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Top customers by invoiced value</h2>
    ${top.length?`<div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Customer</th><th class="num-r">Invoices</th><th class="num-r">Invoiced</th><th class="num-r">Collected</th><th class="num-r">Outstanding</th></tr></thead><tbody>
    ${top.map(([n,v])=>`<tr><td><span class="text-[#4c84e8] font-semibold">${esc(n)}</span></td><td class="num-r">${v.n}</td><td class="num-r">${fmt(v.total)}</td><td class="num-r">${fmt(v.paid)}</td><td class="num-r">${fmt(v.bal)}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">No data yet.</div>`}</div>
    <div class="dash-card px-[24px] pt-[22px] pb-[18px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Customer mix</h2>
    ${Object.keys(byType).length?Object.entries(byType).map(([t,n])=>`<div class="flex justify-between py-[10px] border-b border-[#f0f3f8] text-[13px]"><span>${esc(t)}</span><strong>${n}</strong></div>`).join(""):`<div class="empty">No customers yet.</div>`}
    <h2 class="text-[17px] font-medium text-[#3b4859] mt-[22px] mb-[10px]">Overdue invoices (${overdueList.length})</h2>
    ${overdueList.length? overdueList.map(i=>`<div class="flex justify-between py-[10px] border-b border-[#f0f3f8] text-[13px] click-row" data-rfu="${i.id}" title="Follow up"><span><strong>${esc(i.number)}</strong> · ${esc((custById(i.customerId)||{}).name||"")} · due ${i.due}</span><strong>${fmt(calc(i).balance)}</strong></div>`).join("") : `<div class="text-[#7b889b] text-[13px]">None — well done!</div>`}
    </div>
  </div>
  <div class="dash-card px-[24px] pt-[22px] pb-[22px] mt-[20px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Export reports</h2><div class="flex gap-2 flex-wrap">
    <button class="btn btn-outline" id="r-inv">Invoices CSV</button>
    <button class="btn btn-outline" id="r-cust">Customers CSV</button>
    <button class="btn btn-outline" id="r-pay">Payments CSV</button>
    <button class="btn btn-blue" id="r-json">Full backup (JSON)</button></div></div>`;
  $("#r-inv").onclick=()=>exportInvoicesCSV(state.invoices);
  $("#r-cust").onclick=()=>downloadCSV("pgd-customers.csv",["Name","Type","Area","Phone","Email","Address","VAT No"],state.customers.map(c=>[c.name,c.type,c.area,c.phone,c.email,c.address,c.vatNo||""]));
  $("#r-pay").onclick=()=>{ const rows=[]; state.invoices.forEach(i=>(i.payments||[]).forEach(p=>rows.push([p.date,i.number,(custById(i.customerId)||{}).name||"",p.method,p.ref||"",p.amount]))); downloadCSV("pgd-payments.csv",["Date","Invoice","Customer","Method","Reference","Amount"],rows); };
  $("#r-json").onclick=exportJSON;
  $$("#view [data-rfu]").forEach(b=>b.onclick=()=>openFollowUp(b.dataset.rfu));
}

/* ---------- Settings ---------- */
function renderSettings(){
  const s=state.settings;
  $("#view").innerHTML=`
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-[20px]">
    <div class="dash-card px-[24px] pt-[22px] pb-[22px]"><div class="flex items-center justify-between gap-3 mb-[16px]"><h2 class="text-[17px] font-medium text-[#3b4859]">Company profile (shown on invoices)</h2><button class="btn btn-outline btn-sm" id="s-preview">Preview invoice</button></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label class="flabel">Company name</label><input class="field" id="s-company" value="${esc(s.company)}"></div>
        <div><label class="flabel">Tagline</label><input class="field" id="s-tagline" value="${esc(s.tagline)}"></div>
        <div class="sm:col-span-2"><label class="flabel">Address <span class="font-normal normal-case">(each line prints on its own line)</span></label><textarea class="field" id="s-address" rows="2">${esc(s.address)}</textarea></div>
        <div><label class="flabel">Contact person</label><input class="field" id="s-contact" value="${esc(s.contactName)}"></div>
        <div><label class="flabel">WhatsApp number (intl, digits only)</label><input class="field" id="s-wa" value="${esc(s.whatsapp)}"></div>
        <div><label class="flabel">Phone</label><input class="field" id="s-phone" value="${esc(s.phone)}"></div>
        <div><label class="flabel">Second phone</label><input class="field" id="s-phone2" value="${esc(s.phone2)}"></div>
        <div><label class="flabel">Email</label><input class="field" id="s-email" value="${esc(s.email)}"></div>
        <div><label class="flabel">Secondary email</label><input class="field" id="s-email2" value="${esc(s.email2)}"></div>
        <div><label class="flabel">Website</label><input class="field" id="s-web" value="${esc(s.website)}"></div>
        <div><label class="flabel">Instagram</label><input class="field" id="s-ig" value="${esc(s.instagram)}"></div>
        <div><label class="flabel">VAT number</label><input class="field" id="s-vatno" value="${esc(s.vatNumber)}"></div>
        <div><label class="flabel">Company reg. (CK) number</label><input class="field" id="s-reg" value="${esc(s.regNumber)}"></div>
        <div><label class="flabel">Default VAT rate (%)</label><input class="field" id="s-vat" type="number" min="0" step="0.1" value="${s.vatRate}"></div>
        <div><label class="flabel">Invoice number prefix</label><input class="field" id="s-prefix" value="${esc(s.invoicePrefix)}" placeholder="e.g. PGD-"></div>
        <div><label class="flabel">Next invoice number</label><input class="field" id="s-seq" type="number" min="1" step="1" value="${s.nextSeq}"></div>
      </div>
      <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Banking details</h3>
      <div id="s-banks" class="flex flex-col gap-2">${s.banks.map((b,i)=>`<div class="bank-row" data-bi="${i}">
        <div class="bank-row-h"><b>Account ${i+1}</b><button class="btn-ghost" style="color:#eb596e" data-bdel="${i}" title="Remove this account">Remove</button></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label class="flabel">Bank</label><input class="field" data-bk="bank" value="${esc(b.bank)}" placeholder="e.g. First National Bank"></div>
        <div><label class="flabel">Account type</label><input class="field" data-bk="type" value="${esc(b.type)}" placeholder="e.g. Cheque"></div>
        <div><label class="flabel">Account number</label><input class="field" data-bk="account" value="${esc(b.account)}"></div>
        <div><label class="flabel">Branch code</label><input class="field" data-bk="branch" value="${esc(b.branch)}"></div></div>
        </div>`).join("")||'<p class="text-[#99a7ba] text-[13px]">No bank accounts — the banking box is hidden on invoices.</p>'}</div>
      <button class="btn btn-outline btn-sm mt-2" id="s-bank-add">+ Add bank account</button>
      <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Payment methods <span class="font-normal text-[#7b889b] text-[12px]">(tick boxes on the invoice)</span></h3>
      <div class="flex flex-wrap gap-2 items-center" id="s-pms">${s.paymentMethods.map((m,i)=>`<span class="pm-chip">${esc(m)}<button class="pm-x" data-pmdel="${i}" title="Remove">×</button></span>`).join("")}
        <input class="field" id="s-pm-new" placeholder="New method" style="width:160px"><button class="btn btn-outline btn-sm" id="s-pm-add">+ Add</button></div>
      <div class="grid grid-cols-1 gap-4 mt-6">
        <div><label class="flabel">Terms &amp; conditions</label><textarea class="field" id="s-terms" rows="3">${esc(s.terms)}</textarea></div>
        <div><label class="flabel">Invoice footer</label><input class="field" id="s-footer" value="${esc(s.footer)}"></div>
      </div>
      <button class="btn btn-red mt-4" id="s-save">Save settings</button>
    </div>
    <div class="flex flex-col gap-[20px]">
      <div class="dash-card px-[24px] pt-[22px] pb-[22px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[10px]">Import / Export</h2>
        <p class="text-[#7b889b] text-[13px] leading-relaxed mb-4">Export a full JSON backup of all invoices, customers, products and settings — or import a backup / CSV file to restore or add data.</p>
        <div class="flex gap-2 flex-wrap">
          <button class="btn btn-blue" id="s-exp-json">Export backup (JSON)</button>
          <button class="btn btn-outline" id="s-exp-csv">Export invoices (CSV)</button>
          <button class="btn btn-outline" id="s-imp">Import file…</button>
        </div>
        <p class="text-[#7b889b] text-[12px] mt-3">CSV import: first row = headers. Recognised headers — <em>Name, Type, Area, Phone, Email, Address</em> (customers); <em>Name, SKU, Category, Price, VAT</em> (products); <em>Number, Customer, Date, Due, Total, Status</em> (invoices, matched by customer name).</p>
      </div>
      <div class="dash-card px-[24px] pt-[22px] pb-[22px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[10px]">Danger zone</h2>
        <button class="btn btn-outline" style="color:#eb596e" id="s-clear">Erase all data</button>
      </div>
    </div>
  </div>`;
  /* Read every field into settings (also used before add/remove so unsaved typing isn't lost). */
  const readForm=()=>{ const v=id=>$(id).value; const vr=parseFloat(v("#s-vat"));
    const banks=$$("#s-banks .bank-row").map(r=>{ const o={}; r.querySelectorAll("[data-bk]").forEach(x=>o[x.dataset.bk]=x.value.trim()); return o; });
    Object.assign(state.settings,{company:v("#s-company"),tagline:v("#s-tagline"),address:v("#s-address"),contactName:v("#s-contact").trim(),whatsapp:v("#s-wa").replace(/\D/g,""),
      phone:v("#s-phone"),phone2:v("#s-phone2"),email:v("#s-email"),email2:v("#s-email2"),website:v("#s-web"),instagram:v("#s-ig"),vatNumber:v("#s-vatno"),regNumber:v("#s-reg"),
      vatRate:isNaN(vr)||vr<0?15:vr,invoicePrefix:v("#s-prefix").trim(),banks,terms:v("#s-terms"),footer:v("#s-footer")});
    const seq=parseInt(v("#s-seq"),10); if(seq>0) state.settings.nextSeq=seq; };
  $("#s-save").onclick=()=>{ readForm(); const asked=state.settings.nextSeq; syncSeq(); save(); render();
    toast(state.settings.nextSeq>asked?`Settings saved. Next number kept at ${state.settings.nextSeq} (already used).`:"Settings saved."); };
  $("#s-preview").onclick=()=>{ readForm(); syncSeq(); save(); previewInvoice(); };
  $("#s-bank-add").onclick=()=>{ readForm(); state.settings.banks.push({bank:"",type:"",account:"",branch:""}); save(); renderSettings(); $$("#s-banks [data-bk=bank]").pop()?.focus(); };
  $$("[data-bdel]").forEach(b=>b.onclick=()=>{ readForm(); state.settings.banks.splice(+b.dataset.bdel,1); save(); renderSettings(); toast("Bank account removed."); });
  $("#s-pm-add").onclick=()=>{ const m=$("#s-pm-new").value.trim(); if(!m) return toast("Type a payment method first."); readForm();
    if(state.settings.paymentMethods.some(x=>x.toLowerCase()===m.toLowerCase())) return toast("That method already exists.");
    state.settings.paymentMethods.push(m); save(); renderSettings(); toast(`Payment method "${m}" added.`); };
  $("#s-pm-new").onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); $("#s-pm-add").click(); } };
  $$("[data-pmdel]").forEach(b=>b.onclick=()=>{ readForm(); state.settings.paymentMethods.splice(+b.dataset.pmdel,1); save(); renderSettings(); });
  $("#s-exp-json").onclick=exportJSON; $("#s-exp-csv").onclick=()=>exportInvoicesCSV(state.invoices); $("#s-imp").onclick=()=>$("#file-input").click();
  $("#s-clear").onclick=()=>{ if(confirm("Erase ALL data? This cannot be undone.")){ state=seed(); normalizeState(); save(); render(); toast("All data erased."); }};
}

/* ---------- Export / Import ---------- */
function download(name,content,type){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([content],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }
function downloadCSV(name,headers,rows){ const q=v=>`"${String(v??"").replace(/"/g,'""')}"`; download(name,[headers.map(q).join(","),...rows.map(r=>r.map(q).join(","))].join("\n"),"text/csv"); toast("Exported "+name); }
function exportJSON(){ download("pgd-invoice-backup-"+today()+".json",JSON.stringify(state,null,2),"application/json"); toast("Backup exported."); }
function exportInvoicesCSV(list){ downloadCSV("pgd-invoices.csv",["Number","Customer","Date","Due","Subtotal","VAT","Discount","Total","Paid","Balance","Status"],list.map(i=>{const t=calc(i);return [i.number,(custById(i.customerId)||{}).name||"",i.date,i.due,t.sub.toFixed(2),t.vat.toFixed(2),t.disc.toFixed(2),t.total.toFixed(2),t.paid.toFixed(2),t.balance.toFixed(2),statusOf(i)];})); }
function parseCSV(text){
  const rows=[]; let row=[], cell="", q=false;
  text=String(text).replace(/^\uFEFF/,"");
  for(let i=0;i<text.length;i++){ const ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){ cell+='"'; i++; } else q=false; } else cell+=ch; }
    else if(ch==='"') q=true;
    else if(ch===','){ row.push(cell); cell=""; }
    else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n') i++; row.push(cell); rows.push(row); row=[]; cell=""; }
    else cell+=ch; }
  if(cell||row.length){ row.push(cell); rows.push(row); }
  const data=rows.filter(r=>r.some(c=>c.trim()));
  if(!data.length) return [];
  const head=data[0].map(h=>h.trim().toLowerCase());
  return data.slice(1).map(r=>{ const o={}; head.forEach((h,i)=>o[h]=(r[i]||"").trim()); return o; });
}
const num=v=>{ const n=parseFloat(String(v??"").replace(/[^\d.\-]/g,"")); return isNaN(n)?0:n; };
const isoOr=(v,fb)=>/^\d{4}-\d{2}-\d{2}$/.test(v||"")?v:fb;
function importCSV(text){
  const rows=parseCSV(text); if(!rows.length) throw new Error("file is empty");
  const keys=Object.keys(rows[0]); let n=0;
  if(keys.includes("invoice")&&keys.includes("amount")){ /* payments */
    rows.forEach(row=>{ const inv=state.invoices.find(i=>i.number===row.invoice); const amt=num(row.amount); if(!inv||amt<=0) return;
      inv.payments.push({id:uid(),date:isoOr(row.date,today()),amount:amt,method:row.method||"EFT",ref:row.reference||""}); normalizeStatus(inv); n++; });
    return n+" payments imported";
  }
  if(keys.includes("number")||(keys.includes("customer")&&keys.includes("total"))){ /* invoices */
    rows.forEach(row=>{ if(row.number&&state.invoices.some(i=>i.number===row.number)) return;
      let c=state.customers.find(x=>x.name.toLowerCase()===(row.customer||"").toLowerCase());
      if(!c){ if(!row.customer) return; c={id:uid(),name:row.customer,type:"Other",phone:"",email:"",area:"",address:""}; state.customers.push(c); }
      const hasSub=keys.includes("subtotal"); const sub=hasSub?num(row.subtotal):num(row.total); const vat=hasSub?num(row.vat):0;
      const inv={id:uid(),number:row.number||nextNumber(),customerId:c.id,date:isoOr(row.date,today()),due:isoOr(row.due,isoOr(row.date,today())),
        items:[{productId:"",name:row.description||"Imported invoice",qty:1,price:sub,vat:vat>0}],discount:num(row.discount),vatRate:(sub>0&&vat>0)?Math.round(vat/sub*10000)/100:+state.settings.vatRate,payMethods:[],payDetails:"",status:(row.status||"sent").toLowerCase(),notes:"Imported",payments:[]};
      if(!["draft","sent","partial","paid","overdue"].includes(inv.status)) inv.status="sent";
      const paid=keys.includes("paid")?num(row.paid):(inv.status==="paid"?calc(inv).total:0);
      if(paid>0) inv.payments.push({id:uid(),date:inv.date,amount:paid,method:"Imported",ref:""});
      normalizeStatus(inv); state.invoices.push(inv); n++; });
    syncSeq(); return n+" invoices imported";
  }
  if(keys.includes("sku")||keys.includes("price")){
    rows.forEach(row=>{ if(!row.name) return; state.products.push({id:uid(),name:row.name,sku:row.sku||"",cat:row.category||"",price:num(row.price),vat:!/^(no|false|0|n)$/i.test(row.vat||"yes")}); n++; });
    return n+" products imported";
  }
  if(keys.includes("name")){
    rows.forEach(row=>{ if(!row.name) return; state.customers.push({id:uid(),name:row.name,type:row.type||"Other",phone:row.phone||"",email:row.email||"",area:row.area||"",address:row.address||"",vatNo:row["vat no"]||row.vatno||row["vat number"]||""}); n++; });
    return n+" customers imported";
  }
  throw new Error("unrecognised CSV headers");
}
function importJSON(text){
  const data=JSON.parse(text); if(!Array.isArray(data.invoices)||!Array.isArray(data.customers)) throw new Error("not a PGD backup file");
  state={settings:{...(data.settings||{}),productsSeeded:true},customers:data.customers,products:Array.isArray(data.products)?data.products:[],invoices:data.invoices};
  normalizeState(); return "Backup imported";
}
$("#file-input").addEventListener("change",e=>{
  const f=e.target.files[0]; if(!f) return; const r=new FileReader();
  r.onload=()=>{ try{
    const msg=/\.json$/i.test(f.name)? importJSON(r.result) : importCSV(r.result);
    save(); render(); toast(msg+".");
  }catch(err){ toast("Import failed: "+err.message); } };
  r.readAsText(f); e.target.value="";
});

/* ---------- Render ---------- */
function render(){
  ({dashboard:renderDashboard,invoices:renderInvoices,customers:renderCustomers,products:renderProducts,payments:renderPayments,reports:renderReports,settings:renderSettings})[view]();
  updateBell();
}
save(); render();
