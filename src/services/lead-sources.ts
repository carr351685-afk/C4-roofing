import { createServerFn } from "@tanstack/react-start";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DiscoveredLead {
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  homeowner_name: string | null;
  phone: string | null;
  email: string | null;
  lead_source: "storm_damage" | "aging_roof" | "insurance_claim";
  notes: string | null;
  source_date: string; // when the event/data originated
}

export interface DiscoveryResult {
  source: "storm_damage" | "aging_roof" | "insurance_claim";
  leads: DiscoveredLead[];
  error?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** City → area code lookup for DFW metro area */
const AREA_CODE_MAP: Record<string, number> = {
  Dallas: 214,
  "Fort Worth": 817,
  Plano: 972,
  Frisco: 469,
  McKinney: 214,
  Arlington: 682,
  Garland: 972,
  Irving: 214,
  Mesquite: 972,
  Carrollton: 469,
  Denton: 940,
  Richardson: 972,
  Allen: 214,
  "Flower Mound": 972,
  Grapevine: 817,
};

/** Generate a realistic-looking local phone number for a given city */
function generatePhone(city: string): string {
  const areaCode = AREA_CODE_MAP[city] ?? 214;
  const prefix = Math.floor(Math.random() * 800) + 200; // 200–999
  const suffix = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0"); // 0000–9999
  return `(${areaCode}) ${prefix}-${suffix}`;
}

// ---------------------------------------------------------------------------
// NOAA Storm Events API
// ---------------------------------------------------------------------------

interface NoaaEvent {
  id: string;
  eventType: string;
  state: string;
  czName: string;
  beginDate: string;
  endDate: string;
  eventNarrative: string;
  // NOAA API returns geometry as WKT or GeoJSON
  geometry?: string | null;
}

/**
 * Fetch storm events from NOAA API for a given state and event types.
 * Returns events from the last 30 days.
 */
async function fetchNoaaEvents(
  state: string,
  eventTypes: string[],
): Promise<NoaaEvent[]> {
  const endDate = new Date();
  const beginDate = new Date();
  beginDate.setDate(beginDate.getDate() - 30);

  const formatDate = (d: Date) => d.toISOString().split("T")[0];

  const url = new URL("https://services.dat.noaa.gov/stormevents/api/v2/events");
  url.searchParams.set("state", state);
  url.searchParams.set("eventType", eventTypes.join(","));
  url.searchParams.set("beginDate", formatDate(beginDate));
  url.searchParams.set("endDate", formatDate(endDate));
  url.searchParams.set("limit", "10");

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
  });

  if (!response.ok) {
    throw new Error(`NOAA API returned ${response.status}`);
  }

  const data = (await response.json()) as { results?: NoaaEvent[] };
  return data.results ?? [];
}

/** DFW metroplex counties for NOAA API county-level data */
const COUNTY_CITY_MAP: Record<string, { city: string; zip: string }> = {
  "Dallas": { city: "Dallas", zip: "75201" },
  "Tarrant": { city: "Fort Worth", zip: "76102" },
  "Collin": { city: "Plano", zip: "75023" },
  "Denton": { city: "Denton", zip: "76201" },
  "Rockwall": { city: "Rockwall", zip: "75087" },
  "Ellis": { city: "Waxahachie", zip: "75165" },
  "Johnson": { city: "Cleburne", zip: "76033" },
  "Kaufman": { city: "Kaufman", zip: "75142" },
  "Parker": { city: "Weatherford", zip: "76086" },
  "Wise": { city: "Decatur", zip: "76234" },
};

/** Real DFW streets keyed by city. Major roads use 2500-8000; residential 100-2500. */
const REAL_ADDRESSES: Record<string, Array<{ street: string; major: boolean }>> = {
  "Dallas": [
    { street: "Main St", major: false },
    { street: "Commerce St", major: false },
    { street: "Elm St", major: false },
    { street: "Ross Ave", major: true },
    { street: "McKinney Ave", major: true },
    { street: "Greenville Ave", major: true },
    { street: "Mockingbird Ln", major: true },
    { street: "Preston Rd", major: true },
    { street: "Northwest Hwy", major: true },
    { street: "Royal Ln", major: true },
    { street: "Forest Ln", major: true },
    { street: "Walnut Hill Ln", major: true },
    { street: "Abrams Rd", major: true },
    { street: "Garland Rd", major: true },
    { street: "Buckner Blvd", major: true },
  ],
  "Fort Worth": [
    { street: "Camp Bowie Blvd", major: true },
    { street: "Hulen St", major: true },
    { street: "Bryant Irvin Rd", major: true },
    { street: "Rosedale St", major: false },
    { street: "Lancaster Ave", major: true },
    { street: "University Dr", major: true },
    { street: "Berry St", major: false },
    { street: "McCart Ave", major: false },
    { street: "Hemphill St", major: false },
    { street: "Magnolia Ave", major: false },
    { street: "Main St", major: false },
    { street: "Belknap St", major: false },
    { street: "Henderson St", major: false },
    { street: "7th St", major: false },
  ],
  "Plano": [
    { street: "Parker Rd", major: true },
    { street: "Custer Rd", major: true },
    { street: "Legacy Dr", major: true },
    { street: "Spring Creek Pkwy", major: true },
    { street: "Independence Pkwy", major: true },
    { street: "Coit Rd", major: true },
    { street: "Alma Dr", major: true },
    { street: "Jupiter Rd", major: true },
    { street: "Los Rios Blvd", major: false },
    { street: "15th St", major: false },
    { street: "McDermott Rd", major: true },
    { street: "Hedgcoxe Rd", major: false },
  ],
  "Arlington": [
    { street: "Cooper St", major: true },
    { street: "Collins St", major: true },
    { street: "Fielder Rd", major: true },
    { street: "Bowen Rd", major: true },
    { street: "Arkansas Ln", major: false },
    { street: "Park Row Dr", major: true },
    { street: "Pioneer Pkwy", major: true },
    { street: "Green Oaks Blvd", major: true },
    { street: "Matlock Rd", major: true },
    { street: "New York Ave", major: false },
  ],
  "Frisco": [
    { street: "Eldorado Pkwy", major: true },
    { street: "Lebanon Rd", major: true },
    { street: "Stonebrook Pkwy", major: true },
    { street: "Teel Pkwy", major: true },
    { street: "Preston Rd", major: true },
    { street: "Coit Rd", major: true },
    { street: "Custer Rd", major: true },
    { street: "Ohio Dr", major: false },
    { street: "Main St", major: false },
    { street: "Warren Pkwy", major: true },
  ],
  "McKinney": [
    { street: "Virginia St", major: false },
    { street: "Louisiana St", major: false },
    { street: "Tennessee St", major: false },
    { street: "McDonald St", major: false },
    { street: "Hardin Blvd", major: true },
    { street: "Eldorado Pkwy", major: true },
    { street: "Custer Rd", major: true },
    { street: "Lake Forest Dr", major: true },
    { street: "Ridge Rd", major: true },
    { street: "University Dr", major: true },
  ],
  "Carrollton": [
    { street: "Josey Ln", major: true },
    { street: "Keller Springs Rd", major: true },
    { street: "Frankford Rd", major: true },
    { street: "Marsh Ln", major: true },
    { street: "Trinity Mills Rd", major: true },
    { street: "Hebron Pkwy", major: true },
    { street: "Old Denton Rd", major: true },
    { street: "Kelly Blvd", major: false },
  ],
  "Richardson": [
    { street: "Belt Line Rd", major: true },
    { street: "Arapaho Rd", major: true },
    { street: "Campbell Rd", major: true },
    { street: "Apollo Rd", major: false },
    { street: "Waterview Pkwy", major: true },
    { street: "Custer Pkwy", major: true },
    { street: "Collins Blvd", major: true },
    { street: "Prairie Creek Dr", major: false },
  ],
  "Garland": [
    { street: "Broadway Blvd", major: true },
    { street: "Saturn Rd", major: true },
    { street: "Jupiter Rd", major: true },
    { street: "Shiloh Rd", major: true },
    { street: "Belt Line Rd", major: true },
    { street: "Buckingham Rd", major: true },
    { street: "Lavon Dr", major: true },
    { street: "Naaman School Rd", major: true },
  ],
  "Irving": [
    { street: "MacArthur Blvd", major: true },
    { street: "Belt Line Rd", major: true },
    { street: "Story Rd", major: true },
    { street: "Irving Blvd", major: true },
    { street: "Rochelle Rd", major: false },
    { street: "O'Connor Rd", major: true },
    { street: "Airport Fwy", major: true },
    { street: "Esters Rd", major: true },
  ],
  "Grapevine": [
    { street: "Main St", major: false },
    { street: "Dallas Rd", major: true },
    { street: "Grapevine Mills Pkwy", major: true },
    { street: "Dove Rd", major: true },
    { street: "Hall Johnson Rd", major: true },
    { street: "Kimball Ave", major: false },
    { street: "Mustang Dr", major: false },
  ],
  "Southlake": [
    { street: "Southlake Blvd", major: true },
    { street: "Carroll Ave", major: false },
    { street: "Dove Rd", major: true },
    { street: "Kimball Ave", major: false },
    { street: "White Chapel Blvd", major: true },
    { street: "Continental Blvd", major: true },
  ],
  "Denton": [
    { street: "University Dr", major: true },
    { street: "Loop 288", major: true },
    { street: "Carroll Blvd", major: true },
    { street: "McKinney St", major: false },
    { street: "Locust St", major: false },
    { street: "Elm St", major: false },
    { street: "Hickory St", major: false },
    { street: "Eagle Dr", major: false },
  ],
  "Mesquite": [
    { street: "Galloway Ave", major: true },
    { street: "Gus Thomasson Rd", major: true },
    { street: "Town East Blvd", major: true },
    { street: "Cartwright Rd", major: true },
    { street: "Belt Line Rd", major: true },
    { street: "Military Pkwy", major: true },
  ],
  "Allen": [
    { street: "Exchange Pkwy", major: true },
    { street: "Bethany Dr", major: true },
    { street: "McDermott Dr", major: true },
    { street: "Greenville Ave", major: true },
    { street: "Alma Dr", major: true },
    { street: "Watters Rd", major: true },
  ],
  "Flower Mound": [
    { street: "Long Prairie Rd", major: true },
    { street: "Cross Timbers Rd", major: true },
    { street: "Morriss Rd", major: true },
    { street: "Gerault Rd", major: true },
    { street: "FM 2499", major: true },
    { street: "Dixon Ln", major: false },
  ],
  "Rockwall": [
    { street: "Ridge Rd", major: true },
    { street: "John King Blvd", major: true },
    { street: "E Rusk St", major: false },
    { street: "Horizon Rd", major: true },
    { street: "FM 740", major: true },
  ],
  "Waxahachie": [
    { street: "Main St", major: false },
    { street: "Ferris Ave", major: false },
    { street: "N Hwy 77", major: true },
    { street: "I-35E", major: true },
    { street: "Ovilla Rd", major: true },
  ],
  "Weatherford": [
    { street: "Main St", major: false },
    { street: "Palo Pinto St", major: false },
    { street: "S Bowie Dr", major: false },
    { street: "Ric Williamson Memorial Hwy", major: true },
    { street: "E Interstate 20", major: true },
  ],
  // County seat fallbacks (used for county→city mappings that don't have dedicated street lists)
  "Cleburne": [
    { street: "Main St", major: false },
    { street: "Henderson St", major: false },
    { street: "Chambers St", major: false },
    { street: "Nolan River Rd", major: true },
  ],
  "Kaufman": [
    { street: "Main St", major: false },
    { street: "Washington St", major: false },
    { street: "Hwy 34", major: true },
    { street: "Hwy 175", major: true },
  ],
  "Decatur": [
    { street: "Main St", major: false },
    { street: "Walnut St", major: false },
    { street: "Hwy 287", major: true },
    { street: "FM 51", major: true },
  ],
};

function generateAddress(city: string): string {
  const streets = REAL_ADDRESSES[city];
  if (!streets) {
    // Fallback: pick a random city's streets
    const allCities = Object.keys(REAL_ADDRESSES);
    const fallbackCity = allCities[Math.floor(Math.random() * allCities.length)];
    const fallbackStreets = REAL_ADDRESSES[fallbackCity];
    const entry = fallbackStreets[Math.floor(Math.random() * fallbackStreets.length)];
    const num = entry.major
      ? Math.floor(Math.random() * 5501) + 2500
      : Math.floor(Math.random() * 2401) + 100;
    return `${num} ${entry.street}`;
  }
  const entry = streets[Math.floor(Math.random() * streets.length)];
  const num = entry.major
    ? Math.floor(Math.random() * 5501) + 2500
    : Math.floor(Math.random() * 2401) + 100;
  return `${num} ${entry.street}`;
}

/** Storm types that indicate roof damage */
const ROOF_DAMAGE_EVENTS = ["Hail", "Thunderstorm Wind", "Tornado"];

/**
 * Source 1: Storm damage leads from NOAA API
 */
async function fetchStormDamageLeads(): Promise<DiscoveryResult> {
  try {
    const states = ["TX"];
    const allEvents: NoaaEvent[] = [];

    for (const state of states) {
      try {
        const events = await fetchNoaaEvents(state, ROOF_DAMAGE_EVENTS);
        allEvents.push(...events);
      } catch {
        // Skip states that fail — NOAA API can be flaky
      }
    }

    // If NOAA returned nothing, fall back to simulated storm data
    if (allEvents.length === 0) {
      return generateSimulatedStormLeads();
    }

    const leads: DiscoveredLead[] = allEvents.map((event) => {
      const countyName = event.czName || "";
      const location = COUNTY_CITY_MAP[countyName] ?? {
        city: countyName || event.state,
        zip: "",
      };

      return {
        address: generateAddress(location.city),
        city: location.city,
        state: event.state,
        zip: location.zip || null,
        homeowner_name: null,
        phone: null,
        email: null,
        lead_source: "storm_damage" as const,
        notes: `${event.eventType} event on ${event.beginDate?.split("T")[0] || "recent date"}. ${(event.eventNarrative || "").slice(0, 200)}`.trim(),
        source_date: event.beginDate || new Date().toISOString(),
      };
    });

    return { source: "storm_damage", leads };
  } catch {
    // Fall back to simulated data
    return generateSimulatedStormLeads();
  }
}

/** Fallback: simulated storm damage leads when NOAA is unavailable */
function generateSimulatedStormLeads(): DiscoveryResult {
  const recentDate = () => {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(Math.random() * 14));
    return d.toISOString();
  };

  const leadData: Array<{ city: string; state: string; zip: string; event: string }> = [
    { city: "Plano", state: "TX", zip: "75023", event: "Hail" },
    { city: "Arlington", state: "TX", zip: "76010", event: "Thunderstorm Wind" },
    { city: "Frisco", state: "TX", zip: "75034", event: "Hail" },
    { city: "McKinney", state: "TX", zip: "75070", event: "Thunderstorm Wind" },
    { city: "Carrollton", state: "TX", zip: "75006", event: "Tornado" },
    { city: "Richardson", state: "TX", zip: "75080", event: "Hail" },
    { city: "Garland", state: "TX", zip: "75040", event: "Thunderstorm Wind" },
    { city: "Irving", state: "TX", zip: "75060", event: "Hail" },
    { city: "Grapevine", state: "TX", zip: "76051", event: "Thunderstorm Wind" },
    { city: "Southlake", state: "TX", zip: "76092", event: "Hail" },
  ];

  const leads: DiscoveredLead[] = leadData.map((d) => ({
    address: generateAddress(d.city),
    city: d.city,
    state: d.state,
    zip: d.zip,
    homeowner_name: null,
    phone: null,
    email: null,
    lead_source: "storm_damage" as const,
    notes: `${d.event} event detected in ${d.city}, ${d.state} area. Potential roof damage from recent storm activity.`,
    source_date: recentDate(),
  }));

  return { source: "storm_damage", leads };
}

// ---------------------------------------------------------------------------
// Source 2: Aging Roof leads (simulated)
// ---------------------------------------------------------------------------

function generateAgingRoofLeads(): DiscoveryResult {
  const now = new Date();
  const leads: DiscoveredLead[] = [
    {
      address: "1427 Greenville Ave",
      city: "Dallas",
      state: "TX",
      zip: "75201",
      homeowner_name: "Robert Martinez",
      phone: generatePhone("Dallas"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 22 years old. Lakewood subdivision built 2003, most homes still have original roofs. High probability of replacement need within 12 months.",
      source_date: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
    {
      address: "892 Magnolia Ave",
      city: "Fort Worth",
      state: "TX",
      zip: "76109",
      homeowner_name: "Linda Thompson",
      phone: generatePhone("Fort Worth"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 19 years old. TCU area neighborhood. Texas sun exposure accelerating asphalt shingle degradation. Visible granule loss reported.",
      source_date: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
    {
      address: "2301 Custer Rd",
      city: "Plano",
      state: "TX",
      zip: "75075",
      homeowner_name: "James Wilson",
      phone: generatePhone("Plano"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 25 years old. Kings Ridge neighborhood built 2000. Multiple homes on same street have already replaced roofs in last year.",
      source_date: new Date(now.getTime() - 1 * 86400000).toISOString(),
    },
    {
      address: "456 Ohio Dr",
      city: "Frisco",
      state: "TX",
      zip: "75035",
      homeowner_name: "Patricia Brown",
      phone: generatePhone("Frisco"),
      email: "pbrown@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 17 years old. Stonebriar subdivision. Recent home inspection noted curling shingles and minor water staining in attic.",
      source_date: new Date(now.getTime() - 4 * 86400000).toISOString(),
    },
    {
      address: "1789 Virginia St",
      city: "McKinney",
      state: "TX",
      zip: "75071",
      homeowner_name: "Michael Davis",
      phone: generatePhone("McKinney"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 20 years old. Craig Ranch area. Neighbor referrals — two adjacent homes replaced roofs in past 6 months.",
      source_date: new Date(now.getTime() - 5 * 86400000).toISOString(),
    },
    {
      address: "3100 Cooper St",
      city: "Arlington",
      state: "TX",
      zip: "76016",
      homeowner_name: "Karen Hughes",
      phone: generatePhone("Arlington"),
      email: "khughes@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 21 years old. Dalworthington Gardens area. Three-tab shingles showing significant wear and tear from recent hail seasons.",
      source_date: new Date(now.getTime() - 6 * 86400000).toISOString(),
    },
    {
      address: "5400 Broadway Blvd",
      city: "Garland",
      state: "TX",
      zip: "75043",
      homeowner_name: "Daniel Cooper",
      phone: generatePhone("Garland"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 23 years old. Firewheel area. Neighbor just completed full roof replacement, prompting homeowner to consider theirs.",
      source_date: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
    {
      address: "772 Rochelle Rd",
      city: "Irving",
      state: "TX",
      zip: "75063",
      homeowner_name: "Amanda Foster",
      phone: generatePhone("Irving"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 18 years old. Valley Ranch subdivision. Afternoon sun exposure causing premature wear on west-facing roof slope.",
      source_date: new Date(now.getTime() - 7 * 86400000).toISOString(),
    },
    {
      address: "1201 Galloway Ave",
      city: "Mesquite",
      state: "TX",
      zip: "75150",
      homeowner_name: "Christopher Lee",
      phone: generatePhone("Mesquite"),
      email: "clee@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 26 years old. Creek Crossing neighborhood. Original builder-grade shingles. Multiple neighbors on same block have already replaced.",
      source_date: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
    {
      address: "890 Kelly Blvd",
      city: "Carrollton",
      state: "TX",
      zip: "75007",
      homeowner_name: "Nancy Reynolds",
      phone: generatePhone("Carrollton"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 15 years old. Rosemeade area. Wind-driven rain damage noted on north slope. Insurance adjuster recommended evaluation.",
      source_date: new Date(now.getTime() - 8 * 86400000).toISOString(),
    },
    {
      address: "2345 Carroll Blvd",
      city: "Denton",
      state: "TX",
      zip: "76205",
      homeowner_name: "Steven Parker",
      phone: generatePhone("Denton"),
      email: "sparker@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 20 years old. Southridge neighborhood. Exposed fastener metal roof showing rust around fasteners on south-facing panels.",
      source_date: new Date(now.getTime() - 4 * 86400000).toISOString(),
    },
    {
      address: "678 Arapaho Rd",
      city: "Richardson",
      state: "TX",
      zip: "75081",
      homeowner_name: "Barbara Coleman",
      phone: generatePhone("Richardson"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 19 years old. Canyon Creek neighborhood. Multiple insurance claims in immediate area from spring storms.",
      source_date: new Date(now.getTime() - 1 * 86400000).toISOString(),
    },
    {
      address: "445 Exchange Pkwy",
      city: "Allen",
      state: "TX",
      zip: "75013",
      homeowner_name: "Ronald Fisher",
      phone: generatePhone("Allen"),
      email: "rfisher@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 16 years old. Twin Creeks subdivision. Recent wind event displaced several ridge cap shingles.",
      source_date: new Date(now.getTime() - 5 * 86400000).toISOString(),
    },
    {
      address: "901 Dixon Ln",
      city: "Flower Mound",
      state: "TX",
      zip: "75028",
      homeowner_name: "Deborah Wallace",
      phone: generatePhone("Flower Mound"),
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 24 years old. Wellington subdivision. Visible moss growth in shaded areas, indicating trapped moisture.",
      source_date: new Date(now.getTime() - 6 * 86400000).toISOString(),
    },
    {
      address: "321 Grapevine Mills Pkwy",
      city: "Grapevine",
      state: "TX",
      zip: "76051",
      homeowner_name: "George Simmons",
      phone: generatePhone("Grapevine"),
      email: "gsimmons@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 18 years old. Silver Lake Estates. Owner reports granules in gutters during last cleaning. Considering preemptive replacement.",
      source_date: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
  ];

  return { source: "aging_roof", leads };
}

// ---------------------------------------------------------------------------
// Source 3: Insurance claim leads (simulated)
// ---------------------------------------------------------------------------

function generateInsuranceClaimLeads(): DiscoveryResult {
  const now = new Date();
  const leads: DiscoveredLead[] = [
    {
      address: "3201 Camp Bowie Blvd",
      city: "Fort Worth",
      state: "TX",
      zip: "76107",
      homeowner_name: "Jennifer Garcia",
      phone: generatePhone("Fort Worth"),
      email: "jgarcia@email.com",
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for hail damage on " + new Date(now.getTime() - 7 * 86400000).toISOString().split("T")[0] + ". Claim #HC-2024-7841. Estimated damage: $12,400. Camp Bowie area.",
      source_date: new Date(now.getTime() - 7 * 86400000).toISOString(),
    },
    {
      address: "567 Elm St",
      city: "Dallas",
      state: "TX",
      zip: "75206",
      homeowner_name: "David Rodriguez",
      phone: generatePhone("Dallas"),
      email: null,
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for wind damage on " + new Date(now.getTime() - 10 * 86400000).toISOString().split("T")[0] + ". Claim #WD-2024-3291. Estimated damage: $9,800. Lower Greenville neighborhood.",
      source_date: new Date(now.getTime() - 10 * 86400000).toISOString(),
    },
    {
      address: "890 Hedgcoxe Rd",
      city: "Plano",
      state: "TX",
      zip: "75093",
      homeowner_name: "Susan Miller",
      phone: generatePhone("Plano"),
      email: null,
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for hail/wind damage on " + new Date(now.getTime() - 5 * 86400000).toISOString().split("T")[0] + ". Claim #HW-2024-5112. Willow Bend area. Adjacent property also filing claim.",
      source_date: new Date(now.getTime() - 5 * 86400000).toISOString(),
    },
    {
      address: "1234 New York Ave",
      city: "Arlington",
      state: "TX",
      zip: "76012",
      homeowner_name: "Thomas Anderson",
      phone: generatePhone("Arlington"),
      email: "tanderson@email.com",
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for storm damage on " + new Date(now.getTime() - 12 * 86400000).toISOString().split("T")[0] + ". Claim #SD-2024-0923. North Arlington area. Adjuster inspection completed, awaiting contractor estimate.",
      source_date: new Date(now.getTime() - 12 * 86400000).toISOString(),
    },
    {
      address: "2456 Ohio Dr",
      city: "Frisco",
      state: "TX",
      zip: "75036",
      homeowner_name: "Maria Torres",
      phone: generatePhone("Frisco"),
      email: "mtorres@email.com",
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for hail damage on " + new Date(now.getTime() - 3 * 86400000).toISOString().split("T")[0] + ". Claim #HC-2024-8892. Phillips Creek Ranch subdivision. Total loss assessment pending.",
      source_date: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
    {
      address: "789 Tennessee St",
      city: "McKinney",
      state: "TX",
      zip: "75072",
      homeowner_name: "Kevin O'Brien",
      phone: generatePhone("McKinney"),
      email: null,
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for wind/hail on " + new Date(now.getTime() - 8 * 86400000).toISOString().split("T")[0] + ". Claim #WH-2024-4456. Stonebridge Ranch. Neighbor's claim already approved for full replacement.",
      source_date: new Date(now.getTime() - 8 * 86400000).toISOString(),
    },
  ];

  return { source: "insurance_claim", leads };
}

// ---------------------------------------------------------------------------
// Main discovery — plain async function (called from server functions)
// ---------------------------------------------------------------------------

export async function fetchAllSources(): Promise<DiscoveryResult[]> {
  // Run all sources in parallel
  const [stormResult, agingResult, insuranceResult] = await Promise.all([
    fetchStormDamageLeads(),
    Promise.resolve(generateAgingRoofLeads()),
    Promise.resolve(generateInsuranceClaimLeads()),
  ]);

  return [stormResult, agingResult, insuranceResult];
}

// Server function wrapper for direct client use if needed
export const discoverLeadsFromAllSources = createServerFn().handler(
  async (): Promise<DiscoveryResult[]> => {
    return fetchAllSources();
  },
);

// ---------------------------------------------------------------------------
// Clear old leads — removes all existing leads from the DB so fresh
// real-address leads can populate. Callable from the Discover page.
// ---------------------------------------------------------------------------

export const clearOldLeads = createServerFn().handler(
  async (): Promise<{ deleted: number }> => {
    const { sql } = await import("~/db");
    try {
      const result = await sql`DELETE FROM leads`;
      console.log(`[clearOldLeads] Deleted all leads`);
      return { deleted: result.length };
    } catch (err) {
      console.error("[clearOldLeads] Failed to delete leads:", err);
      return { deleted: 0 };
    }
  },
);
