import { and, desc, eq, inArray } from "drizzle-orm";
import { RULES, SPELLS, type BattleKind, type SpellKey } from "@sq/shared";
import type { DB } from "../db/client";
import { attempts, battles, cards, hints, questions, topics, users } from "../db/schema";
import {
  answerXp, applyDamage, banishOptions, battleHp, bestCard, critWindowMs, enragedQueue, hitDamage, isCrit, isWeak,
  levelProgress, nextCombo, nextMana, nextReviewAt, orderQuestions, shouldEnrage, strike,
} from "../engine/rules";
import { clock } from "../lib/clock";
import { HttpError } from "../lib/http";
import { publicCard, resolvePictures } from "./cards";
import { awardTrophy, getUser, grantXp, type Tx } from "./player";
import { activeExam, findBattle, findBattleForUpdate, findTopic, loadMap, recentResults } from "./quest";
import { checkDailyCompletion } from "./today";

const QUESTIONS_BY_KIND: Record<BattleKind, number> = {
  boss: RULES.BATTLE_QUESTIONS,
  redemption: RULES.REDEMPTION_QUESTIONS,
  review: RULES.REVIEW_QUESTIONS,
  final: RULES.FINAL_QUESTIONS,
};

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Questions this player got wrong recently, and questions that mention a card they flagged as tough. */
async function priorityQuestionIds(db: Tx, userId: number, topicIds: number[]) {
  const ids = new Set<number>();
  if (!topicIds.length) return ids;
  const misses = await db.select({ q: attempts.questionId }).from(attempts)
    .where(and(eq(attempts.userId, userId), inArray(attempts.topicId, topicIds), eq(attempts.correct, false)))
    .orderBy(desc(attempts.createdAt)).limit(30);
  misses.forEach((m) => ids.add(m.q));
  const tough = await db.select({ front: cards.front, topicId: cards.topicId }).from(cards)
    .where(and(inArray(cards.topicId, topicIds), eq(cards.tough, true)));
  if (tough.length) {
    const qs = await db.select({ id: questions.id, text: questions.prompt, ex: questions.explanation, topicId: questions.topicId })
      .from(questions).where(inArray(questions.topicId, topicIds));
    for (const c of tough) {
      const needle = c.front.toLowerCase().replace(/\s*\(.*\)\s*/g, " ").trim();
      if (!needle) continue;
      for (const q of qs) if (q.topicId === c.topicId && `${q.text} ${q.ex}`.toLowerCase().includes(needle)) ids.add(q.id);
    }
  }
  return ids;
}

/** Start a fight. Any other active battle is retreated first (one fight at a time). */
export async function startBattle(db: DB, userId: number, kind: BattleKind, topicId?: number) {
  return db.transaction(async (tx) => {
    // Serialize battle creation per player so two concurrent starts can't leave two active battles.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const exam = await activeExam(tx, userId);
    let topicIds: number[];

    if (kind === "final") {
      const map = await loadMap(tx, userId);
      if (!map.finalBossOpen) {
        throw new HttpError(409, "The castle gates open on exam day, or once every topic is cleared.", "locked");
      }
      topicIds = map.worlds.flatMap((w) => w.topics.map((t) => t.id));
    } else {
      if (!topicId) throw new HttpError(400, "topicId is required", "invalid_request");
      const { topic } = await findTopic(tx, userId, topicId);
      if (topic.state === "locked") throw new HttpError(409, "That node is still locked. Clear the one before it first.", "locked");
      if (kind === "redemption" && !topic.weak) throw new HttpError(409, "This topic isn't weak, so there's nothing to redeem.", "not_weak");
      if (kind === "review" && !topic.reviewDue) throw new HttpError(409, "No review patrol is due for this topic yet.", "not_due");
      topicIds = [topicId];
    }

    const pool = await tx.select({ id: questions.id, difficulty: questions.difficulty, topicId: questions.topicId })
      .from(questions).where(inArray(questions.topicId, topicIds));
    if (pool.length === 0) throw new HttpError(409, "This topic has no questions yet.", "no_questions");

    const priority = await priorityQuestionIds(tx, userId, topicIds);
    let ordered: number[];
    if (kind === "final") {
      // Spread the mock exam across topics: round-robin from each topic's shuffled list.
      const byTopic = topicIds.map((t) => shuffle(pool.filter((q) => q.topicId === t).map((q) => q.id)));
      ordered = [];
      for (let i = 0; ordered.length < pool.length; i++) for (const list of byTopic) if (list[i] !== undefined) ordered.push(list[i]);
      ordered = ordered.slice(0, QUESTIONS_BY_KIND.final);
    } else {
      ordered = orderQuestions(shuffle(pool.map((q) => q.id)), priority, QUESTIONS_BY_KIND[kind]);
      // Priority questions go first so they get picked, then the battle itself is shuffled.
      ordered = shuffle(ordered);
    }
    const diff = new Map(pool.map((q) => [q.id, q.difficulty]));
    const hp = battleHp(kind, ordered.map((id) => diff.get(id) ?? 1), kind === "redemption");

    const now = clock.now();
    await tx.update(battles).set({ status: "retreated", endedAt: now })
      .where(and(eq(battles.userId, userId), eq(battles.status, "active")));
    const [b] = await tx.insert(battles).values({
      userId, examId: exam.id, topicId: kind === "final" ? null : topicId!, kind, hp, maxHp: hp, queue: ordered,
      hearts: RULES.HEARTS[kind], maxHearts: RULES.HEARTS[kind], mana: RULES.MANA_START, questionShownAt: now,
      effects: { shown: ordered[0] }, createdAt: now,
    }).returning();
    return battleView(tx, userId, b);
  });
}

/** What the client sees: battle state and the current question without its answer. */
export async function battleView(db: Tx, userId: number, b: typeof battles.$inferSelect) {
  const user = await getUser(db, userId);
  const currentId = b.status === "active" ? b.queue[0] : undefined;
  let current = null;
  if (currentId) {
    const [q] = await db.select().from(questions).where(eq(questions.id, currentId));
    const used = await db.select({ tier: hints.tier, text: hints.text }).from(hints)
      .where(and(eq(hints.userId, userId), eq(hints.questionId, currentId), eq(hints.battleId, b.id)))
      .orderBy(hints.tier);
    const window = critWindowMs(q.difficulty, q.prompt, q.options);
    const hinted = b.hinted.includes(q.id);
    current = {
      id: q.id, prompt: q.prompt, options: q.options, difficulty: q.difficulty, topicId: q.topicId,
      hints: used, hintsLeft: RULES.HINT_TIERS - used.length,
      isRetry: b.requeued.includes(q.id),
      banished: b.effects.banished?.questionId === q.id ? b.effects.banished.options : [],
      /** Crit window for this question; msLeft is null once a hint was bought (no crit possible). */
      crit: { windowMs: window, msLeft: hinted ? null : Math.max(0, window - (clock.now().getTime() - b.questionShownAt.getTime())) },
    };
  }
  let topicName: string | null = null;
  let topicWeak = false;
  if (b.topicId) {
    topicName = (await db.select({ n: topics.name }).from(topics).where(eq(topics.id, b.topicId)))[0]?.n ?? null;
    const recent = (await recentResults(db, userId, [b.topicId])).get(b.topicId) ?? [];
    topicWeak = isWeak(recent);
  }
  return {
    id: b.id, kind: b.kind, topicId: b.topicId, topicName, topicWeak, status: b.status,
    hp: b.hp, maxHp: b.maxHp, combo: b.combo, xpEarned: b.xpEarned,
    hearts: b.hearts, maxHearts: b.maxHearts, mana: b.mana, maxMana: RULES.MANA_MAX, enraged: b.enraged,
    shield: !!b.effects.shield, double: !!b.effects.double,
    remaining: b.queue.length, current,
    player: { xp: user.xp, ...levelProgress(user.xp) },
    hintCost: RULES.HINT_COST,
  };
}

export async function getBattle(db: Tx, userId: number, battleId: number) {
  return battleView(db, userId, await findBattle(db, userId, battleId));
}

/**
 * Score one answer.
 * Correct: XP = 10 × difficulty × streak bonus (×1.5 redemption). Damage = that XP, ×1.5 if answered inside the
 * crit window, ×2 with double strike. +1 mana (+1 more on a crit).
 * Wrong: combo resets, no XP lost, the boss strikes (−1 heart unless a shield blocks it), and the question
 * comes back once at the end of the fight. 0 hearts = fallen. The boss enrages once below half HP.
 */
export async function answer(db: DB, userId: number, battleId: number, questionId: number, choice: number) {
  return db.transaction(async (tx) => {
    const b = await findBattleForUpdate(tx, userId, battleId);
    if (b.status !== "active") throw new HttpError(409, "This battle is already over.", "battle_over");
    if (b.queue[0] !== questionId) throw new HttpError(409, "That isn't the current question.", "out_of_order");

    const [q] = await tx.select().from(questions).where(eq(questions.id, questionId));
    if (!q) throw new HttpError(404, "Question not found", "not_found");
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const correct = choice === q.answerIndex;
    const hinted = b.hinted.includes(questionId);
    const redemption = b.kind === "redemption";
    const xp = correct ? answerXp({ difficulty: q.difficulty, priorStreak: b.combo, redemption }) : 0;
    const combo = nextCombo(b.combo, correct, hinted);
    const now = clock.now();
    const crit = correct && isCrit(now.getTime() - b.questionShownAt.getTime(), critWindowMs(q.difficulty, q.prompt, q.options), hinted);
    const doubled = correct && !!b.effects.double;
    const damage = hitDamage(xp, crit, doubled);
    const hp = applyDamage(b.hp, damage);
    const hit = strike(b.hearts, correct, !!b.effects.shield);
    const mana = nextMana(b.mana, correct, crit);
    const effects = { shield: hit.shieldUsed ? false : !!b.effects.shield, double: doubled ? false : !!b.effects.double };

    let queue = b.queue.slice(1);
    const requeued = [...b.requeued];
    if (!correct && !requeued.includes(questionId)) {
      queue.push(questionId);
      requeued.push(questionId);
    }
    const enragedNow = shouldEnrage(hp, b.maxHp, b.enraged);
    if (enragedNow && queue.length > 1) {
      const diffs = await tx.select({ id: questions.id, d: questions.difficulty }).from(questions).where(inArray(questions.id, queue));
      queue = enragedQueue(queue, new Map(diffs.map((x) => [x.id, x.d])), requeued);
    }
    const status = hp === 0 ? "won" : hit.hearts === 0 ? "fallen" : queue.length === 0 ? "retreated" : "active";

    await tx.insert(attempts).values({
      userId, battleId, questionId, topicId: q.topicId, chosenIndex: choice, correct, xp, redemption, hinted, createdAt: now,
    });
    const xpResult = await grantXp(tx, userId, xp, redemption ? "redemption" : "answer", `battle:${battleId}`);
    const [nb] = await tx.update(battles).set({
      hp, combo, queue, requeued, status, xpEarned: b.xpEarned + xp, endedAt: status === "active" ? null : now,
      hearts: hit.hearts, mana, effects, enraged: b.enraged || enragedNow, questionShownAt: now,
    }).where(eq(battles.id, battleId)).returning();

    const user = await getUser(tx, userId);
    if (combo > user.bestCombo) await tx.update(users).set({ bestCombo: combo }).where(eq(users.id, userId));

    const newTrophies = [];
    if (correct) newTrophies.push(await awardTrophy(tx, userId, "first_blood"));
    if (combo >= 10) newTrophies.push(await awardTrophy(tx, userId, "combo_10"));

    let outcome: Record<string, unknown> | null = null;
    if (status === "won") outcome = await onVictory(tx, userId, nb, newTrophies);

    let daily = null;
    if (status === "won") {
      daily = await checkDailyCompletion(tx, userId);
      if (daily) newTrophies.push(...daily.trophies);
    }

    const finalXp = (await getUser(tx, userId)).xp;
    const before = levelProgress(xpResult.xp - xp);
    const after = levelProgress(finalXp);
    if (after.level >= 5) newTrophies.push(await awardTrophy(tx, userId, "scholar"));

    return {
      correct,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
      xpGained: xp,
      damage,
      crit,
      doubled,
      heartLost: hit.heartLost,
      shieldUsed: hit.shieldUsed,
      enragedNow,
      manaGained: mana - b.mana,
      hinted,
      combo,
      requeued: !correct && requeued.length > b.requeued.length,
      levelUp: after.level > before.level ? { from: before.level, to: after.level, rank: after.rank } : null,
      trophies: newTrophies.filter(Boolean),
      daily,
      outcome,
      battle: await battleView(tx, userId, nb),
    };
  });
}

/** Rewards for winning, by battle kind. */
async function onVictory(tx: Tx, userId: number, b: typeof battles.$inferSelect, newTrophies: unknown[]) {
  const now = clock.now();
  if (b.kind === "final") {
    return { message: "The Exam Castle has fallen. You are ready." };
  }
  const [t] = await tx.select().from(topics).where(eq(topics.id, b.topicId!));
  if (b.kind === "boss") {
    const firstClear = !t.clearedAt;
    if (firstClear) {
      await tx.update(topics).set({ clearedAt: now, reviewStage: 0, nextReviewAt: nextReviewAt(now, 0) }).where(eq(topics.id, t.id));
      newTrophies.push(await awardTrophy(tx, userId, "first_boss"));
      const map = await loadMap(tx, userId);
      const all = map.worlds.flatMap((w) => w.topics);
      if (all.every((x) => x.cleared) && map.exam.daysLeft >= 0) newTrophies.push(await awardTrophy(tx, userId, "exam_ready"));
    }
    return { cleared: true, firstClear, message: firstClear ? `${t.name} is cleared! The next node is open.` : `${t.name} defeated again.` };
  }
  if (b.kind === "review") {
    const stage = t.reviewStage + 1;
    await tx.update(topics).set({ reviewStage: stage, nextReviewAt: nextReviewAt(now, stage) }).where(eq(topics.id, t.id));
    return { reviewStage: stage, message: stage >= RULES.REVIEW_DAYS.length ? "Final patrol done. This topic is locked in." : "Patrol complete." };
  }
  // redemption
  const recent = (await recentResults(tx, userId, [t.id])).get(t.id) ?? [];
  const lifted = !isWeak(recent);
  if (lifted) newTrophies.push(await awardTrophy(tx, userId, "redeemer"));
  return { weakLifted: lifted, message: lifted ? `The curse on ${t.name} is lifted!` : `Good fight — keep going to lift the curse on ${t.name}.` };
}

export async function retreat(db: DB, userId: number, battleId: number) {
  return db.transaction(async (tx) => {
    const b = await findBattleForUpdate(tx, userId, battleId);
    if (b.status !== "active") return battleView(tx, userId, b);
    const [nb] = await tx.update(battles).set({ status: "retreated", endedAt: clock.now() }).where(eq(battles.id, battleId)).returning();
    return battleView(tx, userId, nb);
  });
}

export async function activeBattle(db: Tx, userId: number) {
  const [b] = await db.select().from(battles).where(and(eq(battles.userId, userId), eq(battles.status, "active")))
    .orderBy(desc(battles.createdAt)).limit(1);
  return b ? battleView(db, userId, b) : null;
}

/** Cast a spell with mana. Scry returns the matching flashcard; the others change the battle's effects. */
export async function castSpell(db: DB, userId: number, battleId: number, spell: SpellKey) {
  const res = await db.transaction(async (tx) => {
    const b = await findBattleForUpdate(tx, userId, battleId);
    if (b.status !== "active") throw new HttpError(409, "This battle is already over.", "battle_over");
    if (b.queue.length === 0) throw new HttpError(409, "This battle has no questions left.", "battle_over");
    const cost = SPELLS[spell].cost;
    const [q] = await tx.select().from(questions).where(eq(questions.id, b.queue[0]));
    if (!q) throw new HttpError(404, "Question not found", "not_found");
    const effects = { ...b.effects };
    let card: typeof cards.$inferSelect | null = null;
    if (spell === "scry") {
      card = bestCard(await tx.select().from(cards).where(eq(cards.topicId, q.topicId)), q.prompt, q.explanation);
      if (!card) throw new HttpError(409, "There are no flashcards for this topic to scry.", "no_cards");
    } else if (spell === "banish") {
      if (effects.banished?.questionId === q.id) throw new HttpError(409, "Two wrong answers are already banished.", "already_active");
      effects.banished = { questionId: q.id, options: banishOptions(q.options.length, q.answerIndex) };
    } else if (spell === "shield") {
      if (effects.shield) throw new HttpError(409, "Your shield is already up.", "already_active");
      effects.shield = true;
    } else {
      if (effects.double) throw new HttpError(409, "Double strike is already charged.", "already_active");
      effects.double = true;
    }
    // Checked after "already active" so the player hears the real reason first.
    if (b.mana < cost) {
      throw new HttpError(402, `${SPELLS[spell].name} needs ${cost} mana. Land hits to charge up.`, "not_enough_mana", { need: cost, have: b.mana });
    }
    const [nb] = await tx.update(battles).set({ mana: b.mana - cost, effects }).where(eq(battles.id, battleId)).returning();
    return { spell, card, battle: await battleView(tx, userId, nb) };
  });
  // A card whose deck was never opened hasn't had its picture looked up yet (outside the transaction: it's a web call).
  if (res.card) await resolvePictures(db, [res.card]);
  return { ...res, card: res.card && publicCard(res.card) };
}

/**
 * The client shows the next question (after the player read the explanation): start its crit timer now.
 * Only once per question, so reloading can't restart the clock.
 */
export async function startQuestionTimer(db: DB, userId: number, battleId: number) {
  return db.transaction(async (tx) => {
    const b = await findBattleForUpdate(tx, userId, battleId);
    if (b.status !== "active" || b.queue.length === 0 || b.effects.shown === b.queue[0]) return battleView(tx, userId, b);
    const [nb] = await tx.update(battles).set({ questionShownAt: clock.now(), effects: { ...b.effects, shown: b.queue[0] } })
      .where(eq(battles.id, battleId)).returning();
    return battleView(tx, userId, nb);
  });
}
