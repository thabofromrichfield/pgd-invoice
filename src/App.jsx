import React, { useState } from 'react';
import { useStore } from './lib/store.jsx';
import { DropLogo, Toasts, toast } from './components/ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Invoices from './pages/Invoices.jsx';
import Clients from './pages/Clients.jsx';
import Suppliers from './pages/Suppliers.jsx';
import Purchases from './pages/Purchases.jsx';
import Payments from './pages/Payments.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', title: 'Dashboard', sub: 'Overview of water bought, sold and invoiced' },
  { id: 'invoices', label: 'Invoices', icon: '🧾', title: 'Invoices', sub: 'Invoice clients for all water sold' },
  { id: 'clients', label: 'Clients', icon: '👥', title: 'Clients', sub: 'Companies & households you sell water to' },
  { id: 'suppliers', label: 'Suppliers', icon: '🏭', title: 'Suppliers', sub: 'Trusted water supply companies you buy from' },
  { id: 'purchases', label: 'Purchases', icon: '💧', title: 'Water Purchases', sub: 'Water bought from suppliers — builds your stock' },
  { id: 'payments', label: 'Payments', icon: '💳', title: 'Payments', sub: 'Payments received from clients' },
  { id: 'reports', label: 'Reports', icon: '📈', title: 'Reports', sub: 'Revenue, margins, supplier spend & aging' },
  { id: 'settings', label: 'Settings', icon: '⚙️', title: 'Settings', sub: 'Company profile & invoice defaults' },
];

export default function App() {
  const { db, login, logout, displayStatus } = useStore();
  const [page, setPage] = useState('dashboard');
  const [focusInvoice, setFocusInvoice] = useState(null);

  const go = (p, invoiceId) => {
    setPage(p);
    if (p === 'invoices') setFocusInvoice(invoiceId || null);
  };

  if (!db.user) return <Login onLogin={login} />;

  const meta = NAV.find((n) => n.id === page);
  const overdueCount = db.invoices.filter((i) => displayStatus(i) === 'overdue').length;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <DropLogo />
          <div><h1>Visionaries Water</h1><p>Invoice System</p></div>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <button key={n.id} className={page === n.id ? 'active' : ''} onClick={() => go(n.id)}>
              <span className="ico">{n.icon}</span>{n.label}
              {n.id === 'invoices' && overdueCount > 0 && <span className="badge">{overdueCount}</span>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          {db.settings.companyName}<br />{db.settings.phone}<br />{db.settings.email}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div><h2>{meta.title}</h2><div className="sub">{meta.sub}</div></div>
          <div className="spacer" />
          <div className="user-chip">
            <div style={{ textAlign: 'right' }}>
              <div className="bold small">{db.user.name}</div>
              <div className="small muted">{db.user.role}</div>
            </div>
            <div className="avatar">{(db.user.name || 'A')[0].toUpperCase()}</div>
            <button className="btn small" onClick={() => { logout(); toast('Signed out'); }}>Sign out</button>
          </div>
        </header>
        <main className="content">
          {page === 'dashboard' && <Dashboard go={go} />}
          {page === 'invoices' && <Invoices focusId={focusInvoice} />}
          {page === 'clients' && <Clients go={go} />}
          {page === 'suppliers' && <Suppliers />}
          {page === 'purchases' && <Purchases />}
          {page === 'payments' && <Payments />}
          {page === 'reports' && <Reports />}
          {page === 'settings' && <Settings />}
        </main>
      </div>
      <Toasts />
    </div>
  );
}

function Login({ onLogin }) {
  const [name, setName] = useState('Admin User');
  const [email, setEmail] = useState('admin@visionarieswater.co.za');
  const [pw, setPw] = useState('');
  const submit = (e) => { e.preventDefault(); onLogin(name || 'Admin User'); toast('Welcome back to Visionaries Water'); };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <DropLogo size={64} />
        <h1>Visionaries Water</h1>
        <div className="tag">Invoice System — from trusted supplier to client</div>
        <div className="field"><label>Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label>Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label>Password</label><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" /></div>
        <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} type="submit">Sign in</button>
        <p className="small muted" style={{ marginTop: 14 }}>Demo build — any credentials work. Data is stored locally in your browser.</p>
      </form>
      <Toasts />
    </div>
  );
}
