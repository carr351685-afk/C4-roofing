import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useRef } from "react";
import { getLeads, updateLeadStatus, type Lead } from "~/services/leads";
import { runDiscoveryPipeline, type DiscoverySummary } from "~/services/lead-scoring";
import { usePmAuth } from "./__root";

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
// Auto-discovery toast
// ---------------------------------------------------------------------------

const LAST_DISCOVERY_KEY = "roofFlowLastDiscovery";
const AUTO_DISCOVERY_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

function shouldAutoDiscover(): boolean {
  try {
    const lastDiscovery = localStorage.getItem(LAST_DISCOVERY_KEY);
    if (!lastDiscovery) return true; // never run before
    const elapsed = Date.now() - parseInt(lastDiscovery, 10);
    return elapsed >= AUTO_DISCOVERY_INTERVAL_MS;
  } catch {
    return false;
  }
}

function markDiscoveryRun(): void {
  try {
    localStorage.setItem(LAST_DISCOVERY_KEY, String(Date.now()));
  } catch {
    // localStorage not available
  }
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

function LeadsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = usePmAuth();

  // If a child route is active, render the child (Outlet) instead of the list
  const isChildRoute = location.pathname !== "/leads" && location.pathname !== "/leads/";
  if (isChildRoute) {
    return (
      <div className="flex flex-col">
        <Outlet />
      </div>
    );
  }

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoDiscoveryRan = useRef(false);

  const showToast = useCallback((message: string, durationMs = 5000) => {
    setToast(message);
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    toastTimeout.current = setTimeout(() => setToast(null), durationMs);
  }, []);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getLeads({ data: { token: token ?? undefined } });
      setLeads(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const handleQuickStatus = useCallback(
    async (e: React.MouseEvent, leadId: number, newStatus: string) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        const updated = await updateLeadStatus({
          data: { id: leadId, status: newStatus, token: token ?? undefined },
        });
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? updated : l)),
        );
        showToast(
          `Lead marked as ${STATUS_CONFIG[newStatus]?.label ?? newStatus}`,
          2000,
        );
      } catch (err) {
        console.error("Failed to update lead status:", err);
      }
    },
    [token, showToast],
  );

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Auto-discovery: check if >24h since last run
  useEffect(() => {
    if (autoDiscoveryRan.current) return;
    if (!shouldAutoDiscover()) return;

    autoDiscoveryRan.current = true;

    let summary: DiscoverySummary;
    runDiscoveryPipeline()
      .then((s) => {
        summary = s;
        markDiscoveryRun();
        if (summary.new_leads > 0) {
          showToast(
            `🚀 Auto-discovered ${summary.new_leads} new lead${summary.new_leads !== 1 ? "s" : ""} since yesterday.`,
            6000,
          );
          // Refresh the leads list
          fetchLeads();
        }
      })
      .catch(() => {
        // Silently fail — auto-discovery is best-effort
      });
  }, [fetchLeads, showToast]);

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
        {/* Toast */}
        {toast && (
          <div className="fixed left-4 right-4 top-20 z-50 animate-slide-down rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
            {toast}
          </div>
        )}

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
            Tap &ldquo;Discover Leads&rdquo; to find homeowners who need roofing
            work, or add one manually.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              to="/leads/discover"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800"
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
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              Discover Leads
            </Link>
            <Link
              to="/leads/add"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100"
            >
              <PlusIcon />
              Add manually
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---- Leads list ----
  return (
    <div className="px-4 py-6">
      {/* Toast */}
      {toast && (
        <div className="fixed left-4 right-4 top-20 z-50 animate-slide-down rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Leads</h2>
          <p className="mt-1 text-sm text-gray-500">
            {leads.length} lead{leads.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link
            to="/leads/discover"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-3 text-sm font-medium text-blue-700 hover:bg-blue-100 active:bg-blue-200"
            aria-label="Discover leads"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <span className="hidden sm:inline">Discover</span>
          </Link>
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
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {leads.map((lead, i) => (
          <div
            key={lead.id}
            className={`${
              i < leads.length - 1 ? "border-b border-gray-100" : ""
            }`}
          >
            <Link
              to="/leads/$id"
              params={{ id: String(lead.id) }}
              className="flex items-center justify-between px-4 py-4 hover:bg-gray-50 active:bg-gray-100"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-gray-900">
                  {lead.homeowner_name || `New Lead — ${formatLocation(lead)}`}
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
            {/* Quick actions row */}
            <div className="flex items-center gap-1.5 px-4 pb-3">
              {lead.status !== "contacted" && lead.status !== "closed_won" && lead.status !== "closed_lost" && (
                <button
                  onClick={(e) => handleQuickStatus(e, lead.id, "contacted")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 active:bg-blue-200"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  Contacted
                </button>
              )}
              {lead.status !== "closed_lost" && lead.status !== "closed_won" && (
                <button
                  onClick={(e) => handleQuickStatus(e, lead.id, "closed_lost")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100 active:bg-red-200"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  Dead
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Floating action buttons */}
      <div className="fixed bottom-20 right-4 z-20 flex flex-col gap-3">
        <Link
          to="/leads/discover"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 active:bg-blue-800"
          aria-label="Discover leads"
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
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </Link>
        <Link
          to="/leads/add"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 active:bg-blue-800"
          aria-label="Add lead"
        >
          <PlusIcon />
        </Link>
      </div>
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
