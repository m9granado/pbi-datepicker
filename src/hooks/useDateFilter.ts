import * as React from "react";
import powerbi from "powerbi-visuals-api";
import { applyDateBetween, clearDateFilter, ColumnTarget } from "../core/filters";
import {
  CalendarGranularity,
  PresetId,
  clampRangeToLimits,
  ensureValidDateRange,
  formatDateRangeLabel,
  getAdjacentRange,
  getAnchorDateTowardToday,
  getCalendarPeriodRange,
  getRange,
  inferGranularity,
  isRangeOutOfBounds,
  parseISODateInput
} from "../core/presets";
import { SyncedDateRange } from "../core/sync";
import { PeriodPickerResult } from "../dialogs/MonthPickerDialog";

export type FilterMode = "range" | "preset" | "navigation";

export interface FilterState {
  mode: FilterMode;
  from?: Date;
  to?: Date;
  presetId?: PresetId;
  navMonth?: Date;
  granularity: CalendarGranularity;
}

export interface UseDateFilterProps {
  host: powerbi.extensibility.visual.IVisualHost;
  target: ColumnTarget | undefined;
  minDate?: Date;
  maxDate?: Date;
  locale: string;
  showLog?: boolean;
  targetDiagnostic?: string;
  syncedRange?: SyncedDateRange;
  defaultPresetId?: string;
  defaultGranularity?: string;
}

export interface UseDateFilterReturn {
  state: FilterState;
  logs: string[];
  setDateRange: (from?: Date, to?: Date) => void;
  applyPreset: (presetId: PresetId, overrideGranularity?: CalendarGranularity) => void;
  clearFilter: () => void;
  navigatePeriod: (direction: 1 | -1, overrideGranularity?: CalendarGranularity) => void;
  navigateYear: (direction: 1 | -1, overrideGranularity?: CalendarGranularity) => void;
  setGranularityMode: (mode: CalendarGranularity) => void;
  applyPeriodResultFromDialog: (result: PeriodPickerResult) => void;
}

const VALID_GRANULARITIES: CalendarGranularity[] = ["Y", "H", "Q", "M", "D"];

function asGranularity(value?: string): CalendarGranularity | undefined {
  return VALID_GRANULARITIES.includes(value as CalendarGranularity)
    ? (value as CalendarGranularity)
    : undefined;
}

export const useDateFilter = (props: UseDateFilterProps): UseDateFilterReturn => {
  const {
    host,
    target,
    minDate,
    maxDate,
    locale,
    showLog,
    targetDiagnostic,
    syncedRange,
    defaultPresetId,
    defaultGranularity
  } = props;

  const [state, setState] = React.useState<FilterState>(() => {
    const fallbackGranularity = asGranularity(defaultGranularity) || "M";
    if (syncedRange) {
      const inferred = inferGranularity(syncedRange.from, syncedRange.to);
      return {
        mode: inferred ? "navigation" : "range",
        from: syncedRange.from,
        to: syncedRange.to,
        granularity: inferred || fallbackGranularity,
        navMonth: syncedRange.from
      };
    }
    return {
      mode: "range",
      granularity: fallbackGranularity
    };
  });

  // Always points to latest state so event handlers can compute next state
  // and fire Power BI filter side effects outside setState updaters.
  const stateRef = React.useRef(state);
  stateRef.current = state;

  const [logs, setLogs] = React.useState<string[]>([]);

  const addLog = React.useCallback((msg: string) => {
    if (!showLog) return;
    const stamp = new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(new Date());
    setLogs(prev => [...prev.slice(-99), `[${stamp}] ${msg}`]);
  }, [showLog, locale]);

  React.useEffect(() => {
    if (!targetDiagnostic) return;
    addLog(targetDiagnostic);
  }, [targetDiagnostic, addLog]);

  // Mirror persisted / cross-page synced Power BI filter without re-applying it.
  const prevSyncedKeyRef = React.useRef<string | undefined>(syncedRange?.key);
  React.useEffect(() => {
    const nextKey = syncedRange?.key;
    if (nextKey === prevSyncedKeyRef.current) return;
    prevSyncedKeyRef.current = nextKey;

    const current = stateRef.current;
    if (!syncedRange) {
      if (!current.from && !current.to) return;
      addLog("Filtro sincronizado limpiado: todo el período");
      setState(prev => ({
        ...prev,
        mode: "range",
        from: undefined,
        to: undefined,
        presetId: undefined,
        navMonth: undefined
      }));
      return;
    }

    if (
      current.from?.getTime() === syncedRange.from.getTime() &&
      current.to?.getTime() === syncedRange.to.getTime()
    ) {
      return;
    }

    const inferred = inferGranularity(syncedRange.from, syncedRange.to);
    addLog(`Filtro sincronizado: ${formatDateRangeLabel(syncedRange.from, syncedRange.to, locale)}`);
    setState(prev => ({
      ...prev,
      mode: inferred ? "navigation" : "range",
      granularity: inferred || prev.granularity || "M",
      from: syncedRange.from,
      to: syncedRange.to,
      presetId: undefined,
      navMonth: syncedRange.from
    }));
  }, [syncedRange, locale, addLog]);

  const commitRange = React.useCallback((next: FilterState, logMessage: string) => {
    setState(next);
    if (next.from && next.to && target) {
      applyDateBetween({ host, target }, next.from, next.to);
      addLog(logMessage);
    }
  }, [host, target, addLog]);

  const setDateRange = React.useCallback((from?: Date, to?: Date) => {
    const valid = ensureValidDateRange(from, to);
    if (valid.wasSwapped) {
      addLog("Fechas invertidas ajustadas automáticamente");
    }

    if (!valid.from && !valid.to) {
      if (target) {
        clearDateFilter({ host, target });
        addLog("Filtro limpiado");
      }
      setState(prev => ({
        ...prev,
        mode: "range",
        from: undefined,
        to: undefined,
        presetId: undefined,
        navMonth: undefined
      }));
      return;
    }

    const clamped = valid.from && valid.to
      ? clampRangeToLimits({ from: valid.from, to: valid.to }, minDate, maxDate)
      : { from: valid.from, to: valid.to };

    const inferred = inferGranularity(clamped.from, clamped.to);
    const next: FilterState = {
      ...stateRef.current,
      mode: inferred ? "navigation" : "range",
      granularity: inferred || stateRef.current.granularity,
      from: clamped.from,
      to: clamped.to,
      presetId: undefined,
      navMonth: clamped.from || clamped.to
    };

    if (clamped.from && clamped.to) {
      commitRange(next, `Rango manual: ${formatDateRangeLabel(clamped.from, clamped.to, locale)}`);
    } else {
      setState(next);
    }
  }, [host, target, minDate, maxDate, locale, addLog, commitRange]);

  const applyPreset = React.useCallback((presetId: PresetId, overrideGranularity?: CalendarGranularity) => {
    const currentGranularity = overrideGranularity || stateRef.current.granularity || "M";
    const range = clampRangeToLimits(getRange(presetId, currentGranularity), minDate, maxDate);
    const label = presetId === "thisPeriod" ? "CP" : "PP";

    commitRange(
      {
        granularity: currentGranularity,
        mode: "preset",
        from: range.from,
        to: range.to,
        presetId,
        navMonth: range.from
      },
      `Preset ${label} (${currentGranularity}): ${formatDateRangeLabel(range.from, range.to, locale)}`
    );
  }, [minDate, maxDate, locale, commitRange]);

  // Apply configured initial preset once when no persisted filter exists.
  const hasAppliedDefaultRef = React.useRef(false);
  React.useEffect(() => {
    if (hasAppliedDefaultRef.current || !target) return;
    hasAppliedDefaultRef.current = true;
    if (syncedRange) return;
    if (defaultPresetId !== "thisPeriod" && defaultPresetId !== "prevPeriod") return;
    applyPreset(defaultPresetId, asGranularity(defaultGranularity));
  }, [target, syncedRange, defaultPresetId, defaultGranularity, applyPreset]);

  const clearFilter = React.useCallback(() => {
    if (target) {
      clearDateFilter({ host, target });
      addLog("Filtro limpiado: todo el período");
    }
    setState(prev => ({
      ...prev,
      mode: "range",
      from: undefined,
      to: undefined,
      presetId: undefined,
      navMonth: undefined
    }));
  }, [host, target, addLog]);

  const setGranularityMode = React.useCallback((granularity: CalendarGranularity) => {
    const prev = stateRef.current;
    const isPreset = prev.presetId === "thisPeriod" || prev.presetId === "prevPeriod";
    const rawRange = isPreset
      ? getRange(prev.presetId!, granularity)
      : getCalendarPeriodRange(getAnchorDateTowardToday(prev.from, prev.to), granularity);
    const { from, to } = clampRangeToLimits(rawRange, minDate, maxDate);

    commitRange(
      {
        granularity,
        mode: isPreset ? "preset" : "navigation",
        from,
        to,
        presetId: isPreset ? prev.presetId : undefined,
        navMonth: from
      },
      `Granularidad ${granularity}: ${formatDateRangeLabel(from, to, locale)}`
    );
  }, [minDate, maxDate, locale, commitRange]);

  const navigateStep = React.useCallback((
    step: "period" | "year",
    direction: 1 | -1,
    overrideGranularity?: CalendarGranularity
  ) => {
    const prev = stateRef.current;
    const granularity = overrideGranularity || prev.granularity || "M";
    const refDate = prev.from || prev.navMonth || new Date();
    const candidate = getAdjacentRange(step, direction, refDate, granularity);

    if (isRangeOutOfBounds(candidate, minDate, maxDate)) {
      addLog("Límite de fecha alcanzado");
      return;
    }

    const { from, to } = clampRangeToLimits(candidate, minDate, maxDate);
    commitRange(
      {
        granularity,
        mode: "navigation",
        from,
        to,
        presetId: undefined,
        navMonth: from
      },
      `Período (${granularity}): ${formatDateRangeLabel(from, to, locale)}`
    );
  }, [minDate, maxDate, locale, addLog, commitRange]);

  const navigatePeriod = React.useCallback(
    (direction: 1 | -1, overrideGranularity?: CalendarGranularity) =>
      navigateStep("period", direction, overrideGranularity),
    [navigateStep]
  );

  const navigateYear = React.useCallback(
    (direction: 1 | -1, overrideGranularity?: CalendarGranularity) =>
      navigateStep("year", direction, overrideGranularity),
    [navigateStep]
  );

  const applyPeriodResultFromDialog = React.useCallback((result: PeriodPickerResult) => {
    const granularity = result.granularity || stateRef.current.granularity || "M";

    if (result.cleared) {
      clearFilter();
      return;
    }

    let rawRange: { from: Date; to: Date } | undefined;
    if (granularity === "Y" && result.selectedYear !== undefined) {
      rawRange = getCalendarPeriodRange(new Date(result.selectedYear, 0, 1), "Y");
    } else if ((granularity === "H" || granularity === "Q") && result.selectedPeriodStart) {
      const start = parseISODateInput(result.selectedPeriodStart);
      if (start) rawRange = getCalendarPeriodRange(start, granularity);
    } else if (granularity === "D" && result.selectedDate) {
      const day = parseISODateInput(result.selectedDate);
      if (day) rawRange = getCalendarPeriodRange(day, "D");
    } else if (granularity === "M" && result.selectedMonth) {
      const [y, m] = result.selectedMonth.split("-").map(Number);
      if (y && m) rawRange = getCalendarPeriodRange(new Date(y, m - 1, 1), "M");
    }

    if (!rawRange) {
      clearFilter();
      return;
    }

    const { from, to } = clampRangeToLimits(rawRange, minDate, maxDate);
    commitRange(
      {
        granularity,
        mode: "navigation",
        from,
        to,
        presetId: undefined,
        navMonth: from
      },
      `Seleccionado (${granularity}): ${formatDateRangeLabel(from, to, locale)}`
    );
  }, [clearFilter, minDate, maxDate, locale, commitRange]);

  return {
    state,
    logs,
    setDateRange,
    applyPreset,
    clearFilter,
    navigatePeriod,
    navigateYear,
    setGranularityMode,
    applyPeriodResultFromDialog
  };
};
