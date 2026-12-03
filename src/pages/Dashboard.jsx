import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate, fmtNum } from '../lib/utils.js';
import { Sparkline, AreaChart, Donut, Icon, Pill } from '../components/ui.jsx';

const STATUS_META = {
  paid: { label: 'Paid', color: '#2563EB', circle: 'ic-paid', icon: 'check' },
  sent: { label: 'Awaiting payment', color: '#38BDF8', circle: 'ic-sent', icon: 'send' },
  overdue: { label: 'Overdue', color: 'var(--c-overdue)', textColor: 'var(--shell)', circle: 'ic-overdue', icon: 'alert' },
  draft: { label: 'Draft', color: 'var(--c-draft)', textColor: 'var(--ink)', circle: 'ic-draft', icon: 'invoice' },
};

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const shortMoney = (v, cur) => (v >= 1e6 ? `${cur}${(v / 1e6).toFixed(1)}m` : v >= 1000 ? `${cur}${Math.round(v / 1000)}k` : `${cur}${Math.round(v)}`);

export default function Dashboard({ go, openInvoiceForm }) {
  const { db, invoiceTotal, invoicePaid, displayStatus, clientById, stock } = useStore();
  const cur = db.settings.currency;
  const [filter, setFilter] = useState('all');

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
    const cost = bought.reduce((s, p) => s + (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), 0);
    const kl = bought.reduce((s, p) => s + (Number(p.volumeKL) || 0), 0);
    const outstanding = db.invoices.filter((i) => ['sent', 'overdue'].includes(displayStatus(i)) && (i.issueDate || '') <= `${m.key}-31`)
      .reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
    return { ...m, invoiced, collected, cost, kl, outstanding };
  }), [months, db.invoices, db.payments, db.purchases]);

  const stats = useMemo(() => {
    const live = db.invoices.filter((i) => !['cancelled', 'draft'].includes(i.status));
    const invoiced = live.reduce((s, i) => s + invoiceTotal(i), 0);
    const collected = live.reduce((s, i) => s + invoicePaid(i.id), 0);
    const outstanding = live.reduce((s, i) => s + Math.max(0, invoiceTotal(i) - invoicePaid(i.id)), 0);
    const counts = { paid: 0, sent: 0, overdue: 0, draft: 0 };
    db.invoices.forEach((i) => { const st = displayStatus(i); if (counts[st] !== undefined) counts[st] += 1; });
    return { invoiced, collected, outstanding, counts };
  }, [db.invoices, db.payments]);

  const recent = useMemo(() => {
    const list = [...db.invoices].filter((i) => i.status !== 'cancelled').sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
    const f = list.filter((i) => {
      const st = displayStatus(i);
      if (filter === 'unpaid') return st === 'sent' || st === 'overdue';
      if (filter === 'all') return true;
      return st === filter;
    });
    return f.slice(0, 5);
  }, [db.invoices, db.payments, filter]);

  const donut = Object.entries(STATUS_META).map(([k, m]) => ({ label: m.label, value: stats.counts[k], color: m.color, textColor: m.textColor }));
  const donutTotal = donut.reduce((s, d) => s + d.value, 0) || 1;
  const period = `${series[0].label} ${series[0].year !== series[5].year ? series[0].year : ''} – ${series[5].label} ${series[5].year}`.replace('  ', ' ');
  const greeting = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; })();

  return (
    <div className="dash">
      <div className="dash-hello">
        <div>
          <h1>{greeting}, {(db.user?.name || '').split(' ')[0]}</h1>
          <p>Here's how Visionaries Water is performing.</p>
        </div>
        <button className="btn primary" onClick={() => openInvoiceForm(null)}><Icon name="plus" size={15} /> New invoice</button>
      </div>

      <div className="dashboard-grid">
        {/* LEFT COLUMN */}
        <div className="left-column">
          <div className="metrics-grid">
            <button className="metric-card hero" onClick={() => go('invoices')}>
              <div className="metric-label">Total Invoiced</div>
              <div className="metric-bottom"><div className="metric-value">{fmtMoney(stats.invoiced, cur)}</div><Sparkline values={series.map((m) => m.invoiced)} color="#FFFFFF" /></div>
            </button>
            <button className="metric-card soft" onClick={() => go('payments')}>
              <div className="metric-label">Collected</div>
              <div className="metric-bottom"><div className="metric-value">{fmtMoney(stats.collected, cur)}</div><Sparkline values={series.map((m) => m.collected)} color="#2563EB" /></div>
            </button>
            <button className="metric-card neutral" onClick={() => go('invoices')}>
              <div className="metric-label">Outstanding</div>
              <div className="metric-bottom"><div className="metric-value">{fmtMoney(stats.outstanding, cur)}</div><Sparkline values={series.map((m) => m.outstanding)} color="var(--ink)" /></div>
            </button>
            <button className="metric-card soft" onClick={() => go('purchases')}>
              <div className="metric-label">Water in Stock</div>
              <div className="metric-bottom"><div className="metric-value">{fmtNum(stock.available / 1000)} <small>kL</small></div><Sparkline values={series.map((m) => m.kl)} color="#38BDF8" /></div>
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
              <h2 className="card-heading">Revenue vs Water Cost</h2>
              <span className="card-period">{period}</span>
            </div>
            <div className="booking-chart-wrap">
              <AreaChart
                data={series.map((m) => ({ label: m.label, value: m.invoiced, display: `Revenue ${fmtMoney(m.invoiced, cur)}`, compare: m.cost, compareDisplay: `Water cost ${fmtMoney(m.cost, cur)}` }))}
                compare fmtY={(v) => shortMoney(v, cur)} />
              <div className="booking-legend">
                <div className="legend-item-small"><span className="legend-dot-sm" style={{ backgroundColor: '#2563EB' }} />Revenue</div>
                <div className="legend-item-small"><span className="legend-dot-sm" style={{ backgroundColor: 'var(--ink)' }} />Water cost</div>
              </div>
            </div>
          </section>

          <section className="device-card">
            <div className="card-head-row">
              <h2 className="card-heading">Invoice Status</h2>
              <span className="card-period">{db.invoices.filter((i) => i.status !== 'cancelled').length} invoices</span>
            </div>
            <div className="device-content">
              <div className="device-legend">
                {donut.map((d) => (
                  <div key={d.label} className="device-legend-item">
                    <span className="device-dot" style={{ backgroundColor: d.color }} />
                    <span><b>{Math.round((d.value / donutTotal) * 100)}%</b> {d.label}</span>
                  </div>
                ))}
              </div>
              <Donut data={donut} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
