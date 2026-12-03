import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtNum, uid } from '../lib/utils.js';
import { Modal, Confirm, Empty, toast } from '../components/ui.jsx';

export default function Suppliers() {
  const { db, add, update, remove } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);

  const rows = useMemo(() => db.suppliers.filter((s) =>
    !q || s.name.toLowerCase().includes(q.toLowerCase()) || (s.type || '').toLowerCase().includes(q.toLowerCase())), [db.suppliers, q]);

  const spendOf = (id) => db.purchases.filter((p) => p.supplierId === id && p.status === 'received')
    .reduce((s, p) => s + (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), 0);
  const volumeOf = (id) => db.purchases.filter((p) => p.supplierId === id && p.status === 'received')
    .reduce((s, p) => s + (Number(p.volumeKL) || 0), 0);

  return (
    <div>
      <p className="muted small" style={{ marginTop: 0 }}>💧 Visionaries Water buys water from these trusted, well-known supply companies — then resells it to clients. Record purchases against each supplier to track cost and stock.</p>
      <div className="toolbar">
        <input className="input search" placeholder="Search suppliers…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="spacer" />
        <button className="btn primary" onClick={() => setForm({ name: '', type: 'Bulk Water Utility', contact: '', email: '', phone: '', address: '', ratePerKL: '', accountNo: '', notes: '' })}>+ New supplier</button>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Supplier</th><th>Type</th><th>Contact</th><th className="num">Rate / kL</th><th className="num">Bought</th><th className="num">Spend</th><th className="num">Actions</th></tr></thead>
        <tbody>{rows.map((s) => (
          <tr key={s.id}>
            <td><div className="bold">{s.name}</div><div className="small muted">{s.address} · {s.accountNo}</div></td>
            <td>{s.type}</td>
            <td><div>{s.contact}</div><div className="small muted">{s.email}<br />{s.phone}</div></td>
            <td className="num">{fmtMoney(s.ratePerKL, cur)}</td>
            <td className="num">{fmtNum(volumeOf(s.id))} kL</td>
            <td className="num">{fmtMoney(spendOf(s.id), cur)}</td>
            <td><div className="row-actions">
              <button className="btn small" onClick={() => setForm(s)}>Edit</button>
              <button className="btn small danger" onClick={() => setDel(s)}>Delete</button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="🏭" title="No suppliers yet" hint="Add the water supply companies you buy water from." />}</div></div>

      {form && <SupplierForm initial={form} onClose={() => setForm(null)} onSave={(data) => {
        if (form.id) { update('suppliers', form.id, data); toast('Supplier updated'); }
        else { add('suppliers', { ...data, id: uid() }); toast('Supplier added'); }
        setForm(null);
      }} />}
      {del && <Confirm message={`Delete supplier "${del.name}"? Their purchase history will remain.`} onNo={() => setDel(null)} onYes={() => { remove('suppliers', del.id); setDel(null); toast('Supplier deleted'); }} />}
    </div>
  );
}

function SupplierForm({ initial, onClose, onSave }) {
  const [f, setF] = useState(initial);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={initial.id ? 'Edit supplier' : 'New supplier'} onClose={onClose}>
      <div className="form-grid">
        <div className="field"><label>Supplier name *</label><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Rand Water" /></div>
        <div className="field"><label>Type</label><select className="input" value={f.type} onChange={(e) => set('type', e.target.value)}>{['Bulk Water Utility', 'Municipal Utility', 'Private Purified Water', 'Private Distributor', 'Borehole / Spring'].map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label>Contact person</label><input className="input" value={f.contact} onChange={(e) => set('contact', e.target.value)} /></div>
        <div className="field"><label>Email</label><input className="input" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
        <div className="field"><label>Phone</label><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
        <div className="field"><label>Rate per kL ({'R'})</label><input type="number" min="0" step="0.01" className="input" value={f.ratePerKL} onChange={(e) => set('ratePerKL', Number(e.target.value))} /></div>
        <div className="field"><label>Supplier account no.</label><input className="input" value={f.accountNo} onChange={(e) => set('accountNo', e.target.value)} /></div>
      </div>
      <div className="field"><label>Address</label><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
      <div className="field"><label>Notes</label><input className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. Primary bulk supplier. 30-day account." /></div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!f.name.trim()} onClick={() => onSave(f)}>Save supplier</button>
      </div>
    </Modal>
  );
}
