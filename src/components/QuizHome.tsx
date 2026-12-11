"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QuizEditor, type EditorT } from "@/components/editor/QuizEditor";
import { StatusCard } from "@/components/StatusCard";
import { TopBar } from "@/components/TopBar";
import type { Locale } from "@/i18n/config";
import { fmt } from "@/i18n/format";
import type { Dictionary } from "@/i18n/get-dictionary";
import { api, ApiError, type EditableQuiz } from "@/lib/client/api";
import { keyFromHash, type SavedQuiz, store } from "@/lib/client/store";
import { useHashValue } from "@/lib/client/useBrowserValue";

type T = EditorT;

function Shell({ lang, t, children }: { lang: Locale; t: T; children?: React.ReactNode }) {
  return (
    <main className="wrap">
      <TopBar lang={lang} tag={t.quiz.tag} t={t.common} />
      {children}
    </main>
  );
}

/** Creates a quiz, then sends the browser to its edit link. */
export function CreateQuiz({ lang, t }: { lang: Locale; t: T }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // React may run effects twice in development
    started.current = true;
    api
      .createQuiz(lang)
      .then(({ id, editToken }) => {
        store.rememberQuiz({ id, token: editToken, title: "", savedAt: Date.now() });
        router.replace(`/${lang}/quiz/${id}#key=${editToken}`);
      })
      .catch(() => setFailed(true));
  }, [lang, router]);

  return (
    <Shell lang={lang} t={t}>
      <StatusCard
        title={failed ? t.quiz.createFailed : t.quiz.creating}
        href={failed ? `/${lang}` : undefined}
        linkText={t.common.backHome}
      />
    </Shell>
  );
}

/** The page behind an edit link: loads the quiz with the key from the URL fragment. */
export function QuizHome({ lang, id, t }: { lang: Locale; id: string; t: T }) {
  const key = useHashValue(keyFromHash);
  const [loaded, setLoaded] = useState<{ key: string; quiz: EditableQuiz } | null>(null);
  const [bad, setBad] = useState(false);

  useEffect(() => {
    if (!key) return;
    let live = true;
    api.getQuiz(id, key).then(
      (quiz) => {
        if (!live) return;
        setLoaded({ key, quiz });
        store.rememberQuiz({ id, token: key, title: quiz.title, savedAt: Date.now() });
      },
      (e) => live && setBad(e instanceof ApiError && e.status === 404),
    );
    return () => {
      live = false;
    };
  }, [key, id]);

  if (key === null || bad)
    return (
      <Shell lang={lang} t={t}>
        <StatusCard title={t.quiz.badLink} href={`/${lang}`} linkText={t.common.backHome} />
      </Shell>
    );
  if (!loaded || loaded.key !== key) return <Shell lang={lang} t={t} />;

  return (
    <Shell lang={lang} t={t}>
      <QuizEditor key={loaded.key} lang={lang} quiz={loaded.quiz} token={loaded.key} t={t} />
    </Shell>
  );
}

const readSaved = () => JSON.stringify(store.quizzes());

/** Quizzes this browser has created or opened. */
export function MyQuizzes({ lang, t }: { lang: Locale; t: Pick<Dictionary, "quizzes" | "home" | "common"> }) {
  const [list, setList] = useState<SavedQuiz[] | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setList(JSON.parse(readSaved()) as SavedQuiz[]), 0);
    return () => clearTimeout(id);
  }, []);
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });

  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <TopBar lang={lang} tag={t.quizzes.heading} t={t.common} />
      <h2>{t.quizzes.heading}</h2>
      <p className="mute" style={{ textAlign: "center" }}>
        {t.quizzes.intro}
      </p>
      {list?.length === 0 && (
        <p className="mute" style={{ textAlign: "center" }}>
          {t.quizzes.empty}
        </p>
      )}
      <ul style={{ listStyle: "none", padding: 0, margin: "24px 0" }}>
        {list?.map((q) => {
          const title = q.title || t.quizzes.untitled;
          return (
            <li key={q.id} className="card row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
              <div>
                <strong>{title}</strong>
                <div className="mute" style={{ fontSize: 14 }}>
                  {fmt(t.quizzes.edited, { date: date.format(q.savedAt) })}
                </div>
              </div>
              <div className="row">
                <Link className="btn small" href={`/${lang}/quiz/${q.id}#key=${q.token}`}>
                  {t.quizzes.open}
                </Link>
                <button
                  className="ghost small"
                  aria-label={fmt(t.quizzes.forgetLabel, { title })}
                  onClick={() => {
                    store.forgetQuiz(q.id);
                    setList(store.quizzes());
                  }}
                >
                  {t.quizzes.forget}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="row center">
        <Link className="btn" href={`/${lang}/quiz/new`}>
          {t.home.createQuiz}
        </Link>
      </div>
    </main>
  );
}
