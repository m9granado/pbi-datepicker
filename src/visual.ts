/// <reference types="powerbi-visuals-api" />
import "../style/visual.css";
import powerbi from "powerbi-visuals-api";
import IVisual = powerbi.extensibility.visual.IVisual;
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { FormattingSettingsService } from "powerbi-visuals-utils-formattingmodel";
import { DateXFormattingSettingsModel } from "./settings";
import { App, AppProps, VisualTheme } from "./ui/App";
import { parseISODateInput, toEndOfDay, addDays, ensureValidDateRange, getContrastTextColor, hexToRgba } from "./core/presets";
import { getSyncedDateRange } from "./core/sync";

function mapFontPreset(preset?: string): string | undefined {
  switch ((preset || "").toLowerCase()) {
    case "segoe": return "'Segoe UI', SegoeUI, Arial, sans-serif";
    case "roboto": return "Roboto, 'Segoe UI', Arial, sans-serif";
    case "arial": return "Arial, Helvetica, sans-serif";
    default: return undefined;
  }
}

const SYNTHETIC_DATE_TABLE = /^(LocalDateTable_|DateTableTemplate_)/i;

function parseColumnTarget(queryName?: string): { table: string; column: string } | undefined {
  if (!queryName) return undefined;

  const variationIdx = queryName.indexOf(".Variation.");
  if (variationIdx > 0) {
    queryName = queryName.substring(0, variationIdx);
  }

  const aggMatch = queryName.match(/^(?:Min|Max|First|Last|Sum|Avg|Count|DistinctCount)\((.+)\)$/i);
  if (aggMatch) {
    queryName = aggMatch[1];
  }

  const bracketMatch = queryName.match(/^(?:'((?:[^']|'')+)'|([^\[]+))\[([^\]]+)\]$/);
  if (bracketMatch) {
    const table = (bracketMatch[1] || bracketMatch[2] || "").replace(/''/g, "'").trim();
    const column = bracketMatch[3].trim();
    if (table && column && !SYNTHETIC_DATE_TABLE.test(table)) {
      return { table, column };
    }
  }

  const separator = queryName.lastIndexOf(".");
  if (separator > 0 && separator < queryName.length - 1) {
    const table = queryName.slice(0, separator).trim();
    const column = queryName.slice(separator + 1).trim();
    if (table && column && !SYNTHETIC_DATE_TABLE.test(table)) {
      return { table, column };
    }
  }

  return undefined;
}

/**
 * Walks Power BI's SQExpr tree to find the physical column backing a category,
 * ignoring synthetic Auto Date/Time tables.
 */
function findColumnRefTarget(expr: any): { table: string; column: string } | undefined {
  if (!expr || typeof expr !== "object") return undefined;
  if (typeof expr.ref === "string" && expr.source?.entity && !SYNTHETIC_DATE_TABLE.test(expr.source.entity)) {
    return { table: expr.source.entity, column: expr.ref };
  }
  return (
    (expr.arg && findColumnRefTarget(expr.arg)) ||
    (expr.source && typeof expr.source === "object" ? findColumnRefTarget(expr.source) : undefined)
  );
}

/**
 * Resolves visual colors from Power BI's active report theme (ISandboxExtendedColorPalette)
 * so DateX inherits the template palette automatically, while still honoring any explicit
 * user override on `presets.periodContrastColor`.
 */
function resolveVisualTheme(palette: any, explicitAccent?: string): VisualTheme {
  const isHighContrast = Boolean(palette?.isHighContrast);

  if (isHighContrast) {
    const fg = palette.foreground?.value || "#FFFFFF";
    const bg = palette.background?.value || "#000000";
    const selected = palette.foregroundSelected?.value || palette.hyperlink?.value || "#1AEBFF";
    return {
      isHighContrast: true,
      accent: selected,
      accentFg: bg,
      accentSoft: bg,
      accentBorder: selected,
      fg,
      fgMuted: fg,
      surface: bg,
      surfaceSubtle: bg,
      border: fg,
      borderSubtle: fg
    };
  }

  let themeAccent: string | undefined;
  try {
    themeAccent = palette?.getColor?.("datex-primary")?.value;
  } catch {
    themeAccent = undefined;
  }

  const accent = explicitAccent || themeAccent || "#2563EB";
  const fg = palette?.foreground?.value || "#252423";
  const surface = palette?.background?.value || "#FFFFFF";

  // Derive soft neutral steps from the template's foreground + background
  // rather than Power BI's backgroundNeutral/backgroundDark (which are mid/dark
  // table-grid grays like #C8C8C8/#A6A6A6 and crush contrast on button tracks).
  return {
    isHighContrast: false,
    accent,
    accentFg: getContrastTextColor(accent),
    accentSoft: hexToRgba(accent, 0.08),
    accentBorder: hexToRgba(accent, 0.28),
    fg,
    fgMuted: hexToRgba(fg, 0.65, "37, 36, 35"),
    surface,
    surfaceSubtle: hexToRgba(fg, 0.045, "37, 36, 35"),
    border: hexToRgba(fg, 0.18, "37, 36, 35"),
    borderSubtle: hexToRgba(fg, 0.11, "37, 36, 35")
  };
}

export class Visual implements IVisual {
  private host: powerbi.extensibility.visual.IVisualHost;
  private container: HTMLElement;
  private root: Root;
  private formattingSettingsService: FormattingSettingsService;
  private formattingSettings: DateXFormattingSettingsModel;
  private onContextMenu: (event: MouseEvent) => void;

  constructor(options: VisualConstructorOptions) {
    this.host = options.host;
    this.container = document.createElement("div");
    this.container.className = "dx-host";
    options.element.appendChild(this.container);

    this.onContextMenu = (event: MouseEvent) => {
      const selectionId = this.host.createSelectionIdBuilder().createSelectionId();
      if ((this.host as any).showContextMenu) {
        (this.host as any).showContextMenu(selectionId, { x: event.clientX, y: event.clientY });
      }
      event.preventDefault();
    };
    this.container.addEventListener("contextmenu", this.onContextMenu);

    this.root = createRoot(this.container);
    this.formattingSettingsService = new FormattingSettingsService();
    this.formattingSettings = new DateXFormattingSettingsModel();
  }

  public update(options: VisualUpdateOptions): void {
    this.host.eventService?.renderingStarted(options);
    try {
      const dv = options.dataViews && options.dataViews[0];
      this.formattingSettings = this.formattingSettingsService.populateFormattingSettingsModel(
        DateXFormattingSettingsModel,
        dv || ({} as any)
      );

      let target: { table: string; column: string } | undefined;
      let targetDiagnostic: string | undefined;
      let isAutoDateTimeVariation = false;
      let rawColumnName: string | undefined;

      try {
        const categories: any[] = dv?.categorical?.categories || [];
        const dateCategory: any = categories.find(c => c.source?.roles?.date) || categories[0];
        const metaCols: any[] = dv?.metadata?.columns || [];
        const roleCol: any = metaCols.find(c => c.roles?.date);
        const queryName: string | undefined = dateCategory?.source?.queryName || roleCol?.queryName;

        isAutoDateTimeVariation = Boolean(
          queryName &&
          (queryName.includes(".Variation.") || queryName.includes("Date Hierarchy") || SYNTHETIC_DATE_TABLE.test(queryName))
        );

        const sourceType = dateCategory?.source?.type || roleCol?.type;
        const isNonDateColumn = Boolean(sourceType && sourceType.dateTime === false && !isAutoDateTimeVariation);

        target =
          parseColumnTarget(queryName) ||
          findColumnRefTarget(dateCategory?.source?.expr) ||
          findColumnRefTarget(roleCol?.expr);
        rawColumnName = target?.column || roleCol?.displayName || "Date";

        if (isNonDateColumn) {
          const colLabel = target ? `${target.table}[${target.column}]` : (rawColumnName || "campo actual");
          target = undefined;
          targetDiagnostic = `El campo Date requiere una columna de tipo Fecha (actualmente tiene ${colLabel}).`;
        } else if (!target && !isAutoDateTimeVariation) {
          targetDiagnostic = queryName
            ? `No se pudo interpretar la columna vinculada (${queryName}).`
            : undefined;
        }
      } catch {
        targetDiagnostic = "No se pudo leer la columna vinculada al campo Date.";
      }

      const activeTarget = isAutoDateTimeVariation ? undefined : target;
      const syncedRange = getSyncedDateRange(dv, activeTarget, options.jsonFilters as any[]);

      // minDate is inclusive; maxDate is exclusive (last valid day = maxDate - 1).
      const manualMinDate = parseISODateInput(this.formattingSettings.restrictionsCard.minDate.value);
      const manualMaxDay = parseISODateInput(this.formattingSettings.restrictionsCard.maxDate.value);
      const manualMaxDate = manualMaxDay ? toEndOfDay(addDays(manualMaxDay, -1)) : undefined;
      const { from: min, to: max } = ensureValidDateRange(manualMinDate, manualMaxDate);

      const fontPresetValue = (this.formattingSettings.generalCard.fontPreset.value?.value as string) || "";
      const customFontFamily = this.formattingSettings.generalCard.fontFamily.value;
      const resolvedFamily = customFontFamily || mapFontPreset(fontPresetValue);

      const defaultPresetId = (this.formattingSettings.defaultViewCard.defaultPreset.value?.value as string) || undefined;
      const defaultGranularity = (this.formattingSettings.defaultViewCard.defaultGranularity.value?.value as string) || undefined;

      // Only treat periodContrastColor as explicit when actually saved in the report;
      // otherwise inherit the report template's primary color automatically.
      const hasExplicitAccent = Boolean((dv?.metadata?.objects as any)?.presets?.periodContrastColor);
      const explicitAccent = hasExplicitAccent
        ? this.formattingSettings.presetsCard.periodContrastColor.value?.value
        : undefined;
      const theme = resolveVisualTheme(this.host.colorPalette, explicitAccent);

      // Sync the Format Pane swatch to the resolved theme accent when unset so the UI matches.
      if (!hasExplicitAccent && theme.accent) {
        this.formattingSettings.presetsCard.periodContrastColor.value = { value: theme.accent };
      }

      const locale = this.host.locale || "es-CL";
      const allowInteractions = this.host.hostCapabilities?.allowInteractions !== false;

      this.root.render(
        React.createElement(App, {
          host: this.host,
          minDate: min,
          maxDate: max,
          target: activeTarget,
          isAutoDateTimeVariation,
          rawColumnName,
          targetDiagnostic,
          syncedRange,
          defaultPresetId,
          defaultGranularity,
          locale,
          allowInteractions,
          theme,
          showLog: this.formattingSettings.generalCard.showLog.value,
          fontSize: this.formattingSettings.generalCard.fontSize.value,
          fontFamily: resolvedFamily,
          viewportHeight: options.viewport ? options.viewport.height : 300,
          viewportWidth: options.viewport ? options.viewport.width : 400,
          showThisPeriod: this.formattingSettings.presetsCard.showThisPeriod.value,
          showPrevPeriod: this.formattingSettings.presetsCard.showPrevPeriod.value,
          enableDateInputs: this.formattingSettings.navigationCard.enableDateInputs.value,
          enableMonthNavigation: this.formattingSettings.navigationCard.enableMonthNavigation.value,
          showGranularityYear: this.formattingSettings.navigationCard.showGranularityYear.value,
          showGranularityHalfYear: this.formattingSettings.navigationCard.showGranularityHalfYear.value,
          showGranularityQuarter: this.formattingSettings.navigationCard.showGranularityQuarter.value,
          showGranularityMonth: this.formattingSettings.navigationCard.showGranularityMonth.value,
          showGranularityDay: this.formattingSettings.navigationCard.showGranularityDay.value,
          showFilterStatus: this.formattingSettings.navigationCard.showFilterStatus.value
        } as AppProps)
      );
    } finally {
      this.host.eventService?.renderingFinished(options);
    }
  }

  public getFormattingModel(): powerbi.visuals.FormattingModel {
    return this.formattingSettingsService.buildFormattingModel(this.formattingSettings);
  }

  public destroy(): void {
    this.container.removeEventListener("contextmenu", this.onContextMenu);
    this.root.unmount();
  }
}
