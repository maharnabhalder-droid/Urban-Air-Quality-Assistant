/** Custom hook managing debounced city autocomplete, aborting stale requests, and keyboard navigation. */

import { useEffect, useRef, useState } from "react";
import { CITY_MIN_LENGTH, DEBOUNCE_DELAY_MS } from "../../lib/config/constants.mjs";

/**
 * @param {string} value
 * @param {(item: object) => void} onSelectSuggestion
 * @returns {object}
 */
export function useCityAutocomplete(value, onSelectSuggestion) {
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [resultCountText, setResultCountText] = useState("");
  const wrapRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setIsOpen(false);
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
    if (query.length < CITY_MIN_LENGTH) {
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

  return { wrapRef, suggestions, isOpen, activeIndex, resultCountText, choose, handleKeyDown };
}
