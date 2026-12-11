import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { HttpError } from "./http";

export const COOKIE = "sq_token";
const MAX_AGE_S = 60 * 60 * 24 * 30;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { userId?: number }
  }
}

export function setSession(res: Response, userId: number) {
  const token = jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: MAX_AGE_S });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProd,
    maxAge: MAX_AGE_S * 1000,
    path: "/",
  });
  return token;
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/" });
}

/** Accepts the httpOnly cookie, or `Authorization: Bearer <token>` (handy for scripts/tests). */
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = req.cookies?.[COOKIE] ?? (header?.startsWith("Bearer ") ? header.slice(7) : undefined);
  if (!token) return next(new HttpError(401, "Please log in or play as a guest.", "unauthenticated"));
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { sub?: unknown };
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0) {
      return next(new HttpError(401, "Your session expired. Please log in again.", "unauthenticated"));
    }
    req.userId = id;
    next();
  } catch {
    next(new HttpError(401, "Your session expired. Please log in again.", "unauthenticated"));
  }
}

export function uid(req: Request): number {
  if (!req.userId) throw new HttpError(401, "Not logged in", "unauthenticated");
  return req.userId;
}
