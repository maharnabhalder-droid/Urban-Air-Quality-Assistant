/**
 * Deterministic band-specific fallback advice when Gemini is unavailable.
 * Matches AdviceSectionsSchema so live AQI is always preserved.
 * @param {object} airQuality
 * @param {object} profile
 */
export function getFallbackAdvice(airQuality, profile) {
  const aqi = Number(airQuality?.aqi || 0);
  const bestWin = airQuality?.best_window || "mid-afternoon (13:00–15:00)";
  const avoidWin = airQuality?.avoid_window || "early morning and late evening";
  const isSevere = aqi > 150;
  const isSensitiveHousehold = profile?.household && profile.household !== "general";
  const hasPurifier =
    profile?.home_type === "purifier_available" ||
    profile?.home_type === "ac_and_purifier";

  const routines = [
    {
      title: isSevere ? "Time errands for the cleanest window" : "Plan outdoor activity in cleaner hours",
      action: `Schedule essential walks or errands around ${bestWin}, and minimize time outside during ${avoidWin}.`,
      impact: "Avoids peak winter inversion buildup when fine particles sit closest to street level, lowering daily inhalation without extra cost.",
    },
    {
      title:
        profile?.commute_mode === "walking" || profile?.commute_mode === "cycling" || profile?.commute_mode === "two_wheeler"
          ? "Wear a snug N95/KF94 mask on open commutes"
          : "Use recirculate mode on enclosed commutes",
      action:
        profile?.commute_mode === "car"
          ? "Set cabin ventilation to recirculate in heavy traffic and avoid idling while waiting."
          : "Use a well-fitted N95/KF94 mask during roadside travel and choose side streets away from diesel traffic.",
      impact: "Cuts direct roadside PM2.5 exposure while reducing stop-and-go exhaust along busy corridors.",
    },
    {
      title: isSensitiveHousehold ? "Keep vulnerable family routines indoors" : "Move exercise indoors today",
      action: isSevere
        ? "Replace outdoor play or brisk workouts with indoor stretching or quiet games, especially for children, seniors, or asthma-sensitive members."
        : "Keep high-exertion workouts light outdoors and watch for coughing or eye irritation.",
      impact: "Lower breathing rates indoors reduce the volume of fine particles reaching deep airways.",
    },
  ];

  const indoor = [
    {
      title: hasPurifier ? "Run your purifier in the main living room" : "Create a low-cost clean-air room",
      action: hasPurifier
        ? "Keep doors closed in one primary room and run the purifier continuously on medium-high during peak smog hours."
        : profile?.budget === "low"
          ? "Pick one bedroom, close windows tightly, and place damp towels along bottom door gaps to block drafts."
          : "Consider a compact HEPA purifier or a DIY box-fan with a MERV-13 filter for your sleeping room.",
      impact: "Concentrates filtration in the space where your family spends the most hours, noticeably lowering indoor haze.",
    },
    {
      title: "Ventilate kitchens while cooking",
      action: "Turn on your exhaust fan or crack a kitchen window briefly while frying, and keep lids on pots to reduce indoor smoke and steam.",
      impact: "Prevents indoor cooking particles from adding to outdoor smog trapped inside the home.",
    },
    {
      title: "Wet-mop instead of dry sweeping",
      action: "Damp-wipe hard floors and window sills with a wet cloth instead of dry brooming or using incense and candles.",
      impact: "Captures settled dust without kicking fine particles back into indoor breathing zones.",
    },
  ];

  const sustainable = [
    {
      title: "Neighborhood no-burning pledge",
      action: "Coordinate with neighbors and building staff to compost or bag dry leaves and never burn trash or garden waste this week.",
      impact: "Eliminates concentrated local smoke plumes that spike neighborhood PM2.5 and harm nearby families.",
    },
    {
      title: "Shift one trip to metro, bus, or carpool",
      action: "Combine school runs or office commutes with a neighbor, or switch one short motorised trip to public transit.",
      impact: "Directly lowers tailpipe emissions and eases traffic congestion during stagnant winter air.",
    },
    {
      title: "Favor electric or induction appliances",
      action: "Use an electric kettle, pressure cooker, or induction cooktop when possible to shorten cooking time and avoid open flames.",
      impact: "Reduces both indoor combustion byproducts and neighborhood fuel emissions.",
    },
  ];

  return {
    daily_routines: routines,
    indoor_hacks: indoor,
    sustainable_alternatives: sustainable,
  };
}
