/// <reference types="powerbi-visuals-api" />
import powerbi from "powerbi-visuals-api";
import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";

class GeneralSettingsCard extends formattingSettings.SimpleCard {
  name: string = "general";
  displayName: string = "Apariencia y fuente";

  fontPreset = new formattingSettings.ItemDropdown({
    name: "fontPreset",
    displayName: "Fuente predeterminada",
    value: { value: "", displayName: "Sistema / Personalizada" },
    items: [
      { value: "", displayName: "Sistema / Personalizada" },
      { value: "segoe", displayName: "Segoe UI" },
      { value: "roboto", displayName: "Roboto" },
      { value: "arial", displayName: "Arial" }
    ]
  });

  fontFamily = new formattingSettings.TextInput({
    name: "fontFamily",
    displayName: "Fuente personalizada",
    value: "",
    placeholder: "ej: Segoe UI, Arial"
  });

  fontSize = new formattingSettings.NumUpDown({
    name: "fontSize",
    displayName: "Tamaño de fuente",
    value: 12,
    options: {
      minValue: { type: powerbi.visuals.ValidatorType.Min, value: 9 },
      maxValue: { type: powerbi.visuals.ValidatorType.Max, value: 24 }
    }
  });

  showLog = new formattingSettings.ToggleSwitch({
    name: "showLog",
    displayName: "Registro de actividad",
    description: "Muestra eventos de filtrado y sincronización para diagnóstico.",
    value: false
  });

  slices: formattingSettings.Slice[] = [
    this.fontPreset,
    this.fontFamily,
    this.fontSize,
    this.showLog
  ];
}

class NavigationSettingsCard extends formattingSettings.SimpleCard {
  name: string = "navigation";
  displayName: string = "Controles y navegación";

  enableMonthNavigation = new formattingSettings.ToggleSwitch({
    name: "enableMonthNavigation",
    displayName: "Barra de navegación de períodos",
    value: true
  });

  enableDateInputs = new formattingSettings.ToggleSwitch({
    name: "enableDateInputs",
    displayName: "Campos manuales desde / hasta",
    value: false
  });

  showFilterStatus = new formattingSettings.ToggleSwitch({
    name: "showFilterStatus",
    displayName: "Mostrar estado del filtro",
    description: "Muestra el rango activo debajo de la barra principal.",
    value: true
  });

  showGranularityYear = new formattingSettings.ToggleSwitch({
    name: "showGranularityYear",
    displayName: "Opción Año (Y)",
    value: true
  });

  showGranularityHalfYear = new formattingSettings.ToggleSwitch({
    name: "showGranularityHalfYear",
    displayName: "Opción Semestre (H)",
    value: true
  });

  showGranularityQuarter = new formattingSettings.ToggleSwitch({
    name: "showGranularityQuarter",
    displayName: "Opción Trimestre (Q)",
    value: true
  });

  showGranularityMonth = new formattingSettings.ToggleSwitch({
    name: "showGranularityMonth",
    displayName: "Opción Mes (M)",
    value: true
  });

  showGranularityDay = new formattingSettings.ToggleSwitch({
    name: "showGranularityDay",
    displayName: "Opción Día (D)",
    value: true
  });

  slices: formattingSettings.Slice[] = [
    this.enableMonthNavigation,
    this.enableDateInputs,
    this.showFilterStatus,
    this.showGranularityYear,
    this.showGranularityHalfYear,
    this.showGranularityQuarter,
    this.showGranularityMonth,
    this.showGranularityDay
  ];
}

class PresetsSettingsCard extends formattingSettings.SimpleCard {
  name: string = "presets";
  displayName: string = "Accesos rápidos y acento";

  showThisPeriod = new formattingSettings.ToggleSwitch({
    name: "showThisPeriod",
    displayName: "Mostrar período actual (CP)",
    value: true
  });

  showPrevPeriod = new formattingSettings.ToggleSwitch({
    name: "showPrevPeriod",
    displayName: "Mostrar período anterior (PP)",
    value: true
  });

  periodContrastColor = new formattingSettings.ColorPicker({
    name: "periodContrastColor",
    displayName: "Color de acento",
    description: "Color principal aplicado a CP/PP, granularidad activa y calendario.",
    value: { value: "#2563EB" }
  });

  slices: formattingSettings.Slice[] = [
    this.showThisPeriod,
    this.showPrevPeriod,
    this.periodContrastColor
  ];
}

class DefaultViewSettingsCard extends formattingSettings.SimpleCard {
  name: string = "defaultView";
  displayName: string = "Vista inicial";

  defaultPreset = new formattingSettings.ItemDropdown({
    name: "defaultPreset",
    displayName: "Filtro inicial",
    description: "Se aplica al abrir el informe solo si no existe ya un filtro guardado o sincronizado.",
    value: { value: "", displayName: "Ninguno (todo el período)" },
    items: [
      { value: "", displayName: "Ninguno (todo el período)" },
      { value: "thisPeriod", displayName: "Período actual (CP)" },
      { value: "prevPeriod", displayName: "Período anterior (PP)" }
    ]
  });

  defaultGranularity = new formattingSettings.ItemDropdown({
    name: "defaultGranularity",
    displayName: "Granularidad inicial",
    value: { value: "M", displayName: "Mes (M)" },
    items: [
      { value: "Y", displayName: "Año (Y)" },
      { value: "H", displayName: "Semestre (H)" },
      { value: "Q", displayName: "Trimestre (Q)" },
      { value: "M", displayName: "Mes (M)" },
      { value: "D", displayName: "Día (D)" }
    ]
  });

  slices: formattingSettings.Slice[] = [
    this.defaultPreset,
    this.defaultGranularity
  ];
}

class RestrictionsSettingsCard extends formattingSettings.SimpleCard {
  name: string = "restrictions";
  displayName: string = "Límites de fecha";

  minDate = new formattingSettings.TextInput({
    name: "minDate",
    displayName: "Fecha mínima (inclusiva)",
    description: "Formato YYYY-MM-DD (ej. 2024-01-01). Vacío = sin límite inferior.",
    value: "",
    placeholder: "YYYY-MM-DD"
  });

  maxDate = new formattingSettings.TextInput({
    name: "maxDate",
    displayName: "Fecha máxima (exclusiva)",
    description: "Día siguiente al último permitido (ej. 2030-01-01 permite hasta 2029-12-31). Vacío = sin límite superior.",
    value: "",
    placeholder: "YYYY-MM-DD (exclusivo)"
  });

  slices: formattingSettings.Slice[] = [
    this.minDate,
    this.maxDate
  ];
}

export class DateXFormattingSettingsModel extends formattingSettings.Model {
  generalCard = new GeneralSettingsCard();
  navigationCard = new NavigationSettingsCard();
  presetsCard = new PresetsSettingsCard();
  defaultViewCard = new DefaultViewSettingsCard();
  restrictionsCard = new RestrictionsSettingsCard();

  cards: formattingSettings.SimpleCard[] = [
    this.generalCard,
    this.navigationCard,
    this.presetsCard,
    this.defaultViewCard,
    this.restrictionsCard
  ];
}
