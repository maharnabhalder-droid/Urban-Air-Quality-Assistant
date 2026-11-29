/** Deterministic band-specific fallback advice when Gemini is unavailable. */

/**
 * Build routine suggestions tailored to AQI severity and commute mode.
 * @param {object} airQuality
 * @param {object} profile
 */
function buildRoutineItems(airQuality, profile) {
  const isSevere = Number(airQuality?.aqi || 0) > 150;
  const bestWin = airQuality?.best_window || "mid-afternoon (13:00–15:00)";
  const avoidWin = airQuality?.avoid_window || "early morning and late evening";
  const isWfh = profile?.commute_mode === "work_from_home";
  const openCommute =
    profile?.commute_mode === "walking" ||
    profile?.commute_mode === "cycling" ||
    profile?.commute_mode === "two_wheeler";

  const commuteItem = isWfh
    ? {
        title: "Keep remote workdays draft-sealed and errand-free",
        action: `Stay indoors during ${avoidWin} and combine any brief local errands into ${bestWin}.`,
        impact:
          "Eliminates daily traffic exposure and removes a full commuter trip from city roads.",
        category_tag: "transit_swap",
      }
    : {
        title: openCommute
          ? "Wear a snug N95/KF94 mask on open commutes"
          : "Use recirculate mode on enclosed commutes",
        action:
          profile?.commute_mode === "car"
            ? "Set cabin ventilation to recirculate in heavy traffic and avoid idling while waiting."
            : "Use a well-fitted N95/KF94 mask during roadside travel and choose side streets away from diesel traffic.",
        impact:
          "Cuts direct roadside PM2.5 exposure while reducing stop-and-go exhaust along busy corridors.",
        category_tag: "transit_swap",
      };

  return [
    {
      title: isSevere
        ? "Time errands for the cleanest window"
        : "Plan outdoor activity in cleaner hours",
      action: `Schedule essential walks or errands around ${bestWin}, and minimize time outside during ${avoidWin}.`,
      impact:
        "Avoids peak winter inversion buildup when fine particles sit closest to street level.",
      category_tag: "shift_window",
    },
    commuteItem,
    {
      title:
        profile?.household !== "general"
          ? "Keep vulnerable family routines indoors"
          : "Move exercise indoors today",
      action: isSevere
        ? "Replace outdoor play or brisk workouts with indoor stretching or quiet games for children and seniors."
        : "Keep high-exertion workouts light outdoors and watch for coughing or eye irritation.",
      impact:
        "Lower breathing rates indoors reduce the volume of fine particles reaching deep airways.",
      category_tag: "shift_window",
    },
  ];
}

/**
 * Build indoor air hack suggestions tailored to home setup and budget.
 * @param {object} profile
 */
function buildIndoorItems(profile) {
  const hasPurifier =
    profile?.home_type === "purifier_available" || profile?.home_type === "ac_and_purifier";
  return [
    {
      title: hasPurifier
        ? "Run your purifier in the main living room"
        : "Create a low-cost clean-air room",
      action: hasPurifier
        ? "Keep doors closed in one primary room and run the purifier continuously on medium-high during peak smog."
        : profile?.budget === "low"
          ? "Pick one bedroom, close windows tightly, and place damp towels along bottom door gaps to block drafts."
          : "Use a compact HEPA purifier or a DIY box-fan with a MERV-13 filter in your sleeping room.",
      impact:
        "Concentrates filtration in the space where your family spends the most hours, lowering indoor haze.",
      category_tag: hasPurifier ? "hepa_purifier" : "seal_drafts",
    },
    {
      title: "Ventilate kitchens while cooking",
      action:
        "Turn on your exhaust fan or crack a kitchen window briefly while frying, and keep lids on pots.",
      impact:
        "Prevents indoor cooking particles from adding to outdoor smog trapped inside the home.",
      category_tag: "clean_cooking",
    },
    {
      title: "Wet-mop instead of dry sweeping",
      action:
        "Damp-wipe hard floors and window sills with a wet cloth instead of dry brooming or burning incense.",
      impact:
        "Captures settled dust without kicking fine particles back into indoor breathing zones.",
      category_tag: "seal_drafts",
    },
  ];
}

/**
 * Build deterministic schema-valid smog guidance for any AQI band.
 * @param {object} airQuality
 * @param {object} profile
 * @returns {{ daily_routines: object[], indoor_hacks: object[], sustainable_alternatives: object[] }}
 */
export function getFallbackAdvice(airQuality, profile) {
  return {
    daily_routines: buildRoutineItems(airQuality, profile),
    indoor_hacks: buildIndoorItems(profile),
    sustainable_alternatives: [
      {
        title: "Neighborhood no-burning pledge",
        action:
          "Coordinate with neighbors and building staff to compost dry leaves and never burn trash this week.",
        impact: "Eliminates concentrated local smoke plumes that spike neighborhood PM2.5.",
        category_tag: "clean_cooking",
      },
      {
        title: "Shift one trip to metro, bus, or carpool",
        action:
          "Combine school runs or office commutes with a neighbor, or switch one short trip to public transit.",
        impact:
          "Directly lowers tailpipe emissions and eases traffic congestion during stagnant winter air.",
        category_tag: "transit_swap",
      },
      {
        title: "Favor electric or induction appliances",
        action:
          "Use an electric kettle, pressure cooker, or induction cooktop when possible to avoid open flames.",
        impact: "Reduces both indoor combustion byproducts and neighborhood fuel emissions.",
        category_tag: "clean_cooking",
      },
    ],
  };
}
