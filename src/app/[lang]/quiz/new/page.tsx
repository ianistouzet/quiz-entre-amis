import { ComingSoon } from "@/components/ComingSoon";

export default async function NewQuiz({ params }: PageProps<"/[lang]/quiz/new">) {
  const { lang } = await params;
  return <ComingSoon lang={lang} />;
}
