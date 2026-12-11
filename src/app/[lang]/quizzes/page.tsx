import { ComingSoon } from "@/components/ComingSoon";

export default async function MyQuizzes({ params }: PageProps<"/[lang]/quizzes">) {
  const { lang } = await params;
  return <ComingSoon lang={lang} />;
}
