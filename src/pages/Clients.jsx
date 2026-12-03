import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, uid } from '../lib/utils.js';
import { Modal, Confirm, Empty, Pagination, SortTh, Pill, toast, Icon } from '../components/ui.jsx';

export default function Clients({ go, openInvoiceForm }) {
  const { db, add, update, remove, invoiceTotal, invoicePaid, displayStatus } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const [detail, setDetail] = useState(null);
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => { setPage(1); }, [q, pageSize]);

  const balanceOf = (id) => db.invoices.filter((i) => i.clientId === id && i.status !== 'cancelled')
    .reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
  const countOf = (id) => db.invoices.filter((i) => i.clientId === id).length;

  const rows = useMemo(() => db.clients
    .filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || (c.email || '').toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const va = sort.key === 'balance' ? balanceOf(a.id) : a.name;
      const vb = sort.key === 'balance' ? balanceOf(b.id) : b.name;
      const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === 'asc' ? cmp : -cmp;
    }), [db.clients, q, sort, db.invoices, db.payments]);

  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const onSort = (k) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'asc' }));

  return (
    <div>
      <div className="toolbar">
        <input className="input search" placeholder="Search clients…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="spacer" />
        <button className="btn primary" onClick={() => setForm({ name: '', type: 'Commercial', contact: '', email: '', phone: '', address: '', accountNo: `VW-C${1000 + db.clients.length + 1}`, notes: '' })}>+ New client</button>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr>
          <SortTh label="Client" k="name" sort={sort} onSort={onSort} />
          <th>Type</th><th>Contact</th><th>Account</th><th className="num">Invoices</th>
          <SortTh label="Outstanding" k="balance" sort={sort} onSort={onSort} num />
          <th className="num">Actions</th>
        </tr></thead>
        <tbody>{pageRows.map((c) => (
          <tr key={c.id}>
            <td><button className="link bold" onClick={() => setDetail(c)}>{c.name}</button><div className="small muted">{c.address}</div></td>
            <td>{c.type}</td>
            <td><div>{c.contact}</div><div className="small muted">{c.email}<br />{c.phone}</div></td>
            <td>{c.accountNo}</td>
            <td className="num">{countOf(c.id)}</td>
            <td className="num bold" style={{ color: balanceOf(c.id) > 0 ? 'var(--amber)' : 'var(--green)' }}>{fmtMoney(balanceOf(c.id), cur)}</td>
            <td><div className="row-actions">
              <button className="act-btn" title="View" aria-label="View" onClick={() => setDetail(c)}><Icon name="eye" size={15} /></button>
              <button className="act-btn" title="Edit" aria-label="Edit" onClick={() => setForm(c)}><Icon name="edit" size={15} /></button>
              <button className="act-btn danger" title="Delete" aria-label="Delete" onClick={() => setDel(c)}><Icon name="trash" size={15} /></button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="👥" title="No clients yet" hint="Add the companies and households you sell water to." />}</div>
      <Pagination page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />
      </div>

      {detail && <ClientDetail client={detail} onClose={() => setDetail(null)} onEdit={() => { setForm(detail); setDetail(null); }} onNewInvoice={() => { setDetail(null); openInvoiceForm(null, detail.id); }} go={go} />}
      {form && <ClientForm initial={form} onClose={() => setForm(null)} onSave={(data) => {
        if (form.id) { update('clients', form.id, data); toast('Client updated'); }
        else { add('clients', { ...data, id: uid() }); toast('Client added'); }
        setForm(null);
      }} />}
      {del && <Confirm message={`Delete client "${del.name}"? Their invoices will remain but lose the client link.`} onNo={() => setDel(null)} onYes={() => { remove('clients', del.id); setDel(null); toast('Client deleted'); }} />}
    </div>
  );
}

/* ── client detail + statement ── */
function ClientDetail({ client, onClose, onEdit, onNewInvoice, go }) {
  const { db, invoiceTotal, invoicePaid, invoiceBalance, displayStatus } = useStore();
  const cur = db.settings.currency;
  const invs = [...db.invoices].filter((i) => i.clientId === client.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  const totalInvoiced = invs.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + invoiceTotal(i), 0);
  const totalPaid = invs.reduce((s, i) => s + invoicePaid(i.id), 0);
  const outstanding = Math.max(0, totalInvoiced - totalPaid);

  return (
    <Modal title={client.name} onClose={onClose} wide>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className="btn small" onClick={onClose}>← Back</button>
        <button className="btn small primary" onClick={onNewInvoice}>+ New invoice</button>
        <button className="btn small" onClick={onEdit}>Edit client</button>
        <button className="btn small" onClick={() => window.print()}><Icon name="printer" size={14} /> Print statement</button>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', marginBottom: 14 }}>
        <div className="card kpi"><div className="label">Total invoiced</div><div className="value" style={{ fontSize: 20 }}>{fmtMoney(totalInvoiced, cur)}</div></div>
        <div className="card kpi"><div className="label">Paid</div><div className="value" style={{ fontSize: 20, color: 'var(--green)' }}>{fmtMoney(totalPaid, cur)}</div></div>
        <div className="card kpi"><div className="label">Outstanding</div><div className="value" style={{ fontSize: 20, color: outstanding > 0 ? 'var(--amber)' : 'var(--green)' }}>{fmtMoney(outstanding, cur)}</div></div>
      </div>

      <p className="small muted">{client.type} · Account {client.accountNo}<br />{client.contact} · {client.email} · {client.phone}<br />{client.address}{client.notes && <><br />Note: {client.notes}</>}</p>

      <div className="bold small" style={{ margin: '12px 0 6px' }}>Statement — all invoices</div>
      <div className="table-wrap"><table>
        <thead><tr><th>Invoice</th><th>Issued</th><th>Due</th><th className="num">Total</th><th className="num">Paid</th><th className="num">Balance</th><th>Status</th></tr></thead>
        <tbody>{invs.map((i) => (
          <tr key={i.id}>
            <td><button className="link" onClick={() => { onClose(); go('invoices', i.id); }}>{i.number}</button></td>
            <td>{fmtDate(i.issueDate)}</td><td>{fmtDate(i.dueDate)}</td>
            <td className="num">{fmtMoney(invoiceTotal(i), cur)}</td>
            <td className="num">{fmtMoney(invoicePaid(i.id), cur)}</td>
            <td className="num">{fmtMoney(invoiceBalance(i), cur)}</td>
            <td><Pill status={displayStatus(i)} /></td>
          </tr>
        ))}</tbody>
      </table>{invs.length === 0 && <Empty icon="🧾" title="No invoices yet" hint="Create the first invoice for this client." />}</div>
    </Modal>
  );
}

function ClientForm({ initial, onClose, onSave }) {
  const [f, setF] = useState(initial);
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => {
    if (!f.name.trim()) { setErr('Client name is required.'); return; }
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) { setErr('Please enter a valid email address.'); return; }
    onSave(f);
  };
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
      {err && <p className="form-error">{err}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>Save client</button>
      </div>
    </Modal>
  );
}
