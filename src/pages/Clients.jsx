import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, uid } from '../lib/utils.js';
import { Modal, Confirm, Empty, toast } from '../components/ui.jsx';

export default function Clients({ go }) {
  const { db, add, update, remove, invoiceTotal, invoicePaid } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null); // null | {} new | client edit
  const [del, setDel] = useState(null);

  const rows = useMemo(() => db.clients.filter((c) =>
    !q || c.name.toLowerCase().includes(q.toLowerCase()) || (c.email || '').toLowerCase().includes(q.toLowerCase())), [db.clients, q]);

  const balanceOf = (id) => db.invoices.filter((i) => i.clientId === id && i.status !== 'cancelled')
    .reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
  const countOf = (id) => db.invoices.filter((i) => i.clientId === id).length;

  return (
    <div>
      <div className="toolbar">
        <input className="input search" placeholder="Search clients…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="spacer" />
        <button className="btn primary" onClick={() => setForm({ name: '', type: 'Commercial', contact: '', email: '', phone: '', address: '', accountNo: `VW-C${1000 + db.clients.length + 1}`, notes: '' })}>+ New client</button>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Client</th><th>Type</th><th>Contact</th><th>Account</th><th className="num">Invoices</th><th className="num">Outstanding</th><th className="num">Actions</th></tr></thead>
        <tbody>{rows.map((c) => (
          <tr key={c.id}>
            <td><div className="bold">{c.name}</div><div className="small muted">{c.address}</div></td>
            <td>{c.type}</td>
            <td><div>{c.contact}</div><div className="small muted">{c.email}<br />{c.phone}</div></td>
            <td>{c.accountNo}</td>
            <td className="num">{countOf(c.id)}</td>
            <td className="num bold" style={{ color: balanceOf(c.id) > 0 ? 'var(--amber)' : 'var(--green)' }}>{fmtMoney(balanceOf(c.id), cur)}</td>
            <td><div className="row-actions">
              <button className="btn small" onClick={() => setForm(c)}>Edit</button>
              <button className="btn small danger" onClick={() => setDel(c)}>Delete</button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="👥" title="No clients yet" hint="Add the companies and households you sell water to." />}</div></div>

      {form && <ClientForm initial={form} onClose={() => setForm(null)} onSave={(data) => {
        if (form.id) { update('clients', form.id, data); toast('Client updated'); }
        else { add('clients', { ...data, id: uid() }); toast('Client added'); }
        setForm(null);
      }} />}
      {del && <Confirm message={`Delete client "${del.name}"? Their invoices will remain but lose the client link.`} onNo={() => setDel(null)} onYes={() => { remove('clients', del.id); setDel(null); toast('Client deleted'); }} />}
    </div>
  );
}

function ClientForm({ initial, onClose, onSave }) {
  const [f, setF] = useState(initial);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={initial.id ? 'Edit client' : 'New client'} onClose={onClose}>
      <div className="form-grid">
        <div className="field"><label>Client name *</label><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
        <div className="field"><label>Type</label><select className="input" value={f.type} onChange={(e) => set('type', e.target.value)}>{['Commercial', 'Residential', 'Institution', 'Construction', 'Industrial'].map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="field"><label>Contact person</label><input className="input" value={f.contact} onChange={(e) => set('contact', e.target.value)} /></div>
        <div className="field"><label>Email</label><input className="input" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
        <div className="field"><label>Phone</label><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
        <div className="field"><label>Account no.</label><input className="input" value={f.accountNo} onChange={(e) => set('accountNo', e.target.value)} /></div>
      </div>
      <div className="field"><label>Address</label><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
      <div className="field"><label>Notes</label><input className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. Monthly bulk water. Net 14 days." /></div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!f.name.trim()} onClick={() => onSave(f)}>Save client</button>
      </div>
    </Modal>
  );
}
