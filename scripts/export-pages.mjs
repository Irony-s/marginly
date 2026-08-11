import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const outputDirectory = new URL("../.pages-dist/", import.meta.url);
const clientDirectory = new URL("../dist/client/", import.meta.url);
const workerUrl = new URL("../dist/server/index.js", import.meta.url);

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await cp(clientDirectory, outputDirectory, { recursive: true });

const workerModuleUrl = pathToFileURL(workerUrl.pathname);
workerModuleUrl.searchParams.set("static-export", Date.now().toString());
const { default: worker } = await import(workerModuleUrl.href);

const response = await worker.fetch(
  new Request("https://marginly.pages.dev/", {
    headers: { accept: "text/html" },
  }),
  {
    ASSETS: {
      fetch: async () => new Response("Not found", { status: 404 }),
    },
  },
  {
    waitUntil() {},
    passThroughOnException() {},
  },
);

if (!response.ok) {
  throw new Error(`Static export failed with status ${response.status}.`);
}

await writeFile(new URL("index.html", outputDirectory), await response.text());
await writeFile(new URL("_redirects", outputDirectory), "/* /index.html 200\n");

console.log("Cloudflare Pages output created in .pages-dist.");
