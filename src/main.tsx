import { createRoot } from "react-dom/client";
import { HashRouter, useLocation, useNavigate } from "react-router";
import { useEffect, useRef } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  Film,
  Play,
  RotateCcw,
  SkipForward,
  Star,
  Tickets,
  X,
} from "lucide-react";
import { useGame, resumeClock, clock, duration, points } from "./game/store";
import { filmById, questionById } from "./game/data";
import { FilmSearch, Poster } from "./components/Search";
import { Video, type Player } from "./components/Video";
import { CountUp } from "./components/react-bits/CountUp";
import "./style.css";

function Home() {
  return (
    <main className="home text-center flex flex-col items-center justify-center">
      <img className="projector" src="./projector.svg" alt="" />
      <h1>Кинокадр</h1>
      <p>Угадайте советский фильм по цитате</p>
      <div className="rules flex items-center justify-center">
        <Film />3 фильма
        <i />
        <Tickets />4 попытки на фильм
      </div>
      <button className="primary big" onClick={useGame.getState().start}>
        <Play fill="currentColor" size={21} />
        Играть
      </button>
    </main>
  );
}
function Game() {
  const { round: r, submit, next, tick } = useGame();
  const player = useRef<Player>(null);
  const revealed = r?.phase === "revealed";
  useEffect(() => {
    if (revealed) return;
    let timer: number;
    function sync() {
      window.clearInterval(timer);
      if (document.hidden) tick();
      else {
        resumeClock();
        timer = window.setInterval(tick, 500);
      }
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    function save() {
      if (!document.hidden) tick();
    }
    window.addEventListener("pagehide", save);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", save);
    };
  }, [revealed, tick]);
  if (!r) return null;
  const { attempts, index } = r;
  const film = filmById.get(r.ids[index])!;
  const q = questionById.get(film.id)!;
  const stage = revealed ? 3 : attempts.length;
  const score = r.results[index]?.score;
  function answer(id: string | null) {
    if (submit(id)) player.current?.play();
  }
  return (
    <main className="column">
      <header className="flex items-center">
        <strong className="brand">Кинокадр</strong>
        <span>{index + 1} из 3</span>
        <span className="ml-auto">
          <Clock3 />
          {clock(duration(r))}
        </span>
        <span>
          <Star />
          {points(r)}
        </span>
      </header>
      <h1 className="quote" aria-live="polite">
        «
        {q.quoteStages.slice(0, stage + 1).map((text, i) => (
          <span key={i}>
            {text
              .slice(q.quoteStages[i - 1]?.length ?? 0)
              .replace(i === stage && stage < 3 ? /[,:;.!?—]+$/ : /$/, "")}
          </span>
        ))}
        {stage < 3 ? "…" : ""}»
      </h1>
      <div className="between flex justify-between">
        <span>
          {revealed ? "История попыток" : "Попытка " + (stage + 1) + " из 4"}
        </span>
        <span>
          {revealed
            ? "+" + score + " за фильм"
            : "На кону " + (100 - stage * 25) + " очков"}
        </span>
      </div>
      <ol className="attempts grid gap-2" aria-label="История попыток">
        {[0, 1, 2, 3].map((i) => {
          const id = attempts[i];
          const wrong = id ? filmById.get(id) : undefined;
          return (
            <li
              key={i}
              className={
                wrong
                  ? "wrong"
                  : id === null
                    ? "skip"
                    : !revealed && stage === i
                      ? "current"
                      : ""
              }
            >
              <span>{i + 1}</span>
              {wrong ? (
                <>
                  <Poster film={wrong} />
                  {wrong.title}
                  <X className="ml-auto" aria-label="Неверно" />
                </>
              ) : id === null ? (
                <>
                  <SkipForward size={17} />
                  Пропущено
                </>
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="sr-only" role="status">
        {revealed
          ? (score ? "Верно! " : "Ответ — ") + film.title
          : attempts.length
            ? attempts.at(-1)
              ? "Неверно. Открыта подсказка"
              : "Пропуск. Открыта подсказка"
            : ""}
      </div>
      {!revealed && (
        <FilmSearch key={attempts.length} attempts={attempts} submit={answer} />
      )}
      {revealed && (
        <section className="answer">
          <div className="flex gap-4 items-center">
            <Poster film={film} />
            <div>
              <b>
                {score ? (
                  <>
                    <Check />
                    Верно!
                  </>
                ) : (
                  "Правильный ответ"
                )}
              </b>
              <h2>
                {film.title} <small>{film.year}</small>
              </h2>
            </div>
          </div>
        </section>
      )}
      <Video ref={player} src={q.video} embed={q.embed} visible={revealed} />
      {revealed && (
        <>
          <p className="context">{q.context}</p>
          <button className="primary w-full" onClick={next}>
            {index === 2 ? "Результаты" : "Следующий фильм"}
            <ArrowRight />
          </button>
        </>
      )}
    </main>
  );
}
function Results() {
  const r = useGame.getState().round!;
  return (
    <main className="column results">
      <h1>Итоги раунда</h1>
      <dl className="flex justify-around text-center">
        <div>
          <dt>Угадано</dt>
          <dd>{r.results.filter((x) => x.score).length}/3</dd>
        </div>
        <div>
          <dt>Очки</dt>
          <dd>
            <CountUp to={points(r)} />
            /300
          </dd>
        </div>
        <div>
          <dt>Время</dt>
          <dd>{clock(duration(r))}</dd>
        </div>
      </dl>
      <button
        className="primary big mx-auto"
        onClick={useGame.getState().start}
      >
        <RotateCcw />
        Сыграть ещё
      </button>
      {r.results.map(({ filmId, score }) => {
        const f = filmById.get(filmId)!;
        const q = questionById.get(filmId)!;
        return (
          <article className="flex gap-4" key={filmId}>
            <Poster film={f} />
            <div>
              <h2>
                {f.title} <small>{f.year}</small>
              </h2>
              <b>{score ? "Угадано · +" + score : "Не угадано · 0"} очков</b>
              <blockquote>«{q.quote}»</blockquote>
              <p className="context">{q.context}</p>
            </div>
          </article>
        );
      })}
    </main>
  );
}
function App() {
  const phase = useGame((s) => s.round?.phase);
  const index = useGame((s) => s.round?.index);
  const path = useLocation().pathname;
  const navigate = useNavigate();
  const target = !phase ? "/" : phase === "results" ? "/results" : "/game";
  useEffect(() => {
    if (path !== target) navigate(target, { replace: true });
  }, [navigate, target, path]);
  useEffect(() => {
    if (phase !== "revealed") window.scrollTo(0, 0);
    const el = document.querySelector<HTMLElement>(
      phase === "revealed" ? ".answer" : "h1",
    );
    if (el) {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
      if (phase === "revealed") el.scrollIntoView({ block: "center" });
    }
  }, [phase, index]);
  return !phase ? (
    <Home />
  ) : phase === "results" ? (
    <Results />
  ) : (
    <Game key={index} />
  );
}
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <App />
  </HashRouter>,
);


