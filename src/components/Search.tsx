import { useState, useRef, useEffect } from "react";
import { ImageOff, Search, X, Check, SkipForward } from "lucide-react";
import { search, type Film } from "../game/data";

export function Poster({ film }: { film: Film }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span
      className="poster grid place-items-center"
      role="img"
      aria-label="Нет обложки"
    >
      <ImageOff size={17} />
    </span>
  ) : (
    <img
      className="poster"
      alt=""
      src={import.meta.env.BASE_URL + film.poster}
      onError={() => setFailed(true)}
    />
  );
}

export function FilmSearch({
  attempts,
  submit,
}: {
  attempts: (string | null)[];
  submit: (id: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [choice, choose] = useState<Film>();
  const [open, show] = useState(false);
  const [index, highlight] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const items = search(query);
  const visible = open && !!query.trim();
  const active = visible ? items[index] : undefined;
  useEffect(() => {
    if (active) {
      const option = document.getElementById(active.id);
      const box = option?.closest(".suggestions");
      if (option && box) {
        const top =
          option.getBoundingClientRect().top - box.getBoundingClientRect().top;
        if (top < 0) box.scrollTop += top;
        else if (top + option.offsetHeight > box.clientHeight)
          box.scrollTop += top + option.offsetHeight - box.clientHeight;
      }
    }
  }, [active]);
  function select(f: Film) {
    if (attempts.includes(f.id)) return;
    choose(f);
    setQuery(f.title);
    show(false);
  }
  function update(value: string) {
    setQuery(value);
    choose(undefined);
    show(true);
    highlight(0);
  }
  return (
    <div className="picker">
      <label htmlFor="film">Из какого фильма цитата?</label>
      <div className="field flex items-center gap-3">
        {choice ? (
          <Poster key={choice.id} film={choice} />
        ) : (
          <Search size={21} />
        )}
        <input
          id="film"
          ref={input}
          type="text"
          autoComplete="off"
          placeholder="Начните вводить название"
          role="combobox"
          aria-controls="films"
          aria-expanded={visible}
          aria-activedescendant={active?.id}
          aria-autocomplete="list"
          value={query}
          onChange={(e) => update(e.target.value)}
          onFocus={(e) => {
            show(!choice);
            if (window.matchMedia?.("(pointer: coarse)").matches)
              e.currentTarget.scrollIntoView({ block: "center" });
          }}
          onBlur={() => show(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") show(false);
            if (e.key === "Enter" && active) {
              e.preventDefault();
              select(active);
            }
            if (
              (e.key === "ArrowDown" || e.key === "ArrowUp") &&
              items.length
            ) {
              e.preventDefault();
              show(true);
              highlight(
                (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length,
              );
            }
          }}
        />
        {query && (
          <button
            className="clear"
            aria-label="Очистить"
            onClick={() => {
              update("");
              input.current?.focus();
            }}
          >
            <X size={20} />
          </button>
        )}
      </div>
      <div hidden={!visible} className="suggestions">
        <ul id="films" role="listbox" aria-label="Фильмы">
          {visible &&
            items.map((f, i) => (
              <li
                key={f.id}
                id={f.id}
                role="option"
                aria-selected={index === i}
                aria-disabled={attempts.includes(f.id)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(f)}
              >
                <Poster film={f} />
                <span className="flex-1">
                  {f.title}
                  {attempts.includes(f.id) && <small>Уже был ответ</small>}
                </span>
                <small>{f.year}</small>
              </li>
            ))}
        </ul>
        {!items.length && (
          <p role="status">Ничего не найдено. Попробуйте другое название.</p>
        )}
      </div>
      <div className="actions flex gap-3">
        <button
          className="primary flex-1"
          disabled={!choice}
          onClick={() => choice && submit(choice.id)}
        >
          <Check />
          Проверить
        </button>
        <button
          className="secondary flex-1"
          onClick={(e) => {
            if (e.detail < 2) submit(null);
          }}
        >
          Пропустить
          <SkipForward size={18} />
        </button>
      </div>
    </div>
  );
}

