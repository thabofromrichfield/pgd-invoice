import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, fmtNum, uid } from '../lib/utils.js';
import { Modal, Confirm, Empty, Pagination, Pill, toast, Icon } from '../components/ui.jsx';

export default function Suppliers() {
  const { db, add, update, remove } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const [detail, setDetail] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => { setPage(1); }, [q, pageSize]);

  const rows = useMemo(() => db.suppliers.filter((s) =>
    !q || s.name.toLowerCase().includes(q.toLowerCase()) || (s.type || '').toLowerCase().includes(q.toLowerCase())), [db.suppliers, q]);

  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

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
        <tbody>{pageRows.map((s) => (
          <tr key={s.id}>
            <td><button className="link bold" onClick={() => setDetail(s)}>{s.name}</button><div className="small muted">{s.address} · {s.accountNo}</div></td>
            <td>{s.type}</td>
            <td><div>{s.contact}</div><div className="small muted">{s.email}<br />{s.phone}</div></td>
            <td className="num">{fmtMoney(s.ratePerKL, cur)}</td>
            <td className="num">{fmtNum(volumeOf(s.id))} kL</td>
            <td className="num">{fmtMoney(spendOf(s.id), cur)}</td>
            <td><div className="row-actions">
              <button className="act-btn" title="View" aria-label="View" onClick={() => setDetail(s)}><Icon name="eye" size={15} /></button>
              <button className="act-btn" title="Edit" aria-label="Edit" onClick={() => setForm(s)}><Icon name="edit" size={15} /></button>
              <button className="act-btn danger" title="Delete" aria-label="Delete" onClick={() => setDel(s)}><Icon name="trash" size={15} /></button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="🏭" title="No suppliers yet" hint="Add the water supply companies you buy water from." />}</div>
      <Pagination page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />
      </div>

      {detail && <SupplierDetail supplier={detail} onClose={() => setDetail(null)} onEdit={() => { setForm(detail); setDetail(null); }} />}
      {form && <SupplierForm initial={form} onClose={() => setForm(null)} onSave={(data) => {
        if (form.id) { update('suppliers', form.id, data); toast('Supplier updated'); }
        else { add('suppliers', { ...data, id: uid() }); toast('Supplier added'); }
        setForm(null);
      }} />}
      {del && <Confirm message={`Delete supplier "${del.name}"? Their purchase history will remain.`} onNo={() => setDel(null)} onYes={() => { remove('suppliers', del.id); setDel(null); toast('Supplier deleted'); }} />}
    </div>
  );
}

/* ── supplier detail + purchase history ── */
function SupplierDetail({ supplier, onClose, onEdit }) {
  const { db } = useStore();
  const cur = db.settings.currency;
  const purs = [...db.purchases].filter((p) => p.supplierId === supplier.id).sort((a, b) => b.date.localeCompare(a.date));
  const total = purs.filter((p) => p.status === 'received').reduce((s, p) => s + (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), 0);
  const volume = purs.filter((p) => p.status === 'received').reduce((s, p) => s + (Number(p.volumeKL) || 0), 0);

  return (
    <Modal title={supplier.name} onClose={onClose} wide>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className="btn small" onClick={onClose}>← Back</button>
        <button className="btn small" onClick={onEdit}>Edit supplier</button>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', marginBottom: 14 }}>
        <div className="card kpi"><div className="label">Rate / kL</div><div className="value" style={{ fontSize: 20 }}>{fmtMoney(supplier.ratePerKL, cur)}</div></div>
        <div className="card kpi"><div className="label">Volume bought</div><div className="value" style={{ fontSize: 20 }}>{fmtNum(volume)} kL</div></div>
        <div className="card kpi"><div className="label">Total spend</div><div className="value" style={{ fontSize: 20 }}>{fmtMoney(total, cur)}</div></div>
      </div>
      <p className="small muted">{supplier.type} · Account {supplier.accountNo}<br />{supplier.contact} · {supplier.email} · {supplier.phone}<br />{supplier.address}{supplier.notes && <><br />Note: {supplier.notes}</>}</p>

      <div className="bold small" style={{ margin: '12px 0 6px' }}>Purchase history</div>
      <div className="table-wrap"><table>
        <thead><tr><th>Date</th><th>Ref</th><th>Product</th><th className="num">Volume</th><th className="num">Cost / kL</th><th className="num">Total</th><th>Status</th></tr></thead>
        <tbody>{purs.map((p) => (
          <tr key={p.id}>
            <td>{fmtDate(p.date)}</td><td>{p.ref}</td><td>{p.product}</td>
            <td className="num">{fmtNum(p.volumeKL)} kL</td><td className="num">{fmtMoney(p.costPerKL, cur)}</td>
            <td className="num">{fmtMoney((Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), cur)}</td>
            <td><Pill status={p.status} /></td>
          </tr>
        ))}</tbody>
      </table>{purs.length === 0 && <Empty icon="💧" title="No purchases yet" hint="Record water bought from this supplier." />}</div>
    </Modal>
  );
}

function SupplierForm({ initial, onClose, onSave }) {
  const [f, setF] = useState(initial);
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!f.name.trim()) { setErr('Supplier name is required.'); return; }
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) { setErr('Please enter a valid email address.'); return; }
    onSave(f);
  };
  return (
    <Modal title={initial.id ? 'Edit supplier' : 'New supplier'} onClose={onClose}>
      <div className="form-grid">
        <div className="field"><label>Supplier name *</label><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Rand Water" /></div>
        <div className="field"><label>Type</label><select className="input" value={f.type} onChange={(e) => set('type', e.target.value)}>{['Bulk Water Utility', 'Municipal Utility', 'Private Purified Water', 'Private Distributor', 'Borehole / Spring'].map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label>Contact person</label><input className="input" value={f.contact} onChange={(e) => set('contact', e.target.value)} /></div>
        <div className="field"><label>Email</label><input className="input" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
        <div className="field"><label>Phone</label><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
        <div className="field"><label>Rate per kL (R)</label><input type="number" min="0" step="0.01" className="input" value={f.ratePerKL} onChange={(e) => set('ratePerKL', Number(e.target.value))} /></div>
        <div className="field"><label>Supplier account no.</label><input className="input" value={f.accountNo} onChange={(e) => set('accountNo', e.target.value)} /></div>
      </div>
      <div className="field"><label>Address</label><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
      <div className="field"><label>Notes</label><input className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. Primary bulk supplier. 30-day account." /></div>
      {err && <p className="form-error">{err}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>Save supplier</button>
      </div>
    </Modal>
  );
}
