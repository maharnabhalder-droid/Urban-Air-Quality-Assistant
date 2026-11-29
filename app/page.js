"use client";

import { useEffect, useRef, useState } from "react";
import {
  ADVICE_SECTIONS,
  DISCLAIMER_TEXT,
  LOADING_MESSAGES,
  selectAqiBand,
} from "../lib/constants.mjs";
import { AdviceSectionsSchema } from "../lib/schemas.mjs";
import AtmosphereBackground from "./components/AtmosphereBackground";
import BreathingGauge from "./components/BreathingGauge";
import CityAutocomplete from "./components/CityAutocomplete";
import FollowUpChat from "./components/FollowUpChat";
import HabitStreakTracker from "./components/HabitStreakTracker";
import SectionIcon from "./components/SectionIcon";
import ShareActionCard from "./components/ShareActionCard";
import SuggestionCard from "./components/SuggestionCard";
import WhatIfSimulator from "./components/WhatIfSimulator";

const LAST_PLAN_KEY = "urban-air-last-plan-v1";

function applyAtmosphere(aqi, pm25) {
  const { theme } = selectAqiBand(aqi);
  const rootStyle = document.documentElement.style;
  const particleBoost = Math.min(0.95, Math.max(theme.particle, pm25 / 200));

  rootStyle.setProperty("--atmo-a", theme.a);
  rootStyle.setProperty("--atmo-b", theme.b);
  rootStyle.setProperty("--atmo-c", theme.c);
  rootStyle.setProperty("--aqi-accent", theme.accent);
  rootStyle.setProperty("--haze-opacity", String(theme.haze));
  rootStyle.setProperty("--blob-duration", `${theme.blobSec}s`);
  rootStyle.setProperty("--breath-duration", `${theme.breathSec}s`);
  rootStyle.setProperty("--breath-scale", String(theme.scale));
  rootStyle.setProperty("--particle-opacity", particleBoost.toFixed(2));
}

export default function HomePage() {
  const [cityText, setCityText] = useState("");
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [locationHint, setLocationHint] = useState("Enter a city name or tap Use my location.");
  const [profile, setProfile] = useState({
    household: "general",
    commute_mode: "public_transit",
    home_type: "no_ac_purifier",
    budget: "medium",
    language: "en",
    note: "",
  });
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);
  const [planRevision, setPlanRevision] = useState(0);
  const [savedPlan, setSavedPlan] = useState(null);
  const [lastLocationPayload, setLastLocationPayload] = useState(null);
  const [lastProfile, setLastProfile] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const cityInputRef = useRef(null);
  const errorBannerRef = useRef(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAST_PLAN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const validAdvice = AdviceSectionsSchema.safeParse(parsed?.result?.advice);
        if (parsed?.result?.air_quality && validAdvice.success) {
          setSavedPlan(parsed);
        }
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    if (!loading) return undefined;
    setLoadingMsgIndex(0);
    setLiveAnnouncement(LOADING_MESSAGES[0]);
    const id = window.setInterval(() => {
      setLoadingMsgIndex((prev) => {
        const next = (prev + 1) % LOADING_MESSAGES.length;
        setLiveAnnouncement(LOADING_MESSAGES[next]);
        return next;
      });
    }, 1700);
    return () => window.clearInterval(id);
  }, [loading]);

  useEffect(() => {
    if (errorMsg) {
      errorBannerRef.current?.focus();
    }
  }, [errorMsg]);

  const requestAdvice = async (locationPayload) => {
    setErrorMsg("");
    setLoading(true);
    try {
      const response = await fetch("/api/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...locationPayload, profile }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || "Unable to fetch air quality guidance right now.");
      }
      setResult(data);
      setPlanRevision((rev) => rev + 1);
      setLastLocationPayload(locationPayload);
      setLastProfile({ ...profile });
      applyAtmosphere(data.air_quality.aqi, data.air_quality.pm2_5);
      setLiveAnnouncement(
        `Updated air quality for ${data.air_quality.location_name}: AQI ${data.air_quality.aqi}, ${data.air_quality.category}.`,
      );
      try {
        const snapshot = {
          result: data,
          locationPayload,
          profile: { ...profile },
          savedAt: new Date().toLocaleTimeString(),
        };
        window.localStorage.setItem(LAST_PLAN_KEY, JSON.stringify(snapshot));
        setSavedPlan(snapshot);
      } catch {
        // Ignore storage errors.
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setErrorMsg(msg);
      setLiveAnnouncement(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCityTextChange = (nextValue) => {
    setCityText(nextValue);
    setSelectedCoords(null);
    setLocationHint(
      nextValue.trim() ? "Select a city from the list or submit directly." : "Enter a city name or tap Use my location.",
    );
  };

  const handleSelectSuggestion = (item) => {
    setCityText(item.label);
    setSelectedCoords({ city: item.name, latitude: item.latitude, longitude: item.longitude });
    setLocationHint(`Selected ${item.label}.`);
  };

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setErrorMsg("Geolocation is not supported by your browser. Please enter a city.");
      return;
    }
    setErrorMsg("");
    setLocationHint("Requesting your coordinates...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: Number(position.coords.latitude.toFixed(2)),
          longitude: Number(position.coords.longitude.toFixed(2)),
        };
        setCityText("");
        setSelectedCoords(coords);
        setLocationHint(`Using rounded coordinates (${coords.latitude}, ${coords.longitude}).`);
        requestAdvice(coords);
      },
      () => {
        setLocationHint("Location access denied. Please enter a city.");
        setErrorMsg("Could not access your location. Please type a city name instead.");
      },
      { timeout: 8000 },
    );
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

  const handleLoadSaved = () => {
    if (!savedPlan?.result) return;
    setErrorMsg("");
    setResult(savedPlan.result);
    setPlanRevision((rev) => rev + 1);
    setLastLocationPayload(savedPlan.locationPayload);
    setLastProfile(savedPlan.profile || profile);
    applyAtmosphere(savedPlan.result.air_quality.aqi, savedPlan.result.air_quality.pm2_5);
    setLiveAnnouncement(`Loaded saved plan for ${savedPlan.result.air_quality.location_name}.`);
  };

  const updateProfile = (key, value) => setProfile((prev) => ({ ...prev, [key]: value }));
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
        <header className="site-header">
          <p className="eyebrow">The Air Around You</p>
          <h1>Urban Air Quality Assistant</h1>
          <p className="subtitle">
            Live winter smog guidance, low-emission routines, and practical indoor protection tailored to your household.
          </p>
          <div className="utility-bar">
            <label className="utility-toggle">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>Low-bandwidth mode</span>
            </label>
            {savedPlan && !result && (
              <button type="button" className="btn btn-secondary" onClick={handleLoadSaved}>
                Load last saved plan ({savedPlan.result.air_quality.location_name})
              </button>
            )}
          </div>
        </header>

        <main id="main-content">
          <section className="hero-grid" aria-label="Location and air quality overview">
            <form className="glass-panel control-panel" onSubmit={handleSubmit} noValidate>
              <div className="field-group">
                <label htmlFor="city-input">City</label>
                <div className="location-row">
                  <CityAutocomplete
                    value={cityText}
                    onChange={handleCityTextChange}
                    onSelectSuggestion={handleSelectSuggestion}
                    inputRef={cityInputRef}
                  />
                  <button type="button" className="btn btn-secondary" disabled={loading} onClick={handleLocate}>
                    Use my location
                  </button>
                </div>
                <p className="field-hint">{locationHint}</p>
              </div>

              <div className="profile-grid">
                <div className="field-group">
                  <label htmlFor="household-select">Household</label>
                  <select id="household-select" value={profile.household} onChange={(e) => updateProfile("household", e.target.value)}>
                    <option value="general">General household</option>
                    <option value="kids">Family with young kids</option>
                    <option value="elderly">Older adults at home</option>
                    <option value="asthma_sensitive">Asthma or respiratory sensitive</option>
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="commute-select">Commute mode</label>
                  <select id="commute-select" value={profile.commute_mode} onChange={(e) => updateProfile("commute_mode", e.target.value)}>
                    <option value="public_transit">Public transit</option>
                    <option value="walking">Walking</option>
                    <option value="cycling">Cycling</option>
                    <option value="two_wheeler">Two-wheeler</option>
                    <option value="car">Private car</option>
                    <option value="work_from_home">Work from home</option>
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="home-select">Home setup</label>
                  <select id="home-select" value={profile.home_type} onChange={(e) => updateProfile("home_type", e.target.value)}>
                    <option value="no_ac_purifier">No AC or purifier</option>
                    <option value="ac_only">AC only</option>
                    <option value="purifier_available">Air purifier available</option>
                    <option value="ac_and_purifier">Both AC and purifier</option>
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="budget-select">Budget</label>
                  <select id="budget-select" value={profile.budget} onChange={(e) => updateProfile("budget", e.target.value)}>
                    <option value="low">Low (DIY &amp; zero-cost)</option>
                    <option value="medium">Medium (practical swaps)</option>
                    <option value="high">High (full upgrades)</option>
                  </select>
                </div>
              </div>

              <div className="profile-grid">
                <div className="field-group">
                  <label htmlFor="language-select">Guidance language</label>
                  <select id="language-select" value={profile.language} onChange={(e) => updateProfile("language", e.target.value)}>
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="pa">Punjabi (ਪੰਜਾਬੀ)</option>
                    <option value="bn">Bengali (বাংলা)</option>
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="note-input">Optional household note</label>
                  <input
                    id="note-input"
                    type="text"
                    maxLength={160}
                    placeholder="e.g. Wood heating, school pickup 08:00"
                    value={profile.note}
                    onChange={(e) => updateProfile("note", e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? "Analyzing Air..." : "Check Air & Get Plan"}
              </button>
            </form>

            <BreathingGauge airQuality={result?.air_quality || null} degraded={Boolean(result?.degraded)} />
          </section>

          <div className="live-status" aria-live="polite" role="status">
            {liveAnnouncement}
          </div>

          {errorMsg && (
            <section ref={errorBannerRef} className="glass-panel error-banner" role="alert" tabIndex={-1}>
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
            <>
              <ShareActionCard airQuality={result.air_quality} />

              <section className="advice-sections" aria-label="Tailored air quality guidance">
                {ADVICE_SECTIONS.map(({ key, label, icon }) => (
                  <div key={key} className="advice-column">
                    <h2 className="section-heading">
                      <SectionIcon kind={icon} />
                      <span>{label}</span>
                    </h2>
                    <div className="cards-stack">
                      {(result.advice[key] || []).map((item, idx) => (
                        <SuggestionCard key={`${key}-${item.title}`} item={item} index={idx} />
                      ))}
                    </div>
                  </div>
                ))}
              </section>

              <WhatIfSimulator key={`sim-${planKey}`} baselinePm25={result.air_quality.pm2_5} profile={lastProfile || profile} />
              <HabitStreakTracker />
              <FollowUpChat key={`chat-${planKey}`} locationPayload={lastLocationPayload} profile={lastProfile || profile} />
            </>
          )}
        </main>

        <footer className="site-footer">
          <p>{result?.disclaimer || DISCLAIMER_TEXT}</p>
        </footer>
      </div>
    </div>
  );
}
