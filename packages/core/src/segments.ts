const kinds: [string, RegExp][] = [
  ["log", /^(?:\[?\d{4}-|INFO |WARN |ERROR )/],
  ["xml", /^\s*</],
  ["json", /^\s*[[{"]/],
  ["yaml", /^\s*[\w-]+:/],
  ["markdown", /^(?:\s|#|>|[*+-] |\d+\.)/],
  ["csv", /^[^,]+,[^,]+,/],
  [
    "code",
    /[{}`=;]|^(?:def|import|class|function|const|let|var|return|sudo|git)\b/,
  ],
  ["mixed", /[^\x00-\x7f’]/],
  [
    "technical",
    /\b(?:if|unless|except|must|shall|should|never|not|without|only|before|after|don't|cannot|required|always|instead|then|otherwise|exactly|format)\b/i,
  ],
];
export function segments(text: string) {
  let offset = 0,
    fence = "";
  return text.split("\n").map((line) => {
    const marker = line.trimStart().match(/^(`{3,}|~{3,})/)?.[0];
    // Ignore only the courtesy "if". Conditions in the request still lock the line.
    const body = line.replace(
      /^(?:it would be helpful|i would appreciate it) if you could /i,
      "",
    );
    const type =
      fence || marker
        ? "code"
        : (kinds.find(([, r]) => r.test(body))?.[0] ?? "prose");
    if (marker) fence = fence === marker ? "" : fence || marker;
    const start = offset;
    offset += line.length + 1;
    return { line, start, end: offset - 1, type };
  });
}
export function spans(text: string) {
  return segments(text).flatMap(({ line, start, end, type }) =>
    type === "prose"
      ? Array.from(
          line.matchAll(
            /"[^"]*"|'[^']*'|(?<!\S)\S*(?:\d|[_/\\.:-]|[()])\S*|\b[A-Z]{2,}\b/g,
          ),
          (m) => ({
            start: start + m.index!,
            end: start + m.index! + m[0].length,
            type: "literal",
            value: m[0],
            scope: line,
          }),
        )
      : [{ start, end, type, value: line, scope: line }],
  );
}
