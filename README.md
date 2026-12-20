# FocusFlow / Time Manager 2.1

FocusFlow combines a study timer, tasks, goals, and progress tracking in a single dashboard. This release is developed on `time-manager-v2.1` separately from `master`.

## How it works

- **Dashboard:** Start a focus session and check today’s study time, tasks, and progress.
- **Tasks:** Add and organize tasks, then mark them complete as you work.
- **Goals and XP:** Set milestones and see how completed work contributes to your progress.
- **Windows app:** The Electron wrapper opens the web dashboard and offers a separate floating timer alarm.

## What changed in 2.1

- The dashboard shows a startup state immediately and waits to fetch secondary tabs until you open them.
- Failed timer saves stay available to retry without crediting the same session twice.
- Task edits can be retried after a connection failure without moving them into guest storage.
- Dashboard task counts use database summaries, and default goal groups are initialized once.

Run `node --test tests/*.test.mjs` for the focused timer and task-sync regression tests.

## Run the web app locally

You’ll need Node.js 20.9+ and a PostgreSQL database. Use a local or disposable database, not production.

1. Run `npm ci`.
2. Add a `.env` with `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`. Use `http://localhost:3000` for the local auth URL. For Google sign-in, configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for the same environment.
3. Run `npx prisma migrate deploy` to apply the checked-in migrations to the database.
4. Run `npm run dev` and open `http://localhost:3000`.

`npm run lint` checks the source. `npm run build` builds the web app; `npm start` serves that build.

## Run or package the Windows app

From the repo root on Windows, use `npm run electron:dev` to open the desktop wrapper, or `npm run electron:build` to create an NSIS installer in `dist/`. The wrapper uses the existing hosted website by default. For a local development session, set `$env:AURELION_APP_URL = 'http://localhost:3000'` in PowerShell before launching it; the wrapper can start the local web server.

## Deployment

This branch is intended for a Vercel preview. Production remains on `master`.
