import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { z } from "zod";
import { playableQuestions, filmById, questionById } from "./data";

const playable = z
  .string()
  .refine((id) => filmById.get(id)?.playable && questionById.has(id));
const elapsed = z.number().nonnegative();
const roundSchema = z
  .object({
    ids: z.array(playable).length(3),
    index: z.int().min(0).max(2),
    phase: z.enum(["guessing", "revealed", "results"]),
    attempts: z
      .array(
        z
          .string()
          .refine((id) => filmById.has(id))
          .nullable(),
      )
      .max(4),
    ms: elapsed,
    results: z
      .array(
        z.object({
          filmId: playable,
          score: z.number(),
          used: z.int().min(1).max(4),
          ms: elapsed,
        }),
      )
      .max(3),
  })
  .refine((r) => {
    const guesses = r.attempts.filter((x) => x !== null);
    const result = r.results[r.index];
    return (
      new Set(r.ids).size === 3 &&
      new Set(guesses).size === guesses.length &&
      !guesses.includes(r.ids[r.index]) &&
      r.results.length === r.index + Number(r.phase !== "guessing") &&
      (r.phase !== "results" || r.index === 2) &&
      r.results.every(
        (x, i) =>
          x.filmId === r.ids[i] &&
          (x.score === 125 - 25 * x.used || (x.used === 4 && x.score === 0)),
      ) &&
      (result
        ? result.ms === r.ms &&
          result.used === r.attempts.length + Number(result.score > 0)
        : r.attempts.length < 4)
    );
  });
const saved = z.object({
  seen: z.array(playable).max(30),
  round: roundSchema.nullable(),
});
type Session = z.infer<typeof saved>;
type Round = z.infer<typeof roundSchema>;
type Actions = {
  start: () => void;
  submit: (id: string | null) => boolean;
  next: () => void;
  tick: () => void;
};
export function draw(seen: string[]) {
  const deck = playableQuestions.map((q) => q.filmId);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck
    .sort((a, b) => Number(seen.includes(a)) - Number(seen.includes(b)))
    .slice(0, 3);
}
export const points = (r: Round) =>
  r.results.reduce((sum, x) => sum + x.score, 0);
export const duration = (r: Round) =>
  r.results.slice(0, r.index).reduce((sum, x) => sum + x.ms, r.ms);
export function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
let last = performance.now();
function delta() {
  const now = performance.now();
  const diff = now - last;
  last = now;
  return Math.max(0, diff);
}
const storage = createJSONStorage<Session>(() => ({
  getItem: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* continue in memory */
    }
  },
  removeItem: (key) => localStorage.removeItem(key),
}));
export const useGame = create<Session & Actions>()(
  persist(
    (set, get) => ({
      seen: [],
      round: null,
      start() {
        const { seen } = get();
        const ids = draw(seen);
        delta();
        // start fresh once every playable film has been shown
        const fresh = seen.length >= playableQuestions.length - 2 ? [] : seen;
        set({
          seen: [...new Set([...fresh, ...ids])],
          round: {
            ids,
            index: 0,
            attempts: [],
            phase: "guessing",
            ms: 0,
            results: [],
          },
        });
      },
      tick() {
        const r = get().round;
        if (r?.phase === "guessing")
          set({ round: { ...r, ms: r.ms + delta() } });
      },
      submit(id) {
        const r = get().round;
        if (
          !r ||
          r.phase !== "guessing" ||
          (id !== null && (!filmById.has(id) || r.attempts.includes(id)))
        )
          return false;
        const filmId = r.ids[r.index];
        const correct = id === filmId;
        const used = r.attempts.length + 1;
        const ms = r.ms + delta();
        const attempts = correct ? r.attempts : [...r.attempts, id];
        if (!correct && used < 4) {
          set({ round: { ...r, ms, attempts } });
          return false;
        }
        const result = {
          filmId,
          used,
          ms,
          score: correct ? 125 - 25 * used : 0,
        };
        set({
          round: {
            ...r,
            ms,
            attempts,
            phase: "revealed",
            results: [...r.results, result],
          },
        });
        return true;
      },
      next() {
        const r = get().round;
        if (!r || r.phase !== "revealed") return;
        delta();
        set({
          round:
            r.index === 2
              ? { ...r, phase: "results" }
              : {
                  ...r,
                  index: r.index + 1,
                  attempts: [],
                  phase: "guessing",
                  ms: 0,
                },
        });
      },
    }),
    {
      name: "kinokadr",
      version: 1,
      storage,
      partialize: ({ round, seen }) => ({ round, seen }),
      merge: (value, current) => ({
        ...current,
        ...saved.safeParse(value).data,
      }),
    },
  ),
);

export function resumeClock() {
  delta();
}
