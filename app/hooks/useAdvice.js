/** Custom hook managing /api/advice requests, abort/timeouts, theming, and announcements. */

import { useEffect, useRef, useState } from "react";
import {
  ADVICE_FETCH_TIMEOUT_MS,
  LOADING_MESSAGES,
  LOADING_ROTATE_MS,
} from "../../lib/config/constants.mjs";
import { applyAtmosphere } from "../utils/atmosphere";

/**
 * Manage advice fetching, loading status rotation, and saved plan loading.
 * @param {{ profile: object, persistPlan: Function, onPlanLoaded?: Function }} options
 * @returns {object}
 */
export function useAdvice({ profile, persistPlan, onPlanLoaded }) {
  const [loading, setLoading] = useState(false);
  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);
  const [planRevision, setPlanRevision] = useState(0);
  const [lastLocationPayload, setLastLocationPayload] = useState(null);
  const [lastProfile, setLastProfile] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => abortControllerRef.current?.abort("unmount");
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
    }, LOADING_ROTATE_MS);
    return () => window.clearInterval(id);
  }, [loading]);

  const requestAdvice = async (locationPayload) => {
    abortControllerRef.current?.abort("superseded");
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort("timeout");
    }, ADVICE_FETCH_TIMEOUT_MS);

    setErrorMsg("");
    setLoading(true);
    try {
      const response = await fetch("/api/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...locationPayload, profile }),
        signal: controller.signal,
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
      persistPlan(data, locationPayload, profile);
      onPlanLoaded?.();
    } catch (err) {
      if (controller.signal.aborted && !timedOut) return;
      const msg = timedOut
        ? "Request timed out. Please try again."
        : err instanceof Error
          ? err.message
          : "An unexpected error occurred.";
      setErrorMsg(msg);
      setLiveAnnouncement(msg);
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const loadSavedResult = (savedPlan) => {
    if (!savedPlan?.result) return;
    setErrorMsg("");
    setResult(savedPlan.result);
    setPlanRevision((rev) => rev + 1);
    setLastLocationPayload(savedPlan.locationPayload);
    setLastProfile(savedPlan.profile || profile);
    applyAtmosphere(savedPlan.result.air_quality.aqi, savedPlan.result.air_quality.pm2_5);
    setLiveAnnouncement(`Loaded saved plan for ${savedPlan.result.air_quality.location_name}.`);
    onPlanLoaded?.();
  };

  return {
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
  };
}
