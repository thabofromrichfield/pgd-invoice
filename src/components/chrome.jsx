import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtMoney, fmtDate } from '../lib/utils.js';
import { useClickOutside, Modal, Icon, iconName, toast } from './ui.jsx';

/* ── global search (Ctrl+K) ── */
export function GlobalSearch({ go }) {
  const { db, clientById, supplierById, invoiceTotal } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const ref = useClickOutside(() => setOpen(false));

  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inputRef.current?.focus(); setOpen(true); }
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return null;
    const inv = db.invoices.filter((i) => i.number.toLowerCase().includes(s) || (clientById(i.clientId)?.name || '').toLowerCase().includes(s)).slice(0, 5);
    const cli = db.clients.filter((c) => c.name.toLowerCase().includes(s)).slice(0, 4);
    const sup = db.suppliers.filter((x) => x.name.toLowerCase().includes(s)).slice(0, 4);
    const pur = db.purchases.filter((p) => (p.ref || '').toLowerCase().includes(s) || (supplierById(p.supplierId)?.name || '').toLowerCase().includes(s)).slice(0, 4);
    return { inv, cli, sup, pur };
  }, [q, db.invoices, db.clients, db.suppliers, db.purchases]);

  const pick = (fn) => { fn(); setQ(''); setOpen(false); };

  return (
    <div className="gsearch" ref={ref}>
      <span className="gsearch-ico"><Icon name="search" size={15} /></span>
      <input ref={inputRef} className="input" placeholder="Search…   Ctrl+K"
        value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
      {open && q.trim().length >= 2 && (
        <div className="dd-panel gsearch-panel">
          {results && (results.inv.length + results.cli.length + results.sup.length + results.pur.length === 0) && (
            <div className="dd-empty">No results for “{q}”</div>
          )}
          {results?.inv.length > 0 && <>
            <div className="dd-group">Invoices</div>
            {results.inv.map((i) => <button key={i.id} className="dd-item" onClick={() => pick(() => go('invoices', i.id))}>
              <span className="dd-label"><Icon name="invoice" size={14} /> <b>{i.number}</b> · {clientById(i.clientId)?.name}</span><span className="muted small">{fmtMoney(invoiceTotal(i), db.settings.currency)}</span>
            </button>)}
          </>}
          {results?.cli.length > 0 && <>
            <div className="dd-group">Clients</div>
            {results.cli.map((c) => <button key={c.id} className="dd-item" onClick={() => pick(() => go('clients'))}>
              <span className="dd-label"><Icon name="clients" size={14} /> <b>{c.name}</b></span><span className="muted small">{c.type}</span>
            </button>)}
          </>}
          {results?.sup.length > 0 && <>
            <div className="dd-group">Suppliers</div>
            {results.sup.map((x) => <button key={x.id} className="dd-item" onClick={() => pick(() => go('suppliers'))}>
              <span className="dd-label"><Icon name="supplier" size={14} /> <b>{x.name}</b></span><span className="muted small">{x.type}</span>
            </button>)}
          </>}
          {results?.pur.length > 0 && <>
            <div className="dd-group">Purchases</div>
            {results.pur.map((p) => <button key={p.id} className="dd-item" onClick={() => pick(() => go('purchases'))}>
              <span className="dd-label"><Icon name="drop" size={14} /> <b>{p.ref || 'Purchase'}</b> · {supplierById(p.supplierId)?.name}</span><span className="muted small">{fmtDate(p.date)}</span>
            </button>)}
          </>}
        </div>
      )}
    </div>
  );
}

/* ── notifications bell ── */
export function NotificationsBell({ go }) {
  const { db, notifications, unreadCount, markNotifRead, markAllNotifsRead } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const list = notifications();

  return (
    <div className="dd-wrap" ref={ref}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label="Notifications" title="Notifications">
        <Icon name="bell" size={17} />{unreadCount > 0 && <span className="bell-badge">{unreadCount}</span>}
      </button>
      {open && (
        <div className="dd-panel dd-wide">
          <div className="dd-head">
            <span className="bold">Notifications</span>
            {list.length > 0 && <button className="link small" onClick={() => { markAllNotifsRead(); toast('All notifications marked as read'); }}>Mark all read</button>}
          </div>
          {list.length === 0 && <div className="dd-empty">All caught up — no alerts.</div>}
          {list.map((n) => {
            const unread = !db.notifRead.includes(n.id);
            return (
              <button key={n.id} className={`dd-item notif ${unread ? 'unread' : ''}`} onClick={() => { markNotifRead(n.id); setOpen(false); go(n.page, n.invoiceId || null); }}>
                <span className="notif-ico"><Icon name={iconName(n.icon)} size={15} /></span>
                <span style={{ flex: 1 }}><span className="bold small">{n.title}</span><br /><span className="small muted">{n.body}</span></span>
                {unread && <span className="dot" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── user menu ── */
export function UserMenu({ go, onLogout, onHelp, initials }) {
  const { db } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  return (
    <div className="dd-wrap" ref={ref}>
      <button className="user-profile" onClick={() => setOpen((o) => !o)} aria-label="Account menu">
        <span className="avatar-wrap"><span className="avatar-inner">{initials || (db.user.name || 'A')[0].toUpperCase()}</span><span className="notif-dot" /></span>
        <span className="user-info">
          <span className="user-name">{db.user.name}</span>
          <span className="user-role">{db.user.role || 'My Account'}</span>
        </span>
      </button>
      {open && (
        <div className="dd-panel dd-menu">
          <div className="dd-head"><span className="small muted">{db.user.email || 'Signed in'}</span></div>
          <button className="dd-item" onClick={() => { setOpen(false); go('profile'); }}><span className="dd-label"><Icon name="user" size={15} /> My profile</span></button>
          <button className="dd-item" onClick={() => { setOpen(false); go('settings'); }}><span className="dd-label"><Icon name="settings" size={15} /> Settings</span></button>
          <button className="dd-item" onClick={() => { setOpen(false); onHelp(); }}><span className="dd-label"><Icon name="help" size={15} /> Help & shortcuts</span></button>
          <button className="dd-item danger" onClick={() => { setOpen(false); onLogout(); }}><span className="dd-label"><Icon name="logout" size={15} /> Sign out</span></button>
        </div>
      )}
    </div>
  );
}

/* ── breadcrumbs ── */
export function Breadcrumbs({ page, label, onHome }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <button className="crumb-link" onClick={onHome}>Home</button>
      <span className="crumb-sep">/</span>
      <span className="crumb-cur">{label}</span>
    </nav>
  );
}

/* ── help & shortcuts modal ── */
export function HelpModal({ onClose }) {
  return (
    <Modal title="Help & keyboard shortcuts" onClose={onClose}>
      <table>
        <tbody>
          <tr><td><span className="kbd">Ctrl</span> + <span className="kbd">K</span></td><td>Focus global search</td></tr>
          <tr><td><span className="kbd">Esc</span></td><td>Close dialogs & panels</td></tr>
          <tr><td><span className="kbd">←</span> back button</td><td>Return to the previous page</td></tr>
        </tbody>
      </table>
      <p className="small muted" style={{ marginTop: 14 }}>
        PGD Invoice System — create invoices & quotations (Invoices), record client details (Clients),
        buy stock & services (Suppliers → Purchases), record payments and pull reports. All data is stored locally
        in your browser; use Settings → Data backup to export or restore a full copy.
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn primary" onClick={onClose}>Got it</button></div>
    </Modal>
  );
}
