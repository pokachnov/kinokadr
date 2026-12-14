import { test, expect, type Page } from "@playwright/test";
import films from "../data/films.json" with { type: "json" };
import questions from "../data/questions.json" with { type: "json" };
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const skip = (p: Page) => button(p, "Пропустить").click();
const ids = (start: number) =>
  questions.slice(start, start + 3).map((q) => q.filmId);
async function fixed(p: Page, start = 0) {
  await p.addInitScript((ids) => {
    if (!localStorage.kinokadr || sessionStorage.seeded) return;
    sessionStorage.seeded = "1";
    const saved = JSON.parse(localStorage.kinokadr);
    saved.state.round.ids = ids;
    localStorage.kinokadr = JSON.stringify(saved);
  }, ids(start));
  await p.reload();
}
async function guess(p: Page, title: string) {
  const input = p.getByRole("combobox");
  await input.fill(title);
  await input.press("Enter");
  await button(p, "Проверить").click();
}
test("round, mistakes, keyboard, reload, missing files and replay", async ({
  page: p,
}, info) => {
  const external: string[] = [];
  const embed = /^https:\/\/(rutube\.ru|www\.youtube-nocookie\.com)\//; // official player hosts, stubbed below
  p.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1:4183") && !embed.test(r.url()))
      external.push(r.url());
  });
  await p.route(embed, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<!doctype html><title>player</title>",
    }),
  );
  await p.route("**/*.mp4", (route) => route.fulfill({ status: 404 }));
  await p.route("**/*.webp", (route) => route.fulfill({ status: 404 }));
  async function shot(name: string) {
    await p.evaluate(() => document.fonts.ready);
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (["desktop", "phone"].includes(info.project.name))
      await p.screenshot({
        path: "audit/" + info.project.name + "-" + name + ".png",
        fullPage: true,
      });
  }
  await p.goto("/");
  await shot("home");
  await button(p, "Играть").click();
  await expect(p.getByRole("combobox")).toBeVisible();
  await fixed(p);
  const input = p.getByRole("combobox");
  const check = button(p, "Проверить");
  await expect(check).toBeDisabled();
  await expect(p.locator(".attempts li")).toHaveCount(4);
  await shot("game");
  await input.fill("xxxxxxxxx");
  await expect(p.getByText(/Ничего/)).toBeVisible();
  await input.press("Escape");
  await expect(p.getByRole("listbox")).toBeHidden();
  await input.fill("при");
  await input.press("ArrowDown");
  await input.press("ArrowUp");
  await shot("search");
  await input.fill(films[50].title);
  const item = p.getByRole("option").first();
  if (info.project.name === "phone") await item.tap();
  else await item.click();
  await expect(check).toBeEnabled();
  await check.click();
  await expect(p.locator(".wrong")).toHaveCount(1);
  await expect(p.locator("h1")).toContainText(questions[0].quoteStages[1]);
  await shot("wrong");
  await p.reload();
  await input.fill(films[50].title);
  await expect(item).toHaveAttribute("aria-disabled", "true");
  await input.press("Enter");
  await expect(check).toBeDisabled();
  await input.press("Escape");
  await guess(p, films[0].title);
  // the local file is missing (stubbed 404): the official player of question 1 takes over
  await expect(p.locator(".player iframe")).toHaveAttribute(
    "src",
    /rutube\.ru\/play\/embed\/de108b940b59e5e9d361077328ca9201/,
  );
  await expect(button(p, "Воспроизвести")).toBeVisible();
  await shot("revealed");
  await button(p, "Следующий фильм").click();
  await button(p, "Пропустить").dblclick();
  await expect(p.locator(".skip")).toHaveCount(1);
  for (let i = 0; i < 3; i++) await skip(p);
  await button(p, "Следующий фильм").click();
  await guess(p, films[2].title);
  await button(p, "Результаты").click();
  await expect(p.locator("dd").first()).toHaveText("2/3");
  await expect(p.locator("dd").nth(1)).toContainText("175/300");
  for (let i = 0; i < 3; i++)
    await expect(p.locator("blockquote").nth(i)).toContainText(
      questions[i].quote,
    );
  await shot("results");
  await button(p, "Сыграть ещё").click();
  await expect(p.locator(".wrong,.skip")).toHaveCount(0);
  await p.setViewportSize({ width: 844, height: 390 });
  await shot("landscape");
  expect(external).toEqual([]);
});
test("corrupt session resets", async ({ page: p }) => {
  await p.goto("/");
  for (const value of ["{", '{"version":1,"state":{"round":{"index":7}}}']) {
    await p.evaluate((v) => (localStorage.kinokadr = v), value);
    await p.reload();
    await expect(button(p, "Играть")).toBeVisible();
  }
});
for (const blocked of [false, true])
  test(
    "local video " + (blocked ? "manual" : "autoplay"),
    async ({ page: p }, info) => {
      if (blocked)
        await p.addInitScript(() => {
          const original = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            HTMLMediaElement.prototype.play = original;
            return Promise.reject(
              new DOMException("gesture", "NotAllowedError"),
            );
          };
        });
      await p.goto("/");
      await button(p, "Играть").click();
      await fixed(p, 3);
      const video = p.locator("video");
      await expect(video).toBeHidden();
      await video.evaluate((el) =>
        el.addEventListener("seeked", () => (el.dataset.looped = "yes")),
      );
      if (blocked) {
        for (let i = 0; i < 4; i++) await skip(p);
        await button(p, "Воспроизвести").click({ timeout: 5000 });
      } else await guess(p, films[3].title);
      await expect
        .poll(() =>
          video.evaluate(
            (el: HTMLVideoElement) =>
              el.error?.message ?? (el.paused ? "paused" : "playing"),
          ),
        )
        .toBe("playing");
      await expect(button(p, "Пауза")).toBeVisible();
      await expect(video).toHaveJSProperty("muted", false);
      await expect(video).toHaveAttribute("data-looped", "yes");
      await expect
        .poll(() =>
          video.evaluate(
            (el: HTMLVideoElement) => !el.paused && el.currentTime > 0.1,
          ),
        )
        .toBe(true);
      await button(p, "Пауза").click({ timeout: 5000 });
      await p.waitForTimeout(400);
      await expect(video).toHaveJSProperty("paused", true);
      if (!blocked && ["desktop", "phone"].includes(info.project.name))
        await p.screenshot({
          path: "audit/" + info.project.name + "-test-video.png",
          fullPage: true,
        });
      await button(p, "Воспроизвести").click();
      await expect(video).toHaveJSProperty("paused", false);
      const old = await video.elementHandle();
      await button(p, "Следующий фильм").click();
      await expect
        .poll(() =>
          old!.evaluate(
            (el) => (el as HTMLVideoElement).paused && !el.hasAttribute("src"),
          ),
        )
        .toBe(true);
    },
  );
