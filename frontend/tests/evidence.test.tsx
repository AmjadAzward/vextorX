import { test } from "node:test";
import assert from "node:assert/strict";
import { evidence } from "../components/evidence";
test("answers require support from one passage", () => {
  const passages = [
    "Python generators yield values. Another fact.",
    "Paris is in France.",
  ];
  assert.equal(evidence("Paris.", passages).source, 2);
  for (const guess of ["", "A plethora of plethora", "values. Paris", "No"]) {
    assert.deepEqual(evidence(guess, passages), {
      answer: "Python generators yield values.",
      source: 1,
      kind: "Closest excerpt",
    });
  }
});
