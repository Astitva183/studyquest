import { RULES } from "@sq/shared";
import { z } from "zod";
import { BIOMES } from "./schemas";
import type { HintInput, QuestInput, QuestionsInput } from "./types";

/**
 * "Wire" schemas: what we ask models to produce. Plain shapes only (no refinements/defaults),
 * so they convert cleanly to JSON Schema for every provider. The strict schemas in schemas.ts
 * validate the result afterwards.
 */
const WireQuestion = z.object({
  prompt: z.string().describe("The question, one or two sentences"),
  options: z.array(z.string()).describe("Exactly 4 distinct answer options"),
  answerIndex: z.number().int().describe("0-based index of the correct option (0-3)"),
  difficulty: z.number().int().describe("1 = recall, 2 = understanding, 3 = application"),
  explanation: z.string().describe("Why the answer is right, one or two sentences"),
});
const WireVisual = z.object({
  type: z.enum(["diagram", "photo", "svg"]).describe(
    "diagram = a real labeled diagram looked up on Wikimedia Commons; photo = a real-world photo; svg = you draw a simple diagram yourself in `svg`"),
  query: z.string().describe("2-5 word English image search phrase naming the concept, e.g. 'mitochondria diagram' or 'Great Wall of China'"),
  svg: z.string().describe("Only when type is svg: a minimal inline SVG following the system rules. Otherwise an empty string."),
});
const WireCard = z.object({
  front: z.string().describe("A key term or short prompt"),
  back: z.string().describe("Its definition or answer, one sentence"),
  cue: z.string().describe("ONE emoji that works as a visual memory cue"),
  visual: WireVisual.describe("The picture shown on the card to pair the concept with a visual cue"),
});
const WireTopic = z.object({
  name: z.string().describe("A fantasy-map place name that hints at the concept, e.g. 'Membrane Woods'"),
  summary: z.string().describe("What this topic actually covers, plain words, one sentence"),
  cards: z.array(WireCard),
  questions: z.array(WireQuestion),
});
const WireWorld = z.object({
  name: z.string().describe("A region name for this unit, e.g. 'The Energy Highlands'"),
  biome: z.enum(BIOMES),
  topics: z.array(WireTopic),
});
export const WireQuest = z.object({ worlds: z.array(WireWorld) });
export const WireQuestions = z.object({ questions: z.array(WireQuestion) });

export const QUEST_SYSTEM = `You are the quest designer for StudyQuest, a study game that turns a student's syllabus into an RPG map.
Turn the student's material into worlds (units) made of topics (skill nodes). Each topic gets flashcards and multiple-choice questions.

Rules:
- 2 to 4 worlds, each with 2 to 4 topics, in the order the material should be learned.
- Every topic: 4 flashcards and 8 questions. Mix difficulties: about 3 at difficulty 1, 3 at 2, 2 at 3.
- Questions must be answerable from the material (or standard knowledge of the subject if only a subject is given), factually correct, and test understanding, not trivia about the wording of the notes.
- Exactly 4 options per question, all plausible, one clearly correct. Vary which position holds the correct answer.
- World and topic names are evocative fantasy place names that hint at the concept; the topic summary says plainly what it covers.
- Use the student's language and level. Keep text short: it is shown on game cards.

Picture cues (each card's "visual"): pair every concept with a picture that helps it stick.
- type "diagram" for structures, processes and labeled science; "photo" for real places, people, objects, artworks and events; "svg" only for a simple idea you can draw clearly yourself (a cycle, a timeline, a graph's shape, a process with arrows). Use "svg" for at most one card in four.
- query: always fill it, even for svg (it is the fallback). Name the concept itself in English; add "diagram" for diagrams.
- svg: "" unless type is "svg". Then: one <svg> root with xmlns="http://www.w3.org/2000/svg" and viewBox="0 0 240 160", under 2500 characters, only rect, circle, ellipse, line, polyline, polygon, path, text and g elements. Strokes #1E2340; fills from #E2B340, #3E8E7E, #9E2B25, #8FB0BE, #F1E4C2; short labels with font-family="sans-serif" and font-size 11 or more. No scripts, style elements, links, images, foreignObject or animation.`;

export function questUser(input: QuestInput) {
  return input.notes
    ? `Subject: ${input.subject}\n\nStudy material:\n<material>\n${input.notes}\n</material>\n\nDesign the quest map from this material.`
    : `Subject: ${input.subject}\n\nNo notes were given. Design the quest map from the core syllabus of this subject at secondary-school level.`;
}

export const QUESTIONS_SYSTEM = `You write multiple-choice questions for StudyQuest, a study game.
Exactly 4 plausible options, one correct, varied correct positions, factually correct, short enough for a game card.
Difficulty: 1 = recall, 2 = understanding, 3 = application.`;

export function questionsUser(input: QuestionsInput) {
  return `Subject: ${input.subject}\nTopic: ${input.topic} — ${input.summary}\n\nWrite ${input.count} NEW questions with mixed difficulty.\n`
    + `Do not repeat or rephrase these existing questions:\n${input.existing.map((p) => `- ${p}`).join("\n") || "(none)"}`;
}

export const HINT_SYSTEM = `You are the Co-pilot in StudyQuest, a Socratic tutor. The student is stuck on a multiple-choice question and paid ${RULES.HINT_COST} XP for a hint.

Never state, quote, or point to the correct option, and never say which letter or position is right. Guide the student to reason it out.
Hint tiers:
- Tier 1: one guiding question that points at the key concept.
- Tier 2: a narrower clue: a fact or principle that, applied correctly, leads to the answer.
- Tier 3: walk through one reasoning step, and you may say which ONE wrong option to rule out and why.
Build on earlier hints instead of repeating them. Reply in at most 3 short sentences, plain text, friendly and encouraging.`;

export function hintUser(h: HintInput) {
  const letters = ["A", "B", "C", "D"];
  return [
    `Subject: ${h.subject}. Topic: ${h.topic}.`,
    `Question: ${h.prompt}`,
    `Options:\n${h.options.map((o, i) => `${letters[i]}. ${o}`).join("\n")}`,
    `(For you only, never reveal: the correct option is ${letters[h.answerIndex]}. ${h.explanation})`,
    h.previousHints.length ? `Hints already given:\n${h.previousHints.map((x, i) => `${i + 1}. ${x}`).join("\n")}` : "",
    h.playerMessage ? `The student says: "${h.playerMessage}"` : "",
    `Write the tier ${h.tier} hint.`,
  ].filter(Boolean).join("\n\n");
}

/** Plain-JSON instruction for providers without schema enforcement. */
export function jsonInstruction(schema: z.ZodType) {
  return `Reply with ONLY a JSON object (no markdown, no commentary) matching this JSON Schema:\n${JSON.stringify(z.toJSONSchema(schema))}`;
}
