import React, { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtDate } from '../lib/utils.js';
import { Icon, toast } from '../components/ui.jsx';

export default function Profile({ go }) {
  const { db, updateProfile, changePassword, logout } = useStore();
  const u = db.user;
  const [f, setF] = useState({ name: u.name, email: u.email || '', role: u.role });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState('');
  const [pwErr, setPwErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const saveProfile = () => {
    if (!f.name.trim()) { setErr('Name is required.'); return; }
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) { setErr('Please enter a valid email address.'); return; }
    setErr('');
    updateProfile(f);
    toast('Profile updated');
  };

  const savePassword = () => {
    if (u.password && pw.current !== u.password) { setPwErr('Current password is incorrect.'); return; }
    if (pw.next.length < 4) { setPwErr('New password must be at least 4 characters.'); return; }
    if (pw.next !== pw.confirm) { setPwErr('New passwords do not match.'); return; }
    setPwErr('');
    changePassword(pw.next);
    setPw({ current: '', next: '', confirm: '' });
    toast('Password changed');
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Account</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <div className="avatar" style={{ width: 52, height: 52, fontSize: 22 }}>{(u.name || 'A')[0].toUpperCase()}</div>
          <div>
            <div className="bold" style={{ fontSize: 17 }}>{u.name}</div>
            <div className="small muted">{u.role} · Signed in {u.at ? fmtDate(u.at.slice(0, 10)) : ''}</div>
          </div>
        </div>
        <div className="form-grid">
          <div className="field"><label>Full name</label><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div className="field"><label>Email</label><input className="input" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
          <div className="field"><label>Role</label>
            <select className="input" value={f.role} onChange={(e) => set('role', e.target.value)}>
              {['Administrator', 'Accounts Manager', 'Sales', 'Viewer'].map((r) => <option key={r}>{r}</option>)}
            </select></div>
        </div>
        {err && <p className="form-error">{err}</p>}
        <button className="btn primary" onClick={saveProfile}>Save profile</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Change password</h3>
        <div className="form-grid">
          <div className="field"><label>Current password</label><input type="password" className="input" value={pw.current} onChange={(e) => setPw((x) => ({ ...x, current: e.target.value }))} /></div>
          <div className="field"><label>New password</label><input type="password" className="input" value={pw.next} onChange={(e) => setPw((x) => ({ ...x, next: e.target.value }))} /></div>
          <div className="field"><label>Confirm new password</label><input type="password" className="input" value={pw.confirm} onChange={(e) => setPw((x) => ({ ...x, confirm: e.target.value }))} /></div>
        </div>
        {pwErr && <p className="form-error">{pwErr}</p>}
        <button className="btn primary" onClick={savePassword}>Change password</button>
      </div>

      <div className="card">
        <h3>Session</h3>
        <p className="small muted">Sign out of the system on this device.</p>
        <button className="btn danger" onClick={() => { logout(); toast('Signed out'); }}><Icon name="logout" size={14} /> Sign out</button>
      </div>
    </div>
  );
}
