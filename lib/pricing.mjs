const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const percent = (value) => Math.min(100, number(value));

export function lineRevenue(item) {
  return item.mode === "hourly"
    ? number(item.estimatedHours) * number(item.rate)
    : number(item.quantity) * number(item.rate);
}

export function pricingDescription(item, money) {
  if (item.mode === "hourly") return `${number(item.estimatedHours)} hours × ${money(item.rate)}/h`;
  const labels = { fixed: "fixed fee", package: "package", retainer: "month retainer" };
  return `${number(item.quantity)} × ${labels[item.mode] ?? "service"}`;
}

export function calculateQuote(items, settings) {
  const serviceTotal = items.reduce((sum, item) => sum + lineRevenue(item), 0);
  const internalCost = items.reduce(
    (sum, item) => sum + number(item.estimatedHours) * number(item.costRate),
    0,
  );
  const hours = items.reduce((sum, item) => sum + number(item.estimatedHours), 0);
  const riskBuffer = serviceTotal * (percent(settings.riskPercent) / 100);
  const discount = (serviceTotal + riskBuffer) * (percent(settings.discountPercent) / 100);
  const subtotal = serviceTotal + riskBuffer - discount;
  const tax = subtotal * (percent(settings.taxPercent) / 100);
  const total = subtotal + tax;
  const profit = subtotal - internalCost;

  return {
    serviceTotal,
    internalCost,
    hours,
    riskBuffer,
    discount,
    subtotal,
    tax,
    total,
    profit,
    margin: subtotal > 0 ? (profit / subtotal) * 100 : 0,
    effectiveRate: hours > 0 ? subtotal / hours : 0,
    deposit: total * (percent(settings.depositPercent) / 100),
  };
}

export function defaultValidUntil(referenceDate = new Date(), days = 14) {
  const base = referenceDate instanceof Date ? new Date(referenceDate.getTime()) : new Date(referenceDate);
  const safeDate = Number.isNaN(base.getTime()) ? new Date() : base;
  const offsetDays = Number.isFinite(Number(days)) ? Math.trunc(Number(days)) : 14;
  safeDate.setUTCDate(safeDate.getUTCDate() + offsetDays);
  return safeDate.toISOString().slice(0, 10);
}

export function defaultQuoteNumber(sequence = 1, referenceDate = new Date()) {
  const base = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const safeDate = Number.isNaN(base.getTime()) ? new Date() : base;
  const seq = Math.max(1, Math.trunc(number(sequence) || 1));
  return `Q-${safeDate.getUTCFullYear()}-${String(seq).padStart(3, "0")}`;
}

/**
 * @template {{ id: string; clientId?: string }} TQuote
 * @template {{ id: string; name?: string }} TClient
 * @param {{
 *   existingQuotes?: TQuote[];
 *   existingClients?: TClient[];
 *   incomingQuotes?: TQuote[];
 *   incomingClients?: TClient[];
 *   mode?: "append" | "replace";
 *   makeId?: () => string;
 * }} options
 * @returns {{ quotes: TQuote[]; clients: TClient[]; activeId: string }}
 */
export function mergeWorkspaceData({
  existingQuotes = [],
  existingClients = [],
  incomingQuotes = [],
  incomingClients = [],
  mode = "replace",
  makeId = () => crypto.randomUUID(),
}) {
  if (mode !== "append") {
    return {
      quotes: incomingQuotes,
      clients: incomingClients,
      activeId: incomingQuotes[0]?.id ?? "",
    };
  }

  const clientsById = new Map(existingClients.map((client) => [client.id, client]));
  const clientsByName = new Map();
  for (const client of existingClients) {
    const key = String(client.name || "").trim().toLowerCase();
    if (key) clientsByName.set(key, client);
  }

  const mergedClients = [...existingClients];
  const clientIdRemap = new Map();
  for (const client of incomingClients) {
    const key = String(client.name || "").trim().toLowerCase();
    const match = clientsById.get(client.id) || (key ? clientsByName.get(key) : undefined);
    if (match) {
      clientIdRemap.set(client.id, match.id);
    } else {
      mergedClients.push(client);
      clientsById.set(client.id, client);
      if (key) clientsByName.set(key, client);
    }
  }

  const usedQuoteIds = new Set(existingQuotes.map((quote) => quote.id));
  const appendedQuotes = incomingQuotes.map((quote) => {
    const nextId = usedQuoteIds.has(quote.id) ? makeId() : quote.id;
    usedQuoteIds.add(nextId);
    const nextClientId = quote.clientId && clientIdRemap.has(quote.clientId)
      ? clientIdRemap.get(quote.clientId)
      : quote.clientId;
    return { ...quote, id: nextId, clientId: nextClientId };
  });

  return {
    quotes: [...existingQuotes, ...appendedQuotes],
    clients: mergedClients,
    activeId: appendedQuotes[0]?.id ?? existingQuotes[0]?.id ?? "",
  };
}
