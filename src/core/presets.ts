export type PresetId = "thisPeriod" | "prevPeriod";
export type CalendarGranularity = "Y" | "H" | "Q" | "M" | "D";

export interface DateRange {
  from: Date;
  to: Date;
}

export const toStartOfDay = (d: Date): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);

export const toEndOfDay = (d: Date): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

export const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const toISOInput = (d?: Date): string => {
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * Parses strict calendar-valid YYYY-MM-DD into a local-midnight Date.
 * Rejects invalid dates (e.g. 2026-02-30) instead of overflowing silently.
 */
export const parseISODateInput = (value?: string): Date | undefined => {
  if (!value) return undefined;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.trim());
  if (!match) return undefined;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;

  const d = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return undefined;
  return d;
};

export const ensureValidDateRange = (
  from?: Date,
  to?: Date
): { from?: Date; to?: Date; wasSwapped: boolean } => {
  if (!from || !to) return { from, to, wasSwapped: false };
  if (from > to) return { from: to, to: from, wasSwapped: true };
  return { from, to, wasSwapped: false };
};

export const isSameDay = (d1?: Date, d2?: Date): boolean => {
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

export const isRangeMatch = (from1?: Date, to1?: Date, from2?: Date, to2?: Date): boolean =>
  Boolean(from1 && to1 && from2 && to2 && isSameDay(from1, from2) && isSameDay(to1, to2));

export function getCalendarPeriodRange(date: Date, granularity: CalendarGranularity): DateRange {
  const year = date.getFullYear();
  if (granularity === "Y") {
    return { from: new Date(year, 0, 1, 0, 0, 0, 0), to: new Date(year, 11, 31, 23, 59, 59, 999) };
  }
  if (granularity === "H") {
    const startMonth = date.getMonth() < 6 ? 0 : 6;
    return { from: new Date(year, startMonth, 1, 0, 0, 0, 0), to: new Date(year, startMonth + 6, 0, 23, 59, 59, 999) };
  }
  if (granularity === "Q") {
    const startMonth = Math.floor(date.getMonth() / 3) * 3;
    return { from: new Date(year, startMonth, 1, 0, 0, 0, 0), to: new Date(year, startMonth + 3, 0, 23, 59, 59, 999) };
  }
  if (granularity === "D") {
    return { from: toStartOfDay(date), to: toEndOfDay(date) };
  }
  return {
    from: new Date(year, date.getMonth(), 1, 0, 0, 0, 0),
    to: new Date(year, date.getMonth() + 1, 0, 23, 59, 59, 999)
  };
}

export function getRange(presetId: PresetId, granularity: CalendarGranularity = "M", now: Date = new Date()): DateRange {
  if (presetId === "thisPeriod") {
    return getCalendarPeriodRange(now, granularity);
  }
  if (presetId === "prevPeriod") {
    const ref = granularity === "D"
      ? addDays(now, -1)
      : new Date(
          now.getFullYear(),
          now.getMonth() - (granularity === "Y" ? 12 : granularity === "H" ? 6 : granularity === "Q" ? 3 : 1),
          1
        );
    return getCalendarPeriodRange(ref, granularity);
  }
  return getCalendarPeriodRange(now, "D");
}

export function inferGranularity(from?: Date, to?: Date): CalendarGranularity | undefined {
  if (!from || !to || from.getFullYear() !== to.getFullYear()) return undefined;

  const y = from.getFullYear();
  const fm = from.getMonth();
  const fd = from.getDate();
  const tm = to.getMonth();
  const td = to.getDate();

  if (fm === tm && fd === td) return "D";
  if (fm === 0 && fd === 1 && tm === 11 && td === 31) return "Y";
  if ((fm === 0 && fd === 1 && tm === 5 && td === 30) || (fm === 6 && fd === 1 && tm === 11 && td === 31)) return "H";
  if (fd === 1 && fm % 3 === 0 && tm === fm + 2 && td === new Date(y, tm + 1, 0).getDate()) return "Q";
  if (fm === tm && fd === 1 && td === new Date(y, fm + 1, 0).getDate()) return "M";
  return undefined;
}

/**
 * Single source of truth for period (< >) and year-jump (<< >>) navigation.
 * Shared by useDateFilter and MonthSelector disabled checks so they never drift.
 */
export function getAdjacentRange(
  step: "period" | "year",
  direction: 1 | -1,
  refDate: Date,
  granularity: CalendarGranularity = "M"
): DateRange {
  if (step === "year") {
    if (granularity === "Y") {
      return getCalendarPeriodRange(new Date(refDate.getFullYear() + direction * 5, 0, 1), "Y");
    }
    if (granularity === "D") {
      // Avoid month-end overflow (e.g. Jan 31 + 1 month -> Feb 28 instead of Mar 3)
      const targetYear = refDate.getFullYear();
      const targetMonth = refDate.getMonth() + direction;
      const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
      const clampedDay = Math.min(refDate.getDate(), maxDay);
      return getCalendarPeriodRange(new Date(targetYear, targetMonth, clampedDay), "D");
    }
    return getCalendarPeriodRange(new Date(refDate.getFullYear() + direction, refDate.getMonth(), 1), granularity);
  }

  if (granularity === "Y") return getCalendarPeriodRange(new Date(refDate.getFullYear() + direction, 0, 1), "Y");
  if (granularity === "H") return getCalendarPeriodRange(new Date(refDate.getFullYear(), refDate.getMonth() + direction * 6, 1), "H");
  if (granularity === "Q") return getCalendarPeriodRange(new Date(refDate.getFullYear(), refDate.getMonth() + direction * 3, 1), "Q");
  if (granularity === "D") return getCalendarPeriodRange(addDays(refDate, direction), "D");
  return getCalendarPeriodRange(new Date(refDate.getFullYear(), refDate.getMonth() + direction, 1), "M");
}

export function isRangeOutOfBounds(range: DateRange, minDate?: Date, maxDate?: Date): boolean {
  if (minDate && range.to < minDate) return true;
  if (maxDate && range.from > maxDate) return true;
  return false;
}

export function clampRangeToLimits(range: DateRange, minDate?: Date, maxDate?: Date): DateRange {
  if (isRangeOutOfBounds(range, minDate, maxDate)) {
    const boundary = minDate && range.to < minDate ? minDate : (maxDate as Date);
    return { from: toStartOfDay(boundary), to: toEndOfDay(boundary) };
  }
  const from = minDate && range.from < minDate ? new Date(minDate.getTime()) : range.from;
  const to = maxDate && range.to > maxDate ? new Date(maxDate.getTime()) : range.to;
  return { from, to };
}

/**
 * Picks the date inside [from, to] closest to `now` (today) when changing
 * granularity — e.g. drilling from 2026 -> Month lands on the current month
 * (instead of January), 2025 -> Month lands on December 2025, and 2027 -> Month
 * lands on January 2027.
 */
export function getAnchorDateTowardToday(from?: Date, to?: Date, now: Date = new Date()): Date {
  if (!from && !to) return now;
  const start = from || (to as Date);
  const end = to || (from as Date);
  if (now < start) return start;
  if (now > end) return end;
  return now;
}

const cleanShortMonth = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: "short" }).format(date).replace(/\.$/, "");

export function formatCalendarPeriod(date: Date, granularity: CalendarGranularity, locale: string = "es-CL"): string {
  if (granularity === "Y") return String(date.getFullYear());
  if (granularity === "H") return `H${date.getMonth() < 6 ? 1 : 2} ${date.getFullYear()}`;
  if (granularity === "Q") return `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`;
  if (granularity === "D") {
    const day = String(date.getDate()).padStart(2, "0");
    return `${day} ${cleanShortMonth(date, locale)} ${String(date.getFullYear()).slice(-2)}`;
  }
  return `${cleanShortMonth(date, locale)} ${String(date.getFullYear()).slice(-2)}`;
}

export function formatDateShort(date: Date, locale: string = "es-CL"): string {
  const day = String(date.getDate()).padStart(2, "0");
  return `${day} ${cleanShortMonth(date, locale)} ${date.getFullYear()}`;
}

export function formatDateRangeLabel(from: Date, to: Date, locale: string = "es-CL"): string {
  if (isSameDay(from, to)) return formatDateShort(from, locale);
  const fDay = String(from.getDate()).padStart(2, "0");
  const tDay = String(to.getDate()).padStart(2, "0");
  const fMonth = cleanShortMonth(from, locale);
  const tMonth = cleanShortMonth(to, locale);
  if (from.getFullYear() === to.getFullYear()) {
    if (from.getMonth() === to.getMonth()) {
      return `${fDay}–${tDay} ${fMonth} ${from.getFullYear()}`;
    }
    return `${fDay} ${fMonth} – ${tDay} ${tMonth} ${from.getFullYear()}`;
  }
  return `${fDay} ${fMonth} ${from.getFullYear()} – ${tDay} ${tMonth} ${to.getFullYear()}`;
}

export function formatDateRangeCompact(from: Date, to: Date, locale: string = "es-CL"): string {
  if (isSameDay(from, to)) return formatCalendarPeriod(from, "D", locale);
  const fDay = String(from.getDate()).padStart(2, "0");
  const tDay = String(to.getDate()).padStart(2, "0");
  const fMonth = cleanShortMonth(from, locale);
  const tMonth = cleanShortMonth(to, locale);
  const tYear = String(to.getFullYear()).slice(-2);
  if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) {
    return `${fDay}–${tDay} ${fMonth} ${tYear}`;
  }
  if (from.getFullYear() === to.getFullYear()) {
    return `${fDay} ${fMonth}–${tDay} ${tMonth}`;
  }
  return `${fMonth} ${String(from.getFullYear()).slice(-2)}–${tMonth} ${tYear}`;
}

/**
 * Returns accessible text color (#FFFFFF or #111827) for a hex accent background
 * using WCAG 2.1 relative luminance.
 */
export function getContrastTextColor(hex: string): string {
  const rgb = parseRgb(hex);
  if (!rgb) return "#FFFFFF";
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
  return luminance > 0.42 ? "#111827" : "#FFFFFF";
}

export function hexToRgba(color: string, alpha: number, fallbackRgb: string = "37, 99, 235"): string {
  const rgb = parseRgb(color);
  if (!rgb) return `rgba(${fallbackRgb}, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function parseRgb(color: string): { r: number; g: number; b: number } | undefined {
  const clean = (color || "").trim();
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(clean);
  if (rgbMatch) {
    return { r: Number(rgbMatch[1]), g: Number(rgbMatch[2]), b: Number(rgbMatch[3]) };
  }
  const hex = clean.replace(/^#/, "");
  const full = hex.length === 3 ? hex.split("").map(c => c + c).join("") : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return undefined;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16)
  };
}
