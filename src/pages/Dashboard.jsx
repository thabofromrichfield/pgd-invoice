import React, { useMemo } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, fmtNum, timeAgo } from '../lib/utils.js';
import { LineChart, Pill } from '../components/ui.jsx';

const KIND_ICON = { invoice: '🧾', payment: '💳', client: '👥', supplier: '🏭', purchase: '💧', system: '⚙️' };

export default function Dashboard({ go, openInvoiceForm }) {
  const { db, invoiceTotal, invoicePaid, displayStatus, clientById, stock } = useStore();
  const cur = db.settings.currency;

  const stats = useMemo(() => {
    const live = db.invoices.filter((i) => i.status !== 'cancelled');
    const totalInvoiced = live.reduce((s, i) => s + invoiceTotal(i), 0);
    const collected = live.reduce((s, i) => s + invoicePaid(i.id), 0);
    const outstanding = live.reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
    const overdue = live.filter((i) => displayStatus(i) === 'overdue')
      .reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
    const purchaseCost = db.purchases.filter((p) => p.status === 'received')
      .reduce((s, p) => s + (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), 0);
    return { totalInvoiced, collected, outstanding, overdue, purchaseCost, margin: totalInvoiced - purchaseCost };
  }, [db.invoices, db.purchases, db.payments]);

  const monthly = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let k = 5; k >= 0; k--) {
      const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const value = db.invoices.filter((i) => i.status !== 'cancelled' && i.issueDate.startsWith(key))
        .reduce((s, i) => s + invoiceTotal(i), 0);
      months.push({ label: d.toLocaleDateString('en-ZA', { month: 'short' }), value, display: fmtMoney(value, cur) });
    }
    return months;
  }, [db.invoices]);

  const recent = [...db.invoices].sort((a, b) => b.issueDate.localeCompare(a.issueDate)).slice(0, 6);
  const overdueList = db.invoices.filter((i) => displayStatus(i) === 'overdue');
  const lowStock = stock.available < (db.prefs?.lowStockKL || 20) * 1000;

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="flow">
          <span className="step">💧 Buy water from trusted suppliers</span><span className="arrow">→</span>
          <span className="step">🚚 Store & distribute</span><span className="arrow">→</span>
          <span className="step">🧾 Invoice clients for water sold</span><span className="arrow">→</span>
          <span className="step">💰 Get paid</span>
        </div>
        <div className="quick-actions">
          <button className="btn small primary" onClick={() => openInvoiceForm(null)}>+ New invoice</button>
          <button className="btn small" onClick={() => go('purchases')}>💧 Record purchase</button>
          <button className="btn small" onClick={() => go('clients')}>👥 Add client</button>
          <button className="btn small" onClick={() => go('suppliers')}>🏭 Add supplier</button>
        </div>
      </div>

      <div className="grid kpi">
        <div className="card kpi"><div className="label">Total Invoiced</div><div className="value">{fmtMoney(stats.totalInvoiced, cur)}</div><div className="hint">{db.invoices.filter(i => i.status !== 'cancelled').length} invoices issued</div></div>
        <div className="card kpi"><div className="label">Collected</div><div className="value" style={{ color: 'var(--green)' }}>{fmtMoney(stats.collected, cur)}</div><div className="hint">{stats.totalInvoiced ? Math.round((stats.collected / stats.totalInvoiced) * 100) : 0}% of invoiced amount</div><div className="bar"><div style={{ width: `${stats.totalInvoiced ? (stats.collected / stats.totalInvoiced) * 100 : 0}%` }} /></div></div>
        <div className="card kpi"><div className="label">Outstanding</div><div className="value" style={{ color: 'var(--amber)' }}>{fmtMoney(stats.outstanding, cur)}</div><div className="hint">{fmtMoney(stats.overdue, cur)} overdue</div></div>
        <div className="card kpi"><div className="label">Water Cost (Purchases)</div><div className="value">{fmtMoney(stats.purchaseCost, cur)}</div><div className="hint">Paid to suppliers for water bought</div></div>
        <div className="card kpi"><div className="label">Gross Margin</div><div className="value" style={{ color: stats.margin >= 0 ? 'var(--green)' : 'var(--red)' }}>{fmtMoney(stats.margin, cur)}</div><div className="hint">Invoiced − water purchase cost</div></div>
      </div>

      <div className="grid two" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Revenue trend (last 6 months)</h3>
          <LineChart data={monthly} />
          <div className="legend"><span><i style={{ background: '#0ea5e9' }} />Invoiced value</span></div>
        </div>
        <div className="card">
          <h3>Water stock</h3>
          <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', marginBottom: 10 }}>
            <div><div className="muted small">Bought from suppliers</div><div className="bold" style={{ fontSize: 20 }}>{fmtNum(stock.bought / 1000)} kL</div></div>
            <div><div className="muted small">Sold to clients</div><div className="bold" style={{ fontSize: 20 }}>{fmtNum(stock.sold / 1000)} kL</div></div>
            <div><div className="muted small">Available</div><div className="bold" style={{ fontSize: 20, color: lowStock ? 'var(--red)' : 'var(--green)' }}>{fmtNum(stock.available / 1000)} kL</div></div>
          </div>
          <div className="stockbar"><div style={{ width: `${stock.bought ? Math.min(100, (stock.available / stock.bought) * 100) : 0}%` }} /></div>
          {lowStock && <p className="small" style={{ color: 'var(--red)', marginTop: 10 }}>⚠️ Stock is low — record a new purchase from a supplier.</p>}
          <div style={{ marginTop: 14 }}><button className="btn small primary" onClick={() => go('purchases')}>Record purchase</button></div>
        </div>
      </div>

      <div className="grid two" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Recent invoices</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>Invoice</th><th>Client</th><th>Date</th><th className="num">Total</th><th>Status</th></tr></thead>
            <tbody>{recent.map((i) => (
              <tr key={i.id}>
                <td><button className="link" onClick={() => go('invoices', i.id)}>{i.number}</button></td>
                <td>{clientById(i.clientId)?.name || '—'}</td><td>{fmtDate(i.issueDate)}</td>
                <td className="num">{fmtMoney(invoiceTotal(i), cur)}</td><td><Pill status={displayStatus(i)} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h3>Needs attention</h3>
          {overdueList.length === 0 && !lowStock && <p className="muted small">✅ Nothing overdue. All caught up.</p>}
          {overdueList.map((i) => (
            <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <span><button className="link" onClick={() => go('invoices', i.id)}>{i.number}</button> · {clientById(i.clientId)?.name}<br /><span className="small muted">Due {fmtDate(i.dueDate)}</span></span>
              <span className="bold" style={{ color: 'var(--red)' }}>{fmtMoney(Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), cur)}</span>
            </div>
          ))}
          {lowStock && <p className="small" style={{ color: 'var(--red)' }}>⚠️ Low water stock ({fmtNum(stock.available / 1000)} kL available).</p>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="btn small" onClick={() => go('invoices')}>All invoices</button>
            <button className="btn small" onClick={() => go('reports')}>View reports</button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Recent activity</h3>
        {db.activity.length === 0 && <p className="muted small">No activity yet.</p>}
        <div className="timeline">
          {db.activity.slice(0, 6).map((a) => (
            <div key={a.id} className="tl-item"><span className="tl-dot">{KIND_ICON[a.kind] || '•'}</span><span style={{ flex: 1 }}>{a.message}</span><span className="small muted">{timeAgo(a.at)}</span></div>
          ))}
        </div>
        <div style={{ marginTop: 10 }}><button className="btn small" onClick={() => go('activity')}>View full activity log →</button></div>
      </div>
    </div>
  );
}
