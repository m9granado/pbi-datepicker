import * as React from "react";
import powerbi from "powerbi-visuals-api";
import { formatMonthYear, isRangeMatch, toISOInput } from "../utils/dateHelpers";
import { GranularitySelector, GranularityMode } from "./GranularitySelector";
import { MonthPickerDialog, PeriodPickerResult } from "../dialogs/MonthPickerDialog";
import { PresetId, getRange, getAdjacentRange, isRangeOutOfBounds, formatCalendarPeriod } from "../core/presets";

export interface MonthSelectorProps {
  host: powerbi.extensibility.visual.IVisualHost;
  navMonth?: Date;
  from?: Date;
  to?: Date;
  minDate?: Date;
  maxDate?: Date;
  fontSize?: number;
  selectedMonths?: string[];
  showSelectionBadge?: boolean;
  disabled?: boolean;
  granularity?: GranularityMode;
  showGranularityYear?: boolean;
  showGranularityHalfYear?: boolean;
  showGranularityQuarter?: boolean;
  showGranularityMonth?: boolean;
  showGranularityDay?: boolean;
  activePresetId?: PresetId;
  showThisPeriod?: boolean;
  showPrevPeriod?: boolean;
  periodContrastColor?: string;
  onPresetClick?: (presetId: PresetId) => void;
  onGranularityChange?: (mode: GranularityMode) => void;
  onNavigatePeriod?: (direction: 1 | -1) => void;
  onNavigateYear?: (direction: 1 | -1) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onMonthsSelected: (months: string[]) => void;
  onPeriodResultSelected?: (result: PeriodPickerResult) => void;
  monthsBack?: number;
  monthsForward?: number;
}

const ChevronLeft: React.FC = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
    <path d="M8 2L4 6L8 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const ChevronRight: React.FC = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
    <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const DoubleChevronLeft: React.FC = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
    <path d="M9 2L5 6L9 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M5 2L1 6L5 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const DoubleChevronRight: React.FC = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
    <path d="M3 2L7 6L3 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M7 2L11 6L7 10" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const styles: { [key: string]: React.CSSProperties } = {
  singleRowContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4em',
    flexWrap: 'wrap',
    width: '100%',
    margin: '0.25em 0'
  },
  quickPeriodContainer: {
    display: 'inline-flex',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: '6px',
    padding: '2px',
    gap: '2px',
    border: '1px solid #E5E5EA',
    userSelect: 'none'
  },
  quickPeriodButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    border: '1px solid transparent',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.15s ease-in-out',
    outline: 'none'
  },
  periodNavigationBlock: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25em',
    flexWrap: 'nowrap',
    whiteSpace: 'nowrap'
  },
  navButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1.8em',
    height: '1.8em',
    border: '1px solid #E0E0E0',
    borderRadius: '4px',
    background: '#F8F8F8',
    color: '#555555',
    cursor: 'pointer',
    transition: 'all 0.15s ease'
  },
  navButtonDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed'
  },
  yearNavButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1.8em',
    height: '1.8em',
    border: '1px solid #E0E0E0',
    borderRadius: '4px',
    background: '#FAFAFA',
    color: '#777777',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    fontSize: '0.85em'
  },
  monthDisplay: {
    padding: '0.3em 0.6em',
    border: '1px solid #E0E0E0',
    borderRadius: '4px',
    background: '#FAFAFA',
    color: '#333333',
    fontFamily: 'inherit',
    fontWeight: 600,
    minWidth: '4.5em',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    position: 'relative' as const,
    userSelect: 'none' as const
  },
  selectionBadge: {
    position: 'absolute' as const,
    top: '-4px',
    right: '-4px',
    backgroundColor: '#007AFF',
    color: 'white',
    fontWeight: 'bold',
    padding: '1px 4px',
    borderRadius: '8px',
    minWidth: '14px'
  },
  dropdownContainer: {
    position: 'relative' as const
  }
};

export const MonthSelector: React.FC<MonthSelectorProps> = React.memo(({
  host,
  navMonth,
  from,
  to,
  minDate,
  maxDate,
  fontSize,
  selectedMonths = [],
  showSelectionBadge = false,
  disabled = false,
  granularity = "M",
  showGranularityYear = true,
  showGranularityHalfYear = true,
  showGranularityQuarter = true,
  showGranularityMonth = true,
  showGranularityDay = true,
  activePresetId,
  showThisPeriod = true,
  showPrevPeriod = true,
  periodContrastColor,
  onPresetClick,
  onGranularityChange,
  onNavigatePeriod,
  onNavigateYear,
  onPrevMonth,
  onNextMonth,
  onMonthsSelected,
  onPeriodResultSelected,
  monthsBack = 36,
  monthsForward = 6
}) => {
  const dialogSupported = host.hostCapabilities?.allowModalDialog !== false;
  const accentColor = periodContrastColor || "#2563EB";

  // Native <button> elements don't reliably inherit font-size from ancestors
  // across hosts (Power BI's own canvas styles can win over CSS em/rem
  // inheritance on form controls) - compute explicit px from the configured
  // base size instead of relying on the cascade.
  const baseFontSize = fontSize && fontSize > 0 ? fontSize : 12;
  const quickPeriodButtonSizeStyle: React.CSSProperties = {
    height: `${Math.round(baseFontSize * 1.6)}px`,
    padding: `0 ${Math.round(baseFontSize * 0.5)}px`,
    fontFamily: 'inherit',
    fontSize: `${Math.round(baseFontSize * 0.65)}px`
  };
  const monthDisplaySizeStyle: React.CSSProperties = {
    fontSize: `${Math.round(baseFontSize * 0.88)}px`
  };
  const selectionBadgeSizeStyle: React.CSSProperties = {
    fontSize: `${Math.round(baseFontSize * 0.65)}px`
  };

  const currentGranularity = granularity || "M";
  const thisRange = getRange("thisPeriod", currentGranularity);
  const prevRange = getRange("prevPeriod", currentGranularity);

  const activeFrom = from || navMonth;
  const activeTo = to || navMonth;

  const isThisPeriodActive = activePresetId === "thisPeriod" || isRangeMatch(activeFrom, activeTo, thisRange.from, thisRange.to);
  const isPrevPeriodActive = activePresetId === "prevPeriod" || isRangeMatch(activeFrom, activeTo, prevRange.from, prevRange.to);

  const getDisplayText = (): string => {
    if (selectedMonths.length > 1) {
      return `${selectedMonths.length} meses`;
    }
    if (selectedMonths.length === 1) {
      const [year, month] = selectedMonths[0].split('-').map(Number);
      const targetDate = new Date(year, month - 1, 1);
      return formatMonthYear(targetDate, 'es-CL');
    }
    const targetDate = navMonth || new Date();
    return formatCalendarPeriod(targetDate, granularity);
  };

  // Disabled state must mirror the *prospective* range navigation would
  // produce (useDateFilter.navigatePeriod/navigateYear via getAdjacentRange),
  // not the currently active range — otherwise buttons and actual navigation
  // drift apart (button stays clickable past the boundary, or disables too
  // early).
  const refDate = activeFrom || navMonth || new Date();
  const isPrevDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("period", -1, refDate, currentGranularity), minDate, maxDate);
  const isNextDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("period", 1, refDate, currentGranularity), minDate, maxDate);
  const isPrevYearDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("year", -1, refDate, currentGranularity), minDate, maxDate);
  const isNextYearDisabled = disabled || isRangeOutOfBounds(getAdjacentRange("year", 1, refDate, currentGranularity), minDate, maxDate);

  const prevButtonStyle = isPrevDisabled
    ? { ...styles.navButton, ...styles.navButtonDisabled }
    : styles.navButton;

  const handlePrev = () => {
    if (onNavigatePeriod) {
      onNavigatePeriod(-1);
    } else {
      onPrevMonth();
    }
  };

  const handleNext = () => {
    if (onNavigatePeriod) {
      onNavigatePeriod(1);
    } else {
      onNextMonth();
    }
  };

  const handlePrevYear = () => {
    if (onNavigateYear) {
      onNavigateYear(-1);
    } else {
      for (let i = 0; i < 12; i++) onPrevMonth();
    }
  };

  const handleNextYear = () => {
    if (onNavigateYear) {
      onNavigateYear(1);
    } else {
      for (let i = 0; i < 12; i++) onNextMonth();
    }
  };

  const handleOpenMonthPicker = () => {
    if (!dialogSupported) return;

    const dialogTitle = granularity === "Y"
      ? "Seleccionar Año"
      : (granularity === "H" ? "Seleccionar Semestre" : (granularity === "Q" ? "Seleccionar Trimestre" : (granularity === "D" ? "Seleccionar Día" : "Seleccionar Mes")));

    const dialogHeight = granularity === "D" ? 380 : (granularity === "Y" || granularity === "H" || granularity === "Q" ? 340 : 420);

    const currentDateStr = (from || navMonth || new Date()).toISOString();

    host.openModalDialog(
      MonthPickerDialog.id,
      {
        title: dialogTitle,
        size: { width: 320, height: dialogHeight },
        position: { type: powerbi.VisualDialogPositionType.RelativeToVisual, left: 0, top: 30 },
        actionButtons: [powerbi.DialogAction.OK, powerbi.DialogAction.Cancel]
      },
      {
        selectedMonths,
        monthsBack,
        monthsForward,
        singleSelect: granularity === "M" || granularity === "Y" || granularity === "D",
        granularity,
        currentDate: currentDateStr,
        minDate: minDate ? toISOInput(minDate) : undefined,
        maxDate: maxDate ? toISOInput(maxDate) : undefined,
        fontSize
      }
    ).then((result: powerbi.extensibility.visual.ModalDialogResult) => {
      if (result.actionId === powerbi.DialogAction.OK) {
        const resultState = result.resultState as PeriodPickerResult | undefined;
        if (onPeriodResultSelected && resultState) {
          onPeriodResultSelected(resultState);
        } else if (resultState?.selectedMonths) {
          onMonthsSelected(resultState.selectedMonths);
        }
      }
    }).catch(() => {
    });
  };

  return (
    <div style={styles.singleRowContainer}>
      {/* CP / PP Quick Period Selector */}
      {(showThisPeriod || showPrevPeriod) && onPresetClick && (
        <div style={styles.quickPeriodContainer} role="group" aria-label="Selección rápida de período">
          {showThisPeriod && (
            <button
              type="button"
              onClick={() => onPresetClick("thisPeriod")}
              style={{
                ...styles.quickPeriodButton,
                ...quickPeriodButtonSizeStyle,
                ...(isThisPeriodActive ? {
                  backgroundColor: accentColor,
                  color: '#FFFFFF',
                  borderColor: accentColor
                } : {
                  backgroundColor: `${accentColor}18`,
                  color: accentColor,
                  borderColor: `${accentColor}40`
                }),
                ...(disabled ? styles.navButtonDisabled : {})
              }}
              disabled={disabled}
              title="Este Período (CP) - según granularidad (Año/Mes/Día)"
              aria-label="Este Período (CP)"
            >
              CP
            </button>
          )}
          {showPrevPeriod && (
            <button
              type="button"
              onClick={() => onPresetClick("prevPeriod")}
              style={{
                ...styles.quickPeriodButton,
                ...quickPeriodButtonSizeStyle,
                ...(isPrevPeriodActive ? {
                  backgroundColor: accentColor,
                  color: '#FFFFFF',
                  borderColor: accentColor
                } : {
                  backgroundColor: `${accentColor}18`,
                  color: accentColor,
                  borderColor: `${accentColor}40`
                }),
                ...(disabled ? styles.navButtonDisabled : {})
              }}
              disabled={disabled}
              title="Período Anterior (PP) - según granularidad (Año/Mes/Día)"
              aria-label="Período Anterior (PP)"
            >
              PP
            </button>
          )}
        </div>
      )}

      {/* Granularity Selector (Y / M / D) */}
      {onGranularityChange && (
        <GranularitySelector
          activeMode={granularity}
          onModeChange={onGranularityChange}
          disabled={disabled}
          showYear={showGranularityYear}
          showHalfYear={showGranularityHalfYear}
          showQuarter={showGranularityQuarter}
          showMonth={showGranularityMonth}
          showDay={showGranularityDay}
          fontSize={fontSize}
        />
      )}

      {/* Unbreakable Period Navigation Block: << < [ Month ] > >> */}
      <div style={styles.periodNavigationBlock}>
        {/* Year navigation - previous year / 5-year step (<<) */}
        <button
          title={granularity === "Y" ? "5 años atrás" : "Año anterior"}
          type="button"
          onClick={handlePrevYear}
          style={isPrevYearDisabled ? { ...styles.yearNavButton, ...styles.navButtonDisabled } : styles.yearNavButton}
          disabled={isPrevYearDisabled}
          aria-label="Ir al año anterior"
        >
          <DoubleChevronLeft />
        </button>

        {/* Period navigation - previous period (<) */}
        <button
          title={`Período anterior (${granularity})`}
          type="button"
          onClick={handlePrev}
          style={prevButtonStyle}
          disabled={isPrevDisabled}
          aria-label="Período anterior"
        >
          <ChevronLeft />
        </button>

        {/* Period display button */}
        <div style={styles.dropdownContainer}>
          <button
            type="button"
            onClick={handleOpenMonthPicker}
            style={{ ...styles.monthDisplay, ...monthDisplaySizeStyle }}
            title={dialogSupported ? "Click para seleccionar período" : "Selección de período no disponible"}
            aria-label="Selector de período"
            disabled={disabled || !dialogSupported}
          >
            {getDisplayText()}
            {showSelectionBadge && selectedMonths.length > 1 && (
              <span style={{ ...styles.selectionBadge, ...selectionBadgeSizeStyle }}>{selectedMonths.length}</span>
            )}
          </button>
        </div>

        {/* Period navigation - next period (>) */}
        <button
          title={`Período siguiente (${granularity})`}
          type="button"
          onClick={handleNext}
          style={isNextDisabled ? { ...styles.navButton, ...styles.navButtonDisabled } : styles.navButton}
          disabled={isNextDisabled}
          aria-label="Período siguiente"
        >
          <ChevronRight />
        </button>

        {/* Year navigation - next year / 5-year step (>>) */}
        <button
          title={granularity === "Y" ? "5 años adelante" : "Año siguiente"}
          type="button"
          onClick={handleNextYear}
          style={isNextYearDisabled ? { ...styles.yearNavButton, ...styles.navButtonDisabled } : styles.yearNavButton}
          disabled={isNextYearDisabled}
          aria-label="Ir al año siguiente"
        >
          <DoubleChevronRight />
        </button>
      </div>
    </div>
  );
});

MonthSelector.displayName = 'MonthSelector';
