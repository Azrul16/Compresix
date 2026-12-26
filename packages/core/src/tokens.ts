import { encode } from "gpt-tokenizer/encoding/o200k_base";
import { profiles } from "./config";
export function count(text: string, profile = profiles[0]) {
  return {
    tokens: encode(text).length,
    tokenizer: "o200k_base",
    exact: profile === profiles[0],
  };
}
