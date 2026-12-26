import { it, expect } from "vitest";
import { count } from "../src/tokens";
it("labels proxies", () => {
  expect(count("hello").tokens).toBe(1);
  expect(count("hello", "Claude").exact).toBe(false);
});
