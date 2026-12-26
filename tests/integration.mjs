import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const dir = resolve("dist");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
let child;
try {
  const sw =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const key = randomBytes(32).toString("hex");
  const origin = "chrome-extension://" + new URL(sw.url()).hostname;
  child = spawn("python", ["-m", "server.app"], {
    env: { ...process.env, COMPRESIX_KEY: key, COMPRESIX_ORIGIN: origin },
  });
  child.stderr.pipe(process.stderr);
  await sw.evaluate(
    (key) =>
      chrome.storage.local.set({
        config: { key, mode: "Advanced", budget: 4000, sites: ["chatgpt.com"] },
      }),
    key,
  );
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const page = await ctx.newPage();
  await page.goto(origin + "/index.html");
  const r = await page.evaluate(() =>
    chrome.runtime.sendMessage({
      op: "run",
      inspect: true,
      text: "I would like you to create an application",
    }),
  );
  assert.equal(r.mode, "Advanced", JSON.stringify(r));
  assert.equal(r.text, "Create an application");
  console.log("Local extension to FastAPI passed", r.method);
} finally {
  child?.kill();
  await ctx.close();
}
