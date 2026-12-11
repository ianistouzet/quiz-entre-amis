import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";
import { SAMPLE_QUESTIONS } from "@/lib/quiz";
import { db } from "@/lib/supabase/server";
import { hashToken, newPin, newToken } from "@/lib/tokens";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const browser = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  auth: { persistSession: false },
});

const created: string[] = [];
afterAll(async () => {
  await browser.removeAllChannels();
  if (created.length) await db().from("quizzes").delete().in("id", created);
  await db().from("games").delete().is("quiz_id", null);
});

async function makeQuiz() {
  const { data, error } = await db()
    .from("quizzes")
    .insert({ edit_token_hash: hashToken(newToken()), title: "Test", questions: SAMPLE_QUESTIONS.fr })
    .select()
    .single();
  if (error) throw error;
  created.push(data.id);
  return data;
}

async function makeGame(pin = newPin()) {
  const quiz = await makeQuiz();
  const { data, error } = await db()
    .from("games")
    .insert({ quiz_id: quiz.id, pin, host_token_hash: hashToken(newToken()), questions: quiz.questions })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Resolves with the first broadcast payload on `topic`, once subscribed. */
function nextPoke(topic: string) {
  const channel = browser.channel(topic);
  const received = new Promise<Record<string, unknown>>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no poke on ${topic}`)), 8000);
    channel.on("broadcast", { event: "poke" }, (msg) => {
      clearTimeout(timer);
      // Realtime adds its own message `id`; keep only what the database sent.
      const { id: _id, ...payload } = msg.payload as Record<string, unknown>;
      resolve(payload);
    });
  });
  const ready = new Promise<void>((resolve, reject) =>
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") resolve();
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error(status));
    }),
  );
  return { ready, received };
}

/**
 * Right after `supabase db reset`, Realtime drops broadcasts for a few seconds
 * while it starts up. Wait until one gets through so tests don't flake. (The app
 * itself also re-checks periodically, so a missed poke only delays a screen.)
 */
async function waitForRealtime(timeoutMs = 30_000) {
  const game = await makeGame();
  const until = Date.now() + timeoutMs;
  for (let i = 0; Date.now() < until; i++) {
    const channel = browser.channel(`game:${game.id}`);
    const got = new Promise<boolean>((resolve) => {
      setTimeout(() => resolve(false), 2000);
      channel.on("broadcast", { event: "poke" }, () => resolve(true));
    });
    await new Promise<void>((resolve) => channel.subscribe((s) => s === "SUBSCRIBED" && resolve()));
    await db().from("games").update({ question_index: i }).eq("id", game.id);
    await db().from("games").update({ status: i % 2 ? "lobby" : "board" }).eq("id", game.id);
    const ok = await got;
    await browser.removeChannel(channel);
    if (ok) return;
  }
  throw new Error("Realtime never delivered a broadcast");
}

beforeAll(() => waitForRealtime(), 40_000);

describe("browsers (publishable key) are locked out", () => {
  it.each(["quizzes", "games", "players", "answers"] as const)("cannot read %s", async (table) => {
    await makeGame();
    const { data, error } = await browser.from(table).select("*").limit(1);
    expect(data).toBeNull();
    expect(error?.code).toBe("42501"); // permission denied
  });

  it("cannot create a quiz", async () => {
    const { error } = await browser.from("quizzes").insert({ edit_token_hash: "x" });
    expect(error?.code).toBe("42501");
  });

  it("cannot call the trigger functions", async () => {
    // @ts-expect-error not exposed in the generated types, on purpose
    const { error } = await browser.rpc("poke_host");
    expect(error).not.toBeNull();
  });

  it("cannot upload question images", async () => {
    const { error } = await browser.storage
      .from("quiz-images")
      .upload(`${crypto.randomUUID()}/abcdefgh.jpg`, new Blob(["x"], { type: "image/jpeg" }));
    expect(error).not.toBeNull();
  });
});

describe("games", () => {
  it("keeps PINs unique among live games only", async () => {
    const pin = newPin();
    const first = await makeGame(pin);
    await expect(makeGame(pin)).rejects.toMatchObject({ code: "23505" });

    await db().from("games").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", first.id);
    await expect(makeGame(pin)).resolves.toMatchObject({ pin });
  });

  it("bumps the version on state changes only", async () => {
    const game = await makeGame();
    expect(game.version).toBe(0);

    const { data: a } = await db()
      .from("games")
      .update({ status: "question", question_index: 0, question_started_at: new Date().toISOString() })
      .eq("id", game.id)
      .select("version")
      .single();
    expect(a?.version).toBe(1);

    const { data: b } = await db().from("games").update({ locale: "en" }).eq("id", game.id).select("version").single();
    expect(b?.version).toBe(1);
  });

  it("records one answer per player per question, timed by the database", async () => {
    const game = await makeGame();
    const { data: player } = await db()
      .from("players")
      .insert({ game_id: game.id, name: "Alice", token_hash: hashToken(newToken()) })
      .select()
      .single();
    const answer = { game_id: game.id, player_id: player!.id, question_index: 0, choice: 1 };

    const before = Date.now();
    const { data: first, error } = await db().from("answers").insert(answer).select().single();
    expect(error).toBeNull();
    expect(Math.abs(new Date(first!.answered_at).getTime() - before)).toBeLessThan(5000);

    const { error: dup } = await db().from("answers").insert({ ...answer, choice: 2 });
    expect(dup?.code).toBe("23505");
  });
});

describe("live pokes reach browsers", () => {
  it("broadcasts the new version to everyone on a state change", async () => {
    const game = await makeGame();
    const poke = nextPoke(`game:${game.id}`);
    await poke.ready;
    await db().from("games").update({ status: "question", question_index: 0 }).eq("id", game.id);
    expect(await poke.received).toEqual({ v: 1 });
  });

  it("tells the host when a player joins, without any game data", async () => {
    const game = await makeGame();
    const poke = nextPoke(`game:${game.id}:host`);
    await poke.ready;
    await db().from("players").insert({ game_id: game.id, name: "Bob", token_hash: hashToken(newToken()) });
    expect(await poke.received).toEqual({});
  });
});
