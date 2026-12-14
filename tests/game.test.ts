import { it, expect, vi } from "vitest";
import { useGame, draw, points, clock, duration } from "../src/game/store";
import { films, questions, search } from "../src/game/data";
const game = useGame.getState;
const round = () => game().round!;
const solve = () => game().submit(round().ids[round().index]);
it("deals ten distinct trios", () => {
  const seen: string[] = [];
  for (let i = 0; i < 10; i++) {
    const ids = draw(seen);
    expect(ids).toHaveLength(3);
    seen.push(...ids);
  }
  expect(new Set(seen)).toEqual(
    new Set(films.filter((f) => f.playable).map((f) => f.id)),
  );
});
it("only adds words", () => {
  for (const q of questions) {
    expect(q.quoteStages.at(-1)).toBe(q.quote);
    q.quoteStages
      .slice(1)
      .forEach((s, i) =>
        expect(s.startsWith(q.quoteStages[i] + " ")).toBe(true),
      );
  }
});
it.each([
  [0, 0, 0, 300, 3],
  [4, 4, 4, 0, 0],
  [0, 3, 4, 125, 2],
  [1, 2, 0, 225, 3],
])("plays %i %i %i", (a, b, c, total, count) => {
  game().start();
  for (const misses of [a, b, c]) {
    game().next();
    expect(round().phase).toBe("guessing");
    for (let i = 0; i < misses; i++) game().submit(null);
    solve();
    expect(round().phase).toBe("revealed");
    expect(round().results.at(-1)?.score).toBe(100 - 25 * misses);
    expect(solve()).toBe(false);
    game().next();
  }
  expect(round().phase).toBe("results");
  expect(points(round())).toBe(total);
  expect(round().results.filter((x) => x.score)).toHaveLength(count);
});
it("ignores duplicate and arbitrary ids, counts only active time", () => {
  vi.useFakeTimers();
  game().start();
  vi.advanceTimersByTime(61000);
  game().submit("bad");
  game().submit(films[31].id);
  game().submit(films[31].id);
  expect(round().attempts).toHaveLength(1);
  solve();
  vi.advanceTimersByTime(60000);
  game().next();
  expect(clock(duration(round()))).toBe("01:01");
  vi.useRealTimers();
});
it("normalizes and ranks", () => {
  expect(search("  ЗОЛОТОЙ, теЛЕнок ")[0].id).toBe("golden-calf");
  for (const f of films)
    for (const name of [f.title, ...f.aliases])
      expect(search(name).slice(0, 3)).toContain(f);
});
