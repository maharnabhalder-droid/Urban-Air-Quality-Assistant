"use client";

import { useEffect, useState } from "react";

const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 76;
const MAX_GAUGE_AQI = 350;

export default function BreathingGauge({ airQuality, degraded = false }) {
  const [displayAqi, setDisplayAqi] = useState(null);

  useEffect(() => {
    if (!airQuality) {
      setDisplayAqi(null);
      return undefined;
    }
    const target = Math.max(0, Math.round(airQuality.aqi));
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplayAqi(target);
      return undefined;
    }

    let rafId = 0;
    const durationMs = 750;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayAqi(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [airQuality]);

  const ratio = airQuality ? Math.min(1, Math.max(0, airQuality.aqi) / MAX_GAUGE_AQI) : 0;
  const dashOffset = GAUGE_CIRCUMFERENCE * (1 - ratio);
  const locationLabel = airQuality
    ? airQuality.country
      ? `${airQuality.location_name}, ${airQuality.country}`
      : airQuality.location_name
    : "No location selected yet";

  const gaugeAriaLabel = airQuality
    ? `Air Quality Index ${airQuality.aqi}, category ${airQuality.category} for ${locationLabel}`
    : "Air Quality Index gauge waiting for city";

  return (
    <section className="glass-panel gauge-panel" aria-label="Live Air Quality Gauge">
      <div className="breathing-gauge">
        <svg className="gauge-ring" viewBox="0 0 180 180" role="img" aria-label={gaugeAriaLabel}>
          <circle className="gauge-track" cx="90" cy="90" r="76" />
          <circle
            className="gauge-progress"
            cx="90"
            cy="90"
            r="76"
            style={{ strokeDashoffset: dashOffset }}
          />
        </svg>
        <div className="gauge-center">
          <span className="gauge-kicker">US AQI</span>
          <span className="gauge-value">{displayAqi !== null ? displayAqi : "--"}</span>
          <span
            className="gauge-category"
            style={airQuality ? { borderColor: airQuality.color } : undefined}
          >
            {airQuality ? `${airQuality.symbol || ""} ${airQuality.category}`.trim() : "Waiting for city"}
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
            <p className="window-line">
              <strong>Best window:</strong> {airQuality.best_window}
            </p>
            <p className="window-line">
              <strong>Peak smog:</strong> {airQuality.avoid_window}
              {airQuality.stagnant_air ? " · Stagnant inversion air" : ""}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
