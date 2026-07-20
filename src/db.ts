import pg from "pg";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

// ---------------------------------------------------------------------------
// Tiger Cloud (TimescaleDB) connection
// ---------------------------------------------------------------------------

const TIGER_CONNECTION_STRING =
  "postgres://tsdbadmin:sh3hocjj3xhi7820@e3bdv411i9.cmzc562v29.tsdb.cloud.timescale.com:31030/tsdb";

let pgPool: pg.Pool | null = null;
let dbConnected = false;

async function initPgPool(): Promise<boolean> {
  if (pgPool) return dbConnected;

  try {
    pgPool = new pg.Pool({
      connectionString: TIGER_CONNECTION_STRING,
      ssl: { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });

    // Test the connection
    const client = await pgPool.connect();
    await client.query("SELECT 1");
    client.release();

    dbConnected = true;
    console.log("[db] Connected to Tiger Cloud PostgreSQL");
    return true;
  } catch (err) {
    console.warn("[db] Tiger Cloud connection failed, using in-memory fallback:", (err as Error).message);
    if (pgPool) {
      await pgPool.end().catch(() => {});
      pgPool = null;
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// PostgreSQL query function using pg Pool
// ---------------------------------------------------------------------------

async function realQuery(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<Row[]> {
  if (!pgPool || !dbConnected) {
    throw new Error("Database not connected");
  }

  // Build parameterized query from tagged template
  let paramIndex = 1;
  let queryText = strings[0];
  for (let i = 0; i < values.length; i++) {
    queryText += `$${paramIndex++}` + strings[i + 1];
  }

  const result = await pgPool.query(queryText, values);
  return result.rows;
}

// ---------------------------------------------------------------------------
// In-memory fallback store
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
  assigned_pm_id: number | null;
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
  pm_id: number | null;
  created_at: string;
}

const memoryStore = {
  leads: new Map<number, LeadRow>(),
  appointments: new Map<number, AppointmentRow>(),
  leadIdSeq: 0,
  appointmentIdSeq: 0,
};

function nowISO(): string {
  return new Date().toISOString();
}

/** Minimal SQL parser for the in-memory fallback. Handles SELECT, INSERT,
 *  UPDATE, DELETE on `leads` and `appointments`, including JOINs. */
async function memoryQuery(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<Row[]> {
  // Build the raw SQL string, substituting $1, $2, ... placeholders
  let raw = strings[0];
  for (let i = 0; i < values.length; i++) {
    raw += `$${i + 1}` + strings[i + 1];
  }

  const sqlText = raw.trim();
  const upper = sqlText.toUpperCase();

  // --- SELECT (possibly with JOIN) ---
  if (upper.startsWith("SELECT")) {
    const hasJoin = upper.includes("JOIN");

    if (hasJoin) {
      // JOIN query: appointments LEFT JOIN leads
      // Parse: SELECT ... FROM appointments a LEFT JOIN leads l ON a.lead_id = l.id WHERE ... ORDER BY ...
      let apptRows = [...memoryStore.appointments.values()];

      // WHERE clause
      const whereMatch = sqlText.match(/WHERE\s+(.+?)(?:\s+ORDER\s+BY|\s*$)/is);
      if (whereMatch) {
        const whereClause = whereMatch[1].trim();

        // Handle "a.scheduled_at >= $1 AND a.scheduled_at <= $2"
        const rangeMatch = whereClause.match(
          /a\.scheduled_at\s*>=\s*\$(\d+)\s+AND\s+a\.scheduled_at\s*<=\s*\$(\d+)/i
        );
        if (rangeMatch) {
          const startIdx = parseInt(rangeMatch[1]) - 1;
          const endIdx = parseInt(rangeMatch[2]) - 1;
          const start = String(values[startIdx]);
          const end = String(values[endIdx]);
          apptRows = apptRows.filter(
            (a) => a.scheduled_at >= start && a.scheduled_at <= end
          );
        }

        // Handle "a.id = $1"
        const idMatch = whereClause.match(/a\.id\s*=\s*\$(\d+)/i);
        if (idMatch) {
          const paramIdx = parseInt(idMatch[1]) - 1;
          const id = Number(values[paramIdx]);
          apptRows = apptRows.filter((a) => a.id === id);
        }
      }

      // ORDER BY
      if (upper.includes("ORDER BY")) {
        apptRows.sort((a, b) => {
          const aVal = a.scheduled_at ?? "";
          const bVal = b.scheduled_at ?? "";
          return upper.includes("DESC")
            ? bVal.localeCompare(aVal)
            : aVal.localeCompare(bVal);
        });
      }

      // Join with leads: for each appointment, attach lead data
      return apptRows.map((appt) => {
        const lead = memoryStore.leads.get(appt.lead_id);
        const result: Row = {
          id: appt.id,
          lead_id: appt.lead_id,
          scheduled_at: appt.scheduled_at,
          duration_minutes: appt.duration_minutes,
          status: appt.status,
          outcome_notes: appt.outcome_notes,
          created_at: appt.created_at,
        };
        if (lead) {
          result.lead_id_2 = lead.id;
          result.address = lead.address;
          result.city = lead.city;
          result.state = lead.state;
          result.zip = lead.zip;
          result.homeowner_name = lead.homeowner_name;
          result.phone = lead.phone;
          result.email = lead.email;
          result.lead_source = lead.lead_source;
          result.lead_status = lead.status;
          result.notes = lead.notes;
          result.lead_created_at = lead.created_at;
          result.lead_updated_at = lead.updated_at;
        }
        return result;
      });
    }

    // Simple SELECT (no JOIN)
    const table = upper.includes("FROM LEADS")
      ? "leads"
      : upper.includes("FROM APPOINTMENTS")
        ? "appointments"
        : null;
    if (!table) return [];

    const store =
      table === "leads" ? memoryStore.leads : memoryStore.appointments;
    let rows = [...store.values()];

    // WHERE parsing
    if (upper.includes("WHERE")) {
      const whereIdx = upper.indexOf("WHERE");
      const whereClause = sqlText.slice(whereIdx + 5).trim();

      const idMatch = whereClause.match(/id\s*=\s*\$(\d+)/i);
      if (idMatch) {
        const paramIdx = parseInt(idMatch[1]) - 1;
        const id = Number(values[paramIdx]);
        rows = rows.filter((r) => r.id === id);
      }

      const leadIdMatch = whereClause.match(/lead_id\s*=\s*\$(\d+)/i);
      if (leadIdMatch) {
        const paramIdx = parseInt(leadIdMatch[1]) - 1;
        const leadId = Number(values[paramIdx]);
        rows = rows.filter(
          (r) => (r as AppointmentRow).lead_id === leadId
        );
      }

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
        return upper.includes("DESC")
          ? bTime.localeCompare(aTime)
          : aTime.localeCompare(bTime);
      });
    }

    // LIMIT
    const limitMatch = upper.match(/LIMIT\s+(\d+)/);
    if (limitMatch) {
      rows = rows.slice(0, parseInt(limitMatch[1]));
    }

    return rows as Row[];
  }

  // --- INSERT INTO LEADS ---
  if (upper.startsWith("INSERT INTO LEADS")) {
    const colsMatch = sqlText.match(/\(([^)]+)\)/g);
    if (!colsMatch || colsMatch.length < 2) return [];

    const columns = colsMatch[0]
      .replace(/[()]/g, "")
      .split(",")
      .map((c) => c.trim());
    const valuePlaceholders = colsMatch[1]
      .replace(/[()]/g, "")
      .split(",")
      .map((v) => v.trim());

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
      assigned_pm_id: null,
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

  // --- INSERT INTO APPOINTMENTS ---
  if (upper.startsWith("INSERT INTO APPOINTMENTS")) {
    const colsMatch = sqlText.match(/\(([^)]+)\)/g);
    if (!colsMatch || colsMatch.length < 2) return [];

    const columns = colsMatch[0]
      .replace(/[()]/g, "")
      .split(",")
      .map((c) => c.trim());
    const valuePlaceholders = colsMatch[1]
      .replace(/[()]/g, "")
      .split(",")
      .map((v) => v.trim());

    const id = ++memoryStore.appointmentIdSeq;
    const row: AppointmentRow = {
      id,
      lead_id: 0,
      scheduled_at: nowISO(),
      duration_minutes: 60,
      status: "scheduled",
      outcome_notes: null,
      pm_id: null,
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
    const table = upper.includes("LEADS")
      ? "leads"
      : upper.includes("APPOINTMENTS")
        ? "appointments"
        : null;
    if (!table) return [];

    const store =
      table === "leads" ? memoryStore.leads : memoryStore.appointments;

    const setMatch = sqlText.match(/SET\s+(.+?)(?:\s+WHERE|$)/is);
    const whereMatch = sqlText.match(/WHERE\s+(.+)$/is);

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
    const ts = nowISO();
    for (const r of targetRows) {
      Object.assign(r, updates, { updated_at: ts });
      store.set(r.id, r as never);
      result.push(r);
    }
    return result;
  }

  // --- DELETE ---
  if (upper.startsWith("DELETE")) {
    const table = upper.includes("LEADS")
      ? "leads"
      : upper.includes("APPOINTMENTS")
        ? "appointments"
        : null;
    if (!table) return [];

    const store =
      table === "leads" ? memoryStore.leads : memoryStore.appointments;

    const whereMatch = sqlText.match(/WHERE\s+(.+)$/is);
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

  return [];
}

// ---------------------------------------------------------------------------
// The `sql` tagged-template function — the app's single database interface.
//
// Attempts Tiger Cloud PostgreSQL first; falls back to in-memory if
// credentials are absent or the connection fails.
// ---------------------------------------------------------------------------

let initPromise: Promise<boolean> | null = null;

export const sql = async (
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<Row[]> => {
  // Init connection once
  if (!initPromise) {
    initPromise = initPgPool();
  }
  const connected = await initPromise;

  if (connected) {
    try {
      return await realQuery(strings, ...values);
    } catch (err) {
      console.warn("[db] Real query failed, falling back to memory:", (err as Error).message);
      // Fall through to memory
    }
  }

  return memoryQuery(strings, ...values);
};

// ---------------------------------------------------------------------------
// Schema migration — run when the module loads (best-effort)
// ---------------------------------------------------------------------------

async function runMigrations() {
  try {
    const client = new pg.Client({
      connectionString: TIGER_CONNECTION_STRING,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000,
    });

    await client.connect();

    // Create tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS leads (
        id              SERIAL PRIMARY KEY,
        address         TEXT NOT NULL,
        city            TEXT,
        state           TEXT,
        zip             TEXT,
        homeowner_name  TEXT,
        phone           TEXT,
        email           TEXT,
        lead_source     TEXT,
        status          TEXT NOT NULL DEFAULT 'new',
        notes           TEXT,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS appointments (
        id               SERIAL PRIMARY KEY,
        lead_id          INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        scheduled_at     TIMESTAMPTZ NOT NULL,
        duration_minutes INTEGER NOT NULL DEFAULT 60,
        status           TEXT NOT NULL DEFAULT 'scheduled',
        outcome_notes    TEXT,
        pm_id            INTEGER REFERENCES pm_profiles(id),
        created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS pm_profiles (
        id              SERIAL PRIMARY KEY,
        email           TEXT NOT NULL UNIQUE,
        password_hash   TEXT NOT NULL,
        name            TEXT NOT NULL,
        phone           TEXT NOT NULL,
        company_name    TEXT NOT NULL,
        service_areas   TEXT NOT NULL DEFAULT '[]',
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    // Add assigned_pm_id to leads if not exists
    await client.query(
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_pm_id INTEGER REFERENCES pm_profiles(id)`
    );

    // Add pm_id to appointments if not exists
    await client.query(
      `ALTER TABLE appointments ADD COLUMN IF NOT EXISTS pm_id INTEGER REFERENCES pm_profiles(id)`
    );

    // Create indexes (IF NOT EXISTS for idempotency)
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_appointments_lead_id ON appointments(lead_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at ON appointments(scheduled_at)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status)`);

    console.log("[db] Schema migration completed on Tiger Cloud");
    await client.end();
  } catch (err) {
    console.warn("[db] Schema migration skipped (DB not reachable):", (err as Error).message);
  }
}

// Run migrations eagerly (fire and forget — won't block the app)
runMigrations().catch(() => {});
