# Personal dashboard

One web app to plan your day, track habits, run your side businesses and trading, and review your week. Built for one person, runs on your own computer.

**Built so far:** phase 0 (setup), phase 1 (Today and tasks) and phase 2 (habits & health). Other pages show what is coming.

| Phase | Module | Status |
|---|---|---|
| 0 | Setup: password lock, top bar navigation, dark/light mode | ✅ |
| 1 | Today: stats with charts, weather, Stoic quote, focus, top 3, tasks | ✅ |
| 2 | Habits & health: check-offs, streaks, heatmap, sleep, workouts, journal | ✅ |
| 3 | Trading journal | ⏳ |
| 4 | Business & content | ⏳ |
| 5 | Money + market snapshot | ⏳ |
| 6 | Goals & OKRs | ⏳ |
| 7 | Apple Calendar | ⏳ |
| 8 | AI chat, morning brief, weekly review | ⏳ |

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

## Every day

```powershell
cd "C:\Users\Gebruiker\PROJECT PERSONAL DASHBOARD\personal-dashboard"
npm run dev
```

Then open <http://localhost:3000>.

## After a new phase is merged

```powershell
git pull
npm install
npm run setup
```

`npm run setup` updates the database to the new version and adds demo data **only for parts that are still empty**. It never deletes or overwrites what you entered.

---

## Environment variables (`.env.local`)

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Location of the database file. Leave as `file:./prisma/dev.db`. |
| `APP_PASSWORD` | yes | The password that unlocks the dashboard. |
| `SESSION_SECRET` | yes | Long random text (32+ characters) that signs your login cookie. |
| `USER_NAME` | no | Your name in the greeting. Default `Stijn`. |
| `WEATHER_PLACE`, `WEATHER_LAT`, `WEATHER_LON` | no | Weather location. Default Hengelo. |
| `ANTHROPIC_API_KEY` | phase 8 | Claude API key for the AI features. |
| `ICLOUD_USERNAME`, `ICLOUD_APP_PASSWORD` | phase 7 | Apple Calendar connection. |
| `FINNHUB_API_KEY` | phase 5 | Free key for market headlines. |

Never share `.env.local` or put it on GitHub. It is already excluded in `.gitignore`.

## Connecting Apple Calendar (iCloud)

Arrives in phase 7. The steps will be added here.

---

## How to use the Today screen

- **One focus for today**: click the line, type, press Enter.
- **Tasks**: type in "Add a task…" and press Enter. Click the box to complete. Double-click a task to rename it. Drag the ⋮⋮ handle to reorder.
- **Top 3**: click the ☆ star on a task. You can star 3 tasks per day.
- **Carry over**: unfinished tasks from earlier days show in a yellow box. Move them all to today, move one, or drop the ones you no longer need. Carried tasks get a "carried 1×" label so you can see what keeps slipping.
- **Quick add**: press `Ctrl+K` (Windows) or `⌘+K` (Mac) anywhere, or click the purple **+** in the top bar.
- **Dark/light mode** and **Lock** are the buttons at the top right (in the ☰ menu on your phone).
- **Charts**: hover over the small charts to see the number for each day.

## How to use Habits & health

- **Check off** a habit with the round button, on the Habits page or in the "Habits today" card on Today. The 🔥 badge is your streak (days for daily habits, weeks for weekly ones).
- **Weekly habits** (like "Strength training 3× per week") show a bar towards this week's target. A week counts for the streak once you reach the target.
- **Heatmap**: darker = more daily habits done that day. Pick one habit with the buttons above it, then click a past day to fix a check-off you forgot.
- **Health log**: sleep hours (e.g. 7,5) and quality 1-5, workouts and a journal entry. Use the arrows to fill in an earlier day.
- **Manage habits**: add, rename, change how often, archive (hides it but keeps the history) or delete.

## Your data

Everything is stored in one file: `prisma/dev.db`. **Back it up** by copying that file somewhere safe (for example OneDrive). To look inside the database, run `npm run db:studio`.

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

## Tech

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 7 with SQLite · dnd-kit for drag and drop · lucide icons.

Folder overview: `app/` pages, `components/` UI pieces, `actions/` functions that save data, `lib/` helpers (database, dates, weather, login), `prisma/` database schema, migrations and demo data, `proxy.ts` the password lock.

### Hosting later

- **Small VPS**: works as is (`npm run build && npm start`).
- **Vercel**: its disk is not permanent, so the SQLite file would be lost. Switch the database to Turso or Postgres first.
