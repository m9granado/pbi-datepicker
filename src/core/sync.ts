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

/** Reads DateX's persisted advanced filter without applying a new one. */
export function getSyncedDateRange(dataView: any, target?: ColumnTarget): SyncedDateRange | undefined {
  const stored = dataView?.metadata?.objects?.general?.filter;
  const filter = Array.isArray(stored) ? stored[0] : stored;
  if (!filter || filter.$schema !== "https://powerbi.com/product/schema#advanced") return undefined;
  if (target && (filter.target?.table !== target.table || filter.target?.column !== target.column)) return undefined;

  const from = parseFilterDate(filter.conditions?.find((c: any) => c.operator === "GreaterThanOrEqual")?.value, false);
  const to = parseFilterDate(filter.conditions?.find((c: any) => c.operator === "LessThanOrEqual")?.value, true);
  if (!from || !to) return undefined;
  const key = `${from.getFullYear()}-${from.getMonth()}-${from.getDate()}|${to.getFullYear()}-${to.getMonth()}-${to.getDate()}`;
  return { from, to, key };
}
