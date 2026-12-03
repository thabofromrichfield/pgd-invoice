// ── PGD Invoice System · shared utilities ───────────────────────────────

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const addDays = (iso, days) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const fmtMoney = (n, symbol = 'R') => {
  const v = Number(n) || 0;
  return `${symbol} ${v.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-ZA', { maximumFractionDigits: 2 });

/** Invoice totals from line items. VAT is applied on (subtotal − discount). */
export function calcInvoice(inv, vatRate = 15) {
  const items = inv.items || [];
  const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const discountAmt = (subtotal * (Number(inv.discountPct) || 0)) / 100;
  const taxable = subtotal - discountAmt;
  const vatAmt = (taxable * (Number(vatRate) || 0)) / 100;
  const delivery = Number(inv.deliveryFee) || 0;
  const total = taxable + vatAmt + delivery;
  return { subtotal, discountAmt, taxable, vatAmt, delivery, total };
}

/** Units sold on an invoice (sum of line quantities). */
export function invoiceUnits(inv) {
  return (inv.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
}

export function downloadCSV(filename, rows) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export function downloadJSON(filename, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

/** "just now", "5 min ago", "2 h ago", "3 days ago", or a date. */
export function timeAgo(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return fmtDate(iso.slice(0, 10));
}

export const STATUS = {
  draft:     { label: 'Draft',     cls: 'st-draft' },
  sent:      { label: 'Sent',      cls: 'st-sent' },
  paid:      { label: 'Paid',      cls: 'st-paid' },
  overdue:   { label: 'Overdue',   cls: 'st-overdue' },
  cancelled: { label: 'Cancelled', cls: 'st-cancelled' },
  received:  { label: 'Received',  cls: 'st-paid' },
  pending:   { label: 'Pending',   cls: 'st-sent' },
};

export const PAY_METHODS = ['EFT', 'Debit Order', 'Card', 'Cash', 'SnapScan', 'Other'];

export const PRODUCTS = [
  { name: 'Consulting Services', unit: 'hour', price: 650.00, desc: 'Professional consulting billed per hour' },
  { name: 'Technical Services', unit: 'hour', price: 450.00, desc: 'On-site technical services per hour' },
  { name: 'Maintenance Contract (Monthly)', unit: 'month', price: 1800.00, desc: 'Recurring monthly maintenance contract' },
  { name: 'Standard Installation', unit: 'install', price: 1250.00, desc: 'Standard installation job' },
  { name: 'Equipment Rental', unit: 'day', price: 950.00, desc: 'Equipment rental per day' },
  { name: 'Emergency Call-out', unit: 'callout', price: 750.00, desc: 'After-hours emergency call-out' },
  { name: 'Site Inspection', unit: 'visit', price: 380.00, desc: 'On-site inspection or assessment' },
  { name: 'Consumables Bundle', unit: 'box', price: 240.00, desc: 'Consumables bundle (box)' },
  { name: 'Delivery & Handling', unit: 'delivery', price: 350.00, desc: 'Delivery and handling fee' },
  { name: 'Service Level Agreement (Annual)', unit: 'year', price: 6500.00, desc: '12-month service level agreement' },
];
