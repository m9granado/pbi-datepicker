import * as React from "react";

export type GranularityMode = "Y" | "H" | "Q" | "M" | "D";

export interface GranularitySelectorProps {
  activeMode: GranularityMode;
  onModeChange: (mode: GranularityMode) => void;
  disabled?: boolean;
  showYear?: boolean;
  showHalfYear?: boolean;
  showQuarter?: boolean;
  showMonth?: boolean;
  showDay?: boolean;
  fontSize?: number;
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    display: 'inline-flex',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: '6px',
    padding: '2px',
    gap: '2px',
    border: '1px solid #E5E5EA',
    userSelect: 'none'
  },
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    border: 'none',
    background: 'transparent',
    color: '#666666',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease-in-out',
    outline: 'none'
  },
  buttonActive: {
    backgroundColor: '#007AFF',
    color: '#FFFFFF',
    boxShadow: '0 1px 3px rgba(0, 122, 255, 0.3)'
  },
  buttonDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed'
  }
};

export const GranularitySelector: React.FC<GranularitySelectorProps> = React.memo(({
  activeMode,
  onModeChange,
  disabled = false,
  showYear = true,
  showHalfYear = true,
  showQuarter = true,
  showMonth = true,
  showDay = true,
  fontSize
}) => {
  const allModes: { id: GranularityMode; label: string; tooltip: string; visible: boolean }[] = [
    { id: "Y", label: "Y", tooltip: "Navegar por Años (Year)", visible: showYear },
    { id: "H", label: "H", tooltip: "Navegar por Semestres (H1/H2)", visible: showHalfYear },
    { id: "Q", label: "Q", tooltip: "Navegar por Trimestres (Q1-Q4)", visible: showQuarter },
    { id: "M", label: "M", tooltip: "Navegar por Meses (Month)", visible: showMonth },
    { id: "D", label: "D", tooltip: "Navegar por Días (Day)", visible: showDay }
  ];
  const modes = allModes.filter(m => m.visible);

  // Nothing to choose between - no point showing a single-option radio group.
  if (modes.length <= 1) return null;

  // Native <button> elements don't reliably inherit font-size from ancestors
  // across hosts (Power BI's own canvas styles can win over CSS em/rem
  // inheritance on form controls) - compute explicit px from the configured
  // base size instead of relying on the cascade.
  const baseSize = fontSize && fontSize > 0 ? fontSize : 12;
  const sizePx = Math.round(baseSize * 1.6);

  return (
    <div style={styles.container} role="radiogroup" aria-label="Granularidad de navegación">
      {modes.map(mode => {
        const isActive = activeMode === mode.id;
        const btnStyle: React.CSSProperties = {
          ...styles.button,
          width: `${sizePx}px`,
          height: `${sizePx}px`,
          fontFamily: 'inherit',
          fontSize: `${Math.round(baseSize * 0.65)}px`,
          ...(isActive ? styles.buttonActive : {}),
          ...(disabled ? styles.buttonDisabled : {})
        };

        return (
          <button
            key={mode.id}
            type="button"
            style={btnStyle}
            onClick={() => !disabled && onModeChange(mode.id)}
            disabled={disabled}
            title={mode.tooltip}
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

GranularitySelector.displayName = 'GranularitySelector';
