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
