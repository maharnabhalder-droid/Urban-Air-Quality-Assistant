"use client";

import { useState } from "react";

/**
 * @param {{ item: object, index: number }} props
 * @returns {JSX.Element}
 */
export default function SuggestionCard({ item, index }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article
      className="glass-panel advice-card"
      style={{ "--stagger": String(index) }}
      data-expanded={String(expanded)}
    >
      <h4>{item.title}</h4>
      <p className="advice-action">{item.action}</p>

      {(item.health_level || item.emissions_level) && (
        <div className="impact-badges" aria-label="Estimated impact levels">
          {item.health_level && (
            <span className={`impact-pill impact-${item.health_level.toLowerCase()}`}>
              Health: {item.health_level}
            </span>
          )}
          {item.emissions_level && (
            <span className={`impact-pill impact-${item.emissions_level.toLowerCase()}`}>
              City emissions: {item.emissions_level}
            </span>
          )}
        </div>
      )}

      {item.impact_summary && <p className="impact-summary-line">{item.impact_summary}</p>}

      <button
        type="button"
        className="impact-toggle"
        aria-expanded={String(expanded)}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span>Full impact details</span>
        <span aria-hidden="true">{expanded ? "\u2212" : "+"}</span>
      </button>
      <div className="impact-body">
        <div className="impact-body-inner">
          <p className="impact-text">{item.impact}</p>
        </div>
      </div>
    </article>
  );
}
