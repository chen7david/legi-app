export type AppTab = "home" | "activity" | "people" | "planning" | "categories" | "more" | "admin";
export type AppRouteTab = AppTab | "account-history";

export type AppRoute = {
  tab: AppRouteTab;
  accountId: string | null;
  pathname: string;
  search: string;
};

export const APP_PATHS: Record<Exclude<AppTab, "admin">, string> = {
  home: "/overview",
  activity: "/activity",
  people: "/people",
  planning: "/plan",
  categories: "/categories",
  more: "/settings",
};

export function parseAppRoute(pathname: string, search = ""): AppRoute {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const normalizedSearch = search && !search.startsWith("?") ? `?${search}` : search;
  const accountHistory = /^\/accounts\/([^/]+)\/history$/.exec(normalizedPath);
  if (accountHistory?.[1]) {
    return {
      tab: "account-history",
      accountId: decodeURIComponent(accountHistory[1]),
      pathname: normalizedPath,
      search: normalizedSearch,
    };
  }

  const pages: Record<string, AppTab> = {
    "/": "home",
    "/home": "home",
    "/overview": "home",
    "/activity": "activity",
    "/people": "people",
    "/plan": "planning",
    "/planning": "planning",
    "/categories": "categories",
    "/settings": "more",
    "/more": "more",
    "/admin": "admin",
  };
  const tab = pages[normalizedPath] ?? "home";

  return { tab, accountId: null, pathname: normalizedPath, search: normalizedSearch };
}

export function accountHistoryPath(accountId: string): string {
  return `/accounts/${encodeURIComponent(accountId)}/history`;
}

export function routeTitle(tab: AppRouteTab): string {
  switch (tab) {
    case "home":
      return "Overview";
    case "activity":
      return "Activity";
    case "account-history":
      return "Account history";
    case "people":
      return "People";
    case "planning":
      return "Plan";
    case "categories":
      return "Categories";
    case "more":
      return "Settings";
    case "admin":
      return "Admin";
  }
}
