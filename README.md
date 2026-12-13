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
- `supabase/migrations/` — таблиці `profiles`, `saves` і RLS

Тест `tests/content.test.ts` падає, якщо сцена веде до неіснуючої сцени, доказу чи справи.

## Акаунти (необов'язково)

Без налаштувань гра працює як гість (прогрес у браузері). Щоб увімкнути вхід і хмарні збереження:

1. Створіть проєкт на supabase.com, застосуйте `supabase/migrations/*.sql` (SQL Editor або `supabase db push`).
2. **Authentication → Providers**: увімкніть Email (magic link) і, за бажанням, Google (потрібен OAuth-клієнт у Google Cloud).
3. **Authentication → URL Configuration**: додайте адресу сайту (і `http://localhost:5173`) у Site URL / Redirect URLs.
4. Скопіюйте `.env.example` у `.env` і впишіть `VITE_SUPABASE_URL` та `VITE_SUPABASE_ANON_KEY` (Project Settings → API).
   На Vercel ті самі змінні додайте в **Settings → Environment Variables**.

## Деплой на Vercel

1. Запушити репозиторій на GitHub.
2. На vercel.com: **Add New → Project** → імпортувати репозиторій.
3. Framework Preset: **Vite** (визначається автоматично). Build Command `npm run build`, Output Directory `dist`.
4. **Deploy**. Кожен push у `main` викликає новий деплой.

Через CLI: `npm i -g vercel`, потім `vercel` (прев'ю) і `vercel --prod`.
