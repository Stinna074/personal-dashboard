export type BadgeKey = "tasks" | "review" | "inbox";
export type Badges = Partial<Record<BadgeKey, number>>;
type IconKey = "sun" | "activity" | "chart" | "briefcase" | "wallet" | "target" | "calendar";
type NavItem = { href: string; label: string; icon: IconKey; badge?: BadgeKey };

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Today", icon: "sun", badge: "tasks" },
      { href: "/review", label: "Weekly review", icon: "calendar", badge: "review" },
    ],
  },
  {
    label: "Personal",
    items: [
      { href: "/habits", label: "Habits & health", icon: "activity" },
      { href: "/goals", label: "Goals", icon: "target" },
      { href: "/money", label: "Money", icon: "wallet" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/trading", label: "Trading", icon: "chart" },
      { href: "/business", label: "Business", icon: "briefcase", badge: "inbox" },
    ],
  },
];
