import { FilterType } from "powerbi-models";
import { parseISODateInput, toEndOfDay } from "./presets";
import { ColumnTarget } from "./filters";

export interface SyncedDateRange {
  from: Date;
  to: Date;
  key: string;
}

function parseFilterDate(value: unknown, endOfDay: boolean): Date | undefined {
  if (value instanceof Date && !isNaN(value.getTime())) {
    const d = new Date(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 0, 0, 0, 0);
    return endOfDay ? toEndOfDay(d) : d;
  }
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  if (!match) return undefined;
  const date = parseISODateInput(match[1]);
  if (!date) return undefined;
  return endOfDay ? toEndOfDay(date) : date;
}

const normalize = (value: unknown): string =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

function targetsMatch(filterTarget: any, target: ColumnTarget): boolean {
  return (
    normalize(filterTarget?.table) === normalize(target.table) &&
    normalize(filterTarget?.column) === normalize(target.column)
  );
}

function isAdvancedFilter(filter: any): boolean {
  if (!filter || typeof filter !== "object") return false;
  if (filter.filterType === 0 || filter.filterType === "Advanced" || filter.filterType === FilterType.Advanced) return true;
  if (typeof filter.$schema === "string" && /^https?:\/\/powerbi\.com\/product\/schema#advanced$/i.test(filter.$schema)) return true;
  if (typeof filter.schemaUrl === "string" && /^https?:\/\/powerbi\.com\/product\/schema#advanced$/i.test(filter.schemaUrl)) return true;
  return false;
}

function toRange(filter: any, target?: ColumnTarget): SyncedDateRange | undefined {
  if (!isAdvancedFilter(filter)) return undefined;
  if (target && !targetsMatch(filter.target, target)) return undefined;

  const conditions: any[] = Array.isArray(filter.conditions) ? filter.conditions : [];
  const from = parseFilterDate(conditions.find(c => c.operator === "GreaterThanOrEqual")?.value, false);
  const to = parseFilterDate(conditions.find(c => c.operator === "LessThanOrEqual")?.value, true);
  if (!from || !to) return undefined;

  const key = `${from.getFullYear()}-${from.getMonth()}-${from.getDate()}|${to.getFullYear()}-${to.getMonth()}-${to.getDate()}`;
  return { from, to, key };
}

/**
 * Reads DateX's active AdvancedFilter from persisted dataView metadata or
 * Power BI's options.jsonFilters (including Sync Slicers across pages).
 */
export function getSyncedDateRange(
  dataView: any,
  target?: ColumnTarget,
  jsonFilters?: any[]
): SyncedDateRange | undefined {
  const stored = dataView?.metadata?.objects?.general?.filter;
  const filter = Array.isArray(stored) ? stored[0] : stored;
  const viaMetadata = toRange(filter, target);
  if (viaMetadata) return viaMetadata;

  if (Array.isArray(jsonFilters)) {
    for (const jf of jsonFilters) {
      const viaJson = toRange(jf, target);
      if (viaJson) return viaJson;
    }
  }

  return undefined;
}
