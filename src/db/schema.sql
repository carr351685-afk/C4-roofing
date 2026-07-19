-- RoofFlow database schema
-- Run this migration against the Neon database to set up tables.

-- Leads captured by the platform (storm damage, aging roofs, real estate, etc.)
CREATE TABLE IF NOT EXISTS leads (
    id              SERIAL PRIMARY KEY,
    address         TEXT NOT NULL,
    city            TEXT,
    state           TEXT,
    zip             TEXT,
    homeowner_name  TEXT,
    phone           TEXT,
    email           TEXT,
    lead_source     TEXT,        -- e.g. 'storm_damage', 'aging_roof', 'real_estate', 'insurance_claim', 'manual'
    status          TEXT NOT NULL DEFAULT 'new',  -- 'new', 'contacted', 'qualified', 'appointment_booked', 'closed_won', 'closed_lost'
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Appointments booked from qualified leads
CREATE TABLE IF NOT EXISTS appointments (
    id               SERIAL PRIMARY KEY,
    lead_id          INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    scheduled_at     TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    status           TEXT NOT NULL DEFAULT 'scheduled',  -- 'scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'
    outcome_notes    TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at);
CREATE INDEX IF NOT EXISTS idx_appointments_lead_id ON appointments(lead_id);
CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at ON appointments(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
