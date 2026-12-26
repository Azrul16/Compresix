export const profiles = [
  "OpenAI o200k",
  "Claude",
  "Gemini",
  "DeepSeek",
  "Qwen",
  "Llama",
];
export const defaults = {
  enabled: true,
  sites: [] as string[],
  mode: "Automatic",
  profile: "OpenAI o200k",
  min: 2,
  budget: 500,
  protected: "",
  compact: false,
  stats: true,
  preview: false,
  key: "",
};
export type Config = typeof defaults;
