import { z } from "zod";
import { submitAnswer } from "@/lib/game/service";
import { bearer, body, route } from "@/lib/http";

const answerSchema = z.object({ index: z.number().int().min(0), choice: z.number().int().min(0).max(3) });

export const POST = route(async (req, ctx: RouteContext<"/api/games/[id]/answer">) => {
  const token = bearer(req);
  const { index, choice } = await body(req, answerSchema);
  return submitAnswer((await ctx.params).id, token, index, choice);
});
