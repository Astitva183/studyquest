import { describe, expect, it } from "vitest";
import {
  answerXp, applyDamage, canAffordHint, cardXp, dailyGoal, daysLeft, isWeak, levelFor, levelProgress,
  nextCombo, nextReviewAt, nodeState, orderQuestions, rankFor, readiness, recentAccuracy, streakBonus,
} from "../src/engine/rules";

describe("XP = 10 × difficulty × streak_bonus", () => {
  it("first answer has no bonus", () => {
    expect(answerXp({ difficulty: 1, priorStreak: 0 })).toBe(10);
    expect(answerXp({ difficulty: 3, priorStreak: 0 })).toBe(30);
  });
  it("+0.1 per correct answer in a row (deck example: d2, streak 3 → 26)", () => {
    expect(streakBonus(3)).toBe(1.3);
    expect(answerXp({ difficulty: 2, priorStreak: 3 })).toBe(26);
  });
  it("streak bonus caps at ×2", () => {
    expect(streakBonus(10)).toBe(2);
    expect(streakBonus(25)).toBe(2);
    expect(answerXp({ difficulty: 3, priorStreak: 50 })).toBe(60);
  });
  it("redemption rounds pay 1.5×", () => {
    expect(answerXp({ difficulty: 2, priorStreak: 0, redemption: true })).toBe(30);
  });
  it("clamps difficulty into 1..3", () => {
    expect(answerXp({ difficulty: 9, priorStreak: 0 })).toBe(30);
    expect(answerXp({ difficulty: 0, priorStreak: 0 })).toBe(10);
  });
});

describe("combo", () => {
  it("wrong resets, right grows, hinted holds", () => {
    expect(nextCombo(4, false, false)).toBe(0);
    expect(nextCombo(4, true, false)).toBe(5);
    expect(nextCombo(4, true, true)).toBe(4);
  });
});

describe("weak topics: accuracy < 60% over last 10", () => {
  const T = true, F = false;
  it("needs at least 3 answers", () => {
    expect(isWeak([F, F])).toBe(false);
    expect(isWeak([F, F, F])).toBe(true);
  });
  it("exactly 60% is not weak, 50% is", () => {
    expect(isWeak([T, T, T, T, T, T, F, F, F, F])).toBe(false);
    expect(isWeak([T, T, T, T, T, F, F, F, F, F])).toBe(true);
  });
  it("only the 10 newest answers count", () => {
    const recentGood = [T, T, T, T, T, T, T, T, T, T, F, F, F, F, F];
    expect(isWeak(recentGood)).toBe(false);
    expect(recentAccuracy(recentGood)).toBe(1);
    expect(recentAccuracy([])).toBeNull();
  });
});

describe("daily goal = topics_left ÷ days_left", () => {
  it("rounds up", () => {
    expect(dailyGoal(7, 3)).toBe(3);
    expect(dailyGoal(6, 3)).toBe(2);
  });
  it("last day / exam day / after: everything left", () => {
    expect(dailyGoal(5, 1)).toBe(5);
    expect(dailyGoal(5, 0)).toBe(5);
    expect(dailyGoal(5, -2)).toBe(5);
  });
  it("nothing left = nothing due", () => expect(dailyGoal(0, 10)).toBe(0));
  it("a missed day re-spreads the rest", () => {
    expect(dailyGoal(8, 4)).toBe(2);
    expect(dailyGoal(8, 3)).toBe(3); // skipped a day, same 8 topics left
  });
  it("days between dates", () => {
    expect(daysLeft("2026-12-20", "2026-12-11")).toBe(9);
    expect(daysLeft("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysLeft("2026-12-11", "2026-12-11")).toBe(0);
    expect(daysLeft("2026-03-30", "2026-03-28")).toBe(2); // across a DST change
  });
});

describe("levels: every 500 XP", () => {
  it("boundaries", () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(499)).toBe(1);
    expect(levelFor(500)).toBe(2);
    expect(levelFor(501)).toBe(2);
    expect(levelFor(1999)).toBe(4);
  });
  it("progress inside a level", () => {
    expect(levelProgress(740)).toMatchObject({ level: 2, into: 240, needed: 500 });
  });
  it("ranks", () => {
    expect(rankFor(1)).toBe("Novice");
    expect(rankFor(4)).toBe("Apprentice");
    expect(rankFor(12)).toBe("Archmage");
  });
});

describe("hints, damage, cards, reviews", () => {
  it("hint costs 20 XP and needs the XP", () => {
    expect(canAffordHint(19)).toBe(false);
    expect(canAffordHint(20)).toBe(true);
  });
  it("damage never takes HP below 0", () => {
    expect(applyDamage(100, 26)).toBe(74);
    expect(applyDamage(10, 30)).toBe(0);
  });
  it("flashcard XP caps at 20 per topic", () => {
    expect(cardXp(0)).toBe(2);
    expect(cardXp(19)).toBe(1);
    expect(cardXp(20)).toBe(0);
  });
  it("reviews after 1, 3, 7 days, then stop", () => {
    const t0 = new Date("2026-12-01T10:00:00Z");
    expect(nextReviewAt(t0, 0)?.toISOString()).toBe("2026-12-02T10:00:00.000Z");
    expect(nextReviewAt(t0, 2)?.toISOString()).toBe("2026-12-08T10:00:00.000Z");
    expect(nextReviewAt(t0, 3)).toBeNull();
  });
});

describe("map and readiness", () => {
  it("node states", () => {
    expect(nodeState({ open: false, cleared: false, weak: false, attempted: false })).toBe("locked");
    expect(nodeState({ open: true, cleared: false, weak: false, attempted: false })).toBe("open");
    expect(nodeState({ open: true, cleared: false, weak: false, attempted: true })).toBe("in_progress");
    expect(nodeState({ open: true, cleared: true, weak: true, attempted: true })).toBe("weak");
    expect(nodeState({ open: true, cleared: true, weak: false, attempted: true })).toBe("cleared");
  });
  it("readiness weights cleared topics by accuracy", () => {
    expect(readiness([{ cleared: true, accuracy: 0.8 }, { cleared: false, accuracy: 0.9 }])).toBe(40);
    expect(readiness([{ cleared: true, accuracy: null }])).toBe(100);
    expect(readiness([])).toBe(0);
  });
  it("priority questions come first", () => {
    expect(orderQuestions([5, 1, 4, 2, 3], new Set([4, 3]), 4)).toEqual([4, 3, 5, 1]);
  });
});

describe("battle feel rules", () => {
  it("crit window grows with difficulty and text, capped", async () => {
    const { critWindowMs, isCrit } = await import("../src/engine/rules");
    expect(critWindowMs(1, "", [])).toBe(8500);
    expect(critWindowMs(3, "x".repeat(100), [])).toBe(6000 + 7500 + 3500);
    expect(critWindowMs(3, "x".repeat(5000), [])).toBe(30000);
    expect(isCrit(1000, 5000, false)).toBe(true);
    expect(isCrit(6000, 5000, false)).toBe(false);
    expect(isCrit(1000, 5000, true)).toBe(false);
  });
  it("damage, mana, strikes", async () => {
    const { hitDamage, nextMana, strike } = await import("../src/engine/rules");
    expect(hitDamage(20, false, false)).toBe(20);
    expect(hitDamage(20, true, false)).toBe(30);
    expect(hitDamage(20, true, true)).toBe(60);
    expect(hitDamage(0, true, true)).toBe(0);
    expect(nextMana(5, true, true)).toBe(6);
    expect(nextMana(2, false, false)).toBe(2);
    expect(strike(3, false, false)).toEqual({ hearts: 2, shieldUsed: false, heartLost: true });
    expect(strike(3, false, true)).toEqual({ hearts: 3, shieldUsed: true, heartLost: false });
    expect(strike(1, true, false).hearts).toBe(1);
  });
  it("enrage once at half HP; hardest first, retries stay last", async () => {
    const { shouldEnrage, enragedQueue } = await import("../src/engine/rules");
    expect(shouldEnrage(50, 100, false)).toBe(true);
    expect(shouldEnrage(51, 100, false)).toBe(false);
    expect(shouldEnrage(40, 100, true)).toBe(false);
    expect(shouldEnrage(0, 100, false)).toBe(false);
    const d = new Map([[1, 1], [2, 3], [3, 2], [4, 3], [9, 3]]);
    expect(enragedQueue([1, 2, 3, 9, 4], d, [9])).toEqual([2, 4, 3, 1, 9]);
  });
  it("banish never removes the answer; scry finds the card named in the question", async () => {
    const { banishOptions, bestCard } = await import("../src/engine/rules");
    for (let i = 0; i < 50; i++) {
      const b = banishOptions(4, 2);
      expect(b).toHaveLength(2);
      expect(b).not.toContain(2);
    }
    const cards = [{ front: "Diffusion", back: "high to low" }, { front: "Osmosis", back: "water across a membrane" }, { front: "Active transport", back: "uses ATP" }];
    expect(bestCard(cards, "Which process moves water across a partially permeable membrane?", "")?.front).toBe("Osmosis");
    expect(bestCard(cards, "What does active transport need?", "")?.front).toBe("Active transport");
    expect(bestCard([{ front: "pH", back: "acidity scale" }, { front: "Énergie", back: "capacité" }], "What happens when pH drops?", "")?.front).toBe("pH");
    expect(bestCard([], "x", "")).toBeNull();
  });
});
