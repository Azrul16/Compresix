import { basic, defaults } from "../.cache/basic.mjs";
import { readFileSync } from "node:fs";
const prompts = JSON.parse(readFileSync(0, "utf8"));
const run = (s) => basic(s, { ...defaults, compact: true });
prompts.forEach(run);
console.log(
  JSON.stringify(
    prompts.map((s) => {
      const start = performance.now();
      return { ...run(s), ms: performance.now() - start };
    }),
  ),
);
