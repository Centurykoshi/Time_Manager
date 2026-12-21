# FocusFlow

[Open FocusFlow in your browser](https://focusflow-blue-nine.vercel.app/)

FocusFlow brings a timer, a task list, and study goals into one workspace. You can try the timer or keep a task list without an account. Sign in when you want completed sessions saved to your dashboard, tasks synced to your account, or access to Goals and Experience.

## 1. Plan one focus session

![Live FocusFlow dashboard with arrows pointing to the focus preset, Start, the task-title field, and All Todos](docs/media/guide/live-dashboard.webp)

1. **Choose a duration.** On **Main**, pick **25m Focus** for a study session, **5m Short** for a short break, or **15m Long** for a longer break. The center of the timer shows the selected duration.
2. **Start the countdown.** The same button becomes **Pause** while the timer runs and **Resume** when paused. Sign in before timing work you want recorded; a guest run does not add completed minutes to an account.
3. **Give the session a task.** Under **Quick add**, enter a concrete next step, such as “Review chapter 2.” Select **Add task**. This creates a task rather than starting the timer.
4. **Open All Todos** to see your list and browse different periods. Return to **Main** when you're ready to focus.

<details>
<summary>See the dashboard at phone width</summary>

![FocusFlow timer and presets on a narrow phone-width dashboard](docs/media/focusflow-mobile.jpg)

</details>

## 2. Add detail only when you need it

![Live All Todos screen with arrows to the task title, optional details, Add task, and period filters](docs/media/guide/live-task-composer.webp)

1. **Name the task.** A title is enough. The screenshot shows an unsaved example, not somebody’s task history.
2. **Open Task details (optional)** to add notes, estimate the work in minutes, or select a difficulty: Easy, Medium, Hard, or Boss. For a reading session, “Summarize the three examples” gives you a clear stopping point.
3. **Select Add task** to put it on the list. Mark the task done when you finish. Guest tasks stay in this browser. For a signed-in change that has not synced, use the retry control instead of adding the task again.
4. **Change the period** to find older items. If today’s list is empty, try **Week** or **All Time** before creating a duplicate.

## 3. Track a measurable goal

1. In **Goals**, select **New goal**. Set **Goal name**, a numeric **Target**, and **Count in**, the unit you’ll log. For example, “Review a chapter,” target **3**, measured in **chapters**.
2. Choose a **Time frame** and select **Create goal**. Use the period filters to see just weekly, monthly, yearly, or all-time goals. The time frame describes the target window; the count does **not** reset automatically.
3. Check the card’s progress bar to see how far you are from the target.
4. Use **Log 1** when you finish a unit. If you add one by mistake, use **Undo**. For a larger correction, **Adjust** lets you enter the total you have actually completed.

## 4. Understand your XP

1. **Level** shows lifetime progress, including how much XP remains before the next level.
2. **Today** breaks down where today’s points came from: tasks, focus sessions, and net goal progress. A saved 25-minute session earns **2 XP** because each full ten minutes in a session earns one point.
3. Expand **How do I earn XP?** for the rules. Task difficulty matters, undoing goal progress subtracts its XP, and up to **120 XP** counts per day. Each **500 lifetime XP** earns a level.
4. **Last 7 days** shows daily totals including today. **Recent XP activity** helps explain individual task and goal changes rather than just showing an overall number.

## Run locally

You'll need Node.js 20.9 or later, npm, and a development PostgreSQL database.

1. Install dependencies with `npm ci`.
2. Create a local `.env` with `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`. Use `http://localhost:3000` for the local auth URL. For Google sign-in, also configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. Apply the checked-in migrations to your development database with `npx prisma migrate deploy`.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000).

`npm run build` builds the web app, and `npm start` serves the build. Run `node --test tests/*.test.mjs` for the timer and task-sync regression tests.

## Windows desktop app

From the repo root on Windows, run `npm run electron:dev` to open the desktop wrapper or `npm run electron:build` to create an installer in `dist/`. The wrapper opens the hosted app by default. To develop locally, set `$env:AURELION_APP_URL = 'http://localhost:3000'` in PowerShell before launching it.
