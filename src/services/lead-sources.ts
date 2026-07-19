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

/** Street names for generating addresses */
const STREETS = [
  "Oak", "Maple", "Cedar", "Pine", "Elm", "Birch", "Walnut", "Cherry",
  "Willow", "Ash", "Magnolia", "Cypress", "Hickory", "Spruce", "Laurel",
];

const STREET_TYPES = ["St", "Ave", "Dr", "Ln", "Ct", "Blvd", "Way", "Cir"];

function generateAddress(city: string): string {
  const num = Math.floor(Math.random() * 9000) + 100;
  const street = STREETS[Math.floor(Math.random() * STREETS.length)];
  const type = STREET_TYPES[Math.floor(Math.random() * STREET_TYPES.length)];
  return `${num} ${street} ${type}`;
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
      address: "1427 Magnolia Dr",
      city: "Dallas",
      state: "TX",
      zip: "75201",
      homeowner_name: "Robert Martinez",
      phone: "(214) 555-0142",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 22 years old. Lakewood subdivision built 2003, most homes still have original roofs. High probability of replacement need within 12 months.",
      source_date: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
    {
      address: "892 Cypress Ave",
      city: "Fort Worth",
      state: "TX",
      zip: "76109",
      homeowner_name: "Linda Thompson",
      phone: "(817) 555-0178",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 19 years old. TCU area neighborhood. Texas sun exposure accelerating asphalt shingle degradation. Visible granule loss reported.",
      source_date: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
    {
      address: "2301 Birch Ln",
      city: "Plano",
      state: "TX",
      zip: "75075",
      homeowner_name: "James Wilson",
      phone: "(972) 555-0192",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 25 years old. Kings Ridge neighborhood built 2000. Multiple homes on same street have already replaced roofs in last year.",
      source_date: new Date(now.getTime() - 1 * 86400000).toISOString(),
    },
    {
      address: "456 Walnut Ct",
      city: "Frisco",
      state: "TX",
      zip: "75035",
      homeowner_name: "Patricia Brown",
      phone: "(469) 555-0134",
      email: "pbrown@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 17 years old. Stonebriar subdivision. Recent home inspection noted curling shingles and minor water staining in attic.",
      source_date: new Date(now.getTime() - 4 * 86400000).toISOString(),
    },
    {
      address: "1789 Elm St",
      city: "McKinney",
      state: "TX",
      zip: "75071",
      homeowner_name: "Michael Davis",
      phone: "(214) 555-0156",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 20 years old. Craig Ranch area. Neighbor referrals — two adjacent homes replaced roofs in past 6 months.",
      source_date: new Date(now.getTime() - 5 * 86400000).toISOString(),
    },
    {
      address: "3100 Cedar Ridge Dr",
      city: "Arlington",
      state: "TX",
      zip: "76016",
      homeowner_name: "Karen Hughes",
      phone: "(682) 555-0189",
      email: "khughes@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 21 years old. Dalworthington Gardens area. Three-tab shingles showing significant wear and tear from recent hail seasons.",
      source_date: new Date(now.getTime() - 6 * 86400000).toISOString(),
    },
    {
      address: "5400 Lakewood Blvd",
      city: "Garland",
      state: "TX",
      zip: "75043",
      homeowner_name: "Daniel Cooper",
      phone: "(972) 555-0201",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 23 years old. Firewheel area. Neighbor just completed full roof replacement, prompting homeowner to consider theirs.",
      source_date: new Date(now.getTime() - 2 * 86400000).toISOString(),
    },
    {
      address: "772 Parkview Ln",
      city: "Irving",
      state: "TX",
      zip: "75063",
      homeowner_name: "Amanda Foster",
      phone: "(214) 555-0215",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 18 years old. Valley Ranch subdivision. Afternoon sun exposure causing premature wear on west-facing roof slope.",
      source_date: new Date(now.getTime() - 7 * 86400000).toISOString(),
    },
    {
      address: "1201 Mesquite Ridge",
      city: "Mesquite",
      state: "TX",
      zip: "75150",
      homeowner_name: "Christopher Lee",
      phone: "(972) 555-0223",
      email: "clee@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 26 years old. Creek Crossing neighborhood. Original builder-grade shingles. Multiple neighbors on same block have already replaced.",
      source_date: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
    {
      address: "890 Hickory Hills Dr",
      city: "Carrollton",
      state: "TX",
      zip: "75007",
      homeowner_name: "Nancy Reynolds",
      phone: "(469) 555-0231",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 15 years old. Rosemeade area. Wind-driven rain damage noted on north slope. Insurance adjuster recommended evaluation.",
      source_date: new Date(now.getTime() - 8 * 86400000).toISOString(),
    },
    {
      address: "2345 Oak Grove Ln",
      city: "Denton",
      state: "TX",
      zip: "76205",
      homeowner_name: "Steven Parker",
      phone: "(940) 555-0245",
      email: "sparker@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 20 years old. Southridge neighborhood. Exposed fastener metal roof showing rust around fasteners on south-facing panels.",
      source_date: new Date(now.getTime() - 4 * 86400000).toISOString(),
    },
    {
      address: "678 Preston Rd",
      city: "Richardson",
      state: "TX",
      zip: "75081",
      homeowner_name: "Barbara Coleman",
      phone: "(972) 555-0259",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 19 years old. Canyon Creek neighborhood. Multiple insurance claims in immediate area from spring storms.",
      source_date: new Date(now.getTime() - 1 * 86400000).toISOString(),
    },
    {
      address: "445 Angel Pkwy",
      city: "Allen",
      state: "TX",
      zip: "75013",
      homeowner_name: "Ronald Fisher",
      phone: "(214) 555-0263",
      email: "rfisher@email.com",
      lead_source: "aging_roof",
      notes: "Roof approx. 16 years old. Twin Creeks subdivision. Recent wind event displaced several ridge cap shingles.",
      source_date: new Date(now.getTime() - 5 * 86400000).toISOString(),
    },
    {
      address: "901 Flower Mound Rd",
      city: "Flower Mound",
      state: "TX",
      zip: "75028",
      homeowner_name: "Deborah Wallace",
      phone: "(972) 555-0277",
      email: null,
      lead_source: "aging_roof",
      notes: "Roof approx. 24 years old. Wellington subdivision. Visible moss growth in shaded areas, indicating trapped moisture.",
      source_date: new Date(now.getTime() - 6 * 86400000).toISOString(),
    },
    {
      address: "321 Grapevine Mills Blvd",
      city: "Grapevine",
      state: "TX",
      zip: "76051",
      homeowner_name: "George Simmons",
      phone: "(817) 555-0285",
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
      address: "3201 Pine Blvd",
      city: "Fort Worth",
      state: "TX",
      zip: "76107",
      homeowner_name: "Jennifer Garcia",
      phone: "(817) 555-0183",
      email: "jgarcia@email.com",
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for hail damage on " + new Date(now.getTime() - 7 * 86400000).toISOString().split("T")[0] + ". Claim #HC-2024-7841. Estimated damage: $12,400. Camp Bowie area.",
      source_date: new Date(now.getTime() - 7 * 86400000).toISOString(),
    },
    {
      address: "567 Cedar Way",
      city: "Dallas",
      state: "TX",
      zip: "75206",
      homeowner_name: "David Rodriguez",
      phone: "(214) 555-0147",
      email: null,
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for wind damage on " + new Date(now.getTime() - 10 * 86400000).toISOString().split("T")[0] + ". Claim #WD-2024-3291. Estimated damage: $9,800. Lower Greenville neighborhood.",
      source_date: new Date(now.getTime() - 10 * 86400000).toISOString(),
    },
    {
      address: "890 Hickory Dr",
      city: "Plano",
      state: "TX",
      zip: "75093",
      homeowner_name: "Susan Miller",
      phone: "(972) 555-0165",
      email: null,
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for hail/wind damage on " + new Date(now.getTime() - 5 * 86400000).toISOString().split("T")[0] + ". Claim #HW-2024-5112. Willow Bend area. Adjacent property also filing claim.",
      source_date: new Date(now.getTime() - 5 * 86400000).toISOString(),
    },
    {
      address: "1234 Ash Cir",
      city: "Arlington",
      state: "TX",
      zip: "76012",
      homeowner_name: "Thomas Anderson",
      phone: "(682) 555-0199",
      email: "tanderson@email.com",
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for storm damage on " + new Date(now.getTime() - 12 * 86400000).toISOString().split("T")[0] + ". Claim #SD-2024-0923. North Arlington area. Adjuster inspection completed, awaiting contractor estimate.",
      source_date: new Date(now.getTime() - 12 * 86400000).toISOString(),
    },
    {
      address: "2456 Rolling Hills Dr",
      city: "Frisco",
      state: "TX",
      zip: "75036",
      homeowner_name: "Maria Torres",
      phone: "(469) 555-0301",
      email: "mtorres@email.com",
      lead_source: "insurance_claim",
      notes: "Insurance claim filed for hail damage on " + new Date(now.getTime() - 3 * 86400000).toISOString().split("T")[0] + ". Claim #HC-2024-8892. Phillips Creek Ranch subdivision. Total loss assessment pending.",
      source_date: new Date(now.getTime() - 3 * 86400000).toISOString(),
    },
    {
      address: "789 Meadow Creek Ln",
      city: "McKinney",
      state: "TX",
      zip: "75072",
      homeowner_name: "Kevin O'Brien",
      phone: "(214) 555-0315",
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
