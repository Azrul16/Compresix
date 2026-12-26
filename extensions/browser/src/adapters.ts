export type Field = HTMLTextAreaElement | HTMLElement;
export interface Adapter {
  field: () => Field | null;
  send: () => HTMLButtonElement | null;
  read: (f: Field) => string;
  write: (f: Field, value: string) => boolean;
  ready: (f: Field) => boolean;
  enter: (e: KeyboardEvent) => boolean;
}
function adapter(selector: string, button: string): Adapter {
  const unique = <T extends HTMLElement>(q: string) => {
    const list = Array.from(document.querySelectorAll<T>(q)).filter(
      (n) => n.getClientRects().length,
    );
    return list.length === 1 ? list[0] : null;
  };
  const read = (f: Field) =>
    f instanceof HTMLTextAreaElement ? f.value : f.innerText;
  return {
    field: () => unique<Field>(selector),
    send: () => unique<HTMLButtonElement>(button),
    read,
    enter: (e) =>
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.isComposing &&
      e.keyCode !== 229,
    ready(f) {
      const b = this.send();
      return (
        !!b &&
        !document.querySelector(
          'button[data-testid="stop-button"],button[aria-label="Stop generating"],button[aria-label="Stop response"]',
        ) &&
        !f.closest("[aria-busy=true]") &&
        !b.disabled &&
        b.getAttribute("aria-disabled") !== "true" &&
        !f.matches(":disabled,[readonly],[aria-disabled=true]") &&
        (f instanceof HTMLTextAreaElement ||
          (f.isContentEditable &&
            !f.querySelector(":not(p,br,div)") &&
            !read(f).includes("\n")))
      );
    },
    write(f, value) {
      if (f instanceof HTMLTextAreaElement) {
        Object.getOwnPropertyDescriptor(
          HTMLTextAreaElement.prototype,
          "value",
        )!.set!.call(f, value);
        f.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            inputType: "insertReplacementText",
            data: value,
          }),
        );
      } else {
        f.focus();
        const selection = getSelection();
        if (!selection) return false;
        selection.selectAllChildren(f);
        document.execCommand("insertText", false, value);
      }
      return read(f) === value;
    },
  };
}
export const adapters: Record<string, Adapter> = {
  "chatgpt.com": adapter(
    "#prompt-textarea",
    'button[data-testid="send-button"]',
  ),
  "gemini.google.com": adapter(
    "rich-textarea [contenteditable=true]",
    "button.send-button",
  ),
  "claude.ai": adapter(
    ".ProseMirror[contenteditable=true]",
    'button[aria-label="Send message"]',
  ),
  "chat.deepseek.com": adapter(
    "textarea#chat-input",
    'button[aria-label="Send"],button[data-testid="send-button"]',
  ),
};
