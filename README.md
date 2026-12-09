# Personal dashboard

One calm place to organise your life: your day, habits, people, notes, dates you must not forget, money, goals and more. It runs **on your own computer**. There is no account, no cloud and no tracking: your data stays in one file on your PC.

Free and open source under the [MIT licence](LICENSE).

## What's inside

| Area | What it does |
|---|---|
| **Today** | Your one thing for the day, tasks with a top 3, a focus timer, a mood and energy check-in, what's coming up, and small tiles from every other area |
| **Week** and **Weekly review** | Plan the coming days, repeating tasks, and a review every Sunday with your numbers |
| **Habits & health** | Habits with streaks, sleep, workouts, journal, and Apple Health from your iPhone |
| **People** | Birthdays and "keep in touch" reminders for the people who matter |
| **Notes & lists** | Quick notes and tick-off lists (shopping, packing), pinned ones show on Today |
| **Life admin** | Passport, car inspection, insurance, contracts, tax: a reminder before each date |
| **Goals** | Yearly goals with quarterly key results that can fill themselves |
| **Reading & learning** | Books, courses and podcasts with where you are |
| **Money** | Budget, bank import (ABN AMRO), fixed costs, savings goals and net worth |
| **Portfolio**, **Business**, **Social**, **Trading** | Optional extra areas: stocks, side projects, TikTok and LinkedIn numbers, a trading journal |

Turn areas on or off at any time under **Settings → Areas**. The extra areas start switched off.

Also: an AI assistant (Claude, with your own API key), a morning brief, phone notifications, search (`Ctrl+/`), quick add (`Ctrl+K`), keyboard shortcuts (`?`), daily backups, export of all your data, light and dark mode, and layouts for phones and 49 inch ultrawide screens.

---

## Install on Windows (the easy way)

1. **Download** this project: on GitHub press **Code → Download ZIP**, then right-click the ZIP and choose **Extract All**. Put the folder somewhere you keep things, for example in `Documents`. (Know git? `git clone` makes updating easier, see "Updating".)
2. Open the folder and **double-click `Install.cmd`**. If Windows asks whether you trust it, choose **More info → Run anyway** (or **Run**).
3. Answer its questions. It:
   - checks for Node.js (the engine the dashboard runs on) and offers to install it,
   - asks you to choose a password for the dashboard,
   - downloads the parts it needs and makes the database (a few minutes the first time),
   - asks whether the dashboard may start by itself when you log in to Windows,
   - opens <http://localhost:3000> in your browser.
4. Log in with your password. A short setup asks your name, your town (for the weather) and which areas you want. The dashboard starts with example data so you can look around; remove it with one click when you're ready (a bar on Today shows how).

If Windows asks whether **Node.js** may use the network, choose **Private networks** and **Allow**. That lets your phone reach the dashboard at home.

Running `Install.cmd` again is safe: it never deletes your data or your settings, and it makes a copy of your database first.

### Install by hand (Windows, Mac or Linux)

You need [Node.js](https://nodejs.org) 22 LTS (20.19+ and 24+ work too).

```bash
git clone <this repository's address> personal-dashboard
cd personal-dashboard
cp .env.example .env.local   # Windows: copy .env.example .env.local
# Edit .env.local: set APP_PASSWORD, SESSION_SECRET (32+ random characters) and NEXT_PUBLIC_TIME_ZONE
npm install
npm run setup
npm run build
npm start
```

Then open <http://localhost:3000>.

---

## Every day

With autostart on, the dashboard starts by itself when you log in to Windows and runs in the background. No window stays open.

| You want to… | Run this in the project folder (PowerShell) |
|---|---|
| Start it | `powershell -ExecutionPolicy Bypass -File scripts\windows\start-dashboard.ps1` |
| Stop it | `powershell -ExecutionPolicy Bypass -File scripts\windows\stop-dashboard.ps1` |
| Restart it (after changing `.env.local`) | stop, then start |
| Turn starting with Windows on | `powershell -ExecutionPolicy Bypass -File scripts\windows\install-autostart.ps1` |
| Turn it off | `powershell -ExecutionPolicy Bypass -File scripts\windows\remove-autostart.ps1` |
| See what went wrong | open `logs\dashboard.log` |

## Updating

If you downloaded with `git clone`, one command does everything (a safety copy of your data, download, database update, build, start):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\update-dashboard.ps1
```

If you downloaded the ZIP: download the new ZIP, extract it, copy `prisma\dev.db`, `prisma\settings.key`, the `uploads` folder and `.env.local` from your old folder into the new one, and double-click `Install.cmd` in the new folder.

Updates never delete or overwrite what you entered, and they never add example data again once you removed it.

---

## Settings

Open **Settings** with the gear icon at the bottom of the menu.

- **Areas**: turn parts of the dashboard on or off. Turning one off hides it from the menu, Today, search and reminders; its data stays.
- **Weather place**: type your town and pick it from the list.
- **Reminders**: what you want to be reminded of and from what time, plus phone notifications (below).
- **Connections**: your name, a few words about you for Claude, and the keys for Claude, Apple Calendar, Apple Health and market headlines. Keys and passwords are saved encrypted on your computer.
- **Your data**: export everything, or start over (see "Your data").
- **Free data sources**: turn off the unofficial price feeds if you prefer (see "Outside services").

### Time zone

The dashboard decides when a new day starts with `NEXT_PUBLIC_TIME_ZONE` in `.env.local` (for example `Europe/Amsterdam` or `America/New_York`). The installer fills in your computer's time zone. If you change it, run `npm run build` and restart.

### Connecting Claude (AI features)

1. Go to <https://console.anthropic.com>, make an account and add credits under **Billing**. This is separate from a claude.ai subscription.
2. Open **API Keys → Create Key** and copy the key (starts with `sk-ant-`).
3. Paste it in **Settings → Connections → Claude** and press **Test**.

You pay per use: a question costs roughly a few euro cents, the morning brief about 1-2 cents a day. Set a monthly limit in the Anthropic Console under **Limits** if you want a hard cap. A cheaper model: fill in `claude-sonnet-5-5` under **Model**.

Claude reads the dashboard data it needs to answer you. It never saves anything by itself: a task or journal entry it suggests is only saved after you press **Confirm**. Everything Claude writes is marked as written by AI.

### Connecting Apple Calendar (read only)

1. Go to <https://account.apple.com>, open **Sign-In and Security → App-Specific Passwords** and make one called `Dashboard`.
2. In **Settings → Connections → Apple Calendar**, fill in your Apple ID e-mail and that password, and press **Test**.

Optional: only some calendars (names as in the Calendar app, comma-separated). Without an Apple password you can use public calendar links (`webcal://…`) instead, but anyone with such a link can see that calendar.

### Phone notifications (ntfy)

1. Install the free **ntfy** app on your phone.
2. In **Settings → Reminders**, press **Make a topic**, switch on **Phone notifications** and press **Save**.
3. In the ntfy app tap **+**, paste the topic name and subscribe. Press **Send test**.

Only the reminder's short line goes to ntfy.sh. Keep the topic name to yourself: anyone who knows it can read those lines. Reminders are only sent while the PC and dashboard are running.

### Apple Health (iPhone)

Apple has no web link for health data, so a small iPhone app sends it to your dashboard.

1. In **Settings → Connections → Apple Health**, press **Make a new token** and copy it.
2. On your iPhone install **Health Auto Export – JSON+CSV** (automatic sending needs its paid Premium upgrade).
3. In that app: **Automations → New automation → REST API**. URL: the address shown on the Habits & health page, card **Apple Health link** (like `http://192.168.x.x:3000/api/health/ingest`). Header: `Authorization` with the value `Bearer ` plus your token. Format JSON, all health metrics.
4. Tap **Export now** to test.

Your PC must be on with the dashboard running, and the phone on the same Wi-Fi (or on Tailscale, below). Without Premium you can export by hand and upload the file on the Habits & health page.

### On your phone

- **At home**: open `http://<your PC's address>:3000` in Safari or Chrome on your phone (the address is shown on the Habits & health page). Then **Share → Add to Home Screen** to open it like an app.
- **Away from home**: use [Tailscale](https://tailscale.com) (free). Install it on your PC and phone with the same account, then run `tailscale serve --bg 3000` on the PC once. It shows an `https://…ts.net` address that only your own devices can open. Never open port 3000 to the internet on your router.

---

## How to use it

- **Today**: type your one thing at the top. Add tasks, star up to 3 for your top 3, drag to reorder, double-click to rename. Unfinished tasks from earlier days wait in a yellow box. The tiles link to each area.
- **Focus timer**: press **Focus block** on Today (or the timer button on a task), pick 15, 25 or 50 minutes. You get a chime at the end and the minutes count on Today, Week and the weekly review.
- **How are you today?**: tap your mood and energy once a day. After a while, Habits shows what goes with what, such as your mood after a good night's sleep or your energy on workout days.
- **Close your day**: in the evening a bar on Today opens a two-minute shutdown: move what's left to tomorrow or drop it, pick tomorrow's top 3, write one line.
- **People**: add someone with a birthday (year optional) and how often you want to be in touch. Today shows birthdays this week and who to call; press **Talked today** after you did.
- **Notes & lists**: a note or a list with tick boxes. Pin one to see it on Today. **Untick all** lets you use a packing list again.
- **Life admin**: add a date (or pick an idea like passport or car inspection), when to be reminded (for example 30 and 7 days before) and whether it repeats. Press **Renewed** when done: a repeating date moves to its next time.
- **Reading & learning**: add a book or course, press **Start**, update where you are, and rate it when you finish. A goal can count finished books by itself.
- **Habits & health**: tick off habits, log sleep and workouts, write a journal. The heatmap shows your history; click a past day to fix a forgotten tick.
- **Goals**: a yearly goal has quarterly key results. Let a key result fill itself (from a habit, savings, books finished, focus hours, net worth and more) under its ✎ button.
- **Money**: add income and expenses or import your bank file, set budgets per category, add fixed costs once (they book themselves), track savings goals and your net worth (what you own minus what you owe).
- **Week**: plan tasks on the coming days, drag them between days, and set up repeating tasks.
- **Weekly review**: on Sunday the review page shows your week in numbers. Answer three questions; with a Claude key you also get a written summary.
- **Quick add** `Ctrl+K`, **search** `Ctrl+/`, **ask Claude** `Ctrl+J`, **all shortcuts** `?`. On a Mac use Cmd.

The optional areas:

- **Portfolio**: add stocks and ETFs with their Yahoo Finance code (for example `ASML.AS`, `VWRL.AS`, `AAPL`). Prices are about 15 minutes delayed.
- **Social**: a content board (idea → script → filmed → posted) and your TikTok and LinkedIn numbers from their export files.
- **Business**: projects with a next action, and an ideas inbox.
- **Trading**: a trading journal with prop firm account limits, a pre-trade checklist and market info. The rules you type in are yours to check against your firm's own rules.

---

## Your data

- Everything is in one file, `prisma/dev.db`, plus pictures in `uploads`. Keys saved in Settings are encrypted with `prisma/settings.key`. Copy all three when you move to another PC.
- **Backups happen by themselves**: every day the dashboard runs, a copy goes to `BACKUP_DIR`, or `OneDrive\Dashboard backups`, or the `backups` folder. The last 30 are kept. The database icon at the bottom of the menu downloads one right now.
- **Export**: **Settings → Your data** downloads everything as one JSON file, or one part as a spreadsheet (CSV). Passwords and keys are never included.
- **Example data**: the bar on Today (or `/demo-data`) shows exactly which example rows it found and removes them, after making a backup.
- **Start over**: **Settings → Your data → Delete all my data** empties the dashboard. A full copy is saved in your backup folder first.
- **Restore a backup**: stop the dashboard, copy the backup file over `prisma\dev.db`, start it again.

The **About and privacy** page in the app lists what is stored, which outside services are used, and what each one receives.

## Outside services

The dashboard works without any of these. Each is only used for the feature named, and each has its own terms:

| Service | Used for | Receives |
|---|---|---|
| [Open-Meteo](https://open-meteo.com) | Weather and the place search | Your town's coordinates, or the town name you type |
| [Anthropic](https://www.anthropic.com) (Claude) | Assistant, morning brief, review summary, only with your own key | Your question and the data Claude needs to answer it |
| Apple iCloud | Your calendar, only if you connect it | Your Apple ID and app-specific password |
| Yahoo Finance | Stock and futures prices (can be turned off) | The ticker codes you follow |
| Forex Factory | Economic calendar on Trading (can be turned off) | Nothing about you |
| [Finnhub](https://finnhub.io) | Market headlines, only with your own key | Your key |
| [TradingView](https://www.tradingview.com) | The chart on Trading | Loaded in your browser like any website |
| [ntfy](https://ntfy.sh) | Phone notifications, only if you turn them on | The short reminder line |

Yahoo Finance and Forex Factory have no official free licence for apps; they are meant for personal use here. The free Open-Meteo service is for non-commercial use.

## Environment variables (`.env.local`)

Only the first four are needed; the rest can also be set on the Settings page (a value saved there wins).

| Name | What it is |
|---|---|
| `DATABASE_URL` | Location of the database file. Leave as `file:./prisma/dev.db`. |
| `APP_PASSWORD` | The password that unlocks the dashboard. |
| `SESSION_SECRET` | Long random text (32+ characters) that signs your login cookie. |
| `NEXT_PUBLIC_TIME_ZONE` | Your time zone, e.g. `Europe/Amsterdam`. Rebuild after changing it. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Claude key and model (default `claude-opus-5-5`). |
| `ICLOUD_USERNAME`, `ICLOUD_APP_PASSWORD`, `ICLOUD_CALENDARS`, `CALENDAR_ICS_URLS` | Apple Calendar. |
| `FINNHUB_API_KEY` | Market headlines. |
| `HEALTH_TOKEN` | Secret your iPhone sends with Apple Health uploads. |
| `BACKUP_DIR` | Folder for daily backups. |
| `COOKIE_SECURE` | Set to `1` only when you serve the dashboard over https yourself. |

Never share `.env.local`; git already ignores it.

## Troubleshooting

- **I forgot my password**: change `APP_PASSWORD` in `.env.local`, then stop and start the dashboard.
- **"Too many wrong tries"**: wait the minutes it says, or restart the dashboard.
- **Port 3000 is in use** by another program: stop that program, or run the app by hand with `npm start -- -p 3001`.
- **`npm install` fails on `better-sqlite3`**: install the current LTS of Node.js and try again.
- **Weather, prices or news are empty**: those come from free outside services that sometimes block or change. The rest keeps working.
- **The assistant says the key was refused**: check the key in Settings (the whole key, no spaces) and your credits at Anthropic.
- **Dates or "today" are off by some hours**: set `NEXT_PUBLIC_TIME_ZONE` in `.env.local`, then `npm run build` and restart.

## Not advice

The dashboard helps you keep track of your own life. Nothing in it is financial, investment, tax, legal or medical advice, and that includes what the AI writes. Prices and market data can be delayed or wrong. Trading carries a high risk of losing money.

## For developers

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 7 with SQLite · Claude API (`@anthropic-ai/sdk`) · tsdav + ical.js for CalDAV · dnd-kit · lucide icons.

`app/` pages · `components/` UI · `actions/` server actions that save data · `lib/` helpers · `prisma/` schema, migrations and example data · `proxy.ts` the password lock · `scripts/windows/` installer and background scripts.

| Command | What it does |
|---|---|
| `npm run dev` | Development server at http://localhost:3000 |
| `npm run setup` | Apply database migrations and add example data where empty |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | Check the code |
| `npm run licenses` | List the licences of all dependencies |
| `npm run db:studio` | Look inside the database |

Found a security problem? See [SECURITY.md](SECURITY.md).

## Credits

Weather data by [Open-Meteo.com](https://open-meteo.com) (CC BY 4.0). Fonts: Fraunces and Instrument Sans (SIL Open Font License 1.1). Icons: [Lucide](https://lucide.dev) (ISC). Charts on Trading by [TradingView](https://www.tradingview.com).

Claude is a trademark of Anthropic. Other product names (TradingView, Yahoo Finance, Forex Factory, Finnhub, Apple, ABN AMRO, TikTok, LinkedIn) belong to their owners. This project is not made, sponsored or endorsed by any of them.

Text written by Claude is labelled "Written by AI" in the app, carries a `data-ai-generated="true"` marker in the page, and is listed under `aiGenerated` in the data export.
