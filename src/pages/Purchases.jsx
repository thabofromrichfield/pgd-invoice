import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, fmtNum, downloadCSV, todayISO, uid } from '../lib/utils.js';
import { Modal, Confirm, Pill, Empty, Pagination, SortTh, toast, Icon } from '../components/ui.jsx';

export default function Purchases() {
  const { db, add, update, remove, supplierById, stock } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => { setPage(1); }, [q, filter, pageSize]);

  const totalOf = (p) => (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0);

  const rows = useMemo(() => [...db.purchases]
    .filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (!q) return true;
      const s = supplierById(p.supplierId);
      return (s?.name || '').toLowerCase().includes(q.toLowerCase()) || (p.ref || '').toLowerCase().includes(q.toLowerCase()) || (p.product || '').toLowerCase().includes(q.toLowerCase());
    })
    .sort((a, b) => {
      const va = sort.key === 'total' ? totalOf(a) : sort.key === 'volume' ? Number(a.volumeKL) : a.date;
      const vb = sort.key === 'total' ? totalOf(b) : sort.key === 'volume' ? Number(b.volumeKL) : b.date;
      const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === 'asc' ? cmp : -cmp;
    }), [db.purchases, q, filter, sort]);

  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const onSort = (k) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'desc' }));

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
          <div><div className="muted small">Available</div><div className="bold" style={{ fontSize: 20, color: stock.available < (db.prefs?.lowStockKL || 20) * 1000 ? 'var(--red)' : 'var(--green)' }}>{fmtNum(stock.available / 1000)} kL</div></div>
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
        <button className="btn" onClick={exportCSV}>Export CSV</button>
        <button className="btn primary" onClick={() => setForm({ supplierId: db.suppliers[0]?.id || '', date: todayISO(), ref: '', product: 'Bulk Water', volumeKL: 100, costPerKL: db.suppliers[0]?.ratePerKL || 20, deliveryFee: 1200, status: 'received', notes: '' })}>+ Record purchase</button>
      </div>

      <div className="card"><div className="table-wrap"><table>
        <thead><tr>
          <SortTh label="Date" k="date" sort={sort} onSort={onSort} />
          <th>Supplier</th><th>Product</th>
          <SortTh label="Volume" k="volume" sort={sort} onSort={onSort} num />
          <th className="num">Cost / kL</th>
          <SortTh label="Total cost" k="total" sort={sort} onSort={onSort} num />
          <th>Status</th><th className="num">Actions</th>
        </tr></thead>
        <tbody>{pageRows.map((p) => (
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
              <button className="act-btn" title="Edit" aria-label="Edit" onClick={() => setForm(p)}><Icon name="edit" size={15} /></button>
              <button className="act-btn danger" title="Delete" aria-label="Delete" onClick={() => setDel(p)}><Icon name="trash" size={15} /></button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="💧" title="No purchases recorded" hint="Record water bought from your suppliers to build stock." />}</div>
      <Pagination page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />
      </div>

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
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const total = (Number(f.volumeKL) || 0) * (Number(f.costPerKL) || 0) + (Number(f.deliveryFee) || 0);
  const save = () => {
    if (!f.supplierId) { setErr('Please choose a supplier.'); return; }
    if (Number(f.volumeKL) <= 0) { setErr('Volume must be greater than zero.'); return; }
    onSave(f);
  };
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
      {err && <p className="form-error">{err}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>Save purchase</button>
      </div>
    </Modal>
  );
}
