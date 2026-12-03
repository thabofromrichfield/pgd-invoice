import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { seedSettings, seedSuppliers, seedClients, seedInvoices, seedPurchases, seedPayments } from './seed.js';
import { calcInvoice, invoiceLitres, todayISO, uid } from './utils.js';

const KEY = 'visionaries-water-v1';
const Ctx = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to seed */ }
  // Seed: fill "paid in full" payment amounts from invoice totals.
  const payments = seedPayments.map((p) => {
    if (p.amount) return p;
    const inv = seedInvoices.find((i) => i.id === p.invoiceId);
    return inv ? { ...p, amount: Math.round(calcInvoice(inv, seedSettings.vatRate).total * 100) / 100 } : p;
  });
  return {
    settings: seedSettings, suppliers: seedSuppliers, clients: seedClients,
    invoices: seedInvoices, purchases: seedPurchases, payments, user: null,
  };
}

export function StoreProvider({ children }) {
  const [db, setDb] = useState(load);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(db)); }, [db]);

  const api = useMemo(() => {
    const set = (fn) => setDb((d) => fn(d));
    const vat = db.settings.vatRate;

    const invoicePaid = (id) => db.payments.filter((p) => p.invoiceId === id).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const invoiceTotal = (inv) => calcInvoice(inv, vat).total;
    const invoiceBalance = (inv) => Math.max(0, invoiceTotal(inv) - invoicePaid(inv.id));

    /** Display status: a sent invoice past its due date reads as Overdue. */
    const displayStatus = (inv) => {
      if (inv.status === 'sent' && inv.dueDate && inv.dueDate < todayISO() && invoiceBalance(inv) > 0) return 'overdue';
      if ((inv.status === 'sent' || inv.status === 'overdue') && invoiceBalance(inv) <= 0 && invoiceTotal(inv) > 0) return 'paid';
      return inv.status;
    };

    const clientById = (id) => db.clients.find((c) => c.id === id);
    const supplierById = (id) => db.suppliers.find((s) => s.id === id);

    /** Water stock: litres bought from suppliers − litres sold on invoices. */
    const stock = useMemo(() => {
      const bought = db.purchases.filter((p) => p.status === 'received')
        .reduce((s, p) => s + (Number(p.volumeKL) || 0) * 1000, 0);
      const sold = db.invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft')
        .reduce((s, i) => s + invoiceLitres(i), 0);
      return { bought, sold, available: bought - sold };
    }, [db.purchases, db.invoices]);

    const nextInvoiceNumber = () => {
      const nums = db.invoices.map((i) => parseInt(String(i.number).split('-').pop(), 10)).filter(Number.isFinite);
      const n = (nums.length ? Math.max(...nums) : 0) + 1;
      return `${db.settings.invoicePrefix}-${new Date().getFullYear()}-${String(n).padStart(3, '0')}`;
    };

    return {
      db, set, vat, invoicePaid, invoiceTotal, invoiceBalance, displayStatus,
      clientById, supplierById, stock, nextInvoiceNumber,
      // generic CRUD
      add: (coll, row) => set((d) => ({ ...d, [coll]: [{ ...row, id: row.id || uid() }, ...d[coll]] })),
      update: (coll, id, patch) => set((d) => ({ ...d, [coll]: d[coll].map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
      remove: (coll, id) => set((d) => ({ ...d, [coll]: d[coll].filter((r) => r.id !== id) })),
      saveSettings: (patch) => set((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      login: (name) => set((d) => ({ ...d, user: { name: name || 'Admin User', role: 'Administrator', at: new Date().toISOString() } })),
      logout: () => set((d) => ({ ...d, user: null })),
      resetData: () => { localStorage.removeItem(KEY); setDb(load()); },
      recordPayment: (invoiceId, payment) => {
        set((d) => ({ ...d, payments: [{ ...payment, id: uid(), invoiceId }, ...d.payments] }));
      },
    };
  }, [db]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
