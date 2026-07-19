import { createServerFn } from "@tanstack/react-start";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PMProfile {
  id: number;
  email: string;
  name: string;
  phone: string;
  company_name: string;
  service_areas: string[];
  created_at: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  company_name: string;
  email: string;
  phone: string;
  password: string;
  service_areas: string[];
}

// ---------------------------------------------------------------------------
// Password hashing (bcryptjs — bundles correctly with Vite)
// ---------------------------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  // Dynamic import keeps bcryptjs (and its Buffer dependency) out of the client bundle
  const bcrypt = await import("bcryptjs");
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  const bcrypt = await import("bcryptjs");
  return bcrypt.compare(password, hash);
}

// ---------------------------------------------------------------------------
// In-memory session store
// ---------------------------------------------------------------------------

const sessions = new Map<string, { pmId: number; createdAt: number }>();

// Session tokens expire after 7 days
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createSession(pmId: number): string {
  // Clean up expired sessions
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (now - session.createdAt > SESSION_TTL_MS) {
      sessions.delete(token);
    }
  }

  const token = generateToken();
  sessions.set(token, { pmId, createdAt: now });
  return token;
}

export function getSessionPM(token: string): number | null {
  const session = sessions.get(token);
  if (!session) return null;

  // Check expiry
  if (Date.now() - session.createdAt > SESSION_TTL_MS) {
    sessions.delete(token);
    return null;
  }

  // Refresh session timestamp
  session.createdAt = Date.now();
  return session.pmId;
}

export function destroySession(token: string): void {
  sessions.delete(token);
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const loginPM = createServerFn().handler(
  async ({
    data,
  }: {
    data: LoginInput;
  }): Promise<{ pm: PMProfile; token: string }> => {
    const { sql } = await import("~/db");

    const rows = await sql`
      SELECT id, email, password_hash, name, phone, company_name, service_areas, created_at
      FROM pm_profiles
      WHERE email = ${data.email}
    `;

    if (rows.length === 0) {
      throw new Error("Invalid email or password");
    }

    const row = rows[0];
    const valid = await verifyPassword(data.password, String(row.password_hash));
    if (!valid) {
      throw new Error("Invalid email or password");
    }

    const pmId = Number(row.id);

    // Parse service_areas from JSON text
    let serviceAreas: string[] = [];
    try {
      serviceAreas =
        typeof row.service_areas === "string"
          ? JSON.parse(row.service_areas)
          : row.service_areas || [];
    } catch {
      serviceAreas = [];
    }

    const pm: PMProfile = {
      id: pmId,
      email: String(row.email),
      name: String(row.name),
      phone: String(row.phone),
      company_name: String(row.company_name),
      service_areas: serviceAreas,
      created_at: String(row.created_at),
    };

    const token = createSession(pmId);

    return { pm, token };
  },
);

export const registerPM = createServerFn().handler(
  async ({
    data,
  }: {
    data: RegisterInput;
  }): Promise<{ pm: PMProfile; token: string }> => {
    const { sql } = await import("~/db");

    // Check email uniqueness
    const existing = await sql`
      SELECT id FROM pm_profiles WHERE email = ${data.email}
    `;
    if (existing.length > 0) {
      throw new Error("An account with this email already exists");
    }

    // Hash password
    const passwordHash = await hashPassword(data.password);

    // Insert new PM
    const rows = await sql`
      INSERT INTO pm_profiles (email, password_hash, name, phone, company_name, service_areas)
      VALUES (${data.email}, ${passwordHash}, ${data.name}, ${data.phone},
              ${data.company_name}, ${JSON.stringify(data.service_areas)})
      RETURNING id, email, name, phone, company_name, service_areas, created_at
    `;

    const row = rows[0];
    const pmId = Number(row.id);

    // Parse service_areas
    let serviceAreas: string[] = [];
    try {
      serviceAreas =
        typeof row.service_areas === "string"
          ? JSON.parse(row.service_areas)
          : row.service_areas || [];
    } catch {
      serviceAreas = [];
    }

    const pm: PMProfile = {
      id: pmId,
      email: String(row.email),
      name: String(row.name),
      phone: String(row.phone),
      company_name: String(row.company_name),
      service_areas: serviceAreas,
      created_at: String(row.created_at),
    };

    const token = createSession(pmId);

    return { pm, token };
  },
);

export const logoutPM = createServerFn().handler(
  async ({
    data,
  }: {
    data: { token: string };
  }): Promise<void> => {
    destroySession(data.token);
  },
);

export const getCurrentPM = createServerFn().handler(
  async ({
    data,
  }: {
    data: { token: string };
  }): Promise<PMProfile | null> => {
    const pmId = getSessionPM(data.token);
    if (!pmId) return null;

    const { sql } = await import("~/db");

    const rows = await sql`
      SELECT id, email, name, phone, company_name, service_areas, created_at
      FROM pm_profiles
      WHERE id = ${pmId}
    `;

    if (rows.length === 0) return null;

    const row = rows[0];
    let serviceAreas: string[] = [];
    try {
      serviceAreas =
        typeof row.service_areas === "string"
          ? JSON.parse(row.service_areas)
          : row.service_areas || [];
    } catch {
      serviceAreas = [];
    }

    return {
      id: Number(row.id),
      email: String(row.email),
      name: String(row.name),
      phone: String(row.phone),
      company_name: String(row.company_name),
      service_areas: serviceAreas,
      created_at: String(row.created_at),
    };
  },
);
