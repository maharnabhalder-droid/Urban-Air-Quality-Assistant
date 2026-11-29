"use client";

import { useEffect, useState } from "react";

const PARTICLE_INDICES = Array.from({ length: 8 }, (_, i) => i);

/**
 * @param {{ lowBandwidth?: boolean }} props
 * @returns {JSX.Element}
 */
export default function AtmosphereBackground({ lowBandwidth = false }) {
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  if (lowBandwidth) {
    return <div className="atmosphere is-low-bandwidth" aria-hidden="true" />;
  }

  return (
    <div className={`atmosphere ${tabHidden ? "is-paused" : ""}`} aria-hidden="true">
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />
      <div className="haze-veil" />
      <div className="particles-layer">
        {PARTICLE_INDICES.map((idx) => (
          <span key={`particle-${idx}`} className="particle" />
        ))}
      </div>
    </div>
  );
}
