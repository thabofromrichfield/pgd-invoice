const fs = require("fs");
const { JSDOM } = require("jsdom");
const html = fs.readFileSync(require("path").join(__dirname,"../index.html"), "utf8");
const js = fs.readFileSync(require("path").join(__dirname,"../app.js"), "utf8");
const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/" });
const { window } = dom;
const { document } = window;
window.confirm=()=>true; window.print=()=>{}; window.open=()=>{};
window.eval(js+"\nwindow.__ev=s=>eval(s);");
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
let pass = 0, fail = 0;
const norm = t => t.replace(/[\s\u00a0\u202f]/g,"");
const ok = (name, cond) => { if (cond) { pass++; console.log("PASS", name); } else { fail++; console.log("FAIL", name); } };
const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));

// 1. Starts empty
ok("starts empty", window.__ev("state.invoices.length===0 && state.customers.length===0 && state.products.length===0"));

// 2. Add customer via modal
window.__ev("editCustomer")();
$("#cu-name").value = "Test Restaurant";
$("#cu-type").value = "Restaurant";
$("#cu-area").value = "Devland";
$("#cu-save").click();
ok("customer saved", window.__ev("state.customers.length===1 && state.customers[0].name==='Test Restaurant'"));

// 3. Add product via modal
window.__ev("editProduct")();
$("#pr-name").value = "LPG Cylinder 14kg — Filled";
$("#pr-price").value = "565";
$("#pr-save").click();
ok("product saved", window.__ev("state.products.length===1 && state.products[0].price===565"));

// 4. New invoice: pick product, qty 2 -> line total + totals update live
window.__ev("openInvoice")();
const sel = $(".it-prod");
sel.value = window.__ev("state.products[0].id");
sel.dispatchEvent(new window.Event("change", { bubbles: true }));
ok("product fills name+price", $(".it-name").value.includes("14kg") && +$(".it-price").value === 565);
$(".it-qty").value = "2";
fire($(".it-qty"), "input");
ok("line total updates live", norm($(".it-line").textContent).includes("1130"));
ok("grand total updates (565*2*1.15=1299.50)", norm($("#t-total").textContent).includes("1299"));

// 5. Discount: input element must NOT be recreated (focus-safe)
const discBefore = $("#e-discount");
$("#e-discount").value = "99.50";
fire($("#e-discount"), "input");
ok("discount input not recreated", $("#e-discount") === discBefore);
ok("discount applied (1299.50-99.50=1200)", norm($("#t-total").textContent).includes("1200"));

// 6. Partial payment -> balance + status
$("#e-pay-amt").value = "200";
$("#e-pay-add").click();
ok("partial payment auto-saved", window.__ev("state.invoices.length===1 && state.invoices[0].payments.length===1"));
ok("balance after partial (1200-200=1000)", norm($("#t-bal").textContent).includes("1000"));
ok("paid total shows 200", $("#t-paid").textContent.includes("200"));

// 7. Full payment -> status flips to paid
$("#e-pay-amt").value = "1000";
$("#e-pay-add").click();
ok("status flips to paid after full payment", $("#e-status").value === "paid");
ok("stored invoice paid immediately", window.__ev("state.invoices[0].status==='paid'"));

// 8. Save invoice
$("#e-status").value = "sent"; // user picks sent; normalize must flip back to paid
$("#e-save").click();
ok("invoice saved", window.__ev("state.invoices.length===1"));
ok("saved status normalized to paid", window.__ev("state.invoices[0].status==='paid'"));
ok("saved payments = 2", window.__ev("state.invoices[0].payments.length===2"));
ok("persisted to localStorage", (window.localStorage.getItem("pgd_invoice_v2") || "").includes("PGD-1001"));

// 9. Reopen invoice -> values persist
window.__ev("openInvoice")(window.__ev("state.invoices[0].id"));
ok("reopened: payments listed", $$("#e-payments > div").length === 2);
ok("reopened: total correct", norm($("#t-total").textContent).includes("1200"));

// 10. Quick-add customer from editor
window.__ev("openInvoice")();
$("#e-add-cust").click();
$("#cu-name").value = "Quick Customer";
$("#cu-save").click();
ok("quick-add returns to editor with customer selected", $("#e-customer").value === window.__ev("state.customers.find(c=>c.name==='Quick Customer').id"));

// 11. Duplicate number guard
window.__ev("openInvoice")(window.__ev("state.invoices[0].id"));
$("#e-number").value = "PGD-1001"; // same as itself -> no clash
$("#e-save").click();
ok("same-invoice save keeps number", window.__ev("state.invoices.length===1 && state.invoices[0].number==='PGD-1001'"));

// 12. Delete payment -> balance back, status not paid
window.__ev("openInvoice")(window.__ev("state.invoices[0].id"));
$$(".pay-del")[1].click();
ok("payment delete persisted", window.__ev("state.invoices[0].payments.length===1 && state.invoices[0].status!=='paid'"));
ok("balance after delete = 1000", $("#t-bal").textContent.replace(/\s/g,"").includes("1000"));
// 13. Pay full balance button
$("#e-pay-full").click();
ok("pay full balance -> paid", window.__ev("state.invoices[0].status==='paid' && Math.abs(calc(state.invoices[0]).balance)<0.01"));
// 14. Line item delete works
window.__ev("openInvoice")(); $("#e-add").click(); ok("2 rows", $$("#e-items tr").length===2);
$$(".it-del")[1].click(); ok("row deleted", $$("#e-items tr").length===1);
// 15. Cancelled new invoice doesn't burn a number
window.__ev("closeModal()"); window.__ev("openInvoice")(); const n1=$("#e-number").value; window.__ev("closeModal()"); window.__ev("openInvoice")();
ok("number not burned on cancel", $("#e-number").value===n1 && n1==="PGD-1002");
// 16. Mark as paid via status
const sel2=$(".it-prod"); sel2.value=window.__ev("state.products[0].id"); sel2.dispatchEvent(new window.Event("change",{bubbles:true}));
$("#e-status").value="paid"; $("#e-save").click();
ok("mark paid records payment", window.__ev("state.invoices.length===2 && state.invoices[1].status==='paid' && state.invoices[1].payments.length===1 && state.invoices[1].number==='PGD-1002'"));
ok("nextSeq advanced", window.__ev("state.settings.nextSeq===1003"));
// 17. Save blocked without description
window.__ev("openInvoice")(); $("#e-save").click(); ok("blank invoice not saved", window.__ev("state.invoices.length===2"));
window.__ev("closeModal()");
// 18. Customer with invoices can't be deleted
window.__ev("go")("customers"); const cid=window.__ev("state.invoices[0].customerId");
document.querySelector(`[data-del="${cid}"]`).click(); ok("customer w/ invoices kept", window.__ev(`!!custById("${cid}")`));
// 19. CSV import: empty cells + payments + invoices
window.__ev(`importCSV('Name,Type,Area,Phone\\nEmpty Cells,,Soweto,0821234567')`);
ok("csv empty cells aligned", window.__ev("state.customers.find(c=>c.name==='Empty Cells').area==='Soweto'"));
window.__ev(`importCSV('Number,Customer,Date,Due,Subtotal,VAT,Discount,Total,Paid,Balance,Status\\nPGD-2000,New Co,2026-11-01,2026-11-08,100.00,15.00,0.00,115.00,50.00,65.00,partial')`);
ok("invoice csv: total 115 not double VAT, paid 50", window.__ev("(()=>{const i=state.invoices.find(x=>x.number==='PGD-2000');const t=calc(i);return Math.abs(t.total-115)<0.01&&Math.abs(t.paid-50)<0.01})()"));
ok("seq synced past import", window.__ev("state.settings.nextSeq===2001"));
window.__ev(`importCSV('Date,Invoice,Customer,Method,Reference,Amount\\n2026-11-20,PGD-2000,New Co,EFT,ref1,65')`);
ok("payments csv attaches", window.__ev("state.invoices.find(x=>x.number==='PGD-2000').status==='paid'"));
// 20. JSON roundtrip
const backup=window.__ev("JSON.stringify(state)"); window.__ev(`importJSON(${JSON.stringify(backup)})`);
ok("json roundtrip", window.__ev("state.invoices.length===3"));
// 21. VAT 0 setting
window.__ev("go")("settings"); $("#s-vat").value="0"; $("#s-save").click(); ok("vat 0 allowed", window.__ev("state.settings.vatRate===0"));
// 22. every view renders
let err=null; try{ ["dashboard","invoices","customers","products","payments","reports","settings"].forEach(v=>window.__ev("go")(v)); }catch(e){ err=e; }
ok("all views render "+(err||""), !err);
// ===== NEW: filters / status / follow-up / charts =====
window.__ev("localStorage.clear(); state=seed(); save();");
const E=window.__ev;
E(`state.customers.push({id:"c1",name:"Alpha Eats",type:"Restaurant",phone:"073 111 2222",email:"a@x.co",area:"",address:""},{id:"c2",name:"Beta Home",type:"Home",phone:"",email:"",area:"",address:""});
const mk=(id,num,cid,due,status,pays)=>({id,number:num,customerId:cid,date:"2026-11-01",due,items:[{productId:"",name:id==="i4"?"9kg Refill":"14kg Refill",qty:1,price:100,vat:false}],discount:0,status,notes:"",payments:pays,followUps:[]});
state.invoices.push(mk("i1","PGD-1001","c1","2026-11-05","sent",[]));
state.invoices.push(mk("i2","PGD-1002","c1","2099-01-01","sent",[{id:"p1",date:"2026-11-10",amount:40,method:"EFT"}]));
state.invoices.push(mk("i3","PGD-1003","c2","2099-01-01","sent",[{id:"p2",date:"2026-10-15",amount:100,method:"EFT"}]));
state.invoices.push(mk("i4","PGD-1004","c2","2099-01-01","draft",[]));
state.invoices.push(mk("i5","PGD-1005","c2","2099-01-01","sent",[]));
syncSeq(); save();`);
E('go')("invoices");
const tabN=id=>+document.querySelector(`[data-tab="${id}"] .stab-n`).textContent;
ok("tab counts all=5", tabN("all")===5);
ok("not paid=3 (overdue+partial+sent)", tabN("outstanding")===3);
ok("overdue=1", tabN("overdue")===1);
ok("due=2", tabN("due")===2);
ok("partial=1", tabN("partial")===1);
ok("paid=1", tabN("paid")===1);
ok("draft=1", tabN("draft")===1);
ok("follow-up due=1 (overdue, never contacted)", tabN("followup")===1);
document.querySelector('[data-tab="overdue"]').click();
ok("overdue tab filters rows", $$("#view tbody tr").length===1 && $("#view tbody").textContent.includes("PGD-1001"));
ok("days late shown", $("#view tbody").textContent.includes("days late"));
// customer filter chip
document.querySelector('[data-tab="all"]').click();
document.querySelector('[data-cust="c2"]').click();
ok("customer filter -> 3 rows", $$("#view tbody tr").length===3 && !!$(".chip"));
$('[data-chip="customer"]').click(); ok("chip removed", $$("#view tbody tr").length===5);
// per-row status change: draft -> sent
let ssel=document.querySelector('[data-status="i4"]'); ssel.value="sent"; ssel.dispatchEvent(new window.Event("change"));
ok("row status draft->sent", E("statusOf(state.invoices.find(i=>i.id==='i4'))")==="sent");
// row status -> paid records payment
ssel=document.querySelector('[data-status="i5"]'); ssel.value="paid"; ssel.dispatchEvent(new window.Event("change"));
ok("row status ->paid records payment", E("(()=>{const i=state.invoices.find(i=>i.id==='i5');return statusOf(i)==='paid'&&i.payments.length===1&&calc(i).balance===0})()"));
// paid -> sent removes payments (after confirm)
ssel=document.querySelector('[data-status="i5"]'); ssel.value="sent"; ssel.dispatchEvent(new window.Event("change"));
ok("paid->sent clears payments", E("(()=>{const i=state.invoices.find(i=>i.id==='i5');return statusOf(i)==='sent'&&i.payments.length===0})()"));
// bulk select + mark paid
document.querySelector('[data-tab="outstanding"]').click();
$("#sel-all").checked=true; $("#sel-all").dispatchEvent(new window.Event("change"));
ok("bulk bar visible", !$("#bulk-bar").classList.contains("hidden") && +$("#bulk-n").textContent===4);
document.querySelector('[data-bulk="paid"]').click();
ok("bulk mark paid -> no outstanding", E("state.invoices.filter(i=>['sent','partial','overdue'].includes(statusOf(i))).length")===0);
ok("persisted", JSON.parse(window.localStorage.getItem("pgd_invoice_v2")).invoices.every(i=>i.payments.length>0));
// follow-up flow: make i1 overdue again
E(`(()=>{const i=state.invoices.find(i=>i.id==='i1'); i.payments=[]; i.status='sent'; save();})()`);
E('go')("invoices");
document.querySelector('[data-fu="i1"]').click();
ok("follow-up modal open", $("#modal-title").textContent.includes("PGD-1001"));
ok("reminder text has balance", norm($("#fu-msg").value).includes("R100,00") && $("#fu-msg").value.includes("PGD-1001"));
let opened=""; window.open=u=>{opened=u;};
$("#fu-wa").click(); ok("WhatsApp to customer number 27731112222", opened.startsWith("https://wa.me/27731112222?text="));
$("#fu-note").value="Will pay Friday"; $("#fu-outcome").value="Promised to pay"; $("#fu-save").click();
ok("follow-up logged", E("(()=>{const i=state.invoices.find(i=>i.id==='i1');return i.followUps.length===1&&i.followUps[0].note==='Will pay Friday'&&i.nextFollowUp>today()})()"));
ok("no longer in follow-up due (next date in future)", tabN("followup")===0);
ok("follow-up column shows contact", $("#view tbody").textContent.includes("WhatsApp"));
// Dashboard interactivity
E('go')("dashboard");
ok("donut segments rendered", $$(".donut-seg").length>=1);
const seg=document.querySelector('.donut-seg'); seg.dispatchEvent(new window.Event("mouseenter"));
ok("donut hover updates centre", $("#donut-center").textContent.includes("Click to view"));
seg.dispatchEvent(new window.Event("click"));
ok("donut click -> invoices view filtered", E("view")==="invoices" && E("filter.status")!=="all");
E('go')("dashboard");
document.querySelector('.legend-btn[data-go="overdue"]').click();
ok("legend overdue -> overdue tab", E("view")==="invoices" && E("filter.status")==="overdue" && $("[data-tab=overdue]").classList.contains("active"));
E('go')("dashboard");
const nov=document.querySelector('.bar-col[data-month="2026-11"]');
ok("bar uses payment date (Nov has payments)", nov && !nov.title.includes("R 0,00") && !nov.title.includes("R 0.00"));
const oct=document.querySelector('.bar-col[data-month="2026-10"]');
ok("bar Oct shows R100 paid in Oct", norm(oct.title).includes("R100"));
nov.click();
ok("bar click -> payments filtered by month", E("view")==="payments" && $("#pay-month").value==="2026-11" && $$("#view tbody tr").every(r=>r.textContent.includes("2026-11")));
E('go')("dashboard");
document.querySelector('[data-custgo="c1"]').click();
ok("top customer click -> invoices for customer", E("filter.customer")==="c1" && $$("#view tbody tr").length===2);
E('go')("dashboard");
document.querySelector('[data-prodgo="9kg Refill"]').click();
ok("top product click -> invoices with item", $$("#view tbody tr").length===1);
E('go')("dashboard");
document.querySelector('[data-actinv]').click();
ok("activity click opens invoice", $("#modal").classList.contains("open"));
E("closeModal()");
// customers outstanding link
E(`(()=>{const i=state.invoices.find(i=>i.id==='i2'); i.payments=[]; i.status='sent'; save();})()`);
E('go')("customers"); document.querySelector('[data-cout="c1"]').click();
ok("customer outstanding -> unpaid for customer", E("filter.customer")==="c1" && E("filter.status")==="outstanding" && $$("#view tbody tr").length===2);
// bell
E('go')("dashboard"); ok("bell counts follow-ups", +$("#bell-badge").textContent>=0);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
