import * as React from "react";

export interface MonthGridItem {
  value: string;
  label: string;
  year: number;
  month: number;
}

const formatShortMonth = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: "short" }).format(date).replace(/\.$/, "");

export const buildMonthItems = (
  monthsBack: number,
  monthsForward: number,
  locale: string = "es-CL"
): MonthGridItem[] => {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1);
  const end = new Date(today.getFullYear(), today.getMonth() + monthsForward, 1);
  return buildMonthItemsInRange(start, end, locale);
};

export const buildMonthItemsInRange = (
  start: Date,
  end: Date,
  locale: string = "es-CL"
): MonthGridItem[] => {
  const months: MonthGridItem[] = [];
  let year = start.getFullYear();
  let month = start.getMonth();
  const endYear = end.getFullYear();
  const endMonth = end.getMonth();

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const date = new Date(year, month, 1);
    const value = `${year}-${String(month + 1).padStart(2, "0")}`;
    months.push({ value, label: formatShortMonth(date, locale), year, month });
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
  }

  return months.sort((a, b) => (a.year !== b.year ? b.year - a.year : a.month - b.month));
};

export const getTodayMonthValue = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

export interface MonthGridProps {
  months: MonthGridItem[];
  selected?: string;
  onSelect: (value: string) => void;
  minDate?: Date;
  maxDate?: Date;
}

const isMonthDisabled = (m: MonthGridItem, minDate?: Date, maxDate?: Date): boolean => {
  const firstDay = new Date(m.year, m.month, 1, 0, 0, 0, 0);
  const lastDay = new Date(m.year, m.month + 1, 0, 23, 59, 59, 999);
  return Boolean((minDate && lastDay < minDate) || (maxDate && firstDay > maxDate));
};

export const MonthGrid: React.FC<MonthGridProps> = ({ months, selected, onSelect, minDate, maxDate }) => {
  const todayValue = getTodayMonthValue();

  const grouped = React.useMemo(() => {
    const map = new Map<number, MonthGridItem[]>();
    for (const m of months) {
      const list = map.get(m.year) || [];
      list.push(m);
      map.set(m.year, list);
    }
    return Array.from(map.entries());
  }, [months]);

  return (
    <div>
      {grouped.map(([year, items]) => (
        <div key={year} className="dx-month-group">
          <div className="dx-month-group__year">{year}</div>
          <div className="dx-grid-months">
            {items.map(m => {
              const isSelected = selected === m.value;
              const isCurrent = m.value === todayValue;
              const isDisabled = isMonthDisabled(m, minDate, maxDate);
              const cls = [
                "dx-cell",
                isSelected ? "dx-cell--selected" : "",
                isCurrent && !isSelected ? "dx-cell--today" : ""
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={m.value}
                  type="button"
                  className={cls}
                  disabled={isDisabled}
                  onClick={() => onSelect(m.value)}
                  aria-pressed={isSelected}
                  title={`${m.label} ${year}${isCurrent ? " (mes actual)" : ""}`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
