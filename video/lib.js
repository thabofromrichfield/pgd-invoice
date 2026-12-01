const fs = require("fs");
const chromium = require("@sparticuz/chromium").default || require("@sparticuz/chromium");
const puppeteer = require("puppeteer-core");
process.env.LD_LIBRARY_PATH = "/tmp/vid/libs/lib:/tmp/vid/libs";

const TW = fs.readFileSync("/tmp/vid/tw.css", "utf8");
const font = w => fs.readFileSync(`/tmp/vid/node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff2`).toString("base64");
const FONT_CSS = [400, 500, 600, 700].map(w => `@font-face{font-family:'Inter';font-weight:${w};font-style:normal;src:url(data:font/woff2;base64,${font(w)}) format('woff2')}`).join("\n");

/* Sample data — injected into the recording browser only, never into the app/repo. */
function sampleData() {
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const C = (id, name, type, area, phone, email) => ({ id, name, type, area, phone, email, address: area + ", Johannesburg South" });
  const customers = [
    C("c1", "Mama's Kitchen", "Restaurant", "Devland", "073 555 1201", "orders@mamaskitchen.co.za"),
    C("c2", "Soweto Shisanyama", "Restaurant", "Orlando West", "082 441 9087", "info@sowetoshisa.co.za"),
    C("c3", "Thandi Mokoena", "Home", "Eldorado Park", "071 220 3344", ""),
    C("c4", "Kasi Caterers", "Caterer", "Lenasia", "060 778 1122", "bookings@kasicaterers.co.za"),
    C("c5", "Naledi Spaza & Trade", "Trade", "Protea Glen", "083 909 6655", ""),
    C("c6", "Sipho Dlamini", "Home", "Freedom Park", "074 312 8890", "")];
  const P = (id, name, price, cat) => ({ id, name, sku: id.toUpperCase(), price, vat: true, cat });
  const products = [
    P("p9", "LPG Cylinder 9kg — Refill", 289, "Refills"),
    P("p14", "LPG Cylinder 14kg — Refill", 449, "Refills"),
    P("p19", "LPG Cylinder 19kg — Refill", 609, "Refills"),
    P("p48", "LPG Cylinder 48kg — Refill", 1495, "Refills"),
    P("px", "Cylinder Exchange 9kg", 329, "Exchange"),
    P("pd", "Local Delivery — Joburg South", 60, "Delivery"),
    P("pr", "Regulator & Hose Kit", 245, "Accessories")];
  const it = (pid, qty) => { const p = products.find(x => x.id === pid); return { productId: pid, name: p.name, qty, price: p.price, vat: true }; };
  let n = 1001; const pay = (date, amount, method) => ({ id: "py" + Math.random().toString(36).slice(2, 7), date, amount, method, ref: "" });
  const inv = (cid, date, dueIn, items, status, payments = [], extra = {}) => ({ id: "i" + n, number: "PGD-" + (n++), customerId: cid, date: d(date), due: d(date + dueIn), items, discount: 0, status, notes: "", payments, followUps: [], ...extra });
  const tot = items => Math.round(items.reduce((s, i) => s + i.qty * i.price, 0) * 1.15 * 100) / 100;
  const mk = [];
  const add = (cid, date, dueIn, items, mode, extra) => {
    const t = tot(items); let payments = [];
    if (mode === "paid") payments = [pay(d(Math.min(0, date + 3)), t, "EFT")];
    if (mode === "partial") payments = [pay(d(Math.min(0, date + 2)), Math.round(t * 0.4), "Cash")];
    mk.push(inv(cid, date, dueIn, items, mode === "draft" ? "draft" : (mode === "paid" ? "paid" : "sent"), payments, extra));
  };
  add("c1", -150, 7, [it("p48", 2), it("pd", 1)], "paid");
  add("c2", -128, 7, [it("p48", 3), it("p19", 2)], "paid");
  add("c4", -110, 7, [it("p19", 4), it("pd", 1)], "paid");
  add("c1", -95, 7, [it("p48", 2)], "paid");
  add("c3", -80, 7, [it("p9", 1), it("pr", 1)], "paid");
  add("c2", -66, 7, [it("p48", 4)], "paid");
  add("c5", -52, 7, [it("px", 6), it("pd", 1)], "paid");
  add("c4", -40, 7, [it("p48", 2), it("p14", 3)], "paid");
  add("c1", -30, 7, [it("p48", 3), it("pd", 1)], "paid");
  add("c6", -24, 7, [it("p14", 1), it("pd", 1)], "partial");
  add("c2", -21, 7, [it("p48", 2), it("p19", 1)], "sent");
  add("c5", -18, 7, [it("px", 4)], "sent");
  add("c3", -12, 7, [it("p9", 2)], "paid");
  add("c4", -6, 7, [it("p19", 3), it("pd", 1)], "partial");
  add("c1", -4, 7, [it("p48", 2), it("pr", 1)], "sent");
  add("c2", -2, 7, [it("p48", 3)], "paid");
  add("c6", -1, 7, [it("p9", 1), it("pd", 1)], "sent");
  add("c5", 0, 7, [it("px", 3), it("pd", 1)], "draft");
  return { settings: { nextSeq: n, bank: "FNB", account: "62xxxxxx451", branch: "250655", vatNumber: "4xxxxxxxx0" }, customers, products, invoices: mk };
}

async function launch({ width = 1600, height = 900, scale = 1.2 } = {}) {
  const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, "--hide-scrollbars"], headless: true, defaultViewport: { width, height, deviceScaleFactor: scale } });
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = r.url();
    if (u.includes("cdn.tailwindcss.com")) return r.respond({ status: 200, contentType: "application/javascript", body: "" });
    if (u.includes("fonts.googleapis") || u.includes("fonts.gstatic")) return r.respond({ status: 200, contentType: "text/css", body: "" });
    r.continue();
  });
  page.on("pageerror", e => console.error("PAGE ERROR:", e.message));
  page.on("dialog", d => d.accept());
  return { browser, page };
}
async function openApp(page, data) {
  await page.goto("http://localhost:8000/", { waitUntil: "domcontentloaded" });
  await page.evaluate((data) => {
    localStorage.clear();
    if (data) { const s = { settings: {}, customers: [], products: [], invoices: [] }; Object.assign(s, data); localStorage.setItem("pgd_invoice_v2", JSON.stringify({ ...s, settings: { ...data.settings } })); }
  }, data);
  await page.reload({ waitUntil: "networkidle0" });
  await page.addStyleTag({ content: FONT_CSS + "\n" + TW });
  await page.evaluate(() => document.fonts.ready);
  await new Promise(r => setTimeout(r, 300));
}
module.exports = { launch, openApp, sampleData };
