const fs=require("fs"); const {spawn}=require("child_process");
const chromium=require("@sparticuz/chromium").default||require("@sparticuz/chromium"); const puppeteer=require("puppeteer-core");
process.env.LD_LIBRARY_PATH="/tmp/vid/libs/lib:/tmp/vid/libs";
const FFMPEG=process.env.FFMPEG; const FPS=30;
const META=JSON.parse(fs.readFileSync("/tmp/vid/scenes/meta.json","utf8"));
const SCENES=[
 {type:"intro",dur:3.6,title:"PGD Gas Distributors",sub:"Invoicing System · Product Tour"},
 {type:"shot",id:"dashboard",dur:4.6,eb:"Overview",title:"Live business dashboard",sub:"Sales, payments, top customers, top products and activity — at a glance",zoom:0.05},
 {type:"shot",id:"donut",dur:4.0,eb:"Interactive",title:"Click the charts to drill down",sub:"Hover for amounts — click any slice to open those invoices",zoom:0.10},
 {type:"shot",id:"bars",dur:3.6,eb:"Interactive",title:"Payments by month",sub:"Click a bar to see exactly who paid that month",zoom:0.10},
 {type:"shot",id:"invoices",dur:4.6,eb:"Invoices",title:"Filter invoices by status",sub:"Not paid · Overdue · Part paid · Follow-up due · Paid · Draft",zoom:0.08},
 {type:"shot",id:"overdue",dur:3.6,eb:"Invoices",title:"Spot overdue money instantly",sub:"Every unpaid invoice shows how many days late it is",zoom:0.07},
 {type:"shot",id:"bulk",dur:4.0,eb:"Invoices",title:"Update status in bulk",sub:"Select invoices and mark them sent, paid or draft in one click",zoom:0.07},
 {type:"shot",id:"editor",dur:4.6,eb:"Invoicing",title:"Create invoices in seconds",sub:"Product picker, 15% VAT, discounts and payments — totals update live",zoom:0.06},
 {type:"shot",id:"followup",dur:5.0,eb:"Collections",title:"Follow up on outstanding invoices",sub:"Ready-made reminder via WhatsApp, email or call — and log every contact",zoom:0.06},
 {type:"paper",dur:4.4,eb:"Branding",title:"Branded PGD invoices",sub:"Print or save as PDF with your logo, bank details and safety notes"},
 {type:"shot",id:"customers",dur:3.2,eb:"Customers",title:"Customer records",sub:"Homes, restaurants, caterers and trade — with outstanding balances",zoom:0.06},
 {type:"shot",id:"products",dur:2.9,eb:"Catalogue",title:"Services & products",sub:"Refills, cylinder exchanges, delivery and accessories",zoom:0.06},
 {type:"shot",id:"payments",dur:3.2,eb:"Payments",title:"Payments ledger",sub:"Every rand received — filter by month",zoom:0.06},
 {type:"shot",id:"reports",dur:3.2,eb:"Insights",title:"Reports",sub:"Top customers, customer mix and the overdue list",zoom:0.06},
 {type:"shot",id:"settings",dur:3.6,eb:"Data",title:"Import, export & backup",sub:"JSON backups plus CSV for invoices, customers, products and payments",zoom:0.07},
 {type:"recap",dur:4.4,items:["Dashboard & live charts","Status filters","Bulk status updates","Follow-ups & reminders","VAT invoices & discounts","Print / PDF invoices","WhatsApp sending","Customers & products","Payments ledger","Reports","CSV & JSON import/export","Your data stays on your device"]},
 {type:"outro",dur:4.6,title:"PGD Gas Invoicing",sub:"Safe supply. Clear invoicing."}];
const TL=process.env.TIMELINE?JSON.parse(fs.readFileSync(process.env.TIMELINE,"utf8")):null;
if(TL) SCENES.forEach(s=>{ const k=s.id||s.type; if(TL.durs[k]) s.dur=TL.durs[k]; });
const OUTV=process.env.OUTV||"/tmp/vid/silent.mp4";
(async()=>{
 const browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:[...chromium.args,"--allow-file-access-from-files","--hide-scrollbars"],headless:true,defaultViewport:{width:1920,height:1080,deviceScaleFactor:1}});
 const page=await browser.newPage();
 page.on("pageerror",e=>console.error("PAGE",e.message)); page.on("requestfailed",r=>console.error("FAILED",r.url()));
 await page.evaluateOnNewDocument((m,s)=>{window.__META=m;window.__SCENES=s;},META,SCENES);
 await page.goto("file:///tmp/vid/stage.html",{waitUntil:"load"});
 await page.evaluate(async()=>{ await document.fonts.ready; await Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>i.onload=r))); });
 const total=await page.evaluate(()=>TOTAL); console.log("TOTAL",total.toFixed(2));
 fs.writeFileSync("/tmp/vid/total.txt",String(total));
 if(process.argv[2]==="preview"){ for(const t of (process.argv[3]||"2").split(",").map(Number)){ await page.evaluate(t=>render(t),t); await page.screenshot({path:`/tmp/vid/prev_${t}.png`}); } await browser.close(); return; }
 const ff=spawn(FFMPEG,["-y","-f","image2pipe","-framerate",String(FPS),"-c:v","mjpeg","-i","-","-c:v","libx264","-preset","medium","-crf","18","-pix_fmt","yuv420p","-r",String(FPS),OUTV],{stdio:["pipe","ignore","pipe"]});
 let err=""; ff.stderr.on("data",d=>err=(err+d).slice(-2000));
 const n=Math.ceil(total*FPS); const t0=Date.now();
 for(let f=0;f<n;f++){ await page.evaluate(t=>render(t),f/FPS); const buf=await page.screenshot({type:"jpeg",quality:92});
   if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once("drain",r));
   if(f%150===0) console.log(`frame ${f}/${n} ${((Date.now()-t0)/1000).toFixed(0)}s`); }
 ff.stdin.end(); await new Promise(r=>ff.on("close",c=>{ if(c) console.error(err); r(); }));
 await browser.close(); console.log("done");
})().catch(e=>{console.error(e);process.exit(1)});
