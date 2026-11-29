/** Shareable WhatsApp-ready smog action card and downloadable SVG poster. */
"use client";

import { useState } from "react";
import { REVOKE_URL_DELAY_MS } from "../../lib/config/constants.mjs";

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Build a WhatsApp-ready community smog summary string.
 * @param {object} airQuality
 * @returns {string}
 */
export function buildShareMessage(airQuality) {
  const location = airQuality.country
    ? `${airQuality.location_name}, ${airQuality.country}`
    : airQuality.location_name;
  const safeWindow = airQuality.best_window || "mid-afternoon";
  return [
    `Air Quality Alert — ${location}`,
    `US AQI: ${airQuality.aqi} (${airQuality.category}) | PM2.5: ${airQuality.pm2_5} µg/m³`,
    `Safest outdoor window today: ${safeWindow}`,
    "Community pledge: No leaf or trash burning this week — let's keep our neighborhood air breathable.",
  ].join("\n");
}

/**
 * Build a printable high-contrast SVG community smog poster.
 * @param {object} airQuality
 * @returns {string}
 */
export function buildPosterSvg(airQuality) {
  const location = escapeXml(
    airQuality.country
      ? `${airQuality.location_name}, ${airQuality.country}`
      : airQuality.location_name,
  );
  const category = escapeXml(airQuality.category);
  const safeWin = escapeXml(airQuality.best_window || "Mid-afternoon");
  const avoidWin = escapeXml(airQuality.avoid_window || "Early morning / late evening");
  const accent = escapeXml(airQuality.color || "#2dd4bf");

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">',
    "<title>Neighborhood Smog Action Card</title>",
    '<rect width="800" height="520" rx="24" fill="#0f172a"/>',
    `<rect x="24" y="24" width="752" height="472" rx="18" fill="none" stroke="${accent}" stroke-width="4"/>`,
    '<text x="56" y="84" fill="#cbd5e1" font-family="sans-serif" font-size="20" font-weight="700">NEIGHBORHOOD SMOG ACTION CARD</text>',
    `<text x="56" y="132" fill="#f8fafc" font-family="sans-serif" font-size="36" font-weight="700">${location}</text>`,
    `<text x="56" y="196" fill="${accent}" font-family="sans-serif" font-size="52" font-weight="700">US AQI ${Number(airQuality.aqi) || 0} · ${category}</text>`,
    `<text x="56" y="246" fill="#e2e8f0" font-family="sans-serif" font-size="22">PM2.5: ${Number(airQuality.pm2_5) || 0} µg/m³  |  PM10: ${Number(airQuality.pm10) || 0} µg/m³</text>`,
    `<text x="56" y="310" fill="#2dd4bf" font-family="sans-serif" font-size="24" font-weight="700">Best outdoor window: ${safeWin}</text>`,
    `<text x="56" y="350" fill="#fca5a5" font-family="sans-serif" font-size="22">Avoid peak smog: ${avoidWin}</text>`,
    '<rect x="56" y="390" width="688" height="72" rx="12" fill="#1e293b"/>',
    '<text x="76" y="434" fill="#f8fafc" font-family="sans-serif" font-size="22" font-weight="700">Community Pledge: No leaf or trash burning this week.</text>',
    "</svg>",
  ].join("");
}

/**
 * @param {{ airQuality: object }} props
 * @returns {JSX.Element}
 */
export default function ShareActionCard({ airQuality }) {
  const [statusText, setStatusText] = useState("");

  const handleShare = async () => {
    const message = buildShareMessage(airQuality);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Air Quality Update — ${airQuality.location_name}`,
          text: message,
        });
        setStatusText("Shared smog action card.");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(message);
        setStatusText("Copied WhatsApp-ready smog action card to clipboard.");
        return;
      } catch {
        setStatusText("Could not copy automatically. Please copy from your browser.");
      }
    }
  };

  const handleDownloadPoster = () => {
    const svg = buildPosterSvg(airQuality);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "smog-action-poster.svg";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MS);
    setStatusText("Downloaded printable community smog poster (SVG).");
  };

  return (
    <div className="share-bar">
      <button type="button" className="btn btn-secondary" onClick={handleShare}>
        Share smog action card
      </button>
      <button type="button" className="btn btn-secondary" onClick={handleDownloadPoster}>
        Download community poster (SVG)
      </button>
      <span className="share-status" role="status" aria-live="polite">
        {statusText}
      </span>
    </div>
  );
}
