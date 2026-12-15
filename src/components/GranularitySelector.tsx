import * as React from "react";
import { CalendarGranularity } from "../core/presets";

export type GranularityMode = CalendarGranularity;

export interface GranularitySelectorProps {
  activeMode: CalendarGranularity;
  onModeChange: (mode: CalendarGranularity) => void;
  disabled?: boolean;
  showYear?: boolean;
  showHalfYear?: boolean;
  showQuarter?: boolean;
  showMonth?: boolean;
  showDay?: boolean;
}

const OPTIONS: { id: CalendarGranularity; label: string; title: string }[] = [
  { id: "Y", label: "Y", title: "Año" },
  { id: "H", label: "H", title: "Semestre (H1/H2)" },
  { id: "Q", label: "Q", title: "Trimestre (Q1–Q4)" },
  { id: "M", label: "M", title: "Mes" },
  { id: "D", label: "D", title: "Día" }
];

export const GranularitySelector: React.FC<GranularitySelectorProps> = React.memo(({
  activeMode,
  onModeChange,
  disabled = false,
  showYear = true,
  showHalfYear = true,
  showQuarter = true,
  showMonth = true,
  showDay = true
}) => {
  const visibility: Record<CalendarGranularity, boolean> = {
    Y: showYear,
    H: showHalfYear,
    Q: showQuarter,
    M: showMonth,
    D: showDay
  };

  const modes = OPTIONS.filter(opt => visibility[opt.id]);
  if (modes.length <= 1) return null;

  return (
    <div className="dx-segmented" role="radiogroup" aria-label="Granularidad de período">
      {modes.map(mode => {
        const isActive = activeMode === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            className={`dx-seg-btn${isActive ? " dx-seg-btn--active" : ""}`}
            onClick={() => onModeChange(mode.id)}
            disabled={disabled}
            title={`Ver por ${mode.title}`}
            aria-label={`Ver por ${mode.title}`}
            aria-checked={isActive}
            role="radio"
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
});

GranularitySelector.displayName = "GranularitySelector";
