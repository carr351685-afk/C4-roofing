import { neon } from "@neondatabase/serverless";

// ---------------------------------------------------------------------------
// In-memory fallback store — used when DATABASE_URL is not set so the UI can
// be built and tested without a live database connection.
// ---------------------------------------------------------------------------

interface LeadRow {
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

interface AppointmentRow {
  id: number;
  lead_id: number;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  outcome_notes: string | null;
  created_at: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const memoryStore = {
  leads: new Map<number, LeadRow>(),
  appointments: new Map<number, AppointmentRow>(),
  leadIdSeq: 0,
  appointmentIdSeq: 0,
};

function nowISO(): string {
  return new Date().toISOString();
}

/** Minimal SQL parser for the in-memory fallback. Handles only the patterns the
 *  app needs: SELECT, INSERT, UPDATE, DELETE on `leads` and `appointments`. */
async function memoryQuery(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<Row[]> {
  // Build the raw SQL string, substituting $1, $2, ... placeholders
  let raw = strings[0];
  for (let i = 0; i < values.length; i++) {
    raw += `$${i + 1}` + strings[i + 1];
  }

  const sql = raw.trim();
  const upper = sql.toUpperCase();

  // --- SELECT ---
  if (upper.startsWith("SELECT")) {
    // Determine table
    const table = upper.includes("FROM LEADS") ? "leads" : upper.includes("FROM APPOINTMENTS") ? "appointments" : null;
    if (!table) return [];

    const store = table === "leads" ? memoryStore.leads : memoryStore.appointments;
    let rows = [...store.values()];

    // Crude WHERE parsing
    if (upper.includes("WHERE")) {
      const whereIdx = upper.indexOf("WHERE");
      const whereClause = sql.slice(whereIdx + 5).trim();

      // Handle "id = $1"
      const idMatch = whereClause.match(/id\s*=\s*\$(\d+)/i);
      if (idMatch) {
        const paramIdx = parseInt(idMatch[1]) - 1;
        const id = Number(values[paramIdx]);
        rows = rows.filter((r) => r.id === id);
      }

      // Handle "lead_id = $1"
      const leadIdMatch = whereClause.match(/lead_id\s*=\s*\$(\d+)/i);
      if (leadIdMatch) {
        const paramIdx = parseInt(leadIdMatch[1]) - 1;
        const leadId = Number(values[paramIdx]);
        rows = rows.filter((r) => (r as AppointmentRow).lead_id === leadId);
      }

      // Handle "status = $1"
      const statusMatch = whereClause.match(/status\s*=\s*\$(\d+)/i);
      if (statusMatch) {
        const paramIdx = parseInt(statusMatch[1]) - 1;
        const statusVal = String(values[paramIdx]);
        rows = rows.filter((r) => r.status === statusVal);
      }
    }

    // ORDER BY
    if (upper.includes("ORDER BY")) {
      rows.sort((a, b) => {
        const aTime = a.created_at ?? "";
        const bTime = b.created_at ?? "";
        return upper.includes("DESC") ? bTime.localeCompare(aTime) : aTime.localeCompare(bTime);
      });
    }

    // LIMIT
    const limitMatch = upper.match(/LIMIT\s+(\d+)/);
    if (limitMatch) {
      rows = rows.slice(0, parseInt(limitMatch[1]));
    }

    return rows as Row[];
  }

  // --- INSERT ---
  if (upper.startsWith("INSERT INTO LEADS")) {
    // Parse columns and values
    const colsMatch = sql.match(/\(([^)]+)\)/g);
    if (!colsMatch || colsMatch.length < 2) return [];

    const columns = colsMatch[0].replace(/[()]/g, "").split(",").map((c) => c.trim());
    const valuePlaceholders = colsMatch[1].replace(/[()]/g, "").split(",").map((v) => v.trim());

    const id = ++memoryStore.leadIdSeq;
    const row: LeadRow = {
      id,
      address: "",
      city: null,
      state: null,
      zip: null,
      homeowner_name: null,
      phone: null,
      email: null,
      lead_source: null,
      status: "new",
      notes: null,
      created_at: nowISO(),
      updated_at: nowISO(),
    };

    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      if (col === "id") continue;
      const ph = valuePlaceholders[i];
      if (!ph) continue;
      const paramIdx = parseInt(ph.replace("$", "")) - 1;
      const val = values[paramIdx];
      if (col in row) {
        (row as Row)[col] = val ?? null;
      }
    }

    memoryStore.leads.set(id, row);
    return [row as Row];
  }

  if (upper.startsWith("INSERT INTO APPOINTMENTS")) {
    const colsMatch = sql.match(/\(([^)]+)\)/g);
    if (!colsMatch || colsMatch.length < 2) return [];

    const columns = colsMatch[0].replace(/[()]/g, "").split(",").map((c) => c.trim());
    const valuePlaceholders = colsMatch[1].replace(/[()]/g, "").split(",").map((v) => v.trim());

    const id = ++memoryStore.appointmentIdSeq;
    const row: AppointmentRow = {
      id,
      lead_id: 0,
      scheduled_at: nowISO(),
      duration_minutes: 60,
      status: "scheduled",
      outcome_notes: null,
      created_at: nowISO(),
    };

    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      if (col === "id") continue;
      const ph = valuePlaceholders[i];
      if (!ph) continue;
      const paramIdx = parseInt(ph.replace("$", "")) - 1;
      const val = values[paramIdx];
      if (col in row) {
        (row as Row)[col] = val ?? null;
      }
    }

    memoryStore.appointments.set(id, row);
    return [row as Row];
  }

  // --- UPDATE ---
  if (upper.startsWith("UPDATE")) {
    const table = upper.includes("LEADS") ? "leads" : upper.includes("APPOINTMENTS") ? "appointments" : null;
    if (!table) return [];

    const store = table === "leads" ? memoryStore.leads : memoryStore.appointments;

    // Parse SET clause
    const setMatch = sql.match(/SET\s+(.+?)(?:\s+WHERE|$)/is);
    const whereMatch = sql.match(/WHERE\s+(.+)$/is);

    if (!setMatch) return [];

    const setPairs = setMatch[1].split(",").map((s) => s.trim());
    const updates: Record<string, unknown> = {};
    for (const pair of setPairs) {
      const eqIdx = pair.indexOf("=");
      const col = pair.slice(0, eqIdx).trim();
      const valPart = pair.slice(eqIdx + 1).trim();
      const phMatch = valPart.match(/\$(\d+)/);
      if (phMatch) {
        updates[col] = values[parseInt(phMatch[1]) - 1];
      }
    }

    // Find target rows
    let targetRows: Row[] = [...store.values()] as Row[];

    if (whereMatch) {
      const whereClause = whereMatch[1].trim();
      const idMatch = whereClause.match(/id\s*=\s*\$(\d+)/i);
      if (idMatch) {
        const paramIdx = parseInt(idMatch[1]) - 1;
        const id = Number(values[paramIdx]);
        targetRows = targetRows.filter((r) => r.id === id);
      }
    }

    const result: Row[] = [];
    for (const row of targetRows) {
      Object.assign(row, updates, { updated_at: nowISO() });
      store.set(row.id, row as never);
      result.push(row);
    }
    return result;
  }

  // --- DELETE ---
  if (upper.startsWith("DELETE")) {
    const table = upper.includes("LEADS") ? "leads" : upper.includes("APPOINTMENTS") ? "appointments" : null;
    if (!table) return [];

    const store = table === "leads" ? memoryStore.leads : memoryStore.appointments;

    const whereMatch = sql.match(/WHERE\s+(.+)$/is);
    const deleted: Row[] = [];

    if (whereMatch) {
      const whereClause = whereMatch[1].trim();
      const idMatch = whereClause.match(/id\s*=\s*\$(\d+)/i);
      if (idMatch) {
        const paramIdx = parseInt(idMatch[1]) - 1;
        const id = Number(values[paramIdx]);
        const row = store.get(id);
        if (row) {
          deleted.push(row as Row);
          store.delete(id);
        }
      }
    }

    return deleted;
  }

  // Unsupported
  return [];
}

// ---------------------------------------------------------------------------
// The `sql` tagged-template function — the app's single database interface.
//
// When DATABASE_URL is set it delegates to @neondatabase/serverless (Neon
// serverless Postgres).  When it's not set it falls back to the in-memory
// store above so the app can be built and tested without a live database.
// ---------------------------------------------------------------------------

const dbUrl = process.env.DATABASE_URL;
const neonQuery = dbUrl ? neon(dbUrl) : null;

export const sql = (strings: TemplateStringsArray, ...values: unknown[]): Promise<Row[]> => {
  if (neonQuery) {
    return neonQuery(strings, ...values) as Promise<Row[]>;
  }
  return memoryQuery(strings, ...values);
};
