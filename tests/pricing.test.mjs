import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateQuote,
  defaultQuoteNumber,
  defaultValidUntil,
  lineRevenue,
  mergeWorkspaceData,
} from "../lib/pricing.mjs";

test("calculates hourly and fixed-fee revenue", () => {
  assert.equal(lineRevenue({ mode: "hourly", estimatedHours: 10, rate: 120 }), 1200);
  assert.equal(lineRevenue({ mode: "fixed", quantity: 2, rate: 900 }), 1800);
});

test("calculates a mixed quote with commercial controls", () => {
  const items = [
    { mode: "hourly", quantity: 1, estimatedHours: 10, rate: 100, costRate: 40 },
    { mode: "package", quantity: 2, estimatedHours: 5, rate: 500, costRate: 30 },
  ];
  const totals = calculateQuote(items, { riskPercent: 10, discountPercent: 10, taxPercent: 5, depositPercent: 40 });

  assert.equal(totals.serviceTotal, 2000);
  assert.equal(totals.internalCost, 550);
  assert.equal(totals.riskBuffer, 200);
  assert.equal(totals.discount, 220);
  assert.equal(totals.subtotal, 1980);
  assert.equal(totals.tax, 99);
  assert.equal(totals.total, 2079);
  assert.equal(totals.deposit, 831.6);
  assert.equal(totals.effectiveRate, 132);
});

test("sanitizes negative and non-finite inputs", () => {
  const totals = calculateQuote(
    [{ mode: "hourly", estimatedHours: -2, rate: Number.NaN, costRate: -1 }],
    { riskPercent: -5, discountPercent: 500, taxPercent: 0, depositPercent: -2 },
  );
  assert.equal(totals.total, 0);
  assert.equal(totals.deposit, 0);
  assert.equal(totals.margin, 0);
});

test("computes dynamic 14-day validUntil dates and quote numbers", () => {
  assert.equal(defaultValidUntil(new Date("2026-12-12T00:00:00.000Z")), "2026-12-26");
  assert.equal(defaultValidUntil(new Date("2026-12-24T00:00:00.000Z")), "2027-01-07");
  assert.equal(defaultValidUntil("2026-02-20T00:00:00.000Z", 14), "2026-03-06");
  assert.match(defaultValidUntil(), /^\d{4}-\d{2}-\d{2}$/);
  assert.notEqual(defaultValidUntil(), "2026-09-01");

  assert.equal(defaultQuoteNumber(1, new Date("2026-12-12T00:00:00.000Z")), "Q-2026-001");
  assert.equal(defaultQuoteNumber(16, new Date("2027-03-01T00:00:00.000Z")), "Q-2027-016");
});

test("merges template packs non-destructively in append mode and replaces in replace mode", () => {
  const existingQuotes = [{ id: "demo-quote", clientId: "c1", projectName: "Existing quote" }];
  const existingClients = [{ id: "c1", name: "Northstar Studio" }];
  const incomingQuotes = [
    { id: "demo-quote", clientId: "c-dup", projectName: "Template with colliding ID" },
    { id: "tpl-02", clientId: "c2", projectName: "Brand identity sprint" },
  ];
  const incomingClients = [
    { id: "c-dup", name: "northstar studio" },
    { id: "c2", name: "Harbor Labs" },
  ];

  let counter = 0;
  const appended = mergeWorkspaceData({
    existingQuotes,
    existingClients,
    incomingQuotes,
    incomingClients,
    mode: "append",
    makeId: () => `generated-${++counter}`,
  });

  assert.equal(appended.quotes.length, 3);
  assert.equal(appended.quotes[0].projectName, "Existing quote");
  assert.equal(appended.quotes[1].id, "generated-1");
  assert.equal(appended.quotes[1].clientId, "c1");
  assert.equal(appended.quotes[2].id, "tpl-02");
  assert.equal(appended.quotes[2].clientId, "c2");
  assert.equal(appended.clients.length, 2);
  assert.equal(appended.activeId, "generated-1");

  const replaced = mergeWorkspaceData({
    existingQuotes,
    existingClients,
    incomingQuotes,
    incomingClients,
    mode: "replace",
  });

  assert.equal(replaced.quotes.length, 2);
  assert.equal(replaced.clients.length, 2);
  assert.equal(replaced.activeId, "demo-quote");
});
