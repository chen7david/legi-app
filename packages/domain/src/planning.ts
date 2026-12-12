export type RecurringCadence = "weekly" | "biweekly" | "monthly" | "yearly";

export type RecurringOccurrence = {
  dueOn: string;
  description: string;
  amountMinor: number;
  currency: string;
  categoryAccountId: string;
  categoryName: string;
  recurrenceId: string;
  autoPost: boolean;
};

export function advanceRecurringDate(
  currentDate: string,
  cadence: RecurringCadence,
  anchorDay: number,
): string {
  const [year, month, day] = parseDate(currentDate);
  if (cadence === "weekly" || cadence === "biweekly") {
    return shiftDays(year, month, day, cadence === "weekly" ? 7 : 14);
  }
  if (cadence === "yearly") {
    return formatDate(year + 1, month, Math.min(anchorDay, daysInMonth(year + 1, month)));
  }
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return formatDate(nextYear, nextMonth, Math.min(anchorDay, daysInMonth(nextYear, nextMonth)));
}

export function recurringDatesThrough(
  firstDueOn: string,
  cadence: RecurringCadence,
  anchorDay: number,
  through: string,
  endOn: string | null = null,
): string[] {
  const dates: string[] = [];
  let dueOn = firstDueOn;
  let count = 0;
  while (dueOn <= through && (!endOn || dueOn <= endOn) && count < 400) {
    dates.push(dueOn);
    dueOn = advanceRecurringDate(dueOn, cadence, anchorDay);
    count += 1;
  }
  return dates;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = parseDate(date);
  return shiftDays(year, month, day, days);
}

export function monthlyPeriod(asOf: string): { start: string; end: string } {
  const [year, month] = parseDate(asOf);
  return {
    start: formatDate(year, month, 1),
    end: formatDate(year, month, daysInMonth(year, month)),
  };
}

function parseDate(value: string): [number, number, number] {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) throw new Error(`Invalid date: ${value}`);
  return [year, month, day];
}

function shiftDays(year: number, month: number, day: number, days: number): string {
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return formatDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
