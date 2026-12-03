import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, fmtNum, downloadCSV, todayISO, uid } from '../lib/utils.js';
import { Modal, Confirm, Pill, Empty, toast } from '../components/ui.jsx';

export default function Purchases() {
  const { db, add, update, remove, supplierById, stock } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);

  const totalOf = (p) => (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0);

  const rows = useMemo(() => [...db.purchases]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (!q) return true;
      const s = supplierById(p.supplierId);
      return (s?.name || '').toLowerCase().includes(q.toLowerCase()) || (p.ref || '').toLowerCase().includes(q.toLowerCase()) || (p.product || '').toLowerCase().includes(q.toLowerCase());
    }), [db.purchases, q, filter]);

  const exportCSV = () => {
    downloadCSV('visionaries-water-purchases.csv', [
      ['Date', 'Supplier', 'Supplier Ref', 'Product', 'Volume (kL)', 'Cost / kL', 'Delivery', 'Total', 'Status'],
      ...rows.map((p) => [p.date, supplierById(p.supplierId)?.name, p.ref, p.product, p.volumeKL, p.costPerKL, p.deliveryFee, totalOf(p).toFixed(2), p.status]),
    ]);
    toast('Purchases exported to CSV');
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Water stock position</h3>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
          <div><div className="muted small">Bought (received)</div><div className="bold" style={{ fontSize: 20 }}>{fmtNum(stock.bought / 1000)} kL</div></div>
          <div><div className="muted small">Sold to clients</div><div className="bold" style={{ fontSize: 20 }}>{fmtNum(stock.sold / 1000)} kL</div></div>
          <div><div className="muted small">Available</div><div className="bold" style={{ fontSize: 20, color: stock.available < 20000 ? 'var(--red)' : 'var(--green)' }}>{fmtNum(stock.available / 1000)} kL</div></div>
        </div>
        <div className="stockbar" style={{ marginTop: 10 }}><div style={{ width: `${stock.bought ? Math.min(100, (stock.available / stock.bought) * 100) : 0}%` }} /></div>
      </div>

      <div className="toolbar">
        <input className="input search" placeholder="Search supplier, ref or product…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {['all', 'received', 'pending', 'cancelled'].map((s) => (
            <button key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
        <div className="spacer" />
        <button className="btn" onClick={exportCSV}>⬇ Export CSV</button>
        <button className="btn primary" onClick={() => setForm({ supplierId: db.suppliers[0]?.id || '', date: todayISO(), ref: '', product: 'Bulk Water', volumeKL: 100, costPerKL: db.suppliers[0]?.ratePerKL || 20, deliveryFee: 1200, status: 'received', notes: '' })}>+ Record purchase</button>
      </div>

      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Date</th><th>Supplier</th><th>Product</th><th className="num">Volume</th><th className="num">Cost / kL</th><th className="num">Total cost</th><th>Status</th><th className="num">Actions</th></tr></thead>
        <tbody>{rows.map((p) => (
          <tr key={p.id}>
            <td>{fmtDate(p.date)}<div className="small muted">{p.ref}</div></td>
            <td>{supplierById(p.supplierId)?.name || '—'}</td>
            <td>{p.product}</td>
            <td className="num">{fmtNum(p.volumeKL)} kL</td>
            <td className="num">{fmtMoney(p.costPerKL, cur)}</td>
            <td className="num bold">{fmtMoney(totalOf(p), cur)}</td>
            <td><Pill status={p.status} /></td>
            <td><div className="row-actions">
              {p.status === 'pending' && <button className="btn small" onClick={() => { update('purchases', p.id, { status: 'received' }); toast('Marked as received — stock updated'); }}>Mark received</button>}
              <button className="btn small" onClick={() => setForm(p)}>Edit</button>
              <button className="btn small danger" onClick={() => setDel(p)}>Delete</button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="💧" title="No purchases recorded" hint="Record water bought from your suppliers to build stock." />}</div></div>

      {form && <PurchaseForm initial={form} onClose={() => setForm(null)} onSave={(data) => {
        if (form.id) { update('purchases', form.id, data); toast('Purchase updated'); }
        else { add('purchases', { ...data, id: uid() }); toast('Purchase recorded'); }
        setForm(null);
      }} />}
      {del && <Confirm message={`Delete purchase ${del.ref || ''}? Stock figures will change.`} onNo={() => setDel(null)} onYes={() => { remove('purchases', del.id); setDel(null); toast('Purchase deleted'); }} />}
    </div>
  );
}

function PurchaseForm({ initial, onClose, onSave }) {
  const { db } = useStore();
  const [f, setF] = useState(initial);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const total = (Number(f.volumeKL) || 0) * (Number(f.costPerKL) || 0) + (Number(f.deliveryFee) || 0);
  return (
    <Modal title={initial.id ? 'Edit purchase' : 'Record water purchase'} onClose={onClose}>
      <div className="form-grid">
        <div className="field"><label>Supplier (water source)</label>
          <select className="input" value={f.supplierId} onChange={(e) => { const s = db.suppliers.find((x) => x.id === e.target.value); set('supplierId', e.target.value); if (s) set('costPerKL', s.ratePerKL); }}>
            {db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></div>
        <div className="field"><label>Date</label><input type="date" className="input" value={f.date} onChange={(e) => set('date', e.target.value)} /></div>
        <div className="field"><label>Supplier invoice / ref</label><input className="input" value={f.ref} onChange={(e) => set('ref', e.target.value)} placeholder="RW-INV-88412" /></div>
        <div className="field"><label>Product</label><input className="input" value={f.product} onChange={(e) => set('product', e.target.value)} /></div>
        <div className="field"><label>Volume (kL)</label><input type="number" min="0" step="any" className="input" value={f.volumeKL} onChange={(e) => set('volumeKL', Number(e.target.value))} /></div>
        <div className="field"><label>Cost per kL</label><input type="number" min="0" step="0.01" className="input" value={f.costPerKL} onChange={(e) => set('costPerKL', Number(e.target.value))} /></div>
        <div className="field"><label>Delivery fee</label><input type="number" min="0" step="0.01" className="input" value={f.deliveryFee} onChange={(e) => set('deliveryFee', Number(e.target.value))} /></div>
        <div className="field"><label>Status</label><select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="received">Received</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></select></div>
      </div>
      <div className="field"><label>Notes</label><input className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} /></div>
      <p className="bold">Total cost: {fmtMoney(total, db.settings.currency)}</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={() => onSave(f)}>Save purchase</button>
      </div>
    </Modal>
  );
}
