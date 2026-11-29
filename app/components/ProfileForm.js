/** Presentational form for city selection and household lifestyle profile. */
"use client";

import { NOTE_MAX_LENGTH } from "../../lib/config/constants.mjs";
import CityAutocomplete from "./CityAutocomplete";

const PROFILE_SELECTS = [
  {
    id: "household-select",
    key: "household",
    label: "Household",
    options: [
      { value: "general", label: "General household" },
      { value: "kids", label: "Family with young kids" },
      { value: "elderly", label: "Older adults at home" },
      { value: "asthma_sensitive", label: "Asthma or respiratory sensitive" },
    ],
  },
  {
    id: "commute-select",
    key: "commute_mode",
    label: "Commute mode",
    options: [
      { value: "public_transit", label: "Public transit" },
      { value: "walking", label: "Walking" },
      { value: "cycling", label: "Cycling" },
      { value: "two_wheeler", label: "Two-wheeler" },
      { value: "car", label: "Private car" },
      { value: "work_from_home", label: "Work from home" },
    ],
  },
  {
    id: "home-select",
    key: "home_type",
    label: "Home setup",
    options: [
      { value: "no_ac_purifier", label: "No AC or purifier" },
      { value: "ac_only", label: "AC only" },
      { value: "purifier_available", label: "Air purifier available" },
      { value: "ac_and_purifier", label: "Both AC and purifier" },
    ],
  },
  {
    id: "budget-select",
    key: "budget",
    label: "Budget",
    options: [
      { value: "low", label: "Low (DIY & zero-cost)" },
      { value: "medium", label: "Medium (practical swaps)" },
      { value: "high", label: "High (full upgrades)" },
    ],
  },
];

/**
 * @param {object} props
 * @returns {JSX.Element}
 */
export default function ProfileForm({
  cityText,
  locationHint,
  profile,
  loading,
  hasError,
  cityInputRef,
  onCityChange,
  onSelectSuggestion,
  onLocate,
  onProfileChange,
  onSubmit,
}) {
  return (
    <form
      className="glass-panel control-panel"
      aria-label="Air quality and household profile"
      onSubmit={onSubmit}
      noValidate
    >
      <div className="field-group">
        <label htmlFor="city-input">City</label>
        <div className="location-row">
          <CityAutocomplete
            value={cityText}
            onChange={onCityChange}
            onSelectSuggestion={onSelectSuggestion}
            inputRef={cityInputRef}
            describedBy={hasError ? "location-hint error-banner" : "location-hint"}
            hasError={hasError}
          />
          <button type="button" className="btn btn-secondary" disabled={loading} onClick={onLocate}>
            Use my location
          </button>
        </div>
        <p id="location-hint" className="field-hint">
          {locationHint}
        </p>
      </div>

      <div className="profile-grid">
        {PROFILE_SELECTS.map(({ id, key, label, options }) => (
          <div key={key} className="field-group">
            <label htmlFor={id}>{label}</label>
            <select
              id={id}
              value={profile[key]}
              onChange={(e) => onProfileChange(key, e.target.value)}
            >
              {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="profile-grid">
        <div className="field-group">
          <label htmlFor="language-select">Guidance language</label>
          <select
            id="language-select"
            value={profile.language}
            onChange={(e) => onProfileChange("language", e.target.value)}
          >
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
            maxLength={NOTE_MAX_LENGTH}
            placeholder="e.g. Wood heating, school pickup 08:00"
            value={profile.note}
            onChange={(e) => onProfileChange("note", e.target.value)}
          />
        </div>
      </div>

      <button type="submit" className="btn btn-primary" disabled={loading}>
        {loading ? "Analyzing Air..." : "Check Air & Get Plan"}
      </button>
    </form>
  );
}
