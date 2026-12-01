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

/* ---------- Company defaults (from pgdgas.co.za) — no demo records ---------- */
const DEFAULT_SETTINGS = {
  company:"PGD Gas Distributors", tagline:"Joburg South LPG Supply",
  address:"Houthamer Rd, Devland, Johannesburg South, Gauteng, South Africa",
  phone:"073 138 2268", whatsapp:"27731382268", email:"info@pgdgas.co.za", email2:"pgas200@yahoo.com",
  instagram:"@pgd_gasdistributors", vatRate:15, vatNumber:"", bank:"", account:"", branch:"",
  terms:"Payment due within 7 days. Cylinder exchange subject to compatibility and availability. Keep cylinders upright in a well-ventilated area, away from heat and ignition sources. Use approved appliances, regulators and connections.",
  footer:"PGD Gas Distributors · Safe supply, clear communication and approved use. · pgdgas.co.za",
  nextSeq:1001
};
function seed(){ return {settings:{...DEFAULT_SETTINGS}, customers:[], products:[], invoices:[]}; }

/* ---------- State ---------- */
let state;
try{ state = JSON.parse(localStorage.getItem(LS_KEY)) || seed(); }catch(e){ state = seed(); }
state.settings = {...DEFAULT_SETTINGS, ...(state.settings||{})};
state.customers = Array.isArray(state.customers) ? state.customers : [];
state.products = Array.isArray(state.products) ? state.products : [];
state.invoices = Array.isArray(state.invoices) ? state.invoices : [];
/* Keep nextSeq above every existing PGD-#### number (after load or import). */
function syncSeq(){ let max=1000; state.invoices.forEach(i=>{ const m=String(i.number||"").match(/(\d+)\s*$/); if(m) max=Math.max(max,+m[1]); });
  state.settings.nextSeq=Math.max(+state.settings.nextSeq||1001, max+1, 1001); }
state.invoices.forEach(i=>{ i.items=Array.isArray(i.items)?i.items:[]; i.payments=Array.isArray(i.payments)?i.payments:[]; i.payments.forEach(p=>{ p.amount=+p.amount||0; p.id=p.id||uid(); }); });
syncSeq();
function save(){ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
const custById = id => state.customers.find(c=>c.id===id);
const prodById = id => state.products.find(p=>p.id===id);

/* ---------- Invoice math ---------- */
function calc(inv){
  const rate = state.settings.vatRate/100;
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
function peekNumber(){ syncSeq(); return "PGD-" + state.settings.nextSeq; }
function nextNumber(){ syncSeq(); return "PGD-" + (state.settings.nextSeq++); }
/* Validate + write one invoice to state and storage. Returns false (with toast) if invalid. */
function persistInvoice(inv){
  if(!inv.customerId || !custById(inv.customerId)){ toast("Select a customer — use + Customer to add one."); return false; }
  inv.items=inv.items.filter(i=>i.name.trim()||i.price);
  if(!inv.items.length){ inv.items=[{productId:"",name:"",qty:1,price:0,vat:true}]; toast("Add at least one line item with a description."); return false; }
  if(inv.items.some(i=>!i.name.trim())){ toast("Every line item needs a description."); return false; }
  if(!inv.date){ toast("Set an issue date."); return false; }
  if(!inv.due) inv.due=inv.date;
  const clash=state.invoices.find(i=>i.id!==inv.id && i.number===inv.number);
  if(clash){ inv.number=nextNumber(); toast("Number already used — reassigned to "+inv.number); }
  else if(inv.number==="PGD-"+state.settings.nextSeq) state.settings.nextSeq++;
  syncSeq(); normalizeStatus(inv);
  const ix=state.invoices.findIndex(i=>i.id===inv.id);
  const copy=JSON.parse(JSON.stringify(inv));
  if(ix>=0) state.invoices[ix]=copy; else state.invoices.push(copy);
  save(); return true;
}

/* ---------- Toast ---------- */
let toastT;
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove("show"),2600); }

/* ---------- Router ---------- */
let view="dashboard", editingId=null, filter={q:"",status:"all",from:"",to:""};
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
$("#global-search").addEventListener("keydown",e=>{ if(e.key==="Enter"){ filter.q=e.target.value; go("invoices"); }});
$("#bell-btn").onclick=()=>{ filter.status="overdue"; go("invoices"); };

/* ---------- Dashboard ---------- */
function renderDashboard(){
  const invs=state.invoices;
  const totalInvoiced=invs.reduce((s,i)=>s+calc(i).total,0);
  const collected=invs.reduce((s,i)=>s+calc(i).paid,0);
  const overdueVal=invs.filter(i=>statusOf(i)==="overdue").reduce((s,i)=>s+calc(i).balance,0);
  const dueVal=invs.filter(i=>["sent","partial"].includes(statusOf(i))).reduce((s,i)=>s+calc(i).balance,0);
  const hasData=invs.length>0;

  /* Donut segments — shares of invoiced value, always sum to 100% */
  const pct = v => totalInvoiced>0 ? Math.max(0, v/totalInvoiced*100) : 0;
  const draftVal = Math.max(0, totalInvoiced - collected - dueVal - overdueVal);
  const segs=[
    {label:"Paid", color:"#4ed3a5", pct:pct(collected)},
    {label:"Due Date", color:"#f6a042", pct:pct(dueVal)},
    {label:"Overdue", color:"#eb596e", pct:pct(overdueVal)},
    {label:"Invoiced", color:"#4585eb", pct:pct(draftVal)}
  ];
  const donut = donutSVG(segs);

  /* Payments bar chart — last 6 months collected */
  const months=[]; const now=new Date();
  for(let k=5;k>=0;k--){ const d=new Date(now.getFullYear(),now.getMonth()-k,1); months.push({key:d.toISOString().slice(0,7), label:d.toLocaleDateString("en-ZA",{month:"short"})}); }
  const vals=months.map(m=>invs.filter(i=>i.date.slice(0,7)===m.key).reduce((s,i)=>s+calc(i).paid,0));
  const maxV=Math.max(...vals,1);
  const step = maxV>=1000 ? 1000 : maxV>=100 ? 100 : 10;
  const yTicks=[1,.75,.5,.25,0].map(f=>Math.round(maxV*f/step)*step);

  /* Top paying customers */
  const byCust={};
  invs.forEach(i=>{ const c=custById(i.customerId); if(!c) return; byCust[c.id]=byCust[c.id]||{name:c.name,paid:0}; byCust[c.id].paid+=calc(i).paid; });
  const topCust=Object.values(byCust).sort((a,b)=>b.paid-a.paid).slice(0,5);

  /* Top selling products */
  const byProd={};
  invs.forEach(i=>i.items.forEach(it=>{ byProd[it.name]=byProd[it.name]||{name:it.name,price:it.price,rev:0,qty:0}; byProd[it.name].rev+=(+it.qty||0)*(+it.price||0); byProd[it.name].qty+=+it.qty||0; }));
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
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span class="text-[20px] font-semibold text-[#3b4859] tracking-[-0.01em] leading-tight">${fmtShort(totalInvoiced)}</span>
              <span class="text-[13px] text-[#99a7ba] mt-[3px]">invoiced</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-[4px] px-[2px]">
            ${segs.map(s=>`<div class="flex items-center gap-[7px]"><span class="w-[11px] h-[11px] rounded-[3px] inline-block shrink-0" style="background:${s.color}"></span><span class="text-[11.5px] font-medium text-[#5a687c]">${s.label}</span></div>`).join("")}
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
                  ${vals.map((v,i)=>`<div class="flex justify-center h-full items-end"><div class="w-[16px] bg-[#52d6a6] rounded-t-[6px] transition-opacity hover:opacity-90" style="height:${Math.max(2,v/maxV*100)}%" title="${months[i].label}: ${fmt(v)}"></div></div>`).join("")}
                </div>
              </div>
            </div>
            <div class="flex mt-[12px]">
              <div class="w-[44px] shrink-0"></div>
              <div class="flex-1 grid grid-cols-6 px-[6px] text-center text-[11.5px] font-medium text-[#5a687c]">${months.map(m=>`<span>${m.label}</span>`).join("")}</div>
            </div>
          </div>
        </section>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-[20px]">
        <section class="dash-card px-[24px] pt-[22px] pb-[18px] flex flex-col justify-between">
          <h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Top Paying Customers</h2>
          ${topCust.length?`<div class="divide-y divide-[#f0f3f8]">${topCust.map((c,i)=>`
            <div class="py-[13.5px] flex items-center justify-between text-[12.5px]">
              <div class="flex items-center gap-[18px] min-w-0"><span class="w-[12px] text-[#6c7a8e] font-medium shrink-0">${i+1}</span><span class="text-[#4c84e8] font-medium truncate">${esc(c.name)}</span></div>
              <span class="text-[#3b4859] font-medium tabular-nums ml-3 shrink-0">${fmt(c.paid)}</span>
            </div>`).join("")}</div>`:`<div class="empty">No payments yet.</div>`}
        </section>

        <section class="dash-card px-[24px] pt-[22px] pb-[18px] flex flex-col justify-between">
          <h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Top Selling Services/Products</h2>
          ${topProd.length?`<div class="divide-y divide-[#f0f3f8]">${topProd.map((p,i)=>`
            <div class="py-[13.5px] flex items-center justify-between text-[12.5px] gap-2">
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
  updateBell();
}
function donutSVG(segs){
  const r=78, C=2*Math.PI*r; let off=0;
  const circles=segs.filter(s=>s.pct>0.5).map(s=>{ const len=s.pct/100*C; const el=`<circle cx="100" cy="100" r="${r}" fill="none" stroke="${s.color}" stroke-width="16" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`; off+=len; return el; }).join("");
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
    <div class="flex-1 min-w-0 border border-[#e6ecf5] rounded-[5px] px-[13px] py-[9px] bg-white">
      <div class="text-[12.5px] font-semibold text-[#3b4859] leading-snug">${titles[e.type]}</div>
      <p class="text-[11px] text-[#6c7a8e] leading-[1.45] mt-[2px] break-words">
        Invoice <span class="text-[#4585eb] font-medium">${esc(e.inv.number)}</span> of <strong class="font-semibold text-[#3b4859]">${fmt(e.amount)}</strong>${c?` for ${esc(c.name)}`:""}${e.type==="paid"?" has been paid and added to your account.":e.type==="sent"?" has been sent to the customer.":" has been generated and is ready to be sent."}
      </p>
    </div>
  </div>`;
}
function updateBell(){
  const n=state.invoices.filter(i=>statusOf(i)==="overdue").length;
  const b=$("#bell-badge"); b.textContent=n; b.classList.toggle("show",n>0); b.classList.toggle("hidden",n===0);
}

/* ---------- Invoices list ---------- */
function renderInvoices(){
  let list=[...state.invoices].sort((a,b)=>b.date.localeCompare(a.date)||b.number.localeCompare(a.number));
  if(filter.status!=="all") list=list.filter(i=>statusOf(i)===filter.status);
  if(filter.from) list=list.filter(i=>i.date>=filter.from);
  if(filter.to) list=list.filter(i=>i.date<=filter.to);
  if(filter.q){ const q=filter.q.toLowerCase(); list=list.filter(i=>i.number.toLowerCase().includes(q)||(custById(i.customerId)||{}).name?.toLowerCase().includes(q)); }
  $("#view").innerHTML=`
  <div class="flex flex-wrap gap-3 mb-[18px] items-center">
    <input class="field flex-1 min-w-[180px]" id="f-q" placeholder="Search invoice # or customer…" value="${esc(filter.q)}">
    <select class="field w-auto" id="f-status"><option value="all">All statuses</option>${["draft","sent","partial","paid","overdue"].map(s=>`<option ${filter.status===s?"selected":""}>${s}</option>`).join("")}</select>
    <input type="date" class="field w-auto" id="f-from" value="${filter.from}">
    <input type="date" class="field w-auto" id="f-to" value="${filter.to}">
    <button class="btn btn-red" id="f-new">+ New Invoice</button>
    <button class="btn btn-outline" id="f-csv">Export CSV</button>
  </div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto">
  ${list.length? `<table class="tbl"><thead><tr><th>Invoice</th><th>Customer</th><th>Issued</th><th>Due</th><th class="num-r">Total</th><th class="num-r">Paid</th><th class="num-r">Balance</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(i=>{const c=custById(i.customerId);const t=calc(i);const st=statusOf(i);return `<tr>
    <td><span class="text-[#4c84e8] font-semibold">${esc(i.number)}</span></td><td>${esc(c?c.name:"—")}<div class="text-[12px] text-[#7b889b]">${esc(c?c.area||"":"")}</div></td>
    <td>${i.date}</td><td>${i.due}</td><td class="num-r">${fmt(t.total)}</td><td class="num-r">${fmt(t.paid)}</td><td class="num-r"><strong>${fmt(t.balance)}</strong></td>
    <td><span class="pill ${st}">${st}</span></td>
    <td style="white-space:nowrap"><button class="btn-ghost" data-open="${i.id}">Open</button>
    <button class="btn-ghost" data-pdf="${i.id}">PDF</button>
    <button class="btn-ghost" style="color:#eb596e" data-del="${i.id}">Delete</button></td></tr>`;}).join("")}
  </tbody></table>` : `<div class="empty">No invoices found. <button class="btn-ghost" onclick="openInvoice()">Create your first invoice →</button></div>`}
  </div>`;
  $("#f-q").oninput=e=>{filter.q=e.target.value;renderInvoices();const el=$("#f-q");el.focus();el.setSelectionRange(el.value.length,el.value.length);};
  $("#f-status").onchange=e=>{filter.status=e.target.value;renderInvoices();};
  $("#f-from").onchange=e=>{filter.from=e.target.value;renderInvoices();};
  $("#f-to").onchange=e=>{filter.to=e.target.value;renderInvoices();};
  $("#f-new").onclick=()=>openInvoice();
  $("#f-csv").onclick=()=>exportInvoicesCSV(list);
  $$("[data-open]").forEach(b=>b.onclick=()=>openInvoice(b.dataset.open));
  $$("[data-pdf]").forEach(b=>b.onclick=()=>printInvoice(b.dataset.pdf));
  $$("[data-del]").forEach(b=>b.onclick=()=>{ if(confirm("Delete this invoice?")){ state.invoices=state.invoices.filter(i=>i.id!==b.dataset.del); save(); render(); toast("Invoice deleted."); }});
}

/* ---------- Invoice editor ---------- */
function openInvoice(id){
  editingId=id||null;
  const inv=id? JSON.parse(JSON.stringify(state.invoices.find(i=>i.id===id))) : {id:uid(),number:peekNumber(),customerId:state.customers[0]?.id||"",date:today(),due:addDays(today(),7),items:[{productId:"",name:"",qty:1,price:0,vat:true}],discount:0,status:"draft",notes:"",payments:[]};
  $("#modal-title").textContent=id? "Invoice "+inv.number : "New Invoice";
  $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  renderEditor(inv);
}
function closeModal(){ $("#modal").classList.remove("open"); $("#modal").classList.add("hidden"); editingId=null; }
$("#modal-close").onclick=closeModal;
$("#modal").addEventListener("click",e=>{ if(e.target.id==="modal") closeModal(); });

function renderEditor(inv){
  const custOpts=state.customers.map(c=>`<option value="${c.id}" ${inv.customerId===c.id?"selected":""}>${esc(c.name)} (${esc(c.type)})</option>`).join("");
  const prodOpts=state.products.map(p=>`<option value="${p.id}">${esc(p.name)} — ${fmt(p.price)}</option>`).join("");
  $("#modal-body").innerHTML=`
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div><label class="flabel">Invoice number</label><input class="field" id="e-number" value="${esc(inv.number)}"></div>
    <div><label class="flabel">Status</label><select class="field" id="e-status">${["draft","sent","paid","partial","overdue"].map(s=>`<option ${inv.status===s?"selected":""}>${s}</option>`).join("")}</select></div>
    <div><label class="flabel">Customer</label>
      <div class="flex gap-2"><select class="field" id="e-customer">${custOpts||'<option value="">— No customers yet —</option>'}</select>
      <button class="btn btn-outline btn-sm shrink-0" id="e-add-cust" title="Add a new customer">+ Customer</button></div></div>
    <div><label class="flabel">Issue date</label><input type="date" class="field" id="e-date" value="${inv.date}"></div>
    <div><label class="flabel">Due date</label><input type="date" class="field" id="e-due" value="${inv.due}"></div>
    <div><label class="flabel">Notes</label><input class="field" id="e-notes" value="${esc(inv.notes||"")}" placeholder="e.g. Cylinder exchange — 14kg"></div>
  </div>
  <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Line items</h3>
  <div class="overflow-x-auto"><table class="tbl"><thead><tr><th style="width:38%">Item</th><th>Qty</th><th>Unit price</th><th>VAT</th><th class="num-r">Line total</th><th></th></tr></thead>
  <tbody id="e-items">${inv.items.map((it,idx)=>itemRow(it,idx,prodOpts)).join("")}</tbody></table></div>
  <button class="btn btn-outline btn-sm mt-3" id="e-add">+ Add item</button>
  <div class="ml-auto w-[300px] max-w-full mt-4">
    <div class="flex justify-between py-1 text-[13.5px]"><span>Subtotal</span><span id="t-sub"></span></div>
    <div class="flex justify-between py-1 text-[13.5px]"><span>VAT (${state.settings.vatRate}%)</span><span id="t-vat"></span></div>
    <div class="flex justify-between py-1 text-[13.5px] items-center"><span>Discount</span><input id="e-discount" class="field" style="width:110px;text-align:right" type="number" min="0" step="0.01" value="${inv.discount||0}"></div>
    <div class="flex justify-between py-2 text-[17px] font-bold text-[#3b4859] border-t-2 border-[#4374e0] mt-1"><span>Total</span><span id="t-total"></span></div>
    <div class="flex justify-between py-1 text-[13.5px]"><span>Paid</span><span id="t-paid"></span></div>
    <div class="flex justify-between py-1 text-[13.5px]"><span>Balance due</span><strong id="t-bal"></strong></div>
  </div>
  <h3 class="text-[14px] font-semibold text-[#3b4859] mt-6 mb-2">Payments received</h3>
  <div id="e-payments">${(inv.payments||[]).map(p=>`<div class="flex gap-2 mb-2 items-center text-[13px] pay-row"><input class="field w-auto" type="date" value="${p.date}" disabled><input class="field" style="width:110px" value="${esc(p.method||"EFT")}" disabled><input class="field" style="width:130px" value="${fmt(p.amount)}" disabled><span class="text-[#7b889b] flex-1">${esc(p.ref||"")}</span><button class="btn-ghost pay-del" style="color:#eb596e" data-pid="${p.id}" title="Remove payment">✕</button></div>`).join("")||'<div class="text-[#7b889b] text-[13px]">No payments recorded yet.</div>'}</div>
  <div class="flex gap-2 flex-wrap mt-2">
    <input type="date" class="field w-auto" id="e-pay-date" value="${today()}">
    <input type="number" class="field" id="e-pay-amt" placeholder="Amount" style="width:140px" min="0" step="0.01">
    <select class="field" id="e-pay-method" style="width:130px"><option>EFT</option><option>Cash</option><option>Card</option><option>SnapScan</option><option>Other</option></select>
    <input class="field" id="e-pay-ref" placeholder="Reference (optional)" style="width:190px">
    <button class="btn btn-blue btn-sm" id="e-pay-add">Record payment</button>
    <button class="btn btn-outline btn-sm" id="e-pay-full">Pay full balance</button>
  </div>
  <div class="flex gap-2 justify-end mt-6 flex-wrap">
    <button class="btn btn-outline" id="e-wa">Send via WhatsApp</button>
    <button class="btn btn-outline" id="e-pdf">Print / PDF</button>
    <button class="btn btn-red" id="e-save">Save invoice</button>
  </div>`;
  const collect=()=>{ inv.number=$("#e-number").value.trim()||inv.number; inv.status=$("#e-status").value;
    inv.customerId=$("#e-customer").value; inv.date=$("#e-date").value; inv.due=$("#e-due").value; inv.notes=$("#e-notes").value;
    inv.discount=+($("#e-discount")?.value||0);
    inv.items=$$("#e-items tr").map(tr=>({productId:tr.dataset.pid||"",name:tr.querySelector(".it-name").value,qty:+tr.querySelector(".it-qty").value||0,price:+tr.querySelector(".it-price").value||0,vat:tr.querySelector(".it-vat").checked})); };
  const refresh=()=>{ collect(); const t=calc(inv);
    $("#t-sub").textContent=fmt(t.sub); $("#t-vat").textContent=fmt(t.vat);
    $("#t-total").textContent=fmt(t.total); $("#t-paid").textContent=fmt(t.paid); $("#t-bal").textContent=fmt(t.balance);
    $$("#e-items tr").forEach(tr=>{ tr.querySelector(".it-line").textContent=fmt((+tr.querySelector(".it-qty").value||0)*(+tr.querySelector(".it-price").value||0)); }); };
  /* Single handler assignment — never stacks, discount input never re-created (focus safe). */
  $("#modal-body").oninput=e=>{ if(e.target.closest("#e-items")||e.target.id==="e-discount") refresh(); };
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
    const stored=persistInvoice(inv); renderEditor(inv); if(stored){ editingId=inv.id; $("#modal-title").textContent="Invoice "+inv.number; render(); }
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
    closeModal(); render(); toast("Invoice "+inv.number+" saved."); };
  $("#e-pdf").onclick=()=>{ collect(); if(!persistInvoice(inv)) return; editingId=inv.id; render(); printInvoice(inv.id); };
  $("#e-wa").onclick=()=>{ collect(); const c=custById(inv.customerId); const t=calc(inv);
    const lines=inv.items.map(i=>`• ${i.name} x${i.qty} — ${fmt(i.qty*i.price)}`).join("\n");
    const msg=`Hi ${c?c.name:"there"},\n\nInvoice ${inv.number} from PGD Gas Distributors\n${lines}\n\nTotal: ${fmt(t.total)}\nPaid: ${fmt(t.paid)}\nBalance due: ${fmt(t.balance)}\nDue date: ${inv.due}\n\nThank you for your business!\nPGD Gas Distributors · 073 138 2268 · info@pgdgas.co.za`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`,"_blank"); };
  refresh();
}
function itemRow(it,idx,prodOpts){
  return `<tr data-pid="${esc(it.productId||"")}">
    <td><select class="field it-prod mb-1"><option value="">— Choose product —</option>${prodOpts}</select>
    <input class="field it-name" value="${esc(it.name)}" placeholder="Description"></td>
    <td><input class="field it-qty" type="number" min="0" step="any" value="${it.qty}"></td>
    <td><input class="field it-price" type="number" min="0" step="0.01" value="${it.price}"></td>
    <td><input class="it-vat" type="checkbox" ${it.vat?"checked":""} style="width:auto"></td>
    <td class="num-r it-line">${fmt((+it.qty||0)*(+it.price||0))}</td>
    <td><button class="btn-ghost it-del" style="color:#eb596e" data-idx="${idx}" title="Remove line">✕</button></td></tr>`;
}

/* ---------- Print / PDF invoice ---------- */
function printInvoice(id){
  const inv=state.invoices.find(i=>i.id===id); if(!inv) return;
  const c=custById(inv.customerId)||{}; const t=calc(inv); const st=statusOf(inv); const s=state.settings;
  $("#print-area").innerHTML=`<div class="inv">
    <div class="inv-head"><img src="logo.png?v=3" alt="PGD Gas Distributors">
      <div><div class="inv-title">INVOICE</div><div style="text-align:right;font-size:15px;font-weight:700">${esc(inv.number)}</div>
      ${st==="paid"?'<div style="text-align:right;margin-top:6px"><span class="paid-stamp">PAID</span></div>':""}</div></div>
    <div class="inv-meta">
      <div><h4>From</h4><strong>${esc(s.company)}</strong><br>${esc(s.tagline)}<br>${esc(s.address)}<br>Tel: ${esc(s.phone)} · ${esc(s.email)}${s.vatNumber?`<br>VAT No: ${esc(s.vatNumber)}`:""}</div>
      <div><h4>Billed to</h4><strong>${esc(c.name||"")}</strong><br>${esc(c.address||"")}<br>${esc(c.area||"")}<br>${esc(c.phone||"")}${c.email?`<br>${esc(c.email)}`:""}</div>
      <div><h4>Details</h4>Issued: ${inv.date}<br>Due: ${inv.due}<br>Status: <strong>${st.toUpperCase()}</strong></div>
    </div>
    <table><thead><tr><th>#</th><th>Description</th><th class="num-r">Qty</th><th class="num-r">Unit price</th><th class="num-r">Amount</th></tr></thead><tbody>
    ${inv.items.map((it,i)=>`<tr><td>${i+1}</td><td>${esc(it.name)}${it.vat?` <span style="color:#5b6b82;font-size:10px">(VAT)</span>`:""}</td><td class="num-r">${it.qty}</td><td class="num-r">${fmt(it.price)}</td><td class="num-r">${fmt((+it.qty||0)*(+it.price||0))}</td></tr>`).join("")}
    </tbody></table>
    <div class="tot"><div class="row"><span>Subtotal</span><span>${fmt(t.sub)}</span></div>
    <div class="row"><span>VAT (${s.vatRate}%)</span><span>${fmt(t.vat)}</span></div>
    ${t.disc?`<div class="row"><span>Discount</span><span>-${fmt(t.disc)}</span></div>`:""}
    <div class="row grand"><span>Total due</span><span>${fmt(t.total)}</span></div>
    <div class="row"><span>Paid</span><span>${fmt(t.paid)}</span></div>
    <div class="row"><span><strong>Balance</strong></span><strong>${fmt(t.balance)}</strong></div></div>
    ${inv.notes?`<p style="font-size:12.5px"><strong>Notes:</strong> ${esc(inv.notes)}</p>`:""}
    ${s.bank?`<p style="font-size:12.5px"><strong>Bank:</strong> ${esc(s.bank)} · Acc: ${esc(s.account)}${s.branch?` · Branch: ${esc(s.branch)}`:""}</p>`:""}
    <div class="inv-foot"><strong>Terms:</strong> ${esc(s.terms)}<br><strong>Safety:</strong> Keep cylinders upright in a well-ventilated area, away from heat and ignition sources. Use approved appliances, regulators and connections, and follow manufacturer instructions.<br>${esc(s.footer)} · ${esc(s.instagram)}</div>
  </div>`;
  setTimeout(()=>window.print(),60);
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
      return `<tr><td><span class="text-[#4c84e8] font-semibold">${esc(c.name)}</span></td><td>${esc(c.type)}</td><td>${esc(c.area)}</td><td>${esc(c.phone)}</td><td>${esc(c.email)}</td><td class="num-r">${invs.length}</td><td class="num-r">${fmt(out)}</td>
      <td style="white-space:nowrap"><button class="btn-ghost" data-edit="${c.id}">Edit</button><button class="btn-ghost" style="color:#eb596e" data-del="${c.id}">Delete</button></td></tr>`;}).join("")}
    </tbody></table>`:`<div class="empty">No customers yet. <button class="btn-ghost" onclick="editCustomer()">Add your first customer →</button></div>`;
    $$("[data-edit]").forEach(b=>b.onclick=()=>editCustomer(b.dataset.edit));
    $$("[data-del]").forEach(b=>b.onclick=()=>{ const n=state.invoices.filter(i=>i.customerId===b.dataset.del).length;
      if(n) return toast(`Can't delete — customer has ${n} invoice(s). Delete those first.`);
      if(confirm("Delete this customer?")){ state.customers=state.customers.filter(c=>c.id!==b.dataset.del); save(); draw($("#c-q").value); toast("Customer deleted."); }}); };
  $("#c-q").oninput=e=>draw(e.target.value); draw("");
  $("#c-new").onclick=()=>editCustomer();
  $("#c-csv").onclick=()=>downloadCSV("pgd-customers.csv",["Name","Type","Area","Phone","Email","Address"],state.customers.map(c=>[c.name,c.type,c.area,c.phone,c.email,c.address]));
}
function editCustomer(id,onSaved,onCancel){
  const c=id? {...state.customers.find(x=>x.id===id)} : {id:uid(),name:"",type:"Home",phone:"",email:"",area:"",address:""};
  $("#modal-title").textContent=id?"Edit Customer":"New Customer"; $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  $("#modal-body").innerHTML=`<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="sm:col-span-2"><label class="flabel">Name / Business</label><input class="field" id="cu-name" value="${esc(c.name)}"></div>
    <div><label class="flabel">Type</label><select class="field" id="cu-type">${["Home","Restaurant","Caterer","Trade","Other"].map(t=>`<option ${c.type===t?"selected":""}>${t}</option>`).join("")}</select></div>
    <div><label class="flabel">Area / Suburb</label><input class="field" id="cu-area" value="${esc(c.area)}" placeholder="e.g. Devland"></div>
    <div><label class="flabel">Phone</label><input class="field" id="cu-phone" value="${esc(c.phone)}"></div>
    <div><label class="flabel">Email</label><input class="field" id="cu-email" value="${esc(c.email)}"></div>
    <div class="sm:col-span-2"><label class="flabel">Address</label><input class="field" id="cu-address" value="${esc(c.address)}"></div></div>
  <div class="flex justify-end gap-2 mt-6">${onCancel?'<button class="btn btn-outline" id="cu-cancel">Back to invoice</button>':""}<button class="btn btn-red" id="cu-save">Save customer</button></div>`;
  if(onCancel) $("#cu-cancel").onclick=onCancel;
  $("#cu-save").onclick=()=>{ c.name=$("#cu-name").value.trim(); if(!c.name) return toast("Enter a name.");
    c.type=$("#cu-type").value; c.area=$("#cu-area").value; c.phone=$("#cu-phone").value; c.email=$("#cu-email").value; c.address=$("#cu-address").value;
    const ix=state.customers.findIndex(x=>x.id===c.id); if(ix>=0) state.customers[ix]=c; else state.customers.push(c);
    save(); if(onSaved){ onSaved(c.id); toast("Customer added."); } else { closeModal(); render(); toast("Customer saved."); } };
}

/* ---------- Products ---------- */
function renderProducts(){
  $("#view").innerHTML=`<div class="flex flex-wrap gap-3 mb-[18px] items-center">
    <button class="btn btn-red" id="p-new">+ Add Product / Service</button>
    <button class="btn btn-outline" id="p-csv">Export CSV</button></div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto">${state.products.length?`<table class="tbl"><thead><tr><th>Item</th><th>SKU</th><th>Category</th><th class="num-r">Price</th><th>VAT</th><th></th></tr></thead><tbody>
  ${state.products.map(p=>`<tr><td><span class="text-[#4c84e8] font-semibold">${esc(p.name)}</span></td><td>${esc(p.sku)}</td><td>${esc(p.cat)}</td><td class="num-r">${fmt(p.price)}</td><td>${p.vat?"Yes":"No"}</td>
  <td style="white-space:nowrap"><button class="btn-ghost" data-edit="${p.id}">Edit</button><button class="btn-ghost" style="color:#eb596e" data-del="${p.id}">Delete</button></td></tr>`).join("")}
  </tbody></table>`:`<div class="empty">No products yet. <button class="btn-ghost" onclick="editProduct()">Add your first product →</button></div>`}</div>`;
  $("#p-new").onclick=()=>editProduct();
  $("#p-csv").onclick=()=>downloadCSV("pgd-products.csv",["Name","SKU","Category","Price","VAT"],state.products.map(p=>[p.name,p.sku,p.cat,p.price,p.vat?"Yes":"No"]));
  $$("[data-edit]").forEach(b=>b.onclick=()=>editProduct(b.dataset.edit));
  $$("[data-del]").forEach(b=>b.onclick=()=>{ if(confirm("Delete this product?")){ state.products=state.products.filter(p=>p.id!==b.dataset.del); save(); render(); }});
}
function editProduct(id){
  const p=id? {...state.products.find(x=>x.id===id)} : {id:uid(),name:"",sku:"",price:0,vat:true,cat:"Cylinders"};
  $("#modal-title").textContent=id?"Edit Product":"New Product / Service"; $("#modal").classList.add("open"); $("#modal").classList.remove("hidden");
  $("#modal-body").innerHTML=`<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="sm:col-span-2"><label class="flabel">Name</label><input class="field" id="pr-name" value="${esc(p.name)}" placeholder="e.g. LPG Cylinder 14kg — Filled"></div>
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
  const rows=[];
  state.invoices.forEach(i=>{(i.payments||[]).forEach(p=>rows.push({inv:i,...p}));});
  rows.sort((a,b)=>b.date.localeCompare(a.date));
  const total=rows.reduce((s,r)=>s+(+r.amount||0),0);
  $("#view").innerHTML=`
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-[20px] mb-[20px]">
    <div class="dash-card px-[24px] py-[20px]"><div class="text-[11px] font-semibold tracking-[.6px] text-[#7b889b]">TOTAL COLLECTED</div><div class="text-[24px] font-semibold text-[#3b4859] mt-1">${fmt(total)}</div><div class="text-[12px] text-[#7b889b]">${rows.length} payments</div></div>
    <div class="dash-card px-[24px] py-[20px]"><div class="text-[11px] font-semibold tracking-[.6px] text-[#7b889b]">OUTSTANDING</div><div class="text-[24px] font-semibold text-[#3b4859] mt-1">${fmt(state.invoices.reduce((s,i)=>s+calc(i).balance,0))}</div><div class="text-[12px] text-[#7b889b]">Across open invoices</div></div>
    <div class="dash-card px-[24px] py-[20px]"><div class="text-[11px] font-semibold tracking-[.6px] text-[#7b889b]">OVERDUE</div><div class="text-[24px] font-semibold text-[#eb596e] mt-1">${fmt(state.invoices.filter(i=>statusOf(i)==="overdue").reduce((s,i)=>s+calc(i).balance,0))}</div><div class="text-[12px] text-[#7b889b]">${state.invoices.filter(i=>statusOf(i)==="overdue").length} invoices past due</div></div>
  </div>
  <div class="dash-card px-[8px] py-[4px] overflow-x-auto">${rows.length?`<table class="tbl"><thead><tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Method</th><th>Reference</th><th class="num-r">Amount</th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td>${r.date}</td><td><span class="text-[#4c84e8] font-semibold">${esc(r.inv.number)}</span></td><td>${esc((custById(r.inv.customerId)||{}).name||"—")}</td><td>${esc(r.method)}</td><td>${esc(r.ref||"—")}</td><td class="num-r">${fmt(r.amount)}</td></tr>`).join("")}
  </tbody></table>`:`<div class="empty">No payments recorded yet.</div>`}</div>`;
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
    ${overdueList.length? overdueList.map(i=>`<div class="flex justify-between py-[10px] border-b border-[#f0f3f8] text-[13px]"><span><strong>${esc(i.number)}</strong> · ${esc((custById(i.customerId)||{}).name||"")} · due ${i.due}</span><strong>${fmt(calc(i).balance)}</strong></div>`).join("") : `<div class="text-[#7b889b] text-[13px]">None — well done!</div>`}
    </div>
  </div>
  <div class="dash-card px-[24px] pt-[22px] pb-[22px] mt-[20px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[14px]">Export reports</h2><div class="flex gap-2 flex-wrap">
    <button class="btn btn-outline" id="r-inv">Invoices CSV</button>
    <button class="btn btn-outline" id="r-cust">Customers CSV</button>
    <button class="btn btn-outline" id="r-pay">Payments CSV</button>
    <button class="btn btn-blue" id="r-json">Full backup (JSON)</button></div></div>`;
  $("#r-inv").onclick=()=>exportInvoicesCSV(state.invoices);
  $("#r-cust").onclick=()=>downloadCSV("pgd-customers.csv",["Name","Type","Area","Phone","Email","Address"],state.customers.map(c=>[c.name,c.type,c.area,c.phone,c.email,c.address]));
  $("#r-pay").onclick=()=>{ const rows=[]; state.invoices.forEach(i=>(i.payments||[]).forEach(p=>rows.push([p.date,i.number,(custById(i.customerId)||{}).name||"",p.method,p.ref||"",p.amount]))); downloadCSV("pgd-payments.csv",["Date","Invoice","Customer","Method","Reference","Amount"],rows); };
  $("#r-json").onclick=exportJSON;
}

/* ---------- Settings ---------- */
function renderSettings(){
  const s=state.settings;
  $("#view").innerHTML=`
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-[20px]">
    <div class="dash-card px-[24px] pt-[22px] pb-[22px]"><h2 class="text-[17px] font-medium text-[#3b4859] mb-[16px]">Company profile (shown on invoices)</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label class="flabel">Company name</label><input class="field" id="s-company" value="${esc(s.company)}"></div>
        <div><label class="flabel">Tagline</label><input class="field" id="s-tagline" value="${esc(s.tagline)}"></div>
        <div class="sm:col-span-2"><label class="flabel">Address</label><input class="field" id="s-address" value="${esc(s.address)}"></div>
        <div><label class="flabel">Phone</label><input class="field" id="s-phone" value="${esc(s.phone)}"></div>
        <div><label class="flabel">Email</label><input class="field" id="s-email" value="${esc(s.email)}"></div>
        <div><label class="flabel">Secondary email</label><input class="field" id="s-email2" value="${esc(s.email2)}"></div>
        <div><label class="flabel">Instagram</label><input class="field" id="s-ig" value="${esc(s.instagram)}"></div>
        <div><label class="flabel">VAT rate (%)</label><input class="field" id="s-vat" type="number" step="0.1" value="${s.vatRate}"></div>
        <div><label class="flabel">VAT number</label><input class="field" id="s-vatno" value="${esc(s.vatNumber)}"></div>
        <div><label class="flabel">Bank</label><input class="field" id="s-bank" value="${esc(s.bank)}"></div>
        <div><label class="flabel">Account number</label><input class="field" id="s-acc" value="${esc(s.account)}"></div>
        <div><label class="flabel">Branch code</label><input class="field" id="s-branch" value="${esc(s.branch)}"></div>
        <div class="sm:col-span-2"><label class="flabel">Terms &amp; conditions</label><textarea class="field" id="s-terms" rows="3">${esc(s.terms)}</textarea></div>
        <div class="sm:col-span-2"><label class="flabel">Invoice footer</label><input class="field" id="s-footer" value="${esc(s.footer)}"></div>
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
  $("#s-save").onclick=()=>{ Object.assign(state.settings,{company:$("#s-company").value,tagline:$("#s-tagline").value,address:$("#s-address").value,phone:$("#s-phone").value,email:$("#s-email").value,email2:$("#s-email2").value,instagram:$("#s-ig").value,vatRate:Math.max(0,isNaN(parseFloat($("#s-vat").value))?15:parseFloat($("#s-vat").value)),vatNumber:$("#s-vatno").value,bank:$("#s-bank").value,account:$("#s-acc").value,branch:$("#s-branch").value,terms:$("#s-terms").value,footer:$("#s-footer").value}); save(); render(); toast("Settings saved."); };
  $("#s-exp-json").onclick=exportJSON; $("#s-exp-csv").onclick=()=>exportInvoicesCSV(state.invoices); $("#s-imp").onclick=()=>$("#file-input").click();
  $("#s-clear").onclick=()=>{ if(confirm("Erase ALL data? This cannot be undone.")){ state=seed(); save(); render(); toast("All data erased."); }};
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
        items:[{productId:"",name:row.description||"Imported invoice",qty:1,price:sub,vat:vat>0}],discount:num(row.discount),status:(row.status||"sent").toLowerCase(),notes:"Imported",payments:[]};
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
    rows.forEach(row=>{ if(!row.name) return; state.customers.push({id:uid(),name:row.name,type:row.type||"Other",phone:row.phone||"",email:row.email||"",area:row.area||"",address:row.address||""}); n++; });
    return n+" customers imported";
  }
  throw new Error("unrecognised CSV headers");
}
function importJSON(text){
  const data=JSON.parse(text); if(!Array.isArray(data.invoices)||!Array.isArray(data.customers)) throw new Error("not a PGD backup file");
  state={settings:{...DEFAULT_SETTINGS,...(data.settings||{})},customers:data.customers,products:Array.isArray(data.products)?data.products:[],invoices:data.invoices};
  state.invoices.forEach(i=>{ i.items=Array.isArray(i.items)?i.items:[]; i.payments=Array.isArray(i.payments)?i.payments:[]; i.payments.forEach(p=>{ p.amount=+p.amount||0; p.id=p.id||uid(); }); });
  syncSeq(); return "Backup imported";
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
