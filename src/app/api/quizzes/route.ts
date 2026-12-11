import { z } from "zod";
import { body, route } from "@/lib/http";
import { createQuiz } from "@/lib/quizzes";

/** Create a quiz. The edit token in the response is the only copy: it becomes the edit link. */
export const POST = route(async (req) => {
  const { locale } = await body(req, z.object({ locale: z.enum(["fr", "en"]) }));
  return createQuiz(locale);
});
