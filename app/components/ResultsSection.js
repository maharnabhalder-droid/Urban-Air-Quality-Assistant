/** Presentational results layout rendering action plan sections, simulator, streak, and chat. */
"use client";

import { ADVICE_SECTIONS } from "../../lib/config/constants.mjs";
import FollowUpChat from "./FollowUpChat";
import HabitStreakTracker from "./HabitStreakTracker";
import SectionIcon from "./SectionIcon";
import ShareActionCard from "./ShareActionCard";
import SuggestionCard from "./SuggestionCard";
import WhatIfSimulator from "./WhatIfSimulator";

/**
 * @param {{ result: object, planKey: string, lastLocationPayload: object | null, activeProfile: object, resultsHeadingRef: any }} props
 * @returns {JSX.Element}
 */
export default function ResultsSection({
  result,
  planKey,
  lastLocationPayload,
  activeProfile,
  resultsHeadingRef,
}) {
  return (
    <section aria-labelledby="results-heading">
      <h2 id="results-heading" ref={resultsHeadingRef} tabIndex={-1} className="sr-only">
        Tailored air quality guidance for {result.air_quality.location_name}
      </h2>
      <ShareActionCard airQuality={result.air_quality} />

      <div className="advice-sections" aria-label="Tailored air quality guidance">
        {ADVICE_SECTIONS.map(({ key, label, icon }) => (
          <div key={key} className="advice-column">
            <h3 className="section-heading">
              <SectionIcon kind={icon} />
              <span>{label}</span>
            </h3>
            <div className="cards-stack">
              {(result.advice[key] || []).map((item, idx) => (
                <SuggestionCard key={`${key}-${item.title}`} item={item} index={idx} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <WhatIfSimulator
        key={`sim-${planKey}`}
        baselinePm25={result.air_quality.pm2_5}
        profile={activeProfile}
      />
      <HabitStreakTracker />
      <FollowUpChat
        key={`chat-${planKey}`}
        locationPayload={lastLocationPayload}
        profile={activeProfile}
      />
    </section>
  );
}
