import type { RankedPlayer } from "./game/types";

type Scored = Omit<RankedPlayer, "rank">;

/** Sorts by score (highest first); tied scores share a rank (1, 2, 2, 4). */
export function rankPlayers<T extends Scored>(players: T[]): (T & { rank: number })[] {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  let rank = 0;
  return sorted.map((p, i) => {
    if (i === 0 || p.score !== sorted[i - 1].score) rank = i + 1;
    return { ...p, rank };
  });
}
