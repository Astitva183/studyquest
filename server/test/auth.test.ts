import { describe, expect, it } from "vitest";
import { setupApp } from "./helpers";

const t = setupApp();

describe("auth", () => {
  it("health reports the embedded db", async () => {
    const r = await t.req().get("/api/health");
    expect(r.body).toEqual({ ok: true, db: "pglite" });
  });

  it("register → me → logout → login", async () => {
    const a = t.agent();
    const reg = await a.post("/api/auth/register").send({ name: "Asha", email: "Asha@Example.com", password: "secret-pass" });
    expect(reg.status).toBe(201);
    expect(reg.body.player).toMatchObject({ name: "Asha", email: "asha@example.com", xp: 0, level: 1, rank: "Novice" });
    expect(reg.headers["set-cookie"][0]).toMatch(/sq_token=.*HttpOnly/);

    expect((await a.get("/api/auth/me")).body.player.name).toBe("Asha");
    await a.post("/api/auth/logout");
    expect((await a.get("/api/auth/me")).status).toBe(401);

    expect((await a.post("/api/auth/login").send({ email: "asha@example.com", password: "nope-nope" })).status).toBe(401);
    const ok = await a.post("/api/auth/login").send({ email: "asha@example.com", password: "secret-pass" });
    expect(ok.status).toBe(200);
  });

  it("rejects duplicates and bad input", async () => {
    const r1 = await t.req().post("/api/auth/register").send({ name: "B", email: "asha@example.com", password: "12345678" });
    expect(r1.status).toBe(409);
    const r2 = await t.req().post("/api/auth/register").send({ name: "B", email: "not-an-email", password: "123" });
    expect(r2.status).toBe(400);
    expect(r2.body.error.issues.length).toBeGreaterThan(0);
  });

  it("guest play, then claim the save", async () => {
    const g = t.agent();
    const r = await g.post("/api/auth/guest").send({});
    expect(r.status).toBe(201);
    expect(r.body.player.isGuest).toBe(true);
    const c = await g.post("/api/auth/claim").send({ email: "guest@example.com", password: "password1" });
    expect(c.body.player).toMatchObject({ isGuest: false, email: "guest@example.com" });
  });

  it("unknown api route is a JSON 404", async () => {
    const r = await t.req().get("/api/nope");
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("not_found");
  });

  it("rejects non-integer jwt subjects with 401", async () => {
    const jwt = (await import("jsonwebtoken")).default;
    const { config } = await import("../src/config");
    const badToken = jwt.sign({ sub: "1.5" }, config.jwtSecret);
    const r = await t.req().get("/api/auth/me").set("Authorization", `Bearer ${badToken}`);
    expect(r.status).toBe(401);
  });
});
