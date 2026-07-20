import { createServerFn } from "@tanstack/react-start";
import type { DiscoveredLead, DiscoveryResult } from "~/services/lead-sources";
import { fetchAllSources } from "~/services/lead-sources";
import { getCountyFromCity, assignLeadToPM } from "~/services/lead-router";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScoredLead extends DiscoveredLead {
  score: number;
  score_breakdown: {
    recency: number;
    source_priority: number;
    completeness: number;
  };
}

export interface DiscoverySummary {
  total_discovered: number;
  new_leads: number;
  duplicates_skipped: number;
  below_threshold: number;
  by_source: Record<string, { discovered: number; added: number }>;
  scored_leads: ScoredLead[];
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/** Source priority weights — higher = more likely to convert */
const SOURCE_PRIORITY: Record<string, number> = {
  storm_damage: 35,
  insurance_claim: 30,
  aging_roof: 20,
};

/** Max possible score = recency(40) + source(35) + completeness(25) = 100 */
const QUALITY_THRESHOLD = 40;

function scoreLead(lead: DiscoveredLead): ScoredLead {
  // --- Recency (0-40 points) ---
  // Newer events = higher score. Events within 7 days get max.
  const now = Date.now();
  const eventDate = new Date(lead.source_date).getTime();
  const daysAgo = (now - eventDate) / 86400000;
  let recency = 0;
  if (daysAgo <= 7) recency = 40;
  else if (daysAgo <= 14) recency = 30;
  else if (daysAgo <= 21) recency = 20;
  else if (daysAgo <= 30) recency = 10;

  // --- Source priority (0-35 points) ---
  const sourcePriority = SOURCE_PRIORITY[lead.lead_source] ?? 10;

  // --- Completeness (0-25 points) ---
  let completeness = 0;
  if (lead.homeowner_name) completeness += 8;
  if (lead.phone) completeness += 10;
  if (lead.email) completeness += 7;

  const score = recency + sourcePriority + completeness;

  return {
    ...lead,
    score,
    score_breakdown: { recency, source_priority: sourcePriority, completeness },
  };
}

// ---------------------------------------------------------------------------
// Address normalization for dedup
// ---------------------------------------------------------------------------

function normalizeAddress(addr: string): string {
  return addr
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Deduplication against existing DB leads
// ---------------------------------------------------------------------------

async function findExistingAddresses(addresses: string[]): Promise<Set<string>> {
  if (addresses.length === 0) return new Set();

  const { sql } = await import("~/db");
  const normalizedAddresses = addresses.map(normalizeAddress);

  // Query the DB for existing leads with matching addresses
  // Build a set of normalized existing addresses
  try {
    const rows = await sql`
      SELECT address FROM leads
      WHERE address IS NOT NULL AND address != ''
    `;

    const existingSet = new Set<string>();
    for (const row of rows) {
      existingSet.add(normalizeAddress(String(row.address)));
    }

    // Return addresses from our new set that already exist in DB
    const duplicates = new Set<string>();
    for (let i = 0; i < addresses.length; i++) {
      if (existingSet.has(normalizedAddresses[i])) {
        duplicates.add(addresses[i]);
      }
    }

    return duplicates;
  } catch {
    // If DB query fails, assume no duplicates (in-memory fallback)
    return new Set();
  }
}

// ---------------------------------------------------------------------------
// Main discovery + scoring + dedup + insert pipeline
// ---------------------------------------------------------------------------

/**
 * Fetch all PMs for the routing batch — done once per discovery run.
 */
async function fetchAllPMsForRouting(): Promise<
  Array<{ id: number; service_areas: string[] }>
> {
  try {
    const { sql } = await import("~/db");
    const rows = await sql`SELECT id, service_areas FROM pm_profiles`;
    return rows.map((r) => ({
      id: Number(r.id),
      service_areas: parseServiceAreas(r.service_areas),
    }));
  } catch {
    return [];
  }
}

function parseServiceAreas(raw: unknown): string[] {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (Array.isArray(raw)) return raw as string[];
  return [];
}

/**
 * Route a single discovered lead to a matching PM.
 * Uses the pre-fetched PM list and a simple round-robin per county.
 */
const _countyCounters = new Map<string, number>();

async function routeDiscoveredLead(
  county: string | null,
  allPMs: Array<{ id: number; service_areas: string[] }>,
): Promise<number | null> {
  if (!county || allPMs.length === 0) return null;

  const matchingPMs = allPMs.filter((pm) => pm.service_areas.includes(county));
  if (matchingPMs.length === 0) return null;
  if (matchingPMs.length === 1) return matchingPMs[0].id;

  // Simple round-robin by county
  const key = `county:${county}`;
  const current = _countyCounters.get(key) ?? 0;
  _countyCounters.set(key, (current + 1) % matchingPMs.length);
  return matchingPMs[current].id;
}

export const runDiscoveryPipeline = createServerFn().handler(
  async (): Promise<DiscoverySummary> => {
    const { sql } = await import("~/db");
    // Step 1: Fetch from all sources
    const rawResults: DiscoveryResult[] = await fetchAllSources();

    // Step 2: Flatten and score all leads
    const allScored: ScoredLead[] = [];
    for (const result of rawResults) {
      const scored = result.leads.map(scoreLead);
      allScored.push(...scored);
    }

    // Step 3: Deduplicate within the batch (same source or cross-source)
    // Keep the highest-scored version of each address
    const seenAddresses = new Map<string, ScoredLead>();
    for (const lead of allScored) {
      const key = normalizeAddress(lead.address);
      const existing = seenAddresses.get(key);
      if (!existing || lead.score > existing.score) {
        seenAddresses.set(key, lead);
      }
    }

    // Step 4: Check against existing DB leads
    const uniqueLeads = [...seenAddresses.values()];
    const addressesToCheck = uniqueLeads.map((l) => l.address);
    const existingAddresses = await findExistingAddresses(addressesToCheck);

    // Step 5: Filter by quality threshold and remove DB duplicates
    const leadsToInsert = uniqueLeads.filter(
      (l) => l.score >= QUALITY_THRESHOLD && !existingAddresses.has(l.address),
    );

    const belowThreshold = uniqueLeads.filter(
      (l) => l.score < QUALITY_THRESHOLD && !existingAddresses.has(l.address),
    );

    // Step 6: Fetch all PMs for routing (do once, not per-lead)
    const allPMs = await fetchAllPMsForRouting();

    // Step 7: Insert into DB with PM routing
    let insertedCount = 0;
    for (const lead of leadsToInsert) {
      try {
        // Determine county and assign PM
        const county = getCountyFromCity(lead.city);
        const assignedPmId = await routeDiscoveredLead(county, allPMs);

        await sql`
          INSERT INTO leads (address, city, state, zip, homeowner_name, phone, email,
                             lead_source, notes, assigned_pm_id)
          VALUES (${lead.address}, ${lead.city}, ${lead.state}, ${lead.zip},
                  ${lead.homeowner_name}, ${lead.phone}, ${lead.email},
                  ${lead.lead_source}, ${lead.notes}, ${assignedPmId})
        `;
        insertedCount++;
      } catch {
        // Skip individual insert failures — likely a transient duplicate
      }
    }

    // Build per-source stats
    const bySource: Record<string, { discovered: number; added: number }> = {};
    for (const result of rawResults) {
      const source = result.source;
      const discovered = result.leads.length;
      const added = leadsToInsert.filter((l) => l.lead_source === source).length;
      bySource[source] = { discovered, added };
    }

    return {
      total_discovered: allScored.length,
      new_leads: insertedCount,
      duplicates_skipped: existingAddresses.size,
      below_threshold: belowThreshold.length,
      by_source: bySource,
      scored_leads: uniqueLeads,
    };
  },
);
