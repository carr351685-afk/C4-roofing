import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="px-4 py-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Settings</h2>
        <p className="mt-1 text-sm text-gray-500">
          Configure your RoofFlow account and preferences.
        </p>
      </div>

      {/* Settings sections (placeholder) */}
      <div className="space-y-4">
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-4 py-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              Profile
            </h3>
          </div>
          <div className="divide-y divide-gray-100">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Business name</span>
              <span className="text-sm font-medium text-gray-900">RoofFlow</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Email</span>
              <span className="text-sm text-gray-400">Not set</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Phone</span>
              <span className="text-sm text-gray-400">Not set</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-4 py-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              Lead Sources
            </h3>
          </div>
          <div className="divide-y divide-gray-100">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Storm damage</span>
              <span className="inline-flex h-5 w-9 items-center rounded-full bg-gray-200 px-0.5">
                <span className="h-4 w-4 rounded-full bg-white shadow" />
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Aging roofs</span>
              <span className="inline-flex h-5 w-9 items-center rounded-full bg-gray-200 px-0.5">
                <span className="h-4 w-4 rounded-full bg-white shadow" />
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-gray-700">Real estate transactions</span>
              <span className="inline-flex h-5 w-9 items-center rounded-full bg-gray-200 px-0.5">
                <span className="h-4 w-4 rounded-full bg-white shadow" />
              </span>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400">
          RoofFlow v0.1.0 &mdash; More settings coming soon
        </p>
      </div>
    </div>
  );
}
