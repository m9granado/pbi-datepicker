import * as React from "react";
import powerbi from "powerbi-visuals-api";
import { applyDateBetween, clearDateFilter, applyMultipleDateRanges, ColumnTarget } from "../core/filters";
import { getRange, PresetId, DateRange, getAdjacentRange, isRangeOutOfBounds, clampRangeToLimits, getCalendarPeriodRange, inferGranularity } from "../core/presets";
import { formatDateDMY, ensureValidDateRange } from "../utils/dateHelpers";

import { GranularityMode } from "../components/GranularitySelector";
import { PeriodPickerResult } from "../dialogs/MonthPickerDialog";

export type FilterMode = "range" | "preset" | "navigation" | "multimonth";

export interface FilterState {
  mode: FilterMode;
  from?: Date;
  to?: Date;
  presetId?: PresetId;
  navMonth?: Date;
  granularity?: GranularityMode;
  selectedMonths?: string[];
}

export interface UseDateFilterProps {
  host: powerbi.extensibility.visual.IVisualHost;
  target: ColumnTarget | undefined;
  minDate?: Date;
  maxDate?: Date;
  showLog?: boolean;
  targetDiagnostic?: string;
  syncedRange?: { from: Date; to: Date; key: string };
  defaultPresetId?: string;
  defaultGranularity?: string;
}

export interface UseDateFilterReturn {
  state: FilterState;
  logs: string[];

  // Actions
  setDateRange: (from?: Date, to?: Date) => void;
  applyPreset: (presetId: PresetId, overrideGranularity?: GranularityMode) => void;
  clearFilter: () => void;
  navigateMonth: (direction: 1 | -1) => void;
  navigatePeriod: (direction: 1 | -1, overrideGranularity?: GranularityMode) => void;
  navigateYear: (direction: 1 | -1, overrideGranularity?: GranularityMode) => void;
  setGranularityMode: (mode: GranularityMode) => void;
  applyMonthsFromDialog: (months: string[]) => void;
  applyPeriodResultFromDialog: (result: PeriodPickerResult) => void;

  // Helpers
  addLog: (msg: string) => void;
}

export const useDateFilter = (props: UseDateFilterProps): UseDateFilterReturn => {
  const { host, target, minDate, maxDate, showLog, targetDiagnostic, syncedRange, defaultPresetId, defaultGranularity } = props;

  const [state, setState] = React.useState<FilterState>(() => {
    const initialGranularity = (defaultGranularity as GranularityMode) || (syncedRange ? inferGranularity(syncedRange.from, syncedRange.to) : undefined) || "M";
    if (syncedRange) {
      const inferred = inferGranularity(syncedRange.from, syncedRange.to);
      return {
        mode: inferred ? "navigation" : "range",
        from: syncedRange.from,
        to: syncedRange.to,
        granularity: inferred || initialGranularity,
        navMonth: syncedRange.from,
        selectedMonths: []
      };
    }
    return {
      mode: "range",
      granularity: initialGranularity
    };
  });
  const [logs, setLogs] = React.useState<string[]>([]);

  const addLog = React.useCallback((msg: string) => {
    if (!showLog) return;
    const stamp = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(new Date());
    setLogs(prev => [...prev.slice(-99), `[${stamp}] ${msg}`]);
  }, [showLog]);

  React.useEffect(() => {
    if (!targetDiagnostic) return;
    console.warn(`[DateX] ${targetDiagnostic}`);
    addLog(targetDiagnostic);
  }, [targetDiagnostic, addLog]);

  // Power BI provides the persisted filter when the visual is synced on a
  // different report page. Mirror it in the picker UI without applying it again.
  React.useEffect(() => {
    setState(prev => {
      if (!syncedRange) {
        if (!prev.from && !prev.to) return prev;
        addLog("Filtro sincronizado eliminado: Todo el período");
        return { ...prev, mode: "range", from: undefined, to: undefined, presetId: undefined, selectedMonths: [] };
      }
      if (prev.from?.getTime() === syncedRange.from.getTime() && prev.to?.getTime() === syncedRange.to.getTime()) return prev;
      addLog(`Filtro sincronizado recibido: ${formatDateDMY(syncedRange.from)} - ${formatDateDMY(syncedRange.to)}`);

      const inferredGranularity = inferGranularity(syncedRange.from, syncedRange.to);
      const effectiveGranularity = inferredGranularity || prev.granularity || "M";
      const isPeriodMode = Boolean(inferredGranularity);

      return {
        ...prev,
        mode: isPeriodMode ? "navigation" : "range",
        granularity: effectiveGranularity,
        from: syncedRange.from,
        to: syncedRange.to,
        presetId: undefined,
        navMonth: syncedRange.from,
        selectedMonths: []
      };
    });
  }, [syncedRange?.key]);

  const setDateRange = React.useCallback((from?: Date, to?: Date) => {
    const validRange = ensureValidDateRange(from, to);

    if (validRange.wasSwapped) {
      addLog(`🔄 Fechas auto-ajustadas: from > to`);
    }

    const clamped = validRange.from && validRange.to
      ? clampRangeToLimits({ from: validRange.from, to: validRange.to }, minDate, maxDate)
      : { from: validRange.from, to: validRange.to };

    setState(prev => ({
      ...prev,
      mode: 'range',
      from: clamped.from,
      to: clamped.to,
      presetId: undefined
    }));

    if (clamped.from && clamped.to && target) {
      applyDateBetween({ host, target }, clamped.from, clamped.to);
      addLog(`Manual filter: ${formatDateDMY(clamped.from)} - ${formatDateDMY(clamped.to)}`);
    }
  }, [host, target, minDate, maxDate, addLog]);

  const applyPreset = React.useCallback((presetId: PresetId, overrideGranularity?: GranularityMode) => {
    setState(prev => {
      const currentGranularity = overrideGranularity || prev.granularity || "M";
      const range = clampRangeToLimits(getRange(presetId, currentGranularity), minDate, maxDate);

      if (target) {
        applyDateBetween({ host, target }, range.from, range.to);
        addLog(`Preset filter: ${presetId} (${currentGranularity})`);
      }

      return {
        ...prev,
        granularity: currentGranularity,
        mode: "preset",
        from: range.from,
        to: range.to,
        presetId,
        navMonth: range.from,
        selectedMonths: []
      };
    });
  }, [host, target, minDate, maxDate, addLog]);

  // Applies the report author's configured "initial view" preset exactly
  // once per visual instance, and only when the report doesn't already
  // carry a persisted filter (syncedRange) - that restore always wins.
  const hasAppliedDefaultRef = React.useRef(false);
  React.useEffect(() => {
    if (hasAppliedDefaultRef.current) return;
    if (!target) return;
    hasAppliedDefaultRef.current = true;
    if (syncedRange) return;
    if (defaultPresetId !== "thisPeriod" && defaultPresetId !== "prevPeriod") return;
    applyPreset(defaultPresetId, defaultGranularity as GranularityMode | undefined);
  }, [target, syncedRange, defaultPresetId, defaultGranularity, applyPreset]);

  const clearFilter = React.useCallback(() => {
    if (target) {
      clearDateFilter({ host, target });
      addLog("Filter cleared");
    }

    setState(prev => ({
      ...prev,
      mode: "range",
      from: undefined,
      to: undefined,
      presetId: undefined,
      navMonth: undefined,
      selectedMonths: []
    }));
  }, [host, target, addLog]);

  const navigateMonth = React.useCallback((direction: 1 | -1) => {
    const currentNavMonth = state.navMonth || new Date();
    const newMonth = new Date(
      currentNavMonth.getFullYear(),
      currentNavMonth.getMonth() + direction,
      1
    );
    const lastDay = new Date(newMonth.getFullYear(), newMonth.getMonth() + 1, 0).getDate();
    const from = new Date(newMonth.getFullYear(), newMonth.getMonth(), 1);
    const to = new Date(newMonth.getFullYear(), newMonth.getMonth(), lastDay, 23, 59, 59, 999);

    if (target) {
      applyDateBetween({ host, target }, from, to);
      const monthName = new Intl.DateTimeFormat('es-CL', {
        month: 'long',
        year: 'numeric'
      }).format(newMonth);
      addLog(`📅 Navegando a: ${monthName}`);
    }

    setState(prev => ({
      ...prev,
      mode: "navigation",
      from,
      to,
      presetId: undefined,
      navMonth: newMonth
    }));
  }, [host, target, state.navMonth, addLog]);

  const setGranularityMode = React.useCallback((mode: GranularityMode) => {
    setState(prev => {
      let from: Date;
      let to: Date;
      let activePresetId = prev.presetId;

      if (activePresetId === "thisPeriod" || activePresetId === "prevPeriod") {
        const range = getRange(activePresetId, mode);
        from = range.from;
        to = range.to;
      } else {
        const refDate = prev.navMonth || prev.from || new Date();
        ({ from, to } = getCalendarPeriodRange(refDate, mode));
        activePresetId = undefined;
      }

      if (target) {
        applyDateBetween({ host, target }, from, to);
        addLog(`🔢 Granularidad cambiada a '${mode}': ${formatDateDMY(from)} - ${formatDateDMY(to)}`);
      }

      return {
        ...prev,
        granularity: mode,
        mode: activePresetId ? "preset" : "navigation",
        from,
        to,
        presetId: activePresetId,
        navMonth: from
      };
    });
  }, [host, target, addLog]);

  const navigatePeriod = React.useCallback((direction: 1 | -1, overrideGranularity?: GranularityMode) => {
    setState(prev => {
      const granularity = overrideGranularity || prev.granularity || "M";
      const refDate = prev.from || prev.navMonth || new Date();
      const candidate = getAdjacentRange("period", direction, refDate, granularity);

      if (isRangeOutOfBounds(candidate, minDate, maxDate)) {
        const boundary = direction === -1 ? minDate : maxDate;
        if (boundary) {
          addLog(`⛔ Límite alcanzado: sin datos ${direction === -1 ? 'antes de' : 'después de'} ${formatDateDMY(boundary)}`);
        }
        return prev;
      }
      const { from, to } = clampRangeToLimits(candidate, minDate, maxDate);

      if (target) {
        applyDateBetween({ host, target }, from, to);
        addLog(`📅 Navegando período (${granularity}): ${formatDateDMY(from)} - ${formatDateDMY(to)}`);
      }

      return {
        ...prev,
        granularity,
        mode: "navigation",
        from,
        to,
        presetId: undefined,
        navMonth: from
      };
    });
  }, [host, target, minDate, maxDate, addLog]);

  const navigateYear = React.useCallback((direction: 1 | -1, overrideGranularity?: GranularityMode) => {
    setState(prev => {
      const granularity = overrideGranularity || prev.granularity || "M";
      const refDate = prev.from || prev.navMonth || new Date();
      const candidate = getAdjacentRange("year", direction, refDate, granularity);

      if (isRangeOutOfBounds(candidate, minDate, maxDate)) {
        const boundary = direction === -1 ? minDate : maxDate;
        if (boundary) {
          addLog(`⛔ Límite alcanzado: sin datos ${direction === -1 ? 'antes de' : 'después de'} ${formatDateDMY(boundary)}`);
        }
        return prev;
      }
      const { from, to } = clampRangeToLimits(candidate, minDate, maxDate);

      if (target) {
        applyDateBetween({ host, target }, from, to);
        addLog(`📅 Navegando año (${granularity}): ${formatDateDMY(from)} - ${formatDateDMY(to)}`);
      }

      return {
        ...prev,
        granularity,
        mode: "navigation",
        from,
        to,
        presetId: undefined,
        navMonth: from
      };
    });
  }, [host, target, minDate, maxDate, addLog]);

  const applyMonthsFromDialog = React.useCallback((months: string[]) => {
    if (months.length === 0) {
      if (target) {
        clearDateFilter({ host, target });
        addLog("Selección de meses limpiada");
      }
      setState(prev => ({ ...prev, selectedMonths: [], mode: "range" }));
      return;
    }

    if (months.length === 1) {
      const [year, month] = months[0].split('-').map(Number);
      const rawRange = { from: new Date(year, month - 1, 1, 0, 0, 0, 0), to: new Date(year, month, 0, 23, 59, 59, 999) };
      const { from: firstDay, to: lastDay } = clampRangeToLimits(rawRange, minDate, maxDate);
      if (target) {
        applyDateBetween({ host, target }, firstDay, lastDay);
        addLog(`🗓️ Mes seleccionado: ${months[0]}`);
      }
      setState(prev => ({
        ...prev,
        selectedMonths: months,
        mode: "navigation",
        granularity: "M",
        from: firstDay,
        to: lastDay,
        navMonth: firstDay,
        presetId: undefined
      }));
      return;
    }

    const ranges: DateRange[] = months
      .map(monthStr => {
        const [year, month] = monthStr.split('-').map(Number);
        return { from: new Date(year, month - 1, 1), to: new Date(year, month, 0, 23, 59, 59, 999) };
      })
      .filter(range => !isRangeOutOfBounds(range, minDate, maxDate))
      .map(range => clampRangeToLimits(range, minDate, maxDate));

    if (target) {
      applyMultipleDateRanges({ host, target }, ranges);
      addLog(`🗓️ Meses seleccionados: ${ranges.length}`);
    }

    setState(prev => ({ ...prev, selectedMonths: months, mode: "multimonth" }));
  }, [host, target, minDate, maxDate, addLog]);

  const applyPeriodResultFromDialog = React.useCallback((result: PeriodPickerResult) => {
    if ((result.granularity === "H" || result.granularity === "Q") && result.selectedPeriodStart) {
      const periodStart = new Date(result.selectedPeriodStart + "T00:00:00");
      const { from, to } = clampRangeToLimits(getCalendarPeriodRange(periodStart, result.granularity), minDate, maxDate);
      if (target) {
        applyDateBetween({ host, target }, from, to);
        addLog(`Período seleccionado desde modal: ${result.granularity}`);
      }
      setState(prev => ({ ...prev, granularity: result.granularity, mode: "navigation", from, to, presetId: undefined, navMonth: from, selectedMonths: [] }));
    } else if (result.granularity === "Y" && result.selectedYear !== undefined) {
      const year = result.selectedYear;
      const { from, to } = clampRangeToLimits(
        { from: new Date(year, 0, 1, 0, 0, 0, 0), to: new Date(year, 11, 31, 23, 59, 59, 999) },
        minDate,
        maxDate
      );
      if (target) {
        applyDateBetween({ host, target }, from, to);
        addLog(`📅 Año seleccionado desde modal: ${year}`);
      }
      setState(prev => ({
        ...prev,
        granularity: "Y",
        mode: "navigation",
        from,
        to,
        presetId: undefined,
        navMonth: from,
        selectedMonths: []
      }));
    } else if (result.granularity === "D" && result.selectedDate !== undefined) {
      const d = new Date(result.selectedDate + "T00:00:00");
      const { from, to } = clampRangeToLimits(
        { from: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0), to: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999) },
        minDate,
        maxDate
      );
      if (target) {
        applyDateBetween({ host, target }, from, to);
        addLog(`📅 Día seleccionado desde modal: ${formatDateDMY(from)}`);
      }
      setState(prev => ({
        ...prev,
        granularity: "D",
        mode: "navigation",
        from,
        to,
        presetId: undefined,
        navMonth: from,
        selectedMonths: []
      }));
    } else {
      applyMonthsFromDialog(result.selectedMonths || []);
    }
  }, [host, target, minDate, maxDate, addLog, applyMonthsFromDialog]);

  return {
    state,
    logs,
    setDateRange,
    applyPreset,
    clearFilter,
    navigateMonth,
    navigatePeriod,
    navigateYear,
    setGranularityMode,
    applyMonthsFromDialog,
    applyPeriodResultFromDialog,
    addLog
  };
};
