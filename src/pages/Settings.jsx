import React, { useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { downloadJSON } from '../lib/utils.js';
import { Confirm, toast } from '../components/ui.jsx';

export default function Settings() {
  const { db, saveSettings, savePrefs, resetData, exportData, importData } = useStore();
  const [f, setF] = useState(db.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef(null);
  const logoRef = useRef(null);

  // Read an uploaded image, downscale it (max 320px) and keep it as a data URL in settings.
  const onLogo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Please choose an image file (PNG, JPG or SVG)');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 320 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const url = c.toDataURL('image/png');
        setF((x) => ({ ...x, logo: url }));
        saveSettings({ ...f, logo: url });
        toast('Invoice logo updated');
      };
      img.onerror = () => toast('Could not read that image');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };
  const resetLogo = () => { setF((x) => ({ ...x, logo: '' })); saveSettings({ ...f, logo: '' }); toast('Invoice logo reset to the default PGD logo'); };
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const save = () => { saveSettings(f); toast('Settings saved'); };

  const doExport = () => {
    downloadJSON(`pgd-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.parse(exportData()));
    toast('Backup downloaded');
  };

  const doImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { importData(JSON.parse(reader.result)); toast('Backup restored'); }
      catch { toast('Could not read that file — is it a PGD backup?'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const prefs = db.prefs || {};
  const toggle = (k) => { savePrefs({ [k]: !prefs[k] }); toast('Notification preference saved'); };

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Company profile — appears on every invoice</h3>
        <div className="logo-row">
          <img className="logo-preview" src={f.logo || '/logo-icon.png'} alt="Invoice logo" />
          <div>
            <div className="bold small" style={{ color: 'var(--ink)' }}>Invoice logo</div>
            <div className="small muted" style={{ margin: '2px 0 8px' }}>Printed at the top of every invoice and statement. PNG/JPG/SVG, square works best.</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn small" onClick={() => logoRef.current?.click()}>Upload logo</button>
              {f.logo && <button className="btn small" onClick={resetLogo}>Use default logo</button>}
            </div>
            <input ref={logoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onLogo} />
          </div>
        </div>
        <div className="form-grid">
          <div className="field"><label>Company name</label><input className="input" value={f.companyName} onChange={(e) => set('companyName', e.target.value)} /></div>
          <div className="field"><label>Tagline</label><input className="input" value={f.tagline} onChange={(e) => set('tagline', e.target.value)} /></div>
          <div className="field"><label>Registration no.</label><input className="input" value={f.regNo} onChange={(e) => set('regNo', e.target.value)} /></div>
          <div className="field"><label>VAT no.</label><input className="input" value={f.vatNo} onChange={(e) => set('vatNo', e.target.value)} /></div>
          <div className="field"><label>Phone</label><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          <div className="field"><label>Email</label><input className="input" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
          <div className="field"><label>Website</label><input className="input" value={f.website} onChange={(e) => set('website', e.target.value)} /></div>
        </div>
        <div className="field"><label>Address</label><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
        <div className="field"><label>Bank details (printed on invoices)</label><input className="input" value={f.bankAccount} onChange={(e) => set('bankAccount', e.target.value)} /></div>
        <div className="field"><label>Bank name</label><input className="input" value={f.bankName} onChange={(e) => set('bankName', e.target.value)} /></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Invoice defaults</h3>
        <div className="form-grid">
          <div className="field"><label>VAT rate %</label><input type="number" min="0" step="0.5" className="input" value={f.vatRate} onChange={(e) => set('vatRate', Number(e.target.value))} /></div>
          <div className="field"><label>Currency symbol</label><input className="input" value={f.currency} onChange={(e) => set('currency', e.target.value)} /></div>
          <div className="field"><label>Invoice prefix</label><input className="input" value={f.invoicePrefix} onChange={(e) => set('invoicePrefix', e.target.value)} /></div>
          <div className="field"><label>Quotation prefix</label><input className="input" value={f.quotePrefix || 'QT'} onChange={(e) => set('quotePrefix', e.target.value)} /></div>
          <div className="field"><label>Payment terms (days)</label><input type="number" min="0" className="input" value={f.paymentTermsDays} onChange={(e) => set('paymentTermsDays', Number(e.target.value))} /></div>
          <div className="field"><label>Default delivery fee</label><input type="number" min="0" step="0.01" className="input" value={f.defaultDeliveryFee} onChange={(e) => set('defaultDeliveryFee', Number(e.target.value))} /></div>
        </div>
        <button className="btn primary" onClick={save}>Save settings</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Notifications</h3>
        <p className="small muted">Choose which alerts appear in the notification bell (top-right).</p>
        <label className="switch-row"><input type="checkbox" checked={!!prefs.overdueAlerts} onChange={() => toggle('overdueAlerts')} /> Overdue invoices</label>
        <label className="switch-row"><input type="checkbox" checked={!!prefs.dueSoonAlerts} onChange={() => toggle('dueSoonAlerts')} /> Invoices due within 3 days</label>
        <label className="switch-row"><input type="checkbox" checked={!!prefs.lowStockAlerts} onChange={() => toggle('lowStockAlerts')} /> Low stock on hand</label>
        <label className="switch-row"><input type="checkbox" checked={!!prefs.pendingAlerts} onChange={() => toggle('pendingAlerts')} /> Pending supplier deliveries</label>
        <div className="field" style={{ maxWidth: 220, marginTop: 10 }}>
          <label>Low stock threshold (units)</label>
          <input type="number" min="0" step="1" className="input" value={prefs.lowStockKL ?? 20} onChange={(e) => savePrefs({ lowStockKL: Number(e.target.value) })} />
        </div>
      </div>

      <div className="card">
        <h3>Data backup</h3>
        <p className="small muted">All data is stored in this browser (localStorage). Export a full backup regularly, or restore one. A production-ready Supabase schema is included in <code>supabase/schema.sql</code>.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={doExport}>Export backup (JSON)</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Restore backup</button>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={doImport} />
          <button className="btn danger" onClick={() => setConfirmReset(true)}>Reset all data to demo seed</button>
        </div>
      </div>
      {confirmReset && <Confirm message="Reset ALL data (clients, invoices, purchases, payments, activity) back to the demo seed?" onNo={() => setConfirmReset(false)} onYes={() => { resetData(); setConfirmReset(false); toast('Data reset to demo seed'); }} />}
    </div>
  );
}
