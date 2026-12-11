import { notFound } from "next/navigation";
import { CreateQuiz } from "@/components/QuizHome";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function NewQuiz({ params }: PageProps<"/[lang]/quiz/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return <CreateQuiz lang={lang} t={{ quiz: t.quiz, common: t.common, host: t.host, editor: t.editor, results: t.results }} />;
}
