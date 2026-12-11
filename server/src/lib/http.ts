import type { ErrorRequestHandler, Request } from "express";
import { z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code = "error", public extra?: Record<string, unknown>) {
    super(message);
  }
}

export const notFound = (what = "Not found") => new HttpError(404, what, "not_found");

/** Parse and validate a request body/query with zod; throws a 400 with the issues. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpError(400, "Invalid request", "invalid_request", {
      issues: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  return r.data;
}

export function intParam(req: Request, name: string): number {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Bad ${name}`, "invalid_request");
  return n;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, ...err.extra } });
    return;
  }
  if (err?.type === "entity.too.large" || err?.code === "LIMIT_FILE_SIZE") {
    res.status(413).json({ error: { code: "too_large", message: "That upload is too large." } });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "invalid_json", message: "Body is not valid JSON." } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "server_error", message: "Something went wrong." } });
};
