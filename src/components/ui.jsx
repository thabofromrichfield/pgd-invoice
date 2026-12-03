import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/* ── brand logo (PGD mark) ── */
export function DropLogo({ size = 38, full = false }) {
  return full
    ? <img className="brand-logo-full" src="/logo.png" alt="PGD" width={size} height={size} />
    : <img className="brand-logo" src="/logo-icon.png" alt="PGD" width={size} height={size} style={{ borderRadius: size * 0.24 }} />;
}

/* ── line icon set (stroke icons, matches design) ── */
const ICONS = {
  home: <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />,
  invoice: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></>,
  clients: <><rect x="4" y="2" width="16" height="20" rx="2" /><circle cx="12" cy="10" r="2.5" /><path d="M8 17c0-2 1.8-3 4-3s4 1 4 3" /><line x1="2" y1="7" x2="4" y2="7" /><line x1="2" y1="12" x2="4" y2="12" /><line x1="2" y1="17" x2="4" y2="17" /></>,
  supplier: <><path d="M3 21V9l6 4V9l6 4V5l6 3v13z" /><line x1="3" y1="21" x2="21" y2="21" /></>,
  drop: <path d="M12 2.5s-6.5 7.2-6.5 11.8a6.5 6.5 0 0 0 13 0C18.5 9.7 12 2.5 12 2.5z" />,
  card: <><rect x="2" y="5" width="20" height="14" rx="2.5" /><line x1="2" y1="10" x2="22" y2="10" /><line x1="6" y1="15" x2="10" y2="15" /></>,
  chart: <><line x1="4" y1="20" x2="20" y2="20" /><rect x="6" y="11" width="3" height="6" rx="1" /><rect x="11" y="7" width="3" height="10" rx="1" /><rect x="16" y="4" width="3" height="13" rx="1" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
  search: <><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.6" y2="16.6" /></>,
  back: <><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2.5" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  send: <><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></>,
  x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
  trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" /><circle cx="12" cy="12" r="3" /></>,
  truck: <><rect x="1" y="6" width="14" height="10" rx="1.5" /><path d="M15 9h4l3 3v4h-7z" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.7-2.5 2-2.5 3.5" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>,
  printer: <><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="22 6 12 13 2 6" /></>,
  arrow: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
  chevron: <polyline points="9 6 15 12 9 18" />,
  more: <><circle cx="5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="19" cy="12" r="1.3" fill="currentColor" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  wallet: <><path d="M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2" /><path d="M22 11h-5a2 2 0 0 0 0 4h5z" /></>,
  refresh: <><polyline points="21 4 21 10 15 10" /><path d="M20.5 15a8.5 8.5 0 1 1-2-8.9L21 10" /></>,
  scan: <><path d="M4 8V6a2 2 0 0 1 2-2h2" /><path d="M16 4h2a2 2 0 0 1 2 2v2" /><path d="M20 16v2a2 2 0 0 1-2 2h-2" /><path d="M8 20H6a2 2 0 0 1-2-2v-2" /><line x1="4" y1="12" x2="20" y2="12" /></>,
};
export function Icon({ name, size = 16, stroke = 2, className = '' }) {
  return (
    <svg className={`ico-svg ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name] || ICONS.home}</svg>
  );
}

/* smooth curve through points (Catmull-Rom → Bézier) */
export function smoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/* ── metric sparkline ── */
export function Sparkline({ values, color = '#2563EB' }) {
  const v = values.length ? values : [0, 0];
  const max = Math.max(...v), min = Math.min(...v), range = max - min || 1;
  const pts = v.map((x, i) => [3 + (i * 64) / Math.max(1, v.length - 1), 23 - ((x - min) / range) * 17]);
  return (
    <svg className="sparkline-svg" viewBox="0 0 70 28" fill="none" aria-hidden="true">
      <path d={smoothPath(pts)} style={{ stroke: color }} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ── smooth gradient area chart with up to two series ── */
export function AreaChart({ data, height = 215, fmtY = (v) => v, compare }) {
  const all = data.flatMap((d) => [d.value, compare ? d.compare || 0 : 0]);
  const raw = Math.max(1, ...all) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const niceStep = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw);
  const max = niceStep * 4;
  const W = 385, L = 54, R = 20, T = 30, B = 45;
  const step = data.length > 1 ? (W - L - R) / (data.length - 1) : 0;
  const y = (v) => T + (1 - v / max) * (height - T - B);
  const pts = data.map((d, i) => [L + i * step, y(d.value)]);
  const cpts = compare ? data.map((d, i) => [L + i * step, y(d.compare || 0)]) : [];
  const line = smoothPath(pts);
  const base = height - B;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const peak = pts.reduce((m, p, i) => (data[i].value >= data[m].value ? i : m), 0);
  return (
    <svg className="booking-svg" viewBox={`0 0 ${W} ${height}`} fill="none" role="img" aria-label="Trend chart">
      <defs>
        <linearGradient id="vwLine" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stopColor="#38BDF8" /><stop offset="55%" stopColor="#3B82F6" /><stop offset="100%" stopColor="#2563EB" /></linearGradient>
        <linearGradient id="vwArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" stopOpacity=".32" /><stop offset="65%" stopColor="#38BDF8" stopOpacity=".10" /><stop offset="100%" stopColor="#38BDF8" stopOpacity="0" /></linearGradient>
      </defs>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={L - 4} x2={W - R} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity=".07" />
          <text x={L - 10} y={y(t) + 3.5} style={{ fill: 'var(--muted)' }} fontSize="10" fontWeight="500" textAnchor="end">{fmtY(t)}</text>
        </g>
      ))}
      {data.map((d, i) => <text key={i} x={L + i * step} y={height - 22} style={{ fill: 'var(--muted)' }} fontSize="10.5" fontWeight="500" textAnchor="middle">{d.label}</text>)}
      {pts.length > 1 && <path d={`${line} L ${pts[pts.length - 1][0]} ${base} L ${pts[0][0]} ${base} Z`} fill="url(#vwArea)" />}
      {compare && cpts.length > 1 && <path d={smoothPath(cpts)} style={{ stroke: 'var(--ink)' }} strokeOpacity=".75" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />}
      <path d={line} stroke="url(#vwLine)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="9" fill="transparent"><title>{`${data[i].label}: ${data[i].display ?? data[i].value}${compare ? ` · ${data[i].compareDisplay ?? data[i].compare}` : ''}`}</title></circle>)}
      {pts.length > 0 && <circle cx={pts[peak][0]} cy={pts[peak][1]} r="4.6" style={{ fill: 'var(--shell)' }} stroke="#2563EB" strokeWidth="2.4" pointerEvents="none" />}
      {compare && cpts.length > 0 && <circle cx={cpts[cpts.length - 1][0]} cy={cpts[cpts.length - 1][1]} r="4.2" style={{ fill: 'var(--ink)', stroke: 'var(--shell)' }} strokeWidth="1.8" />}
    </svg>
  );
}

/* ── interactive grouped bar chart ──
   series: [{ key, label, grad: [from, to] }]
   data:   [{ label, sub?, values: { [key]: number } }]
   Hover a month for a tooltip, click to pin it, click legend items to toggle series. */
export function BarTrend({ data, series, fmtY = (v) => v, fmtVal = (v) => v, footer, height = 240 }) {
  const uid = useId().replace(/:/g, '');
  const [hidden, setHidden] = useState(() => new Set());
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [grown, setGrown] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(t); }, []);

  const visible = series.filter((s) => !hidden.has(s.key));
  const rawMax = Math.max(1, ...data.flatMap((d) => visible.map((s) => d.values[s.key] || 0))) / 4;
  const mag = 10 ** Math.floor(Math.log10(rawMax));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= rawMax);
  const max = step * 4;

  const W = 560, L = 50, R = 8, T = 14, B = 30;
  const plotH = height - T - B, plotW = W - L - R;
  const colW = plotW / Math.max(1, data.length);
  const gap = 6;
  const barW = Math.min(30, (colW * 0.62 - gap * (visible.length - 1)) / Math.max(1, visible.length));
  const groupW = barW * visible.length + gap * (visible.length - 1);
  const y = (v) => T + plotH - (v / max) * plotH;
  const active = hover ?? pinned;

  const toggle = (k) => setHidden((h) => {
    const n = new Set(h);
    if (n.has(k)) n.delete(k); else if (series.length - n.size > 1) n.add(k);
    return n;
  });

  return (
    <div className="bartrend">
      <div className="bt-legend">
        {series.map((s) => (
          <button key={s.key} className={`bt-legend-item ${hidden.has(s.key) ? 'off' : ''}`} onClick={() => toggle(s.key)} title={hidden.has(s.key) ? `Show ${s.label}` : `Hide ${s.label}`}>
            <span className="bt-swatch" style={{ background: `linear-gradient(180deg, ${s.grad[0]}, ${s.grad[1]})` }} />{s.label}
          </button>
        ))}
      </div>
      <div className="bt-plot" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} className="bt-svg" role="img" aria-label="Bar chart">
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: s.grad[0] }} /><stop offset="100%" style={{ stopColor: s.grad[1] }} />
              </linearGradient>
            ))}
          </defs>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line x1={L} x2={W - R} y1={y(step * i)} y2={y(step * i)} className="bt-grid" />
              <text x={L - 8} y={y(step * i) + 3.5} textAnchor="end" className="bt-axis">{fmtY(step * i)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = L + colW * i + colW / 2;
            const isActive = active === i;
            return (
              <g key={i} className={`bt-col ${active !== null && !isActive ? 'dim' : ''}`}>
                <rect x={L + colW * i + 2} y={T} width={colW - 4} height={plotH} rx="10" className={`bt-band ${isActive ? 'on' : ''}`} />
                {visible.map((s, j) => {
                  const v = d.values[s.key] || 0;
                  const h = Math.max(v > 0 ? 3 : 0, (v / max) * plotH);
                  return (
                    <rect key={s.key} x={cx - groupW / 2 + j * (barW + gap)} y={T + plotH - h} width={barW} height={h} rx={Math.min(7, barW / 2)}
                      fill={`url(#${uid}-${s.key})`} className="bt-bar"
                      style={{ transform: grown ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${i * 45 + j * 30}ms` }} />
                  );
                })}
                <text x={cx} y={height - 9} textAnchor="middle" className={`bt-axis bt-x ${isActive ? 'on' : ''}`}>{d.label}</text>
                <rect x={L + colW * i} y={0} width={colW} height={height} fill="transparent" style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHover(i)} onClick={() => setPinned((p) => (p === i ? null : i))} />
              </g>
            );
          })}
        </svg>
        {active !== null && data[active] && (
          <div className="bt-tip" style={{ left: `${((L + colW * active + colW / 2) / W) * 100}%` }}>
            <div className="bt-tip-title">{data[active].label} {data[active].sub || ''}{pinned === active && <span className="bt-pin">pinned</span>}</div>
            {series.map((s) => (
              <div key={s.key} className={`bt-tip-row ${hidden.has(s.key) ? 'off' : ''}`}>
                <span className="bt-swatch" style={{ background: `linear-gradient(180deg, ${s.grad[0]}, ${s.grad[1]})` }} />
                <span>{s.label}</span><b>{fmtVal(data[active].values[s.key] || 0)}</b>
              </div>
            ))}
            {footer && <div className="bt-tip-foot">{footer(data[active])}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── interactive donut chart ──
   data: [{ key, label, value, grad: [from, to], text }]  ·  hover/focus a slice to highlight, click to select */
export function Donut({ data, size = 220, onSelect, active: activeProp, onActive, centerLabel = 'Total' }) {
  const uid = useId().replace(/:/g, '');
  const [hoverLocal, setHoverLocal] = useState(null);
  const active = activeProp !== undefined ? activeProp : hoverLocal;
  const setActive = onActive || setHoverLocal;
  const total = data.reduce((s, d) => s + d.value, 0);
  const cx = 120, cy = 120, R = 92, r = 56;
  let a = -Math.PI / 2;
  const pol = (rad, ang) => [cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)];
  const slices = total ? data.filter((d) => d.value > 0).map((d) => {
    const sweep = (d.value / total) * Math.PI * 2;
    const a0 = a, a1 = a + Math.min(sweep, Math.PI * 2 - 0.0001);
    a += sweep;
    const big = sweep > Math.PI ? 1 : 0;
    const [x0, y0] = pol(R, a0), [x1, y1] = pol(R, a1), [x2, y2] = pol(r, a1), [x3, y3] = pol(r, a0);
    const mid = (a0 + a1) / 2, [lx, ly] = pol((R + r) / 2, mid);
    return { ...d, pct: Math.round((d.value / total) * 100), lx, ly, dx: Math.cos(mid) * 9, dy: Math.sin(mid) * 9,
      path: `M ${x0} ${y0} A ${R} ${R} 0 ${big} 1 ${x1} ${y1} L ${x2} ${y2} A ${r} ${r} 0 ${big} 0 ${x3} ${y3} Z` };
  }) : [];
  const cur = slices.find((s) => s.key === active);
  return (
    <div className="donut-wrap" style={{ width: size, height: size }}>
      <svg className="donut-svg" viewBox="0 0 240 240" fill="none" role="img" aria-label="Donut chart" onMouseLeave={() => setActive(null)}>
        <defs>
          {data.map((d) => (
            <linearGradient key={d.key} id={`${uid}-${d.key}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: d.grad[0] }} /><stop offset="100%" style={{ stopColor: d.grad[1] }} />
            </linearGradient>
          ))}
        </defs>
        <circle cx={cx} cy={cy} r="104" strokeWidth="5" fill="none" className="donut-ring" />
        {slices.length === 0 && <circle cx={cx} cy={cy} r={(R + r) / 2} strokeWidth={R - r} className="donut-empty" />}
        {slices.map((s) => {
          const on = active === s.key;
          return (
            <g key={s.key} className={`donut-slice ${active && !on ? 'dim' : ''}`} tabIndex={0} role="button" aria-label={`${s.label}: ${s.value} (${s.pct}%)`}
              style={{ transform: on ? `translate(${s.dx}px, ${s.dy}px)` : 'none' }}
              onMouseEnter={() => setActive(s.key)} onFocus={() => setActive(s.key)} onBlur={() => setActive(null)}
              onClick={() => onSelect && onSelect(s.key)} onKeyDown={(e) => { if (e.key === 'Enter' && onSelect) onSelect(s.key); }}>
              <path d={s.path} fill={`url(#${uid}-${s.key})`} style={{ stroke: 'var(--donut-gap)' }} strokeWidth="2.5" />
              {s.pct >= 8 && <text x={s.lx} y={s.ly + 4.5} style={{ fill: s.text || '#FFFFFF' }} fontSize="12.5" fontWeight="700" textAnchor="middle" pointerEvents="none">{s.pct}%</text>}
            </g>
          );
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" className="donut-c-val">{cur ? cur.value : total}</text>
        <text x={cx} y={cy + 15} textAnchor="middle" className="donut-c-lbl">{cur ? cur.label : centerLabel}</text>
      </svg>
    </div>
  );
}

/* ── toast system (event based) ── */
export function toast(msg) { window.dispatchEvent(new CustomEvent('pgd-toast', { detail: msg })); }
export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const h = (e) => {
      const id = Math.random().toString(36).slice(2);
      setItems((t) => [...t, { id, msg: e.detail }]);
      setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 3200);
    };
    window.addEventListener('pgd-toast', h);
    return () => window.removeEventListener('pgd-toast', h);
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

/* ── "More" overflow menu (secondary actions) ── */
export function MoreMenu({ items, label = 'More' }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const list = items.filter(Boolean);
  if (!list.length) return null;
  return (
    <div className="more-menu" ref={ref}>
      <button type="button" className={`ab-btn ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <Icon name="more" size={16} /><span>{label}</span>
      </button>
      {open && (
        <div className="more-panel" role="menu">
          {list.map((it, i) => it.divider
            ? <div key={i} className="more-div" />
            : <button key={i} role="menuitem" className={`more-item ${it.danger ? 'danger' : ''}`} onClick={() => { setOpen(false); it.onClick(); }}>
                <Icon name={it.icon || 'arrow'} size={15} /><span>{it.label}</span>
              </button>)}
        </div>
      )}
    </div>
  );
}

/* ── detail action bar: back · title area · primary actions · more ── */
export function ActionBar({ onBack, children, more }) {
  return (
    <div className="action-bar no-print">
      {onBack && <button type="button" className="ab-back" onClick={onBack} aria-label="Back" title="Back"><Icon name="back" size={16} /></button>}
      <div className="ab-group">{children}</div>
      {more && <MoreMenu items={more} />}
    </div>
  );
}
export function AbBtn({ icon, children, onClick, primary }) {
  return <button type="button" className={`ab-btn ${primary ? 'primary' : ''}`} onClick={onClick}>{icon && <Icon name={icon} size={15} />}<span>{children}</span></button>;
}

/* ── clickable table row helper ── */
export const rowLink = (onOpen) => ({
  className: 'row-link', tabIndex: 0, role: 'button',
  onClick: (e) => { if (e.target.closest('input,button,a,select,label,.sel-cell')) return; onOpen(); },
  onKeyDown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onOpen(); } },
});
export function RowChev() { return <td className="chev-cell" aria-hidden="true"><Icon name="chevron" size={16} /></td>; }

/* ── modal (Esc closes) ── */
export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);
  // While any modal is open, printing outputs ONLY the modal's document (not the page behind it).
  useEffect(() => {
    const b = document.body;
    b.dataset.modals = String((Number(b.dataset.modals) || 0) + 1);
    b.classList.add('modal-open');
    return () => {
      const n = Math.max(0, (Number(b.dataset.modals) || 1) - 1);
      b.dataset.modals = String(n);
      if (!n) b.classList.remove('modal-open');
    };
  }, []);
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button className="x" onClick={onClose} aria-label="Close">×</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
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

/* ── horizontal bar list (legible at any width) ── */
const BAR_COLORS = [
  'linear-gradient(90deg, #1D4ED8, #60A5FA)', 'linear-gradient(90deg, #2563EB, #93C5FD)', 'linear-gradient(90deg, #0284C7, #7DD3FC)',
  'linear-gradient(90deg, #1E40AF, #3B82F6)', 'linear-gradient(90deg, #3B82F6, #BFDBFE)', 'linear-gradient(90deg, #475569, #CBD5E1)'];
export function BarChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <div className="empty small">No data for this period.</div>;
  return (
    <div className="hbars">
      {data.map((d, i) => (
        <div key={i} className="hbar" title={`${d.label}: ${d.display ?? d.value}`}>
          <div className="hbar-top"><span className="hbar-label">{d.label}</span><span className="hbar-val">{d.display ?? d.value}</span></div>
          <div className="hbar-track"><div className="hbar-fill" style={{ width: `${Math.max(d.value > 0 ? 2 : 0, (d.value / max) * 100)}%`, background: d.color || BAR_COLORS[i % BAR_COLORS.length] }} /></div>
        </div>
      ))}
    </div>
  );
}

/* ── status pill ── */
export function Pill({ status }) {
  const map = { draft: 'Draft', sent: 'Sent', paid: 'Paid', overdue: 'Overdue', cancelled: 'Cancelled', received: 'Received', pending: 'Pending' };
  const cls = { draft: 'st-draft', sent: 'st-sent', paid: 'st-paid', overdue: 'st-overdue', cancelled: 'st-cancelled', received: 'st-paid', pending: 'st-sent' };
  return <span className={`pill ${cls[status] || 'st-draft'}`}>{map[status] || status}</span>;
}

const EMOJI_TO_ICON = { '🧾': 'invoice', '👥': 'clients', '🏭': 'supplier', '💧': 'drop', '💳': 'card', '🕘': 'clock', '⚙️': 'settings', '⏰': 'alert', '📅': 'calendar', '🚚': 'truck' };
export const iconName = (v) => EMOJI_TO_ICON[v] || v;
export function Empty({ icon, title, hint }) {
  return <div className="empty"><div className="empty-ico"><Icon name={iconName(icon)} size={22} /></div><div className="bold">{title}</div><div className="small">{hint}</div></div>;
}
