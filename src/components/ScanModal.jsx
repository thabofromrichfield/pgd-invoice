import React, { useEffect, useRef, useState } from 'react';
import { Modal, Icon, toast } from './ui.jsx';
import { uid } from '../lib/utils.js';

/* ── document scanning: OCR an image (screenshot/photo) into editable,
   user-verified invoice fields. OCR runs entirely in the browser. ── */

const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';

function toISO(s) {
  s = String(s).trim().replace(/\.$/, '');
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) { const y = m[3].length === 2 ? `20${m[3]}` : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = s.match(new RegExp(`^(\\d{1,2})\\s+(${MONTHS})[a-z]*\\s+(\\d{4})$`, 'i'));
  if (m) { const mo = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].toLowerCase()) + 1; return `${m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return null;
}

function toNum(s) {
  s = String(s).replace(/[^\d.,]/g, '').trim();
  if (/,/.test(s) && /\./.test(s)) s = s.replace(/,/g, '');
  else if (/,(\d{2})$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  return Number(s) || 0;
}

/** Extract candidate invoice fields from raw OCR text. */
export function parseDocText(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = { items: [] };

  // dates
  const dateRe = new RegExp(`(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2})|(\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{2,4})|(\\d{1,2}\\s+(${MONTHS})[a-z]*\\.?\\s+\\d{4})`, 'gi');
  const dates = [];
  for (const m of text.matchAll(dateRe)) { const iso = toISO(m[0]); if (iso && !dates.includes(iso)) dates.push(iso); }
  if (dates.length) out.issueDate = dates[0];
  if (dates.length > 1) out.dueDate = dates[dates.length - 1];

  // document number
  const numMatch = text.match(/(?:invoice|quotation|quote|document|doc)\s*(?:no\.?|number|#)?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{2,})/i);
  if (numMatch) {
    const cand = numMatch[1].toUpperCase();
    if (!['NO', 'NUMBER', 'DATE', 'TO', 'FROM', 'THE'].includes(cand)) out.number = cand;
  }

  // amounts (last money value on a line wins)
  const moneyRe = /(?:R|ZAR|USD|\$|€)?\s?\d[\d ,]*(?:[.,]\d{2})/g;
  const lastMoney = (l) => { const ms = l.match(moneyRe); return ms ? ms[ms.length - 1] : null; };

  // grand total / subtotal / vat lines
  for (const l of lines) {
    const money = lastMoney(l);
    if (!money) continue;
    if (/^(total\s+(due|amount)|amount\s+due|balance\s+due|grand\s+total|total)\b/i.test(l) && out.total === undefined) out.total = toNum(money);
    else if (/^sub\s?total\b/i.test(l) && out.subtotal === undefined) out.subtotal = toNum(money);
    else if (/^(vat|tax)\b/i.test(l) && out.vat === undefined) out.vat = toNum(money);
  }

  // line items — columnar or "N x Name @ price = amount" layouts
  lines.forEach((l) => {
    if (out.items.length >= 10) return;
    if (/^(sub\s?total|total|amount|balance|vat|tax|due|date|invoice|quotation|quote|bill|payment|terms|page|thank|billed|description|grand)/i.test(l)) return;
    const money = lastMoney(l);
    if (!money) return;
    const price0 = toNum(money);
    if (price0 <= 0) return;
    let rest = l.slice(0, l.lastIndexOf(money)).replace(/[\s@=:\-RZ$€]+$/i, '').trimEnd();

    let qty = null, price = price0, name = '';
    const nx = rest.match(/^(\d+(?:[.,]\d+)?)\s*[xX×]\s+(.*)$/);
    if (nx) {
      qty = toNum(nx[1]);
      name = nx[2].split(/@/)[0];
    } else {
      const pm = [...rest.matchAll(moneyRe)];
      if (pm.length) {
        const pmLast = pm[pm.length - 1][0];
        price = toNum(pmLast);
        rest = rest.slice(0, rest.lastIndexOf(pmLast)).replace(/[\s@=:\-RZ$€]+$/i, '').trimEnd();
      }
      const nums = rest.match(/\d+(?:[.,]\d+)?/g) || [];
      if (nums.length) {
        const q = nums[nums.length - 1];
        const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        name = rest.replace(new RegExp(`[\\s\\-xX×]*${esc}\\s*$`), '');
        qty = toNum(q);
      } else name = rest;
    }
    name = (name || '').replace(/\s+/g, ' ').replace(/^[\s\-:|]+/, '').replace(/[\s\-:|,]+$/, '').trim();
    if (!qty || qty <= 0) qty = 1;
    // the extracted price may be the line total (qty × unit) — reconcile
    if (qty > 1 && Math.abs(price * qty - price0) > Math.max(0.01 * price0, 0.01)) price = Math.round((price0 / qty) * 100) / 100;
    if (name.length >= 3) out.items.push({ name: name.slice(0, 60), qty, price });
  });

  // fallback: a grand total with no item lines becomes one item
  if (!out.items.length && out.total > 0) out.items.push({ name: 'Scanned item', qty: 1, price: out.total });

  // client name
  const ci = lines.findIndex((l) => /^(billed to|bill to|invoice to|client|customer|sold to)\b[:\s]/i.test(l));
  if (ci >= 0) {
    const same = lines[ci].split(/:(.+)/)[1]?.trim();
    const cand = (same && same.length >= 3 ? same : (lines[ci + 1] || '').replace(/^[:\-]+/, '').trim());
    if (cand && cand.length >= 3) out.client = cand.slice(0, 60);
  } else if (lines.length && !/^(invoice|quotation|quote|tax|statement|total)\b/i.test(lines[0])) {
    out.client = lines[0].slice(0, 60);
  }
  return out;
}

export default function ScanModal({ clients, onClose, onApply }) {
  const [img, setImg] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | running | done | error
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState('');
  const [fields, setFields] = useState(null);
  const [checks, setChecks] = useState({});
  const dropRef = useRef(null);

  const readFile = (file) => {
    if (!file || !/^image\//.test(file.type)) { toast('Please choose an image (PNG, JPG, screenshot).'); return; }
    const fr = new FileReader();
    fr.onload = () => { setImg(fr.result); setPhase('idle'); setFields(null); setErr(''); };
    fr.readAsDataURL(file);
  };

  useEffect(() => {
    const onPaste = (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) readFile(f); };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const matchClient = (name) => {
    if (!name) return '';
    const n = name.toLowerCase();
    return (clients.find((c) => c.name.toLowerCase() === n)?.id)
      || (clients.find((c) => c.name.toLowerCase().includes(n) || n.includes(c.name.toLowerCase()))?.id)
      || '';
  };

  const run = async () => {
    if (!img) { toast('Add an image first — upload, drag or paste a screenshot.'); return; }
    setPhase('running'); setProgress(0); setErr('');
    try {
      const { createWorker } = await import('tesseract.js');
      // OCR engine is self-hosted in /public/ocr — works fully offline
      const worker = await createWorker('eng', 1, {
        workerPath: '/ocr/worker.min.js',
        corePath: '/ocr/',
        langPath: '/ocr/lang',
        gzip: true,
        logger: (m) => { if (m.status === 'recognizing text') setProgress(m.progress || 0); },
      });
      const { data } = await worker.recognize(img);
      await worker.terminate();
      const parsed = parseDocText(data?.text || '');
      const found = (parsed.items?.length ? 1 : 0) + (parsed.client ? 1 : 0) + (parsed.number ? 1 : 0) + (parsed.issueDate ? 1 : 0);
      if (!found) { setPhase('error'); setErr('OCR ran, but no obvious details were found. Try a sharper, larger screenshot — or fill the invoice in manually.'); return; }
      setFields({
        clientName: parsed.client || '',
        clientId: matchClient(parsed.client),
        number: parsed.number || '',
        issueDate: parsed.issueDate || '',
        dueDate: parsed.dueDate || '',
        items: parsed.items || [],
      });
      setChecks({ client: !!parsed.client, number: !!parsed.number, dates: !!(parsed.issueDate || parsed.dueDate), items: !!parsed.items?.length });
      setPhase('done');
    } catch (e) {
      setPhase('error');
      console.error('OCR failure:', e);
      setErr(`Could not run the scanner (${e?.message || 'unknown error'}). You can still fill the invoice manually.`);
    }
  };

  const apply = () => {
    const payload = {};
    if (checks.client) payload.clientId = fields.clientId || undefined;
    if (checks.number && fields.number) payload.number = fields.number;
    if (checks.dates) {
      if (fields.issueDate) payload.issueDate = fields.issueDate;
      if (fields.dueDate) payload.dueDate = fields.dueDate;
    }
    if (checks.items && fields.items?.length) payload.items = fields.items.map((it) => ({ ...it, key: uid() }));
    if (!payload.clientId && checks.client) { toast('No matching client found — select the client manually.'); payload.clientId = undefined; }
    onApply(payload);
    onClose();
  };

  const setF = (k, v) => setFields((x) => ({ ...x, [k]: v }));
  const setItem = (i, k, v) => setFields((x) => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));
  const chk = (k) => setChecks((x) => ({ ...x, [k]: !x[k] }));

  return (
    <Modal title="Scan document" onClose={onClose} wide>
      <p className="small muted" style={{ marginTop: 0 }}>
        Upload, drag or paste (<b>Ctrl+V</b>) a screenshot or photo of an invoice, quotation or delivery note.
        The text is read in your browser, turned into fields below, and <b>nothing is applied until you verify it</b>.
      </p>

      {!img && (
        <div
          className={`scan-drop ${dropRef.current?.classList?.contains('drag') ? 'drag' : ''}`}
          onClick={() => document.getElementById('scan-file').click()}
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('drag'); }}
          onDragLeave={(e) => e.currentTarget.classList.remove('drag')}
          onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('drag'); readFile(e.dataTransfer.files?.[0]); }}
        >
          <Icon name="scan" size={26} />
          <div className="bold" style={{ marginTop: 8 }}>Drop an image here or click to browse</div>
          <div className="small">Screenshots work great — clear, straight-on, good lighting.</div>
          <input id="scan-file" type="file" accept="image/*" hidden onChange={(e) => readFile(e.target.files?.[0])} />
        </div>
      )}

      {img && phase !== 'done' && (
        <div>
          <img className="scan-preview" src={img} alt="Document to scan" />
          {phase === 'running' && (
            <div>
              <div className="scan-bar"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              <p className="small muted" style={{ textAlign: 'center' }}>Reading the document… {Math.round(progress * 100)}%</p>
            </div>
          )}
          {phase === 'error' && <p className="form-error">{err}</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button className="btn" onClick={() => { setImg(null); setPhase('idle'); }}>Choose another image</button>
            <button className="btn primary" onClick={run} disabled={phase === 'running'}>{phase === 'running' ? 'Scanning…' : 'Extract details'}</button>
          </div>
        </div>
      )}

      {img && phase === 'done' && fields && (
        <div>
          <div className="scan-bar"><div style={{ width: '100%' }} /></div>
          <p className="small muted" style={{ marginTop: 0 }}>Review the extracted details — untick anything wrong, edit the rest, then apply.</p>
          <div className="scan-fields">
            <div className="scan-field">
              <input type="checkbox" checked={!!checks.client} onChange={() => chk('client')} aria-label="Include client" />
              <label>Client</label>
              {fields.clientId
                ? <select className="input" value={fields.clientId} onChange={(e) => setF('clientId', e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                : <span className="small muted">“{fields.clientName || '—'}” — no matching client, select manually on the invoice.</span>}
            </div>
            <div className="scan-field">
              <input type="checkbox" checked={!!checks.number} onChange={() => chk('number')} aria-label="Include document number" />
              <label>Doc number</label>
              <input className="input" value={fields.number || ''} onChange={(e) => setF('number', e.target.value)} />
            </div>
            <div className="scan-field">
              <input type="checkbox" checked={!!checks.dates} onChange={() => chk('dates')} aria-label="Include dates" />
              <label>Issue date</label>
              <input type="date" className="input" value={fields.issueDate || ''} onChange={(e) => setF('issueDate', e.target.value)} />
            </div>
            <div className="scan-field">
              <input type="checkbox" checked={!!checks.dates} onChange={() => chk('dates')} aria-label="Include due date" />
              <label>Due date</label>
              <input type="date" className="input" value={fields.dueDate || ''} onChange={(e) => setF('dueDate', e.target.value)} />
            </div>
            {checks.items && fields.items.map((it, i) => (
              <div className="scan-field" key={it.key || i}>
                <input type="checkbox" checked onChange={() => chk('items')} aria-label="Include line" />
                <label>Line {i + 1}</label>
                <input className="input" style={{ flex: 2 }} value={it.name} onChange={(e) => setItem(i, 'name', e.target.value)} placeholder="Description" />
                <input className="input" style={{ width: 70 }} type="number" min="0" step="any" value={it.qty} onChange={(e) => setItem(i, 'qty', Number(e.target.value))} placeholder="Qty" />
                <input className="input" style={{ width: 100 }} type="number" min="0" step="0.01" value={it.price} onChange={(e) => setItem(i, 'price', Number(e.target.value))} placeholder="Price" />
              </div>
            ))}
          </div>
          {!fields.items.length && <p className="scan-hint">No line items detected — you can add them on the invoice form.</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14 }}>
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" onClick={apply}><Icon name="check" size={14} /> Apply verified details</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
