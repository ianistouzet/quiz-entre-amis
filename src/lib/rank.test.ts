import { expect, it } from "vitest";
import { rankPlayers } from "./rank";

const p = (name: string, score: number) => ({ id: name, name, score, lastPoints: 0 });

it("ranks by score with shared ranks for ties", () => {
  const ranked = rankPlayers([p("Dan", 100), p("Ann", 900), p("Cat", 500), p("Bob", 500)]);
  expect(ranked.map((r) => [r.name, r.rank])).toEqual([
    ["Ann", 1],
    ["Bob", 2],
    ["Cat", 2],
    ["Dan", 4],
  ]);
});

it("handles an empty game", () => {
  expect(rankPlayers([])).toEqual([]);
});
