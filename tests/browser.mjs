import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = resolve("dist");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
try {
  const sw =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const hosts = [
    "chatgpt.com",
    "gemini.google.com",
    "claude.ai",
    "chat.deepseek.com",
  ];
  await sw.evaluate(
    (sites) => chrome.storage.local.set({ config: { sites, budget: 2000 } }),
    hosts,
  );
  const page = await ctx.newPage();
  page.on("pageerror", console.error);
  await page.goto(
    "chrome-extension://" + new URL(sw.url()).hostname + "/index.html#settings",
  );
  await page.locator("article").first().waitFor({ timeout: 4000 });
  for (const [i, site] of hosts.entries()) {
    const field = [
      '<textarea id="prompt-textarea"></textarea>',
      '<rich-textarea><div contenteditable="true"></div></rich-textarea>',
      '<div class="ProseMirror" contenteditable="true"></div>',
      '<textarea id="chat-input"></textarea>',
    ][i];
    await page.route("https://" + site + "/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<style>body{padding-top:100px}</style>${field}<button class="send-button" aria-label="${i === 2 ? "Send message" : "Send"}" data-testid="send-button">Send</button><script>
window.sent=[];const f=document.querySelector('textarea,div');document.querySelector('button').onclick=()=>{sent.push(f.value??f.innerText);if('value' in f)f.value='';else f.innerText=''}
</script>`,
      }),
    );
    await page.goto("https://" + site + "/");
    await page.waitForTimeout(700);
    const f = page.locator("textarea,[contenteditable]").first();
    const input = "I would like you to create an application";
    await f.fill(input);
    await f.press("Shift+Enter");
    assert.deepEqual(await page.evaluate(() => sent), []);
    await f.fill(input);
    if (i % 2)
      await page.evaluate(() => {
        document.querySelector("button").click();
        document.querySelector("button").click();
      });
    else await f.press("Enter");
    await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => sent), [
      "Create an application",
    ]);
    await f.fill(input);
    await f.evaluate((n) => {
      n.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
      n.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => sent.length), 1);
    await f.evaluate((n) =>
      n.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          isComposing: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    );
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => sent.length), 1);
    if (i === 0) {
      await sw.evaluate(async () => {
        const { config } = await chrome.storage.local.get("config");
        await chrome.storage.local.set({
          config: { ...config, preview: true },
        });
      });
      await page.waitForTimeout(200);
      await f.press("Enter");
      await page.waitForTimeout(200);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
      assert.equal(await f.inputValue(), input);
      assert.equal(await page.evaluate(() => sent.length), 1);
      await sw.evaluate(async () => {
        const { config } = await chrome.storage.local.get("config");
        await chrome.storage.local.set({
          config: { ...config, preview: false },
        });
      });
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        document.querySelector("button").onclick = () => {};
      });
      await f.press("Enter");
      await page.waitForTimeout(2300);
      assert.equal(await f.inputValue(), input);
    }
    console.log(site, "fixture passed");
  }
} finally {
  await ctx.close();
}
