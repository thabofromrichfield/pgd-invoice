import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, downloadCSV } from '../lib/utils.js';
import { Modal, Confirm, Empty, Pagination, toast, Icon, ActionBar, AbBtn, rowLink, RowChev } from '../components/ui.jsx';

export default function Payments() {
  const { db, remove, clientById } = useStore();
  const cur = db.settings.currency;
  const [q, setQ] = useState('');
  const [del, setDel] = useState(null);
  const [open, setOpen] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => { setPage(1); }, [q, pageSize]);

  const rows = useMemo(() => [...db.payments]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((p) => {
      if (!q) return true;
      const inv = db.invoices.find((i) => i.id === p.invoiceId);
      return (inv?.number || '').toLowerCase().includes(q.toLowerCase()) || (p.reference || '').toLowerCase().includes(q.toLowerCase()) || (clientById(inv?.clientId)?.name || '').toLowerCase().includes(q.toLowerCase());
    }), [db.payments, q]);

  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const total = rows.reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const exportCSV = () => {
    downloadCSV('visionaries-water-payments.csv', [
      ['Date', 'Invoice', 'Client', 'Amount', 'Method', 'Reference', 'Notes'],
      ...rows.map((p) => { const inv = db.invoices.find((i) => i.id === p.invoiceId); return [p.date, inv?.number, clientById(inv?.clientId)?.name, p.amount, p.method, p.reference, p.notes]; }),
    ]);
    toast('Payments exported to CSV');
  };

  return (
    <div>
      <div className="toolbar">
        <input className="input search" placeholder="Search invoice, client or reference…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="spacer" />
        <span className="muted small">Total shown: <b>{fmtMoney(total, cur)}</b></span>
        <button className="btn" onClick={exportCSV}>Export CSV</button>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Date</th><th>Invoice</th><th>Client</th><th className="num">Amount</th><th>Method</th><th>Reference</th><th className="chev-cell" aria-label="Open" /></tr></thead>
        <tbody>{pageRows.map((p) => {
          const inv = db.invoices.find((i) => i.id === p.invoiceId);
          return (
            <tr key={p.id} {...rowLink(() => setOpen(p))} aria-label={`Open payment ${p.reference || ""}`}>
              <td>{fmtDate(p.date)}</td><td><span className="row-title">{inv?.number || '—'}</span></td><td>{clientById(inv?.clientId)?.name || '—'}</td>
              <td className="num bold" style={{ color: 'var(--green)' }}>{fmtMoney(p.amount, cur)}</td>
              <td>{p.method}</td><td>{p.reference}</td>
              <RowChev />
            </tr>
          );
        })}</tbody>
      </table>{rows.length === 0 && <Empty icon="💳" title="No payments recorded" hint="Record payments from the invoice view or the Pay button." />}</div>
      <Pagination page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />
      </div>
      {open && (() => { const inv = db.invoices.find((i) => i.id === open.invoiceId); return (
        <Modal title="Payment received" onClose={() => setOpen(null)}>
          <ActionBar onBack={() => setOpen(null)} more={[{ icon: 'trash', label: 'Delete payment', danger: true, onClick: () => { setDel(open); setOpen(null); } }]} />
          <div className="kv-list">
            <div><span>Amount</span><b style={{ color: 'var(--green)' }}>{fmtMoney(open.amount, cur)}</b></div>
            <div><span>Date</span><b>{fmtDate(open.date)}</b></div>
            <div><span>Invoice</span><b>{inv?.number || '—'}</b></div>
            <div><span>Client</span><b>{clientById(inv?.clientId)?.name || '—'}</b></div>
            <div><span>Method</span><b>{open.method}</b></div>
            <div><span>Reference</span><b>{open.reference || '—'}</b></div>
            {open.notes && <div><span>Notes</span><b>{open.notes}</b></div>}
          </div>
        </Modal>); })()}
      {del && <Confirm message="Delete this payment? The invoice balance will increase." onNo={() => setDel(null)} onYes={() => { remove('payments', del.id); setDel(null); toast('Payment deleted'); }} />}
    </div>
  );
}
