import React, { useEffect, useRef, useState } from 'react';

/* ── brand droplet logo ── */
export function DropLogo({ size = 38 }) {
  return (
    <svg className="drop" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="vwg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" /><stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <path d="M50 4 C50 4 14 46 14 66 a36 36 0 0 0 72 0 C86 46 50 4 50 4Z" fill="url(#vwg)" />
      <path d="M32 62 a18 18 0 0 0 14 18" stroke="#e0f2fe" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".85" />
    </svg>
  );
}

/* ── toast system (event based) ── */
export function toast(msg) { window.dispatchEvent(new CustomEvent('vw-toast', { detail: msg })); }
export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const h = (e) => {
      const id = Math.random().toString(36).slice(2);
      setItems((t) => [...t, { id, msg: e.detail }]);
      setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 3200);
    };
    window.addEventListener('vw-toast', h);
    return () => window.removeEventListener('vw-toast', h);
  }, []);
  return <div className="toasts">{items.map((t) => <div key={t.id} className="toast">{t.msg}</div>)}</div>;
}

/* ── click-outside hook (for dropdowns) ── */
export function useClickOutside(onOutside) {
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onOutside(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onOutside]);
  return ref;
}

/* ── modal (Esc closes) ── */
export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button className="x" onClick={onClose} aria-label="Close">×</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ── confirm dialog ── */
export function Confirm({ message, onYes, onNo }) {
  return (
    <Modal title="Please confirm" onClose={onNo}>
      <p>{message}</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
        <button className="btn" onClick={onNo}>Cancel</button>
        <button className="btn danger" onClick={onYes}>Yes, continue</button>
      </div>
    </Modal>
  );
}

/* ── pagination ── */
export function Pagination({ page, pageSize, total, onPage, onPageSize }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const pages = [];
  const win = [page - 2, page - 1, page, page + 1, page + 2].filter((p) => p >= 1 && p <= totalPages);
  return (
    <div className="pagination">
      <span className="small muted">Showing {from}–{to} of {total}</span>
      <div className="pg-btns">
        <button className="btn small" disabled={page <= 1} onClick={() => onPage(page - 1)}>← Prev</button>
        {win.map((p) => <button key={p} className={`btn small ${p === page ? 'primary' : ''}`} onClick={() => onPage(p)}>{p}</button>)}
        <button className="btn small" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next →</button>
      </div>
      <label className="small muted">Rows
        <select className="input" style={{ width: 'auto', marginLeft: 6 }} value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  );
}

/* ── sortable table header ── */
export function SortTh({ label, k, sort, onSort, num }) {
  const active = sort.key === k;
  return (
    <th className={num ? 'num' : ''} onClick={() => onSort(k)} style={{ cursor: 'pointer', userSelect: 'none' }} title="Click to sort">
      {label} {active ? (sort.dir === 'asc' ? '▲' : '▼') : <span style={{ opacity: .35 }}>↕</span>}
    </th>
  );
}

/* ── simple SVG bar chart ── */
export function BarChart({ data, height = 180 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 560, pad = 8, bw = Math.max(10, (w - pad * 2) / Math.max(1, data.length) - 10);
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} role="img" aria-label="Bar chart">
      {data.map((d, i) => {
        const h = (d.value / max) * (height - 42);
        const x = pad + i * ((w - pad * 2) / Math.max(1, data.length)) + 5;
        return (
          <g key={i}>
            <rect x={x} y={height - 24 - h} width={bw} height={h} rx="5" fill={d.color || '#0ea5e9'} />
            <text x={x + bw / 2} y={height - 8} textAnchor="middle" fontSize="10" fill="#5b7a93">{d.label}</text>
            <title>{`${d.label}: ${d.display ?? d.value}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

/* ── simple SVG line/area chart ── */
export function LineChart({ data, height = 200 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 560, padL = 10, padB = 24, padT = 12;
  const step = data.length > 1 ? (w - padL * 2) / (data.length - 1) : 0;
  const pts = data.map((d, i) => [padL + i * step, padT + (1 - d.value / max) * (height - padB - padT)]);
  const line = pts.map((p) => p.join(',')).join(' ');
  const area = pts.length ? `${padL},${height - padB} ${line} ${padL + (data.length - 1) * step},${height - padB}` : '';
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} role="img" aria-label="Line chart">
      <defs>
        <linearGradient id="vwarea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" stopOpacity=".35" /><stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
        </linearGradient>
      </defs>
      {pts.length > 0 && <polygon points={area} fill="url(#vwarea)" />}
      {pts.length > 0 && <polyline points={line} fill="none" stroke="#0ea5e9" strokeWidth="2.5" strokeLinejoin="round" />}
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#0284c7"><title>{`${data[i].label}: ${data[i].display ?? data[i].value}`}</title></circle>)}
      {data.map((d, i) => <text key={i} x={padL + i * step} y={height - 6} textAnchor="middle" fontSize="10" fill="#5b7a93">{d.label}</text>)}
    </svg>
  );
}

/* ── status pill ── */
export function Pill({ status }) {
  const map = { draft: 'Draft', sent: 'Sent', paid: 'Paid', overdue: 'Overdue', cancelled: 'Cancelled', received: 'Received', pending: 'Pending' };
  const cls = { draft: 'st-draft', sent: 'st-sent', paid: 'st-paid', overdue: 'st-overdue', cancelled: 'st-cancelled', received: 'st-paid', pending: 'st-sent' };
  return <span className={`pill ${cls[status] || 'st-draft'}`}>{map[status] || status}</span>;
}

export function Empty({ icon, title, hint }) {
  return <div className="empty"><div className="big">{icon}</div><div className="bold">{title}</div><div className="small">{hint}</div></div>;
}
