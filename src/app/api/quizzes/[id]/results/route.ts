import { bearer, route } from "@/lib/http";
import { quizResults } from "@/lib/quizzes";

export const GET = route(async (req, ctx: RouteContext<"/api/quizzes/[id]/results">) =>
  quizResults((await ctx.params).id, bearer(req)),
);
