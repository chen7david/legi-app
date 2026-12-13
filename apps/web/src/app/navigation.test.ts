import { describe, expect, it } from "vitest";
import { accountHistoryPath, parseAppRoute } from "./navigation";

describe("app navigation", () => {
  it("maps primary pages to stable paths", () => {
    expect(parseAppRoute("/activity", "?kind=expense").tab).toBe("activity");
    expect(parseAppRoute("/activity", "?kind=expense").search).toBe("?kind=expense");
    expect(parseAppRoute("/plan/").tab).toBe("planning");
    expect(parseAppRoute("/settings").tab).toBe("more");
  });

  it("keeps account history in the URL", () => {
    const path = accountHistoryPath("account/with spaces");
    const route = parseAppRoute(path);
    expect(route.tab).toBe("account-history");
    expect(route.accountId).toBe("account/with spaces");
  });
});
