import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { getLeads, type Lead } from "~/services/leads";

export const Route = createFileRoute("/leads")({
  component: LeadsPage,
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
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Skeleton loading rows
// ---------------------------------------------------------------------------

function SkeletonRow() {
  return (
    <div className="animate-pulse border-b border-gray-100 px-4 py-4">
      <div className="mb-2 h-5 w-2/3 rounded bg-gray-200" />
      <div className="mb-2 h-4 w-1/2 rounded bg-gray-100" />
      <div className="flex items-center justify-between">
        <div className="h-4 w-16 rounded bg-gray-100" />
        <div className="h-4 w-20 rounded bg-gray-100" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatLocation(lead: Lead): string {
  const parts = [lead.city, lead.state].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : lead.address;
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

function LeadsPage() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getLeads();
      setLeads(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // ---- Loading state ----
  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="mb-6">
          <div className="mb-1 h-8 w-24 animate-pulse rounded bg-gray-200" />
          <div className="h-4 w-48 animate-pulse rounded bg-gray-100" />
        </div>
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      </div>
    );
  }

  // ---- Error state ----
  if (error) {
    return (
      <div className="px-4 py-6">
        <div className="flex flex-col items-center justify-center rounded-xl bg-red-50 px-6 py-16 text-center">
          <p className="text-red-600">Failed to load leads</p>
          <p className="mt-1 text-sm text-red-400">{error}</p>
          <button
            onClick={fetchLeads}
            className="mt-4 min-h-[44px] rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // ---- Empty state ----
  if (leads.length === 0) {
    return (
      <div className="px-4 py-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Leads</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage your roofing leads and track their status.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-white px-6 py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-8 w-8 text-blue-500"
              aria-hidden="true"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-700">No leads yet</h3>
          <p className="mt-1 max-w-xs text-sm text-gray-500">
            Tap the button below to add your first lead manually, or wait for the
            platform to start finding homeowners who need roofing work.
          </p>
          <Link
            to="/leads/add"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800"
          >
            <PlusIcon />
            Add your first lead
          </Link>
        </div>
      </div>
    );
  }

  // ---- Leads list ----
  return (
    <div className="px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Leads</h2>
          <p className="mt-1 text-sm text-gray-500">
            {leads.length} lead{leads.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={fetchLeads}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          aria-label="Refresh leads"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
          </svg>
        </button>
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {leads.map((lead, i) => (
          <Link
            key={lead.id}
            to="/leads/$id"
            params={{ id: String(lead.id) }}
            className={`flex items-center justify-between px-4 py-4 hover:bg-gray-50 active:bg-gray-100 ${
              i < leads.length - 1 ? "border-b border-gray-100" : ""
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-gray-900">
                {lead.homeowner_name || "Unknown"}
              </p>
              <p className="truncate text-sm text-gray-500">
                {formatLocation(lead)}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <StatusBadge status={lead.status} />
                <span className="text-xs text-gray-400">
                  {formatDate(lead.created_at)}
                </span>
              </div>
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ml-3 h-5 w-5 flex-shrink-0 text-gray-300"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>
        ))}
      </div>

      {/* Floating action button */}
      <Link
        to="/leads/add"
        className="fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 active:bg-blue-800"
        aria-label="Add lead"
      >
        <PlusIcon />
      </Link>
    </div>
  );
}

function PlusIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
