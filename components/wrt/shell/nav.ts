import type { AppRoute } from "@/lib/wrt/routes";
export type NavIcon =
  | "overview"
  | "sites"
  | "species"
  | "seasons"
  | "records"
  | "events"
  | "users"
  | "export"
  | "ask"
  | "about";
export type NavCountKey = "sites" | "species" | "seasons" | "records";
export type NavCounts = Partial<Record<NavCountKey, string>>;

export interface NavItem {
  href: AppRoute;
  label: string;
  icon: NavIcon;
  count?: NavCountKey;
  requiresAuth?: boolean;
}

export const NAV_MAIN: readonly NavItem[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/sites", label: "Sites", icon: "sites", count: "sites" },
  { href: "/species", label: "Species", icon: "species", count: "species" },
  { href: "/seasons", label: "Seasons", icon: "seasons", count: "seasons" },
  {
    href: "/records",
    label: "Records",
    icon: "records",
    count: "records",
    requiresAuth: true,
  },
  // Prototype data entry (lib/wrt/events). The list of saved events is linked from the form page.
  {
    href: "/events/new",
    label: "New planting event",
    icon: "events",
    requiresAuth: true,
  },
  { href: "/users", label: "Users", icon: "users", requiresAuth: true },
  { href: "/export", label: "Export data", icon: "export", requiresAuth: true },
];

export const NAV_FOOT: readonly NavItem[] = [
  { href: "/about", label: "About WRT", icon: "about" },
];

export function isActive(pathname: string, href: AppRoute) {
  return href === "/records" && pathname.startsWith("/events")
    ? true
    : href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(href + "/");
}
