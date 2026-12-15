import * as React from "react";

export interface YearGridProps {
  years: number[];
  selectedYear?: number;
  onSelectYear: (year: number) => void;
  currentYear?: number;
  minDate?: Date;
  maxDate?: Date;
}

export const YearGrid: React.FC<YearGridProps> = ({
  years,
  selectedYear,
  onSelectYear,
  currentYear = new Date().getFullYear(),
  minDate,
  maxDate
}) => (
  <div className="dx-grid-years">
    {years.map(year => {
      const isSelected = selectedYear === year;
      const isCurrent = year === currentYear;
      const isDisabled = Boolean(
        (minDate && year < minDate.getFullYear()) ||
        (maxDate && year > maxDate.getFullYear())
      );
      const cls = [
        "dx-cell",
        isSelected ? "dx-cell--selected" : "",
        isCurrent && !isSelected ? "dx-cell--today" : ""
      ]
        .filter(Boolean)
        .join(" ");

      return (
        <button
          key={year}
          type="button"
          className={cls}
          onClick={() => onSelectYear(year)}
          disabled={isDisabled}
          aria-pressed={isSelected}
        >
          {year}
        </button>
      );
    })}
  </div>
);
