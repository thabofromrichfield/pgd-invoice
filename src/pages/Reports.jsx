import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtNum, calcInvoice, invoiceLitres, downloadCSV } from '../lib/utils.js';
import { BarChart, BarTrend, toast } from '../components/ui.jsx';

export default function Reports() {
  const { db, invoiceTotal, invoicePaid, displayStatus, clientById, supplierById, stock } = useStore();
  const cur = db.settings.currency;
  const [from, setFrom] = useState('2025-01-01');
  const [to, setTo] = useState('2026-12-31');

  const inRange = (d) => d >= from && d <= to;
  const live = db.invoices.filter((i) => i.status !== 'cancelled' && inRange(i.issueDate));
  const revenue = live.reduce((s, i) => s + invoiceTotal(i), 0);
  const collected = live.reduce((s, i) => s + invoicePaid(i.id), 0);
  const waterCost = db.purchases.filter((p) => p.status === 'received' && inRange(p.date))
    .reduce((s, p) => s + (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), 0);
  const litresSold = live.reduce((s, i) => s + invoiceLitres(i), 0);
  const margin = revenue - waterCost;

  // 6 months ending at the latest activity inside the selected range
  const monthly = useMemo(() => {
    const dates = [...db.invoices.map((i) => i.issueDate), ...db.purchases.map((p) => p.date)].filter((d) => d && inRange(d)).sort();
    const toDate = new Date(to + 'T00:00:00'); const now = new Date();
    let end = dates.length ? new Date(dates[dates.length - 1] + 'T00:00:00') : (toDate < now ? toDate : now);
    const months = [];
    for (let k = 5; k >= 0; k--) {
      const d = new Date(end.getFullYear(), end.getMonth() - k, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const value = db.invoices.filter((i) => !['cancelled', 'draft'].includes(i.status) && (i.issueDate || '').startsWith(key)).reduce((s, i) => s + invoiceTotal(i), 0);
      const cost = db.purchases.filter((p) => p.status === 'received' && (p.date || '').startsWith(key))
        .reduce((s, p) => s + (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0), 0);
      months.push({ label: d.toLocaleDateString('en-ZA', { month: 'short' }), value, display: `Revenue ${fmtMoney(value, cur)}`, compare: cost, compareDisplay: `Water cost ${fmtMoney(cost, cur)}` });
    }
    return months;
  }, [db.invoices, db.purchases, from, to]);
  const short = (v) => (v >= 1000 ? `${cur}${Math.round(v / 1000)}k` : `${cur}${Math.round(v)}`);

  const topClients = useMemo(() => {
    const map = new Map();
    live.forEach((i) => map.set(i.clientId, (map.get(i.clientId) || 0) + invoiceTotal(i)));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
      .map(([id, v]) => ({ label: clientById(id)?.name || '—', value: v, display: fmtMoney(v, cur) }));
  }, [live]);

  const supplierSpend = useMemo(() => {
    const map = new Map();
    db.purchases.filter((p) => p.status === 'received' && inRange(p.date)).forEach((p) => {
      const v = (Number(p.volumeKL) || 0) * (Number(p.costPerKL) || 0) + (Number(p.deliveryFee) || 0);
      map.set(p.supplierId, (map.get(p.supplierId) || 0) + v);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1])
      .map(([id, v]) => ({ label: supplierById(id)?.name || '—', value: v, display: fmtMoney(v, cur) }));
  }, [db.purchases, from, to]);

  const aging = useMemo(() => {
    const buckets = { 'Not due': 0, '1–30 days': 0, '31–60 days': 0, '60+ days': 0 };
    const today = new Date().toISOString().slice(0, 10);
    db.invoices.filter((i) => i.status !== 'cancelled').forEach((i) => {
      const bal = Math.max(0, invoiceTotal(i) - invoicePaid(i.id));
      if (bal <= 0) return;
      if (!i.dueDate || i.dueDate >= today) buckets['Not due'] += bal;
      else {
        const days = Math.floor((new Date(today) - new Date(i.dueDate)) / 86400000);
        if (days <= 30) buckets['1–30 days'] += bal; else if (days <= 60) buckets['31–60 days'] += bal; else buckets['60+ days'] += bal;
      }
    });
    const colors = ['linear-gradient(90deg, #7DD3FC, #BAE6FD)', 'linear-gradient(90deg, #3B82F6, #93C5FD)', 'linear-gradient(90deg, #1D4ED8, #60A5FA)', 'linear-gradient(90deg, var(--ink), var(--muted))'];
    return Object.entries(buckets).map(([label, value], i) => ({ label, value, display: fmtMoney(value, cur), color: colors[i] }));
  }, [db.invoices, db.payments]);

  const exportSummary = () => {
    downloadCSV('visionaries-water-report.csv', [
      ['Visionaries Water — Report', `${from} to ${to}`],
      ['Revenue invoiced', revenue.toFixed(2)], ['Collected', collected.toFixed(2)],
      ['Water purchase cost', waterCost.toFixed(2)], ['Gross margin', margin.toFixed(2)],
      ['Litres sold', litresSold.toFixed(0)], ['Stock available (kL)', (stock.available / 1000).toFixed(2)],
      [], ['Top clients'], ['Client', 'Invoiced'],
      ...topClients.map((c) => [c.label, c.value.toFixed(2)]),
      [], ['Supplier spend'], ['Supplier', 'Spend'],
      ...supplierSpend.map((c) => [c.label, c.value.toFixed(2)]),
    ]);
    toast('Report exported to CSV');
  };

  return (
    <div>
      <div className="toolbar">
        <label className="small muted">From <input type="date" className="input" style={{ width: 'auto' }} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="small muted">To <input type="date" className="input" style={{ width: 'auto' }} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <div className="spacer" />
        <button className="btn" onClick={() => window.print()}>Print report</button>
        <button className="btn primary" onClick={exportSummary}>Export CSV</button>
      </div>

      <div className="grid kpi">
        <div className="card kpi"><div className="label">Revenue (invoiced)</div><div className="value">{fmtMoney(revenue, cur)}</div></div>
        <div className="card kpi"><div className="label">Collected</div><div className="value" style={{ color: 'var(--primary)' }}>{fmtMoney(collected, cur)}</div></div>
        <div className="card kpi"><div className="label">Water purchase cost</div><div className="value">{fmtMoney(waterCost, cur)}</div></div>
        <div className="card kpi"><div className="label">Gross margin</div><div className="value" style={{ color: margin >= 0 ? 'var(--primary)' : 'var(--red)' }}>{fmtMoney(margin, cur)}</div><div className="hint">{revenue ? Math.round((margin / revenue) * 100) : 0}% of revenue</div></div>
        <div className="card kpi"><div className="label">Water sold</div><div className="value">{fmtNum(litresSold / 1000)} kL</div><div className="hint">{fmtNum(litresSold)} litres</div></div>
      </div>

      <div className="grid charts" style={{ marginTop: 18 }}>
        <div className="chart-card">
          <div className="card-head-row"><h2 className="card-heading">Revenue vs Water Cost</h2><span className="card-period">6-month trend</span></div>
          <BarTrend
            data={monthly.map((m) => ({ label: m.label, values: { revenue: m.value, cost: m.compare } }))}
            series={[{ key: 'revenue', label: 'Revenue', grad: ['#3B82F6', '#1D4ED8'] }, { key: 'cost', label: 'Water cost', grad: ['#BAE6FD', '#38BDF8'] }]}
            fmtY={short} fmtVal={(v) => fmtMoney(v, cur)}
            footer={(d) => <>Margin <b>{fmtMoney(d.values.revenue - d.values.cost, cur)}</b></>} />
        </div>
        <div className="card"><h3>Top clients by invoiced value</h3><BarChart data={topClients} /></div>
        <div className="card"><h3>Supplier spend (water bought)</h3><BarChart data={supplierSpend} /></div>
        <div className="card"><h3>Outstanding balance aging</h3><BarChart data={aging} /></div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Client statement summary</h3>
        <div className="table-wrap"><table>
          <thead><tr><th>Client</th><th className="num">Invoices</th><th className="num">Invoiced</th><th className="num">Paid</th><th className="num">Outstanding</th></tr></thead>
          <tbody>{db.clients.map((c) => {
            const invs = db.invoices.filter((i) => i.clientId === c.id && i.status !== 'cancelled');
            const inv = invs.reduce((s, i) => s + invoiceTotal(i), 0);
            const paid = invs.reduce((s, i) => s + invoicePaid(i.id), 0);
            return <tr key={c.id}><td>{c.name}</td><td className="num">{invs.length}</td><td className="num">{fmtMoney(inv, cur)}</td><td className="num">{fmtMoney(paid, cur)}</td><td className="num bold">{fmtMoney(Math.max(0, inv - paid), cur)}</td></tr>;
          })}</tbody>
        </table></div>
      </div>
    </div>
  );
}
