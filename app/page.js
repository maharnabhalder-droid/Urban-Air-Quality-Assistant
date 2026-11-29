/** Thin top-level page composition wiring hooks and presentational components. */
"use client";

import { useEffect, useRef, useState } from "react";
import { DISCLAIMER_TEXT, LOADING_MESSAGES } from "../lib/config/constants.mjs";
import AtmosphereBackground from "./components/AtmosphereBackground";
import BreathingGauge from "./components/BreathingGauge";
import ProfileForm from "./components/ProfileForm";
import ResultsSection from "./components/ResultsSection";
import SiteHeader from "./components/SiteHeader";
import { useAdvice } from "./hooks/useAdvice";
import { useGeolocation } from "./hooks/useGeolocation";
import { useSavedPlan } from "./hooks/useSavedPlan";
import { useThemeMode } from "./hooks/useThemeMode";

/**
 * Main Urban Air Quality Assistant page.
 * @returns {JSX.Element}
 */
export default function HomePage() {
  const [cityText, setCityText] = useState("");
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [locationHint, setLocationHint] = useState("Enter a city name or tap Use my location.");
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const { themeMode, toggleTheme } = useThemeMode();
  const [profile, setProfile] = useState({
    household: "general",
    commute_mode: "public_transit",
    home_type: "no_ac_purifier",
    budget: "medium",
    language: "en",
    note: "",
  });

  const cityInputRef = useRef(null);
  const errorBannerRef = useRef(null);
  const resultsHeadingRef = useRef(null);

  const { savedPlan, persistPlan } = useSavedPlan();
  const {
    loading,
    loadingMsgIndex,
    errorMsg,
    setErrorMsg,
    result,
    planRevision,
    lastLocationPayload,
    lastProfile,
    liveAnnouncement,
    requestAdvice,
    loadSavedResult,
  } = useAdvice({
    profile,
    persistPlan,
    onPlanLoaded: () => window.setTimeout(() => resultsHeadingRef.current?.focus(), 0),
  });

  const { locate } = useGeolocation({
    onLocation: (coords) => {
      setCityText("");
      setSelectedCoords(coords);
      requestAdvice(coords);
    },
    onHint: setLocationHint,
    onError: setErrorMsg,
  });

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = profile.language || "en";
    }
  }, [profile.language]);

  useEffect(() => {
    if (errorMsg) errorBannerRef.current?.focus();
  }, [errorMsg]);

  const handleCityChange = (nextValue) => {
    setCityText(nextValue);
    setSelectedCoords(null);
    setLocationHint(
      nextValue.trim()
        ? "Select a city from the list or submit directly."
        : "Enter a city name or tap Use my location.",
    );
  };

  const handleSelectSuggestion = (item) => {
    setCityText(item.label);
    setSelectedCoords({ city: item.name, latitude: item.latitude, longitude: item.longitude });
    setLocationHint(`Selected ${item.label}.`);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = cityText.trim();
    if (!trimmed && !selectedCoords) {
      setErrorMsg("Please enter a city name or tap Use my location.");
      cityInputRef.current?.focus();
      return;
    }
    requestAdvice(selectedCoords || { city: trimmed });
  };

  const planKey = result
    ? `${planRevision}-${result.air_quality.latitude}-${result.air_quality.longitude}-${result.air_quality.aqi}`
    : "none";

  return (
    <div className={lowBandwidth ? "is-low-bandwidth" : ""}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <AtmosphereBackground lowBandwidth={lowBandwidth} />
      <div className="page-shell">
        <SiteHeader
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
          lowBandwidth={lowBandwidth}
          onToggleLowBandwidth={setLowBandwidth}
          savedPlan={savedPlan}
          hasResult={Boolean(result)}
          onLoadSaved={() => loadSavedResult(savedPlan)}
        />

        <main id="main-content" tabIndex={-1}>
          <section className="hero-grid" aria-label="Location and air quality overview">
            <ProfileForm
              cityText={cityText}
              locationHint={locationHint}
              profile={profile}
              loading={loading}
              hasError={Boolean(errorMsg) && !cityText.trim() && !selectedCoords}
              cityInputRef={cityInputRef}
              onCityChange={handleCityChange}
              onSelectSuggestion={handleSelectSuggestion}
              onLocate={locate}
              onProfileChange={(key, val) => setProfile((prev) => ({ ...prev, [key]: val }))}
              onSubmit={handleSubmit}
            />
            <BreathingGauge
              airQuality={result?.air_quality || null}
              degraded={Boolean(result?.degraded)}
              lowBandwidth={lowBandwidth}
            />
          </section>

          <div className="live-status" aria-live="polite" role="status">
            {liveAnnouncement}
          </div>

          {errorMsg && (
            <section
              id="error-banner"
              ref={errorBannerRef}
              className="glass-panel error-banner"
              role="alert"
              tabIndex={-1}
            >
              <p>{errorMsg}</p>
            </section>
          )}

          {loading && (
            <section className="skeleton-grid" aria-hidden="true">
              <p className="loading-status-line">{LOADING_MESSAGES[loadingMsgIndex]}</p>
              <div className="skeleton-columns">
                <div className="glass-panel skeleton-card" />
                <div className="glass-panel skeleton-card" />
                <div className="glass-panel skeleton-card" />
              </div>
            </section>
          )}

          {!loading && result && (
            <ResultsSection
              result={result}
              planKey={planKey}
              lastLocationPayload={lastLocationPayload}
              activeProfile={lastProfile || profile}
              resultsHeadingRef={resultsHeadingRef}
            />
          )}
        </main>

        <footer className="site-footer">
          <p>{result?.disclaimer || DISCLAIMER_TEXT}</p>
        </footer>
      </div>
    </div>
  );
}
