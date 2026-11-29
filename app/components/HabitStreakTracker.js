"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "urban-air-habit-streak-v1";

const DAILY_HABITS = [
  {
    id: "no_idling",
    label: "Avoided vehicle idling / used transit or carpool",
    kind: "transport",
    co2Grams: 110,
  },
  {
    id: "no_burning",
    label: "Kept neighborhood free of leaf or trash burning",
    kind: "home",
    co2Grams: 0,
  },
  {
    id: "wet_mop",
    label: "Wet-mopped floors & ventilated kitchen while cooking",
    kind: "home",
    co2Grams: 0,
  },
  {
    id: "clean_room",
    label: "Sealed drafts or ran clean-air room during peak smog",
    kind: "home",
    co2Grams: 0,
  },
];

function getTodayKey() {
  return new Date().toLocaleDateString("en-CA");
}

/**
 * Client-side 7-day winter smog habit checklist persisted in localStorage.
 * @returns {JSX.Element}
 */
export default function HabitStreakTracker() {
  const [historyMap, setHistoryMap] = useState({});
  const today = getTodayKey();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) setHistoryMap(parsed);
      }
    } catch {
      // Ignore storage errors in restricted browsers.
    }
  }, []);

  const todayDone = Array.isArray(historyMap[today]) ? historyMap[today] : [];

  const toggleHabit = (id) => {
    const nextToday = todayDone.includes(id)
      ? todayDone.filter((item) => item !== id)
      : [...todayDone, id];
    const nextMap = { ...historyMap, [today]: nextToday };
    setHistoryMap(nextMap);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // Ignore storage quota errors.
    }
  };

  const activeDaysCount = Object.values(historyMap).filter(
    (list) => Array.isArray(list) && list.length > 0,
  ).length;
  const todayTransportCo2 = DAILY_HABITS.filter(
    (h) => h.kind === "transport" && todayDone.includes(h.id),
  ).reduce((sum, h) => sum + h.co2Grams, 0);
  const homeActionsCompleted = DAILY_HABITS.filter(
    (h) => h.kind === "home" && todayDone.includes(h.id),
  ).length;

  return (
    <section className="glass-panel streak-panel" aria-labelledby="streak-heading">
      <h2 id="streak-heading" className="panel-title">
        7-Day Winter Smog Habit Tracker
      </h2>
      <p className="panel-subtitle">
        Active days logged: <strong>{activeDaysCount}</strong> · Transport:{" "}
        <strong>~{todayTransportCo2} g CO2/km avoided</strong> · Home actions completed:{" "}
        <strong>{homeActionsCompleted}</strong>
      </p>
      <div className="streak-grid">
        {DAILY_HABITS.map((habit) => (
          <label key={habit.id} className="sim-toggle-row">
            <input
              type="checkbox"
              checked={todayDone.includes(habit.id)}
              onChange={() => toggleHabit(habit.id)}
            />
            <span>{habit.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
