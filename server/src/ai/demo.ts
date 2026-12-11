import { DEMO_QUEST } from "./demoContent";
import type { AIProvider, HintInput } from "./types";

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

const STOP = new Set(["the", "and", "for", "are", "with", "from", "that", "this", "into", "only", "most", "some", "more", "than", "when", "they", "them", "made", "have", "has", "not", "but", "can", "use", "its"]);

/** Hide the correct option's words so a clue can't give the answer away. */
export function maskAnswer(text: string, answer: string) {
  let out = text;
  const words = answer.split(/[\s,()/]+/).filter((w) => w.length >= 2 && !STOP.has(w.toLowerCase()));
  const parts = [answer, ...words];
  for (const p of parts) {
    const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${esc}(?![\\p{L}\\p{N}_])`, "giu"), "____");
  }
  return out;
}

function demoHint(h: HintInput): string {
  const answer = h.options[h.answerIndex];
  if (h.tier === 1) {
    return `Slow down and name the key idea in the question: what is "${h.prompt.replace(/[?…]+$/, "")}" really testing? `
      + "Before choosing, which option can you rule out straight away, and why?";
  }
  if (h.tier === 2) {
    const clue = maskAnswer(h.explanation.split(/(?<=\.)\s/)[0] ?? "", answer);
    return clue && !clue.includes("____ ____ ____")
      ? `Here's a clue: ${clue} Which option matches that?`
      : `Think about how ${h.topic.toLowerCase()} works step by step. Which option fits every part of the question, not just one word of it?`;
  }
  const wrong = h.options.map((o, i) => ({ o, i })).filter((x) => x.i !== h.answerIndex);
  const out = wrong.slice(0, 2).map((x) => `"${x.o}"`).join(" and ");
  return `Let's narrow it down: ${out} can be ruled out. Of the options left, which one fits the whole question?`;
}

/** Works with no API key: built-in Cell Biology content and rule-based Socratic hints. */
export const demoProvider: AIProvider = {
  name: "demo",
  label: "Demo mode (no AI key)",
  async generateQuest() {
    return structuredClone(DEMO_QUEST);
  },
  async generateQuestions(input) {
    const topic = DEMO_QUEST.worlds.flatMap((w) => w.topics).find((t) => norm(t.name) === norm(input.topic));
    const existing = new Set(input.existing.map(norm));
    const fresh = (topic?.questions ?? []).filter((q) => !existing.has(norm(q.prompt)));
    return fresh.slice(0, input.count);
  },
  async hint(input) {
    return demoHint(input);
  },
};
