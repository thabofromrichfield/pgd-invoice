import React, { useEffect, useState } from 'react';
import { useStore } from './lib/store.jsx';
import { DropLogo, Toasts, toast } from './components/ui.jsx';
import { GlobalSearch, NotificationsBell, UserMenu, Breadcrumbs, HelpModal } from './components/chrome.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Invoices from './pages/Invoices.jsx';
import InvoiceForm from './pages/InvoiceForm.jsx';
import Clients from './pages/Clients.jsx';
import Suppliers from './pages/Suppliers.jsx';
import Purchases from './pages/Purchases.jsx';
import Payments from './pages/Payments.jsx';
import Reports from './pages/Reports.jsx';
import Activity from './pages/Activity.jsx';
import Profile from './pages/Profile.jsx';
import Settings from './pages/Settings.jsx';

const NAV = [
  { group: 'Main' },
  { id: 'dashboard', label: 'Dashboard', icon: '📊', title: 'Dashboard', sub: 'Overview of water bought, sold and invoiced' },
  { id: 'invoices', label: 'Invoices', icon: '🧾', title: 'Invoices', sub: 'Invoice clients for all water sold' },
  { id: 'clients', label: 'Clients', icon: '👥', title: 'Clients', sub: 'Companies & households you sell water to' },
  { id: 'suppliers', label: 'Suppliers', icon: '🏭', title: 'Suppliers', sub: 'Trusted water supply companies you buy from' },
  { id: 'purchases', label: 'Purchases', icon: '💧', title: 'Water Purchases', sub: 'Water bought from suppliers — builds your stock' },
  { id: 'payments', label: 'Payments', icon: '💳', title: 'Payments', sub: 'Payments received from clients' },
  { group: 'Insights' },
  { id: 'reports', label: 'Reports', icon: '📈', title: 'Reports', sub: 'Revenue, margins, supplier spend & aging' },
  { id: 'activity', label: 'Activity Log', icon: '🕘', title: 'Activity Log', sub: 'Audit trail — who did what, and when' },
  { group: 'System' },
  { id: 'settings', label: 'Settings', icon: '⚙️', title: 'Settings', sub: 'Company profile, notifications & data backup' },
];

export default function App() {
  const { db, login, logout, displayStatus, setTheme } = useStore();
  const [hist, setHist] = useState([{ page: 'dashboard', invoiceId: null }]);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [help, setHelp] = useState(false);
  const [invForm, setInvForm] = useState(null); // { initial, clientId } | null
  const current = hist[hist.length - 1];
  const page = current.page;

  const go = (p, invoiceId = null) => {
    setHist((h) => [...h, { page: p, invoiceId }]);
    setDrawer(false);
  };
  const back = () => setHist((h) => (h.length > 1 ? h.slice(0, -1) : h));
  const openInvoiceForm = (initial = null, clientId = null) => setInvForm({ initial, clientId });

  // dark / light theme
  useEffect(() => { document.documentElement.dataset.theme = db.theme || 'light'; }, [db.theme]);
  // page title
  const meta = NAV.find((n) => n.id === page) || { title: 'My Profile', sub: 'Account details & security' };
  useEffect(() => { document.title = `Visionaries Water — ${meta?.title || 'Invoice System'}`; }, [page]);

  if (!db.user) return <Login onLogin={login} />;

  const overdueCount = db.invoices.filter((i) => displayStatus(i) === 'overdue').length;

  const nav = (
    <nav className="nav">
      {NAV.map((n, i) => n.group ? (
        <div key={`g${i}`} className="nav-group">{n.group}</div>
      ) : (
        <button key={n.id} className={page === n.id ? 'active' : ''} onClick={() => go(n.id)} title={n.label}>
          <span className="ico">{n.icon}</span><span className="nav-label">{n.label}</span>
          {n.id === 'invoices' && overdueCount > 0 && <span className="badge">{overdueCount}</span>}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="layout">
      {/* desktop sidebar */}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="brand">
          <DropLogo />
          <div className="nav-label"><h1>Visionaries Water</h1><p>Invoice System</p></div>
          <button className="collapse-btn" onClick={() => setCollapsed((c) => !c)} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? '»' : '«'}</button>
        </div>
        {nav}
        <div className="side-foot nav-label">
          {db.settings.companyName}<br />{db.settings.phone}<br />{db.settings.email}
        </div>
      </aside>

      {/* mobile drawer */}
      {drawer && (
        <>
          <div className="drawer-overlay" onClick={() => setDrawer(false)} />
          <aside className="sidebar drawer">
            <div className="brand">
              <DropLogo />
              <div><h1>Visionaries Water</h1><p>Invoice System</p></div>
              <button className="collapse-btn" onClick={() => setDrawer(false)} title="Close menu">✕</button>
            </div>
            {nav}
          </aside>
        </>
      )}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn hamburger" onClick={() => setDrawer(true)} aria-label="Open menu">☰</button>
          <button className="icon-btn" onClick={back} disabled={hist.length <= 1} aria-label="Back" title="Back">←</button>
          <div>
            <Breadcrumbs page={page} label={meta?.title || page} onHome={() => go('dashboard')} />
            <div className="sub">{meta?.sub}</div>
          </div>
          <div className="spacer" />
          <GlobalSearch go={go} />
          <button className="icon-btn" onClick={() => setTheme(db.theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle dark mode" title="Toggle dark mode">
            {db.theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <NotificationsBell go={go} />
          <UserMenu go={go} onLogout={() => { logout(); toast('Signed out'); }} onHelp={() => setHelp(true)} />
        </header>

        <main className="content">
          {page === 'dashboard' && <Dashboard go={go} openInvoiceForm={openInvoiceForm} />}
          {page === 'invoices' && <Invoices focusId={current.invoiceId} openInvoiceForm={openInvoiceForm} />}
          {page === 'clients' && <Clients go={go} openInvoiceForm={openInvoiceForm} />}
          {page === 'suppliers' && <Suppliers />}
          {page === 'purchases' && <Purchases />}
          {page === 'payments' && <Payments />}
          {page === 'reports' && <Reports />}
          {page === 'activity' && <Activity />}
          {page === 'profile' && <Profile go={go} />}
          {page === 'settings' && <Settings />}
        </main>

        <footer className="footer">
          Visionaries Water Invoice System v1.0 · {db.settings.companyName} · Data stored locally in this browser
        </footer>
      </div>

      {invForm && <InvoiceForm initial={invForm.initial} presetClientId={invForm.clientId} onClose={() => setInvForm(null)} />}
      {help && <HelpModal onClose={() => setHelp(false)} />}
      <Toasts />
    </div>
  );
}

function Login({ onLogin }) {
  const [name, setName] = useState('Admin User');
  const [email, setEmail] = useState('admin@visionarieswater.co.za');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Please enter a valid email address.');
    if (pw.length < 4) return setErr('Password must be at least 4 characters.');
    setErr('');
    onLogin({ name, email, password: pw });
    toast('Welcome back to Visionaries Water');
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit} noValidate>
        <DropLogo size={64} />
        <h1>Visionaries Water</h1>
        <div className="tag">Invoice System — from trusted supplier to client</div>
        <div className="field"><label>Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label>Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label>Password</label><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" /></div>
        {err && <p className="form-error">{err}</p>}
        <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} type="submit">Sign in</button>
        <p className="small muted" style={{ marginTop: 14 }}>Demo build — any credentials work (password ≥ 4 characters). Data is stored locally in your browser.</p>
      </form>
      <Toasts />
    </div>
  );
}
