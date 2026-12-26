import { decode, encode } from "@toon-format/toon";
import { segments, spans } from "./segments";
import { count } from "./tokens";
import { defaults, type Config } from "./config";
export { defaults, type Config } from "./config";
const verb =
  "(?:create|build|describe|explain|summarize|write|list|generate|compare|show|analyze|design|give|use|implement)";
const preamble = new RegExp(
  "^(?:please |i would like you to |could you please |can you please |please kindly |it would be helpful if you could |i am writing to ask you to |i would appreciate it if you could |would you please |i would like to ask you to )(" +
    verb +
    ") ",
  "i",
);
export function simplify(line: string) {
  const direct = line.replace(
    preamble,
    (_, v: string) => v[0].toUpperCase() + v.slice(1) + " ",
  );
  // Match the request frame only. Keep qualifiers, quantities and the object intact.
  return direct
    .replace(
      /^(?:(?:can|could|would) you (?:please )?|please )?(?:give me|provide me with|provide|make|create|write|generate) a list of (?=\S)/i,
      "List ",
    )
    .replace(
      /^(?:(?:can|could|would) you (?:please )?|please )?(?:give me|provide me with|provide|write) a summary of (?=\S)/i,
      "Summarize ",
    );
}
function candidates(text: string, c: Config) {
  const choices = new Map<string, string>([["original", text]]);
  if (
    /\b(?:verbatim|literal|exact|quote|repeat|unchanged|preserve|whitespace|transcribe|translate|reproduce|preamble)\b/i.test(
      text,
    )
  )
    return choices;
  if (/^\s*[[{]/.test(text)) {
    try {
      const data = JSON.parse(text);
      const compact = text.replace(/"(?:\\.|[^"\\])*"|\s+/g, (m) =>
        m.startsWith('"') ? m : "",
      );
      if (JSON.stringify(JSON.parse(compact)) === JSON.stringify(data))
        choices.set("JSON", compact);
      if (
        c.compact &&
        Array.isArray(data) &&
        JSON.stringify(data) === compact &&
        data.every(
          (row) =>
            row &&
            Object.getPrototypeOf(row) === Object.prototype &&
            Object.values(row).every(
              (v) =>
                typeof v === "string" ||
                typeof v === "boolean" ||
                v === null ||
                Number.isSafeInteger(v),
            ),
        )
      ) {
        const table = encode(data);
        if (JSON.stringify(decode(table)) === compact)
          choices.set("TOON", table);
      }
    } catch {
      /* malformed or unsupported data stays untouched */
    }
    return choices;
  }
  if (/(?:^|\n)\s*(?:<|[\w-]+:\s*[|>])|"""|'''/.test(text)) return choices;
  const lines = segments(text);
  const simple = lines.map((s) =>
    s.type === "prose" ? simplify(s.line) : s.line,
  );
  choices.set("phrasing", simple.join("\n"));
  if (c.compact) {
    const key = (s: string) =>
      s.trim().replace(/ +/g, " ").replace(/[.?]$/, "");
    const reduced = simple.filter(
      (s, i) =>
        !(
          i &&
          lines[i].type === "prose" &&
          lines[i - 1].type === "prose" &&
          /^(Describe|Explain|Summarize|List) [a-z ]+[.?]?$/.test(s) &&
          key(s) === key(simple[i - 1])
        ),
    );
    choices.set("deduplicate", reduced.join("\n"));
    if (lines.every((s) => s.type === "log")) {
      const grouped: string[] = [];
      for (let i = 0; i < lines.length;) {
        let j = i + 1;
        while (lines[j]?.line === lines[i].line) j++;
        grouped.push((j - i > 1 ? "[×" + (j - i) + "] " : "") + lines[i].line);
        i = j;
      }
      choices.set("log runs", grouped.join("\n"));
    }
  }
  return choices;
}
export function valid(text: string, out: string, c: Config) {
  if (!out.trim() || c.min < 1) return false;
  const occurrences = (s: string, w: string) => s.split(w).length;
  return (
    c.protected
      .split("\n")
      .map((w) => w.trim())
      .filter(Boolean)
      .every((w) => occurrences(text, w) === occurrences(out, w)) &&
    count(out, c.profile).tokens + c.min <= count(text, c.profile).tokens
  );
}
export function basic(text: string, c = defaults) {
  const initial = count(text, c.profile);
  let best = {
    ...initial,
    original: initial.tokens,
    text,
    method: "original",
    repairs: 0,
  };
  const registry = spans(text);
  for (const [method, out] of candidates(text, c)) {
    if (out === text || !valid(text, out, c)) continue;
    if (
      ["phrasing", "deduplicate"].includes(method) &&
      registry.some((s) => !out.includes(s.value))
    )
      continue;
    const tokens = count(out, c.profile).tokens;
    if (tokens < best.tokens) best = { ...best, text: out, tokens, method };
  }
  return best;
}
