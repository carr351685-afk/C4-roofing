import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { getLead, updateLeadStatus, type Lead } from "~/services/leads";
import { usePmAuth } from "../__root";

export const Route = createFileRoute("/leads/$id")({
  component: LeadDetailPage,
});

// ---------------------------------------------------------------------------
// Status badge config
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  new: { label: "New", bg: "bg-gray-100", text: "text-gray-700" },
  contacted: { label: "Contacted", bg: "bg-blue-100", text: "text-blue-700" },
  qualified: {
    label: "Qualified",
    bg: "bg-green-100",
    text: "text-green-700",
  },
  appointment_booked: {
    label: "Appointment",
    bg: "bg-purple-100",
    text: "text-purple-700",
  },
  closed_won: {
    label: "Closed Won",
    bg: "bg-emerald-100",
    text: "text-emerald-700",
  },
  closed_lost: {
    label: "Closed Lost",
    bg: "bg-red-100",
    text: "text-red-700",
  },
};

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.new;
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

// Ordered status options for the dropdown (excluding the current status is handled in UI)
const STATUS_OPTIONS = [
  { value: "new", label: "Mark as New" },
  { value: "contacted", label: "Mark as Contacted" },
  { value: "qualified", label: "Mark as Qualified" },
  { value: "appointment_booked", label: "Mark Appointment Booked" },
  { value: "closed_won", label: "Mark Closed Won" },
  { value: "closed_lost", label: "Mark Closed Lost" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SOURCE_LABELS: Record<string, string> = {
  storm_damage: "Storm Damage",
  aging_roof: "Aging Roof",
  real_estate: "Real Estate",
  insurance_claim: "Insurance Claim",
  manual: "Manual Entry",
  inbound: "Inbound Request",
};

function formatSource(source: string | null): string {
  if (!source) return "\u2014";
  return SOURCE_LABELS[source] ?? source;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="animate-pulse px-4 py-6">
      <div className="mb-6 h-5 w-20 rounded bg-gray-200" />
      <div className="mb-6 space-y-3">
        <div className="h-7 w-48 rounded bg-gray-200" />
        <div className="h-5 w-32 rounded bg-gray-100" />
        <div className="h-6 w-24 rounded bg-gray-100" />
      </div>
      <div className="space-y-4">
        <div className="h-32 rounded-xl bg-gray-100" />
        <div className="h-32 rounded-xl bg-gray-100" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function LeadDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { token } = usePmAuth();

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await getLead({ data: { id: Number(id), token: token ?? undefined } });
        if (!result) {
          setError("Lead not found");
        } else {
          setLead(result);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load lead");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, token]);

  const handleStatusChange = useCallback(
    async (newStatus: string) => {
      if (!lead || updating) return;
      setUpdating(true);
      try {
        const updated = await updateLeadStatus({
          data: { id: lead.id, status: newStatus, token: token ?? undefined },
        });
        setLead(updated);
      } catch (e) {
        // Silently fail — status badge won't change
        console.error("Failed to update status:", e);
      } finally {
        setUpdating(false);
      }
    },
    [lead, token, updating],
  );

  if (loading) return <DetailSkeleton />;

  if (error || !lead) {
    return (
      <div className="px-4 py-6">
        <div className="flex flex-col items-center justify-center rounded-xl bg-red-50 px-6 py-16 text-center">
          <p className="text-red-600">{error || "Lead not found"}</p>
          <Link
            to="/leads"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white"
          >
            Back to leads
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      {/* Back button */}
      <button
        onClick={() => navigate({ to: "/leads" })}
        className="mb-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-700"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back
      </button>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          {lead.homeowner_name || "Unknown"}
        </h1>
        <p className="mt-1 text-base text-gray-500">{lead.address}</p>
        {lead.city && lead.state && (
          <p className="text-sm text-gray-400">
            {lead.city}, {lead.state} {lead.zip ?? ""}
          </p>
        )}
        <div className="mt-3 flex items-center gap-3">
          <StatusBadge status={lead.status} />
        </div>

        {/* Status changer dropdown */}
        <div className="mt-3">
          <label htmlFor="status-select" className="sr-only">
            Change lead status
          </label>
          <select
            id="status-select"
            value=""
            disabled={updating}
            onChange={(e) => {
              if (e.target.value) handleStatusChange(e.target.value);
            }}
            className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
          >
            <option value="" disabled>
              {updating ? "Updating..." : "Change status..."}
            </option>
            {STATUS_OPTIONS.filter((opt) => opt.value !== lead.status).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action buttons */}
      <div className="mb-6 flex gap-3">
        <button
          onClick={() => {}}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          Book Appointment
        </button>
        <button
          onClick={() => {}}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          Edit
        </button>
      </div>

      {/* Info cards */}
      <div className="space-y-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">Contact</h3>
          <div className="space-y-2">
            {lead.phone ? (
              <a href={`tel:${lead.phone}`} className="flex items-center gap-3 text-base text-blue-600 hover:text-blue-700">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 flex-shrink-0" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                {lead.phone}
              </a>
            ) : (
              <p className="flex items-center gap-3 text-base text-gray-400">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 flex-shrink-0" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                No phone
              </p>
            )}
            {lead.email ? (
              <a href={`mailto:${lead.email}`} className="flex items-center gap-3 text-base text-blue-600 hover:text-blue-700">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 flex-shrink-0" aria-hidden="true">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                {lead.email}
              </a>
            ) : (
              <p className="flex items-center gap-3 text-base text-gray-400">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 flex-shrink-0" aria-hidden="true">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                No email
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">Lead Info</h3>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-gray-400">Source</p>
              <p className="text-base text-gray-900">{formatSource(lead.lead_source)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Added</p>
              <p className="text-base text-gray-900">{formatDate(lead.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Last updated</p>
              <p className="text-base text-gray-900">{formatDate(lead.updated_at)}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">Notes</h3>
          {lead.notes ? (
            <p className="whitespace-pre-wrap text-base text-gray-700">{lead.notes}</p>
          ) : (
            <p className="text-base text-gray-400">No notes yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
