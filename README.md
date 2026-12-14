# Кинокадр
Локальная викторина о советском кино. В каталоге 60 позиций; игровыми становятся только фильмы, у которых есть обложка и проверенная сцена с таймкодами (`playable: true` в data/films.json, сейчас 12). Игра сохраняет текущий раунд на этом устройстве. Исходные правила и архитектура находятся в docs, визуальные решения в DESIGN.md.

**Статус демо.** Оригинальные постеры и сцены не поставлены. Реплики требуют покадровой сверки. Без файлов видны состояния ошибки, раунд можно завершить. [Список и сверка](MEDIA.md) · [Аудит](AUDIT.md).

## Запуск
Node.js 24, pnpm 10.28.2 и Python 3. В этой рабочей папке можно вместо pnpm вызывать `node .tools/package/bin/pnpm.cjs`. Для чистой установки нужен pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Проверки и сборка
```sh
python scripts/validate_data.py
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm preview
```

Тесты запускают копию dist на 127.0.0.1:4183. Видео tests/sample.mp4 содержит синтетическую тестовую таблицу и тон. Только копия для E2E использует его как один из ответов. Снимки desktop и phone сохраняются в audit. При обновлении исходников перед E2E повторить build.

Для демонстрации без доступа к сети достаточно dist и команды `python -m http.server 8080 --bind 127.0.0.1 --directory dist`. Открыть http://127.0.0.1:8080/ в браузере. Для проверки видео предпочтительнее pnpm preview с поддержкой HTTP Range. Для телефона в доверенной локальной сети можно использовать `pnpm preview --host 0.0.0.0` и показанный сетевой адрес.

## Подготовка разрешённых материалов
Потребуются FFmpeg и FFprobe. Подставить ID из data/media_manifest.csv, разрешённый исходник и проверенные значения времени.

```sh
python scripts/prepare_media.py poster FILM_ID poster.jpg
python scripts/prepare_media.py video FILM_ID movie.mp4 --start HH:MM:SS.mmm --duration SECONDS
python scripts/validate_data.py --release
pnpm release
```

Конвертер не перезаписывает файлы. Сборка копирует материалы из materials в public по путям каталога. При отзыве прав убрать соответствующие файлы также из public и пересобрать сайт. Следовать docs/04-media.md. Вручную подтвердить права и атрибуцию, проверить воспроизведение на целевых устройствах. Для публикации использовать только dist после успешного release. Поддерживается хостинг в подпапке без серверного роутинга. Отдавать MP4 как video/mp4 с диапазонами байтов.

## Инструменты
Установлены оригинальные скиллы в пользовательскую папку Codex. Ponytail [5cc6136](https://github.com/DietrichGebert/ponytail/tree/5cc61361772831d090f2f4c37129580d3be692ff), Impeccable [4.13.8](https://github.com/pbakaus/impeccable/tree/f62fb69834780a3794a15656a1121ed51e915c05), Hallmark [2.0.0](https://github.com/Nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92). CLI контекста Impeccable не создал кэш, инструкции и проектные документы читались напрямую.

Сценарий раскрытия фрагментов вдохновлён [Songless](https://songless.pro/ru/). Для итоговых очков адаптирован режим count из [React Bits CountUp](https://github.com/DavidHDev/react-bits/blob/c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3/src/ts-tailwind/TextAnimations/CountUp/CountUp.tsx). Лицензия в REACT-BITS-LICENSE.txt. Шрифты Oswald и Manrope поставляются локально с лицензиями из пакетов Fontsource.
# kinokadr
