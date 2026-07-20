import { createFileRoute } from "@tanstack/react-router";
import { useState, useCallback } from "react";
import { usePmAuth } from "./__root";
import { clearOldLeads } from "~/services/lead-sources";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { pm } = usePmAuth();
  const [clearing, setClearing] = useState(false);
  const [clearResult, setClearResult] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  function handleLogout() {
    localStorage.removeItem("rf_token");
    localStorage.removeItem("rf_pm");
    window.location.href = "/";
  }

  const handleClearLeads = useCallback(async () => {
    setClearing(true);
    setClearResult(null);
    try {
      const result = await clearOldLeads();
      setClearResult(`Cleared ${result.deleted} lead(s) successfully.`);
      setShowConfirm(false);
    } catch (e) {
      setClearResult(
        e instanceof Error ? e.message : "Failed to clear leads",
      );
    } finally {
      setClearing(false);
    }
  }, []);

  return (
    <div className="px-4 py-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Settings</h2>
        <p className="mt-1 text-sm text-gray-500">
          Configure your Roofs R Us account and preferences.
        </p>
      </div>

      {/* PM Profile section */}
      {pm && (
        <div className="rounded-xl border border-gray-200 bg-white mb-4">
          <div className="border-b border-gray-100 px-4 py-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              Profile
            </h3>
          </div>
          <div className="divide-y divide-gray-100">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Name</span>
              <span className="text-sm font-medium text-gray-900">{pm.name}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Company</span>
              <span className="text-sm font-medium text-gray-900">{pm.company_name}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Email</span>
              <span className="text-sm font-medium text-gray-900">{pm.email}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Phone</span>
              <span className="text-sm font-medium text-gray-900">{pm.phone}</span>
            </div>
            <div className="px-4 py-3">
              <span className="text-sm text-gray-700">Service Areas</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {pm.service_areas.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lead Sources section */}
      <div className="rounded-xl border border-gray-200 bg-white mb-4">
        <div className="border-b border-gray-100 px-4 py-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
            Lead Sources
          </h3>
        </div>
        <div className="divide-y divide-gray-100">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-gray-700">Storm damage</span>
            <span className="inline-flex h-5 w-9 items-center rounded-full bg-blue-600 px-0.5">
              <span className="ml-auto h-4 w-4 rounded-full bg-white shadow" />
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-gray-700">Aging roofs</span>
            <span className="inline-flex h-5 w-9 items-center rounded-full bg-blue-600 px-0.5">
              <span className="ml-auto h-4 w-4 rounded-full bg-white shadow" />
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-gray-700">Insurance claims</span>
            <span className="inline-flex h-5 w-9 items-center rounded-full bg-blue-600 px-0.5">
              <span className="ml-auto h-4 w-4 rounded-full bg-white shadow" />
            </span>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-xl border border-red-200 bg-white mb-4">
        <div className="border-b border-red-100 px-4 py-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-red-500">
            Danger Zone
          </h3>
        </div>
        <div className="px-4 py-4">
          <p className="text-sm text-gray-600 mb-3">
            Clear all existing leads from the database. This is useful if you
            want to wipe old fake-address leads and regenerate fresh ones from
            the Discover page.
          </p>
          {clearResult && (
            <p className="mb-3 text-sm font-medium text-green-600">
              {clearResult}
            </p>
          )}
          {!showConfirm ? (
            <button
              onClick={() => setShowConfirm(true)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-red-300 bg-white text-sm font-semibold text-red-600 hover:bg-red-50 active:bg-red-100"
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
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              Clear All Leads
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-medium text-red-600">
                Are you sure? This will permanently delete all leads.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleClearLeads}
                  disabled={clearing}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-red-600 text-sm font-semibold text-white hover:bg-red-700 active:bg-red-800 disabled:opacity-50"
                >
                  {clearing ? "Clearing..." : "Yes, Delete All"}
                </button>
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={clearing}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Logout */}
      <button
        onClick={handleLogout}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white text-sm font-semibold text-red-600 hover:bg-red-50 active:bg-red-100"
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
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        Sign Out
      </button>

      <p className="mt-6 text-center text-xs text-gray-400">
        Roofs R Us v0.2.0 &mdash; Multi-PM Edition
      </p>
    </div>
  );
}
