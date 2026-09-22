import * as React from "react";
import powerbi from "powerbi-visuals-api";
import { ColumnTarget } from "../core/filters";
import { useDateFilter } from "../hooks/useDateFilter";
import { PresetId } from "../core/presets";
import {
  DateInputs,
  PresetButtons,
  MonthSelector,
  ActivityLog,
  FilterBadge,
  GranularityMode
} from "../components";
import { getDisplayToDate } from "../utils/dateHelpers";

export interface AppProps {
  host: powerbi.extensibility.visual.IVisualHost;
  minDate?: Date;
  maxDate?: Date;
  target: ColumnTarget | undefined;
  targetDiagnostic?: string;
  isAutoDateTimeVariation?: boolean;
  rawColumnName?: string;
  syncedRange?: { from: Date; to: Date; key: string };
  defaultPresetId?: string;
  defaultGranularity?: string;
  mode: "filter" | "highlight";
  showLog?: boolean;
  fontSize?: number;
  fontFamily?: string;
  viewportHeight?: number;
  viewportWidth?: number;
  showThisPeriod?: boolean;
  showPrevPeriod?: boolean;
  periodContrastColor?: string;
  enableDateInputs?: boolean;
  enableMonthNavigation?: boolean;
  showGranularityYear?: boolean;
  showGranularityHalfYear?: boolean;
  showGranularityQuarter?: boolean;
  showGranularityMonth?: boolean;
  showGranularityDay?: boolean;
  showMonthSelectionBadge?: boolean;
  showFilterStatus?: boolean;
}

// Picks a sensible active granularity when the current one has been hidden
// via the format pane (e.g. user turns off "M" but state still says "M").
// Prefers Month, then Year, then Day, since Month is the most common default.
const resolveGranularity = (
  current: GranularityMode | undefined,
  showYear: boolean,
  showHalfYear: boolean,
  showQuarter: boolean,
  showMonth: boolean,
  showDay: boolean
): GranularityMode => {
  const visible: Record<GranularityMode, boolean> = { Y: showYear, H: showHalfYear, Q: showQuarter, M: showMonth, D: showDay };
  if (current && visible[current]) return current;
  if (showMonth) return "M";
  if (showYear) return "Y";
  if (showHalfYear) return "H";
  if (showQuarter) return "Q";
  if (showDay) return "D";
  return "M";
};

export const App: React.FC<AppProps> = (props) => {
  const {
    target,
    targetDiagnostic,
    isAutoDateTimeVariation,
    rawColumnName,
    syncedRange,
    defaultPresetId,
    defaultGranularity,
    minDate,
    maxDate,
    showLog,
    fontSize, 
    fontFamily,
    enableDateInputs,
    enableMonthNavigation,
    showGranularityYear = true,
    showGranularityHalfYear = true,
    showGranularityQuarter = true,
    showGranularityMonth = true,
    showGranularityDay = true,
    showMonthSelectionBadge,
    showFilterStatus = true,
    showThisPeriod = true,
    showPrevPeriod = true,
    periodContrastColor
  } = props;

  const {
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
    applyPeriodResultFromDialog
  } = useDateFilter({
    host: props.host,
    target,
    minDate,
    maxDate,
    showLog,
    targetDiagnostic,
    syncedRange,
    defaultPresetId,
    defaultGranularity
  });

  // Handle date input changes with auto-swap support
  const handleFromChange = (date?: Date) => {
    setDateRange(date, state.to);
  };

  const handleToChange = (date?: Date) => {
    setDateRange(state.from, date);
  };

  // Get display date for "to" field (handles "today" logic)
  const displayToDate = getDisplayToDate(state.to, state.presetId);

  const effectiveGranularity = resolveGranularity(state.granularity, showGranularityYear, showGranularityHalfYear, showGranularityQuarter, showGranularityMonth, showGranularityDay);

  // Container styles: transparent background so Power BI background shines through
  const containerStyle: React.CSSProperties = {
    fontSize: fontSize && fontSize > 0 ? `${fontSize}px` : '12px',
    fontFamily: fontFamily || 'Segoe UI, sans-serif',
    background: 'transparent',
    color: 'inherit',
    width: '100%',
    boxSizing: 'border-box'
  };

  if (isAutoDateTimeVariation) {
    return (
      <div className="pbi-datepicker card datex-alert-container" style={containerStyle}>
        <div className="datex-alert-card warning">
          <div className="datex-alert-icon">⚠️</div>
          <div className="datex-alert-title">Jerarquía de fecha automática detectada</div>
          <div className="datex-alert-message">
            DateX requiere una <strong>columna de fecha directa</strong> para que el filtrado funcione correctamente en todo el informe.
          </div>
          <div className="datex-alert-steps">
            <div className="datex-alert-steps-title">¿Cómo activarlo en 2 clics?</div>
            <ol>
              <li>En el panel de configuración de este visual (campo <strong>Date</strong>), haz clic en la flecha <strong>▼</strong>.</li>
              <li>Cambia de <strong>"Jerarquía de fechas"</strong> a <strong>"{rawColumnName || 'Date'}"</strong>.</li>
              <li>(Opcional) O haz clic derecho en tu tabla $\rightarrow$ <em>Marcar como tabla de fechas</em>.</li>
            </ol>
          </div>
        </div>
        {showLog && <ActivityLog logs={logs} />}
      </div>
    );
  }

  if (!target) {
    return (
      <div className="pbi-datepicker card datex-alert-container" style={containerStyle}>
        <div className="datex-alert-card info">
          <div className="datex-alert-icon">📅</div>
          <div className="datex-alert-title">DateX Date Picker</div>
          <div className="datex-alert-message">
            {targetDiagnostic || (
              <>Arrastra una columna de fecha directa (ej. <code>[Date]</code> o <code>[Fecha]</code>) al rol <strong>Date</strong> para activar el filtrado.</>
            )}
          </div>
        </div>
        {showLog && <ActivityLog logs={logs} />}
      </div>
    );
  }

  return (
    <div className="pbi-datepicker card" style={containerStyle}>

      {/* Date Range Inputs */}
      {enableDateInputs && (
        <DateInputs
          from={state.from}
          to={displayToDate}
          minDate={minDate}
          maxDate={maxDate}
          onFromChange={handleFromChange}
          onToChange={handleToChange}
          onClear={clearFilter}
        />
      )}

      {/* Month Navigation & Multi-Month Selector with Y/M/D Granularity */}
      {enableMonthNavigation && (
        <MonthSelector
          host={props.host}
          navMonth={state.navMonth}
          from={state.from}
          to={state.to}
          minDate={minDate}
          maxDate={maxDate}
          fontSize={fontSize}
          granularity={effectiveGranularity}
          showGranularityYear={showGranularityYear}
          showGranularityHalfYear={showGranularityHalfYear}
          showGranularityQuarter={showGranularityQuarter}
          showGranularityMonth={showGranularityMonth}
          showGranularityDay={showGranularityDay}
          activePresetId={state.presetId}
          showThisPeriod={showThisPeriod}
          showPrevPeriod={showPrevPeriod}
          periodContrastColor={periodContrastColor}
          onPresetClick={(presetId) => applyPreset(presetId, effectiveGranularity)}
          onGranularityChange={setGranularityMode}
          onNavigatePeriod={(dir) => navigatePeriod(dir, effectiveGranularity)}
          onNavigateYear={(dir) => navigateYear(dir, effectiveGranularity)}
          selectedMonths={state.selectedMonths}
          showSelectionBadge={showMonthSelectionBadge}
          disabled={!target}
          onPrevMonth={() => navigateMonth(-1)}
          onNextMonth={() => navigateMonth(1)}
          onMonthsSelected={applyMonthsFromDialog}
          onPeriodResultSelected={applyPeriodResultFromDialog}
          monthsBack={36}
          monthsForward={6}
        />
      )}

      {showFilterStatus && <FilterBadge
        mode={state.mode}
        from={state.from}
        to={state.to}
        presetLabel={state.presetId === "thisPeriod" ? "Este período" : state.presetId === "prevPeriod" ? "Período anterior" : undefined}
        selectedMonthsCount={state.selectedMonths?.length}
        onClear={clearFilter}
        fontSize={fontSize}
      />}

      {/* Activity Log */}
      {showLog && <ActivityLog logs={logs} />}

    </div>
  );
};
