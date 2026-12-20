# FocusFlow

[Open FocusFlow](https://focusflow-blue-nine.vercel.app/)

FocusFlow is a study dashboard for timing focus sessions, planning tasks, and tracking progress toward goals. Use it in a browser or through the Windows desktop app.

![FocusFlow on desktop showing the study timer and tasks](docs/media/focusflow-desktop.jpg)

<details>
<summary>See the mobile dashboard</summary>

![FocusFlow's timer on a phone-width screen](docs/media/focusflow-mobile.jpg)

</details>

## What you can do

- **Focus timer:** Start a timed study session and see completed minutes on your dashboard. The Windows app also offers a floating timer alarm.
- **Tasks:** Add tasks, organize them by priority and difficulty, and mark them done. Signed-in edits that can't sync immediately can be retried.
- **Goals:** Set milestones for the week, month, year, or longer.
- **Progress:** See study time, completed sessions, task totals, streaks, and XP.

## Run locally

You'll need Node.js 20.9 or later, npm, and a development PostgreSQL database.

1. Install dependencies with `npm ci`.
2. Create a local `.env` with `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`. Use `http://localhost:3000` for the local auth URL. For Google sign-in, also configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. Apply the checked-in migrations to your development database with `npx prisma migrate deploy`.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000).

`npm run build` builds the web app, and `npm start` serves the build. Run `node --test tests/*.test.mjs` for the timer and task-sync regression tests.

## Windows desktop app

From the repo root on Windows, run `npm run electron:dev` to open the desktop wrapper or `npm run electron:build` to create an installer in `dist/`. The wrapper opens the hosted app by default. To develop locally, set `$env:AURELION_APP_URL = 'http://localhost:3000'` in PowerShell before launching it.
