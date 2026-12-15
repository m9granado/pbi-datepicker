import * as React from "react";
import powerbi from "powerbi-visuals-api";
import {
  CalendarGranularity,
  PresetId,
  clampRangeToLimits,
  formatCalendarPeriod,
  formatDateRangeCompact,
  getAdjacentRange,
  getRange,
  inferGranularity,
  isRangeMatch,
  isRangeOutOfBounds,
  toISOInput
} from "../core/presets";
import { GranularitySelector } from "./GranularitySelector";
import { MonthPickerDialog, PeriodPickerResult } from "../dialogs/MonthPickerDialog";
import { VisualTheme } from "../ui/App";

export interface MonthSelectorProps {
  host: powerbi.extensibility.visual.IVisualHost;
  navMonth?: Date;
  from?: Date;
  to?: Date;
  minDate?: Date;
  maxDate?: Date;
  locale: string;
  fontSize: number;
  fontFamily?: string;
  theme: VisualTheme;
  disabled?: boolean;
  granularity: CalendarGranularity;
  showGranularityYear?: boolean;
  showGranularityHalfYear?: boolean;
  showGranularityQuarter?: boolean;
  showGranularityMonth?: boolean;
  showGranularityDay?: boolean;
  activePresetId?: PresetId;
  showThisPeriod?: boolean;
  showPrevPeriod?: boolean;
  showInlineClear?: boolean;
  onPresetClick: (presetId: PresetId) => void;
  onGranularityChange: (mode: CalendarGranularity) => void;
  onNavigatePeriod: (direction: 1 | -1) => void;
  onNavigateYear: (direction: 1 | -1) => void;
  onClear: () => void;
  onPeriodResultSelected: (result: PeriodPickerResult) => void;
}

const ChevronLeft = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7.5 2.5L4 6L7.5 9.5" />
  </svg>
);

const ChevronRight = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 2.5L8 6L4.5 9.5" />
  </svg>
);

const DoubleChevronLeft = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.5 2.5L6 6L9.5 9.5" />
    <path d="M5.5 2.5L2 6L5.5 9.5" />
  </svg>
);

const DoubleChevronRight = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 2.5L6 6L2.5 9.5" />
    <path d="M6.5 2.5L10 6L6.5 9.5" />
  </svg>
);

const CalendarMiniIcon = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="3" width="12" height="11" rx="2" />
    <path d="M5 1.5V4M11 1.5V4M2 6.5H14" />
  </svg>
);

const STEP_LABELS: Record<CalendarGranularity, { prev: string; next: string; jumpPrev: string; jumpNext: string }> = {
  Y: { prev: "Año anterior", next: "Año siguiente", jumpPrev: "5 años atrás", jumpNext: "5 años adelante" },
  H: { prev: "Semestre anterior", next: "Semestre siguiente", jumpPrev: "Año anterior", jumpNext: "Año siguiente" },
  Q: { prev: "Trimestre anterior", next: "Trimestre siguiente", jumpPrev: "Año anterior", jumpNext: "Año siguiente" },
  M: { prev: "Mes anterior", next: "Mes siguiente", jumpPrev: "Año anterior", jumpNext: "Año siguiente" },
  D: { prev: "Día anterior", next: "Día siguiente", jumpPrev: "Mes anterior", jumpNext: "Mes siguiente" }
};

const DIALOG_TITLES: Record<CalendarGranularity, string> = {
  Y: "Seleccionar año",
  H: "Seleccionar semestre",
  Q: "Seleccionar trimestre",
  M: "Seleccionar mes",
  D: "Seleccionar día"
};

export const MonthSelector: React.FC<MonthSelectorProps> = React.memo(({
  host,
  navMonth,
  from,
  to,
  minDate,
  maxDate,
  locale,
  fontSize,
  fontFamily,
  theme,
  disabled = false,
  granularity,
  showGranularityYear = true,
  showGranularityHalfYear = true,
  showGranularityQuarter = true,
  showGranularityMonth = true,
  showGranularityDay = true,
  activePresetId,
  showThisPeriod = true,
  showPrevPeriod = true,
  showInlineClear = false,
  onPresetClick,
  onGranularityChange,
  onNavigatePeriod,
  onNavigateYear,
  onClear,
  onPeriodResultSelected
}) => {
  const dialogSupported = host.hostCapabilities?.allowModalDialog !== false;
  const hasFilter = Boolean(from || to);

  const thisRaw = getRange("thisPeriod", granularity);
  const prevRaw = getRange("prevPeriod", granularity);
  const thisClamped = clampRangeToLimits(thisRaw, minDate, maxDate);
  const prevClamped = clampRangeToLimits(prevRaw, minDate, maxDate);

  const isThisPeriodActive =
    hasFilter &&
    (activePresetId === "thisPeriod" || isRangeMatch(from, to, thisClamped.from, thisClamped.to));
  const isPrevPeriodActive =
    hasFilter &&
    (activePresetId === "prevPeriod" || isRangeMatch(from, to, prevClamped.from, prevClamped.to));

  const isThisDisabled = disabled || isRangeOutOfBounds(thisRaw, minDate, maxDate);
  const isPrevPresetDisabled = disabled || isRangeOutOfBounds(prevRaw, minDate, maxDate);

  const refDate = from || navMonth || new Date();
  const isPrevDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("period", -1, refDate, granularity), minDate, maxDate);
  const isNextDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("period", 1, refDate, granularity), minDate, maxDate);
  const isPrevYearDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("year", -1, refDate, granularity), minDate, maxDate);
  const isNextYearDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("year", 1, refDate, granularity), minDate, maxDate);

  const getDisplayText = (): string => {
    if (!from && !to) return "Sin filtro";
    if (from && to) {
      const matched = inferGranularity(from, to);
      if (matched) return formatCalendarPeriod(from, matched, locale);
      return formatDateRangeCompact(from, to, locale);
    }
    return formatCalendarPeriod((from || to) as Date, granularity, locale);
  };

  const thisTooltip = `Período actual (${formatCalendarPeriod(thisRaw.from, granularity, locale)})`;
  const prevTooltip = `Período anterior (${formatCalendarPeriod(prevRaw.from, granularity, locale)})`;
  const stepLabels = STEP_LABELS[granularity];

  const handleOpenPicker = () => {
    if (disabled || !dialogSupported) return;

    const dialogHeight = granularity === "D" ? 370 : granularity === "M" ? 410 : 300;
    const selectedMonth = from ? `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}` : undefined;

    host.openModalDialog(
      MonthPickerDialog.id,
      {
        title: DIALOG_TITLES[granularity],
        size: { width: 320, height: dialogHeight },
        position: { type: powerbi.VisualDialogPositionType.RelativeToVisual, left: 0, top: 32 },
        actionButtons: [powerbi.DialogAction.OK, powerbi.DialogAction.Cancel]
      },
      {
        granularity,
        selectedMonth,
        currentDate: hasFilter ? toISOInput(from || to) : undefined,
        minDate: minDate ? toISOInput(minDate) : undefined,
        maxDate: maxDate ? toISOInput(maxDate) : undefined,
        monthsBack: 36,
        monthsForward: 6,
        locale,
        fontSize,
        fontFamily,
        theme
      }
    ).then((result: powerbi.extensibility.visual.ModalDialogResult) => {
      if (result.actionId === powerbi.DialogAction.OK && result.resultState) {
        onPeriodResultSelected(result.resultState as PeriodPickerResult);
      }
    }).catch(() => {});
  };

  return (
    <div className="dx-toolbar">
      {(showThisPeriod || showPrevPeriod) && (
        <div className="dx-segmented" role="group" aria-label="Accesos rápidos de período">
          {showThisPeriod && (
            <button
              type="button"
              className={`dx-seg-btn ${isThisPeriodActive ? "dx-seg-btn--active" : "dx-seg-btn--preset"}`}
              onClick={() => onPresetClick("thisPeriod")}
              disabled={isThisDisabled}
              title={thisTooltip}
              aria-label={thisTooltip}
              aria-pressed={isThisPeriodActive}
            >
              CP
            </button>
          )}
          {showPrevPeriod && (
            <button
              type="button"
              className={`dx-seg-btn ${isPrevPeriodActive ? "dx-seg-btn--active" : "dx-seg-btn--preset"}`}
              onClick={() => onPresetClick("prevPeriod")}
              disabled={isPrevPresetDisabled}
              title={prevTooltip}
              aria-label={prevTooltip}
              aria-pressed={isPrevPeriodActive}
            >
              PP
            </button>
          )}
        </div>
      )}

      <GranularitySelector
        activeMode={granularity}
        onModeChange={onGranularityChange}
        disabled={disabled}
        showYear={showGranularityYear}
        showHalfYear={showGranularityHalfYear}
        showQuarter={showGranularityQuarter}
        showMonth={showGranularityMonth}
        showDay={showGranularityDay}
      />

      <div className="dx-stepper" role="group" aria-label="Navegación de período">
        <button
          type="button"
          className="dx-step-btn dx-step-btn--jump"
          onClick={() => onNavigateYear(-1)}
          disabled={isPrevYearDisabled}
          title={stepLabels.jumpPrev}
          aria-label={stepLabels.jumpPrev}
        >
          <DoubleChevronLeft />
        </button>

        <button
          type="button"
          className="dx-step-btn"
          onClick={() => onNavigatePeriod(-1)}
          disabled={isPrevDisabled}
          title={stepLabels.prev}
          aria-label={stepLabels.prev}
        >
          <ChevronLeft />
        </button>

        <button
          type="button"
          className={`dx-period-trigger${!hasFilter ? " dx-period-trigger--empty" : ""}`}
          onClick={handleOpenPicker}
          disabled={disabled || !dialogSupported}
          title={dialogSupported ? "Elegir período en calendario" : "Selector modal no disponible"}
          aria-label={`Período activo: ${getDisplayText()}. Clic para cambiar.`}
        >
          {dialogSupported && (
            <span className="dx-period-icon">
              <CalendarMiniIcon />
            </span>
          )}
          <span>{getDisplayText()}</span>
        </button>

        <button
          type="button"
          className="dx-step-btn"
          onClick={() => onNavigatePeriod(1)}
          disabled={isNextDisabled}
          title={stepLabels.next}
          aria-label={stepLabels.next}
        >
          <ChevronRight />
        </button>

        <button
          type="button"
          className="dx-step-btn dx-step-btn--jump"
          onClick={() => onNavigateYear(1)}
          disabled={isNextYearDisabled}
          title={stepLabels.jumpNext}
          aria-label={stepLabels.jumpNext}
        >
          <DoubleChevronRight />
        </button>
      </div>

      {showInlineClear && (
        <button
          type="button"
          className="dx-inline-clear"
          onClick={onClear}
          disabled={disabled}
          title="Limpiar filtro"
          aria-label="Limpiar filtro activo"
        >
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" />
          </svg>
        </button>
      )}
    </div>
  );
});

MonthSelector.displayName = "MonthSelector";
