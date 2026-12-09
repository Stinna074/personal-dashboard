import Link from "next/link";
import { Bot, Database, Globe, Scale, ShieldCheck, TriangleAlert } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { databaseFile, backupDir } from "@/lib/backup";
import pkg from "@/package.json";

export const metadata = { title: "About and privacy" };

// What the dashboard stores, where it goes, and the fine print. Written for the person using it.
const SERVICES: { name: string; href: string; when: string; what: string }[] = [
  { name: "Open-Meteo", href: "https://open-meteo.com/en/terms", when: "Weather on Today, and the place search", what: "The coordinates of your place, or the town name you type." },
  { name: "Anthropic (Claude)", href: "https://www.anthropic.com/legal/privacy", when: "Only when you use Ask Claude, the morning brief or the weekly review, with your own API key", what: "Your question and the dashboard data Claude needs to answer it, such as tasks, habits or numbers for that week." },
  { name: "Apple iCloud", href: "https://www.apple.com/legal/privacy/", when: "Only if you connect Apple Calendar", what: "Your Apple ID and app-specific password, to read your calendar. Nothing is written to it." },
  { name: "Yahoo Finance", href: "https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html", when: "Portfolio and Trading prices (can be turned off in Settings)", what: "The ticker symbols you follow. Not your amounts." },
  { name: "Forex Factory", href: "https://www.forexfactory.com/notices", when: "Economic calendar on Trading (can be turned off in Settings)", what: "Nothing about you: the week's calendar is downloaded." },
  { name: "Finnhub", href: "https://finnhub.io", when: "Only if you add a Finnhub key", what: "Your key, to download market headlines." },
  { name: "TradingView", href: "https://www.tradingview.com/policies/", when: "The chart on Trading", what: "The chart loads from TradingView in your browser, like any website." },
  { name: "ntfy", href: "https://docs.ntfy.sh/privacy/", when: "Only if you turn on phone notifications", what: "The title and one line of each reminder, sent to the topic you chose." },
];

export default function AboutPage() {
  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader title="About and privacy" subtitle={`Personal dashboard, version ${pkg.version}. What is stored, where it goes, and the fine print.`} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 uw:grid-cols-3 uw:gap-8">
        <Card title={<><Database size={16} /> Your data stays on this computer</>}>
          <div className="space-y-3 text-sm">
            <p>Everything you enter is saved in one database file on this computer. There is no account, no cloud and no tracking. The people who made this app never see your data.</p>
            <dl className="space-y-2">
              <div>
                <dt className="text-xs text-muted">Database</dt>
                <dd className="break-all font-mono text-xs">{databaseFile()}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Daily backups</dt>
                <dd className="break-all font-mono text-xs">{backupDir()}</dd>
              </div>
            </dl>
            <p>
              Keys and passwords you save in Settings are encrypted with a key file next to the database. The only cookies are your login and your light or dark choice. You can{" "}
              <Link href="/settings#your-data" className="underline">
                export or delete everything
              </Link>{" "}
              at any time.
            </p>
          </div>
        </Card>

        <Card title={<><Bot size={16} /> About the AI</>}>
          <div className="space-y-3 text-sm">
            <p>
              Ask Claude, the morning brief and the weekly review are written by <strong>Claude, an AI</strong> made by Anthropic. Text written by the AI is marked as such. It can make mistakes, so check anything important.
            </p>
            <p>Claude can read your dashboard data to answer you, but it never saves anything by itself: a task or journal entry it suggests is only saved after you press Confirm.</p>
            <p>The AI only works with your own Anthropic API key. Without a key, these parts are simply hidden.</p>
          </div>
        </Card>

        <Card title={<><TriangleAlert size={16} /> Not advice</>}>
          <div className="space-y-3 text-sm">
            <p>Nothing in this dashboard is financial, investment, tax, legal or medical advice. It helps you keep track of your own life; decisions stay yours.</p>
            <p>Trading futures, forex or crypto carries a high risk of losing money. Prop firm rules in the app are what you type in; always check your firm&apos;s own rules.</p>
            <p>Health numbers come from your own devices and are for insight only, not for diagnosis. See a doctor for medical questions.</p>
            <p>Prices and market data can be delayed or wrong. They are for information only.</p>
          </div>
        </Card>

        <Card title={<><Globe size={16} /> Outside services</>} subtitle="Only used for the features named here. Each service has its own terms." className="xl:col-span-2 uw:col-span-2">
          <ul className="divide-y divide-line text-sm">
            {SERVICES.map((s) => (
              <li key={s.name} className="grid grid-cols-1 gap-1 py-2.5 md:grid-cols-[10rem_1fr]">
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center self-start font-medium underline-offset-2 hover:underline">
                  {s.name}
                </a>
                <div>
                  <div>{s.when}.</div>
                  <div className="text-xs text-muted">Receives: {s.what}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title={<><Scale size={16} /> Credits and licences</>}>
          <ul className="space-y-1.5 text-sm">
            <li>This app is open source under the MIT licence.</li>
            <li>
              Weather data by{" "}
              <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline">
                Open-Meteo.com
              </a>
              , licensed CC BY 4.0.
            </li>
            <li>Fonts: Fraunces and Instrument Sans, SIL Open Font License 1.1.</li>
            <li>Icons: Lucide, ISC licence.</li>
            <li>Built with Next.js, React, Prisma, SQLite and Tailwind CSS.</li>
            <li className="text-muted">
              Claude is a trademark of Anthropic. Other product names, such as TradingView, Yahoo Finance and Apple, belong to their owners. This app is not made, sponsored or endorsed by any of them.
            </li>
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck size={13} /> Found a problem or a security issue? See the README for how to report it.
          </p>
        </Card>
      </div>
    </div>
  );
}
