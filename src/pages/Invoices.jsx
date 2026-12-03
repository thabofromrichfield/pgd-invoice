import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, calcInvoice, downloadCSV, PAY_METHODS, todayISO, uid } from '../lib/utils.js';
import { Modal, Confirm, Pill, Empty, toast } from '../components/ui.jsx';
import InvoiceForm from './InvoiceForm.jsx';

export default function Invoices({ focusId }) {
  const { db, add, update, remove, clientById, invoiceTotal, invoicePaid, invoiceBalance, displayStatus } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [viewId, setViewId] = useState(focusId || null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [payFor, setPayFor] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);

  const view = db.invoices.find((i) => i.id === viewId) || null;

  const rows = useMemo(() => {
    return [...db.invoices]
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
      .filter((i) => {
        const st = displayStatus(i);
        if (filter !== 'all' && st !== filter) return false;
        if (!q) return true;
        const c = clientById(i.clientId);
        return i.number.toLowerCase().includes(q.toLowerCase()) || (c?.name || '').toLowerCase().includes(q.toLowerCase());
      });
  }, [db.invoices, q, filter, db.payments]);

  const exportCSV = () => {
    downloadCSV('visionaries-water-invoices.csv', [
      ['Invoice', 'Client', 'Issue Date', 'Due Date', 'Status', 'Subtotal', 'VAT', 'Total', 'Paid', 'Balance'],
      ...rows.map((i) => { const t = calcInvoice(i, db.settings.vatRate); return [i.number, clientById(i.clientId)?.name, i.issueDate, i.dueDate, displayStatus(i), t.subtotal.toFixed(2), t.vatAmt.toFixed(2), t.total.toFixed(2), invoicePaid(i.id).toFixed(2), invoiceBalance(i).toFixed(2)]; }),
    ]);
    toast('Invoices exported to CSV');
  };

  const duplicate = (inv) => {
    const copy = { ...inv, id: uid(), number: undefined, status: 'draft', issueDate: todayISO(), dueDate: undefined, items: inv.items.map((x) => ({ ...x, id: uid() })) };
    add('invoices', copy);
    toast(`Duplicated as draft ${inv.number}`);
  };

  return (
    <div>
      <div className="toolbar">
        <input className="input search" placeholder="Search invoice # or client…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {['all', 'draft', 'sent', 'paid', 'overdue', 'cancelled'].map((s) => (
            <button key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
        <div className="spacer" />
        <button className="btn" onClick={exportCSV}>⬇ Export CSV</button>
        <button className="btn primary" onClick={() => { setEditing(null); setFormOpen(true); }}>+ New invoice</button>
      </div>

      <div className="card">
        <div className="table-wrap"><table>
          <thead><tr><th>Invoice</th><th>Client</th><th>Issued</th><th>Due</th><th className="num">Total</th><th className="num">Balance</th><th>Status</th><th className="num">Actions</th></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id}>
                <td><button className="link" onClick={() => setViewId(i.id)}>{i.number}</button></td>
                <td>{clientById(i.clientId)?.name || '—'}</td>
                <td>{fmtDate(i.issueDate)}</td><td>{fmtDate(i.dueDate)}</td>
                <td className="num">{fmtMoney(invoiceTotal(i), cur)}</td>
                <td className="num">{fmtMoney(invoiceBalance(i), cur)}</td>
                <td><Pill status={displayStatus(i)} /></td>
                <td><div className="row-actions">
                  <button className="btn small" onClick={() => setViewId(i.id)}>View</button>
                  <button className="btn small" onClick={() => { setEditing(i); setFormOpen(true); }}>Edit</button>
                  {invoiceBalance(i) > 0 && i.status !== 'cancelled' && <button className="btn small primary" onClick={() => setPayFor(i)}>Pay</button>}
                  <button className="btn small danger" onClick={() => setConfirmDel(i)}>Delete</button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <Empty icon="🧾" title="No invoices found" hint="Create your first invoice for water sold to a client." />}
      </div></div>

      {view && <InvoiceView inv={view} onClose={() => setViewId(null)} onEdit={() => { setEditing(view); setFormOpen(true); }} onPay={() => setPayFor(view)} onDuplicate={() => duplicate(view)} onStatus={(s) => { update('invoices', view.id, { status: s }); toast(`Invoice ${view.number} marked ${s}`); }} />}
      {formOpen && <InvoiceForm initial={editing} onClose={() => setFormOpen(false)} />}
      {payFor && <PaymentModal inv={payFor} onClose={() => setPayFor(null)} />}
      {confirmDel && <Confirm message={`Delete invoice ${confirmDel.number}? This cannot be undone.`} onNo={() => setConfirmDel(null)} onYes={() => { remove('invoices', confirmDel.id); setConfirmDel(null); toast('Invoice deleted'); }} />}
    </div>
  );
}

/* ── printable invoice document ── */
function InvoiceView({ inv, onClose, onEdit, onPay, onDuplicate, onStatus }) {
  const { db, clientById, invoicePaid, invoiceBalance, displayStatus } = useStore();
  const s = db.settings, cur = s.currency;
  const client = clientById(inv.clientId);
  const t = calcInvoice(inv, s.vatRate);
  const paid = invoicePaid(inv.id), balance = invoiceBalance(inv);
  const st = displayStatus(inv);
  const payments = db.payments.filter((p) => p.invoiceId === inv.id);

  return (
    <Modal title={`Invoice ${inv.number}`} onClose={onClose} wide>
      <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className="btn small primary" onClick={() => window.print()}>🖨 Print / Save PDF</button>
        <button className="btn small" onClick={onEdit}>Edit</button>
        <button className="btn small" onClick={onDuplicate}>Duplicate</button>
        {balance > 0 && inv.status !== 'cancelled' && <button className="btn small" onClick={onPay}>Record payment</button>}
        {st === 'draft' && <button className="btn small" onClick={() => onStatus('sent')}>Mark as sent</button>}
        {st === 'sent' && <button className="btn small" onClick={() => onStatus('cancelled')}>Cancel invoice</button>}
        {st === 'cancelled' && <button className="btn small" onClick={() => onStatus('draft')}>Restore to draft</button>}
      </div>

      <div className="invoice-doc">
        <div className="head">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <svg width="40" height="40" viewBox="0 0 100 100"><path d="M50 4 C50 4 14 46 14 66 a36 36 0 0 0 72 0 C86 46 50 4 50 4Z" fill="#0ea5e9" /></svg>
              <div><h2>{s.companyName}</h2><div className="small muted">{s.tagline}</div></div>
            </div>
            <div className="small" style={{ marginTop: 10 }}>{s.address}<br />{s.phone} · {s.email}<br />{s.regNo} · {s.vatNo}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h2>INVOICE</h2>
            <div className="bold">{inv.number}</div>
            <div className="small muted">Issued: {fmtDate(inv.issueDate)}<br />Due: {fmtDate(inv.dueDate)}</div>
            <div style={{ marginTop: 8 }}><Pill status={st} /></div>
          </div>
        </div>

        <div className="small"><span className="muted">Billed to:</span><br /><span className="bold">{client?.name || '—'}</span><br />{client?.address}<br />{client?.email} · {client?.phone}<br />Account: {client?.accountNo}</div>

        <div className="watermark">{st === 'paid' ? 'PAID' : st === 'overdue' ? 'OVERDUE' : ''}</div>

        <table>
          <thead><tr><th>Description</th><th>Unit</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {inv.items.map((it) => (
              <tr key={it.id}><td>{it.name}</td><td>{it.unit}</td><td className="num">{it.qty}</td><td className="num">{fmtMoney(it.price, cur)}</td><td className="num">{fmtMoney(it.qty * it.price, cur)}</td></tr>
            ))}
          </tbody>
        </table>

        <table className="totals">
          <tbody>
            <tr><td>Subtotal</td><td className="num">{fmtMoney(t.subtotal, cur)}</td></tr>
            {t.discountAmt > 0 && <tr><td>Discount ({inv.discountPct}%)</td><td className="num">−{fmtMoney(t.discountAmt, cur)}</td></tr>}
            <tr><td>VAT ({s.vatRate}%)</td><td className="num">{fmtMoney(t.vatAmt, cur)}</td></tr>
            {t.delivery > 0 && <tr><td>Delivery</td><td className="num">{fmtMoney(t.delivery, cur)}</td></tr>}
            <tr className="grand"><td>Total due</td><td className="num">{fmtMoney(t.total, cur)}</td></tr>
            <tr><td>Less payments</td><td className="num">−{fmtMoney(paid, cur)}</td></tr>
            <tr><td className="bold">Balance</td><td className="num bold">{fmtMoney(balance, cur)}</td></tr>
          </tbody>
        </table>

        {payments.length > 0 && (
          <div style={{ marginTop: 16 }}><div className="bold small">Payments received</div>
            {payments.map((p) => <div key={p.id} className="small muted">{fmtDate(p.date)} · {p.method} · Ref {p.reference} · {fmtMoney(p.amount, cur)}</div>)}
          </div>
        )}

        <div className="small" style={{ marginTop: 18, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <div className="bold">Payment details</div>
          {s.bankName} — {s.bankAccount}<br />
          Please use invoice number <b>{inv.number}</b> as your payment reference. Payment terms: {s.paymentTermsDays} days.
          {inv.notes && <><br /><span className="muted">Note: {inv.notes}</span></>}
        </div>
      </div>
    </Modal>
  );
}

/* ── record payment ── */
function PaymentModal({ inv, onClose }) {
  const { db, recordPayment, invoiceBalance, invoiceTotal } = useStore();
  const balance = invoiceBalance(inv);
  const [f, setF] = useState({ date: todayISO(), amount: balance.toFixed(2), method: 'EFT', reference: '', notes: '' });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const save = () => {
    const amt = Number(f.amount);
    if (!amt || amt <= 0) return toast('Enter a valid amount');
    if (amt > balance + 0.01) return toast('Amount exceeds the outstanding balance');
    recordPayment(inv.id, { ...f, amount: amt });
    toast(`Payment of ${fmtMoney(amt, db.settings.currency)} recorded`);
    onClose();
  };

  return (
    <Modal title={`Record payment — ${inv.number}`} onClose={onClose}>
      <p className="small muted">Invoice total {fmtMoney(invoiceTotal(inv), db.settings.currency)} · Outstanding balance <b>{fmtMoney(balance, db.settings.currency)}</b></p>
      <div className="form-grid">
        <div className="field"><label>Date</label><input type="date" className="input" value={f.date} onChange={(e) => set('date', e.target.value)} /></div>
        <div className="field"><label>Amount ({db.settings.currency})</label><input type="number" min="0" step="0.01" className="input" value={f.amount} onChange={(e) => set('amount', e.target.value)} /></div>
        <div className="field"><label>Method</label><select className="input" value={f.method} onChange={(e) => set('method', e.target.value)}>{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="field"><label>Reference</label><input className="input" value={f.reference} onChange={(e) => set('reference', e.target.value)} placeholder="EFT-REF-001" /></div>
      </div>
      <div className="field"><label>Notes</label><input className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} /></div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>Record payment</button>
      </div>
    </Modal>
  );
}
