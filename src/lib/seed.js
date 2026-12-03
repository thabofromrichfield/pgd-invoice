// ── PGD Invoice System · seed data ──────────────────────────────────────
// PGD buys stock & services from suppliers and invoices clients for
// everything sold — invoices, quotations, payments, purchases & reports.

export const seedSettings = {
  companyName: 'PGD (Pty) Ltd',
  tagline: 'Professional Services & Supplies — Invoiced Simply',
  regNo: '2016/104827/07',
  vatNo: 'VAT 4890357216',
  address: 'Unit 7, Kelvin Business Park, 22 Inspector Street, Benoni, Gauteng, 1501',
  phone: '+27 11 555 0100',
  email: 'accounts@pgd.co.za',
  website: 'www.pgd.co.za',
  bankName: 'Standard Bank',
  bankAccount: 'PGD (Pty) Ltd · 042 001 4455 · Branch 014209',
  vatRate: 15,
  currency: 'R',
  invoicePrefix: 'PGD',
  quotePrefix: 'QT',
  paymentTermsDays: 14,
  defaultDeliveryFee: 350,
};

export const seedSuppliers = [
  { id: 'sup-tech', name: 'TechSupply Distributors', type: 'Wholesale · IT & Electrical', contact: 'Thandi Mokoena', email: 'orders@techsupply.co.za', phone: '+27 11 682 9000', address: 'Kelvin, Sandton, Gauteng', defaultRate: 45.00, accountNo: 'TS-100234', notes: 'Primary hardware supplier — 30-day account.' },
  { id: 'sup-cable', name: 'CableCore Components', type: 'Wholesale · Components', contact: 'Sipho Dlamini', email: 'sales@cablecore.co.za', phone: '+27 11 688 1500', address: 'Braamfontein, Johannesburg, Gauteng', defaultRate: 12.50, accountNo: 'CC-778812', notes: 'Cabling & components for installations.' },
  { id: 'sup-office', name: 'OfficeMax Wholesale', type: 'Wholesale · Office Supplies', contact: 'Naledi Khumalo', email: 'trade@officemax.co.za', phone: '+27 31 311 9099', address: 'Durban, KwaZulu-Natal', defaultRate: 38.20, accountNo: 'OM-552301', notes: 'Consumables & stationery pallets.' },
  { id: 'sup-fleet', name: 'FleetServe SA', type: 'Services · Fleet & Maintenance', contact: 'Pieter van Wyk', email: 'service@fleetserve.co.za', phone: '+27 21 400 9000', address: 'Civic Centre, Cape Town, Western Cape', defaultRate: 210.00, accountNo: 'FS-330145', notes: 'Vehicle servicing & parts.' },
  { id: 'sup-pack', name: 'PackPro Solutions', type: 'Wholesale · Packaging', contact: 'Lerato Molefe', email: 'orders@packpro.co.za', phone: '+27 12 358 9999', address: 'Pretoria, Gauteng', defaultRate: 8.90, accountNo: 'PP-901276', notes: 'Packaging materials for deliveries.' },
  { id: 'sup-tool', name: 'ToolDepot Gauteng', type: 'Wholesale · Tools & Equipment', contact: 'Johan Pretorius', email: 'sales@tooldepot.co.za', phone: '+27 11 555 7788', address: 'Midrand, Gauteng', defaultRate: 95.00, accountNo: 'TD-220987', notes: 'Power tools & site equipment.' },
  { id: 'sup-safe', name: 'SafeGuard Systems', type: 'Services · Security & Safety', contact: 'Aisha Patel', email: 'bookings@safeguard.co.za', phone: '+27 11 555 3344', address: 'Kempton Park, Gauteng', defaultRate: 150.00, accountNo: 'SG-118765', notes: 'Safety gear & compliance inspections.' },
];

export const seedClients = [
  { id: 'cli-1', name: 'Sunrise Hotel & Spa', type: 'Commercial', contact: 'Mariam Naidoo', email: 'procurement@sunrisehotel.co.za', phone: '+27 11 555 2201', address: '45 Rivonia Road, Sandton, Johannesburg', accountNo: 'PGD-C1001', notes: 'Monthly maintenance & supplies. Net 14 days.' },
  { id: 'cli-2', name: 'Benoni Primary School', type: 'Institution', contact: 'Mr. K. Maseko', email: 'admin@benoniprimary.co.za', phone: '+27 11 555 3310', address: '12 Lake Avenue, Benoni, Gauteng', accountNo: 'PGD-C1002', notes: 'Termly supply & maintenance contract.' },
  { id: 'cli-3', name: 'BuildRight Construction', type: 'Construction', contact: 'Dawie Botha', email: 'accounts@buildright.co.za', phone: '+27 11 555 4477', address: 'Site Office, Rondebult Road, Germiston', accountNo: 'PGD-C1003', notes: 'Site services & equipment rental. Net 30 days.' },
  { id: 'cli-4', name: 'The Braai House Restaurant', type: 'Commercial', contact: 'Lindiwe Zulu', email: 'orders@braaihouse.co.za', phone: '+27 11 555 5566', address: '88 Main Reef Road, Roodepoort', accountNo: 'PGD-C1004', notes: 'Weekly consumables & deliveries.' },
  { id: 'cli-5', name: 'Ekurhuleni Medical Centre', type: 'Institution', contact: 'Dr. S. Pillay', email: 'facilities@emc.co.za', phone: '+27 11 555 6677', address: '1 Hospital Road, Boksburg, Gauteng', accountNo: 'PGD-C1005', notes: 'Priority maintenance SLA.' },
  { id: 'cli-6', name: 'Thabo & Naledi Mokoena', type: 'Residential', contact: 'Thabo Mokoena', email: 'thabo.mokoena@gmail.com', phone: '+27 82 555 8899', address: '7 Protea Street, Farrarmere, Benoni', accountNo: 'PGD-C1006', notes: 'Home services & call-outs.' },
  { id: 'cli-7', name: 'Gauteng Events & Catering', type: 'Commercial', contact: 'Zanele Khumalo', email: 'hello@gautengevents.co.za', phone: '+27 11 555 9900', address: 'Venue 9, Gold Reef City, Johannesburg', accountNo: 'PGD-C1007', notes: 'Event equipment & staffing, ad-hoc orders.' },
  { id: 'cli-8', name: 'Highveld Logistics Depot', type: 'Industrial', contact: 'Andre Venter', email: 'ops@highveldlog.co.za', phone: '+27 11 555 1122', address: 'Warehouse 3, Jet Park, Boksburg', accountNo: 'PGD-C1008', notes: 'Warehouse maintenance & consumables.' },
];

const it = (name, unit, qty, price) => ({ id: Math.random().toString(36).slice(2, 9), name, unit, qty, price });

export const seedInvoices = [
  { id: 'inv-1', number: 'PGD-2025-001', clientId: 'cli-1', issueDate: '2025-10-03', dueDate: '2025-10-17', status: 'paid', discountPct: 0, deliveryFee: 350, notes: 'October retainer & supplies.', items: [it('Consulting Services', 'hour', 85, 650.00), it('Consumables Bundle', 'box', 40, 240.00)] },
  { id: 'inv-2', number: 'PGD-2025-002', clientId: 'cli-3', issueDate: '2025-10-08', dueDate: '2025-11-07', status: 'sent', discountPct: 5, deliveryFee: 0, notes: 'Technical services — Rondebult site, week 1.', items: [it('Technical Services', 'hour', 60, 450.00)] },
  { id: 'inv-3', number: 'PGD-2025-003', clientId: 'cli-5', issueDate: '2025-10-12', dueDate: '2025-10-26', status: 'paid', discountPct: 0, deliveryFee: 350, notes: 'October site inspections & maintenance.', items: [it('Site Inspection', 'visit', 12, 380.00), it('Technical Services', 'hour', 25, 450.00)] },
  { id: 'inv-4', number: 'PGD-2025-004', clientId: 'cli-2', issueDate: '2025-10-15', dueDate: '2025-10-29', status: 'sent', discountPct: 0, deliveryFee: 0, notes: 'Term 4 installation work.', items: [it('Standard Installation', 'install', 8, 1250.00)] },
  { id: 'inv-5', number: 'PGD-2025-005', clientId: 'cli-4', issueDate: '2025-10-20', dueDate: '2025-11-03', status: 'draft', discountPct: 0, deliveryFee: 350, notes: 'Weekly consumables — week 3.', items: [it('Consumables Bundle', 'box', 25, 240.00), it('Site Inspection', 'visit', 15, 380.00)] },
  { id: 'inv-6', number: 'PGD-2025-006', clientId: 'cli-8', issueDate: '2025-09-28', dueDate: '2025-10-28', status: 'sent', discountPct: 0, deliveryFee: 0, notes: 'Warehouse maintenance — September.', items: [it('Technical Services', 'hour', 12, 450.00)] },
  { id: 'inv-7', number: 'PGD-2025-007', clientId: 'cli-7', issueDate: '2025-11-02', dueDate: '2025-11-16', status: 'sent', discountPct: 0, deliveryFee: 350, notes: 'Summer Festival — equipment & consulting.', items: [it('Equipment Rental', 'day', 6, 950.00), it('Consulting Services', 'hour', 8, 650.00)] },
  { id: 'inv-8', number: 'PGD-2025-008', clientId: 'cli-6', issueDate: '2025-11-05', dueDate: '2025-11-19', status: 'draft', discountPct: 0, deliveryFee: 0, notes: 'Emergency call-out — November.', items: [it('Emergency Call-out', 'callout', 1, 750.00)] },
  { id: 'inv-9', number: 'PGD-2025-009', clientId: 'cli-1', issueDate: '2025-11-10', dueDate: '2025-11-24', status: 'sent', discountPct: 0, deliveryFee: 350, notes: 'November retainer & supplies.', items: [it('Consulting Services', 'hour', 20, 650.00), it('Consumables Bundle', 'box', 20, 240.00)] },
  { id: 'inv-10', number: 'PGD-2025-010', clientId: 'cli-3', issueDate: '2025-11-18', dueDate: '2025-12-18', status: 'draft', discountPct: 5, deliveryFee: 0, notes: 'Technical services — week 3.', items: [it('Technical Services', 'hour', 10, 450.00)] },
  // ── quotations ──
  { id: 'quo-1', type: 'quote', number: 'QT-2025-001', clientId: 'cli-7', issueDate: '2025-11-24', dueDate: '2025-12-08', status: 'sent', discountPct: 0, deliveryFee: 350, notes: 'Summer Festival — proposed event services.', items: [it('Equipment Rental', 'day', 4, 950.00), it('Technical Services', 'hour', 12, 450.00)] },
  { id: 'quo-2', type: 'quote', number: 'QT-2025-002', clientId: 'cli-3', issueDate: '2025-11-26', dueDate: '2025-12-10', status: 'draft', discountPct: 0, deliveryFee: 0, notes: 'Site services proposal — Rondebult phase 2.', items: [it('Maintenance Contract (Monthly)', 'month', 3, 1800.00), it('Site Inspection', 'visit', 2, 380.00)] },
];

export const seedPurchases = [
  { id: 'pur-1', ref: 'TS-INV-88412', supplierId: 'sup-tech', date: '2025-10-01', product: 'Networking equipment (pallets)', volume: 200, unitCost: 45.00, deliveryFee: 1200, status: 'received', notes: 'Monthly stock intake — warehouse A.' },
  { id: 'pur-2', ref: 'TD-INV-2210', supplierId: 'sup-tool', date: '2025-10-05', product: 'Power tools & accessories', volume: 15, unitCost: 95.00, deliveryFee: 450, status: 'received', notes: 'Site equipment for installations.' },
  { id: 'pur-3', ref: 'OM-INV-9918', supplierId: 'sup-office', date: '2025-10-10', product: 'Consumables & stationery (pallets)', volume: 80, unitCost: 38.20, deliveryFee: 600, status: 'received', notes: 'Consumables bundles for clients.' },
  { id: 'pur-4', ref: 'CC-INV-55201', supplierId: 'sup-cable', date: '2025-10-22', product: 'Cabling & components', volume: 150, unitCost: 12.50, deliveryFee: 1200, status: 'received', notes: 'Top-up for installation jobs.' },
  { id: 'pur-5', ref: 'TS-INV-88590', supplierId: 'sup-tech', date: '2025-11-03', product: 'Networking equipment (pallets)', volume: 220, unitCost: 45.00, deliveryFee: 1200, status: 'received', notes: 'November stock intake.' },
  { id: 'pur-6', ref: 'PP-INV-2245', supplierId: 'sup-pack', date: '2025-11-12', product: 'Packaging materials', volume: 120, unitCost: 8.90, deliveryFee: 450, status: 'pending', notes: 'Awaiting delivery — ETA 14 Nov.' },
  { id: 'pur-7', ref: 'FS-INV-9940', supplierId: 'sup-fleet', date: '2025-11-20', product: 'Vehicle servicing & parts', volume: 5, unitCost: 210.00, deliveryFee: 600, status: 'pending', notes: 'Fleet maintenance booking.' },
];

export const seedPayments = [
  { id: 'pay-1', invoiceId: 'inv-1', date: '2025-10-16', amount: 0, method: 'EFT', reference: 'EFT-SUNRISE-1016', notes: 'Paid in full.' },
  { id: 'pay-2', invoiceId: 'inv-3', date: '2025-10-24', amount: 0, method: 'Debit Order', reference: 'DO-EMC-1024', notes: 'Paid in full.' },
  { id: 'pay-3', invoiceId: 'inv-6', date: '2025-10-30', amount: 2000, method: 'EFT', reference: 'EFT-HIGHVELD-PART', notes: 'Part payment — balance outstanding.' },
];
