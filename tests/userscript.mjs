import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  await context.route("https://chatgpt.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<textarea id="prompt-textarea" style="margin-top:100px"></textarea>
    <button data-testid="send-button" onclick="window.sent.push(document.querySelector('textarea').value);document.querySelector('textarea').value=''">Send</button>
    <script>window.sent=[]</script>`,
    }),
  );
  const script = readFileSync("results/compresix.user.js", "utf8");
  await context.addInitScript({
    content: `
    const values = new Map();
    const listeners = new Map();
    window.GM_getValue=(key,fallback)=>values.get(key)??fallback;
    window.GM_setValue=(key,value)=>{values.set(key,value);listeners.get(key)?.()};
    window.GM_addValueChangeListener=(key,fn)=>listeners.set(key,fn);
    window.addEventListener("DOMContentLoaded",()=>{${script}\n});
  `,
  });
  const page = await context.newPage();
  await page.goto("https://chatgpt.com/");
  const field = page.locator("textarea");
  const send = page.getByRole("button", { name: "Send", exact: true });
  const input = "I would like you to create a weekly meal plan for two.";
  await field.fill(input);
  await send.click();
  assert.deepEqual(await page.evaluate(() => window.sent), [input]);
  await page.evaluate(() =>
    window.GM_setValue("config", { sites: ["chatgpt.com"], mode: "Basic" }),
  );
  await field.fill(input);
  await field.press("Enter");
  await page.waitForFunction(() => window.sent.length === 2);
  await page.waitForFunction(() => window.GM_getValue("saved", 0) === 5);
  assert.deepEqual(await page.evaluate(() => window.sent), [
    input,
    "Create a weekly meal plan for two.",
  ]);
  console.log(
    "Userscript Basic workflow passed with a simulated GM API in Chromium",
  );
} finally {
  await browser.close();
}
