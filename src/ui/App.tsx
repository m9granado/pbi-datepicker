import * as React from "react";
import powerbi from "powerbi-visuals-api";
import { ColumnTarget } from "../core/filters";
import { CalendarGranularity } from "../core/presets";
import { SyncedDateRange } from "../core/sync";
import { useDateFilter } from "../hooks/useDateFilter";
import { DateInputs, MonthSelector, ActivityLog, FilterBadge } from "../components";

export interface VisualTheme {
  isHighContrast: boolean;
  accent: string;
  accentFg: string;
  accentSoft: string;
  accentBorder: string;
  fg: string;
  fgMuted: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  borderSubtle: string;
}

export interface AppProps {
  host: powerbi.extensibility.visual.IVisualHost;
  minDate?: Date;
  maxDate?: Date;
  target: ColumnTarget | undefined;
  targetDiagnostic?: string;
  isAutoDateTimeVariation?: boolean;
  rawColumnName?: string;
  syncedRange?: SyncedDateRange;
  defaultPresetId?: string;
  defaultGranularity?: string;
  locale: string;
  allowInteractions: boolean;
  theme: VisualTheme;
  showLog?: boolean;
  fontSize?: number;
  fontFamily?: string;
  viewportHeight?: number;
  viewportWidth?: number;
  showThisPeriod?: boolean;
  showPrevPeriod?: boolean;
  enableDateInputs?: boolean;
  enableMonthNavigation?: boolean;
  showGranularityYear?: boolean;
  showGranularityHalfYear?: boolean;
  showGranularityQuarter?: boolean;
  showGranularityMonth?: boolean;
  showGranularityDay?: boolean;
  showFilterStatus?: boolean;
}

const resolveGranularity = (
  current: CalendarGranularity | undefined,
  visible: Record<CalendarGranularity, boolean>
): CalendarGranularity => {
  if (current && visible[current]) return current;
  const fallbackOrder: CalendarGranularity[] = ["M", "Y", "H", "Q", "D"];
  return fallbackOrder.find(g => visible[g]) || "M";
};

export function themeToCssVars(
  theme: VisualTheme,
  fontSize: number,
  fontFamily?: string,
  compactControl?: boolean
): React.CSSProperties {
  const controlHeight = compactControl
    ? Math.max(20, Math.round(fontSize * 1.85))
    : Math.max(22, Math.round(fontSize * 2.0));

  return {
    "--dx-accent": theme.accent,
    "--dx-accent-fg": theme.accentFg,
    "--dx-accent-soft": theme.accentSoft,
    "--dx-accent-border": theme.accentBorder,
    "--dx-fg": theme.fg,
    "--dx-fg-muted": theme.fgMuted,
    "--dx-surface": theme.surface,
    "--dx-surface-subtle": theme.surfaceSubtle,
    "--dx-border": theme.border,
    "--dx-border-subtle": theme.borderSubtle,
    "--dx-font": fontFamily || "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif",
    "--dx-font-size": `${fontSize}px`,
    "--dx-control-h": `${controlHeight}px`
  } as React.CSSProperties;
}

export const App: React.FC<AppProps> = (props) => {
  const {
    host,
    target,
    targetDiagnostic,
    isAutoDateTimeVariation,
    rawColumnName,
    syncedRange,
    defaultPresetId,
    defaultGranularity,
    locale,
    allowInteractions,
    theme,
    minDate,
    maxDate,
    showLog,
    fontSize,
    fontFamily,
    viewportHeight = 300,
    viewportWidth = 400,
    enableDateInputs = false,
    enableMonthNavigation = true,
    showGranularityYear = true,
    showGranularityHalfYear = true,
    showGranularityQuarter = true,
    showGranularityMonth = true,
    showGranularityDay = true,
    showFilterStatus = true,
    showThisPeriod = true,
    showPrevPeriod = true
  } = props;

  const {
    state,
    logs,
    setDateRange,
    applyPreset,
    clearFilter,
    navigatePeriod,
    navigateYear,
    setGranularityMode,
    applyPeriodResultFromDialog
  } = useDateFilter({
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
  });

  const effectiveGranularity = resolveGranularity(state.granularity, {
    Y: showGranularityYear,
    H: showGranularityHalfYear,
    Q: showGranularityQuarter,
    M: showGranularityMonth,
    D: showGranularityDay
  });

  const isCompact = viewportHeight <= 56;
  const isNarrow = viewportWidth < 290;
  const baseFontSize = fontSize && fontSize > 0 ? fontSize : 11;
  const effectiveFontSize = isNarrow && baseFontSize > 11 ? 11 : baseFontSize;
  const themeVars = themeToCssVars(theme, effectiveFontSize, fontFamily, isCompact || isNarrow);

  const rootClassName = [
    "dx-root",
    isCompact ? "dx-compact" : "",
    isNarrow ? "dx-narrow" : "",
    theme.isHighContrast ? "dx-hc" : ""
  ]
    .filter(Boolean)
    .join(" ");

  if (isAutoDateTimeVariation) {
    return (
      <div className={`${rootClassName} dx-alert-wrap`} style={themeVars}>
        <div className="dx-alert dx-alert--warning" role="alert">
          <div className="dx-alert__head">Jerarquía automática detectada</div>
          <p className="dx-alert__msg">
            DateX necesita una <strong>columna de fecha directa</strong> para filtrar el informe correctamente.
          </p>
          <ol className="dx-alert__steps">
            <li>En el campo <strong>Date</strong> del visual, haz clic en <strong>▾</strong>.</li>
            <li>Cambia de <em>Jerarquía de fechas</em> a <strong>{rawColumnName || "Date"}</strong>.</li>
            <li>Opcional: marca la tabla calendario como <em>Tabla de fechas</em> → evita jerarquías automáticas.</li>
          </ol>
        </div>
        {showLog && <ActivityLog logs={logs} />}
      </div>
    );
  }

  if (!target) {
    return (
      <div className={`${rootClassName} dx-alert-wrap`} style={themeVars}>
        <div className="dx-alert dx-alert--info" role="status">
          <div className="dx-alert__head">DateX</div>
          <p className="dx-alert__msg">
            {targetDiagnostic || (
              <>Arrastra una columna de fecha (ej. <code>[Date]</code>) al campo <strong>Date</strong> para activar el selector.</>
            )}
          </p>
        </div>
        {showLog && <ActivityLog logs={logs} />}
      </div>
    );
  }

  const isDisabled = !allowInteractions;
  const hasActiveFilter = Boolean(state.from || state.to);

  return (
    <div className={rootClassName} style={themeVars}>
      {enableDateInputs && (
        <DateInputs
          from={state.from}
          to={state.to}
          minDate={minDate}
          maxDate={maxDate}
          disabled={isDisabled}
          onRangeChange={setDateRange}
          onClear={clearFilter}
        />
      )}

      {enableMonthNavigation && (
        <MonthSelector
          host={host}
          navMonth={state.navMonth}
          from={state.from}
          to={state.to}
          minDate={minDate}
          maxDate={maxDate}
          locale={locale}
          fontSize={baseFontSize}
          fontFamily={fontFamily}
          theme={theme}
          granularity={effectiveGranularity}
          showGranularityYear={showGranularityYear}
          showGranularityHalfYear={showGranularityHalfYear}
          showGranularityQuarter={showGranularityQuarter}
          showGranularityMonth={showGranularityMonth}
          showGranularityDay={showGranularityDay}
          activePresetId={state.presetId}
          showThisPeriod={showThisPeriod}
          showPrevPeriod={showPrevPeriod}
          showInlineClear={hasActiveFilter && !showFilterStatus && !enableDateInputs}
          disabled={isDisabled}
          onPresetClick={(presetId) => applyPreset(presetId, effectiveGranularity)}
          onGranularityChange={setGranularityMode}
          onNavigatePeriod={(dir) => navigatePeriod(dir, effectiveGranularity)}
          onNavigateYear={(dir) => navigateYear(dir, effectiveGranularity)}
          onClear={clearFilter}
          onPeriodResultSelected={applyPeriodResultFromDialog}
        />
      )}

      {showFilterStatus && (
        <FilterBadge
          from={state.from}
          to={state.to}
          presetId={state.presetId}
          locale={locale}
          disabled={isDisabled}
          onClear={clearFilter}
        />
      )}

      {showLog && <ActivityLog logs={logs} />}
    </div>
  );
};
