// ---------------------------------------------------------------------------
// Lead Routing Engine
//
// When a new lead is created, this module determines which PM should receive
// it based on the lead's county and each PM's service_areas.
//
// Assignment strategy:
//   1. Determine the lead's county from the city name
//   2. Find all PMs whose service_areas include that county
//   3. If multiple PMs match, use round-robin (least-recently-assigned)
//   4. If no PM matches, leave unassigned (null)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// City → County mapping for DFW metroplex
// ---------------------------------------------------------------------------

const CITY_COUNTY_MAP: Record<string, string> = {
  // Dallas County
  dallas: "Dallas",
  irving: "Dallas",
  garland: "Dallas",
  mesquite: "Dallas",
  richardson: "Dallas",
  carrollton: "Dallas",
  grandprairie: "Dallas",
  grand: "Dallas",
  rowlett: "Dallas",
  desoto: "Dallas",
  "de soto": "Dallas",
  cedarhill: "Dallas",
  "cedar hill": "Dallas",
  duncanville: "Dallas",
  lancaster: "Dallas",
  sunnyvale: "Dallas",
  hutchins: "Dallas",
  seagoville: "Dallas",
  balchsprings: "Dallas",
  "balch springs": "Dallas",
  sachse: "Dallas",
  wilmer: "Dallas",
  addison: "Dallas",
  cockrellhill: "Dallas",
  "cockrell hill": "Dallas",
  farmersbranch: "Dallas",
  "farmers branch": "Dallas",
  highlandpark: "Dallas",
  "highland park": "Dallas",
  universitypark: "Dallas",
  "university park": "Dallas",
  coppell: "Dallas",
  glennheights: "Dallas",
  "glenn heights": "Dallas",

  // Tarrant County
  fortworth: "Tarrant",
  "fort worth": "Tarrant",
  arlington: "Tarrant",
  grandprairie: "Tarrant", // also Dallas
  northrichlandhills: "Tarrant",
  "north richland hills": "Tarrant",
  bedford: "Tarrant",
  euless: "Tarrant",
  hurst: "Tarrant",
  grapevine: "Tarrant",
  southlake: "Tarrant",
  colleyville: "Tarrant",
  keller: "Tarrant",
  mansfield: "Tarrant",
  burleson: "Tarrant",
  haltomcity: "Tarrant",
  "haltom city": "Tarrant",
  white: "Tarrant",
  watauga: "Tarrant",
  richlandhills: "Tarrant",
  "richland hills": "Tarrant",
  saginaw: "Tarrant",
  foresthill: "Tarrant",
  "forest hill": "Tarrant",
  benbrook: "Tarrant",
  crowley: "Tarrant",
  everman: "Tarrant",
  edgecliff: "Tarrant",
  westworthvillage: "Tarrant",
  "westworth village": "Tarrant",
  riveroaks: "Tarrant",
  "river oaks": "Tarrant",
  lakeworth: "Tarrant",
  "lake worth": "Tarrant",

  // Collin County
  plano: "Collin",
  mckinney: "Collin",
  frisco: "Collin",
  allen: "Collin",
  wylie: "Collin",
  murphy: "Collin",
  princeton: "Collin",
  prosper: "Collin",
  celina: "Collin",
  anna: "Collin",
  melissa: "Collin",
  farmersville: "Collin",
  fairview: "Collin",
  lucas: "Collin",
  parker: "Collin",
  lowrycrossing: "Collin",
  "lowry crossing": "Collin",
  stpaul: "Collin",
  "st paul": "Collin",
  "st. paul": "Collin",
  nevada: "Collin",
  lavon: "Collin",
  josephine: "Collin",

  // Denton County
  denton: "Denton",
  lewisville: "Denton",
  flower: "Denton",
  "flower mound": "Denton",
  thecolony: "Denton",
  "the colony": "Denton",
  littleelm: "Denton",
  "little elm": "Denton",
  corinth: "Denton",
  highland: "Denton",
  argyle: "Denton",
  roanoke: "Denton",
  krum: "Denton",
  sanger: "Denton",
  aubrey: "Denton",
  pilotpoint: "Denton",
  "pilot point": "Denton",
  lake: "Denton",
  cross: "Denton",
  hickory: "Denton",
  shady: "Denton",
  oakhurst: "Denton",
  ponder: "Denton",
  justin: "Denton",
  bartonville: "Denton",
  doubled: "Denton",
  "double oak": "Denton",

  // Rockwall County
  rockwall: "Rockwall",
  fate: "Rockwall",
  royse: "Rockwall",
  "royse city": "Rockwall",
  heath: "Rockwall",
  mclendon: "Rockwall",

  // Ellis County
  waxahachie: "Ellis",
  ennis: "Ellis",
  red: "Ellis",
  midlothian: "Ellis",
  glenn: "Ellis",
  ovilla: "Ellis",
  ferris: "Ellis",
  palmer: "Ellis",
  italy: "Ellis",
  maypearl: "Ellis",

  // Johnson County
  cleburne: "Johnson",
  burleson: "Johnson", // also Tarrant
  joshua: "Johnson",
  keene: "Johnson",
  alvarado: "Johnson",
  venus: "Johnson",
  godley: "Johnson",
  grandview: "Johnson",
  riovista: "Johnson",
  "rio vista": "Johnson",

  // Kaufman County
  kaufman: "Kaufman",
  terrell: "Kaufman",
  forney: "Kaufman",
  crandall: "Kaufman",
  mabank: "Kaufman",
  kemp: "Kaufman",
  scurvy: "Kaufman",
  combine: "Kaufman",
  talty: "Kaufman",

  // Parker County
  weatherford: "Parker",
  azle: "Parker",
  willowpark: "Parker",
  "willow park": "Parker",
  aledo: "Parker",
  springtown: "Parker",
  hudsonoaks: "Parker",
  "hudson oaks": "Parker",
  reno: "Parker",
  millssap: "Parker",
  poolville: "Parker",
  dennis: "Parker",
  garner: "Parker",
  santo: "Parker",

  // Wise County
  decatur: "Wise",
  bridgeport: "Wise",
  boyd: "Wise",
  rhome: "Wise",
  newark: "Wise",
  chico: "Wise",
  alvord: "Wise",
  paradise: "Wise",
  runawaybay: "Wise",
  "runaway bay": "Wise",
};

// ---------------------------------------------------------------------------
// Normalize city name for lookup
// ---------------------------------------------------------------------------

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, "")
    .trim();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Determine the county for a given city name.
 * Returns null if the city isn't in the DFW mapping.
 */
export function getCountyFromCity(city: string | null | undefined): string | null {
  if (!city) return null;
  const norm = normalize(city);
  return CITY_COUNTY_MAP[norm] ?? null;
}

/**
 * Assign a lead to the best-matching PM.
 *
 * @param county - The county of the lead (from getCountyFromCity)
 * @param options.dbQuery - Callback to get all PMs and their service_areas
 * @param options.getLastAssigned - Callback to get the last assigned time for each PM
 * @returns The pm_id to assign, or null if no PM matches
 */
export async function assignLeadToPM(
  county: string | null,
  options: {
    fetchPMs: () => Promise<
      Array<{ id: number; service_areas: string[] }>
    >;
    fetchLastAssigned: (pmIds: number[]) => Promise<Map<number, string | null>>;
  },
): Promise<number | null> {
  if (!county) return null;

  // 1. Find all PMs whose service_areas include this county
  const allPMs = await options.fetchPMs();
  const matchingPMs = allPMs.filter((pm) =>
    pm.service_areas.includes(county),
  );

  if (matchingPMs.length === 0) return null;
  if (matchingPMs.length === 1) return matchingPMs[0].id;

  // 2. Round-robin: assign to the PM with the oldest last assignment
  const pmIds = matchingPMs.map((pm) => pm.id);
  const lastAssigned = await options.fetchLastAssigned(pmIds);

  // Find PM with oldest (or no) assignment
  let bestPMId = matchingPMs[0].id;
  let oldestDate: string | null = lastAssigned.get(bestPMId) ?? null;

  for (const pm of matchingPMs) {
    const lastDate = lastAssigned.get(pm.id) ?? null;
    // If this PM has never been assigned, pick them
    if (lastDate === null) {
      bestPMId = pm.id;
      break;
    }
    // If current best has no assignment (oldestDate is null), skip
    if (oldestDate === null) continue;
    // Pick PM with oldest assignment date
    if (lastDate < oldestDate) {
      oldestDate = lastDate;
      bestPMId = pm.id;
    }
  }

  return bestPMId;
}
