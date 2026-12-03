import React, { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { WATER_PRODUCTS, calcInvoice, fmtMoney, todayISO, addDays, uid } from '../lib/utils.js';
import { Modal, Icon, toast } from '../components/ui.jsx';

const blankItem = () => ({ id: uid(), name: WATER_PRODUCTS[0].name, unit: WATER_PRODUCTS[0].unit, qty: 1, price: WATER_PRODUCTS[0].price, litres: WATER_PRODUCTS[0].litres });

export default function InvoiceForm({ initial, presetClientId, onClose }) {
  const { db, add, update, nextInvoiceNumber } = useStore();
  const s = db.settings;
  const [err, setErr] = useState('');
  const [f, setF] = useState(() => initial ? {
    ...initial, items: initial.items.map((x) => ({ ...x })),
  } : {
    clientId: presetClientId || db.clients[0]?.id || '', issueDate: todayISO(), dueDate: addDays(todayISO(), s.paymentTermsDays),
    status: 'draft', discountPct: 0, deliveryFee: s.defaultDeliveryFee, notes: '', items: [blankItem()],
  });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setItem = (id, k, v) => setF((x) => ({ ...x, items: x.items.map((it) => (it.id === id ? { ...it, [k]: v } : it)) }));
  const addItem = () => setF((x) => ({ ...x, items: [...x.items, blankItem()] }));
  const delItem = (id) => setF((x) => ({ ...x, items: x.items.filter((it) => it.id !== id) }));

  const pickProduct = (id, name) => {
    const p = WATER_PRODUCTS.find((x) => x.name === name);
    setF((x) => ({ ...x, items: x.items.map((it) => (it.id === id ? { ...it, name, unit: p?.unit || it.unit, price: p?.price ?? it.price, litres: p?.litres ?? it.litres } : it)) }));
  };

  const t = calcInvoice(f, s.vatRate);

  const save = (status) => {
    if (!f.clientId) { setErr('Please select a client.'); return; }
    if (!f.items.length) { setErr('Add at least one line item.'); return; }
    if (f.items.some((it) => !it.name || Number(it.qty) <= 0)) { setErr('Every line item needs a product and a quantity greater than zero.'); return; }
    if (!f.issueDate) { setErr('Please choose an issue date.'); return; }
    setErr('');
    const payload = { ...f, status: status || f.status, number: initial ? f.number : nextInvoiceNumber() };
    if (initial) update('invoices', initial.id, payload); else add('invoices', payload);
    toast(initial ? 'Invoice updated' : `Invoice ${payload.number} created`);
    onClose();
  };

  return (
    <Modal title={initial ? `Edit invoice ${initial.number}` : 'New invoice — water sold'} onClose={onClose} wide>
      <div className="form-grid">
        <div className="field"><label>Client</label>
          <select className="input" value={f.clientId} onChange={(e) => set('clientId', e.target.value)}>
            {db.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></div>
        <div className="field"><label>Issue date</label><input type="date" className="input" value={f.issueDate} onChange={(e) => set('issueDate', e.target.value)} /></div>
        <div className="field"><label>Due date</label><input type="date" className="input" value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} /></div>
        <div className="field"><label>Status</label>
          <select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}>
            <option value="draft">Draft</option><option value="sent">Sent</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option>
          </select></div>
      </div>

      <div className="bold" style={{ margin: '10px 0 8px' }}>Water sold (line items)</div>
      <div className="table-wrap"><table>
        <thead><tr><th>Product</th><th>Unit</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th><th></th></tr></thead>
        <tbody>
          {f.items.map((it) => (
            <tr key={it.id}>
              <td><select className="input" value={it.name} onChange={(e) => pickProduct(it.id, e.target.value)}>
                {WATER_PRODUCTS.map((p) => <option key={p.name}>{p.name}</option>)}
                {!WATER_PRODUCTS.some((p) => p.name === it.name) && <option>{it.name}</option>}
              </select></td>
              <td>{it.unit}</td>
              <td><input type="number" min="0" step="any" className="input" style={{ width: 80 }} value={it.qty} onChange={(e) => setItem(it.id, 'qty', Number(e.target.value))} /></td>
              <td><input type="number" min="0" step="0.01" className="input" style={{ width: 110 }} value={it.price} onChange={(e) => setItem(it.id, 'price', Number(e.target.value))} /></td>
              <td className="num">{fmtMoney(it.qty * it.price, s.currency)}</td>
              <td><button className="act-btn danger" title="Remove line" aria-label="Remove line" onClick={() => delItem(it.id)}><Icon name="trash" size={14} /></button></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <button className="btn small" onClick={addItem} style={{ marginTop: 8 }}>+ Add line item</button>

      <div className="form-grid" style={{ marginTop: 14 }}>
        <div className="field"><label>Discount %</label><input type="number" min="0" max="100" step="0.5" className="input" value={f.discountPct} onChange={(e) => set('discountPct', Number(e.target.value))} /></div>
        <div className="field"><label>Delivery fee ({s.currency})</label><input type="number" min="0" step="0.01" className="input" value={f.deliveryFee} onChange={(e) => set('deliveryFee', Number(e.target.value))} /></div>
        <div className="field"><label>Notes</label><input className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. Monthly bulk water supply" /></div>
      </div>

      <table className="totals" style={{ marginLeft: 'auto', width: 300 }}>
        <tbody>
          <tr><td>Subtotal</td><td className="num">{fmtMoney(t.subtotal, s.currency)}</td></tr>
          {t.discountAmt > 0 && <tr><td>Discount</td><td className="num">−{fmtMoney(t.discountAmt, s.currency)}</td></tr>}
          <tr><td>VAT ({s.vatRate}%)</td><td className="num">{fmtMoney(t.vatAmt, s.currency)}</td></tr>
          <tr><td>Delivery</td><td className="num">{fmtMoney(t.delivery, s.currency)}</td></tr>
          <tr className="grand"><td>Total</td><td className="num">{fmtMoney(t.total, s.currency)}</td></tr>
        </tbody>
      </table>

      {err && <p className="form-error">{err}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn" onClick={() => save('draft')}>Save as draft</button>
        <button className="btn primary" onClick={() => save('sent')}>{initial ? 'Save & send' : 'Create & send'}</button>
      </div>
    </Modal>
  );
}
