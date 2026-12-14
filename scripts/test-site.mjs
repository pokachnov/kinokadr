import { cpSync, copyFileSync, mkdirSync } from "node:fs";
import questions from "../data/questions.json" with { type: "json" };
const site = ".tools/browser-tests";
cpSync("dist", site, {
  recursive: true,
  filter: (source) => !source.endsWith(".mp4"),
});
mkdirSync(site + "/videos", { recursive: true });
// sample.mp4 stands in for the films whose rounds the specs play with a local file
for (const q of [questions[2], questions[3]])
  copyFileSync("tests/sample.mp4", site + "/videos/" + q.filmId + ".mp4");
