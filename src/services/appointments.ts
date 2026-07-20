import { createServerFn } from "@tanstack/react-start";
import type { Lead } from "~/services/leads";

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export interface Appointment {
  id: number;
  lead_id: number;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  outcome_notes: string | null;
  created_at: string;
}

export interface AppointmentWithLead extends Appointment {
  lead: Lead | null;
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const getAppointmentsForDate = createServerFn().handler(
  async ({ data: date }: { data: string }): Promise<AppointmentWithLead[]> => {
    const { sql } = await import("~/db");
    const startOfDay = `${date}T00:00:00.000Z`;
    const endOfDay = `${date}T23:59:59.999Z`;

    const rows = await sql`
      SELECT a.id, a.lead_id, a.scheduled_at, a.duration_minutes,
             a.status, a.outcome_notes, a.created_at,
             l.id as lead_id_2, l.address, l.city, l.state, l.zip,
             l.homeowner_name, l.phone, l.email, l.lead_source,
             l.status as lead_status, l.notes, l.created_at as lead_created_at,
             l.updated_at as lead_updated_at
      FROM appointments a
      LEFT JOIN leads l ON a.lead_id = l.id
      WHERE a.scheduled_at >= ${startOfDay}
        AND a.scheduled_at <= ${endOfDay}
      ORDER BY a.scheduled_at ASC
    `;

    return rows.map((r) => formatAppointmentRow(r));
  },
);

export const getAppointmentsForMonth = createServerFn().handler(
  async ({ data: input }: { data: { year: number; month: number } }): Promise<AppointmentWithLead[]> => {
    const { sql } = await import("~/db");
    const { year, month } = input;
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const rows = await sql`
      SELECT a.id, a.lead_id, a.scheduled_at, a.duration_minutes,
             a.status, a.outcome_notes, a.created_at,
             l.id as lead_id_2, l.address, l.city, l.state, l.zip,
             l.homeowner_name, l.phone, l.email, l.lead_source,
             l.status as lead_status, l.notes, l.created_at as lead_created_at,
             l.updated_at as lead_updated_at
      FROM appointments a
      LEFT JOIN leads l ON a.lead_id = l.id
      WHERE a.scheduled_at >= ${startDate.toISOString()}
        AND a.scheduled_at <= ${endDate.toISOString()}
      ORDER BY a.scheduled_at ASC
    `;

    return rows.map((r) => formatAppointmentRow(r));
  },
);

export const getAppointment = createServerFn().handler(
  async ({ data }: { data: number }): Promise<AppointmentWithLead | null> => {
    const { sql } = await import("~/db");
    const rows = await sql`
      SELECT a.id, a.lead_id, a.scheduled_at, a.duration_minutes,
             a.status, a.outcome_notes, a.created_at,
             l.id as lead_id_2, l.address, l.city, l.state, l.zip,
             l.homeowner_name, l.phone, l.email, l.lead_source,
             l.status as lead_status, l.notes, l.created_at as lead_created_at,
             l.updated_at as lead_updated_at
      FROM appointments a
      LEFT JOIN leads l ON a.lead_id = l.id
      WHERE a.id = ${data}
    `;

    if (rows.length === 0) return null;
    return formatAppointmentRow(rows[0]);
  },
);

export const bookAppointment = createServerFn().handler(
  async ({ data: input }: { data: {
    leadId: number;
    scheduledAt: string;
    durationMinutes: number;
  } }): Promise<Appointment> => {
    const { sql } = await import("~/db");
    const { leadId, scheduledAt, durationMinutes } = input;

    // Create appointment
    const apptRows = await sql`
      INSERT INTO appointments (lead_id, scheduled_at, duration_minutes, status)
      VALUES (${leadId}, ${scheduledAt}, ${durationMinutes}, 'scheduled')
      RETURNING id, lead_id, scheduled_at, duration_minutes, status, outcome_notes, created_at
    `;

    const appt = apptRows[0];

    // Update lead status to appointment_booked
    await sql`
      UPDATE leads SET status = 'appointment_booked', updated_at = ${new Date().toISOString()}
      WHERE id = ${leadId}
    `;

    return {
      ...appt,
      created_at: String(appt.created_at),
    } as Appointment;
  },
);

export const updateAppointmentStatus = createServerFn().handler(
  async ({ data: input }: { data: {
    id: number;
    status: string;
    outcomeNotes?: string;
  } }): Promise<Appointment> => {
    const { sql } = await import("~/db");
    const { id, status, outcomeNotes } = input;

    const rows = await sql`
      UPDATE appointments
      SET status = ${status},
          outcome_notes = ${outcomeNotes ?? null}
      WHERE id = ${id}
      RETURNING id, lead_id, scheduled_at, duration_minutes, status, outcome_notes, created_at
    `;

    if (rows.length === 0) {
      throw new Error("Appointment not found");
    }

    const appt = rows[0];
    return {
      ...appt,
      created_at: String(appt.created_at),
    } as Appointment;
  },
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatAppointmentRow(r: Record<string, any>): AppointmentWithLead {
  const hasLeadData = r.lead_id_2 !== undefined && r.lead_id_2 !== null;

  const lead: Lead | null = hasLeadData
    ? {
        id: r.lead_id_2 as number,
        address: String(r.address ?? ""),
        city: r.city ? String(r.city) : null,
        state: r.state ? String(r.state) : null,
        zip: r.zip ? String(r.zip) : null,
        homeowner_name: r.homeowner_name ? String(r.homeowner_name) : null,
        phone: r.phone ? String(r.phone) : null,
        email: r.email ? String(r.email) : null,
        lead_source: r.lead_source ? String(r.lead_source) : null,
        status: String(r.lead_status ?? "new"),
        notes: r.notes ? String(r.notes) : null,
        created_at: String(r.lead_created_at ?? ""),
        updated_at: String(r.lead_updated_at ?? ""),
      }
    : null;

  return {
    id: r.id as number,
    lead_id: r.lead_id as number,
    scheduled_at: String(r.scheduled_at),
    duration_minutes: r.duration_minutes as number,
    status: String(r.status),
    outcome_notes: r.outcome_notes ? String(r.outcome_notes) : null,
    created_at: String(r.created_at),
    lead,
  };
}
