import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, fmtNum } from '../lib/utils.js';
import { Sparkline, BarTrend, Donut, Icon, Pill } from '../components/ui.jsx';

const STATUS_META = {
  paid: { label: 'Paid', grad: ['#1D4ED8', '#60A5FA'], circle: 'ic-paid', icon: 'check' },
  sent: { label: 'Awaiting payment', grad: ['#38BDF8', '#BAE6FD'], text: '#0C4A6E', circle: 'ic-sent', icon: 'send' },
  overdue: { label: 'Overdue', grad: ['var(--c-overdue)', 'var(--c-overdue-2)'], text: 'var(--shell)', circle: 'ic-overdue', icon: 'alert' },
  draft: { label: 'Draft', grad: ['var(--c-draft)', 'var(--c-draft-2)'], text: 'var(--ink)', circle: 'ic-draft', icon: 'invoice' },
};

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const shortMoney = (v, cur) => (v >= 1e6 ? `${cur}${(v / 1e6).toFixed(1)}m` : v >= 1000 ? `${cur}${Math.round(v / 1000)}k` : `${cur}${Math.round(v)}`);

export default function Dashboard({ go, openInvoiceForm }) {
  const { db, invoiceTotal, invoicePaid, displayStatus, clientById, stock } = useStore();
  const cur = db.settings.currency;
  const [filter, setFilter] = useState('all');
  const [slice, setSlice] = useState(null);

  // 6-month window ending at the latest month with activity (never in the future)
  const months = useMemo(() => {
    const dates = [...db.invoices.map((i) => i.issueDate), ...db.purchases.map((p) => p.date), ...db.payments.map((p) => p.date)].filter(Boolean).sort();
    const now = new Date();
    let end = dates.length ? new Date(dates[dates.length - 1] + 'T00:00:00') : now;
    if (end > now) end = now;
    const out = [];
    for (let k = 5; k >= 0; k--) {
      const d = new Date(end.getFullYear(), end.getMonth() - k, 1);
      out.push({ key: monthKey(d), label: d.toLocaleDateString('en-ZA', { month: 'short' }), year: d.getFullYear() });
    }
    return out;
  }, [db.invoices, db.purchases, db.payments]);

  const series = useMemo(() => months.map((m) => {
    const invoiced = db.invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft' && (i.issueDate || '').startsWith(m.key)).reduce((s, i) => s + invoiceTotal(i), 0);
    const collected = db.payments.filter((p) => (p.date || '').startsWith(m.key)).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const bought = db.purchases.filter((p) => p.status === 'received' && (p.date || '').startsWith(m.key));
    const cost = bought.reduce((s, p) => s + (Number(p.volume) || 0) * (Number(p.unitCost) || 0) + (Number(p.deliveryFee) || 0), 0);
    const units = bought.reduce((s, p) => s + (Number(p.volume) || 0), 0);
    const outstanding = db.invoices.filter((i) => ['sent', 'overdue'].includes(displayStatus(i)) && (i.issueDate || '') <= `${m.key}-31`)
      .reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
    return { ...m, invoiced, collected, cost, units, outstanding };
  }), [months, db.invoices, db.payments, db.purchases]);

  const stats = useMemo(() => {
    const live = db.invoices.filter((i) => (i.type || 'invoice') === 'invoice' && !['cancelled', 'draft'].includes(i.status));
    const invoiced = live.reduce((s, i) => s + invoiceTotal(i), 0);
    const collected = live.reduce((s, i) => s + invoicePaid(i.id), 0);
    const outstanding = live.reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
    const counts = { paid: 0, sent: 0, overdue: 0, draft: 0 };
    db.invoices.filter((i) => (i.type || 'invoice') === 'invoice').forEach((i) => { const st = displayStatus(i); if (counts[st] !== undefined) counts[st] += 1; });
    return { invoiced, collected, outstanding, counts };
  }, [db.invoices, db.payments]);

  const recent = useMemo(() => {
    const list = [...db.invoices].filter((i) => (i.type || 'invoice') === 'invoice' && i.status !== 'cancelled').sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
    const f = list.filter((i) => {
      const st = displayStatus(i);
      if (filter === 'unpaid') return st === 'sent' || st === 'overdue';
      if (filter === 'all') return true;
      return st === filter;
    });
    return f.slice(0, 5);
  }, [db.invoices, db.payments, filter]);

  const donut = Object.entries(STATUS_META).map(([k, m]) => ({ key: k, label: m.label, value: stats.counts[k], grad: m.grad, text: m.text }));
  const donutTotal = donut.reduce((s, d) => s + d.value, 0) || 1;
  const period = `${series[0].label} ${series[0].year !== series[5].year ? series[0].year : ''} – ${series[5].label} ${series[5].year}`.replace('  ', ' ');
  const greeting = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; })();

  return (
    <div className="dash">
      <div className="dash-hello">
        <div>
          <h1>{greeting}, {(db.user?.name || '').split(' ')[0]}</h1>
          <p>Here's how your business is performing.</p>
        </div>
        <button className="btn primary" onClick={() => openInvoiceForm(null)}><Icon name="plus" size={15} /> New invoice</button>
      </div>

      <div className="dashboard-grid">
        {/* LEFT COLUMN */}
        <div className="left-column">
          <div className="metrics-grid">
            <button className="metric-card shade-1" onClick={() => go('invoices')}>
              <div className="metric-label">Total Invoiced</div>
              <div className="metric-bottom"><div className="metric-value">{fmtMoney(stats.invoiced, cur)}</div><Sparkline values={series.map((m) => m.invoiced)} color="#FFFFFF" /></div>
            </button>
            <button className="metric-card shade-2" onClick={() => go('payments')}>
              <div className="metric-label">Collected</div>
              <div className="metric-bottom"><div className="metric-value">{fmtMoney(stats.collected, cur)}</div><Sparkline values={series.map((m) => m.collected)} color="#FFFFFF" /></div>
            </button>
            <button className="metric-card shade-3" onClick={() => go('invoices')}>
              <div className="metric-label">Outstanding</div>
              <div className="metric-bottom"><div className="metric-value">{fmtMoney(stats.outstanding, cur)}</div><Sparkline values={series.map((m) => m.outstanding)} color="var(--spark-3)" /></div>
            </button>
            <button className="metric-card shade-4" onClick={() => go('purchases')}>
              <div className="metric-label">Stock on Hand</div>
              <div className="metric-bottom"><div className="metric-value">{fmtNum(stock.available)} <small>units</small></div><Sparkline values={series.map((m) => m.units)} color="var(--spark-4)" /></div>
            </button>
          </div>

          <section className="upcoming-card">
            <div className="upcoming-header">
              <h2 className="upcoming-title">Recent Invoices</h2>
              <label className="filter-btn">
                <span>Show:</span>
                <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter invoices">
                  <option value="all">All</option><option value="unpaid">Unpaid</option><option value="overdue">Overdue</option><option value="paid">Paid</option><option value="draft">Draft</option>
                </select>
              </label>
            </div>
            <div className="event-list">
              {recent.length === 0 && <div className="event-empty">No invoices match this filter.</div>}
              {recent.map((i) => {
                const st = displayStatus(i);
                const m = STATUS_META[st] || STATUS_META.draft;
                return (
                  <button key={i.id} className="event-row" onClick={() => go('invoices', i.id)}>
                    <span className={`event-icon-circle ${m.circle}`}><Icon name={m.icon} size={14} stroke={st === 'paid' ? 2.5 : 2} /></span>
                    <span className="event-details">
                      <span className="event-name">{clientById(i.clientId)?.name || 'Unknown client'}</span>
                      <span className="event-date">{i.number} · {fmtDate(i.issueDate)}</span>
                    </span>
                    <span className="event-amount">
                      <span>{fmtMoney(invoiceTotal(i), cur)}</span>
                      <Pill status={st} />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="upcoming-foot"><button className="text-btn" onClick={() => go('invoices')}>View all invoices <Icon name="arrow" size={13} /></button></div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="right-column">
          <section className="chart-card">
            <div className="card-head-row">
              <h2 className="card-heading">Revenue vs Stock Cost</h2>
              <span className="card-period">{period}</span>
            </div>
            <BarTrend
              data={series.map((m) => ({ label: m.label, sub: m.year, values: { revenue: m.invoiced, cost: m.cost } }))}
              series={[
                { key: 'revenue', label: 'Revenue', grad: ['#3B82F6', '#1D4ED8'] },
                { key: 'cost', label: 'Stock cost', grad: ['#BAE6FD', '#38BDF8'] },
              ]}
              fmtY={(v) => shortMoney(v, cur)} fmtVal={(v) => fmtMoney(v, cur)}
              footer={(d) => {
                const m = d.values.revenue - d.values.cost;
                return <>Margin <b style={{ color: m >= 0 ? 'var(--primary)' : 'var(--red)' }}>{fmtMoney(m, cur)}</b></>;
              }} />
          </section>

          <section className="device-card">
            <div className="card-head-row">
              <h2 className="card-heading">Invoice Status</h2>
              <span className="card-period">{db.invoices.filter((i) => (i.type || 'invoice') === 'invoice' && i.status !== 'cancelled').length} invoices</span>
            </div>
            <div className="device-content">
              <div className="device-legend">
                {donut.map((d) => (
                  <button key={d.key} className={`device-legend-item ${slice === d.key ? 'on' : ''} ${slice && slice !== d.key ? 'dim' : ''}`}
                    onMouseEnter={() => setSlice(d.key)} onMouseLeave={() => setSlice(null)} onFocus={() => setSlice(d.key)} onBlur={() => setSlice(null)}
                    onClick={() => go('invoices', null, { status: d.key })} title={`View ${d.label.toLowerCase()} invoices`}>
                    <span className="device-dot" style={{ background: `linear-gradient(135deg, ${d.grad[0]}, ${d.grad[1]})` }} />
                    <span><b>{Math.round((d.value / donutTotal) * 100)}%</b> {d.label}</span>
                    <span className="dl-count">{d.value}</span>
                  </button>
                ))}
                <span className="dl-hint">Click a status to open those invoices</span>
              </div>
              <Donut data={donut} active={slice} onActive={setSlice} centerLabel="Invoices" onSelect={(k) => go('invoices', null, { status: k })} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
