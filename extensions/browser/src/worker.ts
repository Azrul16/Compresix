import { handle } from "./service";
chrome.storage.local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" });
async function api(path: string, key: string, ms: number, body?: object) {
  const r = await fetch("http://127.0.0.1:8765/v1/" + path, {
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(ms),
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error();
  return r.json();
}
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((m, s, reply) => {
  const run = () =>
    handle(m, new URL(s.url!).hostname, chrome.storage.local, api).then(
      reply,
      () => reply(null),
    );
  if (m.op === "record" || m.op === "toggle") queue = queue.then(run);
  else void run();
  return true;
});

chrome.storage.onChanged.addListener(async (changes) => {
  if (!changes.config) return;
  for (const t of await chrome.tabs.query({
    url: [
      "https://chatgpt.com/*",
      "https://claude.ai/*",
      "https://gemini.google.com/*",
      "https://chat.deepseek.com/*",
    ],
  })) {
    if (t.id)
      void chrome.tabs.sendMessage(t.id, { op: "refresh" }).catch(() => {});
  }
});
