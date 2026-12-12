// API regressions: keep decoded answer text and report retryable service states.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getTieBreakQuestion } from "../src/api/triviaSource.js";

test("the API adapter decodes question, category and all four answers", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({
    response_code: 0,
    results: [{
      question: "Who%20said%20%22Hello%22%3F",
      category: "Arts%20%26%20books",
      difficulty: "easy",
      correct_answer: "Moli%C3%A8re",
      incorrect_answers: ["A%20writer", "Someone%20else", "No%20one"],
    }],
  }));
  const question = await getTieBreakQuestion();
  assert.equal(new URL(fetch.mock.calls[0].arguments[0]).searchParams.get("encode"), "url3986");
  assert.equal(question.question, 'Who said "Hello"?');
  assert.equal(question.category, "Arts & books");
  assert.equal(question.correctAnswer, "Molière");
  assert.deepEqual(question.answers.sort(), ["A writer", "Molière", "No one", "Someone else"]);
});

test("HTTP and API rate limits and an empty response have separate error states", async t => {
  const responses = [
    new Response(null, { status: 429 }),
    Response.json({ response_code: 5 }),
    Response.json({ response_code: 0, results: [] }),
  ];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  await assert.rejects(getTieBreakQuestion(), { code: "rate-limit" });
  await assert.rejects(getTieBreakQuestion(), { code: "rate-limit" });
  await assert.rejects(getTieBreakQuestion(), { code: "empty" });
});
