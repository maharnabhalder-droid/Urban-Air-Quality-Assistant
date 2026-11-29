/** Presentational combobox input and listbox dropdown for global City, State autocomplete. */
"use client";

import { CITY_MAX_LENGTH } from "../../lib/config/constants.mjs";
import { useCityAutocomplete } from "../hooks/useCityAutocomplete";

/**
 * @param {{ value: string, onChange: (val: string) => void, onSelectSuggestion: (item: object) => void, inputRef: any, describedBy?: string, hasError?: boolean }} props
 * @returns {JSX.Element}
 */
export default function CityAutocomplete({
  value,
  onChange,
  onSelectSuggestion,
  inputRef,
  describedBy,
  hasError = false,
}) {
  const { wrapRef, suggestions, isOpen, activeIndex, resultCountText, choose, handleKeyDown } =
    useCityAutocomplete(value, onSelectSuggestion);

  const activeDescendantId = isOpen && activeIndex >= 0 ? `city-option-${activeIndex}` : undefined;

  return (
    <div className="autocomplete-wrap" ref={wrapRef}>
      <input
        ref={inputRef}
        id="city-input"
        name="city"
        type="text"
        maxLength={CITY_MAX_LENGTH}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={String(isOpen)}
        aria-controls={isOpen && suggestions.length > 0 ? "city-listbox" : undefined}
        aria-activedescendant={activeDescendantId}
        aria-describedby={describedBy}
        aria-invalid={hasError ? "true" : undefined}
        placeholder="e.g. Mumbai, Delhi, London"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="live-status" aria-live="polite">
        {resultCountText}
      </div>
      {isOpen && suggestions.length > 0 && (
        <ul id="city-listbox" className="city-dropdown" role="listbox" aria-label="Matching cities">
          {suggestions.map((item, idx) => (
            <li
              key={`${item.label}-${item.country || ""}-${item.latitude}-${item.longitude}`}
              id={`city-option-${idx}`}
              role="option"
              aria-selected={String(idx === activeIndex)}
              className={`city-option ${idx === activeIndex ? "is-active" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(item);
              }}
            >
              <span>{item.label}</span>
              {item.country && <span className="city-option-country">{item.country}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
