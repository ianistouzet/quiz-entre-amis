// Tokens kept in this browser's localStorage. Every access is guarded: storage
// can be blocked (private mode, strict settings) and the app must still work
// for the current page.

const get = <T>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};
const set = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

export const store = {
  hostToken: (gameId: string) => get<string>(`kq-host:${gameId}`),
  setHostToken: (gameId: string, token: string) => set(`kq-host:${gameId}`, token),

  playerToken: (gameId: string) => get<string>(`kq-player:${gameId}`),
  setPlayerToken: (gameId: string, token: string) => set(`kq-player:${gameId}`, token),

  /** Same key as the original app, so saved nicknames carry over. */
  nickname: () => get<string>("kq-name") ?? "",
  setNickname: (name: string) => set("kq-name", name),

  /** Quizzes created or opened in this browser, newest first. */
  quizzes: () => get<SavedQuiz[]>("kq-quizzes") ?? [],
  rememberQuiz: (quiz: SavedQuiz) =>
    set("kq-quizzes", [quiz, ...(get<SavedQuiz[]>("kq-quizzes") ?? []).filter((q) => q.id !== quiz.id)].slice(0, 50)),
  forgetQuiz: (id: string) =>
    set(
      "kq-quizzes",
      (get<SavedQuiz[]>("kq-quizzes") ?? []).filter((q) => q.id !== id),
    ),
};

export type SavedQuiz = { id: string; token: string; title: string; savedAt: number };

/** Edit links carry the token in the URL fragment, which browsers never send to the server. */
export const editLink = (origin: string, lang: string, id: string, token: string) =>
  `${origin}/${lang}/quiz/${id}#key=${token}`;

export const keyFromHash = () => location.hash.match(/[#&]key=([A-Za-z0-9_-]+)/)?.[1] ?? null;
