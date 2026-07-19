import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { addLead, type AddLeadInput } from "~/services/leads";

export const Route = createFileRoute("/leads/add")({
  component: AddLeadPage,
});

// ---------------------------------------------------------------------------
// Source options
// ---------------------------------------------------------------------------

const SOURCE_OPTIONS = [
  { value: "storm_damage", label: "Storm Damage" },
  { value: "aging_roof", label: "Aging Roof" },
  { value: "real_estate", label: "Real Estate" },
  { value: "insurance_claim", label: "Insurance Claim" },
  { value: "manual", label: "Manual Entry" },
];

const STATE_OPTIONS = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];

// ---------------------------------------------------------------------------
// Form state
// ---------------------------------------------------------------------------

interface FormState {
  homeowner_name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  email: string;
  lead_source: string;
  notes: string;
}

const INITIAL_FORM: FormState = {
  homeowner_name: "",
  address: "",
  city: "",
  state: "",
  zip: "",
  phone: "",
  email: "",
  lead_source: "manual",
  notes: "",
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function AddLeadPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function updateField(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    // Clear error for that field
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validate(): boolean {
    const newErrors: Partial<Record<keyof FormState, string>> = {};
    if (!form.homeowner_name.trim()) {
      newErrors.homeowner_name = "Homeowner name is required";
    }
    if (!form.address.trim()) {
      newErrors.address = "Address is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!validate()) return;

    setSaving(true);
    try {
      const lead = await addLead({
        homeowner_name: form.homeowner_name.trim(),
        address: form.address.trim(),
        city: form.city.trim() || undefined,
        state: form.state || undefined,
        zip: form.zip.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        lead_source: form.lead_source || undefined,
        notes: form.notes.trim() || undefined,
      });

      // Redirect to the new lead's detail page
      navigate({ to: "/leads/$id", params: { id: String(lead.id) } });
    } catch (e) {
      setSubmitError(
        e instanceof Error ? e.message : "Failed to save lead. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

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
        Back
      </button>

      <h1 className="mb-6 text-2xl font-bold text-gray-900">Add Lead</h1>

      {submitError && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="space-y-4">
          {/* Homeowner name */}
          <div>
            <label
              htmlFor="homeowner_name"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Homeowner name <span className="text-red-500">*</span>
            </label>
            <input
              id="homeowner_name"
              type="text"
              value={form.homeowner_name}
              onChange={(e) => updateField("homeowner_name", e.target.value)}
              className={`w-full rounded-lg border px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                errors.homeowner_name ? "border-red-300" : "border-gray-300"
              }`}
              placeholder="John Smith"
            />
            {errors.homeowner_name && (
              <p className="mt-1 text-sm text-red-500">
                {errors.homeowner_name}
              </p>
            )}
          </div>

          {/* Address */}
          <div>
            <label
              htmlFor="address"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Address <span className="text-red-500">*</span>
            </label>
            <input
              id="address"
              type="text"
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
              className={`w-full rounded-lg border px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                errors.address ? "border-red-300" : "border-gray-300"
              }`}
              placeholder="123 Main St"
            />
            {errors.address && (
              <p className="mt-1 text-sm text-red-500">{errors.address}</p>
            )}
          </div>

          {/* City */}
          <div>
            <label
              htmlFor="city"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              City
            </label>
            <input
              id="city"
              type="text"
              value={form.city}
              onChange={(e) => updateField("city", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Austin"
            />
          </div>

          {/* State + ZIP row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="state"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                State
              </label>
              <select
                id="state"
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">—</option>
                {STATE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="zip"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                ZIP
              </label>
              <input
                id="zip"
                type="text"
                value={form.zip}
                onChange={(e) => updateField("zip", e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="78701"
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label
              htmlFor="phone"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Phone
            </label>
            <input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="(512) 555-0123"
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="john@example.com"
            />
          </div>

          {/* Lead source */}
          <div>
            <label
              htmlFor="lead_source"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Lead source
            </label>
            <select
              id="lead_source"
              value={form.lead_source}
              onChange={(e) => updateField("lead_source", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {SOURCE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="notes"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Notes
            </label>
            <textarea
              id="notes"
              rows={4}
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Any notes about this lead..."
            />
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => navigate({ to: "/leads" })}
            className="flex min-h-[48px] flex-1 items-center justify-center rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[48px] flex-1 items-center justify-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <svg
                  className="h-5 w-5 animate-spin"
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
                Saving...
              </span>
            ) : (
              "Save Lead"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
