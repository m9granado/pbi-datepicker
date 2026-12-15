import * as React from "react";
import { PresetId, formatDateRangeLabel, formatDateShort } from "../core/presets";

export interface FilterBadgeProps {
  from?: Date;
  to?: Date;
  presetId?: PresetId;
  locale: string;
  disabled?: boolean;
  onClear: () => void;
}

export const FilterBadge: React.FC<FilterBadgeProps> = React.memo(({
  from,
  to,
  presetId,
  locale,
  disabled = false,
  onClear
}) => {
  const hasFilter = Boolean(from || to);

  if (!hasFilter) {
    return (
      <div className="dx-status dx-status--empty" role="status" aria-live="polite">
        <span className="dx-status__text">Todo el período</span>
      </div>
    );
  }

  const presetTag = presetId === "thisPeriod" ? "CP" : presetId === "prevPeriod" ? "PP" : undefined;
  const rangeText = from && to
    ? formatDateRangeLabel(from, to, locale)
    : from
      ? `Desde ${formatDateShort(from, locale)}`
      : `Hasta ${formatDateShort(to as Date, locale)}`;

  return (
    <div className="dx-status" role="status" aria-live="polite">
      <span className="dx-status__dot" aria-hidden="true" />
      {presetTag && <span className="dx-status__preset">{presetTag}</span>}
      <span className="dx-status__text" title={rangeText}>{rangeText}</span>
      <button
        type="button"
        className="dx-status__clear"
        onClick={onClear}
        disabled={disabled}
        title="Limpiar filtro"
        aria-label="Limpiar filtro activo"
      >
        <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" />
        </svg>
      </button>
    </div>
  );
});

FilterBadge.displayName = "FilterBadge";
