import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { seedSettings, seedSuppliers, seedClients, seedInvoices, seedPurchases, seedPayments } from './seed.js';
import { calcInvoice, invoiceUnits, todayISO, uid } from './utils.js';

const KEY = 'pgd-invoice-v1';
const Ctx = createContext(null);

const DEFAULT_PREFS = { overdueAlerts: true, lowStockAlerts: true, pendingAlerts: true, dueSoonAlerts: true, lowStockUnits: 50 };

function freshSeed() {
  const payments = seedPayments.map((p) => {
    if (p.amount) return p;
    const inv = seedInvoices.find((i) => i.id === p.invoiceId);
    return inv ? { ...p, amount: Math.round(calcInvoice(inv, seedSettings.vatRate).total * 100) / 100 } : p;
  });
  return {
    settings: seedSettings, suppliers: seedSuppliers, clients: seedClients,
    invoices: seedInvoices, purchases: seedPurchases, payments, user: null,
    activity: [{ id: uid(), at: new Date().toISOString(), kind: 'system', message: 'System initialised with demo data' }],
    notifRead: [], prefs: { ...DEFAULT_PREFS }, theme: 'light',
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const base = freshSeed();
      // Migrate older saves: fill in any new fields with defaults.
      return {
        ...base, ...parsed,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        prefs: { ...DEFAULT_PREFS, ...(parsed.prefs || {}) },
        activity: parsed.activity || base.activity,
        notifRead: parsed.notifRead || [],
        theme: parsed.theme || 'light',
      };
    }
  } catch { /* fall through to seed */ }
  return freshSeed();
}

const COLL_LABEL = { invoices: 'invoice', clients: 'client', suppliers: 'supplier', purchases: 'purchase', payments: 'payment' };
function rowLabel(coll, row) {
  if (!row) return '';
  if (coll === 'invoices') return row.number || '';
  if (coll === 'purchases') return row.ref || row.product || '';
  if (coll === 'payments') return row.reference || '';
  return row.name || '';
}

export function StoreProvider({ children }) {
  const [db, setDb] = useState(load);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(db)); }, [db]);

  const api = useMemo(() => {
    const set = (fn) => setDb((d) => fn(d));
    const vat = db.settings.vatRate;

    const logActivity = (kind, message) =>
      set((d) => ({ ...d, activity: [{ id: uid(), at: new Date().toISOString(), kind, message }, ...d.activity].slice(0, 500) }));

    const invoicePaid = (id) => db.payments.filter((p) => p.invoiceId === id).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const invoiceTotal = (inv) => calcInvoice(inv, vat).total;
    const invoiceBalance = (inv) => Math.max(0, invoiceTotal(inv) - invoicePaid(inv.id));

    const displayStatus = (inv) => {
      if (inv.status === 'sent' && inv.dueDate && inv.dueDate < todayISO() && invoiceBalance(inv) > 0) return 'overdue';
      if ((inv.status === 'sent' || inv.status === 'overdue') && invoiceBalance(inv) <= 0 && invoiceTotal(inv) > 0) return 'paid';
      return inv.status;
    };

    const clientById = (id) => db.clients.find((c) => c.id === id);
    const supplierById = (id) => db.suppliers.find((s) => s.id === id);

    const stock = (() => {
      const bought = db.purchases.filter((p) => p.status === 'received')
        .reduce((s, p) => s + (Number(p.volume) || 0), 0);
      const sold = db.invoices.filter((i) => (i.type || 'invoice') === 'invoice' && i.status !== 'cancelled' && i.status !== 'draft')
        .reduce((s, i) => s + invoiceUnits(i), 0);
      return { bought, sold, available: bought - sold };
    })();

    /* next document number — invoices and quotations run on separate sequences */
    const nextNumber = (type = 'invoice') => {
      const prefix = type === 'quote' ? (db.settings.quotePrefix || 'QT') : (db.settings.invoicePrefix || 'PGD');
      const docs = db.invoices.filter((i) => (i.type || 'invoice') === type);
      const nums = docs.map((i) => parseInt(String(i.number).split('-').pop(), 10)).filter(Number.isFinite);
      const n = (nums.length ? Math.max(...nums) : 0) + 1;
      return `${prefix}-${new Date().getFullYear()}-${String(n).padStart(3, '0')}`;
    };

    /* ── notifications (derived from live data + preferences) ── */
    const notifications = () => {
      const list = [];
      const prefs = db.prefs || DEFAULT_PREFS;
      const today = todayISO();
      if (prefs.overdueAlerts) {
        db.invoices.filter((i) => displayStatus(i) === 'overdue').forEach((i) => list.push({
          id: `overdue-${i.id}`, icon: 'alert', page: 'invoices', invoiceId: i.id,
          title: `Invoice ${i.number} is overdue`,
          body: `${clientById(i.clientId)?.name || 'Client'} owes ${db.settings.currency} ${invoiceBalance(i).toLocaleString('en-ZA', { minimumFractionDigits: 2 })} (due ${i.dueDate})`,
        }));
      }
      if (prefs.dueSoonAlerts) {
        db.invoices.filter((i) => i.status === 'sent' && i.dueDate && i.dueDate >= today && i.dueDate <= todayISO().slice(0, 8) + String(Number(todayISO().slice(8)) + 3).padStart(2, '0') && invoiceBalance(i) > 0)
          .forEach((i) => list.push({
            id: `due-${i.id}`, icon: 'calendar', page: 'invoices', invoiceId: i.id,
            title: `Invoice ${i.number} due soon`,
            body: `${clientById(i.clientId)?.name || 'Client'} — due ${i.dueDate}`,
          }));
      }
      if (prefs.lowStockAlerts && stock.available < (prefs.lowStockUnits || 50)) {
        list.push({
          id: 'lowstock', icon: 'alert', page: 'purchases',
          title: 'Low stock',
          body: `Only ${stock.available} units available — record a purchase from a supplier.`,
        });
      }
      if (prefs.pendingAlerts) {
        db.purchases.filter((p) => p.status === 'pending').forEach((p) => list.push({
          id: `pending-${p.id}`, icon: 'truck', page: 'purchases',
          title: `Purchase ${p.ref || ''} still pending`,
          body: `${supplierById(p.supplierId)?.name || 'Supplier'} — ${p.volume} units ordered on ${p.date}`,
        }));
      }
      return list;
    };
    const unreadCount = notifications().filter((n) => !db.notifRead.includes(n.id)).length;

    return {
      db, set, vat, invoicePaid, invoiceTotal, invoiceBalance, displayStatus,
      clientById, supplierById, stock, nextNumber, logActivity,
      notifications, unreadCount,
      markNotifRead: (id) => set((d) => ({ ...d, notifRead: [...new Set([...d.notifRead, id])] })),
      markAllNotifsRead: () => set((d) => ({ ...d, notifRead: notifications().map((n) => n.id) })),
      savePrefs: (patch) => set((d) => ({ ...d, prefs: { ...d.prefs, ...patch } })),
      setTheme: (theme) => set((d) => ({ ...d, theme })),

      // generic CRUD with automatic audit logging
      add: (coll, row) => {
        const full = { ...row, id: row.id || uid() };
        set((d) => ({ ...d, [coll]: [full, ...d[coll]] }));
        logActivity(coll === 'payments' ? 'payment' : COLL_LABEL[coll] || 'system',
          `Created ${COLL_LABEL[coll] || coll} ${rowLabel(coll, full)}`.trim());
        return full;
      },
      update: (coll, id, patch) => {
        const row = db[coll].find((r) => r.id === id);
        set((d) => ({ ...d, [coll]: d[coll].map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
        if (row) logActivity(COLL_LABEL[coll] || 'system', `Updated ${COLL_LABEL[coll] || coll} ${rowLabel(coll, { ...row, ...patch })}`.trim());
      },
      remove: (coll, id) => {
        const row = db[coll].find((r) => r.id === id);
        set((d) => ({ ...d, [coll]: d[coll].filter((r) => r.id !== id) }));
        if (row) logActivity(COLL_LABEL[coll] || 'system', `Deleted ${COLL_LABEL[coll] || coll} ${rowLabel(coll, row)}`.trim());
      },
      saveSettings: (patch) => set((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      login: (profile) => {
        set((d) => ({ ...d, user: { name: profile.name || 'Admin User', email: profile.email || '', role: profile.role || 'Administrator', password: profile.password || '', at: new Date().toISOString() } }));
        logActivity('system', `Signed in as ${profile.name || 'Admin User'}`);
      },
      logout: () => { logActivity('system', 'Signed out'); set((d) => ({ ...d, user: null })); },
      updateProfile: (patch) => set((d) => ({ ...d, user: { ...d.user, ...patch } })),
      changePassword: (pw) => set((d) => ({ ...d, user: { ...d.user, password: pw } })),
      clearActivity: () => set((d) => ({ ...d, activity: [] })),
      exportData: () => JSON.stringify(db, null, 2),
      importData: (obj) => {
        if (!obj || !Array.isArray(obj.invoices) || !Array.isArray(obj.clients)) throw new Error('Invalid backup file');
        const base = freshSeed();
        setDb({ ...base, ...obj, settings: { ...base.settings, ...(obj.settings || {}) }, prefs: { ...DEFAULT_PREFS, ...(obj.prefs || {}) } });
        logActivity('system', 'Data restored from backup');
      },
      resetData: () => { localStorage.removeItem(KEY); setDb(freshSeed()); },
      recordPayment: (invoiceId, payment) => {
        const inv = db.invoices.find((i) => i.id === invoiceId);
        set((d) => ({ ...d, payments: [{ ...payment, id: uid(), invoiceId }, ...d.payments] }));
        logActivity('payment', `Payment of ${db.settings.currency} ${Number(payment.amount).toLocaleString('en-ZA', { minimumFractionDigits: 2 })} received for invoice ${inv?.number || ''}`);
      },
    };
  }, [db]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
