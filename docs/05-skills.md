# Скиллы и React Bits

Оригиналы: Ponytail https://github.com/DietrichGebert/ponytail ; Impeccable https://github.com/pbakaus/impeccable ; Hallmark https://github.com/Nutlope/hallmark . В этом пакете инструкции не копируются и скиллы не установлены. Перед запуском проверить README, актуальные команды, лицензию и содержимое; не запускать непроверенные сторонние скрипты вслепую. Зафиксировать использованный commit/версию в отчёте. Пример установки через CLI skills (сверить CLI и доступность для Codex):
```
npx skills add DietrichGebert/ponytail --skill ponytail
npx skills add pbakaus/impeccable --skill impeccable
npx skills add Nutlope/hallmark --skill hallmark
```
При недоступности CLI загрузить исходный SKILL.md и требуемые им references из оригинального репозитория в поддерживаемую папку агента, не создавать имитацию скилла. Порядок: Impeccable — сформировать brief/design tokens, Ponytail — реализация, Hallmark — независимый audit уже готового интерфейса, затем исправления с Ponytail/Impeccable. Не использовать Hallmark для смены утверждённой механики или навязанного шаблона.

React Bits: https://reactbits.dev/ ; документация https://www.reactbits.dev/get-started/introduction . Исходники копируются локально и адаптируются, не подгружаются с сайта в runtime. Предпочесть TS + Tailwind. Следовать актуальной инструкции конкретного компонента, сохранить лицензионные уведомления. Проверить зависимости и удалить неиспользуемые эффекты.

Кандидаты: Animated List (результаты поиска/история при сохранении семантики combobox), Split Text или Animated Content (раскрытие новых слов, не переанимировать всю цитату), Count Up (итоговые очки, доступное статическое значение), Fade Content (переходы), Carousel (только если есть оправданная галерея, не вместо обязательного вертикального обзора), Magnet/Click Spark (опциональная реакция кнопки, выключить на touch/reduced motion). Для кнопок оборачивать реальный button, не div; не использовать эффект, который сдвигает цель нажатия. Не использовать React Bits как обязательное решение для нативных полей, управления видео или семантики клавиатуры — адаптация важнее количества компонентов.
