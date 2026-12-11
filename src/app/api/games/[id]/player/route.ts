import { playerView } from "@/lib/game/service";
import { bearer, route } from "@/lib/http";

export const GET = route(async (req, ctx: RouteContext<"/api/games/[id]/player">) =>
  playerView((await ctx.params).id, bearer(req)),
);
