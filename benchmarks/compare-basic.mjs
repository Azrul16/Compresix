// Run after npm run build. Optional argument is a previous basic.mjs bundle.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { basic, defaults } from "../.cache/basic.mjs";
const old = process.argv[2]
  ? (await import(pathToFileURL(resolve(process.argv[2])))).basic
  : null;
const file = readFileSync(".cache/dolly.jsonl");
if (
  createHash("sha256").update(file).digest("hex") !==
  "2df9083338b4abd6bceb5635764dab5d833b393b55759dffb0959b6fcbf794ec"
)
  throw Error("Unexpected Dolly revision");
const prompts = file
  .toString()
  .trimEnd()
  .split("\n")
  .slice(1000)
  .map((line) => JSON.parse(line).instruction);
function measure(inputs, compact) {
  const config = { ...defaults, compact };
  let original = 0,
    saved = 0,
    changed = 0,
    priorSaved = 0,
    improved = 0,
    worse = 0;
  const times = [];
  for (const s of inputs) {
    const before = old?.(s, config);
    const start = performance.now();
    const r = basic(s, config);
    times.push(performance.now() - start);
    if (r.tokens > r.original) throw Error("Token expansion");
    original += r.original;
    saved += r.original - r.tokens;
    changed += Number(r.text !== s);
    if (before) {
      priorSaved += before.original - before.tokens;
      improved += Number(r.tokens < before.tokens);
      worse += Number(r.tokens > before.tokens);
    }
  }
  return {
    n: inputs.length,
    compact,
    original,
    saved,
    changed,
    percent: (100 * saved) / original,
    p95ms: times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1],
    ...(old
      ? {
          priorSaved,
          priorPercent: (100 * priorSaved) / original,
          improved,
          worse,
        }
      : {}),
  };
}
const smoke = JSON.parse(readFileSync(0, "utf8"));
console.log(
  JSON.stringify(
    {
      smoke: measure(smoke, true),
      numericTable: measure(
        [
          JSON.stringify(
            Array.from({ length: 50 }, (_, id) => ({
              id,
              city: "Dhaka",
              units: id * 3,
              active: id % 2 === 0,
            })),
          ),
        ],
        true,
      ),
      dolly: measure(prompts, false),
      dollyCompact: measure(prompts, true),
    },
    null,
    2,
  ),
);
