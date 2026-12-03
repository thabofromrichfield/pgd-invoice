import React, { useEffect, useState } from 'react';
import { useStore } from './lib/store.jsx';
import { DropLogo, Icon, Toasts, toast } from './components/ui.jsx';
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
  { id: 'dashboard', label: 'Dashboard', icon: 'home', title: 'Dashboard', sub: 'Overview of water bought, sold and invoiced' },
  { id: 'invoices', label: 'Invoices', icon: 'invoice', title: 'Invoices', sub: 'Invoice clients for all water sold' },
  { id: 'clients', label: 'Clients', icon: 'clients', title: 'Clients', sub: 'Companies & households you sell water to' },
  { id: 'suppliers', label: 'Suppliers', icon: 'supplier', title: 'Suppliers', sub: 'Trusted water supply companies you buy from' },
  { id: 'purchases', label: 'Purchases', icon: 'drop', title: 'Water Purchases', sub: 'Water bought from suppliers — builds your stock' },
  { id: 'payments', label: 'Payments', icon: 'card', title: 'Payments', sub: 'Payments received from clients' },
  { group: 'Insights' },
  { id: 'reports', label: 'Reports', icon: 'chart', title: 'Reports', sub: 'Revenue, margins, supplier spend & aging' },
  { id: 'activity', label: 'Activity Log', icon: 'clock', title: 'Activity Log', sub: 'Audit trail — who did what, and when' },
  { group: 'System' },
  { id: 'settings', label: 'Settings', icon: 'settings', title: 'Settings', sub: 'Company profile, notifications & data backup' },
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

  const go = (p, invoiceId = null, opts = {}) => {
    setHist((h) => [...h, { page: p, invoiceId, ...opts }]);
    setDrawer(false);
  };
  const back = () => setHist((h) => (h.length > 1 ? h.slice(0, -1) : h));
  const openInvoiceForm = (initial = null, clientId = null) => setInvForm({ initial, clientId });

  // dark / light theme
  useEffect(() => { document.documentElement.dataset.theme = db.theme || 'light'; }, [db.theme]);
  // page title
  const meta = NAV.find((n) => n.id === page) || { title: 'My Profile', sub: 'Account details & security' };
  useEffect(() => { document.title = `${meta?.title || 'Invoice System'} · Visionaries`; }, [page]);

  if (!db.user) return <Login onLogin={login} />;

  const overdueCount = db.invoices.filter((i) => displayStatus(i) === 'overdue').length;

  const nav = (
    <ul className="nav-list">
      {NAV.map((n, i) => n.group ? (
        <li key={`g${i}`} className="nav-group">{n.group}</li>
      ) : (
        <li key={n.id}>
          <button className={`nav-item ${page === n.id ? 'active' : ''}`} onClick={() => go(n.id)} title={n.label}>
            <span className="nav-icon"><Icon name={n.icon} size={16} /></span>
            <span className="nav-label">{n.label}</span>
            {n.id === 'invoices' && overdueCount > 0 && <span className="badge">{overdueCount}</span>}
          </button>
        </li>
      ))}
    </ul>
  );

  const brand = (
    <div className="brand">
      <DropLogo size={38} />
      <div className="nav-label"><div className="brand-name">Visionaries</div><div className="brand-sub" title={db.settings.companyName}>{db.settings.companyName}</div></div>
    </div>
  );

  // faded Visionaries mark at the foot of the panel
  const shapes = <div className="sidebar-mark" aria-hidden="true" />;

  const initials = (db.user.name || 'A').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const toggleMenu = () => (window.innerWidth <= 860 ? setDrawer(true) : setCollapsed((c) => !c));

  return (
    <div className="app-frame">
      <div className="dot-matrix-tl" aria-hidden="true" />
      <div className="dot-matrix-br" aria-hidden="true" />

      <div className="dashboard-shell">
        {/* glass backdrop — blurred water-blue shapes the tiles float on */}
        <div className="shell-bg" aria-hidden="true"><span className="orb o1" /><span className="orb o2" /><span className="orb o3" /><span className="orb o4" /></div>
        {/* desktop sidebar */}
        <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
          {brand}
          {nav}
          {shapes}
        </aside>

        {/* mobile drawer */}
        {drawer && (
          <>
            <div className="drawer-overlay" onClick={() => setDrawer(false)} />
            <aside className="sidebar drawer">
              <button className="drawer-close" onClick={() => setDrawer(false)} aria-label="Close menu"><Icon name="x" size={18} /></button>
              {brand}
              {nav}
              {shapes}
            </aside>
          </>
        )}

        <div className="main-area">
          <header className="top-header">
            <div className="th-left">
              <button className="menu-toggle" onClick={toggleMenu} aria-label={collapsed ? 'Expand side panel' : 'Toggle side panel'} title="Toggle side panel">
                <span className="line-long" /><span className="line-short" />
              </button>
              <button className="icon-btn" onClick={back} disabled={hist.length <= 1} aria-label="Back" title="Back"><Icon name="back" size={17} /></button>
              <div className="th-title">
                <Breadcrumbs page={page} label={meta?.title || page} onHome={() => go('dashboard')} />
                <h2>{meta?.title}</h2>
              </div>
            </div>
            <div className="th-right">
              <GlobalSearch go={go} />
              <button className="icon-btn" onClick={() => setTheme(db.theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle dark mode" title="Toggle dark mode">
                <Icon name={db.theme === 'dark' ? 'sun' : 'moon'} size={17} />
              </button>
              <NotificationsBell go={go} />
              <UserMenu go={go} initials={initials} onLogout={() => { logout(); toast('Signed out'); }} onHelp={() => setHelp(true)} />
            </div>
          </header>

          <main className="content">
            {page === 'dashboard' && <Dashboard go={go} openInvoiceForm={openInvoiceForm} />}
            {page === 'invoices' && <Invoices key={`inv-${hist.length}`} focusId={current.invoiceId} initialFilter={current.status} openInvoiceForm={openInvoiceForm} />}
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
            <span>© {new Date().getFullYear()} {db.settings.companyName}</span>
            <span>Powered by <b>VISIONARIES</b> · v3.0</span>
          </footer>
        </div>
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
    toast('Welcome back to Visionaries');
  };
  return (
    <div className="login-wrap">
      <div className="shell-bg" aria-hidden="true"><span className="orb o1" /><span className="orb o2" /><span className="orb o3" /><span className="orb o4" /></div>
      <div className="dot-matrix-tl" aria-hidden="true" />
      <div className="dot-matrix-br" aria-hidden="true" />
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="login-brand">
          <div className="login-tile"><img src="/logo-tile.png" alt="Visionaries" width="428" height="428" decoding="async" /></div>
          <div className="login-word" aria-hidden="true">VISIONARIES</div>
        </div>
        <h1>Welcome back</h1>
        <div className="tag">Sign in to your Visionaries invoicing workspace</div>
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
