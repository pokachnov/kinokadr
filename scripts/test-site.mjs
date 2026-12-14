import { cpSync, copyFileSync, mkdirSync } from "node:fs";
const site = ".tools/browser-tests";
cpSync("dist", site, {
  recursive: true,
  filter: (source) => !source.endsWith(".mp4"),
});
mkdirSync(site + "/videos", { recursive: true });
copyFileSync("tests/sample.mp4", site + "/videos/caucasian-captive.mp4");
