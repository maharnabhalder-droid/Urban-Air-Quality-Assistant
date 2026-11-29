"use client";

import { useState } from "react";
import { IMPACT_FACTORS, simulateExposureDelta } from "../../lib/impactFactors.mjs";

function getRecommendedIds(profile) {
  const ids = new Set(["shift_window"]);
  if (profile?.home_type === "purifier_available" || profile?.home_type === "ac_and_purifier") {
    ids.add("hepa_purifier");
  } else {
    ids.add("seal_drafts");
  }
  if (profile?.commute_mode === "car" || profile?.commute_mode === "two_wheeler") {
    ids.add("transit_swap");
  }
  return ids;
}

export default function WhatIfSimulator({ baselinePm25, profile }) {
  const recommended = getRecommendedIds(profile);
  const [selectedIds, setSelectedIds] = useState(() => Array.from(recommended));
  const [roomSqFt, setRoomSqFt] = useState(150);

  const toggleFactor = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const sim = simulateExposureDelta(baselinePm25, selectedIds);
  const barWidthPct = Math.max(8, 100 - sim.reductionPct);
  const targetCadrCfm = Math.round(roomSqFt * 0.65);

  return (
    <section className="glass-panel simulator-panel" aria-labelledby="simulator-heading">
      <div>
        <h2 id="simulator-heading" className="panel-title">
          What-if Exposure Simulator &amp; Room CADR
        </h2>
        <p className="panel-subtitle">
          Toggle actions to preview approximate personal PM2.5 exposure changes ({sim.disclaimer})
        </p>
      </div>

      <div className="simulator-layout">
        <fieldset className="simulator-toggles">
          <legend className="sr-only">Select smog reduction actions</legend>
          {IMPACT_FACTORS.map((factor) => {
            const checked = selectedIds.includes(factor.id);
            const isRecommended = recommended.has(factor.id);
            return (
              <label key={factor.id} className="sim-toggle-row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleFactor(factor.id)}
                />
                <span>
                  {factor.label}
                  {isRecommended && <em className="sim-recommended-tag"> · Match for profile</em>}
                </span>
              </label>
            );
          })}
        </fieldset>

        <div className="simulator-results">
          <div className="sim-bar-track" aria-hidden="true">
            <div className="sim-bar-fill" style={{ width: `${barWidthPct}%` }} />
          </div>

          <table className="sim-delta-table">
            <caption className="sr-only">Estimated PM2.5 and emissions delta</caption>
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Current outdoor PM2.5</td>
                <td>{sim.baselinePm25} &micro;g/m&sup3;</td>
              </tr>
              <tr>
                <td>Estimated personal exposure</td>
                <td>{sim.estimatedPm25} &micro;g/m&sup3;</td>
              </tr>
              <tr>
                <td>Estimated change</td>
                <td>
                  {sim.pm25Delta} &micro;g/m&sup3; ({sim.reductionPct}% lower)
                </td>
              </tr>
              <tr>
                <td>Trip emissions avoided</td>
                <td>~{sim.co2SavedGramsPerKm} g CO2/km</td>
              </tr>
            </tbody>
          </table>

          <div className="room-cadr-box">
            <label htmlFor="room-size-slider" className="room-cadr-label">
              Room size: <strong>{roomSqFt} sq ft</strong> &rarr; Target purifier CADR:{" "}
              <strong>~{targetCadrCfm} CFM</strong> (or 20&quot; box fan + MERV-13 filter)
            </label>
            <input
              id="room-size-slider"
              type="range"
              min={80}
              max={400}
              step={10}
              value={roomSqFt}
              aria-valuetext={`${roomSqFt} square feet, target ${targetCadrCfm} CFM`}
              onChange={(e) => setRoomSqFt(Number(e.target.value))}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
