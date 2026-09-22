export type PresetId = "thisPeriod" | "prevPeriod";

export const toStartOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
export const toEndOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Helper for start of week (assuming Sunday is the first day)
export const toStartOfWeek = (d: Date) => {
    const day = d.getDay();
    const diff = d.getDate() - day;
    return toStartOfDay(new Date(new Date(d).setDate(diff)));
}

export type CalendarGranularity = "Y" | "H" | "Q" | "M" | "D";

export function getCalendarPeriodRange(date: Date, granularity: CalendarGranularity): DateRange {
  const year = date.getFullYear();
  if (granularity === "Y") return { from: new Date(year, 0, 1), to: new Date(year, 11, 31, 23, 59, 59, 999) };
  if (granularity === "H") {
    const startMonth = date.getMonth() < 6 ? 0 : 6;
    return { from: new Date(year, startMonth, 1), to: new Date(year, startMonth + 6, 0, 23, 59, 59, 999) };
  }
  if (granularity === "Q") {
    const startMonth = Math.floor(date.getMonth() / 3) * 3;
    return { from: new Date(year, startMonth, 1), to: new Date(year, startMonth + 3, 0, 23, 59, 59, 999) };
  }
  if (granularity === "D") return { from: toStartOfDay(date), to: toEndOfDay(date) };
  return { from: new Date(year, date.getMonth(), 1), to: new Date(year, date.getMonth() + 1, 0, 23, 59, 59, 999) };
}

export function getRange(presetId: PresetId, granularity: CalendarGranularity = "M"): DateRange {
  const now = new Date();
  switch (presetId) {
    case "thisPeriod": {
      return getCalendarPeriodRange(now, granularity);
    }
    case "prevPeriod": {
      const previous = new Date(now.getFullYear(), now.getMonth() - (granularity === "H" ? 6 : granularity === "Q" ? 3 : granularity === "Y" ? 12 : granularity === "D" ? 0 : 1), now.getDate() - (granularity === "D" ? 1 : 0));
      return getCalendarPeriodRange(previous, granularity);
    }
    default:
      return getCalendarPeriodRange(now, "D");
  }
}

export interface DateRange {
  from: Date;
  to: Date;
}

export function inferGranularity(from?: Date, to?: Date): CalendarGranularity | undefined {
  if (!from || !to) return undefined;
  if (from.getFullYear() !== to.getFullYear()) return undefined;

  const y = from.getFullYear();
  const fm = from.getMonth();
  const fd = from.getDate();
  const tm = to.getMonth();
  const td = to.getDate();

  // Day (D): same day
  if (fm === tm && fd === td) {
    return "D";
  }

  // Year (Y): Jan 1 to Dec 31
  if (fm === 0 && fd === 1 && tm === 11 && td === 31) {
    return "Y";
  }

  // Half-Year (H): Jan 1 - Jun 30 or Jul 1 - Dec 31
  if ((fm === 0 && fd === 1 && tm === 5 && td === 30) || (fm === 6 && fd === 1 && tm === 11 && td === 31)) {
    return "H";
  }

  // Quarter (Q): Q1(0..2), Q2(3..5), Q3(6..8), Q4(9..11)
  if (fd === 1 && fm % 3 === 0 && tm === fm + 2) {
    const lastDayOfQ = new Date(y, tm + 1, 0).getDate();
    if (td === lastDayOfQ) return "Q";
  }

  // Month (M): 1st to last day of month
  if (fm === tm && fd === 1) {
    const lastDayOfM = new Date(y, fm + 1, 0).getDate();
    if (td === lastDayOfM) return "M";
  }

  return undefined;
}

export function formatBadge(from?: Date, to?: Date, locale: string = "es-CL"): string {
  if (!from || !to) return "Sin filtro";
  const fmt = new Intl.DateTimeFormat(locale);
  return `${fmt.format(from)} – ${fmt.format(to)}`;
}

export type NavGranularity = CalendarGranularity;

// Single source of truth for "what's the next/previous period" so navigation
// (useDateFilter) and the disabled-button heuristic (MonthSelector) can never
// drift apart again. `step` distinguishes the single-step (< >) buttons from
// the bigger year-jump (<< >>) buttons.
export function getAdjacentRange(
  step: "period" | "year",
  direction: 1 | -1,
  refDate: Date,
  granularity: NavGranularity = "M"
): DateRange {
  if (step === "year") {
    if (granularity === "Y") {
      const newYear = refDate.getFullYear() + direction * 5;
      return {
        from: new Date(newYear, 0, 1, 0, 0, 0, 0),
        to: new Date(newYear, 11, 31, 23, 59, 59, 999)
      };
    }
    if (granularity === "D") {
      const newDate = new Date(refDate.getFullYear(), refDate.getMonth() + direction, refDate.getDate());
      return {
        from: new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate(), 0, 0, 0, 0),
        to: new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate(), 23, 59, 59, 999)
      };
    }
    const next = new Date(refDate.getFullYear() + direction, refDate.getMonth(), refDate.getDate());
    return getCalendarPeriodRange(next, granularity);
  }

  // step === "period"
  if (granularity === "Y") {
    const newYear = refDate.getFullYear() + direction;
    return {
      from: new Date(newYear, 0, 1, 0, 0, 0, 0),
      to: new Date(newYear, 11, 31, 23, 59, 59, 999)
    };
  }
  if (granularity === "H") return getCalendarPeriodRange(new Date(refDate.getFullYear(), refDate.getMonth() + direction * 6, 1), "H");
  if (granularity === "Q") return getCalendarPeriodRange(new Date(refDate.getFullYear(), refDate.getMonth() + direction * 3, 1), "Q");
  if (granularity === "D") {
    const newDate = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + direction);
    return {
      from: new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate(), 0, 0, 0, 0),
      to: new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate(), 23, 59, 59, 999)
    };
  }
  // Month (M)
  const newMonthDate = new Date(refDate.getFullYear(), refDate.getMonth() + direction, 1);
  const lastDay = new Date(newMonthDate.getFullYear(), newMonthDate.getMonth() + 1, 0).getDate();
  return {
    from: new Date(newMonthDate.getFullYear(), newMonthDate.getMonth(), 1, 0, 0, 0, 0),
    to: new Date(newMonthDate.getFullYear(), newMonthDate.getMonth(), lastDay, 23, 59, 59, 999)
  };
}

// True when a range has no overlap at all with [minDate, maxDate].
export function isRangeOutOfBounds(range: DateRange, minDate?: Date, maxDate?: Date): boolean {
  if (minDate && range.to < minDate) return true;
  if (maxDate && range.from > maxDate) return true;
  return false;
}

// Clamps a range's edges to [minDate, maxDate]. If the range has no overlap
// with the bounds at all, it collapses to a single day at the nearest
// boundary rather than producing an inverted (from > to) range.
export function clampRangeToLimits(range: DateRange, minDate?: Date, maxDate?: Date): DateRange {
  if (isRangeOutOfBounds(range, minDate, maxDate)) {
    const boundary = (minDate && range.to < minDate) ? minDate : (maxDate as Date);
    return { from: new Date(boundary.getTime()), to: new Date(boundary.getTime()) };
  }
  const from = minDate && range.from < minDate ? new Date(minDate.getTime()) : range.from;
  const to = maxDate && range.to > maxDate ? new Date(maxDate.getTime()) : range.to;
  return { from, to };
}

export function formatCalendarPeriod(date: Date, granularity: CalendarGranularity): string {
  if (granularity === "Y") return String(date.getFullYear());
  if (granularity === "H") return `H${date.getMonth() < 6 ? 1 : 2} ${date.getFullYear()}`;
  if (granularity === "Q") return `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`;
  if (granularity === "D") return new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  const month = new Intl.DateTimeFormat("es-CL", { month: "short" }).format(date).replace(".", "");
  return `${month} ${String(date.getFullYear()).slice(-2)}`;
}
