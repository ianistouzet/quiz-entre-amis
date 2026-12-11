import { AppError } from "@/lib/errors";
import { bearer, route } from "@/lib/http";
import { uploadQuizImage } from "@/lib/quizzes";

/** Upload one question image (multipart field `file`). */
export const POST = route(async (req, ctx: RouteContext<"/api/quizzes/[id]/images">) => {
  const token = bearer(req);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError(400, "missing_file");
  return uploadQuizImage((await ctx.params).id, token, file);
});
