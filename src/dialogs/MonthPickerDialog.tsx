/// <reference types="powerbi-visuals-api" />
import powerbi from "powerbi-visuals-api";
import DialogConstructorOptions = powerbi.extensibility.visual.DialogConstructorOptions;
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { MonthGrid, buildMonthItems, buildMonthItemsInRange } from "../components/MonthGrid";
import { YearGrid } from "../components/YearGrid";
import { DayPickerGrid } from "../components/DayPickerGrid";
import {
  CalendarGranularity,
  formatCalendarPeriod,
  formatDateShort,
  getCalendarPeriodRange,
  isRangeOutOfBounds,
  parseISODateInput,
  toEndOfDay,
  toISOInput
} from "../core/presets";
import { VisualTheme, themeToCssVars } from "../ui/App";

export interface PeriodPickerResult {
  selectedMonth?: string;
  selectedYear?: number;
  selectedDate?: string;
  selectedPeriodStart?: string;
  granularity?: CalendarGranularity;
  cleared?: boolean;
}

export interface MonthPickerInitialState {
  granularity?: CalendarGranularity;
  selectedMonth?: string;
  currentDate?: string;
  minDate?: string;
  maxDate?: string;
  monthsBack?: number;
  monthsForward?: number;
  locale?: string;
  fontSize?: number;
  fontFamily?: string;
  theme?: VisualTheme;
}

const HALF_YEAR_SUBS = ["Ene–Jun", "Jul–Dic"];
const QUARTER_SUBS = ["Ene–Mar", "Abr–Jun", "Jul–Sep", "Oct–Dic"];

const MonthPickerContent: React.FC<{
  initialState: MonthPickerInitialState;
  onChange: (result: PeriodPickerResult) => void;
}> = ({ initialState, onChange }) => {
  const granularity = initialState.granularity || "M";
  const locale = initialState.locale || "es-CL";

  const parsedCurrent = parseISODateInput(initialState.currentDate);
  const anchorDate = parsedCurrent || new Date();
  const minDateObj = parseISODateInput(initialState.minDate);
  const parsedMax = parseISODateInput(initialState.maxDate);
  const maxDateObj = parsedMax ? toEndOfDay(parsedMax) : undefined;

  const [selectedYear, setSelectedYear] = React.useState<number | undefined>(
    granularity === "Y" && parsedCurrent ? parsedCurrent.getFullYear() : undefined
  );
  const [selectedMonth, setSelectedMonth] = React.useState<string | undefined>(
    granularity === "M" ? initialState.selectedMonth : undefined
  );
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(
    granularity === "D" ? parsedCurrent : undefined
  );
  const [periodYear, setPeriodYear] = React.useState<number>(anchorDate.getFullYear());
  const [selectedPeriodStart, setSelectedPeriodStart] = React.useState<string | undefined>(() => {
    if ((granularity === "H" || granularity === "Q") && parsedCurrent) {
      return toISOInput(getCalendarPeriodRange(parsedCurrent, granularity).from);
    }
    return undefined;
  });

  const years = React.useMemo(() => {
    const currentYear = new Date().getFullYear();
    const startYear = minDateObj
      ? minDateObj.getFullYear()
      : currentYear - Math.floor((initialState.monthsBack ?? 36) / 12);
    const endYear = maxDateObj
      ? maxDateObj.getFullYear()
      : currentYear + Math.ceil((initialState.monthsForward ?? 6) / 12);
    const list: number[] = [];
    for (let y = endYear; y >= startYear; y--) list.push(y);
    return list;
  }, [initialState.monthsBack, initialState.monthsForward, minDateObj, maxDateObj]);

  const months = React.useMemo(() => {
    if (minDateObj || maxDateObj) {
      const now = new Date();
      const fallbackStart = new Date(now.getFullYear(), now.getMonth() - (initialState.monthsBack ?? 36), 1);
      const fallbackEnd = new Date(now.getFullYear(), now.getMonth() + (initialState.monthsForward ?? 6), 1);
      return buildMonthItemsInRange(minDateObj || fallbackStart, maxDateObj || fallbackEnd, locale);
    }
    return buildMonthItems(initialState.monthsBack ?? 36, initialState.monthsForward ?? 6, locale);
  }, [initialState.monthsBack, initialState.monthsForward, minDateObj, maxDateObj, locale]);

  const handleSelectYear = (year: number) => {
    setSelectedYear(year);
    onChange({ selectedYear: year, granularity: "Y" });
  };

  const handleSelectMonth = (value: string) => {
    setSelectedMonth(value);
    onChange({ selectedMonth: value, granularity: "M" });
  };

  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
    onChange({ selectedDate: toISOInput(date), granularity: "D" });
  };

  const handleSelectPeriod = (monthIndex: number) => {
    const start = new Date(periodYear, monthIndex, 1);
    const value = toISOInput(start);
    setSelectedPeriodStart(value);
    onChange({ selectedPeriodStart: value, granularity });
  };

  const handleClear = () => {
    setSelectedYear(undefined);
    setSelectedMonth(undefined);
    setSelectedDate(undefined);
    setSelectedPeriodStart(undefined);
    onChange({ cleared: true, granularity });
  };

  const hasSelection = Boolean(selectedYear !== undefined || selectedMonth || selectedDate || selectedPeriodStart);

  const getHeaderLabel = (): string => {
    if (granularity === "Y") {
      return selectedYear !== undefined ? `Año ${selectedYear}` : "Elige un año";
    }
    if (granularity === "D") {
      return selectedDate ? formatDateShort(selectedDate, locale) : "Elige un día";
    }
    if (granularity === "H" || granularity === "Q") {
      if (selectedPeriodStart) {
        const d = parseISODateInput(selectedPeriodStart);
        if (d) {
          const idx = granularity === "H" ? (d.getMonth() < 6 ? 0 : 1) : Math.floor(d.getMonth() / 3);
          const sub = granularity === "H" ? HALF_YEAR_SUBS[idx] : QUARTER_SUBS[idx];
          return `${formatCalendarPeriod(d, granularity, locale)} · ${sub}`;
        }
      }
      return granularity === "H" ? "Elige un semestre" : "Elige un trimestre";
    }
    if (selectedMonth) {
      const [y, m] = selectedMonth.split("-").map(Number);
      if (y && m) {
        return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
      }
    }
    return "Elige un mes";
  };

  const fallbackTheme: VisualTheme = {
    isHighContrast: false,
    accent: "#2563EB",
    accentFg: "#FFFFFF",
    accentSoft: "rgba(37, 99, 235, 0.10)",
    accentBorder: "rgba(37, 99, 235, 0.30)",
    fg: "#252423",
    fgMuted: "#605E5C",
    surface: "#FFFFFF",
    surfaceSubtle: "#F3F2F1",
    border: "#D2D0CE",
    borderSubtle: "#E1DFDD"
  };
  const resolvedTheme = initialState.theme || fallbackTheme;
  const baseFontSize = initialState.fontSize && initialState.fontSize > 0 ? initialState.fontSize : 12;
  const dialogTheme = themeToCssVars(resolvedTheme, baseFontSize, initialState.fontFamily);

  const prevYearDisabled = Boolean(minDateObj && periodYear - 1 < minDateObj.getFullYear());
  const nextYearDisabled = Boolean(maxDateObj && periodYear + 1 > maxDateObj.getFullYear());

  return (
    <div className={`dx-dialog${resolvedTheme.isHighContrast ? " dx-hc" : ""}`} style={dialogTheme}>
      <div className="dx-dialog__header">
        <span className="dx-dialog__title">{getHeaderLabel()}</span>
        {hasSelection && (
          <button type="button" className="dx-dialog__clear" onClick={handleClear}>
            Limpiar
          </button>
        )}
      </div>

      <div className="dx-dialog__body">
        {granularity === "Y" && (
          <YearGrid
            years={years}
            selectedYear={selectedYear}
            onSelectYear={handleSelectYear}
            currentYear={new Date().getFullYear()}
            minDate={minDateObj}
            maxDate={maxDateObj}
          />
        )}

        {granularity === "M" && (
          <MonthGrid
            months={months}
            selected={selectedMonth}
            onSelect={handleSelectMonth}
            minDate={minDateObj}
            maxDate={maxDateObj}
          />
        )}

        {granularity === "D" && (
          <DayPickerGrid
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            initialDate={anchorDate}
            minDate={minDateObj}
            maxDate={maxDateObj}
            locale={locale}
          />
        )}

        {(granularity === "H" || granularity === "Q") && (
          <div>
            <div className="dx-nav-bar">
              <button
                type="button"
                className="dx-nav-icon-btn"
                onClick={() => setPeriodYear(y => y - 1)}
                disabled={prevYearDisabled}
                aria-label="Año anterior"
              >
                ‹
              </button>
              <span className="dx-nav-bar__label">{periodYear}</span>
              <button
                type="button"
                className="dx-nav-icon-btn"
                onClick={() => setPeriodYear(y => y + 1)}
                disabled={nextYearDisabled}
                aria-label="Año siguiente"
              >
                ›
              </button>
            </div>

            <div className="dx-grid-periods">
              {Array.from({ length: granularity === "H" ? 2 : 4 }, (_, index) => {
                const startMonth = index * (granularity === "H" ? 6 : 3);
                const start = new Date(periodYear, startMonth, 1);
                const range = getCalendarPeriodRange(start, granularity);
                const disabled = isRangeOutOfBounds(range, minDateObj, maxDateObj);
                const selected = selectedPeriodStart === toISOInput(start);
                const code = `${granularity}${index + 1} ${periodYear}`;
                const sub = granularity === "H" ? HALF_YEAR_SUBS[index] : QUARTER_SUBS[index];

                return (
                  <button
                    key={code}
                    type="button"
                    className={`dx-cell${selected ? " dx-cell--selected" : ""}`}
                    disabled={disabled}
                    onClick={() => handleSelectPeriod(startMonth)}
                    aria-pressed={selected}
                  >
                    <span>{code}</span>
                    <span className="dx-cell__sub">{sub}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export class MonthPickerDialog {
  static id = "MonthPickerDialog";
  private root: Root;

  constructor(options: DialogConstructorOptions, initialState: object) {
    const host = options.host;
    const state = (initialState || {}) as MonthPickerInitialState;
    const granularity = state.granularity || "M";
    const parsedCurrent = parseISODateInput(state.currentDate);

    const initialResult: PeriodPickerResult = { granularity };
    if (granularity === "Y" && parsedCurrent) {
      initialResult.selectedYear = parsedCurrent.getFullYear();
    } else if (granularity === "D" && parsedCurrent) {
      initialResult.selectedDate = toISOInput(parsedCurrent);
    } else if ((granularity === "H" || granularity === "Q") && parsedCurrent) {
      initialResult.selectedPeriodStart = toISOInput(getCalendarPeriodRange(parsedCurrent, granularity).from);
    } else if (granularity === "M" && state.selectedMonth) {
      initialResult.selectedMonth = state.selectedMonth;
    } else {
      initialResult.cleared = true;
    }

    host.setResult(initialResult);

    this.root = createRoot(options.element);
    this.root.render(
      React.createElement(MonthPickerContent, {
        initialState: state,
        onChange: (result: PeriodPickerResult) => host.setResult(result)
      })
    );
  }
}

// Required Power BI dialog registration
(globalThis as any).dialogRegistry = (globalThis as any).dialogRegistry || {};
(globalThis as any).dialogRegistry[MonthPickerDialog.id] = MonthPickerDialog;
