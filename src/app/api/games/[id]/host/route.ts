import { z } from "zod";
import { hostAction, hostView } from "@/lib/game/service";
import { bearer, body, route } from "@/lib/http";

type Ctx = RouteContext<"/api/games/[id]/host">;

export const GET = route(async (req, ctx: Ctx) => hostView((await ctx.params).id, bearer(req)));

const actionSchema = z.object({
  action: z.enum(["start", "next", "reveal", "board", "replay"]),
  index: z.number().int().min(-1),
});

export const POST = route(async (req, ctx: Ctx) => {
  const token = bearer(req);
  const { action, index } = await body(req, actionSchema);
  return hostAction((await ctx.params).id, token, action, index);
});
