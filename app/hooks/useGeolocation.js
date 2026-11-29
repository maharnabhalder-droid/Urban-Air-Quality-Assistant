/** Custom hook encapsulating browser geolocation with 2-decimal coordinate rounding. */

import { COORD_DECIMALS, GEOLOCATION_TIMEOUT_MS } from "../../lib/config/constants.mjs";

/**
 * @param {{ onLocation: (coords: { latitude: number, longitude: number }) => void, onHint: (msg: string) => void, onError: (msg: string) => void }} options
 * @returns {{ locate: () => void }}
 */
export function useGeolocation({ onLocation, onHint, onError }) {
  const locate = () => {
    if (!navigator.geolocation) {
      onError("Geolocation is not supported by your browser. Please enter a city.");
      return;
    }
    onError("");
    onHint("Requesting your coordinates...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: Number(position.coords.latitude.toFixed(COORD_DECIMALS)),
          longitude: Number(position.coords.longitude.toFixed(COORD_DECIMALS)),
        };
        onHint(`Using rounded coordinates (${coords.latitude}, ${coords.longitude}).`);
        onLocation(coords);
      },
      () => {
        onHint("Location access denied. Please enter a city.");
        onError("Could not access your location. Please type a city name instead.");
      },
      { timeout: GEOLOCATION_TIMEOUT_MS },
    );
  };

  return { locate };
}
