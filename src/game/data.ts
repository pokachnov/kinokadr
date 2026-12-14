import { z } from "zod";
import Fuse from "fuse.js";
import filmsData from "../../data/films.json";
import questionsData from "../../data/questions.json";

export const films = z
  .array(
    z.object({
      id: z.string(),
      title: z.string(),
      year: z.number(),
      director: z.string().nullable(),
      aliases: z.array(z.string()),
      poster: z.string().regex(/^posters\/[\w-]+\.webp$/),
      playable: z.boolean(),
    }),
  )
  .length(60)
  .parse(filmsData);
export type Film = (typeof films)[number];
export const questions = z
  .array(
    z.object({
      id: z.string(),
      filmId: z.string(),
      quote: z.string(),
      quoteStages: z.array(z.string()).length(4),
      video: z.string().regex(/^videos\/[\w-]+\.mp4$/),
      context: z.string(),
      values: z.array(z.string()),
      verificationStatus: z.string(),
    }),
  )
  .length(30)
  .parse(questionsData);
export const filmById = new Map(films.map((f) => [f.id, f]));
export const questionById = new Map(questions.map((q) => [q.filmId, q]));
function normalize(s: string) {
  return s
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^а-яa-z0-9]+/g, " ")
    .trim();
}
const entries = films.map((f) => ({
  film: f,
  names: [f.title, ...f.aliases].map(normalize),
}));
const fuse = new Fuse(entries, {
  keys: ["names"],
  threshold: 0.32,
  ignoreLocation: true,
});
export function search(text: string) {
  const term = normalize(text);
  if (!term) return [];
  function rank(names: string[]) {
    return names.includes(term)
      ? 0
      : names.some((n) => n.startsWith(term))
        ? 1
        : 2;
  }
  return fuse
    .search(term)
    .sort((a, b) => rank(a.item.names) - rank(b.item.names))
    .map((x) => x.item.film);
}


