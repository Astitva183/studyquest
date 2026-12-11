import { describe, expect, it } from "vitest";
import { demoProvider, maskAnswer } from "../src/ai/demo";
import { DEMO_QUEST } from "../src/ai/demoContent";
import { registerProvider, withAI } from "../src/ai/index";
import { QuestPlanSchema } from "../src/ai/schemas";
import { parseJsonText, validatedQuest } from "../src/ai/validate";
import { leaksAnswer } from "../src/services/hints";
import type { AIProvider } from "../src/ai/types";

const goodPlan = DEMO_QUEST;

describe("demo content", () => {
  it("passes the strict schema", () => {
    expect(QuestPlanSchema.safeParse(DEMO_QUEST).success).toBe(true);
  });
  it("every demo hint tier avoids the answer", async () => {
    for (const t of DEMO_QUEST.worlds.flatMap((w) => w.topics)) {
      for (const q of t.questions) {
        for (const tier of [1, 2, 3]) {
          const h = await demoProvider.hint({ subject: "Bio", topic: t.name, ...q, tier, previousHints: [] });
          expect(leaksAnswer(h, q.options[q.answerIndex], q.prompt), `${q.prompt} tier ${tier}: ${h}`).toBe(false);
        }
      }
    }
  });
  it("maskAnswer hides the answer words without mangling substrings", () => {
    expect(maskAnswer("Cellulose is a strong polysaccharide.", "Cellulose")).toBe("____ is a strong polysaccharide.");
    expect(maskAnswer("A plant cell wall contains cellulose.", "cell")).toBe("A plant ____ wall contains cellulose.");
  });

  it("CardSchema accepts multi-codepoint emojis and VisualSchema truncates long queries", () => {
    const patched = structuredClone(goodPlan);
    patched.worlds[0].topics[0].cards[0].cue = "🧑‍🤝‍🧑";
    patched.worlds[0].topics[0].cards[0].visual = { type: "diagram", query: "a".repeat(120), svg: "" };
    const parsed = QuestPlanSchema.parse(patched);
    expect(parsed.worlds[0].topics[0].cards[0].cue).toBe("🧑‍🤝‍🧑");
    expect(parsed.worlds[0].topics[0].cards[0].visual?.query).toHaveLength(100);
  });
});

describe("validation and retry", () => {
  it("parses fenced JSON", () => {
    expect(parseJsonText('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("retries once with feedback, then succeeds; shuffling keeps the right answer", async () => {
    const calls: (string | undefined)[] = [];
    const plan = await validatedQuest(async (fb) => {
      calls.push(fb);
      return calls.length === 1 ? { worlds: [] } : goodPlan;
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatch(/did not pass validation/);
    const before = goodPlan.worlds[0].topics[0].questions;
    const after = plan.worlds[0].topics[0].questions;
    after.forEach((q, i) => expect(q.options[q.answerIndex]).toBe(before[i].options[before[i].answerIndex]));
  });

  it("gives up after two bad answers", async () => {
    await expect(validatedQuest(async () => ({ worlds: "nope" }))).rejects.toThrow(/failed validation twice/);
  });

  it("retries once on malformed JSON (SyntaxError) before failing", async () => {
    let calls = 0;
    const plan = await validatedQuest(async (fb) => {
      calls++;
      if (calls === 1) return parseJsonText("{broken json");
      expect(fb).toMatch(/not valid JSON/);
      return goodPlan;
    });
    expect(calls).toBe(2);
    expect(plan.worlds.length).toBeGreaterThan(0);
  });

  it("rejects duplicate options", () => {
    const bad = structuredClone(goodPlan);
    bad.worlds[0].topics[0].questions[0].options = ["A", "a", "B", "C"];
    expect(QuestPlanSchema.safeParse(bad).success).toBe(false);
  });
});

describe("provider fallback", () => {
  const broken: AIProvider = {
    name: "gemini", label: "broken",
    generateQuest: async () => { throw new Error("503"); },
    generateQuestions: async () => { throw new Error("503"); },
    hint: async () => { throw new Error("503"); },
  };

  it("falls back from a failing provider to demo", async () => {
    registerProvider(broken);
    const r = await withAI("gemini", (p) => p.hint({
      subject: "Bio", topic: "T", prompt: "Q?", options: ["a1", "b2", "c3", "d4"], answerIndex: 0, explanation: "", tier: 1, previousHints: [],
    }));
    expect(r.provider).toBe("demo");
    expect(r.fellBack).toBe(true);
    expect(r.errors[0]).toMatch(/gemini: 503/);
  });

  it("can refuse to use demo even when demo is preferred", async () => {
    await expect(withAI("gemini", (p) => p.generateQuest({ subject: "x", notes: "" }), { allowDemo: false })).rejects.toThrow(/Every AI provider failed/);
    await expect(withAI("demo", (p) => p.generateQuest({ subject: "x", notes: "" }), { allowDemo: false })).rejects.toThrow(/Every AI provider failed/);
  });
});

describe("answer-leak guard", () => {
  it("matches whole words only, including non-ASCII terms", () => {
    expect(leaksAnswer("Think about what 46 means here", "46")).toBe(true);
    expect(leaksAnswer("Think about 460 cells", "46")).toBe(false);
    expect(leaksAnswer("It is the Cell Wall, of course", "cell wall")).toBe(true);
    expect(leaksAnswer('What is "a cell with 46 chromosomes" testing?', "46", "A cell with 46 chromosomes")).toBe(false);
    expect(leaksAnswer("Pense à l'écosystème marin", "écosystème")).toBe(true);
    expect(leaksAnswer("これは光合成の反応です", "光合成")).toBe(false); // no word spaces in CJK -> whole token check matches spaced terms
    expect(leaksAnswer("これは 光合成 の反応です", "光合成")).toBe(true);
  });
});
