import { build } from "esbuild";
import { cpSync, writeFileSync, readFileSync } from "node:fs";
const version = process.env.COMPRESIX_VERSION || "0.1.0";
if (!/^\d+\.\d+\.\d+$/.test(version))
  throw Error("Expected numeric release version");
const root = "extensions/browser/";
const icons = Object.fromEntries(
  [16, 24, 32, 48, 64, 128, 256, 512].map((size) => [
    size,
    `icons/${size}.png`,
  ]),
);
cpSync(root + "public", "dist", { recursive: true });
const sites = [
  "chatgpt.com",
  "gemini.google.com",
  "claude.ai",
  "chat.deepseek.com",
].map((host) => "https://" + host + "/*");
writeFileSync(
  "dist/manifest.json",
  JSON.stringify(
    {
      manifest_version: 3,
      name: "Compresix",
      version,
      permissions: ["storage"],
      host_permissions: [...sites, "http://127.0.0.1/*"],
      icons,
      action: { default_popup: "index.html", default_icon: icons },
      options_page: "index.html#settings",
      background: { service_worker: "worker.js" },
      content_scripts: [
        { matches: sites, js: ["content.js"], run_at: "document_start" },
      ],
    },
    null,
    2,
  ),
);
await build({
  entryPoints: ["content", "worker", "ui"].map(
    (s) => root + "src/" + s + ".ts",
  ),
  outdir: "dist",
  bundle: true,
});
await build({
  entryPoints: ["packages/core/src/basic.ts"],
  outfile: ".cache/basic.mjs",
  platform: "node",
  format: "esm",
  bundle: true,
});

writeFileSync(
  "dist/NOTICE.txt",
  [
    "LICENSE",
    "node_modules/@toon-format/toon/LICENSE",
    "node_modules/gpt-tokenizer/LICENSE",
  ]
    .map((file) => file + "\n" + readFileSync(file, "utf8"))
    .join("\n"),
);

cpSync("dist", "results/firefox", { recursive: true });
const firefox = JSON.parse(readFileSync("dist/manifest.json", "utf8"));
firefox.background = { scripts: ["worker.js"] };
firefox.browser_specific_settings = {
  gecko: {
    id: "compresix@azrul16.github.io",
    strict_min_version: "128.0",
    data_collection_permissions: { required: ["none"] },
  },
};
writeFileSync(
  "results/firefox/manifest.json",
  JSON.stringify(firefox, null, 2),
);

const metadata = [
  "// ==UserScript==",
  "// @name Compresix",
  "// @namespace https://github.com/Azrul16/Compresix",
  "// @description Local prompt compression with per-site opt-in",
  "// @version " + version,
  ...sites.map((site) => "// @match " + site),
  "// @run-at document-idle",
  "// @noframes",
  "// @grant GM_getValue",
  "// @grant GM_setValue",
  "// @grant GM_addValueChangeListener",
  "// @grant GM_xmlhttpRequest",
  "// @connect 127.0.0.1",
  "// @updateURL https://azrul16.github.io/Compresix/compresix.user.js",
  "// @downloadURL https://azrul16.github.io/Compresix/compresix.user.js",
  "// ==/UserScript==",
].join("\n");
await build({
  entryPoints: ["extensions/userscript/main.ts"],
  outfile: "results/compresix.user.js",
  bundle: true,
  format: "iife",
  target: "es2022",
  banner: { js: metadata },
});
