import { z } from "zod";
import { joinGame } from "@/lib/game/service";
import { body, route } from "@/lib/http";

/** Join with a PIN and nickname; returns the player's reconnection token. */
export const POST = route(async (req) => {
  const { pin, name } = await body(req, z.object({ pin: z.string(), name: z.string() }));
  return joinGame(pin, name);
});
