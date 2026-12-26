import {
  basic,
  defaults,
  valid,
  type Config,
} from "../../../packages/core/src/basic";
import { count } from "../../../packages/core/src/tokens";
export interface Storage {
  get(key: string): Promise<Record<string, unknown>>;
  set(values: Record<string, unknown>): Promise<void>;
}
export type Api = (
  path: string,
  key: string,
  ms: number,
  body?: object,
) => Promise<any>;
export async function handle(m: any, site: string, storage: Storage, api: Api) {
  const { config } = await storage.get("config");
  const c: Config = { ...defaults, ...(config as Partial<Config>) };
  if (m.op === "config")
    return {
      active: c.enabled && c.sites.includes(site),
      budget: c.budget,
      preview: c.preview,
    };
  if (m.op === "health") return c.key ? await api("health", c.key, 1000) : null;
  if (m.op === "toggle") {
    c.sites = c.sites.includes(site)
      ? c.sites.filter((x) => x !== site)
      : [...c.sites, site];
    await storage.set({ config: c });
    return true;
  }
  if (m.op === "record" && c.stats) {
    const day = new Date().toLocaleDateString("sv-SE");
    const key = ["report", day, site, m.mode, m.method].join("|");
    const row = ((await storage.get(key))[key] as number[]) ?? [
      0, 0, 0, 0, 0, 0,
    ];
    const values = [
      1,
      m.original,
      m.original - m.tokens,
      m.ms,
      m.repairs,
      +!!m.fallback,
    ];
    await storage.set({ [key]: row.map((v, i) => v + values[i]) });
  }
  if (m.op !== "run" || !c.enabled || (!m.inspect && !c.sites.includes(site)))
    return;
  const start = performance.now(),
    text: string = m.text;
  let result = basic(text, c),
    mode = "Basic",
    fallback = "";
  const density = (text.match(/\b(if|unless|must|never|only)\b/gi) || [])
    .length;
  if (
    c.key &&
    c.mode !== "Basic" &&
    (c.mode === "Advanced" ||
      (result.original >= 60 &&
        density < 6 &&
        c.budget >= 300 &&
        !/[{}`]/.test(text) &&
        /please|would like|\n/i.test(text)))
  ) {
    try {
      const r = await api("compress", c.key, c.budget, {
        text,
        profile: c.profile,
        min: c.min,
        budget: c.budget,
      });
      if (
        !r.valid ||
        r.fallback === "uncertain entailment" ||
        (r.exact && r.tokenizer !== "o200k_base" && r.text === text)
      ) {
        return {
          ...result,
          text,
          tokens: result.original,
          method: "original",
          mode: "Advanced",
          fallback: r.fallback || "Verification failed",
          ms: Math.round(performance.now() - start),
        };
      }
      if (
        r.valid &&
        valid(text, r.text, c) &&
        (count(r.text).tokens <= result.tokens ||
          (r.exact && r.tokenizer !== "o200k_base"))
      ) {
        result = {
          ...result,
          text: r.text,
          tokens: count(r.text).tokens,
          repairs: r.repairs,
          method: r.method,
        };
        mode = "Advanced";
      } else if (r.exact && r.tokenizer !== "o200k_base") {
        result = {
          ...result,
          text,
          tokens: result.original,
          method: "original",
        };
        fallback = "Target tokenizer mismatch";
      } else fallback = r.fallback || "";
    } catch {
      fallback = "Engine unavailable";
    }
  } else if (c.mode === "Advanced") fallback = "Engine not paired";
  return {
    ...result,
    mode,
    fallback,
    ms: Math.round(performance.now() - start),
  };
}
