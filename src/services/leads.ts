import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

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
// Server functions
// ---------------------------------------------------------------------------

export const getLeads = createServerFn().handler(async (): Promise<Lead[]> => {
  const rows = await sql`
    SELECT id, address, city, state, zip, homeowner_name, phone, email,
           lead_source, status, notes, created_at, updated_at
    FROM leads
    ORDER BY created_at DESC
  `;

  return rows.map((r) => ({
    ...r,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  })) as Lead[];
});

export const getLead = createServerFn().handler(
  async ({ data }: { data: number }): Promise<Lead | null> => {
    const rows = await sql`
      SELECT id, address, city, state, zip, homeowner_name, phone, email,
             lead_source, status, notes, created_at, updated_at
      FROM leads
      WHERE id = ${data}
    `;

    if (rows.length === 0) return null;

    const r = rows[0];
    return {
      ...r,
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    } as Lead;
  },
);

export const addLead = createServerFn().handler(
  async ({ data }: { data: AddLeadInput }): Promise<Lead> => {
    const rows = await sql`
      INSERT INTO leads (homeowner_name, address, city, state, zip, phone, email, lead_source, notes)
      VALUES (${data.homeowner_name}, ${data.address}, ${data.city ?? null}, ${data.state ?? null},
              ${data.zip ?? null}, ${data.phone ?? null}, ${data.email ?? null},
              ${data.lead_source ?? null}, ${data.notes ?? null})
      RETURNING id, address, city, state, zip, homeowner_name, phone, email,
                lead_source, status, notes, created_at, updated_at
    `;

    const r = rows[0];
    return {
      ...r,
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    } as Lead;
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
    // Build notes from roof_concerns if provided
    const notes = data.roof_concerns
      ? `Roof concerns: ${data.roof_concerns}`
      : null;

    const rows = await sql`
      INSERT INTO leads (homeowner_name, address, city, state, zip, phone, email, lead_source, notes, status)
      VALUES (${data.homeowner_name}, ${data.address}, ${data.city}, ${data.state},
              ${data.zip}, ${data.phone}, ${data.email ?? null},
              'inbound', ${notes}, 'new')
      RETURNING id, address, city, state, zip, homeowner_name, phone, email,
                lead_source, status, notes, created_at, updated_at
    `;

    const r = rows[0];
    return {
      ...r,
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    } as Lead;
  },
);
