import { build } from "esbuild";
import { cpSync, writeFileSync, readFileSync } from "node:fs";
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
      version: "0.1.0",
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
  entryPoints: [root + "src/basic.ts"],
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
