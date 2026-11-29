import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";
import axe from "axe-core";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html lang='en'><body></body></html>", {
  url: "http://localhost:3000",
});

globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true,
});
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.window.matchMedia = () => ({
  matches: true,
  addEventListener: () => {},
  removeEventListener: () => {},
});

const { render, screen, fireEvent, cleanup, waitFor } = await import("@testing-library/react");
const React = await import("react");
const { default: AtmosphereBackground } = await import("../app/components/AtmosphereBackground.js");
const { default: BreathingGauge } = await import("../app/components/BreathingGauge.js");
const { default: CityAutocomplete } = await import("../app/components/CityAutocomplete.js");
const { default: FollowUpChat } = await import("../app/components/FollowUpChat.js");
const { default: HabitStreakTracker } = await import("../app/components/HabitStreakTracker.js");
const { default: ShareActionCard, buildPosterSvg } =
  await import("../app/components/ShareActionCard.js");
const { default: SuggestionCard } = await import("../app/components/SuggestionCard.js");
const { default: WhatIfSimulator } = await import("../app/components/WhatIfSimulator.js");
const { default: HomePage } = await import("../app/page.js");

const originalFetch = globalThis.fetch;

async function assertNoAxeViolations(container) {
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  assert.equal(
    results.violations.length,
    0,
    `Axe violations: ${results.violations.map((v) => `${v.id}: ${v.help}`).join("; ")}`,
  );
}

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
});

test("CityAutocomplete supports ArrowDown/Up/Enter/Escape and aria-activedescendant", async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [
      {
        name: "Mumbai",
        state: "Maharashtra",
        country: "India",
        latitude: 19.08,
        longitude: 72.88,
        label: "Mumbai, Maharashtra",
      },
      {
        name: "Mumbra",
        state: "Maharashtra",
        country: "India",
        latitude: 19.17,
        longitude: 73.02,
        label: "Mumbra, Maharashtra",
      },
    ],
  });

  let selected = null;
  function Wrapper() {
    const [val, setVal] = React.useState("");
    const ref = React.useRef(null);
    return React.createElement(CityAutocomplete, {
      value: val,
      onChange: setVal,
      onSelectSuggestion: (item) => {
        selected = item;
        setVal(item.label);
      },
      inputRef: ref,
    });
  }

  render(React.createElement(Wrapper));
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: "Mum" } });
  await waitFor(() => assert.equal(input.getAttribute("aria-expanded"), "true"));

  fireEvent.keyDown(input, { key: "ArrowDown" });
  assert.equal(input.getAttribute("aria-activedescendant"), "city-option-0");
  fireEvent.keyDown(input, { key: "ArrowUp" });
  assert.equal(input.getAttribute("aria-activedescendant"), "city-option-1");
  fireEvent.keyDown(input, { key: "Escape" });
  assert.equal(input.getAttribute("aria-expanded"), "false");

  fireEvent.change(input, { target: { value: "Mumb" } });
  await waitFor(() => assert.equal(input.getAttribute("aria-expanded"), "true"));
  fireEvent.mouseDown(document.body);
  assert.equal(input.getAttribute("aria-expanded"), "false");

  fireEvent.change(input, { target: { value: "Mumbai" } });
  await waitFor(() => assert.equal(input.getAttribute("aria-expanded"), "true"));
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  assert.equal(selected?.label, "Mumbai, Maharashtra");
  assert.equal(input.getAttribute("aria-expanded"), "false");
});

test("SuggestionCard toggles impact drawer via aria-expanded only", () => {
  const item = {
    title: "Seal drafts",
    action: "Place damp towels under doors.",
    impact: "Reduces indoor fine particle infiltration.",
    health_level: "Medium",
    emissions_level: "Low",
    impact_summary: "Approximate estimate: ~15–25% less indoor PM2.5 infiltration.",
  };

  render(React.createElement(SuggestionCard, { item, index: 0 }));
  const btn = screen.getByRole("button", { name: /full impact details/i });
  assert.equal(btn.getAttribute("aria-expanded"), "false");
  fireEvent.click(btn);
  assert.equal(btn.getAttribute("aria-expanded"), "true");
});

test("HomePage passes axe-core in initial, error, and degraded results states", async () => {
  const { container } = render(React.createElement(HomePage));
  await assertNoAxeViolations(container);

  // Trigger validation error state
  fireEvent.click(screen.getByRole("button", { name: /Check Air & Get Plan/i }));
  assert.ok(screen.getAllByText(/Please enter a city name/i).length >= 1);
  await assertNoAxeViolations(container);

  // Trigger degraded results state
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      air_quality: {
        location_name: "Delhi",
        country: "India",
        latitude: 28.61,
        longitude: 77.21,
        aqi: 310,
        pm2_5: 185,
        pm10: 250,
        category: "Hazardous",
        color: "#881337",
        symbol: "✖",
        best_window: "13:00–15:00",
        avoid_window: "07:00–09:00",
        stagnant_air: true,
      },
      advice: {
        daily_routines: [
          {
            title: "Stay indoors",
            action: "Avoid outside.",
            impact: "Cuts exposure.",
            health_level: "High",
            emissions_level: "Low",
            impact_summary: "Approximate.",
          },
        ],
        indoor_hacks: [
          {
            title: "Seal gaps",
            action: "Use towels.",
            impact: "Less smoke.",
            health_level: "Medium",
            emissions_level: "Low",
            impact_summary: "Approximate.",
          },
        ],
        sustainable_alternatives: [
          {
            title: "No burning",
            action: "Pledge.",
            impact: "Cleaner air.",
            health_level: "Medium",
            emissions_level: "High",
            impact_summary: "Approximate.",
          },
        ],
      },
      degraded: true,
      disclaimer: "General guidance only.",
    }),
  });

  fireEvent.change(screen.getByLabelText(/^City$/i), { target: { value: "Delhi" } });
  fireEvent.click(screen.getByRole("button", { name: /Check Air & Get Plan/i }));

  await waitFor(() => {
    assert.ok(screen.getByText(/Offline smart advice/i));
  });
  await assertNoAxeViolations(container);
});

test("HomePage announces geolocation denial in live status", () => {
  Object.defineProperty(globalThis.navigator, "geolocation", {
    value: { getCurrentPosition: (_ok, onErr) => onErr(new Error("Denied")) },
    configurable: true,
  });

  render(React.createElement(HomePage));
  fireEvent.click(screen.getByRole("button", { name: /use my location/i }));
  const alerts = screen.getAllByText(/Could not access your location/i);
  assert.ok(alerts.length >= 1);
});

test("WhatIfSimulator, FollowUpChat, HabitStreakTracker, and ShareActionCard work interactively", async () => {
  render(
    React.createElement(WhatIfSimulator, {
      baselinePm25: 100,
      profile: { home_type: "no_ac_purifier", commute_mode: "public_transit" },
    }),
  );
  const purifierCheckbox = screen.getByLabelText(/Run HEPA purifier/i);
  fireEvent.click(purifierCheckbox);
  assert.equal(purifierCheckbox.checked, true);
  assert.ok(screen.getByText(/67% lower/i));
  cleanup();

  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ answer: "Run an exhaust fan while cooking on LPG." }),
  });
  render(
    React.createElement(FollowUpChat, {
      locationPayload: { city: "Mumbai" },
      profile: {
        household: "general",
        commute_mode: "public_transit",
        home_type: "no_ac_purifier",
        budget: "low",
        language: "en",
      },
    }),
  );
  fireEvent.change(screen.getByLabelText(/Follow-up question/i), {
    target: { value: "We cook on LPG without a chimney." },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Ask$/i }));
  await waitFor(() => assert.ok(screen.getByText(/Run an exhaust fan/i)));
  cleanup();

  render(React.createElement(HabitStreakTracker));
  fireEvent.click(screen.getByLabelText(/Avoided vehicle idling/i));
  fireEvent.click(screen.getByLabelText(/Wet-mopped floors/i));
  assert.ok(screen.getByText(/~110 g CO2\/km avoided/i));
  cleanup();

  let copiedText = "";
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: {
      writeText: async (txt) => {
        copiedText = txt;
      },
    },
    configurable: true,
  });
  const air = {
    location_name: "Mumbai",
    country: "India",
    aqi: 155,
    pm2_5: 62.5,
    pm10: 95.0,
    category: "Unhealthy",
    color: "#dc2626",
    best_window: "13:00–15:00",
    avoid_window: "07:00–09:00",
  };
  assert.match(buildPosterSvg(air), /<title>Neighborhood Smog Action Card<\/title>/);
  render(React.createElement(ShareActionCard, { airQuality: air }));
  fireEvent.click(screen.getByRole("button", { name: /Share smog action card/i }));
  await waitFor(() => assert.match(copiedText, /Mumbai, India/));
});

test("AtmosphereBackground, BreathingGauge, WhatIfSimulator slider, FollowUpChat error, and savedPlan work", async () => {
  const { container: bgContainer, rerender } = render(
    React.createElement(AtmosphereBackground, { lowBandwidth: false }),
  );
  Object.defineProperty(document, "hidden", { value: true, configurable: true });
  fireEvent(document, new dom.window.Event("visibilitychange"));
  assert.ok(bgContainer.querySelector(".is-paused"));
  Object.defineProperty(document, "hidden", { value: false, configurable: true });
  rerender(React.createElement(AtmosphereBackground, { lowBandwidth: true }));
  assert.ok(bgContainer.querySelector(".is-low-bandwidth"));
  cleanup();

  render(
    React.createElement(BreathingGauge, {
      airQuality: {
        location_name: "Delhi",
        country: "India",
        aqi: 220,
        pm2_5: 130,
        pm10: 190,
        category: "Very Unhealthy",
        color: "#9333ea",
        symbol: "⬢",
        best_window: "13:00–15:00",
        avoid_window: "07:00–09:00",
        stagnant_air: true,
      },
      degraded: true,
    }),
  );
  assert.ok(screen.getByText(/Stagnant inversion air/i));
  cleanup();

  render(
    React.createElement(WhatIfSimulator, {
      baselinePm25: 100,
      profile: { home_type: "purifier_available", commute_mode: "car" },
    }),
  );
  const slider = screen.getByLabelText(/Room size:/i);
  fireEvent.change(slider, { target: { value: "200" } });
  assert.equal(slider.getAttribute("aria-valuetext"), "200 square feet, target 130 CFM");
  cleanup();

  globalThis.fetch = async () => ({ ok: false, json: async () => ({ detail: "Rate limit" }) });
  render(
    React.createElement(FollowUpChat, {
      locationPayload: { city: "Mumbai" },
      profile: {
        household: "general",
        commute_mode: "car",
        home_type: "ac_only",
        budget: "low",
        language: "en",
      },
    }),
  );
  fireEvent.change(screen.getByLabelText(/Follow-up question/i), {
    target: { value: "Can I jog?" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Ask$/i }));
  await waitFor(() => assert.ok(screen.getByText(/Rate limit/i)));
  cleanup();

  window.localStorage.setItem(
    "urban-air-last-plan-v1",
    JSON.stringify({
      result: {
        air_quality: {
          location_name: "Pune",
          aqi: 75,
          pm2_5: 22,
          pm10: 40,
          category: "Moderate",
          color: "#ca8a04",
          symbol: "◐",
        },
        advice: {
          daily_routines: [{ title: "Walk", action: "Morning", impact: "Fresh" }],
          indoor_hacks: [{ title: "Ventilate", action: "Noon", impact: "Clean" }],
          sustainable_alternatives: [{ title: "Metro", action: "Ride", impact: "Low CO2" }],
        },
        degraded: false,
        disclaimer: "General guidance.",
      },
      locationPayload: { city: "Pune" },
    }),
  );
  render(React.createElement(HomePage));
  const loadBtn = await screen.findByRole("button", { name: /Load last saved plan \(Pune\)/i });
  fireEvent.click(loadBtn);
  assert.ok(screen.getByText("Loaded saved plan for Pune."));
});

test("BreathingGauge animates AQI counter via requestAnimationFrame when reduced motion is off", async () => {
  const originalMatchMedia = globalThis.window.matchMedia;
  const originalNow = performance.now.bind(performance);
  let frameCount = 0;
  globalThis.window.matchMedia = () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  globalThis.requestAnimationFrame = (cb) => {
    frameCount += 1;
    const t = frameCount === 1 ? originalNow() + 200 : originalNow() + 900;
    return setTimeout(() => cb(t), 0);
  };

  try {
    render(
      React.createElement(BreathingGauge, {
        airQuality: {
          location_name: "Jaipur",
          aqi: 140,
          pm2_5: 50,
          pm10: 80,
          category: "Unhealthy for Sensitive Groups",
          color: "#ea580c",
          symbol: "▲",
        },
        lowBandwidth: false,
      }),
    );

    await waitFor(() => {
      assert.ok(screen.getByText("140"));
    });
    assert.ok(frameCount >= 2);
  } finally {
    globalThis.window.matchMedia = originalMatchMedia;
  }
});

test("HomePage toggles Light/Dark atmosphere mode and persists choice", () => {
  window.localStorage.removeItem("urban-air-theme-v1");
  render(React.createElement(HomePage));
  const themeBtn = screen.getByRole("button", { name: /Light atmosphere/i });
  assert.equal(themeBtn.getAttribute("aria-pressed"), "false");

  fireEvent.click(themeBtn);
  assert.equal(document.documentElement.dataset.theme, "light");
  assert.equal(window.localStorage.getItem("urban-air-theme-v1"), "light");
  assert.equal(
    screen.getByRole("button", { name: /Dark atmosphere/i }).getAttribute("aria-pressed"),
    "true",
  );
});

test("ShareActionCard uses navigator.share and downloads SVG poster", async () => {
  const originalShareDescriptor = Object.getOwnPropertyDescriptor(navigator, "share");
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  const originalAnchorClick = dom.window.HTMLAnchorElement.prototype.click;
  let sharedPayload = null;
  let createdBlobUrl = null;
  let downloadedFilename = null;

  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: async (payload) => {
      sharedPayload = payload;
    },
  });
  URL.createObjectURL = () => {
    createdBlobUrl = "blob:smog-poster-test";
    return createdBlobUrl;
  };
  URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = function () {
    downloadedFilename = this.download;
  };

  try {
    render(
      React.createElement(ShareActionCard, {
        airQuality: {
          location_name: "Mumbai",
          country: "India",
          aqi: 118,
          pm2_5: 42,
          pm10: 76,
          category: "Unhealthy for Sensitive Groups",
          color: "#ea580c",
          best_window: "13:00–16:00",
        },
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Share smog action card/i }));
    await waitFor(() => {
      assert.ok(screen.getByText("Shared smog action card."));
    });
    assert.ok(sharedPayload && sharedPayload.title.includes("Mumbai"));

    fireEvent.click(screen.getByRole("button", { name: /Download community poster/i }));
    assert.equal(createdBlobUrl, "blob:smog-poster-test");
    assert.equal(downloadedFilename, "smog-action-poster.svg");
    assert.ok(screen.getByText("Downloaded printable community smog poster (SVG)."));
  } finally {
    if (originalShareDescriptor) {
      Object.defineProperty(navigator, "share", originalShareDescriptor);
    } else {
      delete navigator.share;
    }
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    dom.window.HTMLAnchorElement.prototype.click = originalAnchorClick;
  }
});

test("HomePage loads air quality advice on geolocation success", async () => {
  const originalGeolocation = navigator.geolocation;
  const originalFetch = globalThis.fetch;

  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: (onOk) => onOk({ coords: { latitude: 19.076, longitude: 72.877 } }),
    },
  });

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      air_quality: {
        location_name: "Mumbai",
        country: "India",
        latitude: 19.076,
        longitude: 72.877,
        aqi: 92,
        pm2_5: 31,
        pm10: 58,
        category: "Moderate",
        color: "#ca8a04",
        symbol: "●",
      },
      advice: {
        summary: "Moderate coastal breeze keeps afternoon air clearer.",
        daily_routines: [],
        indoor_safety: [],
        outdoor_commute: [],
        community_actions: [],
      },
      degraded: false,
      disclaimer: "General environmental guidance only.",
    }),
  });

  try {
    render(React.createElement(HomePage));
    fireEvent.click(screen.getByRole("button", { name: /Use my location/i }));
    await waitFor(() => {
      assert.ok(screen.getByText(/Tailored air quality guidance for Mumbai/i));
    });
  } finally {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: originalGeolocation,
    });
    globalThis.fetch = originalFetch;
  }
});
