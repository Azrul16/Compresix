import { mount } from "./controller";
mount(
  (op, data) => chrome.runtime.sendMessage({ op, ...data }).catch(() => null),
  (refresh) =>
    chrome.runtime.onMessage.addListener((m) => {
      if (m.op === "refresh") refresh();
    }),
);
