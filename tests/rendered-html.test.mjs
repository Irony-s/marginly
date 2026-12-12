import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the Marginly product shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Marginly/);
  assert.match(html, /Price the work/);
  assert.match(html, /Protect the margin/);
  assert.match(html, /Northstar Studio/);
  assert.match(html, /Private profitability check/);
  assert.match(html, /Saved client/);
  assert.match(html, /Import templates/);
  assert.match(html, /Restore backup/);
  assert.doesNotMatch(html, /1 Sep 2026/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

test("keeps the product local-first, portable, and printable", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(source, /window\.localStorage\.setItem/);
  assert.match(source, /window\.print\(\)/);
  assert.match(source, /Export backup/);
  assert.match(source, /application\/json/);
  assert.match(source, /clients, activeId/);
  assert.match(source, /Save & use in quote/);
  assert.match(source, /Client database/);
  assert.match(source, /defaultValidUntil/);
  assert.doesNotMatch(source, /2026-09-01/);
  assert.doesNotMatch(source, /fetch\(|api[_-]?key|access[_-]?token/i);
});
