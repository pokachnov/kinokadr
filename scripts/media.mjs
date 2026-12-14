import { copyFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import films from "../data/films.json" with { type: "json" };
import questions from "../data/questions.json" with { type: "json" };
for (const dir of ["posters", "videos"])
  mkdirSync("public/" + dir, { recursive: true });
for (const path of [
  ...films.map((f) => f.poster),
  ...questions.map((q) => q.video),
]) {
  if (existsSync("materials/" + path))
    copyFileSync("materials/" + path, "public/" + path);
}
for (const name of ["oswald", "manrope"]) {
  const source = "node_modules/@fontsource/" + name + "/LICENSE";
  if (!readFileSync(source, "utf8").length) throw Error(source);
  copyFileSync(source, "public/" + name + "-LICENSE.txt");
}
copyFileSync("REACT-BITS-LICENSE.txt", "public/REACT-BITS-LICENSE.txt");
