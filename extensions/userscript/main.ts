import { defaults } from "../../packages/core/src/config";
import { adapters } from "../browser/src/adapters";
import { mount } from "../browser/src/controller";
import { handle, type Api } from "../browser/src/service";

declare function GM_getValue<T>(key: string, fallback: T): T;
declare function GM_setValue(key: string, value: unknown): void;
declare function GM_addValueChangeListener(key: string, fn: () => void): void;
declare function GM_xmlhttpRequest(options: {
  method: string;
  url: string;
  headers: Record<string, string>;
  data?: string;
  anonymous: boolean;
  timeout: number;
  redirect: "error";
  onload: (r: {
    status: number;
    responseText: string;
    finalUrl: string;
  }) => void;
  onerror: () => void;
  ontimeout: () => void;
  onabort: () => void;
}): void;

const storage = {
  async get(key: string) {
    return { [key]: GM_getValue(key, undefined) };
  },
  async set(values: Record<string, unknown>) {
    for (const [key, value] of Object.entries(values)) GM_setValue(key, value);
    if ("config" in values) refresh();
  },
};
const api: Api = (path, key, timeout, body) =>
  new Promise((resolve, reject) => {
    const url = "http://127.0.0.1:8765/v1/" + path;
    const fail = () => reject(new Error("Local engine unavailable"));
    GM_xmlhttpRequest({
      method: body ? "POST" : "GET",
      url,
      timeout,
      anonymous: true,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      data: body ? JSON.stringify(body) : undefined,
      onload(r) {
        if (r.status !== 200 || r.finalUrl !== url) return fail();
        try {
          resolve(JSON.parse(r.responseText));
        } catch {
          fail();
        }
      },
      onerror: fail,
      ontimeout: fail,
      onabort: fail,
    });
  });
let refresh = () => {};
let queue = Promise.resolve<unknown>(null);
function settings() {
  if (document.querySelector("#compresix-settings")) return;
  const host = document.createElement("div");
  host.id = "compresix-settings";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<dialog style="font:16px system-ui;padding:24px"><form method="dialog">
    <h2>Compresix</h2><label><input type="checkbox" name="active"> Optimize on this site</label><br>
    <label><input type="checkbox" name="preview"> Review before sending</label><br>
    <label>Mode <select name="mode"><option>Basic</option><option>Automatic</option><option>Advanced</option></select></label><br>
    <label>Loopback pairing key <input name="key" type="password" autocomplete="off"></label>
    <p></p><button value="save">Save</button> <button value="cancel">Cancel</button>
    </form></dialog>`;
  const dialog = root.querySelector("dialog")!;
  const form = root.querySelector("form")!;
  const field = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement;
  const config = { ...defaults, mode: "Basic", ...GM_getValue("config", {}) };
  const site = location.hostname;
  field("active").checked = config.sites.includes(site);
  field("preview").checked = config.preview;
  field("mode").value = config.mode;
  field("key").value = config.key;
  root.querySelector("p")!.textContent =
    GM_getValue("saved", 0) + " estimated visible tokens saved";
  dialog.onclose = () => {
    if (dialog.returnValue === "save") {
      const latest = GM_getValue("config", config);
      const sites = latest.sites.filter((s) => s !== site);
      if (field("active").checked) sites.push(site);
      void storage.set({
        config: {
          ...latest,
          sites,
          preview: field("preview").checked,
          mode: field("mode").value,
          key: field("key").value.trim(),
        },
      });
    }
    host.remove();
  };
  document.body.append(host);
  dialog.showModal();
}
if (Object.hasOwn(adapters, location.hostname) && window.top === window) {
  mount(
    (op, data) => {
      const run = async () => {
        if (
          op === "record" &&
          typeof data?.original === "number" &&
          typeof data.tokens === "number"
        ) {
          GM_setValue(
            "saved",
            GM_getValue("saved", 0) + Math.max(0, data.original - data.tokens),
          );
          return;
        }
        return handle({ op, ...data }, location.hostname, storage, api);
      };
      const result =
        op === "record" || op === "toggle"
          ? (queue = queue.then(run, run))
          : run();
      return result.catch(() => null);
    },
    (callback) => {
      refresh = callback;
      GM_addValueChangeListener("config", callback);
    },
    settings,
  );
}
