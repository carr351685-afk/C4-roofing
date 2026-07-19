import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import type { DiscoveredLead, DiscoveryResult } from "~/services/lead-sources";
import { fetchAllSources } from "~/services/lead-sources";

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

export const runDiscoveryPipeline = createServerFn().handler(
  async (): Promise<DiscoverySummary> => {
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

    // Step 6: Insert into DB
    let insertedCount = 0;
    for (const lead of leadsToInsert) {
      try {
        await sql`
          INSERT INTO leads (address, city, state, zip, homeowner_name, phone, email, lead_source, notes)
          VALUES (${lead.address}, ${lead.city}, ${lead.state}, ${lead.zip},
                  ${lead.homeowner_name}, ${lead.phone}, ${lead.email},
                  ${lead.lead_source}, ${lead.notes})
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
