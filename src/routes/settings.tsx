import { createFileRoute } from "@tanstack/react-router";
import { usePmAuth } from "./__root";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { pm, token } = usePmAuth();

  function handleLogout() {
    localStorage.removeItem("rf_token");
    localStorage.removeItem("rf_pm");
    window.location.href = "/";
  }

  return (
    <div className="px-4 py-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Settings</h2>
        <p className="mt-1 text-sm text-gray-500">
          Configure your RoofFlow account and preferences.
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
        RoofFlow v0.2.0 &mdash; Multi-PM Edition
      </p>
    </div>
  );
}
