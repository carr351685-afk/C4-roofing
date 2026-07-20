import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { runDiscoveryPipeline, type DiscoverySummary } from "~/services/lead-scoring";

export const Route = createFileRoute("/leads/discover")({
  component: DiscoverPage,
});

// ---------------------------------------------------------------------------
// Source label/icon helpers
// ---------------------------------------------------------------------------

const SOURCE_CONFIG: Record<string, { label: string; icon: string; color: string }> = {
  storm_damage: {
    label: "Storm Damage",
    icon: "🌩️",
    color: "bg-orange-100 text-orange-700 border-orange-200",
  },
  aging_roof: {
    label: "Aging Roof",
    icon: "🏚️",
    color: "bg-amber-100 text-amber-700 border-amber-200",
  },
  insurance_claim: {
    label: "Insurance Claim",
    icon: "📋",
    color: "bg-blue-100 text-blue-700 border-blue-200",
  },
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function DiscoverPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "running" | "complete" | "error">("idle");
  const [result, setResult] = useState<DiscoverySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  async function handleDiscover() {
    setStatus("running");
    setError(null);
    setResult(null);

    // Simulated progress animation
    const progressInterval = setInterval(() => {
      setProgress((p) => {
        if (p >= 90) return p;
        return p + Math.random() * 15;
      });
    }, 400);

    try {
      const summary = await runDiscoveryPipeline();
      clearInterval(progressInterval);
      setProgress(100);
      setResult(summary);
      setStatus("complete");
    } catch (e) {
      clearInterval(progressInterval);
      setProgress(0);
      setError(e instanceof Error ? e.message : "Discovery failed. Please try again.");
      setStatus("error");
    }
  }

  // ---- Idle state ----
  if (status === "idle") {
    return (
      <div className="px-4 py-6">
        {/* Back button */}
        <button
          onClick={() => navigate({ to: "/leads" })}
          className="mb-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-700"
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
            <path d="m15 18-6-6 6-6" />
          </svg>
          Back to Leads
        </button>

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Discover Leads</h1>
          <p className="mt-1 text-sm text-gray-500">
            Roofs R Us scans multiple data sources to find homeowners who need
            roofing work — storm damage reports, aging roofs, and insurance
            claims.
          </p>
        </div>

        {/* Info cards */}
        <div className="mb-6 space-y-3">
          {Object.entries(SOURCE_CONFIG).map(([key, config]) => (
            <div
              key={key}
              className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${config.color}`}
            >
              <span className="text-2xl" aria-hidden="true">
                {config.icon}
              </span>
              <div>
                <p className="text-sm font-semibold">{config.label}</p>
                <p className="text-xs opacity-75">
                  {key === "storm_damage"
                    ? "NOAA storm event data — hail, wind, tornado reports"
                    : key === "aging_roof"
                      ? "Property records — roofs 15–30 years old, due for replacement"
                      : "Recent insurance claims for roof damage in your area"}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <button
          onClick={handleDiscover}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800"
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
          Run Discovery
        </button>

        <p className="mt-3 text-center text-xs text-gray-400">
          Takes about 5–10 seconds. We&apos;ll check all 3 sources and
          deduplicate results.
        </p>
      </div>
    );
  }

  // ---- Running state ----
  if (status === "running") {
    return (
      <div className="px-4 py-6">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Discovering Leads</h1>
          <p className="mt-1 text-sm text-gray-500">
            Scanning storm data, property records, and insurance claims...
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-gray-700">
              {Math.round(progress)}%
            </span>
            <span className="text-gray-400">
              {progress < 30
                ? "Querying NOAA..."
                : progress < 60
                  ? "Checking property records..."
                  : progress < 85
                    ? "Scanning insurance claims..."
                    : "Scoring & deduplicating..."}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500 ease-out"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>

        {/* Animated source indicators */}
        <div className="space-y-3">
          {Object.entries(SOURCE_CONFIG).map(([key, config]) => (
            <div
              key={key}
              className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
            >
              <span className="text-xl" aria-hidden="true">
                {config.icon}
              </span>
              <span className="text-sm font-medium text-gray-700">
                {config.label}
              </span>
              <span className="ml-auto flex h-6 w-6 items-center justify-center">
                <svg
                  className="h-5 w-5 animate-spin text-blue-500"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---- Error state ----
  if (status === "error") {
    return (
      <div className="px-4 py-6">
        <button
          onClick={() => navigate({ to: "/leads" })}
          className="mb-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-700"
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
            <path d="m15 18-6-6 6-6" />
          </svg>
          Back to Leads
        </button>

        <div className="flex flex-col items-center justify-center rounded-xl bg-red-50 px-6 py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-8 w-8 text-red-500"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-red-700">
            Discovery failed
          </h3>
          <p className="mt-1 max-w-xs text-sm text-red-500">
            {error || "Something went wrong. Please try again."}
          </p>
          <button
            onClick={handleDiscover}
            className="mt-6 flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 active:bg-red-800"
          >
            Retry Discovery
          </button>
        </div>
      </div>
    );
  }

  // ---- Complete state ----
  if (status === "complete" && result) {
    const hasNew = result.new_leads > 0;

    return (
      <div className="px-4 py-6">
        <button
          onClick={() => navigate({ to: "/leads" })}
          className="mb-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-700"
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
            <path d="m15 18-6-6 6-6" />
          </svg>
          Back to Leads
        </button>

        {/* Result hero */}
        <div
          className={`mb-6 rounded-2xl px-6 py-8 text-center ${
            hasNew
              ? "bg-gradient-to-br from-blue-500 to-blue-700 text-white"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          {hasNew ? (
            <>
              <div className="mb-3 flex justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-8 w-8"
                    aria-hidden="true"
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
              </div>
              <p className="text-3xl font-bold">{result.new_leads}</p>
              <p className="text-lg font-medium opacity-90">New Leads Found</p>
              <p className="mt-2 text-sm opacity-75">
                {result.duplicates_skipped > 0
                  ? `${result.duplicates_skipped} duplicates skipped · `
                  : ""}
                {result.below_threshold > 0
                  ? `${result.below_threshold} below quality threshold`
                  : "All passed quality threshold"}
              </p>
            </>
          ) : (
            <>
              <div className="mb-3 flex justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-8 w-8 text-gray-400"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                </div>
              </div>
              <p className="text-xl font-bold">No New Leads</p>
              <p className="mt-1 text-sm opacity-75">
                All discovered leads already exist in your pipeline.
                {result.duplicates_skipped > 0 &&
                  ` ${result.duplicates_skipped} duplicates were skipped.`}
              </p>
            </>
          )}
        </div>

        {/* Source breakdown */}
        <h3 className="mb-3 text-sm font-semibold text-gray-500">
          RESULTS BY SOURCE
        </h3>
        <div className="mb-6 space-y-2">
          {Object.entries(SOURCE_CONFIG).map(([key, config]) => {
            const stats = result.by_source[key];
            return (
              <div
                key={key}
                className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
              >
                <span className="text-xl" aria-hidden="true">
                  {config.icon}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {config.label}
                  </p>
                  <p className="text-xs text-gray-400">
                    {stats
                      ? `${stats.discovered} found · ${stats.added} added`
                      : "0 found · 0 added"}
                  </p>
                </div>
                {stats && stats.added > 0 && (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-700">
                    {stats.added}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Action buttons */}
        <div className="space-y-3">
          <Link
            to="/leads"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800"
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
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            View All Leads
          </Link>

          <button
            onClick={handleDiscover}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white text-base font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100"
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
            Run Again
          </button>
        </div>
      </div>
    );
  }

  return null;
}
