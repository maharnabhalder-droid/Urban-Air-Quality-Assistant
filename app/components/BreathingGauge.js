/** Breathing circular AQI telemetry gauge with precision ticks, status pill, and smog windows. */
"use client";

import {
  ALERT_AQI_THRESHOLD,
  GAUGE_CIRCUMFERENCE,
  GAUGE_RADIUS,
  MAX_GAUGE_AQI,
} from "../../lib/config/constants.mjs";
import { useAnimatedNumber } from "../hooks/useAnimatedNumber";

/**
 * @param {{ airQuality: object | null, degraded?: boolean, lowBandwidth?: boolean }} props
 * @returns {JSX.Element}
 */
export default function BreathingGauge({ airQuality, degraded = false, lowBandwidth = false }) {
  const displayAqi = useAnimatedNumber(airQuality ? airQuality.aqi : null, lowBandwidth);

  const ratio = airQuality ? Math.min(1, Math.max(0, airQuality.aqi) / MAX_GAUGE_AQI) : 0;
  const dashOffset = GAUGE_CIRCUMFERENCE * (1 - ratio);
  const locationLabel = airQuality
    ? airQuality.country
      ? `${airQuality.location_name}, ${airQuality.country}`
      : airQuality.location_name
    : "No location selected yet";

  const statusPillText = airQuality
    ? airQuality.aqi > ALERT_AQI_THRESHOLD
      ? `Alert · ${airQuality.category}`
      : `Live Telemetry · ${airQuality.category}`
    : "Live Telemetry · Standby";

  const gaugeAriaLabel = airQuality
    ? `Air Quality Index ${airQuality.aqi}, category ${airQuality.category} for ${locationLabel}`
    : "Air Quality Index gauge waiting for city";

  return (
    <section className="glass-panel gauge-panel" aria-label="Live Air Quality Gauge">
      <div className="telemetry-status-pill">
        <span className="telemetry-dot" aria-hidden="true" />
        <span>{statusPillText}</span>
      </div>

      <div className="breathing-gauge">
        <svg className="gauge-ring" viewBox="0 0 180 180" role="img" aria-label={gaugeAriaLabel}>
          <circle className="gauge-ticks" cx="90" cy="90" r={GAUGE_RADIUS + 11} />
          <circle className="gauge-track" cx="90" cy="90" r={GAUGE_RADIUS} />
          <circle
            className="gauge-progress"
            cx="90"
            cy="90"
            r={GAUGE_RADIUS}
            strokeDasharray={GAUGE_CIRCUMFERENCE}
            style={{ strokeDashoffset: dashOffset }}
          />
        </svg>
        <div className="gauge-center" aria-hidden="true">
          <span className="gauge-kicker">US AQI</span>
          <span className="gauge-value">{displayAqi !== null ? displayAqi : "--"}</span>
          <span
            className="gauge-category"
            style={airQuality ? { borderColor: airQuality.color } : undefined}
          >
            {airQuality
              ? `${airQuality.symbol || ""} ${airQuality.category}`.trim()
              : "Waiting for city"}
          </span>
        </div>
      </div>

      <div className="air-meta">
        <p className="air-location">{locationLabel}</p>
        {degraded && (
          <p className="degraded-badge" role="status">
            Offline smart advice (AI temporarily unavailable)
          </p>
        )}
        <dl className="pollutant-stats">
          <div className="pollutant-pill">
            <dt>PM2.5</dt>
            <dd>{airQuality ? `${airQuality.pm2_5} \u00b5g/m\u00b3` : "-- \u00b5g/m\u00b3"}</dd>
          </div>
          <div className="pollutant-pill">
            <dt>PM10</dt>
            <dd>{airQuality ? `${airQuality.pm10} \u00b5g/m\u00b3` : "-- \u00b5g/m\u00b3"}</dd>
          </div>
        </dl>
        {airQuality?.best_window && (
          <div className="window-summary">
            <div className="window-cell">
              <strong>Best window</strong>
              <span>{airQuality.best_window}</span>
            </div>
            <div className="window-cell">
              <strong>Peak smog</strong>
              <span>{airQuality.avoid_window}</span>
            </div>
            {airQuality.stagnant_air && (
              <div className="window-cell window-stagnant">Stagnant inversion air</div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
