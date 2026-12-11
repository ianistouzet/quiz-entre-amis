import { notFound } from "next/navigation";
import { MyQuizzes } from "@/components/QuizHome";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function QuizzesPage({ params }: PageProps<"/[lang]/quizzes">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return <MyQuizzes lang={lang} t={{ quizzes: t.quizzes, home: t.home, common: t.common }} />;
}
