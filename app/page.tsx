"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  calculateQuote,
  defaultQuoteNumber,
  defaultValidUntil,
  lineRevenue,
  mergeWorkspaceData,
  pricingDescription,
} from "../lib/pricing.mjs";

type PricingMode = "hourly" | "fixed" | "package" | "retainer";
type LineItem = { id: string; name: string; mode: PricingMode; quantity: number; estimatedHours: number; rate: number; costRate: number };
type ClientRecord = {
  id: string; name: string; contactName: string; email: string; phone: string;
  address: string; notes: string; createdAt: string; updatedAt: string;
};
type QuoteDraft = {
  id: string; createdAt: string; updatedAt: string; businessName: string; businessContact: string;
  clientId: string; clientName: string; clientContact: string; projectName: string; quoteNumber: string; validUntil: string;
  currency: string; targetRate: number; riskPercent: number; discountPercent: number;
  taxPercent: number; depositPercent: number; items: LineItem[]; terms: string;
};

const STORAGE_KEY = "marginly-quotes-v2";
const LEGACY_KEY = "marginly-quote-draft-v1";
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

const initialClient: ClientRecord = {
  id: "demo-client", name: "Northstar Studio", contactName: "Project lead", email: "", phone: "",
  address: "", notes: "", createdAt: "2026-08-11T00:00:00.000Z", updatedAt: "2026-08-11T00:00:00.000Z",
};

const emptyClient = (): ClientRecord => {
  const timestamp = now();
  return { id: id(), name: "", contactName: "", email: "", phone: "", address: "", notes: "", createdAt: timestamp, updatedAt: timestamp };
};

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
  businessName: "Your Studio", businessContact: "hello@yourstudio.example", clientId: initialClient.id, clientName: "Northstar Studio",
  clientContact: "Project lead", projectName: "Marketing website redesign", quoteNumber: defaultQuoteNumber(1),
  validUntil: defaultValidUntil(), currency: "USD", targetRate: 85, riskPercent: 12, discountPercent: 0,
  taxPercent: 0, depositPercent: 40,
  items: templateItems.developer.map((item, index) => ({ ...item, id: `demo-item-${index + 1}` })),
  terms: "Includes two revision rounds. Additional work is billed at the agreed hourly rate. The project begins after the deposit is received.",
};

function freshQuote(sequence = 1, template = "developer"): QuoteDraft {
  const timestamp = now();
  return {
    id: id(), createdAt: timestamp, updatedAt: timestamp, businessName: "Your Studio", businessContact: "hello@yourstudio.example",
    clientId: initialClient.id, clientName: "Northstar Studio", clientContact: "Project lead", projectName: "Marketing website redesign",
    quoteNumber: defaultQuoteNumber(sequence), validUntil: defaultValidUntil(),
    currency: "USD", targetRate: 85, riskPercent: 12, discountPercent: 0, taxPercent: 0, depositPercent: 40,
    items: templateItems[template].map((item) => ({ ...item, id: id() })),
    terms: "Includes two revision rounds. Additional work is billed at the agreed hourly rate. The project begins after the deposit is received.",
  };
}

function normalizeQuote(value: Partial<QuoteDraft>, sequence: number): QuoteDraft {
  const base = freshQuote(sequence);
  return {
    ...base, ...value, id: typeof value.id === "string" ? value.id : id(),
    clientId: typeof value.clientId === "string" ? value.clientId : "",
    validUntil: typeof value.validUntil === "string" && value.validUntil.trim() ? value.validUntil : base.validUntil,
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

function normalizeClient(value: Partial<ClientRecord>): ClientRecord {
  const base = emptyClient();
  return {
    ...base, ...value, id: typeof value.id === "string" ? value.id : id(),
    name: String(value.name || "Untitled client"), contactName: String(value.contactName || ""),
    email: String(value.email || ""), phone: String(value.phone || ""), address: String(value.address || ""), notes: String(value.notes || ""),
  };
}

function clientsFromQuotes(quotes: QuoteDraft[]): ClientRecord[] {
  const seen = new Set<string>();
  return quotes.reduce<ClientRecord[]>((records, quote) => {
    const key = quote.clientName.trim().toLowerCase();
    if (!key || seen.has(key)) return records;
    seen.add(key);
    const client = normalizeClient({ id: quote.clientId || id(), name: quote.clientName, contactName: quote.clientContact });
    quote.clientId = client.id;
    records.push(client);
    return records;
  }, []);
}

function clientContact(client: ClientRecord) {
  return [client.contactName, client.email, client.phone].filter(Boolean).join(" · ");
}

function createItem(): LineItem {
  return { id: id(), name: "New service", mode: "fixed", quantity: 1, estimatedHours: 4, rate: 500, costRate: 45 };
}

export default function Home() {
  const [quotes, setQuotes] = useState<QuoteDraft[]>([initialQuote]);
  const [clients, setClients] = useState<ClientRecord[]>([initialClient]);
  const [activeId, setActiveId] = useState(initialQuote.id);
  const [savedAt, setSavedAt] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);
  const [isClientsOpen, setIsClientsOpen] = useState(false);
  const [clientDraft, setClientDraft] = useState<ClientRecord>(() => emptyClient());
  const importRef = useRef<HTMLInputElement>(null);
  const importModeRef = useRef<"append" | "replace">("replace");
  const draft = quotes.find((quote) => quote.id === activeId) ?? quotes[0];

  useEffect(() => {
    let restoredQuotes = [initialQuote];
    let restoredClients = [initialClient];
    let restoredId = initialQuote.id;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { quotes?: QuoteDraft[]; clients?: ClientRecord[]; activeId?: string };
        const restored = (parsed.quotes ?? []).map((quote, index) => normalizeQuote(quote, index + 1));
        if (restored.length) {
          restoredQuotes = restored; restoredId = parsed.activeId || restored[0].id;
          restoredClients = Array.isArray(parsed.clients) && parsed.clients.length ? parsed.clients.map(normalizeClient) : clientsFromQuotes(restoredQuotes);
        }
      } else {
        const legacy = window.localStorage.getItem(LEGACY_KEY);
        const initial = legacy ? migrateLegacy(JSON.parse(legacy)) : initialQuote;
        restoredQuotes = [initial]; restoredId = initial.id;
        if (legacy) restoredClients = clientsFromQuotes(restoredQuotes);
      }
    } catch { window.localStorage.removeItem(STORAGE_KEY); }
    queueMicrotask(() => {
      setQuotes(restoredQuotes); setClients(restoredClients); setActiveId(restoredId); setIsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!isLoaded || !quotes.length) return;
    const timeout = window.setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ quotes, clients, activeId }));
      setSavedAt(new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date()));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [quotes, clients, activeId, isLoaded]);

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
  const applyClient = (client: ClientRecord) => {
    setQuotes((current) => current.map((quote) => quote.id === draft.id ? {
      ...quote, clientId: client.id, clientName: client.name, clientContact: clientContact(client), updatedAt: now(),
    } : quote));
    setIsClientsOpen(false);
  };
  const editClient = (client?: ClientRecord) => {
    setClientDraft(client ? { ...client } : emptyClient());
    setIsClientsOpen(true);
  };
  const saveClient = () => {
    const name = clientDraft.name.trim();
    if (!name) { window.alert("Add a client or company name first."); return; }
    const saved = { ...clientDraft, name, updatedAt: now() };
    const exists = clients.some((client) => client.id === saved.id);
    setClients((current) => exists ? current.map((client) => client.id === saved.id ? saved : client) : [...current, saved]);
    setQuotes((current) => current.map((quote) => quote.clientId === saved.id ? {
      ...quote, clientName: saved.name, clientContact: clientContact(saved), updatedAt: now(),
    } : quote));
    applyClient(saved);
  };
  const deleteClient = (client: ClientRecord) => {
    if (!window.confirm(`Delete ${client.name} from your client database? Existing quotes will keep their client details.`)) return;
    setClients((current) => current.filter((entry) => entry.id !== client.id));
    setQuotes((current) => current.map((quote) => quote.clientId === client.id ? { ...quote, clientId: "" } : quote));
    if (clientDraft.id === client.id) setClientDraft(emptyClient());
  };
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ version: 3, exportedAt: now(), quotes, clients }, null, 2)], { type: "application/json" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob);
    link.download = `marginly-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href);
  };
  const triggerImport = (mode: "append" | "replace") => {
    importModeRef.current = mode;
    importRef.current?.click();
  };
  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { quotes?: QuoteDraft[]; clients?: ClientRecord[] };
      if (!Array.isArray(parsed.quotes) || !parsed.quotes.length) throw new Error("Invalid backup");
      const mode = importModeRef.current;
      const offset = mode === "append" ? quotes.length : 0;
      const incomingQuotes = parsed.quotes.map((quote, index) => normalizeQuote(quote, offset + index + 1));
      const incomingClients = Array.isArray(parsed.clients) && parsed.clients.length
        ? parsed.clients.map(normalizeClient)
        : clientsFromQuotes(incomingQuotes);
      const merged = mergeWorkspaceData({
        existingQuotes: quotes, existingClients: clients,
        incomingQuotes, incomingClients, mode, makeId: id,
      });
      setQuotes(merged.quotes); setClients(merged.clients); setActiveId(merged.activeId);
    } catch { window.alert("This file is not a valid Marginly backup or template pack."); }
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
      <div className="library-actions"><button className="mini-button primary-mini" onClick={() => addQuote()}>+ New</button><button className="mini-button" onClick={() => editClient()}>Clients ({clients.length})</button><button className="mini-button" onClick={duplicateQuote}>Duplicate</button><button className="mini-button" onClick={deleteQuote} disabled={quotes.length === 1}>Delete</button><button className="mini-button" onClick={() => triggerImport("append")}>Import templates</button><button className="mini-button" onClick={() => triggerImport("replace")}>Restore backup</button><input ref={importRef} hidden type="file" accept="application/json" onChange={importBackup} /></div>
      <p className="library-tip">Tip: Use Import templates to append JSON template packs without replacing existing drafts.</p>
    </section>

    {isClientsOpen && <div className="client-overlay no-print" role="dialog" aria-modal="true" aria-labelledby="client-database-title">
      <div className="client-modal">
        <div className="client-modal-head"><div><span className="kicker">Local contacts</span><h2 id="client-database-title">Client database</h2><p>Save client details once, then reuse them across quotes.</p></div><button className="close-modal" aria-label="Close client database" onClick={() => setIsClientsOpen(false)}>×</button></div>
        <div className="client-manager">
          <div className="client-list"><button className="new-client-card" onClick={() => setClientDraft(emptyClient())}>+ Add a new client</button>{clients.length ? clients.map((client) => <article className={client.id === clientDraft.id ? "client-card active" : "client-card"} key={client.id}><button className="client-card-main" onClick={() => setClientDraft({ ...client })}><strong>{client.name}</strong><span>{clientContact(client) || "No contact details yet"}</span></button><div><button onClick={() => applyClient(client)}>Use</button><button onClick={() => setClientDraft({ ...client })}>Edit</button><button className="danger-link" onClick={() => deleteClient(client)}>Delete</button></div></article>) : <p className="empty-clients">No clients saved yet.</p>}</div>
          <div className="client-form"><h3>{clients.some((client) => client.id === clientDraft.id) ? "Edit client" : "New client"}</h3><div className="client-form-grid"><TextField wide label="Client or company name" value={clientDraft.name} onChange={(value) => setClientDraft((current) => ({ ...current, name: value }))} /><TextField label="Contact name" value={clientDraft.contactName} onChange={(value) => setClientDraft((current) => ({ ...current, contactName: value }))} /><TextField label="Email" type="email" value={clientDraft.email} onChange={(value) => setClientDraft((current) => ({ ...current, email: value }))} /><TextField label="Phone" type="tel" value={clientDraft.phone} onChange={(value) => setClientDraft((current) => ({ ...current, phone: value }))} /><TextField label="Address" value={clientDraft.address} onChange={(value) => setClientDraft((current) => ({ ...current, address: value }))} /></div><label className="field"><span>Private notes</span><textarea value={clientDraft.notes} onChange={(event) => setClientDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Preferences, billing details, or helpful context…" /></label><button className="button primary save-client" onClick={saveClient}>Save & use in quote</button></div>
        </div>
      </div>
    </div>}

    <div className="workspace">
      <section className="editor no-print" aria-label="Quote editor">
        <SectionHeading step="01" title="Quote details" note="Identity and client essentials" />
        <div className="field-grid">
          <TextField label="Business name" value={draft.businessName} onChange={(value) => updateDraft("businessName", value)} />
          <TextField label="Business contact" value={draft.businessContact} onChange={(value) => updateDraft("businessContact", value)} />
          <TextField wide label="Project name" value={draft.projectName} onChange={(value) => updateDraft("projectName", value)} />
          <label className="field field-wide client-picker"><span>Saved client</span><div><select value={draft.clientId} onChange={(event) => { const client = clients.find((entry) => entry.id === event.target.value); if (client) applyClient(client); else updateDraft("clientId", ""); }}><option value="">Custom client details</option>{clients.map((client) => <option value={client.id} key={client.id}>{client.name}</option>)}</select><button className="button ghost" onClick={() => editClient(clients.find((client) => client.id === draft.clientId))}>{draft.clientId ? "Edit client" : "+ Add client"}</button></div></label>
          <TextField label="Client" value={draft.clientName} onChange={(value) => { updateDraft("clientName", value); updateDraft("clientId", ""); }} />
          <TextField label="Client contact" value={draft.clientContact} onChange={(value) => { updateDraft("clientContact", value); updateDraft("clientId", ""); }} />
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
    <footer className="footer no-print"><span>Marginly v0.3</span><p>No sign-up. No cloud. Your pricing and clients stay on this device.</p></footer>
  </main>;
}

function SectionHeading({ step, title, note }: { step: string; title: string; note: string }) { return <div className="section-heading"><div><span className="step">{step}</span><h2>{title}</h2></div><span className="section-note">{note}</span></div>; }
function TextField({ label, value, onChange, wide = false, type = "text" }: { label: string; value: string; onChange: (value: string) => void; wide?: boolean; type?: string }) { return <label className={`field ${wide ? "field-wide" : ""}`}><span>{label}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function ItemField({ label, ariaLabel, value, onChange, type = "text", money = false, muted = false, currency = "" }: { label: string; ariaLabel: string; value: string | number; onChange: (value: string) => void; type?: string; money?: boolean; muted?: boolean; currency?: string }) { return <label className={`mobile-label ${money ? "money-field" : ""} ${muted ? "muted-input" : ""}`}><span>{label}</span>{money && <b>{currency}</b>}<input aria-label={ariaLabel} type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.5" : undefined} value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function NumberField({ label, suffix, value, onChange }: { label: string; suffix: string; value: number; onChange: (value: number) => void }) { return <label className="control-field"><span>{label}</span><div><input type="number" min="0" value={value} onChange={(event) => onChange(Number(event.target.value))} /><b>{suffix}</b></div></label>; }
function SummaryRow({ label, value }: { label: string; value: string }) { return <div className="summary-row"><span>{label}</span><strong>{value}</strong></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function formatDate(value: string) { if (!value) return "not set"; return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`)); }
