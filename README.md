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
- `src/store` — інтерфейс `Store` і `LocalStore`
- `content/` — JSON: глави (`chapters/chNN.json`), записки, справи, докази, люди, телефон, загадки

Тест `tests/content.test.ts` падає, якщо сцена веде до неіснуючої сцени, доказу чи справи.

## Деплой на Vercel

1. Запушити репозиторій на GitHub.
2. На vercel.com: **Add New → Project** → імпортувати репозиторій.
3. Framework Preset: **Vite** (визначається автоматично). Build Command `npm run build`, Output Directory `dist`.
4. **Deploy**. Кожен push у `main` викликає новий деплой.

Через CLI: `npm i -g vercel`, потім `vercel` (прев'ю) і `vercel --prod`.
