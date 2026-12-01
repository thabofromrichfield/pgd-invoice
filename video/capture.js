const fs = require("fs");
const { launch, openApp, sampleData } = require("./lib");
const OUT = "/tmp/vid/scenes"; fs.mkdirSync(OUT, { recursive: true });
const S = 1.2; // device scale
const wait = ms => new Promise(r => setTimeout(r, ms));
const meta = {};

(async () => {
  const { browser, page } = await launch();
  const box = async (sel, idx = 0) => {
    const b = await page.evaluate((sel, idx) => { const el = document.querySelectorAll(sel)[idx]; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel, idx);
    if (!b) throw new Error("no element " + sel);
    return { x: (b.x + b.w / 2) * S, y: (b.y + b.h / 2) * S, w: b.w * S, h: b.h * S };
  };
  const shot = async (name, info = {}) => { await wait(350); await page.screenshot({ path: `${OUT}/${name}.png` }); meta[name] = info; console.log("captured", name); };
  const go = async v => { await page.evaluate(v => go(v), v); await wait(250); };

  await openApp(page, sampleData());
  await page.evaluate(() => go("dashboard"));
  await shot("dashboard", { focus: await box("section.dash-card") });

  // Donut hover
  const seg = await page.$$(".donut-seg");
  const segBox = await (seg[2] || seg[0]).boundingBox();
  
  // find a point that is actually on the overdue stroke: hover via dispatch for reliability
  await page.evaluate(() => { const s = [...document.querySelectorAll(".donut-seg")].find(e => e.getAttribute("stroke") === "#eb596e"); s && s.dispatchEvent(new Event("mouseenter")); s && (s.style.strokeWidth = "22"); });
  await shot("donut", { cursor: await box('.legend-btn[data-go="overdue"]'), focus: await box("#donut-center") });
  await page.evaluate(() => go("dashboard"));

  // Bar hover (pick the tallest recent bar)
  await page.hover('.bar-col[data-month]:nth-child(5)');
  await shot("bars", { cursor: await box(".bar-col:nth-child(5) .bar"), focus: await box(".bar-col:nth-child(4)") });
  await page.mouse.move(5, 5);

  // Invoices + tabs
  await page.evaluate(() => showInvoices({}));
  await shot("invoices", { focus: await box(".status-tabs"), cursor: await box('[data-tab="outstanding"]') });
  await page.click('[data-tab="overdue"]');
  await shot("overdue", { cursor: await box('[data-tab="overdue"]'), focus: await box("tbody tr") });

  // Bulk
  await page.click('[data-tab="outstanding"]');
  for (let i = 0; i < 3; i++) { await page.evaluate(i => { const cb = document.querySelectorAll(".sel")[i]; cb.checked = true; cb.dispatchEvent(new Event("change")); }, i); await wait(80); }
  await shot("bulk", { cursor: await box('[data-bulk="paid"]'), focus: await box("#bulk-bar") });
  await page.evaluate(() => { selected.clear(); });

  // Invoice editor — new invoice filled in
  await page.evaluate(() => openInvoice());
  await page.select("#e-customer", "c2");
  await page.select(".it-prod", "p48");
  await page.$eval(".it-qty", el => { el.value = "3"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.click("#e-add");
  await page.evaluate(() => { const s = document.querySelectorAll(".it-prod")[1]; s.value = "pd"; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.$eval("#e-notes", el => el.value = "Weekend stock — deliver Friday");
  await page.evaluate(() => document.querySelector("#modal .overflow-y-auto, #modal > div")?.scrollTo?.(0, 0));
  await shot("editor", { cursor: await box("#e-save"), focus: await box("#t-total") });
  await page.evaluate(() => closeModal());

  // Follow-up modal on an overdue invoice
  const fuId = await page.evaluate(() => state.invoices.find(i => statusOf(i) === "overdue").id);
  await page.evaluate(id => openFollowUp(id), fuId);
  await shot("followup", { cursor: await box("#fu-wa"), focus: await box("#fu-msg") });
  await page.evaluate(() => closeModal());

  // Customers / Products / Payments / Reports / Settings
  await go("customers"); await shot("customers", { focus: await box("#c-table") });
  await go("products"); await shot("products", { focus: await box(".dash-card") });
  await page.evaluate(() => { const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); showPayments(d.toISOString().slice(0, 7)); });
  await shot("payments", { focus: await box(".dash-card"), cursor: await box("#pay-month") });
  await go("reports"); await shot("reports", { focus: await box(".dash-card") });
  await go("settings"); await shot("settings", { focus: await box("#s-exp-json"), cursor: await box("#s-imp") });

  // Branded printed invoice (A4) — a paid invoice so the PAID stamp shows
  const paidId = await page.evaluate(() => state.invoices.filter(i => statusOf(i) === "paid").slice(-1)[0].id);
  await page.evaluate(() => { window.print = () => {}; });
  await page.evaluate(id => printInvoice(id), paidId);
  await page.setViewport({ width: 820, height: 1160, deviceScaleFactor: 1.6 });
  await page.emulateMediaType("print");
  await wait(500);
  const h = await page.evaluate(() => { document.body.style.background="#fff"; document.documentElement.style.background="#fff"; return document.querySelector("#print-area .inv").getBoundingClientRect().bottom + 30; });
  await page.screenshot({ path: `${OUT}/print.png`, clip: { x: 0, y: 0, width: 820, height: Math.min(1160, Math.ceil(h)) } });
  meta.print = {}; console.log("captured print");

  fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
