# DateX — Power BI Date Range Picker

A custom Power BI visual: a date range picker with quick presets, month/year multi-selection, and period-over-period comparisons (MTD vs PMTD, YoY, YTD vs YTD).

📥 **[Descargar `pbiDatePickerPopupCF01.2.9.10.0.pbiviz` en GitHub Releases](https://github.com/m9granado/pbi-datepicker/releases/download/v2.9.10.0/pbiDatePickerPopupCF01.2.9.10.0.pbiviz)** — impórtalo directamente en Power BI Desktop o Service.

## Features

- **Acción rápida CP & PP** — Botones inteligentes **CP** (Este Período) y **PP** (Período Anterior), adaptables automáticamente según Y/H/Q/M/D y con color de contraste personalizable.
- **Manual date range** — desde/hasta con auto-swap si las fechas se ingresan invertidas.
- **Navegación por Año/Semestre/Trimestre/Mes/Día** — conmutador Y/H/Q/M/D; H y Q usan períodos calendario.
- **Multi-month selection** — selección múltiple de meses o año completo mediante diálogo nativo de Power BI.
- **Period comparisons** — MTD vs PMTD, Año contra Año (YoY), YTD vs YTD.
- **Configurable via format pane** — colores de contraste, fuentes, restricciones de fecha y log de actividad.
- **Sincronización entre páginas** — DateX respeta la sincronización nativa de filtros de Power BI. Activa “Sincronizar segmentadores” en el panel correspondiente para compartir el filtro entre páginas; el visual no puede activar esa opción por código.

Para verificar la sincronización: selecciona DateX, abre **Ver > Sincronizar segmentadores**, activa **Sincronizar** en cada hoja objetivo y usa el mismo campo de fecha en todas ellas. Si activas el registro de actividad, DateX mostrará cuándo recibe un filtro sincronizado.

## Release provenance warning (2026-10-22)

The tracked source and `pbiviz.json` are at 2.9.19.0, with commit `c64b3e7` still local only. The Encuesta DA Direct Marketing PBIP embeds DateX 2.9.25.0, but its executable resource is not byte-identical to the ignored local `dist/pbiDatePickerPopupCF01.2.9.25.0.pbiviz` (SHA-256: embedded `19BD72BD598DF54667FF48C13C816B72309F79E5B5860321914DD374EBADB13F`; local archive resource `8527B5B83D76BF9D5A0E20276ED68AD29FE83003C8E2B495758608EB68C6D98F`). The current repository does **not** prove which source produced the PBIP version. Do not overwrite it or distribute a new 2.9.25 build on the strength of the version label alone. Recover the producing source/build inputs or explicitly accept a replacement after rendered Power BI regression testing.

## Installation

1. Grab the latest `.pbiviz` from [Releases](../../releases/latest).
2. In Power BI Desktop: **Visualizations pane → ... → Import a visual from a file** and select the downloaded `.pbiviz`.
3. Drag the **DateX** visual onto the canvas and bind a date column to the **Date** field.

## Development

```bash
npm install       # install dependencies
npm start         # pbiviz start — dev server with hot reload (Power BI Desktop's developer visual)
npm run build     # pbiviz package — builds dist/*.pbiviz
```

Before packaging a new build for distribution, bump `visual.version` in `pbiviz.json` (format `major.minor.patch.build`) — Power BI uses it to detect updates.

## Architecture

- `src/visual.ts` — `IVisual` entry point: reads the dataView, resolves the bound date column, wires up the format-pane settings, and mounts the React app.
- `src/settings.ts` — format-pane schema (`powerbi-visuals-utils-formattingmodel`), must stay in sync with `capabilities.json`.
- `src/ui/App.tsx` — top-level React component; switches between Canvas and Popup rendering.
- `src/hooks/useDateFilter.ts` — owns all filter state and applies Power BI filters via `src/core/filters.ts`.
- `src/core/presets.ts` — pure date-range math for presets and comparisons.
- `src/dialogs/` — native Power BI host dialogs (`host.openModalDialog`) used for the month picker and the full popup-mode picker, so their UI isn't constrained by the visual's own sandboxed bounding box.
- `src/components/` — presentational UI pieces (date inputs, preset buttons, month grid, comparison panel, etc).

See `CLAUDE.md` for a more detailed architecture guide aimed at AI coding assistants working in this repo.

## License

Private/internal visual — not published to AppSource.
