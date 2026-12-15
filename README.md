# Interview prep tracker

A single-page tracker for two plans on one calendar. Interview prep, Wednesday 16 December to 21 April (18 weeks and a day; the first week is short, Wednesday to Sunday, and the items written for its Monday and Tuesday spread over the days it has): DSA, system design, LLD and machine coding, behavioural, applications, AI rounds (with LangChain, LangGraph and LangSmith), machine learning and the Python data stack (NumPy, pandas, scikit-learn, PyTorch) three days a week with SQL every Wednesday and PySpark every Friday, cloud and infrastructure (Docker, Kubernetes, AWS and GCP), a Wednesday code round that alternates between a code comprehension exercise in the style of Google’s reading round and an AI debugging round (a model writes the code and plants three defects, you find and fix them with a test; the method is in `docs/AI_DEBUGGING_ROUND.md`), and a 90-minute live AI engineering assignment every Saturday. The prep is written for six hours a day Monday to Friday, about five on Saturday, and nothing on Sunday but the weekly test; extras that do not fit a week are unscheduled. Then, after a four-day break, the full stack roadmap, 26 April to 18 July (twelve weeks): Python in depth, Django, FastAPI, Flask, PostgreSQL and Redis, React for the stack, Docker and CI, a capstone, alongside JavaScript, TypeScript, Node, Express, MongoDB, React and a MERN capstone.

Open `index.html`, or deploy the folder to any static host. There is no build step and nothing to install. Progress is saved in the browser’s local database (IndexedDB, with localStorage as the fallback) on each device, with a journal of what you did and a restore point at the start of every day; it can be exported and restored as a JSON backup, reset in whole or in part, or erased, all from Settings. Served over HTTPS it installs as an app and works offline. With a Firebase project configured (see `docs/CLOUD_SETUP.md`), people sign in with Google or an email link and their progress syncs across devices, live.

## Files

- `index.html`: the page shell.
- `app.css`: styles. Dark surfaces with an orange accent by default, in the style of takeUforward, and a light theme.
- `plan.js`: both plans: phases (`PHASES`), tracks, items, dates and links, the day splits per phase and the weekly test papers per phase (`TESTS`), including every problem of Striver’s A2Z sheet (455 problems with a practice link and, where one exists, a video), the Hello Interview design breakdowns and key technologies, and the awesome-low-level-design problem list. Edit this file to change the plan.
- `questions.js`: question banks keyed by item: weekly test prompts, high-level and low-level design prompts, and Outcome School’s AI engineering question bank (Apache 2.0) with answer links.
- `app.js`: the app: the Today, Plan, Tracks, Review, Tests, Applications, Progress and Settings pages, the navigation bar, search and commands, focus timer and stopwatch, the data panel with restore points and resets, backups, and the sync layer with device-to-account merging.
- `db.js`: the local database on IndexedDB: documents, the journal and restore points.
- `sw.js`, `manifest.webmanifest` and `icons/`: the offline copy and the home-screen install.
- `cloud.js` and `firebase-config.js`: optional accounts and sync on Firebase Auth and Firestore. `firestore.rules` gives each user access to their own data only. `npm run emulators` runs it all locally.
- `scripts/daily-email.mjs`: builds and sends the morning plan and the evening reminder, per signed-in person from Firestore or to one inbox (`MAIL_TO`, or the sending Gmail account), run twice a day by the GitHub Actions workflow in `.github/workflows/daily-email.yml`.
- `docs/AI_DEBUGGING_ROUND.md`: the AI debugging round: the 45-minute method, the prompt that sets an exercise with planted defects, the checklist of where model-written code goes wrong, the nine rounds and the full mock.

## Using it

- Navigation, in the style of takeUforward’s prep hub: a top bar, then a grouped sidebar (Prep: Today, Plan, Progress; Practice: every track; the roadmap tracks; Review and Tests; Applications; Settings) that collapses to an icon rail, with the content filling the rest of the screen. On a phone the main sections sit in the bottom bar and the rest under More.
- Track pages: the list fills the width with one line per item, like a sheet table, and the progress, counts and resources sit in a rail on the right on wide screens.
- Today: the date, where you are in the plan, the plan for the day (or any day, with the day switcher) grouped by track and section, the log for that day with rings for problems, hours and items, and what is due for review.
- Plan: the two phases on one bar, any week day by day, and how a six-hour day splits.
- Tracks: a card per subject with its progress and what is due this week, then each track’s page with a sub-navigation across the tracks.
- Progress: streak, active days, hours, problems and ticks, the activity calendar for the whole plan (tap a day to open its plan), progress against the sheet’s pace, hours per day, and the badges.
- DSA: every sheet problem under its step and section, with difficulty, a solve link and a video. Ticking a problem counts toward the day’s DSA ring; the stepper on Today is for practice outside the sheet.
- Tracks: every item with its date, learning links, notes, saved links, a revise flag and, where there is one, a question list to expand. Filter by today, this week, not done or to revise, or search.
- Applications: a board you can drag cards across, or a list. Status, next step and weekly target.
- Weekly tests: a random paper from the week just finished. Prep weeks: three DSA problems (easy, medium, hard where the week has them), one system design question, one 45-minute LLD build, three AI, three machine learning, SQL or PySpark, two cloud, two behavioural and one AI debugging question. Roadmap weeks: three Python, two JavaScript or TypeScript and two Node or MERN questions and one sixty-minute build. Each question has its own clock. The paper is fixed once the week is due; New paper draws another. Take the test runs it question by question, scores as you go, pauses, survives a reload and saves a score per part. The part timers and manual 0 to 5 scores stay.
- Phases: Today, Plan, the day split and the emails say which phase and week you are in (Prep day 12 of 129, Full stack week 2 of 12). Progress shows the current phase’s tracks. The break between the phases, 22 to 25 April, has nothing planned.
- Review: anything marked with Revise comes back on a schedule (two days, then five, twelve and thirty; Got it moves it on, Still shaky brings it back tomorrow, four passes graduate it). Drill 10 questions pulls random questions from everything covered so far, weighted towards shaky items, with a three-minute clock and a rating per question. Time it on a problem starts a stopwatch that stops when the problem is ticked, so every solve has its minutes against a target of 20, 35 or 50. Weak spots ranks sections by shaky answers, slow solves, fresh revise marks and low weekly test scores, each with a drill of its own.
- Local database: Settings opens it (Your data, Open the database). What is stored, restore points (one at the start of every day, one before any reset, import or restore, and any you save), a reset of everything or just ticks, the log, tests or applications, each with an undo, and an erase. Recent activity lists the last things you did.
- Install: on a phone or desktop, the browser’s install option (or Share, then Add to Home Screen on iPhone) puts it on the home screen, full screen and offline.
- Settings: plan start date and hours a day per person, theme (dark with an orange accent by default; light, or follow the system), backups, sign in and out, daily emails. The plan is written for six hours a day; fewer hours stretch it over more days and more hours shorten it, and every date, goal and email follows.
- Rest days: if a day is not possible, press Rest day on it (or "Can’t practise today" at the top of Today). Nothing is planned for that day, everything after it moves one day later, and the plan ends a day later. Undo it the same way. With accounts set up, the daily emails come from each person's own plan, rest days included.
- Press Ctrl K or Cmd K anywhere to jump to a section, search items or run an action such as logging a problem or starting a focus session.

## Sources

- Striver’s A2Z DSA sheet by takeUforward, problem list via the Codolio sheet export.
- Hello Interview, System Design in a Hurry: problem breakdowns and key technologies.
- ashishps1/awesome-low-level-design: LLD and concurrency problems.
- Outcome School, AI engineering interview questions company-wise (Apache 2.0).
