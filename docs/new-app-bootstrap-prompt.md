Собери каркас нового приложения **<APP_NAME>** по образцу моего проекта anygym.
Работаем через **OpenSpec**: сначала спецификация и задачи, потом код.

## Концепт

<2–5 предложений: что за приложение, для кого и на какой главный вопрос оно отвечает>

## Образец

Публичный репозиторий: https://github.com/ArtsiomKazlouski/anygym

Склонируй его **рядом** с новым проектом, не внутрь:
`git clone --depth 1 https://github.com/ArtsiomKazlouski/anygym ../anygym-ref`.
Из него переносится только обвязка с адаптацией имён и текстов. Логику предметной
области (движок веса, залы, тренировки) не переноси. Полезно прочитать
`README.md`, `docs/DESIGN.md`, `src/db/schema.ts`, `src/auth*.ts`, `src/proxy.ts`,
`src/db/index.ts`, `src/components/`.

## Порядок работы

1. **Окружение.** Проверь Node ≥ 22.20 (этого требует OpenSpec) и git.
   Чего не хватает, не ставь сам: скажи мне.
2. **Проект.** Запусти `create-next-app` (TypeScript, App Router, `src/`, Tailwind,
   ESLint, алиас `@/*`). Потом `npm run dev` один раз: он сгенерирует `AGENTS.md`.
   Прочитай `node_modules/next/dist/docs/`.
3. **OpenSpec.**
   - Установка: `npm install -g @fission-ai/openspec@latest`.
   - Инициализация: `openspec init --scope project --tools claude`. Skills ложатся
     в репозиторий (`.claude/skills/`, `.agents/skills/`) и едут вместе с ним.
   - Заполни `openspec/config.yaml`:
     - `context:` — коротко, 10–15 строк: стек, язык, слои, ссылки на `README.md`
       и `docs/DESIGN.md`. Подробная документация живёт там, а не в config.
     - `rules.tasks`: последняя задача любого изменения — `npm run typecheck`,
       `lint`, `test`, `build`.
     - `rules.proposal`: тексты на русском.
   - Форматные маркеры OpenSpec (`## Requirements`, `### Requirement:`,
     `#### Scenario:`, SHALL/MUST) не переводи. Проверка:
     `openspec validate --all --strict`.
4. **Каркас как первое изменение.** Через `/openspec-propose` создай изменение
   `add-app-scaffold`: proposal, specs, `tasks.md` по разделам ниже. Capabilities:
   `auth` (вход через Google по allowlist, пустой список = никого, сессия 180 дней),
   `health` (диагностика env и БД без утечки значений), `app-shell` (PWA, навигация,
   индикатор активности, футер сборки). **Покажи мне proposal и остановись.**
   После моего «ок» запускай `/openspec-apply-change`, затем `/openspec-archive-change`:
   базовые specs окажутся в `openspec/specs/`.
5. **Концепт.** Через `/openspec-explore` задай мне вопросы по концепту.
   По ответам заведи каркас `docs/DESIGN.md` и предложи первое доменное изменение.
   Код домена без моего ок не пиши.

## Стек (как в anygym)

- **Next.js 16** (App Router), **React 19**, TypeScript strict. Это НЕ тот Next.js,
  что в обучающих данных. Middleware теперь называется `src/proxy.ts`, у страниц
  и лейаутов глобальные типы `PageProps`/`LayoutProps`. `AGENTS.md` и `CLAUDE.md`
  (`@AGENTS.md`) пишет сам `next dev`, их нужно коммитить.
- **Tailwind 4** через `@tailwindcss/postcss`, конфигурация в CSS (`@theme inline`),
  файла `tailwind.config` нет.
- **Neon Postgres**: `@neondatabase/serverless`, драйвер `drizzle-orm/neon-http`.
  Agent skills Neon скопируй из `../anygym-ref/.claude/skills/` вместе со `skills-lock.json`.
- **Drizzle ORM 0.45 + drizzle-kit 0.31**. `casing: 'snake_case'`, миграции в `drizzle/`,
  DDL идёт через `DATABASE_URL_UNPOOLED`.
- **Auth.js v5** (`next-auth@beta`) + `@auth/drizzle-adapter`, провайдер Google.
- Скрипты: **tsx** (`--env-file=.env.local`). Тесты: **node:test** (`src/**/*.test.mts`,
  импорты с `.ts`, `allowImportingTsExtensions`).
- **ESLint 9** (flat, `eslint-config-next`), **Prettier**:
  `{"semi": false, "singleQuote": true, "printWidth": 96, "trailingComma": "all"}`.
- Хостинг **Vercel**, Git-интеграция, push в `main` = деплой, GitHub Actions нет.

## Что перенести из образца

| Файл | Что важно сохранить |
| --- | --- |
| `package.json` → `scripts` | `dev build start lint typecheck test db:generate db:migrate db:studio db:backup` |
| `drizzle.config.ts` | dotenv из `.env.local`, сначала UNPOOLED, затем обычный URL, `casing: 'snake_case'` |
| `src/db/index.ts` | ленивый `getDb()` + `db`-Proxy с трапом `getPrototypeOf`, понятные ошибки на кривой `DATABASE_URL` |
| `src/db/schema.ts` | пока только таблицы Auth.js с префиксом `auth_` (uuid id) + шапка с соглашениями |
| `src/auth.config.ts` | edge-безопасная часть: Google, JWT на 180 дней, allowlist, uid в токен и сессию, `pages.signIn` |
| `src/auth.ts` | `NextAuth(() => ({...}))` функцией, адаптеру отдаётся `getDb()`, а не прокси |
| `src/proxy.ts` | `NextAuth(authConfig).auth` без БД + matcher-исключения (`api/auth`, `api/health`, `signin`, статика, иконки, манифест) |
| `src/types/next-auth.d.ts` | `session.user.id`, `JWT.uid` |
| `src/app/api/auth/[...nextauth]/route.ts`, `src/lib/auth-actions.ts` | как есть |
| `src/app/api/health/route.ts` | env только `true/false`, `select 1`, 503 если не ок |
| `src/app/signin/page.tsx` | вход server action'ом |
| `src/app/layout.tsx` | Geist с `cyrillic`, `lang="ru"`, `appleWebApp`, viewport (`maximumScale: 1`, `viewportFit: 'cover'`, themeColor light/dark), `ActivityProvider` |
| `src/app/manifest.ts`, `icon.tsx`, `apple-icon.tsx` | PWA `standalone`, иконки через `ImageResponse`, без бинарников |
| `src/app/globals.css` | переменные темы + dark, `touch-action: manipulation`, анимации `<app>-running`/`<app>-done` (animation, не transition) + `prefers-reduced-motion` |
| `src/components/activity.tsx` | полоса сверху во время server action + вспышка «готово», отступ под safe-area |
| `src/components/submit-button.tsx` | `useFormStatus`, `active:scale`, обводка у нажатой кнопки, гашение остальных |
| `src/components/build-footer.tsx` | `VERCEL_GIT_COMMIT_SHA` + перезагрузка в один тап |
| `src/components/sign-out.tsx`, `app-nav.tsx` | выход с `confirm`, навигация строкой пилюль |
| `scripts/backup.mts` | дамп таблиц в `backups/*.json`, bytea → base64, порядок таблиц по FK |
| `.env.example`, `.gitignore` | комментарии, откуда брать переменные; `.neon`, `/backups`, `.env*` с `!.env.example` |
| `.claude/launch.json` | `npm run dev`, порт 3000 |
| `README.md` | на русском: стек, запуск, команды, деплой и переменные Vercel, миграции, бэкапы, установка на телефон, структура |

## Соглашения

- Слои: `src/app` — маршруты, `src/components` — UI, `src/lib/<домен>/` —
  `queries.ts`, `actions.ts` (`'use server'`) и чистые функции с тестами рядом.
- Server actions: `requireUser()` → `auth()` → `redirect('/signin')`, хелпер `str(formData, key)`.
  Владение проверяется через `userId` в `where`. После изменения — `revalidatePath`/`redirect`.
- У каждой пользовательской таблицы есть `userId` → `auth_user.id`, `onDelete: 'cascade'`.
- Mobile-first: `max-w-md mx-auto`, `min-h-dvh`, крупные зоны нажатия,
  `loading.tsx` с той же полосой.
- Картинки: сжатие в браузере (WebP, ≤ 400px, `imageOrientation: 'from-image'`),
  хранение в `bytea`, отдельный route с `auth()` и `private, immutable` + `?v=updatedAt`.
- Разделение документов: OpenSpec specs описывают, **что** система делает
  (требования и сценарии). `docs/DESIGN.md` — **почему так** и **как устроено**
  (модель данных, алгоритмы, отвергнутые варианты).
- Комментарии, интерфейс и коммиты на русском. Комментарий объясняет «почему».
  Заголовок коммита говорит, что изменилось для пользователя.

## Грабли, на которые anygym уже наступил

1. Сборка не должна требовать `DATABASE_URL`: БД ленивая, конфиг Auth.js передаётся функцией.
2. DrizzleAdapter на Proxy падает с «Unsupported database type»: ему нужен настоящий клиент.
3. `proxy.ts` работает на edge и не должен тянуть драйвер Postgres:
   отсюда разделение на `auth.config.ts` и `auth.ts`.
4. Установленная PWA на iOS держит куки отдельно от Safari, поэтому JWT живёт 180 дней.
5. Allowlist проверяется только при входе. Тот, у кого `AUTH_SECRET`, выпишет себе сессию сам.
6. Если вход на Vercel падает на колбэке, нужен `AUTH_TRUST_HOST=true`.
7. Миграции не запускаются в сборке, только локально (`db:generate` → `db:migrate`).
8. Бесплатный Neon: восстановление только за последние 6 часов и один снимок.
   Отсюда `db:backup` перед миграциями с данными.
9. Шаблон create-next-app перебивает Geist на Arial в `globals.css`: это нужно поправить.

## Инфраструктура (делаю я, ты подсказываешь команды)

- Новый проект Neon → `neon link --project-id <id> --branch production`
  (заполнит `DATABASE_URL*` в `.env.local`).
- `npx auth secret` → `AUTH_SECRET`.
- Отдельный OAuth client в Google Cloud Console. Redirect URI:
  `http://localhost:3000/api/auth/callback/google` и `https://<домен>/api/auth/callback/google`.
- Новый репозиторий на GitHub + новый проект на Vercel. Переменные:
  `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ALLOWED_EMAILS`.

## Готово, когда

- `add-app-scaffold` применён и заархивирован, `openspec/specs/` содержит `auth`,
  `health`, `app-shell`, `openspec validate --all --strict` проходит.
- `npm run build` проходит **без** `.env.local`; `typecheck`, `lint`, `test` зелёные.
- Первая миграция (только `auth_*`) применена. `/api/health` → `ok: true`.
  Вход через Google работает, чужая почта не пускается.
- Главная — пустой экран с навигацией, футером сборки и выходом;
  приложение ставится на телефон.
- README и каркас `docs/DESIGN.md` написаны, первый коммит «Каркас <APP_NAME>: …» сделан.
