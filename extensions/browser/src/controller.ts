import { adapters, type Field } from "./adapters";
export function mount(
  request: (op: string, data?: Record<string, unknown>) => Promise<any>,
  onRefresh: (callback: () => void) => void,
  settings?: () => void,
) {
  const a = adapters[location.hostname];
  if (!a || window.top !== window) return;
  let active = false,
    skip = false,
    busy = false,
    replaying = false,
    composing = false,
    revision = 0,
    budget = 500,
    review = false;
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>:host{position:fixed;z-index:2147483646;display:flex;gap:3px;font:12px system-ui}button{background:#153735;color:white;border:0;border-radius:7px;padding:6px;cursor:pointer}button:hover{background:#22655b}dialog{border:none;border-radius:16px;max-width:min(600px,80vw);font:14px system-ui;color:#132f32;background:white}pre{white-space:pre-wrap;overflow:auto;max-height:28vh;background:#eef6f5;padding:12px}dialog::backdrop{background:#00152299}</style><button>Compresix</button><button>Preview</button><button>Skip once</button><dialog><h2>Original</h2><pre></pre><h2>Optimized</h2><pre></pre><p></p><button>Undo / Close</button><button>Send optimized</button></dialog>`;
  const [toggle, preview, bypass, undo, send] = root.querySelectorAll("button");
  if (settings) {
    const button = document.createElement("button");
    button.textContent = "Settings";
    button.onclick = settings;
    root.insertBefore(button, root.querySelector("dialog"));
  }
  const dialog = root.querySelector("dialog")!;
  async function refresh() {
    const c = await request("config");
    active = !!c?.active;
    budget = c?.budget ?? 500;
    review = c?.preview;
    toggle.textContent = "Compresix " + (active ? "• On" : "• Off");
  }
  toggle.onclick = async () => {
    await request("toggle");
    await refresh();
  };
  bypass.onclick = () => {
    skip = !skip;
    bypass.textContent = skip ? "Skipping next" : "Skip once";
  };
  preview.onclick = () => {
    const f = a.field();
    if (f && a.ready(f) && !busy && a.read(f).length <= 16000)
      void run(f, true);
  };
  undo.onclick = () => dialog.close();
  function position() {
    const f = a.field();
    if (!f) {
      if (dialog.open) dialog.close();
      host.remove();
      return;
    }
    if (!host.isConnected) document.body.append(host);
    const box = f.getBoundingClientRect();
    host.style.left =
      Math.max(0, Math.min(innerWidth - host.offsetWidth, box.left)) + "px";
    host.style.top = Math.max(0, box.top - host.offsetHeight - 6) + "px";
  }
  void refresh();
  onRefresh(() => {
    revision++;
    void refresh();
  });
  setInterval(position, 600);
  for (const event of ["input", "popstate", "hashchange", "pagehide"])
    window.addEventListener(event, () => revision++, true);
  window.addEventListener(
    "compositionstart",
    () => {
      composing = true;
      revision++;
    },
    true,
  );
  window.addEventListener("compositionend", () => (composing = false), true);
  async function run(f: Field, inspect: boolean) {
    busy = true;
    const text = a.read(f),
      url = location.href,
      b = a.send()!;
    let version = revision;
    const current = () =>
      version === revision &&
      url === location.href &&
      a.field() === f &&
      b === a.send() &&
      a.ready(f) &&
      !composing;
    try {
      const r = await Promise.race([
        request("run", { text, inspect }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), budget)),
      ]);
      if (!current() || a.read(f) !== text) return;
      if (inspect) {
        const [before, after] = root.querySelectorAll("pre");
        before.textContent = text;
        after.textContent = r?.text ?? text;
        root.querySelector("p")!.textContent = r
          ? r.original -
            r.tokens +
            " visible tokens saved · " +
            (r.exact ? "o200k" : "estimate") +
            " · " +
            (r.fallback || r.method)
          : "Optimization unavailable";
        send.disabled = !r;
        dialog.returnValue = "";
        send.onclick = () => dialog.close("send");
        dialog.showModal();
        await new Promise((resolve) => (dialog.onclose = resolve));
        if (dialog.returnValue !== "send" || !current() || a.read(f) !== text)
          return;
      }
      const out = r?.text ?? text;
      if (out !== text) {
        if (!a.write(f, out)) {
          if (f.isConnected && a.read(f) !== text) a.write(f, text);
          return;
        }
        version = revision;
        await new Promise((resolve) => setTimeout(resolve, 32));
        if (!current() || a.read(f) !== out) {
          if (f.isConnected && a.read(f) === out) a.write(f, text);
          return;
        }
      }
      replaying = true;
      try {
        b.click();
      } finally {
        replaying = false;
      }
      for (let i = 0; i < 20; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        if (location.href !== url || a.field() !== f) {
          if (
            f.isConnected &&
            a.read(f) === out &&
            out !== text &&
            version === revision
          )
            a.write(f, text);
          return;
        }
        if (!a.read(f)) {
          if (r) {
            const { text: _, ...metrics } = r;
            void request("record", metrics);
          }
          return;
        }
        if (a.read(f) !== out || revision !== version) return;
      }
      if (out !== text && a.read(f) === out) a.write(f, text);
    } finally {
      busy = false;
    }
  }
  function intercept(e: MouseEvent | KeyboardEvent) {
    if (replaying || e.defaultPrevented || composing) return;
    const f = a.field();
    if (!f) return;
    if (
      e instanceof KeyboardEvent
        ? !a.enter(e) || !f.contains(e.target as Node)
        : !a.send()?.contains(e.target as Node)
    )
      return;
    if (e instanceof KeyboardEvent && e.repeat && active) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (
      !busy &&
      (!active || !a.ready(f) || !a.read(f).trim() || a.read(f).length > 16000)
    )
      return;
    if (!busy && skip) {
      bypass.click();
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!busy) void run(f, review);
  }
  window.addEventListener("keydown", intercept, true);
  window.addEventListener("click", intercept, true);
}
