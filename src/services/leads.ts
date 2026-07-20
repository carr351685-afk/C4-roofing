import { createServerFn } from "@tanstack/react-start";
import { getSessionPM } from "~/services/auth";
import { getCountyFromCity, assignLeadToPM } from "~/services/lead-router";

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export interface Lead {
  id: number;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  homeowner_name: string | null;
  phone: string | null;
  email: string | null;
  lead_source: string | null;
  status: string;
  notes: string | null;
  assigned_pm_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface AddLeadInput {
  homeowner_name: string;
  address: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  email?: string;
  lead_source?: string;
  notes?: string;
}

export interface InspectionRequestInput {
  homeowner_name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  email?: string;
  roof_concerns?: string;
}

// ---------------------------------------------------------------------------
// Helpers: get PM context from session token
// ---------------------------------------------------------------------------

/** Get the current PM's id from a session token. Returns null if not logged in. */
function getPMIdFromToken(token: string | null): number | null {
  if (!token) return null;
  return getSessionPM(token);
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const getLeads = createServerFn().handler(
  async ({ data }: { data?: { token?: string } }): Promise<Lead[]> => {
    const { sql } = await import("~/db");
    const pmId = getPMIdFromToken(data?.token ?? null);

    let rows;
    if (pmId) {
      // Show leads assigned to this PM AND unassigned leads (visible to all)
      rows = await sql`
        SELECT id, address, city, state, zip, homeowner_name, phone, email,
               lead_source, status, notes, assigned_pm_id, created_at, updated_at
        FROM leads
        WHERE assigned_pm_id = ${pmId} OR assigned_pm_id IS NULL
        ORDER BY created_at DESC
      `;
    } else {
      // No PM context: show all leads (for backward compat, unauthenticated)
      rows = await sql`
        SELECT id, address, city, state, zip, homeowner_name, phone, email,
               lead_source, status, notes, assigned_pm_id, created_at, updated_at
        FROM leads
        ORDER BY created_at DESC
      `;
    }

    return rows.map(formatLead);
  },
);

export const getLead = createServerFn().handler(
  async ({ data }: { data: { id: number; token?: string } }): Promise<Lead | null> => {
    const { sql } = await import("~/db");
    const pmId = getPMIdFromToken(data.token ?? null);

    let rows;
    if (pmId) {
      rows = await sql`
        SELECT id, address, city, state, zip, homeowner_name, phone, email,
               lead_source, status, notes, assigned_pm_id, created_at, updated_at
        FROM leads
        WHERE id = ${data.id} AND (assigned_pm_id = ${pmId} OR assigned_pm_id IS NULL)
      `;
    } else {
      rows = await sql`
        SELECT id, address, city, state, zip, homeowner_name, phone, email,
               lead_source, status, notes, assigned_pm_id, created_at, updated_at
        FROM leads
        WHERE id = ${data.id}
      `;
    }

    if (rows.length === 0) return null;
    return formatLead(rows[0]);
  },
);

export const addLead = createServerFn().handler(
  async ({ data }: { data: AddLeadInput & { token?: string } }): Promise<Lead> => {
    const { sql } = await import("~/db");
    // Determine county and assign PM
    const county = getCountyFromCity(data.city);
    const assignedPmId = await routeLead(county);

    const rows = await sql`
      INSERT INTO leads (homeowner_name, address, city, state, zip, phone, email,
                         lead_source, notes, assigned_pm_id)
      VALUES (${data.homeowner_name}, ${data.address}, ${data.city ?? null},
              ${data.state ?? null}, ${data.zip ?? null}, ${data.phone ?? null},
              ${data.email ?? null}, ${data.lead_source ?? null},
              ${data.notes ?? null}, ${assignedPmId})
      RETURNING id, address, city, state, zip, homeowner_name, phone, email,
                lead_source, status, notes, assigned_pm_id, created_at, updated_at
    `;

    return formatLead(rows[0]);
  },
);

// ---------------------------------------------------------------------------
// Homeowner-facing: submit inspection request
// ---------------------------------------------------------------------------

export const submitInspectionRequest = createServerFn().handler(
  async ({
    data,
  }: {
    data: InspectionRequestInput;
  }): Promise<Lead> => {
    const { sql } = await import("~/db");
    // Build notes from roof_concerns if provided
    const notes = data.roof_concerns
      ? `Roof concerns: ${data.roof_concerns}`
      : null;

    // Route to a matching PM
    const county = getCountyFromCity(data.city);
    const assignedPmId = await routeLead(county);

    const rows = await sql`
      INSERT INTO leads (homeowner_name, address, city, state, zip, phone, email,
                         lead_source, notes, status, assigned_pm_id)
      VALUES (${data.homeowner_name}, ${data.address}, ${data.city}, ${data.state},
              ${data.zip}, ${data.phone}, ${data.email ?? null},
              'inbound', ${notes}, 'new', ${assignedPmId})
      RETURNING id, address, city, state, zip, homeowner_name, phone, email,
                lead_source, status, notes, assigned_pm_id, created_at, updated_at
    `;

    return formatLead(rows[0]);
  },
);

// ---------------------------------------------------------------------------
// Lead routing: determine which PM should get a new lead
// ---------------------------------------------------------------------------

async function routeLead(county: string | null): Promise<number | null> {
  const { sql } = await import("~/db");
  if (!county) return null;

  return assignLeadToPM(county, {
    fetchPMs: async () => {
      const rows = await sql`
        SELECT id, service_areas FROM pm_profiles
      `;
      return rows.map((r) => ({
        id: Number(r.id),
        service_areas: parseServiceAreas(r.service_areas),
      }));
    },
    fetchLastAssigned: async (pmIds: number[]) => {
      const result = new Map<number, string | null>();
      for (const pmId of pmIds) {
        const rows = await sql`
          SELECT created_at FROM leads
          WHERE assigned_pm_id = ${pmId}
          ORDER BY created_at DESC
          LIMIT 1
        `;
        result.set(pmId, rows.length > 0 ? String(rows[0].created_at) : null);
      }
      return result;
    },
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatLead(r: Record<string, any>): Lead {
  return {
    id: Number(r.id),
    address: String(r.address ?? ""),
    city: r.city ? String(r.city) : null,
    state: r.state ? String(r.state) : null,
    zip: r.zip ? String(r.zip) : null,
    homeowner_name: r.homeowner_name ? String(r.homeowner_name) : null,
    phone: r.phone ? String(r.phone) : null,
    email: r.email ? String(r.email) : null,
    lead_source: r.lead_source ? String(r.lead_source) : null,
    status: String(r.status ?? "new"),
    notes: r.notes ? String(r.notes) : null,
    assigned_pm_id: r.assigned_pm_id ? Number(r.assigned_pm_id) : null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

// ---------------------------------------------------------------------------
// Update lead status
// ---------------------------------------------------------------------------

const ALLOWED_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "appointment_booked",
  "closed_won",
  "closed_lost",
] as const;

export const updateLeadStatus = createServerFn().handler(
  async ({
    data,
  }: {
    data: { id: number; status: string; token?: string };
  }): Promise<Lead> => {
    // Validate status
    const status = data.status?.trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
      throw new Error(
        `Invalid status "${data.status}". Must be one of: ${ALLOWED_STATUSES.join(", ")}`,
      );
    }

    const { sql } = await import("~/db");
    const pmId = getPMIdFromToken(data.token ?? null);

    // Verify the lead exists and is accessible by this PM
    let checkRows;
    if (pmId) {
      checkRows = await sql`
        SELECT id, assigned_pm_id FROM leads
        WHERE id = ${data.id} AND (assigned_pm_id = ${pmId} OR assigned_pm_id IS NULL)
      `;
    } else {
      checkRows = await sql`
        SELECT id, assigned_pm_id FROM leads WHERE id = ${data.id}
      `;
    }

    if (checkRows.length === 0) {
      throw new Error("Lead not found or you don't have permission to update it");
    }

    // Update the status
    const rows = await sql`
      UPDATE leads SET status = ${status}, updated_at = NOW()
      WHERE id = ${data.id}
      RETURNING id, address, city, state, zip, homeowner_name, phone, email,
                lead_source, status, notes, assigned_pm_id, created_at, updated_at
    `;

    return formatLead(rows[0]);
  },
);

// Export for use by lead-scoring.ts and other modules
export { routeLead, getCountyFromCity };
