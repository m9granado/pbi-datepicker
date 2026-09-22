import * as assert from "assert";
import {
  clampRangeToLimits,
  getAdjacentRange,
  getCalendarPeriodRange,
  getRange,
  formatCalendarPeriod,
  inferGranularity
} from "../src/core/presets";
import { getSyncedDateRange } from "../src/core/sync";

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const quarter = getCalendarPeriodRange(new Date(2026, 7, 10), "Q");
assert.equal(iso(quarter.from), "2026-07-01");
assert.equal(iso(quarter.to), "2026-09-30");

const halfYear = getCalendarPeriodRange(new Date(2026, 7, 10), "H");
assert.equal(iso(halfYear.from), "2026-07-01");
assert.equal(iso(halfYear.to), "2026-12-31");

const previousQuarter = getAdjacentRange("period", -1, new Date(2026, 0, 1), "Q");
assert.equal(iso(previousQuarter.from), "2025-10-01");
assert.equal(iso(previousQuarter.to), "2025-12-31");

const nextHalfYear = getAdjacentRange("period", 1, new Date(2026, 6, 1), "H");
assert.equal(iso(nextHalfYear.from), "2027-01-01");
assert.equal(iso(nextHalfYear.to), "2027-06-30");

const bounded = clampRangeToLimits(
  getCalendarPeriodRange(new Date(2026, 0, 1), "Q"),
  new Date(2026, 1, 1),
  new Date(2026, 1, 28, 23, 59, 59, 999)
);
assert.equal(iso(bounded.from), "2026-02-01");
assert.equal(iso(bounded.to), "2026-02-28");

const currentHalfYear = getRange("thisPeriod", "H");
assert.equal(currentHalfYear.from.getMonth(), new Date().getMonth() < 6 ? 0 : 6);
assert.equal(formatCalendarPeriod(new Date(2025, 7, 1), "M"), "ago 25");

const syncedDataView = { metadata: { objects: { general: { filter: {
  $schema: "https://powerbi.com/product/schema#advanced",
  target: { table: "Calendar", column: "Date" },
  conditions: [
    { operator: "GreaterThanOrEqual", value: "2026-07-01T00:00:00.000Z" },
    { operator: "LessThanOrEqual", value: "2026-09-30T23:59:59.999Z" }
  ]
} } } } };
const synced = getSyncedDateRange(syncedDataView, { table: "Calendar", column: "Date" });
assert.equal(iso(synced!.from), "2026-07-01");
assert.equal(iso(synced!.to), "2026-09-30");
assert.equal(getSyncedDateRange(syncedDataView, { table: "Calendar", column: "Other" }), undefined);
assert.equal(getSyncedDateRange({ metadata: { objects: { general: { filter: null } } } }, { table: "Calendar", column: "Date" }), undefined);

// Test options.jsonFilters fallback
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

// Ignore advanced filters that do not explicitly target DateX's bound column.
assert.equal(getSyncedDateRange(dvWithoutFilter, { table: "Calendar", column: "Date" }, [{
  $schema: "http://powerbi.com/product/schema#advanced",
  conditions: jsonFilters[0].conditions
}]), undefined);
assert.equal(getSyncedDateRange(dvWithoutFilter, { table: "Calendar", column: "Date" }, [{
  ...jsonFilters[0],
  target: { table: "Calendar", column: "Other" }
}]), undefined);

// Test inferGranularity
assert.equal(inferGranularity(new Date(2024, 0, 1), new Date(2024, 11, 31, 23, 59, 59)), "Y");
assert.equal(inferGranularity(new Date(2024, 0, 1), new Date(2024, 5, 30, 23, 59, 59)), "H");
assert.equal(inferGranularity(new Date(2024, 6, 1), new Date(2024, 11, 31, 23, 59, 59)), "H");
assert.equal(inferGranularity(new Date(2024, 3, 1), new Date(2024, 5, 30, 23, 59, 59)), "Q");
assert.equal(inferGranularity(new Date(2024, 4, 1), new Date(2024, 4, 31, 23, 59, 59)), "M");
assert.equal(inferGranularity(new Date(2024, 4, 15), new Date(2024, 4, 15, 23, 59, 59)), "D");
assert.equal(inferGranularity(new Date(2024, 0, 1), new Date(2025, 0, 1)), undefined);

console.log("DateX period calculations passed.");
