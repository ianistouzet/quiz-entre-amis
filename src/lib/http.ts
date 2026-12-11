import "server-only";
import type { z } from "zod";
import { AppError } from "./errors";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Wraps a route handler: JSON responses, never cached, and errors mapped to
 * `{ error: code }`. Unexpected errors are logged and hidden from the caller.
 */
export function route<Ctx>(handler: (req: Request, ctx: Ctx) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      return Response.json(await handler(req, ctx), { headers: NO_STORE });
    } catch (e) {
      if (e instanceof AppError) return Response.json({ error: e.code }, { status: e.status, headers: NO_STORE });
      console.error(e);
      return Response.json({ error: "server_error" }, { status: 500, headers: NO_STORE });
    }
  };
}

/** Secrets travel in the Authorization header, never in URLs. */
export function bearer(req: Request): string {
  const m = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{16,128})$/);
  if (!m) throw new AppError(401, "missing_token");
  return m[1];
}

export async function body<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const raw = await req.json().catch(() => {
    throw new AppError(400, "invalid_json");
  });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new AppError(400, "bad_request", parsed.error.issues[0]?.message);
  return parsed.data;
}
