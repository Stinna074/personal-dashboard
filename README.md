# Personal dashboard

One web app to plan your day, track habits, run your side businesses and trading, and review your week. Built for one person, runs on your own computer.

**All build phases are done.**

| Phase | Module | Status |
|---|---|---|
| 0 | Setup: password lock, sidebar navigation, espresso/paper glass themes | ✅ |
| 1 | Today: stats with charts, weather, Stoic quote, focus, top 3, tasks | ✅ |
| 2 | Habits & health: check-offs, streaks, heatmap, sleep, workouts, journal | ✅ |
| 3 | Trading journal with prop account risk (Lucid 25K Flex) | ✅ |
| 4 | Business & content: projects and ideas inbox (the TikTok board is on Social) | ✅ |
| 5 | Money: budget, savings goals, market snapshot | ✅ |
| 6 | Goals & OKRs | ✅ |
| 7 | Apple Calendar agenda on Today | ✅ |
| 8 | AI assistant, morning brief, weekly review | ✅ |
| 9 | Social (TikTok + LinkedIn analytics), stock portfolio, Apple Health (HLTH tracker) | ✅ |

---

## First-time setup (Windows)

You only do this once.

### 1. Install the tools

1. **Node.js**: open PowerShell (press the Windows key, type `PowerShell`, press Enter) and run:
   ```powershell
   node -v
   ```
   You need **v20.9 or higher** (v22 or v24 is best). If you get an error or a lower number, install the **LTS** version from <https://nodejs.org> and open a new PowerShell window.
2. **Git**: run `git --version`. If that gives an error, install Git from <https://git-scm.com/download/win> (keep all default options).

### 2. Download the project

In PowerShell, go to the folder where you want the project and download it:

```powershell
cd "C:\Users\Gebruiker\PROJECT PERSONAL DASHBOARD"
git clone https://github.com/Stinna074/personal-dashboard.git
cd personal-dashboard
```

### 3. Create your settings file

```powershell
copy .env.example .env.local
notepad .env.local
```

In Notepad, change at least:

- `APP_PASSWORD`: the password you will type to unlock the dashboard.
- `SESSION_SECRET`: any long random text of 32+ characters. This PowerShell command makes one for you:
  ```powershell
  -join ((48..57) + (97..122) | Get-Random -Count 40 | ForEach-Object {[char]$_})
  ```

Save and close Notepad.

### 4. Install and create the database

```powershell
npm install
npm run setup
```

`npm install` downloads the libraries (takes a minute). `npm run setup` creates the database file and adds demo data so you can try things right away.

### 5. Start it

```powershell
npm run dev
```

Open <http://localhost:3000> in your browser and enter your password. To stop the app, press `Ctrl+C` in PowerShell.

---

## Every day: let it start with Windows

`npm run dev` is for building the app. For daily use, run the normal (production) build in the background. It is faster, uses less memory, and keeps running when you close PowerShell, so the iPhone health upload always works.

Do this **once** in PowerShell, in the project folder:

```powershell
cd "C:\Users\Gebruiker\PROJECT PERSONAL DASHBOARD\personal-dashboard"
powershell -ExecutionPolicy Bypass -File scripts\windows\install-autostart.ps1
powershell -ExecutionPolicy Bypass -File scripts\windows\start-dashboard.ps1
```

The first start makes the build, which takes about a minute. After that, open <http://localhost:3000>. From now on the dashboard starts by itself every time you log in to Windows. No window stays open.

| You want to… | Run this in the project folder |
|---|---|
| Start it | `powershell -ExecutionPolicy Bypass -File scripts\windows\start-dashboard.ps1` |
| Stop it | `powershell -ExecutionPolicy Bypass -File scripts\windows\stop-dashboard.ps1` |
| Restart it (after changing `.env.local`) | stop, then start |
| Turn off starting with Windows | `powershell -ExecutionPolicy Bypass -File scripts\windows\remove-autostart.ps1` |
| See what went wrong | open `logs\dashboard.log` |

## After an update

When there is a new version on GitHub, one command does everything (stop, `git pull`, `npm install`, `npm run setup`, build, start):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\update-dashboard.ps1
```

`npm run setup` updates the database to the new version and adds demo data **only for parts that are still empty**. It never deletes or overwrites what you entered.

If you are changing code yourself, stop the background app first and use `npm run dev` as before.

---

## Environment variables (`.env.local`)

Most of these can now be filled in on the **Settings** page instead (gear icon at the bottom of the menu, card **Connections**). A value saved there wins over the line in `.env.local` and works right away, without a restart. Keys and passwords are saved encrypted in the database. The key that unlocks them is the file `prisma/settings.key`; keep it next to `dev.db` (the daily backup copies it too). Only `DATABASE_URL`, `APP_PASSWORD`, `SESSION_SECRET` and `BACKUP_DIR` must stay in `.env.local`.

After changing `.env.local`, restart the app (run the stop script, then the start script).

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Location of the database file. Leave as `file:./prisma/dev.db`. |
| `APP_PASSWORD` | yes | The password that unlocks the dashboard. |
| `SESSION_SECRET` | yes | Long random text (32+ characters) that signs your login cookie. |
| `USER_NAME` | no | Your name in the greeting. Default `Stijn`. |
| `WEATHER_PLACE`, `WEATHER_LAT`, `WEATHER_LON` | no | Weather location. Default Hengelo. |
| `ANTHROPIC_API_KEY` | for AI | Claude API key for the assistant, morning brief and weekly review summary. |
| `ANTHROPIC_MODEL` | no | Claude model. Default `claude-opus-5-5`. `claude-sonnet-5-5` is about half the price. |
| `ICLOUD_USERNAME` | for calendar | Your Apple ID e-mail address. |
| `ICLOUD_APP_PASSWORD` | for calendar | An app-specific password (see below). Not your normal Apple password. |
| `ICLOUD_CALENDARS` | no | Only show these calendars, comma-separated, e.g. `Home,Work`. Empty = all. |
| `CALENDAR_ICS_URLS` | no | Alternative to iCloud login: public calendar links (`webcal://…`), comma-separated. |
| `FINNHUB_API_KEY` | no | Free key from <https://finnhub.io> for market headlines on the Money page. |
| `HEALTH_TOKEN` | for Apple Health | Long random text (16+ characters). Your iPhone sends it with each health upload, in the `Authorization` header (a token in the URL is refused). |
| `BACKUP_DIR` | no | Folder for the daily backup. Empty = `Dashboard backups` in your OneDrive folder. |

Never share `.env.local` or put it on GitHub. It is already excluded in `.gitignore`.

## Connecting Apple Calendar (iCloud)

The dashboard only **reads** your calendar. It never changes events.

1. Go to <https://account.apple.com> and sign in with your Apple ID.
2. Open **Sign-In and Security** → **App-Specific Passwords** → **+** (or "Generate an app-specific password"). Two-factor authentication must be on; Apple will ask to turn it on if it isn't.
3. Name it `Dashboard` and copy the password Apple shows (looks like `abcd-efgh-ijkl-mnop`).
4. Open `.env.local` in Notepad and fill in:
   ```
   ICLOUD_USERNAME="you@icloud.com"
   ICLOUD_APP_PASSWORD="abcd-efgh-ijkl-mnop"
   ```
   Use the e-mail address you sign in to Apple with.
5. Save, then stop and restart `npm run dev`. The **Agenda** card on Today now shows today's and tomorrow's events.

Optional: to show only some calendars, add their names as they appear in the Calendar app, for example `ICLOUD_CALENDARS="Home,Work"`.

If the card says iCloud refused the login, create a new app-specific password and paste it again (no spaces before or after). You can revoke the password on the same Apple page at any time. Events are refreshed every 5 minutes.

**Without the iCloud password:** on your iPhone open Calendar → Calendars → ⓘ next to a calendar → turn on **Public Calendar** → **Share Link** → copy. Put that link in `CALENDAR_ICS_URLS="webcal://…"`. Anyone with that link can see that calendar, so the iCloud password route is more private.

## Connecting Claude (AI features)

1. Go to <https://console.anthropic.com>, make an account and add a payment method or prepaid credits under **Billing**. This is separate from a claude.ai subscription.
2. Open **API Keys** → **Create Key**, name it `Dashboard`, and copy the key (starts with `sk-ant-`). You only see it once.
3. Add it to `.env.local`:
   ```
   ANTHROPIC_API_KEY="sk-ant-..."
   ```
4. Restart `npm run dev`.

You pay per use. With the default model a question to the assistant costs roughly a few euro cents, the morning brief about 1-2 cents a day and a weekly review a few cents. Set a monthly spend limit in the Anthropic Console under **Limits** if you want a hard cap. For lower costs set `ANTHROPIC_MODEL="claude-sonnet-5-5"`.

---

## How to use the Today screen

- **One focus for today**: click the line, type, press Enter.
- **Tasks**: one card. Type in "Add a task…" and press Enter. Click the box to complete. Double-click a task to rename it. Drag the ⋮⋮ handle to reorder.
- **Top 3**: click the ☆ star on a task. It moves to the **Top 3** list at the top of the same card. You can star 3 tasks per day.
- **At a glance tiles**: one number from each other part of the dashboard (sleep, steps, money, portfolio, social, trading, weather). Click a tile to open that page.
- **On your phone** Today shows your focus first, then the tiles, then tasks. Calendar, habits and the brief follow below.
- **Example data**: while the demo data from the first setup is still there, a bar at the top of Today links to **Remove demo data** (see "Your data").
- **Carry over**: unfinished tasks from earlier days show in a yellow box. Move them all to today, move one, or drop the ones you no longer need. Carried tasks get a "carried 1×" label so you can see what keeps slipping.
- **Quick add**: press `Ctrl+K` (Windows) or `⌘+K` (Mac) anywhere, or click **+ Quick add** at the bottom of the left menu.
- **Dark/light mode** and **Lock** are the buttons at the top right (in the ☰ menu on your phone).
- **Charts**: hover over the small charts to see the number for each day.
- **Reminders** appear as a bar near the top in the evening (habits still open, no trade logged on a weekday, the Sunday review). Click one to go there, or × to hide it for today. Change the times on **Settings** (gear icon at the bottom of the menu).
- **Limit warning**: a red bar shows when a trading account has 25% or less left of its max drawdown or daily loss limit.
- **Search**: press `Ctrl+/` or click **Search…** in the menu to find tasks, ideas, trades, journal entries, videos and projects.

## How to use Week

- Seven days next to each other. Type in **Add a task…** under a day to plan it for that day. It shows on Today when the day comes.
- Drag a task onto another day to move it (on a computer).
- **Repeating tasks** (card at the bottom): every day, weekdays, certain days of the week, or a day of the month ("Last day of the month" works too). The task is made on its day and gets a ↻ mark. A missed repeating task is not carried over; it just comes back next time. Future repeats show in grey italics.
- Calendar events from iCloud show at the top of each day once the calendar is connected.

## Phone notifications (ntfy)

1. Install the free **ntfy** app on your iPhone.
2. Open **Settings** in the dashboard, press **Make a topic**, switch on **Phone notifications** and press **Save**.
3. In the ntfy app tap **+**, paste the topic name and subscribe.
4. Press **Send test**. Your phone should buzz within a few seconds.

Only the reminder's short line (for example "2 habits not ticked off yet today.") goes to ntfy.sh. Keep the topic name to yourself: anyone who knows it can read those lines. Each reminder is sent at most once a day, and only while the PC and dashboard are running.

## How to use Habits & health

- **Check off** a habit with the round button, on the Habits page or in the "Habits today" card on Today. The 🔥 badge is your streak (days for daily habits, weeks for weekly ones).
- **Weekly habits** (like "Strength training 3× per week") show a bar towards this week's target. A week counts for the streak once you reach the target.
- **Heatmap**: darker = more daily habits done that day. Pick one habit with the buttons above it, then click a past day to fix a check-off you forgot.
- **Health log**: sleep hours (e.g. 7,5) and quality 1-5, workouts and a journal entry. Use the arrows to fill in an earlier day. On nights that Apple Health already has, the hours come from your phone and you only pick the quality.
- **Manage habits**: add, rename, change how often, archive (hides it but keeps the history) or delete.
- **Insights across areas**: links between sleep, habits, workouts and trading over the last 90 days, for example your win rate after a good night versus a short one. Each one only appears once there are at least 5 days on both sides. They also show on the Weekly review page.
- **Journal history**: every journal entry, newest first. Type in the search box to find a word. Click an entry to read it all or edit that day.

## Connecting Apple Health (HLTH tracker)

Your HLTH tracker saves its data in Apple Health on your iPhone. Apple has no web link for that data, so a small iPhone app sends it to the dashboard.

1. In `.env.local` add a line `HEALTH_TOKEN=` followed by long random text (for example 30 letters and numbers). Restart the app.
2. On your iPhone, install **Health Auto Export – JSON+CSV** from the App Store. The automatic sending needs its **Premium** upgrade (paid).
3. In the app go to **Automations → New automation → REST API**.
   - **URL**: open the dashboard on your PC, go to **Health & habits**, and copy the address shown in the **Apple Health link** card (it looks like `http://192.168.x.x:3000/api/health/ingest`).
   - **Headers**: add `Authorization` with the value `Bearer ` plus your `HEALTH_TOKEN` (one space after Bearer).
   - **Format**: JSON. **Data**: Health Metrics (select all). **Interval**: daily or hourly.
4. Tap **Export now** once to test. The cards on Health & habits fill in.

The PC must be on with the dashboard running (it starts with Windows, see "Every day"), and the iPhone must be on the same Wi-Fi. The first time, Windows may ask whether Node.js can use the network: choose **Private networks** and **Allow**.

No Premium? Export once by hand in the app (JSON) and upload the file with the **Upload** button in the Apple Health link card.

## How to use Social (TikTok and LinkedIn)

- **TikTok content board**: videos move from Idea → Script → Filmed → Posted. Drag a card or use the arrows. Click the ✎ on a card to write the script or set a planned day. Add your TikTok accounts with **+ Add a TikTok account**.

TikTok and LinkedIn do not give personal accounts a free data link, so you import their export files. Do this once a week or so; importing the same days again updates them instead of counting them twice.

- **TikTok**: on a computer open **TikTok Studio → Analytics**, pick a date range (for example last 60 days) and click **Download data**. Unzip it and upload all the CSV files at once under **Import analytics → TikTok**.
- **LinkedIn**: on your profile click **Analytics** (or **Show all analytics**), open **Post impressions** or **Followers**, pick a range and click **Export**. Upload the `.xlsx` file under **Import analytics → LinkedIn**.
- **By hand**: the **Log numbers by hand** card saves one day's followers, views and likes.
- The 7 / 28 / 90 days buttons at the top change the period. **Top posts** lists your best videos and posts by views.

## How to use Portfolio

- **Add a holding** with the ticker as Yahoo Finance writes it, the number of shares and your average buy price. Dutch and European stocks need the exchange after a dot: `ASML.AS` (Amsterdam), `VWRL.AS`, `SAP.DE` (Germany). US stocks have none: `AAPL`, `MSFT`. Not sure? Search the name on <https://finance.yahoo.com> and copy the code.
- Prices are about 15 minutes delayed and converted to euro. Value, today's change, total gain, allocation and value over time update by themselves.
- The value-over-time chart grows by one point each day you open the dashboard.
- Click the pencil on a row to change it or remove it.

## How to use Trading

- **Log a trade** with **New trade** (or `Ctrl+K` → Trade). Pick account, NQ or MNQ, long/short, setup, entry and exit, contracts. P&L is calculated for you ($20 per point for NQ, $2 for MNQ) but you can type your own (for fees). Add R, a screenshot, emotions, mistakes and whether you broke a rule.
- **Account risk card**: balance, distance to the **max loss limit** (Lucid 25K Flex: $1,000 end-of-day trailing, locks at $25,100) and the balance curve with the limit as a dashed line. Check your own account rules in the Lucid dashboard and change them under **Accounts** if they differ (for example a daily loss limit).
- **Filters** at the top: account and period. Stats, win rate, average R and the mistake list follow the filter.
- **Setups** and **Mistakes** lists can be edited at the bottom of the page.
- **Pre-trade checklist**: pick a setup and tick every point before you enter. Click **Write one** or **Edit points** to set the points for that setup (one per line). The ticks are not saved.
- **Limit warning**: a red bar at the top when an account has 25% or less left of its max drawdown or daily loss limit, also on Today.
- **Market** (above the journal): NQ price (Yahoo, about 15 minutes delayed), a live TradingView chart, this week's important USD news (Forex Factory, Amsterdam time) and headlines (needs `FINNHUB_API_KEY`).
- The demo trades are only examples. Remove them all at once with **Remove demo data** (see "Your data").

## How to use Business & content

- The **TikTok board** moved to the **Social** page, next to your TikTok numbers.
- **Projects**: side hustles with status, next action and deadline.
- **Ideas inbox**: dump ideas fast (also `Ctrl+K` → Idea). Turn an idea into a task, video or project with one click.

## How to use Money

- **Add income or expenses** with the form (amounts like `12,50`). Use the arrows to switch months.
- **Spending by category** shows each category against its monthly budget. Edit categories and budgets under **Categories**.
- **Savings goals**: type an amount next to a goal and press **Add**.
- The NQ price and market news are on the **Trading** page.

### Importing from ABN AMRO

1. In ABN AMRO Internet Banking open your payment account and choose **Download transactions** (in the app: the account, then the download icon).
2. Pick a period and the format **TXT**, and download.
3. On **Money**, card **Import from ABN AMRO**, press **Choose ABN AMRO file** and pick that file.
4. Check every line. Each one already has a category when the dashboard recognises the shop: **Remembered** (your own earlier choice), **Guess** (from the shop name) or **Fixed cost**. Change what's wrong, and pick **Skip** for transfers between your own accounts.
5. Press **Import**. Your choice per shop or person is remembered for next time. See or forget them under **Remembered categories**.

Importing the same period again adds nothing. The file is only read on your PC.

### Fixed costs and subscriptions

Add rent, insurance, phone and subscriptions once on **Money**, card **Fixed costs and subscriptions**: name, amount, monthly or yearly, category and the date of the next payment. The dashboard books them on their day (also when the PC was off that day) and shows the total per month and per year. Fill in **Name in your bank file** (for example `vattenfall`) and the bank import recognises the payment, so it is never counted twice.

## On your iPhone

### Home screen app

1. On your iPhone open the dashboard in **Safari** (at home: `http://192.168.178.29:3000`, away from home: your Tailscale address below).
2. Log in, tap **Share** and then **Add to Home Screen**.
3. The dashboard now opens full screen from its own icon. It always shows live data from your PC; nothing is stored on the phone.

### Away from home with Tailscale (safe, free)

Tailscale makes a private connection between your phone and your PC. Nothing is opened to the internet, and only devices logged in to your own Tailscale account can reach the dashboard.

1. Make a free account at <https://tailscale.com> (log in with Apple, Google or Microsoft).
2. On the PC: download **Tailscale for Windows** from <https://tailscale.com/download>, install it and log in with that account.
3. On the iPhone: install **Tailscale** from the App Store, log in with the same account and allow the VPN profile.
4. On the PC, open PowerShell and run `tailscale serve --bg 3000`. The first time it shows a link to switch on HTTPS for your account: open it, switch it on, and run the command again. It then shows your address, like `https://laptop-5mhm44us.tail1234.ts.net`. This keeps working after a restart.
5. On the iPhone, with Tailscale switched on, open that address in Safari and add it to the home screen (see above).

The PC must be on with the dashboard running. To stop sharing: `tailscale serve reset`.

## How to use Goals & OKRs

- A **goal** for the year has **objectives** per quarter, and each objective has **key results** with a start, target and current number.
- Click the current number of a key result to update it. The bar turns amber when a key result is behind for how far the quarter is.
- **Let it fill itself**: edit a key result (✎) and pick **Fills itself from**: net P&L of a trading account, days without a broken rule, a savings goal, TikTok or LinkedIn followers, videos posted this quarter, or a habit's check-ins this quarter. It then shows **AUTO** and updates every time you open Goals.
- **Link** tasks, habits and projects to a key result to see the work behind it. Linked tasks show a 🎯 badge on Today.

## How to use the AI assistant

- Click **Ask Claude** at the top of the left menu (the ✦ icon at the top on your phone), or press `Ctrl+J`, on any page.
- Ask anything about your data: "How did my trading go this week?", "Which habit am I slipping on?", "What's on my calendar tomorrow?", "Plan my tomorrow with 3 tasks".
- It reads your tasks, calendar, habits, sleep, journal, trades, money, content and goals. It cannot change anything by itself: when it suggests a task or journal entry you get a card with **Confirm** and **Dismiss**. Only Confirm saves it.
- The 🗑 button clears the conversation.

## Morning brief

The first time you open Today each day, Claude writes a short brief: your calendar, top tasks, trading risk room and USD news times, a habit nudge and a key result that needs attention. It is saved for the day. Click **Refresh** to write it again (for example after planning your tasks).

## Weekly review

- On **Sunday** (and on Monday if you missed it) Today shows a "Time for your weekly review" card.
- The **Review** page builds the review for the week: tasks done and slipped, habit consistency, trading stats and mistakes, videos posted, spending and budget, key result progress, sleep and workouts. With a Claude key you also get a written summary and 3 questions tailored to your week; without one you get 3 standard questions.
- Write your answers and press **Save answers**. The review only counts as done (and the reminder disappears) once you saved at least one answer. **Refresh numbers** updates the numbers and summary but keeps your answers.
- Older weeks are in the **Archive** at the bottom. Use the arrows to open any week.

## Your data

- Secrets saved on the Settings page are encrypted with `prisma/settings.key`. When you move the dashboard to another PC, copy that file along with `dev.db`.

Everything is stored in one file: `prisma/dev.db`. Trade screenshots are in the `uploads` folder. To look inside the database, run `npm run db:studio`.

**Backups happen by themselves.** Every day the app runs, it saves a copy of the database as `dashboard-yyyy-mm-dd.db` in `OneDrive\Dashboard backups` (or `BACKUP_DIR`), plus new screenshots in its `uploads` folder. The last 30 days are kept. You can also click the **database icon** at the bottom of the sidebar to download a backup right now.

**Remove demo data**: open <http://localhost:3000/demo-data> (or the bar on Today). It lists exactly which example rows it found, with a tick box per part, and makes a backup before removing anything. Your trading account, habits, setups, mistakes and money categories always stay. After that, updates never add demo data again.

To restore a backup: stop the app, copy the backup file over `prisma\dev.db` (rename it to `dev.db`), and start the app again.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app at http://localhost:3000 |
| `npm run setup` | Update the database and add demo data where empty |
| `npm run db:studio` | Open a database viewer in your browser |
| `npm run lint` | Check the code for problems |
| `npm run build` | Make a production build |

## Troubleshooting

- **"Weather is not available"**: check your internet connection. The weather comes from Open-Meteo and refreshes every 15 minutes.
- **I forgot my password**: open `.env.local`, change `APP_PASSWORD`, then stop and restart `npm run dev`.
- **`npm install` fails on `better-sqlite3`**: your Node.js version is probably too old or very new. Install the current LTS from nodejs.org and run `npm install` again.
- **Port 3000 in use**: run `npm run dev -- -p 3001` and open http://localhost:3001.
- **The assistant says the API key was refused**: check `ANTHROPIC_API_KEY` in `.env.local` (no spaces, the whole key), and that your Anthropic account has credits. Restart `npm run dev` after any change.
- **Agenda shows an iCloud error**: see "Connecting Apple Calendar" above. Use an app-specific password, not your Apple ID password.
- **NQ price or news is empty**: those come from free public sources that sometimes block or change. The rest of the page keeps working.

## Tech

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 7 with SQLite · Claude API (`@anthropic-ai/sdk`) · tsdav + ical.js for CalDAV · dnd-kit for drag and drop · lucide icons.

Folder overview: `app/` pages, `components/` UI pieces, `actions/` functions that save data, `lib/` helpers (database, dates, weather, calendar, market data, AI, login), `prisma/` database schema, migrations and demo data, `proxy.ts` the password lock.

### Hosting later

- **Small VPS**: works as is (`npm run build && npm start`).
- **Vercel**: its disk is not permanent, so the SQLite file would be lost. Switch the database to Turso or Postgres first.

---

## Design

- Two colours carry the whole look: espresso `#3B2418` and paper `#F2E8DA`, on frosted glass panels over a soft blurred background. Switch light/dark with the sun/moon button at the bottom of the left menu.
- Layout: floating sidebar with groups (Overview, Personal, Work) and counters, one large glass panel for the page, page title with buttons on the right, stat cards with an icon, trend pill and small chart.
- Today: a dark focus card with your one thing, mini stats and a big progress ring, a date card with the week strip and your agenda, then four number cards.
- Fonts: Instrument Sans, with Fraunces italic for accent words. Installed with `npm install`, so they work offline.
- Ultrawide screens (2560 px and wider, such as a 49 inch 5120 × 1440 monitor): more cards sit side by side on every page. From 3800 px wide all text is 12.5 % larger.
