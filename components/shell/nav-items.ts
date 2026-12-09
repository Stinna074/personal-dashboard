import type { ModuleKey } from "@/lib/module-list";

export type BadgeKey = "tasks" | "review" | "inbox" | "people" | "admin";
export type Badges = Partial<Record<BadgeKey, number>>;
type IconKey = "week" | "sun" | "activity" | "chart" | "briefcase" | "wallet" | "target" | "calendar" | "pie" | "social" | "people" | "notes" | "admin" | "reading";
export type NavItem = { href: string; label: string; icon: IconKey; badge?: BadgeKey; module?: ModuleKey };

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Today", icon: "sun", badge: "tasks" },
      { href: "/week", label: "Week", icon: "week" },
      { href: "/review", label: "Weekly review", icon: "calendar", badge: "review" },
    ],
  },
  {
    label: "Life",
    items: [
      { href: "/habits", label: "Habits & health", icon: "activity", module: "health" },
      { href: "/people", label: "People", icon: "people", badge: "people", module: "people" },
      { href: "/notes", label: "Notes & lists", icon: "notes", module: "notes" },
      { href: "/life-admin", label: "Life admin", icon: "admin", badge: "admin", module: "admin" },
    ],
  },
  {
    label: "Growth",
    items: [
      { href: "/goals", label: "Goals", icon: "target", module: "goals" },
      { href: "/reading", label: "Reading & learning", icon: "reading", module: "reading" },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/money", label: "Money", icon: "wallet", module: "money" },
      { href: "/portfolio", label: "Portfolio", icon: "pie", module: "portfolio" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/business", label: "Business", icon: "briefcase", badge: "inbox", module: "business" },
      { href: "/social", label: "Social", icon: "social", module: "social" },
      { href: "/trading", label: "Trading", icon: "chart", module: "trading" },
    ],
  },
];

/** The menu without the areas that are turned off. Empty groups disappear. */
export function visibleGroups(off: string[]) {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.module || !off.includes(i.module)) })).filter((g) => g.items.length > 0);
}
