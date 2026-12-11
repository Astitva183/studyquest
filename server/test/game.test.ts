import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import type TestAgent from "supertest/lib/agent";
import { config } from "../src/config";
import { getDb } from "../src/db/client";
import { battles, questions } from "../src/db/schema";
import { clock, toDay } from "../src/lib/clock";
import { leaksAnswer } from "../src/services/hints";
import { setupApp } from "./helpers";

const t = setupApp();
const inDays = (n: number) => toDay(new Date(clock.now().getTime() + n * 86_400_000));

async function correctIndex(questionId: number) {
  const [q] = await getDb().select().from(questions).where(eq(questions.id, questionId));
  return q.answerIndex;
}

/** Answer the current question right (or wrong). */
async function play(a: InstanceType<typeof TestAgent>, battleId: number, right: boolean) {
  const b = (await a.get(`/api/battles/${battleId}`)).body;
  const ans = await correctIndex(b.current.id);
  const choice = right ? ans : (ans + 1) % 4;
  const r = await a.post(`/api/battles/${battleId}/answer`).send({ questionId: b.current.id, choice });
  expect(r.status).toBe(200);
  return r.body;
}

/** Fight until the boss falls or the questions run out. */
async function winBattle(a: InstanceType<typeof TestAgent>, battleId: number) {
  let last;
  do last = await play(a, battleId, true); while (last.battle.status === "active");
  return last;
}

async function newPlayerWithQuest(daysToExam = 6) {
  const a = t.agent();
  await a.post("/api/auth/guest").send({ name: "Tester" });
  const q = await a.post("/api/quests").send({ demo: true, examDate: inDays(daysToExam) });
  expect(q.status).toBe(201);
  return { a, map: q.body.map };
}

describe("quest setup", () => {
  it("no quest yet → 404 no_quest", async () => {
    const a = t.agent();
    await a.post("/api/auth/guest").send({});
    const r = await a.get("/api/map");
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("no_quest");
  });

  it("rejects an exam in the past or an invalid calendar date", async () => {
    const a = t.agent();
    await a.post("/api/auth/guest").send({});
    expect((await a.post("/api/quests").send({ demo: true, examDate: inDays(-1) })).status).toBe(400);
    expect((await a.post("/api/quests").send({ demo: true, examDate: "2026-02-30" })).status).toBe(400);
    expect((await a.post("/api/quests").send({ demo: true, examDate: "2099-13-45" })).status).toBe(400);
  });

  it("rejects corrupted PDFs cleanly with 400", async () => {
    const a = t.agent();
    await a.post("/api/auth/guest").send({});
    const r = await a.post("/api/quests")
      .field("examDate", inDays(5))
      .field("subject", "Bio")
      .attach("file", Buffer.from("not a real pdf"), { filename: "broken.pdf", contentType: "application/pdf" });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("bad_pdf");
  });

  it("demo quest builds the Cell Biology map with the right locks", async () => {
    const { map } = await newPlayerWithQuest();
    expect(map.exam.subject).toBe("Cell Biology");
    expect(map.exam.daysLeft).toBe(6);
    expect(map.worlds.map((w: { name: string }) => w.name)).toEqual(["The Cell Coast", "The Energy Highlands", "Division Peaks"]);
    const [w0, w1] = map.worlds;
    expect(w0.open).toBe(true);
    expect(w0.topics.map((x: { state: string }) => x.state)).toEqual(["open", "locked", "locked"]);
    expect(w1.open).toBe(false);
    expect(map.finalBossOpen).toBe(false);
    expect(map.readiness).toBe(0);
  });

  it("notes with no AI key fall back to demo content", async () => {
    const a = t.agent();
    await a.post("/api/auth/guest").send({});
    const r = await a.post("/api/quests").send({ subject: "Physics", notes: "Newton's laws...", examDate: inDays(10) });
    expect(r.status).toBe(201);
    expect(r.body.provider).toBe("demo");
  });

  it("daily goal = ceil(topics left ÷ days left)", async () => {
    const { a } = await newPlayerWithQuest(6);
    const today = (await a.get("/api/today")).body;
    expect(today.dailyQuest.goal).toBe(2); // 7 topics / 6 days
    expect(today.dailyQuest.items.map((i: { name: string }) => i.name)).toEqual(["Cell Wall Cove", "Membrane Woods"]);
    expect(today.dailyStreak).toBe(0);
  });
});

describe("flashcards", () => {
  it("+2 XP for a new card, nothing the second time, tough flag, locked topics refused", async () => {
    const { a, map } = await newPlayerWithQuest();
    const [first, second] = map.worlds[0].topics;
    const list = (await a.get(`/api/topics/${first.id}/cards`)).body;
    expect(list.cards.length).toBe(4);
    const c = list.cards[0];
    expect((await a.post(`/api/cards/${c.id}/seen`)).body.xpGained).toBe(2);
    expect((await a.post(`/api/cards/${c.id}/seen`)).body.xpGained).toBe(0);
    expect((await a.post(`/api/cards/${c.id}/tough`).send({ tough: true })).body.card.tough).toBe(true);
    expect((await a.get(`/api/topics/${second.id}/cards`)).status).toBe(409);
  });

  it("cards carry picture cues: AI drawings now, found pictures once and then from the database", async () => {
    const { a, map } = await newPlayerWithQuest();
    const topicId = map.worlds[0].topics[0].id;

    // Lookup is off in tests by default: only the hand-drawn demo diagram shows, raw fields stay private.
    const off = (await a.get(`/api/topics/${topicId}/cards`)).body.cards;
    const turgor = off.find((c: { front: string }) => c.front === "Turgor pressure");
    expect(turgor.visual.kind).toBe("svg");
    expect(turgor.visual.svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(off.find((c: { front: string }) => c.front === "Cell wall").visual).toBeNull();
    expect(turgor).not.toHaveProperty("visualQuery");

    // With lookup on, each card without a drawing is searched once; the result is saved.
    config.images.enabled = true;
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify({
      query: { pages: [{ index: 1, title: `File:${new URL(url).searchParams.get("gsrsearch")}-en.svg`,
        imageinfo: [{ mime: "image/svg+xml", url: "https://upload.example/full.svg", thumburl: "https://upload.example/thumb.png",
          descriptionurl: "https://commons.example/file", extmetadata: { Artist: { value: '<a href="x">Kelvin</a>' }, LicenseShortName: { value: "CC BY-SA 4.0" } } }] }] },
    })));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const on = (await a.get(`/api/topics/${topicId}/cards`)).body.cards;
      const wall = on.find((c: { front: string }) => c.front === "Cell wall");
      expect(wall.visual).toMatchObject({ kind: "image", source: "wikimedia", url: "https://upload.example/thumb.png", author: "Kelvin", license: "CC BY-SA 4.0" });
      expect(on.find((c: { front: string }) => c.front === "Turgor pressure").visual.kind).toBe("svg"); // drawing kept
      expect(fetchMock).toHaveBeenCalledTimes(3); // 4 cards, one already drawn
      await a.get(`/api/topics/${topicId}/cards`);
      expect(fetchMock).toHaveBeenCalledTimes(3); // cached
      // the picture survives the other card endpoints
      expect((await a.post(`/api/cards/${wall.id}/seen`)).body.card.visual.kind).toBe("image");
    } finally {
      config.images.enabled = false;
      vi.unstubAllGlobals();
    }
  });

  it("another player can't touch my cards", async () => {
    const { a, map } = await newPlayerWithQuest();
    const card = (await a.get(`/api/topics/${map.worlds[0].topics[0].id}/cards`)).body.cards[0];
    const other = t.agent();
    await other.post("/api/auth/guest").send({});
    await other.post("/api/quests").send({ demo: true, examDate: inDays(5) });
    expect((await other.post(`/api/cards/${card.id}/seen`)).status).toBe(404);
  });
});

describe("battles", () => {
  it("XP follows the formula, wrong answers requeue, the boss falls and the next node opens", async () => {
    const { a, map } = await newPlayerWithQuest();
    const topic = map.worlds[0].topics[0];
    const start = await a.post("/api/battles").send({ kind: "boss", topicId: topic.id });
    expect(start.status).toBe(201);
    expect(start.body.maxHp).toBeLessThanOrEqual(100);
    expect(start.body.current.options).toHaveLength(4);
    expect(start.body.current).not.toHaveProperty("answerIndex");
    const id = start.body.id;

    // Wrong first: no XP, combo 0, question comes back at the end.
    const miss = await play(a, id, false);
    expect(miss).toMatchObject({ correct: false, xpGained: 0, combo: 0, requeued: true });

    // Right answers: 10 × difficulty × (1 + 0.1 × prior streak).
    let combo = 0;
    let last;
    do {
      const before = (await a.get(`/api/battles/${id}`)).body;
      const [q] = await getDb().select().from(questions).where(eq(questions.id, before.current.id));
      last = await play(a, id, true);
      expect(last.xpGained).toBe(Math.round(10 * q.difficulty * Math.min(2, 1 + 0.1 * combo)));
      // Answered instantly, so every hit lands inside the crit window: ×1.5 damage, XP unchanged.
      expect(last.crit).toBe(true);
      expect(last.damage).toBe(Math.round(last.xpGained * 1.5));
      combo += 1;
      expect(last.combo).toBe(combo);
    } while (last.battle.status === "active");

    expect(last.battle.status).toBe("won");
    expect(last.outcome).toMatchObject({ cleared: true, firstClear: true });
    expect(last.trophies.map((x: { key: string }) => x.key)).toContain("first_boss");

    const after = (await a.get("/api/map")).body;
    expect(after.worlds[0].topics.map((x: { state: string }) => x.state).slice(0, 2)).toEqual(["cleared", "open"]);
    const today = (await a.get("/api/today")).body;
    expect(today.dailyQuest.items[0].done).toBe(true);
    expect(today.dailyQuest.completed).toBe(false);
  });

  it("locked topics and the final boss are refused", async () => {
    const { a, map } = await newPlayerWithQuest();
    expect((await a.post("/api/battles").send({ kind: "boss", topicId: map.worlds[0].topics[1].id })).status).toBe(409);
    expect((await a.post("/api/battles").send({ kind: "final" })).status).toBe(409);
  });

  it("out-of-order answers are refused; retreat ends the battle", async () => {
    const { a, map } = await newPlayerWithQuest();
    const b = (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[0].id })).body;
    const wrongQ = b.current.id + 9999;
    expect((await a.post(`/api/battles/${b.id}/answer`).send({ questionId: wrongQ, choice: 0 })).status).toBe(409);
    expect((await a.post(`/api/battles/${b.id}/retreat`)).body.status).toBe("retreated");
    expect((await a.get("/api/battles/active")).body.battle).toBeNull();
  });

  it("finishing today's quests pays the daily bonus and starts the streak", async () => {
    const { a, map } = await newPlayerWithQuest(6);
    const [t0, t1] = map.worlds[0].topics;
    await winBattle(a, (await a.post("/api/battles").send({ topicId: t0.id })).body.id);
    const xpBefore = (await a.get("/api/auth/me")).body.player.xp;
    const last = await winBattle(a, (await a.post("/api/battles").send({ topicId: t1.id })).body.id);
    expect(last.daily).toMatchObject({ bonus: 50, dailyStreak: 1 });
    const me = (await a.get("/api/auth/me")).body.player;
    expect(me.xp).toBe(xpBefore + last.battle.xpEarned + 50);
    expect(me.dailyStreak).toBe(1);
  });
});

describe("hints", () => {
  it("costs 20 XP, max 3 tiers, and a hinted correct answer holds the combo", async () => {
    const { a, map } = await newPlayerWithQuest();
    const [t0, t1] = map.worlds[0].topics;
    await winBattle(a, (await a.post("/api/battles").send({ topicId: t0.id })).body.id); // earn XP

    const b = (await a.post("/api/battles").send({ topicId: t1.id })).body;
    await play(a, b.id, true);
    await play(a, b.id, true); // combo 2
    const xp0 = (await a.get("/api/auth/me")).body.player.xp;

    const h1 = await a.post(`/api/battles/${b.id}/hint`).send({});
    expect(h1.status).toBe(200);
    expect(h1.body.hint).toMatchObject({ tier: 1, cost: 20, provider: "demo" });
    expect(h1.body.xp).toBe(xp0 - 20);
    const q = (await a.get(`/api/battles/${b.id}`)).body.current;
    const answerText = q.options[await correctIndex(q.id)];
    await a.post(`/api/battles/${b.id}/hint`).send({});
    const h3 = await a.post(`/api/battles/${b.id}/hint`).send({});
    expect(h3.body.hint.tier).toBe(3);
    expect(h3.body.battle.current.hints).toHaveLength(3);
    for (const h of h3.body.battle.current.hints) expect(leaksAnswer(h.text, answerText, q.prompt)).toBe(false);
    expect((await a.post(`/api/battles/${b.id}/hint`).send({})).status).toBe(409);

    const r = await play(a, b.id, true);
    expect(r).toMatchObject({ correct: true, hinted: true, combo: 2 });
  });

  it("refused without enough XP", async () => {
    const { a, map } = await newPlayerWithQuest();
    const b = (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[0].id })).body;
    const r = await a.post(`/api/battles/${b.id}/hint`).send({});
    expect(r.status).toBe(402);
    expect(r.body.error.code).toBe("not_enough_xp");
  });
});

describe("battle feel: hearts, crits, enrage and spells", () => {
  async function fight() {
    const { a, map } = await newPlayerWithQuest();
    const b = (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[0].id })).body;
    return { a, b, id: b.id as number };
  }
  const cast = (a: InstanceType<typeof TestAgent>, id: number, spell: string) => a.post(`/api/battles/${id}/spell`).send({ spell });

  it("starts with 3 hearts and 1 mana; each miss costs a heart; 0 hearts = fallen, XP kept", async () => {
    const { a, b, id } = await fight();
    expect(b).toMatchObject({ hearts: 3, maxHearts: 3, mana: 1, maxMana: 6, enraged: false, shield: false, double: false });
    const hit = await play(a, id, true);
    expect(hit.manaGained).toBe(2); // +1 hit, +1 crit
    expect((await play(a, id, false))).toMatchObject({ heartLost: true, battle: { hearts: 2 } });
    await play(a, id, false);
    const last = await play(a, id, false);
    expect(last.battle).toMatchObject({ status: "fallen", hearts: 0, xpEarned: hit.xpGained });
    expect((await a.post(`/api/battles/${id}/answer`).send({ questionId: last.battle.current?.id ?? 1, choice: 0 })).status).toBe(409);
  });

  it("slow answers don't crit; hints rule out the crit", async () => {
    const { a, b, id } = await fight();
    expect(b.current.crit.msLeft).toBeGreaterThan(8000);
    clock.travelMs(60_000);
    expect((await a.get(`/api/battles/${id}`)).body.current.crit.msLeft).toBe(0);
    const slow = await play(a, id, true);
    expect(slow).toMatchObject({ crit: false, manaGained: 1 });
    expect(slow.damage).toBe(slow.xpGained);
  });

  it("the next question's timer starts when the client shows it, once", async () => {
    const { a, id } = await fight();
    await play(a, id, true);
    clock.travelMs(60_000); // reading the explanation
    expect((await a.get(`/api/battles/${id}`)).body.current.crit.msLeft).toBe(0);
    const started = (await a.post(`/api/battles/${id}/timer`)).body;
    expect(started.current.crit.msLeft).toBeGreaterThan(8000);
    clock.travelMs(60_000);
    expect((await a.post(`/api/battles/${id}/timer`)).body.current.crit.msLeft).toBe(0); // can't restart it
  });

  it("shield blocks one strike; double strike doubles the next hit; spells cost mana", async () => {
    const { a, id } = await fight();
    expect((await cast(a, id, "double")).status).toBe(402); // 1 mana, needs 3
    await play(a, id, true); // mana 3
    const s = await cast(a, id, "shield");
    expect(s.body.battle).toMatchObject({ mana: 1, shield: true });
    expect((await cast(a, id, "shield")).status).toBe(409);
    const blocked = await play(a, id, false);
    expect(blocked).toMatchObject({ shieldUsed: true, heartLost: false, battle: { hearts: 3, shield: false } });
    await play(a, id, true); // mana 3
    expect((await cast(a, id, "double")).body.battle).toMatchObject({ mana: 0, double: true });
    const big = await play(a, id, true);
    expect(big).toMatchObject({ doubled: true, crit: true, battle: { double: false } });
    expect(big.damage).toBe(Math.round(big.xpGained * 1.5 * 2));
  });

  it("banish removes two wrong options; scry shows the matching flashcard", async () => {
    const { a, b, id } = await fight();
    const [q] = await getDb().select().from(questions).where(eq(questions.id, b.current.id));
    await play(a, id, true); // mana 3
    const cur = (await a.get(`/api/battles/${id}`)).body.current;
    const [q2] = await getDb().select().from(questions).where(eq(questions.id, cur.id));
    const ban = (await cast(a, id, "banish")).body.battle.current.banished;
    expect(ban).toHaveLength(2);
    expect(ban).not.toContain(q2.answerIndex);
    expect((await cast(a, id, "banish")).status).toBe(409);
    const scry = (await cast(a, id, "scry")).body;
    expect(scry.card).toMatchObject({ topicId: q.topicId });
    expect(scry.card.front).toBeTruthy();
    expect(scry.battle.mana).toBe(0);
  });

  it("the boss enrages once below half HP and the hardest questions come next", async () => {
    const { a, id } = await fight();
    let r;
    do r = await play(a, id, true); while (!r.enragedNow && r.battle.status === "active");
    if (r.battle.status === "active") {
      expect(r.battle.enraged).toBe(true);
      expect(r.battle.hp).toBeLessThanOrEqual(r.battle.maxHp / 2);
      const rows = await getDb().select().from(battles).where(eq(battles.id, id));
      const diffs = await Promise.all(rows[0].queue.map(async (qid) => (await getDb().select().from(questions).where(eq(questions.id, qid)))[0].difficulty));
      expect(diffs).toEqual([...diffs].sort((x, y) => y - x));
      expect((await play(a, id, true)).enragedNow).toBe(false); // only once
    }
  });
});

describe("weak topics, redemption and reviews", () => {
  it("<60% accuracy marks a topic weak; redemption pays 1.5× and can lift it", async () => {
    const { a, map } = await newPlayerWithQuest();
    const t0 = map.worlds[0].topics[0];
    const b = (await a.post("/api/battles").send({ topicId: t0.id })).body;
    for (let i = 0; i < 3; i++) await play(a, b.id, false); // the third miss knocks out the last heart
    expect((await a.get(`/api/battles/${b.id}`)).body.status).toBe("fallen");

    let node = (await a.get("/api/map")).body.worlds[0].topics[0];
    expect(node.state).toBe("weak");
    expect((await a.get("/api/today")).body.redemptions[0].topicId).toBe(t0.id);

    const r = (await a.post("/api/battles").send({ kind: "redemption", topicId: t0.id })).body;
    expect(r.kind).toBe("redemption");
    const [q] = await getDb().select().from(questions).where(eq(questions.id, r.current.id));
    const first = await play(a, r.id, true);
    expect(first.xpGained).toBe(Math.round(10 * q.difficulty * 1.5));

    let last = first;
    while (last.battle.status === "active") last = await play(a, r.id, true);
    // 3 misses then hits: lifted once accuracy over the last 10 is ≥ 60%.
    node = (await a.get("/api/map")).body.worlds[0].topics[0];
    if (last.battle.status === "won") expect(last.outcome.weakLifted).toBe(node.state !== "weak");
  });

  it("redemption is refused when the topic isn't weak", async () => {
    const { a, map } = await newPlayerWithQuest();
    expect((await a.post("/api/battles").send({ kind: "redemption", topicId: map.worlds[0].topics[0].id })).status).toBe(409);
  });

  it("a cleared topic comes back for review after 1 day", async () => {
    const { a, map } = await newPlayerWithQuest();
    const t0 = map.worlds[0].topics[0];
    await winBattle(a, (await a.post("/api/battles").send({ topicId: t0.id })).body.id);
    expect((await a.post("/api/battles").send({ kind: "review", topicId: t0.id })).status).toBe(409);

    clock.travelDays(1);
    try {
      expect((await a.get("/api/today")).body.reviews.map((r: { topicId: number }) => r.topicId)).toContain(t0.id);
      const rv = (await a.post("/api/battles").send({ kind: "review", topicId: t0.id })).body;
      expect(rv.maxHp).toBeLessThanOrEqual(50);
      const last = await winBattle(a, rv.id);
      expect(last.outcome.reviewStage).toBe(1);
      expect((await a.get("/api/today")).body.reviews).toHaveLength(0);
    } finally {
      clock.reset();
    }
  });
});

describe("profile & settings", () => {
  it("profile shows totals, XP by day and trophies", async () => {
    const { a, map } = await newPlayerWithQuest();
    await winBattle(a, (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[0].id })).body.id);
    const p = (await a.get("/api/profile")).body;
    expect(p.totals.answered).toBeGreaterThan(0);
    expect(p.xpByDay).toHaveLength(14);
    expect(p.xpByDay.at(-1).xp).toBe(p.player.xp);
    expect(p.trophies.find((x: { key: string }) => x.key === "first_blood").earned).toBe(true);
  });

  it("only configured AI providers can be selected", async () => {
    const { a } = await newPlayerWithQuest();
    const list = (await a.get("/api/ai/providers")).body.providers.map((p: { name: string }) => p.name);
    expect(list).toContain("demo");
    expect((await a.patch("/api/settings").send({ aiProvider: "demo" })).body.player.aiProvider).toBe("demo");
    if (!list.includes("claude")) expect((await a.patch("/api/settings").send({ aiProvider: "claude" })).status).toBe(400);
  });
});

describe("concurrency and state integrity regressions", () => {
  it("concurrent card flips only award +2 XP once", async () => {
    const { a, map } = await newPlayerWithQuest();
    const list = (await a.get(`/api/topics/${map.worlds[0].topics[0].id}/cards`)).body;
    const cardId = list.cards[0].id;
    const [r1, r2] = await Promise.all([
      a.post(`/api/cards/${cardId}/seen`),
      a.post(`/api/cards/${cardId}/seen`),
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.xpGained + r2.body.xpGained).toBe(2);
    expect((await a.get("/api/auth/me")).body.player.xp).toBe(2);
  });

  it("concurrent answers on the same question cannot award duplicate XP", async () => {
    const { a, map } = await newPlayerWithQuest();
    const b = (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[0].id })).body;
    const ans = await correctIndex(b.current.id);
    const [r1, r2] = await Promise.all([
      a.post(`/api/battles/${b.id}/answer`).send({ questionId: b.current.id, choice: ans }),
      a.post(`/api/battles/${b.id}/answer`).send({ questionId: b.current.id, choice: ans }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);
    const ok = r1.status === 200 ? r1.body : r2.body;
    expect((await a.get("/api/auth/me")).body.player.xp).toBe(ok.xpGained);
  });

  it("concurrent timer + spell calls preserve both timer state and active effects", async () => {
    const { a, map } = await newPlayerWithQuest();
    const b = (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[0].id })).body;
    await play(a, b.id, true); // mana = 3
    const [timerRes, spellRes] = await Promise.all([
      a.post(`/api/battles/${b.id}/timer`),
      a.post(`/api/battles/${b.id}/spell`).send({ spell: "shield" }),
    ]);
    expect(timerRes.status).toBe(200);
    expect(spellRes.status).toBe(200);
    const latest = (await a.get(`/api/battles/${b.id}`)).body;
    expect(latest.shield).toBe(true);
    expect(latest.current.crit.msLeft).toBeGreaterThan(0);
    const [row] = await getDb().select().from(battles).where(eq(battles.id, b.id));
    expect(row.effects.shown).toBe(latest.current.id);
    expect(row.effects.shield).toBe(true);
  });

  it("spending XP on a hint never re-locks a world unlocked at level 2", async () => {
    const { a, map } = await newPlayerWithQuest();
    const { grantXp } = await import("../src/services/player");
    const me = (await a.get("/api/auth/me")).body.player;
    // Reach 505 XP (level 2 -> unlocks world 2)
    await grantXp(getDb(), me.id, 505 - me.xp, "answer", "test");
    const openMap = (await a.get("/api/map")).body;
    expect(openMap.worlds[1].open).toBe(true);
    const w1t0 = openMap.worlds[1].topics[0];
    expect(w1t0.state).toBe("open");

    // Start battle on world 2 topic 0 and spend 20 XP on a hint (505 -> 485 XP, level 1)
    const b = (await a.post("/api/battles").send({ topicId: w1t0.id })).body;
    const h = await a.post(`/api/battles/${b.id}/hint`).send({});
    expect(h.status).toBe(200);
    expect(h.body.xp).toBe(485);

    const afterMap = (await a.get("/api/map")).body;
    expect(afterMap.worlds[1].open).toBe(true);
    expect(afterMap.worlds[1].topics[0].state).not.toBe("locked");
  });

  it("today keeps a weak topic marked incomplete until redemption lifts the curse", async () => {
    const { a, map } = await newPlayerWithQuest(6);
    const t0 = map.worlds[0].topics[0];
    // 5 misses across two fights, then win a redemption round with 3 hits (3/8 = 37.5% < 60%)
    const b1 = (await a.post("/api/battles").send({ topicId: t0.id })).body;
    for (let i = 0; i < 3; i++) await play(a, b1.id, false);
    const r1 = (await a.post("/api/battles").send({ kind: "redemption", topicId: t0.id })).body;
    await play(a, r1.id, false);
    await play(a, r1.id, false);
    let last = await play(a, r1.id, true);
    while (last.battle.status === "active") last = await play(a, r1.id, true);
    if (!last.outcome.weakLifted) {
      const today = (await a.get("/api/today")).body;
      expect(today.dailyQuest.items[0]).toMatchObject({ topicId: t0.id, kind: "redemption", done: false });
      expect(today.dailyQuest.completed).toBe(false);
    }
  });

  it("slow AI hint cannot charge XP if the question was already answered in the meantime", async () => {
    const { registerProvider } = await import("../src/ai/index");
    const { demoProvider } = await import("../src/ai/demo");
    const { a, map } = await newPlayerWithQuest();
    const t0 = map.worlds[0].topics[0];
    await winBattle(a, (await a.post("/api/battles").send({ topicId: t0.id })).body.id);

    let releaseHint!: () => void;
    const hintPaused = new Promise<void>((res) => { releaseHint = res; });
    registerProvider({
      name: "gemini",
      label: "Slow Mock",
      generateQuest: demoProvider.generateQuest,
      generateQuestions: demoProvider.generateQuestions,
      hint: async (input) => {
        await hintPaused;
        return demoProvider.hint(input);
      },
    });
    await a.patch("/api/settings").send({ aiProvider: "gemini" });

    const b = (await a.post("/api/battles").send({ topicId: map.worlds[0].topics[1].id })).body;
    const xpBefore = (await a.get("/api/auth/me")).body.player.xp;
    const hintReq = a.post(`/api/battles/${b.id}/hint`).send({}).then((r) => r);
    // Wait a tick for buyHint to enter the AI call, then answer the question first
    await new Promise((r) => setTimeout(r, 20));
    const ans = await play(a, b.id, true);
    releaseHint();
    const hintRes = await hintReq;
    expect(hintRes.status).toBe(409);
    expect(hintRes.body.error.code).toBe("out_of_order");
    expect((await a.get("/api/auth/me")).body.player.xp).toBe(xpBefore + ans.xpGained);
  });
});
