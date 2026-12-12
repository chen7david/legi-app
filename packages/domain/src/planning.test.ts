import { describe, expect, it } from "vitest";
import { addDays, advanceRecurringDate, monthlyPeriod, recurringDatesThrough } from "./planning";

describe("recurring date planning", () => {
  it("preserves the monthly anchor day across short months", () => {
    expect(advanceRecurringDate("2027-01-31", "monthly", 31)).toBe("2027-02-28");
    expect(advanceRecurringDate("2027-02-28", "monthly", 31)).toBe("2027-03-31");
  });

  it("returns only occurrences inside the requested window", () => {
    expect(recurringDatesThrough("2027-01-31", "monthly", 31, "2027-04-30")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("excludes occurrences after the rule end date", () => {
    expect(recurringDatesThrough("2027-01-15", "weekly", 15, "2027-02-15", "2027-01-29")).toEqual([
      "2027-01-15",
      "2027-01-22",
      "2027-01-29",
    ]);
  });

  it("handles month and day boundaries", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(monthlyPeriod("2028-02-12")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });
});
