// ── Visionaries Water · seed data ───────────────────────────────────────
// Visionaries Water buys water from trusted, well-known supply companies
// (suppliers) and resells it — invoicing clients for all water sold.

export const seedSettings = {
  companyName: 'Visionaries Water (Pty) Ltd',
  tagline: 'Trusted Water, Delivered & Invoiced — From Source to Client',
  regNo: '2018/245891/07',
  vatNo: 'VAT 4123456789',
  address: 'Unit 4, Waterford Business Park, 12 Industrial Road, Benoni, Gauteng, 1501',
  phone: '+27 11 555 0142',
  email: 'accounts@visionarieswater.co.za',
  website: 'www.visionarieswater.co.za',
  bankName: 'Standard Bank',
  bankAccount: 'Visionaries Water (Pty) Ltd · 042 555 7890 · Branch 014209',
  vatRate: 15,
  currency: 'R',
  invoicePrefix: 'VW',
  paymentTermsDays: 14,
  defaultDeliveryFee: 350,
};

export const seedSuppliers = [
  { id: 'sup-rand', name: 'Rand Water', type: 'Bulk Water Utility', contact: 'Thandi Mokoena', email: 'bulk@randwater.co.za', phone: '+27 11 682 9000', address: 'Rietvlei, Germiston, Gauteng', ratePerKL: 18.40, accountNo: 'RW-100234', notes: 'Primary bulk supplier — Vaal Dam system. 30-day account.' },
  { id: 'sup-joburg', name: 'Joburg Water', type: 'Municipal Utility', contact: 'Sipho Dlamini', email: 'commercial@joburgwater.co.za', phone: '+27 11 688 1500', address: 'Braamfontein, Johannesburg, Gauteng', ratePerKL: 21.75, accountNo: 'JW-778812', notes: 'Municipal supply for Johannesburg metro clients.' },
  { id: 'sup-ethekwini', name: 'eThekwini Water & Sanitation', type: 'Municipal Utility', contact: 'Naledi Khumalo', email: 'water@ethekwini.gov.za', phone: '+27 31 311 9099', address: 'Durban, KwaZulu-Natal', ratePerKL: 19.90, accountNo: 'EW-552301', notes: 'KZN regional supply.' },
  { id: 'sup-cape', name: 'City of Cape Town — Water Services', type: 'Municipal Utility', contact: 'Pieter van Wyk', email: 'water@capetown.gov.za', phone: '+27 21 400 9000', address: 'Civic Centre, Cape Town, Western Cape', ratePerKL: 22.10, accountNo: 'CT-330145', notes: 'Western Cape supply.' },
  { id: 'sup-tshwane', name: 'City of Tshwane — Water & Sanitation', type: 'Municipal Utility', contact: 'Lerato Molefe', email: 'water@tshwane.gov.za', phone: '+27 12 358 9999', address: 'Pretoria, Gauteng', ratePerKL: 20.30, accountNo: 'TS-901276', notes: 'Gauteng North supply.' },
  { id: 'sup-aquapure', name: 'AquaPure SA', type: 'Private Purified Water', contact: 'Johan Pretorius', email: 'sales@aquapure.co.za', phone: '+27 11 555 7788', address: 'Midrand, Gauteng', ratePerKL: 9.50, accountNo: 'AP-220987', notes: 'Purified drinking water for bottling & 20L refills.' },
  { id: 'sup-pureflow', name: 'PureFlow Distributors', type: 'Private Distributor', contact: 'Aisha Patel', email: 'orders@pureflow.co.za', phone: '+27 11 555 3344', address: 'Kempton Park, Gauteng', ratePerKL: 11.20, accountNo: 'PF-118765', notes: 'Bottled water & spring water distributor.' },
];

export const seedClients = [
  { id: 'cli-1', name: 'Sunrise Hotel & Spa', type: 'Commercial', contact: 'Mariam Naidoo', email: 'procurement@sunrisehotel.co.za', phone: '+27 11 555 2201', address: '45 Rivonia Road, Sandton, Johannesburg', accountNo: 'VW-C1001', notes: 'Monthly bulk + bottled water. Net 14 days.' },
  { id: 'cli-2', name: 'Benoni Primary School', type: 'Institution', contact: 'Mr. K. Maseko', email: 'admin@benoniprimary.co.za', phone: '+27 11 555 3310', address: '12 Lake Avenue, Benoni, Gauteng', accountNo: 'VW-C1002', notes: '20L refills for learners & staff.' },
  { id: 'cli-3', name: 'BuildRight Construction', type: 'Construction', contact: 'Dawie Botha', email: 'accounts@buildright.co.za', phone: '+27 11 555 4477', address: 'Site Office, Rondebult Road, Germiston', accountNo: 'VW-C1003', notes: 'Tanker deliveries to site. Net 30 days.' },
  { id: 'cli-4', name: 'The Braai House Restaurant', type: 'Commercial', contact: 'Lindiwe Zulu', email: 'orders@braaihouse.co.za', phone: '+27 11 555 5566', address: '88 Main Reef Road, Roodepoort', accountNo: 'VW-C1004', notes: 'Bottled water cases weekly.' },
  { id: 'cli-5', name: 'Ekurhuleni Medical Centre', type: 'Institution', contact: 'Dr. S. Pillay', email: 'facilities@emc.co.za', phone: '+27 11 555 6677', address: '1 Hospital Road, Boksburg, Gauteng', accountNo: 'VW-C1005', notes: 'Purified water for wards. Priority supply.' },
  { id: 'cli-6', name: 'Thabo & Naledi Mokoena', type: 'Residential', contact: 'Thabo Mokoena', email: 'thabo.mokoena@gmail.com', phone: '+27 82 555 8899', address: '7 Protea Street, Farrarmere, Benoni', accountNo: 'VW-C1006', notes: 'Home 20L refills + emergency supply.' },
  { id: 'cli-7', name: 'Gauteng Events & Catering', type: 'Commercial', contact: 'Zanele Khumalo', email: 'hello@gautengevents.co.za', phone: '+27 11 555 9900', address: 'Venue 9, Gold Reef City, Johannesburg', accountNo: 'VW-C1007', notes: 'Event bottled water, ad-hoc orders.' },
  { id: 'cli-8', name: 'Highveld Logistics Depot', type: 'Industrial', contact: 'Andre Venter', email: 'ops@highveldlog.co.za', phone: '+27 11 555 1122', address: 'Warehouse 3, Jet Park, Boksburg', accountNo: 'VW-C1008', notes: 'Bulk water for wash bays.' },
];

const it = (name, unit, qty, price, litres) => ({ id: Math.random().toString(36).slice(2, 9), name, unit, qty, price, litres });

export const seedInvoices = [
  { id: 'inv-1', number: 'VW-2025-001', clientId: 'cli-1', issueDate: '2025-10-03', dueDate: '2025-10-17', status: 'paid', discountPct: 0, deliveryFee: 350, notes: 'Monthly bulk water supply — October.', items: [it('Bulk Water', 'kL', 85, 42.50, 1000), it('Bottled Water 500ml (Case of 24)', 'case', 40, 89.00, 12)] },
  { id: 'inv-2', number: 'VW-2025-002', clientId: 'cli-3', issueDate: '2025-10-08', dueDate: '2025-11-07', status: 'sent', discountPct: 5, deliveryFee: 0, notes: 'Tanker deliveries to Rondebult site — week 1.', items: [it('Tanker Water Delivery', 'kL', 60, 68.00, 1000)] },
  { id: 'inv-3', number: 'VW-2025-003', clientId: 'cli-5', issueDate: '2025-10-12', dueDate: '2025-10-26', status: 'paid', discountPct: 0, deliveryFee: 350, notes: 'Purified water for wards — October.', items: [it('Purified Drinking Water 20L Refill', 'refill', 120, 35.00, 20), it('Bulk Water', 'kL', 25, 42.50, 1000)] },
  { id: 'inv-4', number: 'VW-2025-004', clientId: 'cli-2', issueDate: '2025-10-15', dueDate: '2025-10-29', status: 'sent', discountPct: 0, deliveryFee: 0, notes: 'Term 4 refill supply.', items: [it('Purified Drinking Water 20L Refill', 'refill', 80, 35.00, 20)] },
  { id: 'inv-5', number: 'VW-2025-005', clientId: 'cli-4', issueDate: '2025-10-20', dueDate: '2025-11-03', status: 'draft', discountPct: 0, deliveryFee: 350, notes: 'Weekly bottled water — week 3.', items: [it('Bottled Water 500ml (Case of 24)', 'case', 25, 89.00, 12), it('Bottled Water 1.5L (Case of 12)', 'case', 15, 79.00, 18)] },
  { id: 'inv-6', number: 'VW-2025-006', clientId: 'cli-8', issueDate: '2025-09-28', dueDate: '2025-10-28', status: 'overdue', discountPct: 0, deliveryFee: 0, notes: 'Wash bay bulk water — September.', items: [it('Bulk Water', 'kL', 120, 42.50, 1000)] },
  { id: 'inv-7', number: 'VW-2025-007', clientId: 'cli-7', issueDate: '2025-11-02', dueDate: '2025-11-16', status: 'sent', discountPct: 0, deliveryFee: 350, notes: 'Event bottled water — Summer Festival.', items: [it('Bottled Water 500ml (Case of 24)', 'case', 60, 89.00, 12), it('Spring Water 5L', 'bottle', 30, 28.00, 5)] },
  { id: 'inv-8', number: 'VW-2025-008', clientId: 'cli-6', issueDate: '2025-11-05', dueDate: '2025-11-19', status: 'draft', discountPct: 0, deliveryFee: 0, notes: 'Home refills — November.', items: [it('Purified Drinking Water 20L Refill', 'refill', 10, 35.00, 20)] },
  { id: 'inv-9', number: 'VW-2025-009', clientId: 'cli-1', issueDate: '2025-11-10', dueDate: '2025-11-24', status: 'sent', discountPct: 0, deliveryFee: 350, notes: 'Monthly bulk water supply — November.', items: [it('Bulk Water', 'kL', 92, 42.50, 1000), it('Bottled Water 1.5L (Case of 12)', 'case', 20, 79.00, 18)] },
  { id: 'inv-10', number: 'VW-2025-010', clientId: 'cli-3', issueDate: '2025-11-18', dueDate: '2025-12-18', status: 'draft', discountPct: 5, deliveryFee: 0, notes: 'Tanker deliveries — week 3.', items: [it('Tanker Water Delivery', 'kL', 45, 68.00, 1000)] },
];

export const seedPurchases = [
  { id: 'pur-1', ref: 'RW-INV-88412', supplierId: 'sup-rand', date: '2025-10-01', product: 'Bulk Water (Vaal system)', volumeKL: 200, costPerKL: 18.40, deliveryFee: 1200, status: 'received', notes: 'Monthly bulk intake — storage tanks A & B.' },
  { id: 'pur-2', ref: 'AP-INV-2210', supplierId: 'sup-aquapure', date: '2025-10-05', product: 'Purified Drinking Water', volumeKL: 15, costPerKL: 9.50, deliveryFee: 450, status: 'received', notes: 'Purified stock for 20L refills.' },
  { id: 'pur-3', ref: 'PF-INV-9918', supplierId: 'sup-pureflow', date: '2025-10-10', product: 'Bottled Water 500ml (pallets)', volumeKL: 8, costPerKL: 11.20, deliveryFee: 600, status: 'received', notes: 'Bottled water pallets for hotels & events.' },
  { id: 'pur-4', ref: 'JW-INV-55201', supplierId: 'sup-joburg', date: '2025-10-22', product: 'Bulk Water (municipal)', volumeKL: 150, costPerKL: 21.75, deliveryFee: 1200, status: 'received', notes: 'Top-up for Johannesburg clients.' },
  { id: 'pur-5', ref: 'RW-INV-88590', supplierId: 'sup-rand', date: '2025-11-03', product: 'Bulk Water (Vaal system)', volumeKL: 220, costPerKL: 18.40, deliveryFee: 1200, status: 'received', notes: 'November bulk intake.' },
  { id: 'pur-6', ref: 'AP-INV-2245', supplierId: 'sup-aquapure', date: '2025-11-12', product: 'Purified Drinking Water', volumeKL: 12, costPerKL: 9.50, deliveryFee: 450, status: 'pending', notes: 'Awaiting delivery — ETA 14 Nov.' },
  { id: 'pur-7', ref: 'PF-INV-9940', supplierId: 'sup-pureflow', date: '2025-11-20', product: 'Spring Water 5L', volumeKL: 5, costPerKL: 11.20, deliveryFee: 600, status: 'pending', notes: 'Spring water for events.' },
];

export const seedPayments = [
  { id: 'pay-1', invoiceId: 'inv-1', date: '2025-10-16', amount: 0, method: 'EFT', reference: 'EFT-SUNRISE-1016', notes: 'Paid in full.' },
  { id: 'pay-2', invoiceId: 'inv-3', date: '2025-10-24', amount: 0, method: 'Debit Order', reference: 'DO-EMC-1024', notes: 'Paid in full.' },
  { id: 'pay-3', invoiceId: 'inv-6', date: '2025-10-30', amount: 2000, method: 'EFT', reference: 'EFT-HIGHVELD-PART', notes: 'Part payment — balance outstanding.' },
];
