"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusCard } from "@/components/StatusCard";
import { TopBar } from "@/components/TopBar";
import type { Locale } from "@/i18n/config";
import { fmt } from "@/i18n/format";
import type { Dictionary } from "@/i18n/get-dictionary";
import { api, ApiError, type EditableQuiz } from "@/lib/client/api";
import { editLink, keyFromHash, store } from "@/lib/client/store";
import { useHashValue } from "@/lib/client/useBrowserValue";

type T = Pick<Dictionary, "quiz" | "common" | "host">;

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
    <main className="wrap">
      <TopBar lang={lang} tag={t.quiz.tag} t={t.common} />
      <StatusCard title={failed ? t.common.comingSoon : t.quiz.creating} />
    </main>
  );
}

/**
 * The page behind an edit link. For now it shows the quiz and hosts it; the
 * question editor arrives in the next step.
 */
export function QuizHome({ lang, id, t }: { lang: Locale; id: string; t: T }) {
  const router = useRouter();
  const key = useHashValue(keyFromHash);
  const [quiz, setQuiz] = useState<EditableQuiz | null>(null);
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const open = useCallback(
    (token: string) =>
      api.getQuiz(id, token).then(
        (q) => {
          setQuiz(q);
          store.rememberQuiz({ id, token, title: q.title, savedAt: Date.now() });
        },
        (e) => setBad(e instanceof ApiError && e.status === 404),
      ),
    [id],
  );
  useEffect(() => {
    if (key) void open(key);
  }, [key, open]);

  const host = async () => {
    if (!key || busy) return;
    setBusy(true);
    try {
      const game = await api.startGame(id, key);
      store.setHostToken(game.gameId, game.hostToken);
      router.push(`/${lang}/host/${game.gameId}`);
    } catch {
      setBusy(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <main className="wrap">
      <TopBar lang={lang} tag={t.quiz.tag} t={t.common} />
      {children}
    </main>
  );

  if (key === null || bad) return shell(<StatusCard title={t.quiz.badLink} href={`/${lang}`} linkText={t.common.backHome} />);
  if (!quiz) return shell(null);

  return shell(
    <div className="card" style={{ maxWidth: 640, margin: "20px auto", textAlign: "center" }}>
      <h2>{quiz.title || t.common.brand}</h2>
      <p className="mute">{fmt(t.quiz.questionCount, { n: quiz.questions.length })}</p>
      <p className="mute">{t.quiz.editorSoon}</p>
      <div className="row center" style={{ marginTop: 20 }}>
        <button onClick={host} disabled={busy}>
          {busy ? t.quiz.starting : t.quiz.host}
        </button>
        <button
          className="ghost"
          onClick={() =>
            navigator.clipboard.writeText(editLink(location.origin, lang, id, key!)).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? t.host.copied : t.quiz.copyLink}
        </button>
      </div>
      <p className="mute" style={{ fontSize: 14, marginTop: 18 }}>
        {t.quiz.keepLink}
      </p>
    </div>,
  );
}
