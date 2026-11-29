/** Presentational site header with Light/Dark atmosphere toggle, low-bandwidth toggle, and saved plan button. */
"use client";

/**
 * @param {{ themeMode: "dark" | "light", onToggleTheme: () => void, lowBandwidth: boolean, onToggleLowBandwidth: (val: boolean) => void, savedPlan: any, hasResult: boolean, onLoadSaved: () => void }} props
 * @returns {JSX.Element}
 */
export default function SiteHeader({
  themeMode,
  onToggleTheme,
  lowBandwidth,
  onToggleLowBandwidth,
  savedPlan,
  hasResult,
  onLoadSaved,
}) {
  return (
    <header className="site-header">
      <p className="eyebrow">The Air Around You · Environmental Telemetry</p>
      <h1>Urban Air Quality Assistant</h1>
      <p className="subtitle">
        Live winter smog telemetry, low-emission routines, and practical indoor protection tailored
        to your household.
      </p>
      <div className="utility-bar">
        <button
          type="button"
          className="btn btn-secondary"
          aria-pressed={themeMode === "light"}
          onClick={onToggleTheme}
        >
          {themeMode === "light" ? "Dark atmosphere" : "Light atmosphere"}
        </button>
        <label className="utility-toggle">
          <input
            type="checkbox"
            checked={lowBandwidth}
            onChange={(e) => onToggleLowBandwidth(e.target.checked)}
          />
          <span>Low-bandwidth mode</span>
        </label>
        {savedPlan && !hasResult && (
          <button type="button" className="btn btn-secondary" onClick={onLoadSaved}>
            Load last saved plan ({savedPlan.result.air_quality.location_name})
          </button>
        )}
      </div>
    </header>
  );
}
