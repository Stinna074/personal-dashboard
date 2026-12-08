export type BadgeKey = "tasks" | "review" | "inbox";
export type Badges = Partial<Record<BadgeKey, number>>;
type IconKey = "week" | "sun" | "activity" | "chart" | "briefcase" | "wallet" | "target" | "calendar" | "pie" | "social";
type NavItem = { href: string; label: string; icon: IconKey; badge?: BadgeKey };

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
    label: "Personal",
    items: [
      { href: "/habits", label: "Habits & health", icon: "activity" },
      { href: "/goals", label: "Goals", icon: "target" },
      { href: "/money", label: "Money", icon: "wallet" },
      { href: "/portfolio", label: "Portfolio", icon: "pie" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/social", label: "Social", icon: "social" },
      { href: "/business", label: "Business", icon: "briefcase", badge: "inbox" },
      { href: "/trading", label: "Trading", icon: "chart" },
    ],
  },
];
