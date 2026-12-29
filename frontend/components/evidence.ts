export function evidence(answer: string, passages: string[]) {
  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const text = answer.trim().replace(/[.!?]+$/, "");
  const match = passages.findIndex((p) =>
    normalize(p).includes(normalize(text)),
  );
  if (text.length >= 3 && match !== -1)
    return { answer: text, source: match + 1, kind: "Answer from passage" };
  return {
    answer: passages[0].split(/(?<=[.!?])\s+/)[0].slice(0, 350),
    source: 1,
    kind: "Closest excerpt",
  };
}
