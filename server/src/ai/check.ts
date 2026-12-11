/**
 * npm run ai:check — one quest + one hint through every configured provider.
 * Costs a few cents per provider; skips providers without a key.
 */
import { registerConfiguredProviders } from "./providers";
import { availableProviders, getProvider } from "./index";

const NOTES = `Photosynthesis happens in chloroplasts. Light-dependent reactions in the thylakoids split water,
release oxygen and make ATP and NADPH. The Calvin cycle in the stroma uses ATP and NADPH to fix CO2 into glucose.
Limiting factors: light intensity, CO2 concentration, temperature.`;

const on = registerConfiguredProviders();
if (on.length === 0) {
  console.log("No AI keys set (ANTHROPIC_API_KEY / GEMINI_API_KEY / DEEPSEEK_API_KEY). Demo mode only.");
}
for (const { name } of availableProviders()) {
  if (name === "demo") continue;
  const t0 = Date.now();
  try {
    const p = getProvider(name)!;
    const plan = await p.generateQuest({ subject: "Photosynthesis", notes: NOTES });
    const topics = plan.worlds.flatMap((w) => w.topics);
    const q = topics[0].questions[0];
    const hint = await p.hint({
      subject: "Photosynthesis", topic: topics[0].name, prompt: q.prompt, options: q.options, answerIndex: q.answerIndex,
      explanation: q.explanation, tier: 1, previousHints: [],
    });
    console.log(`✓ ${name}: ${plan.worlds.length} worlds, ${topics.length} topics, ${topics.reduce((s, t) => s + t.questions.length, 0)} questions in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    console.log(`  sample: ${q.prompt}\n  hint:   ${hint}`);
  } catch (e) {
    console.log(`✗ ${name}: ${(e as Error).message}`);
  }
}
