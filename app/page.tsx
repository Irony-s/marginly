"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { calculateQuote, lineRevenue, pricingDescription } from "../lib/pricing.mjs";

type PricingMode = "hourly" | "fixed" | "package" | "retainer";
type LineItem = { id: string; name: string; mode: PricingMode; quantity: number; estimatedHours: number; rate: number; costRate: number };
type QuoteDraft = {
  id: string; createdAt: string; updatedAt: string; businessName: string; businessContact: string;
  clientName: string; clientContact: string; projectName: string; quoteNumber: string; validUntil: string;
  currency: string; targetRate: number; riskPercent: number; discountPercent: number;
  taxPercent: number; depositPercent: number; items: LineItem[]; terms: string;
};

const STORAGE_KEY = "marginly-quotes-v2";
const LEGACY_KEY = "marginly-quote-draft-v1";
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

const templateItems: Record<string, LineItem[]> = {
  developer: [
    { id: "discovery", name: "Discovery & technical planning", mode: "fixed", quantity: 1, estimatedHours: 8, rate: 900, costRate: 48 },
    { id: "design", name: "Interface design", mode: "package", quantity: 1, estimatedHours: 22, rate: 2400, costRate: 52 },
    { id: "build", name: "Responsive development", mode: "fixed", quantity: 1, estimatedHours: 40, rate: 5200, costRate: 58 },
  ],
  designer: [
    { id: "direction", name: "Creative direction", mode: "fixed", quantity: 1, estimatedHours: 8, rate: 950, costRate: 45 },
    { id: "identity", name: "Brand identity package", mode: "package", quantity: 1, estimatedHours: 32, rate: 3600, costRate: 55 },
  ],
  consultant: [
    { id: "audit", name: "Business audit", mode: "fixed", quantity: 1, estimatedHours: 10, rate: 1400, costRate: 60 },
    { id: "advisory", name: "Monthly advisory", mode: "retainer", quantity: 1, estimatedHours: 12, rate: 2200, costRate: 70 },
  ],
  photographer: [
    { id: "production", name: "Production day", mode: "fixed", quantity: 1, estimatedHours: 10, rate: 1800, costRate: 65 },
    { id: "editing", name: "Editing & delivery", mode: "package", quantity: 1, estimatedHours: 14, rate: 1100, costRate: 50 },
  ],
};

const initialQuote: QuoteDraft = {
  id: "demo-quote", createdAt: "2026-08-11T00:00:00.000Z", updatedAt: "2026-08-11T00:00:00.000Z",
  businessName: "Your Studio", businessContact: "hello@yourstudio.example", clientName: "Northstar Studio",
  clientContact: "Project lead", projectName: "Marketing website redesign", quoteNumber: "Q-2026-001",
  validUntil: "2026-09-01", currency: "USD", targetRate: 85, riskPercent: 12, discountPercent: 0,
  taxPercent: 0, depositPercent: 40,
  items: templateItems.developer.map((item, index) => ({ ...item, id: `demo-item-${index + 1}` })),
  terms: "Includes two revision rounds. Additional work is billed at the agreed hourly rate. The project begins after the deposit is received.",
};

function freshQuote(sequence = 1, template = "developer"): QuoteDraft {
  const timestamp = now();
  return {
    id: id(), createdAt: timestamp, updatedAt: timestamp, businessName: "Your Studio", businessContact: "hello@yourstudio.example",
    clientName: "Northstar Studio", clientContact: "Project lead", projectName: "Marketing website redesign",
    quoteNumber: `Q-${new Date().getFullYear()}-${String(sequence).padStart(3, "0")}`, validUntil: "2026-09-01",
    currency: "USD", targetRate: 85, riskPercent: 12, discountPercent: 0, taxPercent: 0, depositPercent: 40,
    items: templateItems[template].map((item) => ({ ...item, id: id() })),
    terms: "Includes two revision rounds. Additional work is billed at the agreed hourly rate. The project begins after the deposit is received.",
  };
}

function normalizeQuote(value: Partial<QuoteDraft>, sequence: number): QuoteDraft {
  const base = freshQuote(sequence);
  return {
    ...base, ...value, id: typeof value.id === "string" ? value.id : id(),
    items: Array.isArray(value.items) && value.items.length ? value.items.map((item) => ({
      id: typeof item.id === "string" ? item.id : id(), name: String(item.name || "New service"),
      mode: (["hourly", "fixed", "package", "retainer"].includes(item.mode) ? item.mode : "hourly") as PricingMode,
      quantity: Number(item.quantity ?? 1), estimatedHours: Number(item.estimatedHours ?? 0),
      rate: Number(item.rate ?? 0), costRate: Number(item.costRate ?? 0),
    })) : base.items,
  };
}

function migrateLegacy(value: Record<string, unknown>): QuoteDraft {
  const legacyItems = Array.isArray(value.items) ? value.items as Array<Record<string, unknown>> : [];
  return normalizeQuote({
    ...value,
    items: legacyItems.map((item) => ({
      id: String(item.id || id()), name: String(item.name || "New service"), mode: "hourly" as PricingMode,
      quantity: Number(item.hours || 0), estimatedHours: Number(item.hours || 0), rate: Number(item.rate || 0), costRate: Number(item.costRate || 0),
    })),
  }, 1);
}

function createItem(): LineItem {
  return { id: id(), name: "New service", mode: "fixed", quantity: 1, estimatedHours: 4, rate: 500, costRate: 45 };
}

export default function Home() {
  const [quotes, setQuotes] = useState<QuoteDraft[]>([initialQuote]);
  const [activeId, setActiveId] = useState(initialQuote.id);
  const [savedAt, setSavedAt] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const draft = quotes.find((quote) => quote.id === activeId) ?? quotes[0];

  useEffect(() => {
    let restoredQuotes = [initialQuote];
    let restoredId = initialQuote.id;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { quotes?: QuoteDraft[]; activeId?: string };
        const restored = (parsed.quotes ?? []).map(normalizeQuote);
        if (restored.length) { restoredQuotes = restored; restoredId = parsed.activeId || restored[0].id; }
      } else {
        const legacy = window.localStorage.getItem(LEGACY_KEY);
        const initial = legacy ? migrateLegacy(JSON.parse(legacy)) : initialQuote;
        restoredQuotes = [initial]; restoredId = initial.id;
      }
    } catch { window.localStorage.removeItem(STORAGE_KEY); }
    queueMicrotask(() => {
      setQuotes(restoredQuotes); setActiveId(restoredId); setIsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!isLoaded || !quotes.length) return;
    const timeout = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ quotes, activeId }));
      setSavedAt(new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date()));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [quotes, activeId, isLoaded]);

  const totals = useMemo(() => draft ? calculateQuote(draft.items, draft) : calculateQuote([], {}), [draft]);
  const currency = useMemo(() => new Intl.NumberFormat("en", {
    style: "currency", currency: draft?.currency || "USD", maximumFractionDigits: 0,
  }), [draft?.currency]);

  if (!draft) return <main className="loading">Preparing your local workspace…</main>;

  const updateDraft = <K extends keyof QuoteDraft>(key: K, value: QuoteDraft[K]) =>
    setQuotes((current) => current.map((quote) => quote.id === draft.id ? { ...quote, [key]: value, updatedAt: now() } : quote));
  const updateItem = (itemId: string, key: keyof LineItem, value: string | number) =>
    updateDraft("items", draft.items.map((item) => item.id === itemId ? { ...item, [key]: value } : item));
  const addQuote = (template = "developer") => {
    const quote = freshQuote(quotes.length + 1, template); setQuotes((current) => [...current, quote]); setActiveId(quote.id);
  };
  const duplicateQuote = () => {
    const copy = { ...draft, id: id(), quoteNumber: `${draft.quoteNumber}-COPY`, projectName: `${draft.projectName} copy`, createdAt: now(), updatedAt: now(), items: draft.items.map((item) => ({ ...item, id: id() })) };
    setQuotes((current) => [...current, copy]); setActiveId(copy.id);
  };
  const deleteQuote = () => {
    if (quotes.length === 1 || !window.confirm("Delete this quote from this device?")) return;
    const remaining = quotes.filter((quote) => quote.id !== draft.id); setQuotes(remaining); setActiveId(remaining[0].id);
  };
  const applyTemplate = (template: string) => updateDraft("items", templateItems[template].map((item) => ({ ...item, id: id() })));
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ version: 2, exportedAt: now(), quotes }, null, 2)], { type: "application/json" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob);
    link.download = `marginly-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href);
  };
  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { quotes?: QuoteDraft[] };
      if (!Array.isArray(parsed.quotes) || !parsed.quotes.length) throw new Error("Invalid backup");
      const restored = parsed.quotes.map(normalizeQuote); setQuotes(restored); setActiveId(restored[0].id);
    } catch { window.alert("This file is not a valid Marginly backup."); }
    event.target.value = "";
  };

  const marginStatus = totals.margin >= 50 ? { label: "Healthy margin", tone: "good" }
    : totals.margin >= 30 ? { label: "Watch your margin", tone: "watch" } : { label: "Margin at risk", tone: "danger" };

  return <main>
    <header className="topbar no-print">
      <a className="brand" href="#top" aria-label="Marginly home"><span className="brand-mark">M</span><span>Marginly</span></a>
      <div className="topbar-center"><span className="eyebrow">Quote workspace</span><span className="save-state"><span className="save-dot" />{savedAt ? `Saved locally at ${savedAt}` : "Saved locally"}</span></div>
      <div className="top-actions"><button className="button ghost" onClick={exportBackup}>Export backup</button><button className="button primary" onClick={() => window.print()}>Print / Save PDF</button></div>
    </header>

    <section className="intro no-print" id="top"><div><p className="kicker">Pricing clarity for independent work</p><h1>Price the work.<br />Protect the margin.</h1></div><p className="intro-copy">Build client-ready quotes, compare pricing models, and keep every draft private on this device.</p></section>

    <section className="library no-print" aria-label="Quote library">
      <div className="library-copy"><span>Your quote library</span><strong>{quotes.length} local {quotes.length === 1 ? "draft" : "drafts"}</strong></div>
      <div className="quote-tabs">{quotes.map((quote) => <button className={quote.id === draft.id ? "active" : ""} key={quote.id} onClick={() => setActiveId(quote.id)}><strong>{quote.quoteNumber}</strong><span>{quote.projectName || "Untitled project"}</span></button>)}</div>
      <div className="library-actions"><button className="mini-button primary-mini" onClick={() => addQuote()}>+ New</button><button className="mini-button" onClick={duplicateQuote}>Duplicate</button><button className="mini-button" onClick={deleteQuote} disabled={quotes.length === 1}>Delete</button><button className="mini-button" onClick={() => importRef.current?.click()}>Import</button><input ref={importRef} hidden type="file" accept="application/json" onChange={importBackup} /></div>
    </section>

    <div className="workspace">
      <section className="editor no-print" aria-label="Quote editor">
        <SectionHeading step="01" title="Quote details" note="Identity and client essentials" />
        <div className="field-grid">
          <TextField label="Business name" value={draft.businessName} onChange={(value) => updateDraft("businessName", value)} />
          <TextField label="Business contact" value={draft.businessContact} onChange={(value) => updateDraft("businessContact", value)} />
          <TextField wide label="Project name" value={draft.projectName} onChange={(value) => updateDraft("projectName", value)} />
          <TextField label="Client" value={draft.clientName} onChange={(value) => updateDraft("clientName", value)} />
          <TextField label="Client contact" value={draft.clientContact} onChange={(value) => updateDraft("clientContact", value)} />
          <TextField label="Quote number" value={draft.quoteNumber} onChange={(value) => updateDraft("quoteNumber", value)} />
          <label className="field"><span>Valid until</span><input type="date" value={draft.validUntil} onChange={(event) => updateDraft("validUntil", event.target.value)} /></label>
          <label className="field"><span>Currency</span><select value={draft.currency} onChange={(event) => updateDraft("currency", event.target.value)}>{["USD","HKD","EUR","GBP","CAD","AUD"].map((code) => <option key={code}>{code}</option>)}</select></label>
        </div>

        <div className="services-heading"><SectionHeading step="02" title="Services & pricing" note="Costs and hours stay private" /></div>
        <label className="template-picker"><span>Load a starting template</span><select defaultValue="" onChange={(event) => { if (event.target.value) applyTemplate(event.target.value); event.target.value = ""; }}><option value="" disabled>Select template…</option><option value="developer">Web developer</option><option value="designer">Brand designer</option><option value="consultant">Consultant</option><option value="photographer">Photographer</option></select></label>
        <div className="items-labels" aria-hidden="true"><span>Service</span><span>Mode</span><span>Qty</span><span>Est. hours</span><span>Price</span><span>Cost/h</span><span /></div>
        <div className="items">{draft.items.map((item, index) => <div className="item-row" key={item.id}>
          <ItemField label="Service" ariaLabel={`Service ${index + 1} name`} value={item.name} onChange={(value) => updateItem(item.id, "name", value)} />
          <label className="mobile-label"><span>Mode</span><select aria-label={`${item.name} pricing mode`} value={item.mode} onChange={(event) => updateItem(item.id, "mode", event.target.value)}><option value="hourly">Hourly</option><option value="fixed">Fixed fee</option><option value="package">Package</option><option value="retainer">Retainer</option></select></label>
          <ItemField label="Qty" ariaLabel={`${item.name} quantity`} type="number" value={item.quantity} onChange={(value) => updateItem(item.id, "quantity", Number(value))} />
          <ItemField label="Est. hours" ariaLabel={`${item.name} estimated hours`} type="number" value={item.estimatedHours} onChange={(value) => updateItem(item.id, "estimatedHours", Number(value))} />
          <ItemField money label="Price" ariaLabel={`${item.name} price`} type="number" value={item.rate} currency={draft.currency} onChange={(value) => updateItem(item.id, "rate", Number(value))} />
          <ItemField money muted label="Cost/h" ariaLabel={`${item.name} cost rate`} type="number" value={item.costRate} currency={draft.currency} onChange={(value) => updateItem(item.id, "costRate", Number(value))} />
          <button className="remove-item" aria-label={`Remove ${item.name}`} onClick={() => updateDraft("items", draft.items.filter((entry) => entry.id !== item.id))} disabled={draft.items.length === 1}>×</button>
        </div>)}</div>
        <button className="add-item" onClick={() => updateDraft("items", [...draft.items, createItem()])}><span>+</span>Add another service</button>

        <div className="pricing-heading"><SectionHeading step="03" title="Pricing controls" note="Test the deal before you send it" /></div>
        <div className="controls-grid"><NumberField label="Target hourly rate" suffix={draft.currency} value={draft.targetRate} onChange={(value) => updateDraft("targetRate", value)} /><NumberField label="Risk buffer" suffix="%" value={draft.riskPercent} onChange={(value) => updateDraft("riskPercent", value)} /><NumberField label="Discount" suffix="%" value={draft.discountPercent} onChange={(value) => updateDraft("discountPercent", value)} /><NumberField label="Tax" suffix="%" value={draft.taxPercent} onChange={(value) => updateDraft("taxPercent", value)} /><NumberField label="Deposit due" suffix="%" value={draft.depositPercent} onChange={(value) => updateDraft("depositPercent", value)} /></div>
        <label className="field terms-field"><span>Scope & payment terms</span><textarea value={draft.terms} onChange={(event) => updateDraft("terms", event.target.value)} /></label>
      </section>

      <aside className="quote-panel" aria-label="Quote summary">
        <div className="quote-paper">
          <div className="quote-head"><div><span className="quote-label">Quotation</span><strong>{draft.quoteNumber || "Draft quote"}</strong></div><div className="business-identity"><strong>{draft.businessName || "Your Studio"}</strong><span>{draft.businessContact}</span></div></div>
          <div className="quote-title"><p>Prepared for</p><h2>{draft.clientName || "Your client"}</h2><h3>{draft.projectName || "Untitled project"}</h3>{draft.clientContact && <span>{draft.clientContact} · </span>}<span>Valid until {formatDate(draft.validUntil)}</span></div>
          <div className="summary-items">{draft.items.map((item) => <div key={item.id}><span>{item.name || "Unnamed service"}<small>{pricingDescription(item, (value: number) => currency.format(value))}</small></span><strong>{currency.format(lineRevenue(item))}</strong></div>)}</div>
          <div className="quote-math"><SummaryRow label="Services" value={currency.format(totals.serviceTotal)} /><SummaryRow label={`Risk buffer (${draft.riskPercent}%)`} value={currency.format(totals.riskBuffer)} />{draft.discountPercent > 0 && <SummaryRow label={`Discount (${draft.discountPercent}%)`} value={`−${currency.format(totals.discount)}`} />}{draft.taxPercent > 0 && <SummaryRow label={`Tax (${draft.taxPercent}%)`} value={currency.format(totals.tax)} />}<div className="grand-total"><span>Total</span><strong>{currency.format(totals.total)}</strong></div><div className="deposit-row"><span>{draft.depositPercent}% deposit to begin</span><strong>{currency.format(totals.deposit)}</strong></div></div>
          <div className="quote-terms"><strong>Scope & terms</strong><p>{draft.terms || "Add your project terms in the editor."}</p></div>
        </div>
        <div className="profit-card no-print"><div className="profit-head"><div><span>Private profitability check</span><strong>{currency.format(totals.profit)} projected profit</strong></div><span className={`status ${marginStatus.tone}`}>{marginStatus.label}</span></div><div className="margin-track" aria-label={`Gross margin ${totals.margin.toFixed(0)} percent`}><span style={{ width: `${Math.max(0, Math.min(100, totals.margin))}%` }} /></div><div className="metrics"><Metric label="Gross margin" value={`${totals.margin.toFixed(0)}%`} /><Metric label="Effective rate" value={`${currency.format(totals.effectiveRate)}/h`} /><Metric label="Internal cost" value={currency.format(totals.internalCost)} /></div>{totals.effectiveRate < draft.targetRate ? <p className="pricing-warning">Your effective rate is {currency.format(draft.targetRate - totals.effectiveRate)} below your target.</p> : <p className="pricing-positive">The effective rate clears your {currency.format(draft.targetRate)} target by {currency.format(totals.effectiveRate - draft.targetRate)} per hour.</p>}</div>
      </aside>
    </div>
    <footer className="footer no-print"><span>Marginly v0.2</span><p>No sign-up. No cloud. Your pricing stays on this device.</p></footer>
  </main>;
}

function SectionHeading({ step, title, note }: { step: string; title: string; note: string }) { return <div className="section-heading"><div><span className="step">{step}</span><h2>{title}</h2></div><span className="section-note">{note}</span></div>; }
function TextField({ label, value, onChange, wide = false }: { label: string; value: string; onChange: (value: string) => void; wide?: boolean }) { return <label className={`field ${wide ? "field-wide" : ""}`}><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function ItemField({ label, ariaLabel, value, onChange, type = "text", money = false, muted = false, currency = "" }: { label: string; ariaLabel: string; value: string | number; onChange: (value: string) => void; type?: string; money?: boolean; muted?: boolean; currency?: string }) { return <label className={`mobile-label ${money ? "money-field" : ""} ${muted ? "muted-input" : ""}`}><span>{label}</span>{money && <b>{currency}</b>}<input aria-label={ariaLabel} type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.5" : undefined} value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function NumberField({ label, suffix, value, onChange }: { label: string; suffix: string; value: number; onChange: (value: number) => void }) { return <label className="control-field"><span>{label}</span><div><input type="number" min="0" value={value} onChange={(event) => onChange(Number(event.target.value))} /><b>{suffix}</b></div></label>; }
function SummaryRow({ label, value }: { label: string; value: string }) { return <div className="summary-row"><span>{label}</span><strong>{value}</strong></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function formatDate(value: string) { if (!value) return "not set"; return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`)); }
