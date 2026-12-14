# Архитектура и стек

React 19, TypeScript (strict), Vite, Tailwind CSS 4, Motion, Zustand (persist), React Router, Fuse.js, Lucide React, Radix UI (только там, где нужен готовый доступный примитив), Zod для входных данных, HTML5 Video, LocalStorage. React Bits — копирование выбранных исходников TS + Tailwind. Node.js LTS, pnpm с lockfile, ESLint, Prettier, Vitest, React Testing Library, Playwright, GitHub Actions. FFmpeg — подготовка медиа вне браузера. Версии зависимостей подобрать совместимые на момент разработки и зафиксировать, не изобретать актуальные номера. Не подключать неиспользуемые пакеты.

Упрощённая модульная структура (Ponytail вместо тяжёлого FSD):
```
public/{videos,posters,fonts}/
src/
  app/                 # router, startup
  pages/               # Home, Game, Results
  game/                # store, pure game rules, types
  components/          # Quote, AttemptSlots, FilmSearch, VideoPlayer, RoundSummary
  components/react-bits/ # выбранные и адаптированные исходники
  data/                # films.json, questions.json, schemas
  styles/              # Tailwind + design tokens
  main.tsx
scripts/               # content validation/media tooling
tests/                 # component + e2e
.github/workflows/     # CI
```
Не дробить компонент на отдельную папку, если один файл достаточен. Локальное состояние UI (поисковый текст, раскрытие списка, состояние плеера) держать рядом с компонентом. Глобальное — только игровая сессия. Не создавать видео-сервис с абстрактными провайдерами: источник всегда локальный MP4.

## Модель данных
`Film`: id, title, year, director (null допустим только для поисковых фильмов), aliases[], poster (относительный путь без начального /), playable:boolean.
`Question`: id, filmId, quote, quoteStages[4], video (относительный путь), values[], context, verificationStatus. Одна запись на игровой фильм. Кавычки и многоточие неполного текста добавляются в UI, не в данные. Стадии — префиксы полной цитаты. Для публикации нужно подтвердить соответствие реплики и сцены.
`Round`: questionIds (3), index, attempts[], results[], phase, activeElapsedMs, seenFilmIds. Попытка: {kind: 'guess', filmId} или {kind: 'skip'}. Результат: filmId, guessed, attemptsUsed, score, elapsedMs. Статистика выводится из результатов, а не хранится вторым источником истины. Сохранение версионировать и валидировать; не сохранять живые DOM-объекты, таймеры, video refs. При испорченных данных сбросить сессию.

Состояния: home → guessing → revealed (success/fail) → guessing следующего фильма или results. События START, SUBMIT(filmId), SKIP, NEXT, RESET. При 4-й ошибке → revealed, score=0. При правильном ID → revealed, score=100-25*attemptIndex. Игнорировать SUBMIT/SKIP вне guessing. NEXT разрешён только в revealed. При последнем NEXT — results. Восстановление revealed после reload не должно неожиданно запускать звук без жеста.

Поиск: Fuse.js по title/aliases; нормализовать ё/е, регистр, пробелы, пунктуацию; точные и префиксные совпадения впереди. Ограничить 6–10 видимыми результатами с прокруткой. Проверка — строго по filmId, fuzzy применяется только для поиска. combobox/listbox, aria-expanded, aria-activedescendant, клавиши ↑↓ Enter Esc, понятный empty state. Клик по пункту выбирает его; отдельная кнопка подтверждает. Не отправлять ответ клавишей Enter одновременно с выбором пункта.

## Видео
Сохранять один video-элемент для текущего вопроса, привязать src к текущему ID, preload=auto (браузер может проигнорировать), loop, playsInline. До ответа видео не видимо, не слышно, не доступно через Tab. В обработчике подтверждения/последнего пропуска непосредственно вызвать play() при терминальном результате, пока действует пользовательский жест; не ждать завершения анимации. Если Promise отклонён, доступная кнопка «Воспроизвести». Синхронизировать кнопку паузы с событиями play/pause/error, не с предположением. На NEXT/unmount pause(), сбросить ресурс; не создавать несколько активных плееров. URL строить с учётом Vite BASE_URL для размещения в подпапке. Не загружать все 30 клипов сразу.

## Развёртывание
Статический build dist + локальные файлы, без внешнего runtime. BrowserRouter с fallback на index.html у хостинга или HashRouter для простого статического хостинга без rewrite. Для офлайн-защиты — заранее собранный dist и локальный HTTP-сервер (например python -m http.server 8080 --directory dist), а не file://. Телефон в той же сети может открыть LAN-адрес при разрешённом firewall. Не обещать офлайн-перезагрузку публичного сайта без service worker. PWA и Docker необязательны. Ответы видны в клиентских файлах — допустимо для учебной игры.
