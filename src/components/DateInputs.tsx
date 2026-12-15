import * as React from "react";
import { parseISODateInput, toISOInput } from "../core/presets";

export interface DateInputsProps {
  from?: Date;
  to?: Date;
  minDate?: Date;
  maxDate?: Date;
  disabled?: boolean;
  onRangeChange: (from?: Date, to?: Date) => void;
  onClear: () => void;
}

export const DateInputs: React.FC<DateInputsProps> = React.memo(({
  from,
  to,
  minDate,
  maxDate,
  disabled = false,
  onRangeChange,
  onClear
}) => {
  const [swappedNotice, setSwappedNotice] = React.useState(false);

  React.useEffect(() => {
    if (!swappedNotice) return;
    const timer = window.setTimeout(() => setSwappedNotice(false), 2000);
    return () => window.clearTimeout(timer);
  }, [swappedNotice]);

  const handleChange = (nextFrom?: Date, nextTo?: Date) => {
    if (nextFrom && nextTo && nextFrom > nextTo) {
      setSwappedNotice(true);
      onRangeChange(nextTo, nextFrom);
      return;
    }
    setSwappedNotice(false);
    onRangeChange(nextFrom, nextTo);
  };

  const hasValue = Boolean(from || to);

  return (
    <div className="dx-inputs-wrap">
      <div className="dx-inputs-row">
        <input
          type="date"
          className="dx-date-input"
          value={toISOInput(from)}
          min={toISOInput(minDate)}
          max={toISOInput(maxDate)}
          onChange={e => handleChange(parseISODateInput(e.target.value), to)}
          disabled={disabled}
          aria-label="Fecha inicial"
          title="Fecha inicial"
        />
        <span className="dx-inputs-sep" aria-hidden="true">–</span>
        <input
          type="date"
          className="dx-date-input"
          value={toISOInput(to)}
          min={toISOInput(minDate)}
          max={toISOInput(maxDate)}
          onChange={e => handleChange(from, parseISODateInput(e.target.value))}
          disabled={disabled}
          aria-label="Fecha final"
          title="Fecha final"
        />
        {hasValue && (
          <button
            type="button"
            className="dx-inline-clear"
            onClick={onClear}
            disabled={disabled}
            title="Limpiar filtro"
            aria-label="Limpiar filtro"
          >
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" />
            </svg>
          </button>
        )}
      </div>
      {swappedNotice && (
        <div className="dx-inputs-note" role="status">
          Rango reordenado de inicio a fin.
        </div>
      )}
    </div>
  );
});

DateInputs.displayName = "DateInputs";
