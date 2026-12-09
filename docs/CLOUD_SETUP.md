# Accounts and sync: setting up Firebase

The site works without any of this, saving progress on the device. With a Firebase project behind it, people sign in
with Google or an email link and their progress follows them across devices. Firebase's Spark plan is free, needs no
card, and does not pause idle projects. Everything below takes about five minutes.

## 1. Create the project

1. Go to https://console.firebase.google.com with the Google account that should own the project and create a project
   (any name, for example `interview-prep`). Google Analytics can stay off.
2. Build > Authentication > Get started > Sign-in method: enable **Google**, and enable **Email/Password** with
   **Email link (passwordless sign-in)** switched on.
3. Authentication > Settings > Authorized domains: add the site's domain, for example `vgirkar.github.io`
   (localhost is already there). Sign-in only works over http(s), not from a file opened on disk.
4. Build > Firestore Database > Create database > Start in **production mode**, pick a region near your users.

## 2. Connect the site

1. Project settings (gear) > Your apps > Add app > Web. Register it, no hosting needed. Copy the `firebaseConfig`.
2. Paste it into `firebase-config.js`:

   ```js
   window.FIREBASE_CONFIG = { apiKey: '...', authDomain: 'interview-prep.firebaseapp.com', projectId: 'interview-prep', appId: '...' };
   ```

   The config is public on purpose; the rules below are what protect the data.
3. Put the project id in `.firebaserc` and deploy the security rules:

   ```sh
   npx -y firebase-tools@13 login
   npm run rules
   ```

   The rules let each signed-in user read and write only `users/{their uid}/...`.
4. Commit and push. The Sign in button appears in the sidebar as soon as the config is present.

## 3. Local development with the emulators

```sh
npm run emulators      # Auth on 9099, Firestore on 8181, project demo-prep, needs Java 11+
npm run serve          # the site on http://localhost:8765
```

Open the site with `window.FIREBASE_CONFIG = { apiKey: 'demo', projectId: 'demo-prep', authDomain: 'demo-prep.firebaseapp.com', appId: 'demo' }`
and `window.FIREBASE_EMULATOR = true` in `firebase-config.js`. In the console, `cloud.devSignIn('you@example.com')`
signs in a fake Google user. Revert both before committing.

## What syncs and how

- Five documents per user: checks, log, apps, custom, tests, plus a profile (start date, hours a day, name, email).
- Writes are debounced and sent per document; other open devices receive changes live.
- On the first sign-in from a device, what is on the device is merged with the account: ticks and logs are combined,
  the earliest completion date wins, hours and problems take the higher value, notes and links from the device win.
  On later sign-ins the account is the source of truth, except for edits made while offline, which are merged in.
- Signing out leaves the device copy in place. Clear it from Settings if the device is shared.

## 4. Daily emails for everyone

Signed-in people turn the morning plan and the evening reminder on in Settings. The GitHub Actions workflow in
`.github/workflows/daily-email.yml` runs every two hours and emails each of them once in the morning (the first run
between 6 and 14 in their own timezone) and once in the evening (the first run between 20 and 24), from their own
start date, hours a day, rest days and ticks.

1. Firebase console > Project settings > Service accounts > Generate new private key. Keep the JSON file private.
2. GitHub > the repo > Settings > Secrets and variables > Actions, add:
   - `FIREBASE_SERVICE_ACCOUNT`: the whole JSON file as one secret.
   - `MAIL_USERNAME` and `MAIL_APP_PASSWORD`: a Gmail address and an app password (Google account > Security >
     2-step verification > App passwords). Gmail allows roughly 500 recipients a day; past that, switch the transport in
     `scripts/daily-email.mjs` to a sending service such as Resend.
   - `MAIL_TO` is only used when there is no service account (single-inbox mode), and is optional: without it the
     email goes to `MAIL_USERNAME`, the Gmail account that sends it.
3. Run the workflow by hand once with dry run on to see who would get what. The built emails are attached to the run.

Without the service account secret the workflow keeps the old behaviour: one email to `MAIL_TO` (or to `MAIL_USERNAME`) from the default dates.

## 5. Punctual emails

GitHub runs a schedule when it gets round to it. In December 2026 this repo's scheduled runs started ten to thirteen
hours late, so the schedule above only promises an email somewhere inside each window. A run started by hand, or by
an API call, begins within seconds. For an email at the same minute every day, let a free cron service call the
workflow:

1. GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
   Repository access: only this repo. Permissions: Actions, read and write. Nothing else. Copy the token.
2. On a cron service (cron-job.org works and is free) create two jobs, one at 07:00 and one at 21:00 in your timezone,
   both as a POST to
   `https://api.github.com/repos/vgirkar/interview-prep-tracker/actions/workflows/daily-email.yml/dispatches`
   with the headers `Authorization: Bearer <the token>`, `Accept: application/vnd.github+json` and
   `Content-Type: application/json`, and the body `{"ref":"main","inputs":{"mode":"morning","dry_run":"false"}}`
   for the morning job and `"mode":"evening"` for the evening one. GitHub answers 204 and the run starts.
3. Leave the schedule in the workflow as it is. A run that already sent leaves a `sent-<kind>-<date>` artifact, so a
   late scheduled run after the punctual one sends nothing.

The same call from a terminal sends right now: `gh workflow run daily-email.yml -f mode=morning -f dry_run=false`.
Add `-f date=2026-12-19` to send that day's email as a test: the subject says which day, and the real email for the
day still goes out.
