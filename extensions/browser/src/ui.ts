import { defaults, type Config, profiles } from "../../../packages/core/src/config";
import { adapters } from "./adapters";

const el = (id: string) => document.getElementById(id) as HTMLInputElement;
async function init() {
  const full = !!location.hash;
  el("details").hidden = !full;
  el("origin").textContent = "Pair with " + location.origin;
  const all = await chrome.storage.local.get(null);
  const c: Config = { ...defaults, ...(all.config as Partial<Config>) };
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const site = tab?.url ? new URL(tab.url).hostname : "";
  if (site in adapters) el("site").textContent = site;
  for (const p of profiles) el("profile").append(new Option(p, p));
  for (const key of Object.keys(c) as (keyof Config)[]) {
    if (key === "sites") continue;
    const input = el(key);
    if (input.type === "checkbox") input.checked = !!c[key];
    else input.value = String(c[key]);
  }
  for (const name of Object.keys(adapters))
    if (full || site === name) {
      const label = document.createElement("label");
      label.textContent = "Auto · " + name;
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = c.sites.includes(name);
      box.onchange = () => {
        c.sites = box.checked
          ? [...c.sites, name]
          : c.sites.filter((x) => x !== name);
      };
      label.append(box);
      el("sites").append(label);
    }
  el("save").onclick = async () => {
    for (const key of Object.keys(c)) {
      if (key === "sites") continue;
      const input = el(key);
      if (input.type === "number") input.required = true;
      if (!input.reportValidity()) return;
      Object.assign(c, {
        [key]:
          input.type === "checkbox"
            ? input.checked
            : input.type === "number"
              ? input.valueAsNumber
              : input.value,
      });
    }
    await chrome.storage.local.set({ config: c });
    el("save").textContent = "Saved ✓";
    void health();
  };
  async function health() {
    const r = await chrome.runtime
      .sendMessage({ op: "health" })
      .catch(() => null);
    el("status").textContent = r
      ? r.model
        ? "Engine ready"
        : "Rules online"
      : "Engine offline";
  }
  void health();
  const rows = Object.entries(all).filter(([k]) => k.startsWith("report|")) as [
    string,
    number[],
  ][];
  const table = document.querySelector("table")!;
  const add = (cells: (string | number)[]) => {
    const tr = table.insertRow();
    cells.forEach((v) => (tr.insertCell().textContent = String(v)));
  };
  add([
    "Date",
    "Platform",
    "Mode",
    "Method",
    "Sends",
    "Input",
    "Saved",
    "ms",
    "Repairs",
    "Fallbacks",
  ]);
  let total = 0,
    input = 0,
    saved = 0,
    today = 0,
    week = 0,
    optimized = 0,
    time = 0;
  const now = new Date(),
    day = now.toLocaleDateString("sv-SE");
  now.setDate(now.getDate() - 6);
  for (const [k, v] of rows.sort().reverse()) {
    const [, date, host, mode, method] = k.split("|");
    add([date, host, mode, method, ...v]);
    total += v[0];
    input += v[1];
    saved += v[2];
    time += v[3];
    if (method !== "original") optimized += v[0];
    if (day === date) today += v[2];
    if (date >= now.toLocaleDateString("sv-SE")) week += v[2];
  }
  for (const [label, value] of Object.entries({
    "Saved today": today,
    "Last 7 days": week,
    "Total saved": saved,
    Reduction: ((100 * saved) / (input || 1)).toFixed(1) + "%",
    Optimized: optimized,
    "Mean time": Math.round(time / (total || 1)) + " ms",
  })) {
    const card = document.createElement("article"),
      b = document.createElement("b");
    b.textContent = String(value);
    card.append(b, label);
    document.querySelector("main")!.append(card);
  }
  el("reset").onclick = async () => {
    if (confirm("Clear all aggregate reports?")) {
      await chrome.storage.local.remove(rows.map(([k]) => k));
      location.reload();
    }
  };
  el("export").onclick = () => {
    const a = document.createElement("a");
    a.download = "compresix.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(Object.fromEntries(rows))]),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
void init();
