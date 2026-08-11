import assert from "node:assert/strict";
import test from "node:test";
import { calculateQuote, lineRevenue } from "../lib/pricing.mjs";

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
