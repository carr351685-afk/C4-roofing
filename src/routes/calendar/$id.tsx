import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import {
  getAppointment,
  updateAppointmentStatus,
  type AppointmentWithLead,
} from "~/services/appointments";

export const Route = createFileRoute("/calendar/$id")({
  component: AppointmentDetailPage,
});

// ---------------------------------------------------------------------------
// Status config
// ---------------------------------------------------------------------------

const APPT_STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  scheduled: { label: "Scheduled", bg: "bg-blue-100", text: "text-blue-700" },
  confirmed: { label: "Confirmed", bg: "bg-green-100", text: "text-green-700" },
  completed: { label: "Completed", bg: "bg-emerald-100", text: "text-emerald-700" },
  cancelled: { label: "Cancelled", bg: "bg-red-100", text: "text-red-700" },
  no_show: { label: "No Show", bg: "bg-orange-100", text: "text-orange-700" },
};

function StatusBadge({ status }: { status: string }) {
  const config = APPT_STATUS_CONFIG[status] ?? APPT_STATUS_CONFIG.scheduled;
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// ---------------------------------------------------------------------------
// Confirmation dialog
// ---------------------------------------------------------------------------

function ConfirmDialog({
  open,
  title,
  message,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        <p className="mt-2 text-sm text-gray-600">{message}</p>
        <div className="mt-4 flex gap-3">
          <button
            onClick={onCancel}
            className="flex h-11 flex-1 items-center justify-center rounded-xl border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex h-11 flex-1 items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="animate-pulse px-4 py-4">
      <div className="mb-4 h-6 w-20 rounded bg-gray-200" />
      <div className="mb-4 h-8 w-40 rounded bg-gray-200" />
      <div className="mb-4 h-5 w-32 rounded bg-gray-100" />
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="mb-2 h-3 w-16 rounded bg-gray-100" />
            <div className="h-5 w-32 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

function AppointmentDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [appt, setAppt] = useState<AppointmentWithLead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [outcomeNotes, setOutcomeNotes] = useState("");

  // Confirm dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);

  const fetchAppointment = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getAppointment({ data: Number(id) });
      if (!result) {
        setError("Appointment not found");
      } else {
        setAppt(result);
        setOutcomeNotes(result.outcome_notes ?? "");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load appointment");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchAppointment();
  }, [fetchAppointment]);

  const triggerStatusUpdate = (status: string) => {
    setPendingStatus(status);
    setConfirmOpen(true);
  };

  const handleConfirmStatusUpdate = async () => {
    if (!pendingStatus || !appt) return;
    setConfirmOpen(false);
    setUpdating(true);
    try {
      await updateAppointmentStatus({
        id: appt.id,
        status: pendingStatus,
        outcomeNotes: outcomeNotes || undefined,
      });
      await fetchAppointment();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status");
    } finally {
      setUpdating(false);
      setPendingStatus(null);
    }
  };

  if (loading) return <DetailSkeleton />;

  if (error || !appt) {
    return (
      <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-red-600">{error || "Appointment not found"}</p>
        <Link
          to="/calendar"
          className="mt-4 flex h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-semibold text-white"
        >
          Back to Calendar
        </Link>
      </div>
    );
  }

  const statusLabel = APPT_STATUS_CONFIG[appt.status]?.label ?? appt.status;

  return (
    <div className="px-4 py-4">
      {/* Back nav */}
      <div className="mb-4 flex items-center gap-3">
        <Link
          to="/calendar"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
          aria-label="Back to calendar"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <h2 className="text-xl font-bold text-gray-900">Appointment</h2>
      </div>

      {/* Status badge */}
      <div className="mb-4">
        <StatusBadge status={appt.status} />
      </div>

      {/* Appointment details card */}
      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Appointment Details
        </h3>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-gray-400">Date</p>
            <p className="text-base font-semibold text-gray-900">
              {formatDate(appt.scheduled_at)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Time</p>
            <p className="text-base font-semibold text-gray-900">
              {formatTime(appt.scheduled_at)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Duration</p>
            <p className="text-base text-gray-900">{appt.duration_minutes} minutes</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Status</p>
            <p className="text-base text-gray-900">{statusLabel}</p>
          </div>
        </div>
      </div>

      {/* Linked lead card */}
      {appt.lead && (
        <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Homeowner
          </h3>
          <p className="text-lg font-bold text-gray-900">
            {appt.lead.homeowner_name || "Unknown"}
          </p>
          <p className="mt-1 text-sm text-gray-600">{appt.lead.address}</p>
          <div className="mt-3 space-y-1.5">
            {appt.lead.phone ? (
              <a
                href={`tel:${appt.lead.phone}`}
                className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                {appt.lead.phone}
              </a>
            ) : (
              <p className="flex items-center gap-2 text-sm text-gray-400">No phone</p>
            )}
            {appt.lead.email ? (
              <a
                href={`mailto:${appt.lead.email}`}
                className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                {appt.lead.email}
              </a>
            ) : (
              <p className="flex items-center gap-2 text-sm text-gray-400">No email</p>
            )}
          </div>
          <Link
            to="/leads/$id"
            params={{ id: String(appt.lead.id) }}
            className="mt-4 flex h-11 items-center justify-center rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            View Lead
          </Link>
        </div>
      )}

      {/* Status update buttons */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
          Update Status
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {appt.status !== "confirmed" && (
            <button
              onClick={() => triggerStatusUpdate("confirmed")}
              disabled={updating}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-green-50 text-sm font-semibold text-green-700 hover:bg-green-100 active:bg-green-200 disabled:opacity-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Confirm
            </button>
          )}
          {appt.status !== "completed" && (
            <button
              onClick={() => triggerStatusUpdate("completed")}
              disabled={updating}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-emerald-50 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 active:bg-emerald-200 disabled:opacity-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              Complete
            </button>
          )}
          {appt.status !== "cancelled" && (
            <button
              onClick={() => triggerStatusUpdate("cancelled")}
              disabled={updating}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100 active:bg-red-200 disabled:opacity-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              Cancel
            </button>
          )}
          {appt.status !== "no_show" && (
            <button
              onClick={() => triggerStatusUpdate("no_show")}
              disabled={updating}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-orange-50 text-sm font-semibold text-orange-700 hover:bg-orange-100 active:bg-orange-200 disabled:opacity-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <circle cx="12" cy="12" r="10" />
                <line x1="8" y1="15" x2="16" y2="15" />
              </svg>
              No-Show
            </button>
          )}
        </div>
      </div>

      {/* Outcome notes */}
      {(appt.status === "completed" || appt.status === "cancelled" || appt.status === "no_show") && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Outcome Notes
          </h3>
          <textarea
            value={outcomeNotes}
            onChange={(e) => setOutcomeNotes(e.target.value)}
            placeholder="Add notes about the outcome..."
            rows={3}
            className="w-full rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirmOpen}
        title={`Mark as ${pendingStatus?.replace("_", " ") ?? ""}?`}
        message={`Are you sure you want to change this appointment status to ${pendingStatus?.replace("_", " ") ?? ""}?`}
        onConfirm={handleConfirmStatusUpdate}
        onCancel={() => {
          setConfirmOpen(false);
          setPendingStatus(null);
        }}
      />
    </div>
  );
}
