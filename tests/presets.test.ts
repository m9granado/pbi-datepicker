import * as assert from "assert";
import {
  clampRangeToLimits,
  ensureValidDateRange,
  formatCalendarPeriod,
  formatDateRangeCompact,
  formatDateRangeLabel,
  getAdjacentRange,
  getAnchorDateTowardToday,
  getCalendarPeriodRange,
  getContrastTextColor,
  getRange,
  inferGranularity,
  parseISODateInput,
  toISOInput
} from "../src/core/presets";
import { getSyncedDateRange } from "../src/core/sync";

const iso = (date: Date) => toISOInput(date);

// Calendar periods (Q, H, Y, M, D)
const quarter = getCalendarPeriodRange(new Date(2026, 7, 10), "Q");
assert.equal(iso(quarter.from), "2026-07-01");
assert.equal(iso(quarter.to), "2026-09-30");

const halfYear = getCalendarPeriodRange(new Date(2026, 7, 10), "H");
assert.equal(iso(halfYear.from), "2026-07-01");
assert.equal(iso(halfYear.to), "2026-12-31");

// Adjacent navigation including month-end rollover protection
const previousQuarter = getAdjacentRange("period", -1, new Date(2026, 0, 1), "Q");
assert.equal(iso(previousQuarter.from), "2025-10-01");
assert.equal(iso(previousQuarter.to), "2025-12-31");

const nextHalfYear = getAdjacentRange("period", 1, new Date(2026, 6, 1), "H");
assert.equal(iso(nextHalfYear.from), "2027-01-01");
assert.equal(iso(nextHalfYear.to), "2027-06-30");

// Jan 31 + 1 month in Day mode must clamp to Feb 28, not overflow to Mar 3
const jan31NextMonth = getAdjacentRange("year", 1, new Date(2026, 0, 31), "D");
assert.equal(iso(jan31NextMonth.from), "2026-02-28");
assert.equal(iso(jan31NextMonth.to), "2026-02-28");

// prevPeriod on Mar 31 must return February, not March (month-end rollover bug)
const prevMonthFromMar31 = getRange("prevPeriod", "M", new Date(2026, 2, 31));
assert.equal(iso(prevMonthFromMar31.from), "2026-02-01");
assert.equal(iso(prevMonthFromMar31.to), "2026-02-28");

// Clamping & strict ISO parsing
const bounded = clampRangeToLimits(
  getCalendarPeriodRange(new Date(2026, 0, 1), "Q"),
  new Date(2026, 1, 1),
  new Date(2026, 1, 28, 23, 59, 59, 999)
);
assert.equal(iso(bounded.from), "2026-02-01");
assert.equal(iso(bounded.to), "2026-02-28");

assert.equal(parseISODateInput("2026-02-30"), undefined);
assert.equal(iso(parseISODateInput("2026-02-28")!), "2026-02-28");

const swapped = ensureValidDateRange(new Date(2026, 5, 10), new Date(2026, 5, 2));
assert.equal(swapped.wasSwapped, true);
assert.equal(iso(swapped.from!), "2026-06-02");
assert.equal(iso(swapped.to!), "2026-06-10");

// Formatting & contrast
const currentHalfYear = getRange("thisPeriod", "H");
assert.equal(currentHalfYear.from.getMonth(), new Date().getMonth() < 6 ? 0 : 6);
assert.equal(formatCalendarPeriod(new Date(2025, 7, 1), "M"), "ago 25");
assert.equal(formatDateRangeLabel(new Date(2026, 11, 1), new Date(2026, 11, 31), "es-CL"), "01–31 dic 2026");
assert.equal(formatDateRangeCompact(new Date(2026, 11, 3), new Date(2026, 11, 19), "es-CL"), "03–19 dic 26");

assert.equal(getContrastTextColor("#2563EB"), "#FFFFFF");
assert.equal(getContrastTextColor("#0D253F"), "#FFFFFF");
assert.equal(getContrastTextColor("#FACC15"), "#111827");
assert.equal(getContrastTextColor("rgb(245, 226, 24)"), "#111827");

// Synced filter resolution (metadata + jsonFilters + target guard)
const syncedDataView = {
  metadata: {
    objects: {
      general: {
        filter: {
          $schema: "https://powerbi.com/product/schema#advanced",
          target: { table: "Calendar", column: "Date" },
          conditions: [
            { operator: "GreaterThanOrEqual", value: "2026-07-01T00:00:00.000Z" },
            { operator: "LessThanOrEqual", value: "2026-09-30T23:59:59.999Z" }
          ]
        }
      }
    }
  }
};
const synced = getSyncedDateRange(syncedDataView, { table: "Calendar", column: "Date" });
assert.equal(iso(synced!.from), "2026-07-01");
assert.equal(iso(synced!.to), "2026-09-30");
assert.equal(getSyncedDateRange(syncedDataView, { table: "Calendar", column: "Other" }), undefined);
assert.equal(getSyncedDateRange({ metadata: { objects: { general: { filter: null } } } }, { table: "Calendar", column: "Date" }), undefined);

const dvWithoutFilter = { metadata: { objects: { general: { fontSize: 10 } } } };
const jsonFilters = [
  {
    $schema: "http://powerbi.com/product/schema#advanced",
    filterType: 0,
    target: { table: "Calendar", column: "Date" },
    conditions: [
      { operator: "GreaterThanOrEqual", value: "2026-08-01T00:00:00.000Z" },
      { operator: "LessThanOrEqual", value: "2026-08-31T23:59:59.999Z" }
    ]
  }
];
const syncedFromJson = getSyncedDateRange(dvWithoutFilter, { table: "Calendar", column: "Date" }, jsonFilters);
assert.equal(iso(syncedFromJson!.from), "2026-08-01");

// Support Date instances delivered by Power BI Sync Slicers in options.jsonFilters
const syncedFromDateObjs = getSyncedDateRange(dvWithoutFilter, { table: "Calendar", column: "Date" }, [{
  $schema: "http://powerbi.com/product/schema#advanced",
  filterType: 0,
  target: { table: "Calendar", column: "Date" },
  conditions: [
    { operator: "GreaterThanOrEqual", value: new Date(Date.UTC(2026, 10, 1, 0, 0, 0, 0)) },
    { operator: "LessThanOrEqual", value: new Date(Date.UTC(2026, 10, 30, 23, 59, 59, 999)) }
  ]
}]);
assert.equal(iso(syncedFromDateObjs!.from), "2026-11-01");
assert.equal(iso(syncedFromDateObjs!.to), "2026-11-30");

assert.equal(
  getSyncedDateRange(dvWithoutFilter, { table: "Calendar", column: "Date" }, [{
    $schema: "http://powerbi.com/product/schema#advanced",
    conditions: jsonFilters[0].conditions
  }]),
  undefined
);
assert.equal(
  getSyncedDateRange(dvWithoutFilter, { table: "Calendar", column: "Date" }, [{
    ...jsonFilters[0],
    target: { table: "Calendar", column: "Other" }
  }]),
  undefined
);

// inferGranularity
assert.equal(inferGranularity(new Date(2024, 0, 1), new Date(2024, 11, 31, 23, 59, 59)), "Y");
assert.equal(inferGranularity(new Date(2024, 0, 1), new Date(2024, 5, 30, 23, 59, 59)), "H");
assert.equal(inferGranularity(new Date(2024, 6, 1), new Date(2024, 11, 31, 23, 59, 59)), "H");
assert.equal(inferGranularity(new Date(2024, 3, 1), new Date(2024, 5, 30, 23, 59, 59)), "Q");
assert.equal(inferGranularity(new Date(2024, 4, 1), new Date(2024, 4, 31, 23, 59, 59)), "M");
assert.equal(inferGranularity(new Date(2024, 4, 15), new Date(2024, 4, 15, 23, 59, 59)), "D");
assert.equal(inferGranularity(new Date(2024, 0, 1), new Date(2025, 0, 1)), undefined);

// Drill-down anchor toward today (Y -> M, Q -> M, etc.)
const refToday = new Date(2026, 11, 15); // 2026-12-15
assert.equal(iso(getAnchorDateTowardToday(new Date(2026, 0, 1), new Date(2026, 11, 31, 23, 59, 59, 999), refToday)), "2026-12-15");
assert.equal(iso(getAnchorDateTowardToday(new Date(2025, 0, 1), new Date(2025, 11, 31, 23, 59, 59, 999), refToday)), "2025-12-31");
assert.equal(iso(getAnchorDateTowardToday(new Date(2027, 0, 1), new Date(2027, 11, 31, 23, 59, 59, 999), refToday)), "2027-01-01");
assert.equal(iso(getAnchorDateTowardToday(undefined, undefined, refToday)), "2026-12-15");

console.log("DateX v3 checks passed.");
