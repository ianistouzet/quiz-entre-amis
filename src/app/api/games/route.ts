import { z } from "zod";
import { startGame } from "@/lib/game/service";
import { bearer, body, route } from "@/lib/http";

/** Open a lobby. Authorized with the quiz's edit token; returns the host token. */
export const POST = route(async (req) => {
  const token = bearer(req);
  const { quizId } = await body(req, z.object({ quizId: z.string() }));
  return startGame(quizId, token);
});
