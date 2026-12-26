import { expect, it } from "vitest";
import { basic, defaults } from "../../../packages/core/src/basic";
import { spans } from "../../../packages/core/src/segments";
const compact = { ...defaults, compact: true };
it("protects scope", () => {
  for (const s of [
    "Do not install Django 5.0",
    "If offline, never retry",
    "```\nI would like you to build this\n```",
    "বাংলা response",
    '{"a":',
    "I would like you to build only X",
  ])
    expect(basic(s, compact).text).toBe(s);
  expect(spans("Explain v2.0")[0].start).toBe(8);
});
it("shrinks only when allowed", () => {
  const text = "I would like you to create an application";
  expect(basic(text).text).toBe("Create an application");
  expect(basic(text, { ...defaults, protected: "would" }).text).toBe(text);
  expect(basic(text, { ...defaults, min: 100 }).text).toBe(text);
  expect(basic("Explain cats.\nExplain cats?", compact).text).toBe(
    "Explain cats.",
  );
});
it("round trips tables and preserves numeric lexemes", () => {
  expect(basic("[  123456789123456789,    -0   ]").text).toBe(
    "[123456789123456789,-0]",
  );
  expect(
    basic(
      JSON.stringify(Array(8).fill({ city: "London", country: "UK" })),
      compact,
    ).method,
  ).toBe("TOON");
});
it("keeps conditional differences and verbatim scopes", () => {
  for (const text of [
    "Explain cats if online.\nExplain cats if offline.",
    "Use Django 4.2.\nUse Django 5.0.",
    "Return verbatim\nI would like you to build X",
    "~~~js\nI would like you to create X\n~~~",
    "Explain cats.\nDo not explain cats.",
  ])
    expect(basic(text, compact).text).toBe(text);
});
it("groups consecutive logs without losing run counts", () => {
  const log = "ERROR unable to contact server on port 3000";
  expect(basic([log, log, log].join("\n"), compact).text).toBe("[×3] " + log);
});
it("shortens request frames without dropping bounds, names or scopes", () => {
  for (const [input, expected] of [
    ["Would you please provide me with a list of 12 cities", "List 12 cities"],
    ["Give me a summary of Chapter 3", "Summarize Chapter 3"],
    [
      "I would appreciate it if you could describe OAuth 2.0",
      "Describe OAuth 2.0",
    ],
    [
      "It would be helpful if you could describe the architecture.",
      "Describe the architecture.",
    ],
    [
      "Can you please give me a list of users if authorized",
      "Can you please give me a list of users if authorized",
    ],
    [
      "Give me a short summary of the article",
      "Give me a short summary of the article",
    ],
    ["Give me a list of 4 items", "List 4 items"],
  ])
    expect(basic(input).text).toBe(expected);
});
it("round-trips nullable integer tables but skips unsafe numeric conversions", () => {
  const rows = JSON.stringify(
    Array(8).fill({ location: "Dhaka", population: 2000, category: null }),
  );
  expect(basic(rows, compact).method).toBe("TOON");
  for (const n of ["-0", "123456789123456789", "1e3", "0.10"]) {
    const input = rows.replaceAll("2000", n);
    expect(basic(input, compact).text).toBe(input);
  }
});
it("distinguishes polite if from a condition in the same instruction", () => {
  const s = "It would be helpful if you could describe X if Y fails";
  expect(basic(s).text).toBe(s);
});
