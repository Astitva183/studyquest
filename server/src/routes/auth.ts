import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/client";
import { users } from "../db/schema";
import { clearSession, requireUser, setSession, uid } from "../lib/auth";
import { HttpError, parse } from "../lib/http";
import { getUser, publicPlayer } from "../services/player";

export const authRouter = Router();

const name = z.string().trim().min(1).max(40);
const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(8, "Password must be at least 8 characters").max(200);

const GUEST_NAMES = ["Wandering Scholar", "Lantern Bearer", "Quiet Owl", "Brave Quill", "Ink Knight", "Star Reader"];

authRouter.post("/register", async (req, res) => {
  const body = parse(z.object({ name, email, password }), req.body);
  const db = getDb();
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email));
  if (exists) throw new HttpError(409, "That email already has a hero. Try logging in.", "email_taken");
  const [u] = await db.insert(users).values({
    name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 10),
  }).returning();
  setSession(res, u.id);
  res.status(201).json({ player: publicPlayer(u) });
});

authRouter.post("/login", async (req, res) => {
  const body = parse(z.object({ email, password: z.string().min(1).max(200) }), req.body);
  const [u] = await getDb().select().from(users).where(eq(users.email, body.email));
  if (!u?.passwordHash || !(await bcrypt.compare(body.password, u.passwordHash))) {
    throw new HttpError(401, "Wrong email or password.", "bad_credentials");
  }
  setSession(res, u.id);
  res.json({ player: publicPlayer(u) });
});

/** One-click play for judges and first-time visitors. */
authRouter.post("/guest", async (req, res) => {
  const body = parse(z.object({ name: name.optional() }).default({}), req.body ?? {});
  const fallback = `${GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)]} #${Math.floor(100 + Math.random() * 900)}`;
  const [u] = await getDb().insert(users).values({ name: body.name ?? fallback, isGuest: true }).returning();
  setSession(res, u.id);
  res.status(201).json({ player: publicPlayer(u) });
});

/** Turn a guest save into a real account, keeping all progress. */
authRouter.post("/claim", requireUser, async (req, res) => {
  const body = parse(z.object({ email, password, name: name.optional() }), req.body);
  const db = getDb();
  const me = await getUser(db, uid(req));
  if (!me.isGuest) throw new HttpError(400, "This hero already has an account.", "not_guest");
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email));
  if (exists) throw new HttpError(409, "That email already has a hero.", "email_taken");
  const [u] = await db.update(users).set({
    email: body.email, passwordHash: await bcrypt.hash(body.password, 10), isGuest: false, name: body.name ?? me.name,
  }).where(eq(users.id, me.id)).returning();
  res.json({ player: publicPlayer(u) });
});

authRouter.post("/logout", (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireUser, async (req, res) => {
  res.json({ player: publicPlayer(await getUser(getDb(), uid(req))) });
});
