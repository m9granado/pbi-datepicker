import { FilterType } from "powerbi-models";
import { toEndOfDay } from "../utils/dateHelpers";
import { ColumnTarget } from "./filters";

export interface SyncedDateRange {
  from: Date;
  to: Date;
  key: string;
}

function parseFilterDate(value: unknown, endOfDay: boolean): Date | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return undefined;
  return endOfDay ? toEndOfDay(date) : date;
}

function normalize(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function targetsMatch(filterTarget: any, target: ColumnTarget): boolean {
  return normalize(filterTarget?.table) === normalize(target.table)
    && normalize(filterTarget?.column) === normalize(target.column);
}

// Accept both http/https schema URLs and FilterType enum/string
function isAdvancedFilter(filter: any): boolean {
  if (!filter || typeof filter !== "object") return false;
  if (filter.filterType === 0 || filter.filterType === "Advanced" || filter.filterType === FilterType.Advanced) return true;
  if (typeof filter.$schema === "string" && /^https?:\/\/powerbi\.com\/product\/schema#advanced$/i.test(filter.$schema)) return true;
  if (typeof filter.schemaUrl === "string" && /^https?:\/\/powerbi\.com\/product\/schema#advanced$/i.test(filter.schemaUrl)) return true;
  return false;
}

function toRange(filter: any, source: string, target?: ColumnTarget): SyncedDateRange | undefined {
  if (!isAdvancedFilter(filter)) return undefined;
  // A persisted visual filter must identify the same model column.  Without
  // this guard, an unrelated advanced filter in options.jsonFilters could be
  // shown as DateX's selection and prevent the configured default preset.
  if (target && !targetsMatch(filter.target, target)) {
    return undefined;
  }

  const from = parseFilterDate(filter.conditions?.find((c: any) => c.operator === "GreaterThanOrEqual")?.value, false);
  const to = parseFilterDate(filter.conditions?.find((c: any) => c.operator === "LessThanOrEqual")?.value, true);
  if (!from || !to) {
    return undefined;
  }
  const key = `${from.getFullYear()}-${from.getMonth()}-${from.getDate()}|${to.getFullYear()}-${to.getMonth()}-${to.getDate()}`;
  return { from, to, key };
}

/**
 * Reads DateX's active advanced filter from dataView metadata or options.jsonFilters.
 */
export function getSyncedDateRange(dataView: any, target?: ColumnTarget, jsonFilters?: any[]): SyncedDateRange | undefined {
  // 1. Check dataView.metadata.objects.general.filter
  const objects = dataView?.metadata?.objects;
  const stored = objects?.general?.filter;
  const filter = Array.isArray(stored) ? stored[0] : stored;
  const viaMetadata = toRange(filter, "dataView.metadata.objects", target);
  if (viaMetadata) return viaMetadata;

  // 2. Check options.jsonFilters
  if (Array.isArray(jsonFilters)) {
    for (const jf of jsonFilters) {
      const viaJson = toRange(jf, "options.jsonFilters", target);
      if (viaJson) return viaJson;
    }
  }

  return undefined;
}
