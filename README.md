# Обитель нетлінних

Браузерна хорор-детективна гра за книгою «Обитель нетленных». Правила проєкту — у [CLAUDE.md](CLAUDE.md), карта сюжетних ниток — у [docs/threads.md](docs/threads.md).

## Команди

```
npm install
npm run dev      # локальний сервер
npm test         # Vitest: рушій, пазли, стан, валідація контенту
npm run lint
npm run build    # tsc --noEmit + vite build → dist/
```

## Структура

- `src/engine` — стан, умови, переходи, валідація, завантаження контенту по главах
- `src/puzzles` — видіння, висновки, вхід-акровірш, дошка
- `src/ui`, `src/fx`, `src/art` — вкладки й оверлеї, ефекти, SVG-ескізи
- `src/store`, `src/sync`, `src/auth`, `src/settings` — збереження (гість і акаунт), злиття прогресу, вхід, налаштування
- `content/stories/obitel/` — уся історія: `story.json`, глави, записки, справи, докази, люди, телефон, загадки
- `neon/migrations/` — таблиці `profiles`, `saves` і RLS (Neon Data API)

Тест `tests/content.test.ts` падає, якщо сцена веде до неіснуючої сцени, доказу чи справи.

## Акаунти (необов'язково, Neon)

Без налаштувань гра працює як гість (прогрес у браузері). Щоб увімкнути вхід і хмарні збереження:

1. **Neon Console** → проєкт → потрібна гілка → **Data API** → поставте «Use Neon Auth» (і «Grant public schema access», якщо є) → **Enable Data API**.
2. **SQL Editor** → виконайте `neon/migrations/*.sql` → на сторінці Data API натисніть **Refresh schema cache**.
3. **Settings → Auth** (у документації також Better Auth): скопіюйте Auth URL; Google увімкнений із спільними ключами (лише для розробки), для продакшену додайте власні; для листа з кодом потрібне підтвердження пошти.
4. Додайте домени сайту в довірені (Trusted domains), а для `localhost` — тумблер Allow Localhost.
5. Скопіюйте `.env.example` у `.env` і заповніть `VITE_NEON_DATABASE_URL`. На Vercel ту саму змінну додайте в **Settings → Environment Variables**.

## Деплой на Vercel

1. Запушити репозиторій на GitHub.
2. На vercel.com: **Add New → Project** → імпортувати репозиторій.
3. Framework Preset: **Vite** (визначається автоматично). Build Command `npm run build`, Output Directory `dist`.
4. **Deploy**. Кожен push у `main` викликає новий деплой.

Через CLI: `npm i -g vercel`, потім `vercel` (прев'ю) і `vercel --prod`.
