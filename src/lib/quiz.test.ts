import { describe, expect, it } from "vitest";
import { quizSchema, questionSchema, SAMPLE_QUESTIONS, toPublicQuestion } from "./quiz";

const ok = { q: "Question ?", a: ["Oui", "Non"], c: 0, t: 20 };

describe("questionSchema", () => {
  it("accepts a valid question and trims text", () => {
    expect(questionSchema.parse({ ...ok, q: "  Q ?  ", a: [" A ", "B"] })).toMatchObject({ q: "Q ?", a: ["A", "B"] });
  });

  it.each([
    ["empty question", { ...ok, q: "   " }],
    ["one answer", { ...ok, a: ["Oui"] }],
    ["five answers", { ...ok, a: ["1", "2", "3", "4", "5"] }],
    ["empty answer", { ...ok, a: ["Oui", ""] }],
    ["correct index out of range", { ...ok, c: 2 }],
    ["negative index", { ...ok, c: -1 }],
    ["unsupported duration", { ...ok, t: 12 }],
    ["image outside quiz storage", { ...ok, img: "https://evil.example/x.jpg" }],
  ])("rejects %s", (_label, q) => {
    expect(questionSchema.safeParse(q).success).toBe(false);
  });

  it("accepts an uploaded image path", () => {
    const img = "0b5c9d6e-1f2a-4b3c-8d4e-5f6a7b8c9d0e/abcdEFGH1234.jpg";
    expect(questionSchema.parse({ ...ok, img }).img).toBe(img);
  });
});

describe("quizSchema", () => {
  it("requires at least one question", () => {
    expect(quizSchema.safeParse({ title: "", locale: "fr", questions: [] }).success).toBe(false);
  });

  it("accepts both sample sets", () => {
    for (const locale of ["fr", "en"] as const) {
      expect(quizSchema.safeParse({ title: "Demo", locale, questions: SAMPLE_QUESTIONS[locale] }).success).toBe(true);
    }
  });
});

it("toPublicQuestion strips the correct answer", () => {
  const pub = toPublicQuestion(questionSchema.parse(ok));
  expect(pub).not.toHaveProperty("c");
  expect(pub).toEqual({ q: "Question ?", a: ["Oui", "Non"], t: 20 });
});
