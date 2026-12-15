import * as React from "react";
import { isSameDay, toStartOfDay, toEndOfDay } from "../core/presets";

export interface DayPickerGridProps {
  selectedDate?: Date;
  onSelectDate: (date: Date) => void;
  initialDate?: Date;
  minDate?: Date;
  maxDate?: Date;
  locale?: string;
}

const WEEK_HEADERS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

export const DayPickerGrid: React.FC<DayPickerGridProps> = ({
  selectedDate,
  onSelectDate,
  initialDate,
  minDate,
  maxDate,
  locale = "es-CL"
}) => {
  const today = React.useMemo(() => toStartOfDay(new Date()), []);
  const [viewDate, setViewDate] = React.useState<Date>(selectedDate || initialDate || today);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  // Monday-first offset: Mon=0 .. Sun=6
  const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const days: { date: Date; isCurrentMonth: boolean }[] = [];
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    days.push({ date: new Date(year, month - 1, daysInPrevMonth - i), isCurrentMonth: false });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({ date: new Date(year, month, i), isCurrentMonth: true });
  }
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
  }

  const prevMonthEnd = toEndOfDay(new Date(year, month, 0));
  const nextMonthStart = toStartOfDay(new Date(year, month + 1, 1));
  const prevDisabled = Boolean(minDate && prevMonthEnd < minDate);
  const nextDisabled = Boolean(maxDate && nextMonthStart > maxDate);
  const todayDisabled = Boolean((minDate && toEndOfDay(today) < minDate) || (maxDate && today > maxDate));

  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(viewDate);

  const handleJumpToday = () => {
    setViewDate(today);
    onSelectDate(today);
  };

  return (
    <div>
      <div className="dx-nav-bar">
        <button
          type="button"
          className="dx-nav-icon-btn"
          onClick={() => setViewDate(new Date(year, month - 1, 1))}
          disabled={prevDisabled}
          aria-label="Mes anterior"
        >
          ‹
        </button>

        <span className="dx-nav-bar__label">{monthLabel}</span>

        <div className="dx-nav-bar__actions">
          {!todayDisabled && (
            <button
              type="button"
              className="dx-today-btn"
              onClick={handleJumpToday}
              title="Seleccionar hoy"
            >
              Hoy
            </button>
          )}
          <button
            type="button"
            className="dx-nav-icon-btn"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            disabled={nextDisabled}
            aria-label="Mes siguiente"
          >
            ›
          </button>
        </div>
      </div>

      <div className="dx-grid-weekdays">
        {WEEK_HEADERS.map(wh => (
          <div key={wh} className="dx-weekday">{wh}</div>
        ))}
      </div>

      <div className="dx-grid-days">
        {days.map(({ date, isCurrentMonth }, idx) => {
          const isSelected = Boolean(selectedDate && isSameDay(date, selectedDate));
          const isToday = isSameDay(date, today);
          const isDisabled = Boolean((minDate && toEndOfDay(date) < minDate) || (maxDate && date > maxDate));
          const cls = [
            "dx-cell",
            "dx-cell--day",
            !isCurrentMonth ? "dx-cell--outside" : "",
            isSelected ? "dx-cell--selected" : "",
            isToday && !isSelected ? "dx-cell--today" : ""
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={idx}
              type="button"
              className={cls}
              onClick={() => onSelectDate(date)}
              disabled={isDisabled}
              aria-pressed={isSelected}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
};
