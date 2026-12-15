/// <reference types="powerbi-visuals-api" />
import powerbi from "powerbi-visuals-api";
import { FilterType } from "powerbi-models";
import { DateRange, toStartOfDay, toEndOfDay } from "./presets";

export interface ColumnTarget {
  table: string;
  column: string;
}

export interface FilterCtx {
  host: powerbi.extensibility.visual.IVisualHost;
  target: ColumnTarget;
}

export { DateRange };

/**
 * Serializes a local calendar date/time as an ISO UTC string without shifting
 * the calendar day across time zones (e.g. Chile UTC-3/-4).
 */
function toPowerBIDateTime(date: Date): string {
  return new Date(Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  )).toISOString();
}

/**
 * Applies a continuous [from, to] date filter via Power BI's AdvancedFilter API.
 */
export function applyDateBetween(ctx: FilterCtx, from: Date, to: Date): void {
  if (!ctx.target) return;

  const filter = {
    // Must be http (not https): Power BI's AdvancedFilter schema identifier.
    // eslint-disable-next-line powerbi-visuals/no-http-string
    $schema: "http://powerbi.com/product/schema#advanced",
    filterType: FilterType.Advanced,
    target: {
      table: ctx.target.table,
      column: ctx.target.column
    },
    logicalOperator: "And",
    conditions: [
      { operator: "GreaterThanOrEqual", value: toPowerBIDateTime(toStartOfDay(from)) },
      { operator: "LessThanOrEqual", value: toPowerBIDateTime(toEndOfDay(to)) }
    ]
  };

  ctx.host.applyJsonFilter(filter, "general", "filter", powerbi.FilterAction.merge);
}

export function clearDateFilter(ctx: FilterCtx): void {
  if (!ctx.target) return;
  ctx.host.applyJsonFilter(null, "general", "filter", powerbi.FilterAction.remove);
}
