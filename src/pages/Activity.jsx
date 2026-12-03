import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { timeAgo, downloadCSV } from '../lib/utils.js';
import { Confirm, Empty, Pagination, Icon, toast } from '../components/ui.jsx';

const KINDS = ['all', 'invoice', 'payment', 'client', 'supplier', 'purchase', 'system'];
const ICON = { invoice: 'invoice', payment: 'card', client: 'clients', supplier: 'supplier', purchase: 'drop', system: 'settings' };

export default function Activity() {
  const { db, clearActivity } = useStore();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => { setPage(1); }, [filter, q, pageSize]);

  const rows = useMemo(() => db.activity
    .filter((a) => (filter === 'all' || a.kind === filter) && (!q || a.message.toLowerCase().includes(q.toLowerCase()))),
    [db.activity, filter, q]);

  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

  const exportCSV = () => {
    downloadCSV('visionaries-water-activity.csv', [
      ['When', 'Type', 'Event'],
      ...rows.map((a) => [a.at, a.kind, a.message]),
    ]);
    toast('Activity log exported to CSV');
  };

  return (
    <div>
      <div className="toolbar">
        <input className="input search" placeholder="Search events…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {KINDS.map((k) => <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{k === 'all' ? 'All' : k[0].toUpperCase() + k.slice(1)}</button>)}
        </div>
        <div className="spacer" />
        <button className="btn" onClick={exportCSV}>Export CSV</button>
        <button className="btn danger" onClick={() => setConfirmClear(true)}>Clear log</button>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>When</th><th>Type</th><th>Event</th></tr></thead>
        <tbody>{pageRows.map((a) => (
          <tr key={a.id}>
            <td className="muted small" style={{ whiteSpace: 'nowrap' }}>{timeAgo(a.at)}</td>
            <td><span className="pill st-sent"><Icon name={ICON[a.kind] || 'settings'} size={11} /> {a.kind}</span></td>
            <td>{a.message}</td>
          </tr>
        ))}</tbody>
      </table>{rows.length === 0 && <Empty icon="🕘" title="No activity found" hint="Actions you take in the system are recorded here automatically." />}</div>
      <Pagination page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />
      </div>
      {confirmClear && <Confirm message="Clear the entire activity log? This cannot be undone." onNo={() => setConfirmClear(false)} onYes={() => { clearActivity(); setConfirmClear(false); toast('Activity log cleared'); }} />}
    </div>
  );
}
