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
ok("starts empty (no invoices/customers)", window.__ev("state.invoices.length===0 && state.customers.length===0"));
ok("standard PGD products seeded with no prices", window.__ev("state.products.length===8 && state.products.every(p=>p.price===0) && state.products[0].name==='9kg LP Gas'"));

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
const TP="state.products.find(p=>p.price===565)";
ok("product saved", window.__ev("state.products.length===9 && !!"+TP));

// 4. New invoice: pick product, qty 2 -> line total + totals update live
window.__ev("openInvoice")();
const sel = $(".it-prod");
sel.value = window.__ev(TP+".id");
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
const sel2=$(".it-prod"); sel2.value=window.__ev(TP+".id"); sel2.dispatchEvent(new window.Event("change",{bubbles:true}));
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

// ===== Invoice restructure (paper invoice layout + editable company profile) =====
E("(()=>{state.invoices=[];state.customers=[];state.products=[];save();})()");
E("go")("products"); $("#p-std").click();
ok("restore button re-adds all 8 standard products", E("state.products.length")===8);
ok("profile defaults from paper invoice", E("state.settings.address.includes('30 Houthammers Road') && state.settings.vatNumber==='4590281913' && state.settings.regNumber==='2012/027971/07' && state.settings.tagline==='Fast, Efficient & Reliable' && state.settings.email==='pgas200@yahoo.com' && state.settings.website==='www.PGDgas.co.za' && state.settings.phone2==='072 615 8799'"));
ok("two default bank accounts (FNB + Capitec)", E("state.settings.banks.length===2 && state.settings.banks[0].account==='62667340104' && state.settings.banks[1].branch==='450105'"));
ok("default payment methods EFT + COD", E("JSON.stringify(state.settings.paymentMethods)==='[\"EFT\",\"COD\"]'"));
// paper sample: El Nino Trading, 50 x 9kg @ R234
E("(()=>{state.customers.push({id:'cel',name:'El Nino Trading Pty',type:'Trade',phone:'011 555 0101',email:'',area:'Devland',address:'12 Main Rd',vatNo:'4123456789'}); state.products.find(p=>p.name==='9kg LP Gas').price=234; save();})()");
E("openInvoice()"); $("#e-customer").value="cel";
const p9=E("state.products.find(p=>p.name==='9kg LP Gas').id");
$(`[data-qa="${p9}"]`).click();
ok("quick add fills first blank row", $$("#e-items tr").length===1 && $(".it-name").value==="9kg LP Gas" && +$(".it-price").value===234);
$(".it-qty").value="50"; fire($(".it-qty"),"input");
ok("sub-total 11 700", norm($("#t-sub").textContent).includes("11700,00"));
ok("VAT 15% = 1 755", norm($("#t-vat").textContent).includes("1755,00"));
ok("total 13 455", norm($("#t-total").textContent).includes("13455,00"));
$$(".pm-cb").find(c=>c.value==="EFT").checked=true;
$("#e-pm-new").value="SnapScan"; $("#e-pm-add").click();
ok("custom payment method added + ticked", E("state.settings.paymentMethods.includes('SnapScan')") && $$(".pm-cb").filter(c=>c.checked).map(c=>c.value).join()==="EFT,SnapScan" && $(".it-qty").value==="50");
$("#e-paydetails").value="Ref 11858";
$("#e-vatrate").value="10"; fire($("#e-vatrate"),"input");
ok("per-invoice VAT rate changes totals live", norm($("#t-vat").textContent).includes("1170,00") && norm($("#t-total").textContent).includes("12870,00"));
$("#e-vatrate").value="15"; fire($("#e-vatrate"),"input");
$("#e-save").click();
const elInv=E("state.invoices.find(i=>i.customerId==='cel')");
ok("invoice saved with methods/details/rate", elInv && elInv.payMethods.join()==="EFT,SnapScan" && elInv.payDetails==="Ref 11858" && elInv.vatRate===15);
E(`printInvoice('${elInv.id}')`);
const pa=$("#print-area"), pt=norm(pa.textContent);
ok("print: header contact + regs", pt.includes("30HouthammersRoad") && pt.includes("Edward:0731382268/0726158799") && pt.includes("pgas200@yahoo.com") && pt.includes("www.PGDgas.co.za") && pt.includes("VATNo.4590281913") && pt.includes("CK:2012/027971/07") && pt.includes("Fast,Efficient&Reliable"));
ok("print: INVOICE N° + customer details", pt.includes("INVOICE") && pt.includes("N°"+elInv.number) && pt.includes("ElNinoTradingPty") && pt.includes("0115550101") && pt.includes("12MainRd") && pt.includes("4123456789"));
ok("print: columns QTY/DESCRIPTION/UNIT PRICE/TOTAL", [...pa.querySelectorAll("th")].map(t=>t.textContent).join("|")==="QTY|DESCRIPTION|UNIT PRICE|TOTAL");
ok("print: line 50 x 9kg @ 234 = 11 700", pt.includes("509kgLPGas") && pt.includes("R234,00") && pt.includes("R11700,00"));
ok("print: payment ticks", pa.querySelectorAll(".cb.on").length===2 && pa.querySelectorAll(".cb").length===3 && pt.includes("Ref11858"));
ok("print: bank boxes", pa.querySelectorAll(".bank").length===2 && pt.includes("FirstNationalBank") && pt.includes("62667340104") && pt.includes("Capitec") && pt.includes("1053225164"));
ok("print: SUB-TOTAL / VAT@15% / TOTAL", pt.includes("SUB-TOTALR11700,00") && pt.includes("VAT@15%R1755,00") && pt.includes("TOTALR13455,00"));
ok("print: received-in-good-order line + kept terms/safety", pt.includes("Receivedingoodorderby:") && pt.includes("Terms:") && pt.includes("Safety:"));
// changing default VAT later must NOT change an issued invoice
E("go")("settings"); $("#s-vat").value="16"; $("#s-save").click();
ok("old invoice keeps its own VAT rate", norm(E(`(()=>{printInvoice('${elInv.id}');return document.querySelector('#print-area').textContent})()`)).includes("VAT@15%"));
E("openInvoice()"); ok("new invoice uses new default VAT", $("#e-vatrate").value==="16"); E("closeModal()");
// settings: edit everything, banks add/remove, methods remove
E("go")("settings");
$("#s-address").value="1 New St\nSoweto"; $("#s-phone2").value=""; $("#s-reg").value="CK-TEST";
$("#s-bank-add").click();
ok("bank row added (unsaved edits kept)", $$("#s-banks .bank-row").length===3 && $("#s-address").value==="1 New St\nSoweto");
const lastRow=$$("#s-banks .bank-row").pop(); lastRow.querySelector('[data-bk=bank]').value="Nedbank"; lastRow.querySelector('[data-bk=account]').value="999";
$('[data-bdel="1"]').click();
ok("bank removed", E("state.settings.banks.map(b=>b.bank).join()")==="First National Bank,Nedbank");
$(`[data-pmdel="${E("state.settings.paymentMethods.indexOf('SnapScan')")}"]`).click();
ok("payment method removed in settings", !E("state.settings.paymentMethods.includes('SnapScan')"));
$("#s-save").click();
E(`printInvoice('${elInv.id}')`); const pt2=norm($("#print-area").textContent);
ok("print reflects edited profile", pt2.includes("1NewSt") && pt2.includes("Soweto") && pt2.includes("CK:CK-TEST") && pt2.includes("Nedbank") && !pt2.includes("Capitec") && !pt2.includes("0726158799") && $("#print-area .inv-co").innerHTML.includes("<br>Soweto"));
ok("used method still ticked on its invoice", pt2.includes("SnapScan") && $$("#print-area .cb.on").length===2);
$("#s-seq").value="11859"; $("#s-prefix").value=""; $("#s-save").click();
ok("invoice numbering editable", E("peekNumber()")==="11859");
$("#s-preview").click(); ok("preview opens with layout", $("#modal .inv-preview .inv") && $("#modal-title").textContent.includes("preview")); E("closeModal()");
// products are removable + restorable
E("go")("products");
const del9=[...document.querySelectorAll("#view tbody tr")].find(r=>r.textContent.includes("48kg LP Gas DV")).querySelector("[data-del]"); del9.click();
ok("standard product removable", !E("state.products.some(p=>p.name==='48kg LP Gas DV')"));
$("#p-std").click(); ok("restore standard products", E("state.products.some(p=>p.name==='48kg LP Gas DV')") && E("state.products.filter(p=>p.name==='9kg LP Gas').length")===1);
// backup round-trip keeps new fields and does not re-seed deleted products
E("(()=>{state.products=state.products.filter(p=>p.name!=='Empty Cylinders');save();})()");
const bk=JSON.stringify(E("state"));
ok("import keeps profile + no reseed", E(`importJSON(${JSON.stringify(bk)})`)==="Backup imported" && E("state.settings.regNumber")==="CK-TEST" && !E("state.products.some(p=>p.name==='Empty Cylinders')"));
// migration of an old (v1) saved profile
const old={settings:{company:"PGD Gas Distributors",tagline:"Joburg South LPG Supply",address:"Houthamer Rd, Devland, Johannesburg South, Gauteng, South Africa",phone:"073 138 2268",email:"info@pgdgas.co.za",email2:"pgas200@yahoo.com",instagram:"@pgd_gasdistributors",vatRate:15,vatNumber:"",bank:"Standard Bank",account:"123",branch:"051001",terms:"My terms",footer:"f",nextSeq:1005},
  customers:[],products:[{id:"x",name:"Custom",price:10,vat:true}],invoices:[{id:"o1",number:"PGD-1004",customerId:"",date:"2026-01-01",due:"2026-01-08",items:[{name:"a",qty:1,price:100,vat:true}],discount:0,status:"sent",payments:[]}]};
const dom2=new JSDOM(html,{runScripts:"outside-only",url:"http://localhost/"}); dom2.window.localStorage.setItem("pgd_invoice_v2",JSON.stringify(old));
dom2.window.confirm=()=>true; dom2.window.print=()=>{}; dom2.window.scrollTo=()=>{};
dom2.window.eval(js+"\nwindow.__ev=s=>eval(s);"); const E2=dom2.window.__ev;
ok("migration: old defaults upgraded", E2("state.settings.address").includes("30 Houthammers") && E2("state.settings.tagline")==="Fast, Efficient & Reliable" && E2("state.settings.email")==="pgas200@yahoo.com" && E2("state.settings.vatNumber")==="4590281913");
ok("migration: user edits kept", E2("state.settings.terms")==="My terms" && E2("state.settings.nextSeq")===1005);
ok("migration: old bank kept + PGD banks added", E2("state.settings.banks.map(b=>b.bank).join()")==="Standard Bank,First National Bank,Capitec" && E2("state.settings.bank")===undefined);
ok("migration: products kept + standard added once", E2("state.products.length")===9 && E2("state.invoices[0].vatRate")===15);

/* ---- added: invoice/quotation toggle + document scan parser ---- */
/* Run on a clean slate so this section is independent of the import/migration tests above. */
window.__ev("state.invoices=[]; state.customers=[]; state.payments=[]; state.settings.nextSeq=1001; state.settings.quoteNext=501; state.settings.invoicePrefix=\"PGD-\"; state.settings.quotePrefix=\"PGD-QT-\";");
window.__ev("syncSeq(); syncQSeq();");
$("#modal-close").click();
window.__ev("editCustomer")();
$("#cu-name").value="Test Restaurant"; $("#cu-type").value="Restaurant"; $("#cu-area").value="Devland"; $("#cu-save").click();
ok("setup: customer added on clean slate", window.__ev("state.customers").length===1);
window.__ev("openInvoice")();
ok("editor: opens with invoice toggle active + invoice number", $("#e-kind-inv").classList.contains("on") && $("#e-number").value.startsWith("PGD-") && !$("#e-number").value.startsWith("PGD-QT-"));
$("#e-kind-quote").click();
ok("toggle: switches to quotation series", $("#e-kind-quote").classList.contains("on") && $("#e-number").value.startsWith("PGD-QT-") && $("#modal-title").textContent.startsWith("New"));
ok("toggle: label says Quotation number", $("#e-number").closest("div").querySelector("label").textContent==="Quotation number");
$("#e-kind-inv").click();
ok("toggle: switches back to invoice series", $("#e-kind-inv").classList.contains("on") && $("#e-number").value.startsWith("PGD-") && !$("#e-number").value.startsWith("PGD-QT-"));
const P=window.__ev('parseDocText("Invoice No: INV-2024-0917\\nDate: 24/11/2025\\nDue Date: 08/12/2025\\nBill To:\\nSunrise Hotel\\nCement bags 50kg     40     R 105.00     R 4,200.00\\nPVC pipes 3m     15     R 89.50     R 1,342.50\\nSubtotal    R 5,542.50\\nTOTAL DUE    R 6,776.38")');
ok("scan parser: doc number", P.number==="INV-2024-0917");
ok("scan parser: day-first dates", P.date==="2025-11-24" && P.due==="2025-12-08");
ok("scan parser: customer line", P.customer==="Sunrise Hotel");
ok("scan parser: items qty/price", P.items.length===2 && P.items[0].name==="Cement bags 50kg" && P.items[0].qty===40 && P.items[0].price===105 && P.items[1].qty===15 && P.items[1].price===89.5);
ok("scan parser: total", P.total===6776.38);
const Q=window.__ev('parseDocText("QUOTATION QT-2026-004\\n3 x Site Inspection @ R380 = R1,140.00\\nTotal: R1,140.00")');
ok("scan parser: Nx form + unit price reconciliation", Q.number==="QT-2026-004" && Q.items.length===1 && Q.items[0].qty===3 && Q.items[0].price===380);
ok("scan parser: matchCustomer exact", window.__ev('matchCustomer("Test Restaurant")')===window.__ev("state.customers[0].id"));
$("#modal-close").click();

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
