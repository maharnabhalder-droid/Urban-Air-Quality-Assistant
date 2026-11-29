"use client";

import { useEffect, useRef, useState } from "react";

const DEBOUNCE_DELAY_MS = 250;

export default function CityAutocomplete({ value, onChange, onSelectSuggestion, inputRef }) {
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [resultCountText, setResultCountText] = useState("");
  const wrapRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return undefined;
    }
    const query = value.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setResultCountText("");
      return undefined;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setSuggestions(list);
        setActiveIndex(-1);
        setIsOpen(list.length > 0);
        setResultCountText(
          list.length > 0
            ? `${list.length} matching ${list.length === 1 ? "city" : "cities"} available.`
            : "No matching cities found.",
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          setSuggestions([]);
          setIsOpen(false);
          setResultCountText("");
        }
      }
    }, DEBOUNCE_DELAY_MS);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [value]);

  const choose = (item) => {
    skipNextFetchRef.current = true;
    setIsOpen(false);
    setSuggestions([]);
    setResultCountText(`Selected ${item.label}.`);
    onSelectSuggestion(item);
  };

  const handleKeyDown = (event) => {
    if (!isOpen || suggestions.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const activeDescendantId =
    isOpen && activeIndex >= 0 ? `city-option-${activeIndex}` : undefined;

  return (
    <div className="autocomplete-wrap" ref={wrapRef}>
      <input
        ref={inputRef}
        id="city-input"
        name="city"
        type="text"
        maxLength={80}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={String(isOpen)}
        aria-controls="city-listbox"
        aria-activedescendant={activeDescendantId}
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
