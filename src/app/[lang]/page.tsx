import Link from "next/link";
import { notFound } from "next/navigation";
import { JoinForm } from "@/components/JoinForm";
import { TopBar } from "@/components/TopBar";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import s from "./home.module.css";

const CARDS = [
  { k: "A", bg: "var(--g)", transform: "rotate(-5deg)" },
  { k: "B", bg: "var(--p)", transform: "translateY(10px)" },
  { k: "C", bg: "var(--y)", transform: "rotate(5deg)" },
];

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <main className="wrap">
      <TopBar lang={lang} tag={t.common.brand} t={t.common} />
      <div className={s.home}>
        <div>
          <h1>
            {t.home.titleLine1}
            <br />
            {t.home.titleLine2}
          </h1>
          <div className={s.deck} aria-hidden="true">
            {CARDS.map((c) => (
              <div key={c.k} style={{ background: c.bg, transform: c.transform }}>
                {c.k}
                <small>{t.home.answer}</small>
              </div>
            ))}
          </div>
          <div className="row center">
            <Link className="btn" href={`/${lang}/quiz/new`}>
              {t.home.createQuiz}
            </Link>
            <Link className="btn ghost" href={`/${lang}/quizzes`}>
              {t.home.myQuizzes}
            </Link>
          </div>
        </div>
        <JoinForm lang={lang} t={t.join} />
      </div>
    </main>
  );
}
