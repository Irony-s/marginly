"use client";

import { useEffect, useMemo, useState } from "react";

type LineItem = { id: string; name: string; hours: number; rate: number; costRate: number };
type QuoteDraft = {
  clientName: string; projectName: string; quoteNumber: string; validUntil: string;
  currency: string; targetRate: number; riskPercent: number; discountPercent: number;
  taxPercent: number; depositPercent: number; items: LineItem[]; terms: string;
};

const STORAGE_KEY = "marginly-quote-draft-v1";
const sampleDraft: QuoteDraft = {
  clientName: "Northstar Studio",
  projectName: "Marketing website redesign",
  quoteNumber: "Q-2026-001",
  validUntil: "2026-09-01",
  currency: "USD",
  targetRate: 85,
  riskPercent: 12,
  discountPercent: 0,
  taxPercent: 0,
  depositPercent: 40,
  items: [
    { id: "strategy", name: "Discovery & strategy", hours: 8, rate: 110, costRate: 48 },
    { id: "design", name: "UI design system", hours: 22, rate: 105, costRate: 52 },
    { id: "build", name: "Responsive development", hours: 34, rate: 120, costRate: 58 },
  ],
  terms: "Includes two revision rounds. Additional work is billed at the agreed hourly rate. The project begins after the deposit is received.",
};

function createItem(): LineItem {
  return { id: crypto.randomUUID(), name: "New service", hours: 1, rate: 100, costRate: 45 };
}

export default function Home() {
  const [draft, setDraft] = useState<QuoteDraft>(sampleDraft);
  const [savedAt, setSavedAt] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { setDraft(JSON.parse(saved) as QuoteDraft); }
      catch { window.localStorage.removeItem(STORAGE_KEY); }
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const timeout = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      setSavedAt(new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date()));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [draft, isLoaded]);

  const totals = useMemo(() => {
    const serviceTotal = draft.items.reduce((sum, item) => sum + Number(item.hours || 0) * Number(item.rate || 0), 0);
    const internalCost = draft.items.reduce((sum, item) => sum + Number(item.hours || 0) * Number(item.costRate || 0), 0);
    const hours = draft.items.reduce((sum, item) => sum + Number(item.hours || 0), 0);
    const riskBuffer = serviceTotal * (Number(draft.riskPercent || 0) / 100);
    const discount = (serviceTotal + riskBuffer) * (Number(draft.discountPercent || 0) / 100);
    const subtotal = serviceTotal + riskBuffer - discount;
    const tax = subtotal * (Number(draft.taxPercent || 0) / 100);
    const total = subtotal + tax;
    const profit = subtotal - internalCost;
    return {
      serviceTotal, internalCost, hours, riskBuffer, discount, subtotal, tax, total, profit,
      margin: subtotal > 0 ? (profit / subtotal) * 100 : 0,
      effectiveRate: hours > 0 ? subtotal / hours : 0,
      deposit: total * (Number(draft.depositPercent || 0) / 100),
    };
  }, [draft]);

  const currency = useMemo(() => new Intl.NumberFormat("en", {
    style: "currency", currency: draft.currency, maximumFractionDigits: 0,
  }), [draft.currency]);

  const updateDraft = <K extends keyof QuoteDraft>(key: K, value: QuoteDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const updateItem = (id: string, key: keyof LineItem, value: string | number) =>
    setDraft((current) => ({ ...current, items: current.items.map((item) => item.id === id ? { ...item, [key]: value } : item) }));

  const removeItem = (id: string) =>
    setDraft((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));

  const resetDraft = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setDraft(sampleDraft);
    setSavedAt("");
  };

  const marginStatus = totals.margin >= 50
    ? { label: "Healthy margin", tone: "good" }
    : totals.margin >= 30 ? { label: "Watch your margin", tone: "watch" }
    : { label: "Margin at risk", tone: "danger" };

  return (
    <main>
      <header className="topbar no-print">
        <a className="brand" href="#top" aria-label="Marginly home"><span className="brand-mark">M</span><span>Marginly</span></a>
        <div className="topbar-center">
          <span className="eyebrow">Quote workspace</span>
          <span className="save-state" aria-live="polite"><span className="save-dot" /> {savedAt ? `Saved locally at ${savedAt}` : "Saved locally"}</span>
        </div>
        <div className="top-actions">
          <button className="button ghost" type="button" onClick={resetDraft}>Reset sample</button>
          <button className="button primary" type="button" onClick={() => window.print()}>Print / Save PDF</button>
        </div>
      </header>

      <section className="intro no-print" id="top">
        <div><p className="kicker">Pricing clarity for independent work</p><h1>Price the work.<br />Protect the margin.</h1></div>
        <p className="intro-copy">Build a client-ready quote while checking the numbers behind it. Your draft stays on this device.</p>
      </section>

      <div className="workspace">
        <section className="editor no-print" aria-label="Quote editor">
          <SectionHeading step="01" title="Quote details" note="Start with the essentials" />
          <div className="field-grid">
            <TextField wide label="Project name" value={draft.projectName} onChange={(value) => updateDraft("projectName", value)} />
            <TextField label="Client" value={draft.clientName} onChange={(value) => updateDraft("clientName", value)} />
            <TextField label="Quote number" value={draft.quoteNumber} onChange={(value) => updateDraft("quoteNumber", value)} />
            <label className="field"><span>Valid until</span><input type="date" value={draft.validUntil} onChange={(event) => updateDraft("validUntil", event.target.value)} /></label>
            <label className="field"><span>Currency</span><select value={draft.currency} onChange={(event) => updateDraft("currency", event.target.value)}>
              {['USD','HKD','EUR','GBP','CAD','AUD'].map((code) => <option key={code} value={code}>{code}</option>)}
            </select></label>
          </div>

          <div className="services-heading"><SectionHeading step="02" title="Services & effort" note="Cost rate stays private" /></div>
          <div className="items-labels" aria-hidden="true"><span>Service</span><span>Hours</span><span>Client rate</span><span>Cost rate</span><span /></div>
          <div className="items">
            {draft.items.map((item, index) => (
              <div className="item-row" key={item.id}>
                <ItemField label="Service" ariaLabel={`Service ${index + 1} name`} value={item.name} onChange={(value) => updateItem(item.id, "name", value)} />
                <ItemField label="Hours" ariaLabel={`${item.name} hours`} type="number" value={item.hours} onChange={(value) => updateItem(item.id, "hours", Number(value))} />
                <ItemField money label="Client rate" ariaLabel={`${item.name} client rate`} type="number" value={item.rate} currency={draft.currency} onChange={(value) => updateItem(item.id, "rate", Number(value))} />
                <ItemField money muted label="Cost rate" ariaLabel={`${item.name} internal cost rate`} type="number" value={item.costRate} currency={draft.currency} onChange={(value) => updateItem(item.id, "costRate", Number(value))} />
                <button className="remove-item" type="button" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)} disabled={draft.items.length === 1}>×</button>
              </div>
            ))}
          </div>
          <button className="add-item" type="button" onClick={() => updateDraft("items", [...draft.items, createItem()])}><span>+</span> Add another service</button>

          <div className="pricing-heading"><SectionHeading step="03" title="Pricing controls" note="Test the deal before you send it" /></div>
          <div className="controls-grid">
            <NumberField label="Target hourly rate" suffix={draft.currency} value={draft.targetRate} onChange={(value) => updateDraft("targetRate", value)} />
            <NumberField label="Risk buffer" suffix="%" value={draft.riskPercent} onChange={(value) => updateDraft("riskPercent", value)} />
            <NumberField label="Discount" suffix="%" value={draft.discountPercent} onChange={(value) => updateDraft("discountPercent", value)} />
            <NumberField label="Tax" suffix="%" value={draft.taxPercent} onChange={(value) => updateDraft("taxPercent", value)} />
            <NumberField label="Deposit due" suffix="%" value={draft.depositPercent} onChange={(value) => updateDraft("depositPercent", value)} />
          </div>
          <label className="field terms-field"><span>Scope & payment terms</span><textarea value={draft.terms} onChange={(event) => updateDraft("terms", event.target.value)} /></label>
        </section>

        <aside className="quote-panel" aria-label="Quote summary">
          <div className="quote-paper">
            <div className="quote-head"><div><span className="quote-label">Quotation</span><strong>{draft.quoteNumber || "Draft quote"}</strong></div><div className="quote-monogram">M</div></div>
            <div className="quote-title"><p>Prepared for</p><h2>{draft.clientName || "Your client"}</h2><h3>{draft.projectName || "Untitled project"}</h3><span>Valid until {formatDate(draft.validUntil)}</span></div>
            <div className="summary-items">
              {draft.items.map((item) => <div key={item.id}><span>{item.name || "Unnamed service"}<small>{item.hours} hours × {currency.format(item.rate)}</small></span><strong>{currency.format(item.hours * item.rate)}</strong></div>)}
            </div>
            <div className="quote-math">
              <SummaryRow label="Services" value={currency.format(totals.serviceTotal)} />
              <SummaryRow label={`Risk buffer (${draft.riskPercent}%)`} value={currency.format(totals.riskBuffer)} />
              {draft.discountPercent > 0 && <SummaryRow label={`Discount (${draft.discountPercent}%)`} value={`−${currency.format(totals.discount)}`} />}
              {draft.taxPercent > 0 && <SummaryRow label={`Tax (${draft.taxPercent}%)`} value={currency.format(totals.tax)} />}
              <div className="grand-total"><span>Total</span><strong>{currency.format(totals.total)}</strong></div>
              <div className="deposit-row"><span>{draft.depositPercent}% deposit to begin</span><strong>{currency.format(totals.deposit)}</strong></div>
            </div>
            <div className="quote-terms"><strong>Scope & terms</strong><p>{draft.terms || "Add your project terms in the editor."}</p></div>
          </div>

          <div className="profit-card no-print">
            <div className="profit-head"><div><span>Private profitability check</span><strong>{currency.format(totals.profit)} projected profit</strong></div><span className={`status ${marginStatus.tone}`}>{marginStatus.label}</span></div>
            <div className="margin-track" aria-label={`Gross margin ${totals.margin.toFixed(0)} percent`}><span style={{ width: `${Math.max(0, Math.min(100, totals.margin))}%` }} /></div>
            <div className="metrics"><Metric label="Gross margin" value={`${totals.margin.toFixed(0)}%`} /><Metric label="Effective rate" value={`${currency.format(totals.effectiveRate)}/h`} /><Metric label="Internal cost" value={currency.format(totals.internalCost)} /></div>
            {totals.effectiveRate < draft.targetRate
              ? <p className="pricing-warning">Your effective rate is {currency.format(draft.targetRate - totals.effectiveRate)} below your target. Increase scope pricing or reduce the discount.</p>
              : <p className="pricing-positive">The effective rate clears your {currency.format(draft.targetRate)} target by {currency.format(totals.effectiveRate - draft.targetRate)} per hour.</p>}
          </div>
        </aside>
      </div>
      <footer className="footer no-print"><span>Marginly v0.1</span><p>No sign-up. No cloud. Your pricing stays on this device.</p></footer>
    </main>
  );
}

function SectionHeading({ step, title, note }: { step: string; title: string; note: string }) {
  return <div className="section-heading"><div><span className="step">{step}</span><h2>{title}</h2></div><span className="section-note">{note}</span></div>;
}
function TextField({ label, value, onChange, wide = false }: { label: string; value: string; onChange: (value: string) => void; wide?: boolean }) {
  return <label className={`field ${wide ? "field-wide" : ""}`}><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
function ItemField({ label, ariaLabel, value, onChange, type = "text", money = false, muted = false, currency = "" }: { label: string; ariaLabel: string; value: string | number; onChange: (value: string) => void; type?: string; money?: boolean; muted?: boolean; currency?: string }) {
  return <label className={`mobile-label ${money ? "money-field" : ""} ${muted ? "muted-input" : ""}`}><span>{label}</span>{money && <b>{currency}</b>}<input aria-label={ariaLabel} type={type} min={type === "number" ? "0" : undefined} step={label === "Hours" ? "0.5" : undefined} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
function NumberField({ label, suffix, value, onChange }: { label: string; suffix: string; value: number; onChange: (value: number) => void }) {
  return <label className="control-field"><span>{label}</span><div><input type="number" min="0" value={value} onChange={(event) => onChange(Number(event.target.value))} /><b>{suffix}</b></div></label>;
}
function SummaryRow({ label, value }: { label: string; value: string }) { return <div className="summary-row"><span>{label}</span><strong>{value}</strong></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function formatDate(value: string) {
  if (!value) return "not set";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`));
}
