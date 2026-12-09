// The parts of the dashboard you can turn on or off in Settings.
// Today, Week, Weekly review and Settings are always on.

export const MODULES = [
  { key: "health", label: "Habits & health", text: "Daily habits, sleep, workouts, journal and Apple Health." },
  { key: "people", label: "People", text: "Birthdays and keeping in touch with friends and family." },
  { key: "notes", label: "Notes & lists", text: "Quick notes and tick-off lists, like shopping or packing." },
  { key: "admin", label: "Life admin", text: "Renewal dates: passport, car inspection, insurance, contracts, taxes." },
  { key: "goals", label: "Goals", text: "Yearly goals with quarterly key results that update by themselves." },
  { key: "reading", label: "Reading & learning", text: "Books, courses and podcasts with your progress." },
  { key: "money", label: "Money", text: "Budget, bank import, fixed costs, savings and net worth." },
  { key: "portfolio", label: "Portfolio", text: "Your stocks and ETFs with live prices." },
  { key: "business", label: "Business", text: "Projects and an ideas inbox." },
  { key: "social", label: "Social", text: "TikTok and LinkedIn numbers and a content board." },
  { key: "trading", label: "Trading", text: "Trading journal with prop account limits." },
] as const;

export type ModuleKey = (typeof MODULES)[number]["key"];

export const MODULE_KEYS = MODULES.map((m) => m.key) as ModuleKey[];

/** What a brand-new user starts with. The rest can be turned on in Settings. */
export const DEFAULT_OFF_FOR_NEW_USERS: ModuleKey[] = ["portfolio", "business", "social", "trading"];
