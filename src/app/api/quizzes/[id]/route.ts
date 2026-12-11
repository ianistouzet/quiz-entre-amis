import { bearer, route } from "@/lib/http";
import { getQuiz, saveQuiz } from "@/lib/quizzes";

type Ctx = RouteContext<"/api/quizzes/[id]">;

export const GET = route(async (req, ctx: Ctx) => getQuiz((await ctx.params).id, bearer(req)));

export const PUT = route(async (req, ctx: Ctx) => {
  const input = await req.json().catch(() => null);
  return saveQuiz((await ctx.params).id, bearer(req), input);
});
