import { QuizHome } from "@/components/QuizHome";
import { withParams } from "@/i18n/page";

export default function QuizPage({ params }: PageProps<"/[lang]/quiz/[id]">) {
  return withParams(params, ({ lang, t, params }) => (
    <QuizHome lang={lang} id={params.id} t={{ quiz: t.quiz, common: t.common, host: t.host, editor: t.editor, results: t.results }} />
  ));
}
