import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { submitInspectionRequest } from "~/services/leads";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FormData {
  homeowner_name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  email: string;
  roof_concerns: string;
}

interface FormErrors {
  homeowner_name?: string;
  address?: string;
  city?: string;
  zip?: string;
  phone?: string;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function validate(data: FormData): FormErrors {
  const errors: FormErrors = {};
  if (!data.homeowner_name.trim()) errors.homeowner_name = "Full name is required";
  if (!data.address.trim()) errors.address = "Street address is required";
  if (!data.city.trim()) errors.city = "City is required";
  if (!data.zip.trim()) {
    errors.zip = "ZIP code is required";
  } else if (!/^\d{5}(-\d{4})?$/.test(data.zip.trim())) {
    errors.zip = "Enter a valid ZIP code";
  }
  if (!data.phone.trim()) {
    errors.phone = "Phone number is required";
  } else if (!/^[\d\s\-().+]{7,}$/.test(data.phone.trim())) {
    errors.phone = "Enter a valid phone number";
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Trust badge component
// ---------------------------------------------------------------------------

function TrustBadge({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">
      <span className="text-sm">{icon}</span>
      <span>{text}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// How it works step
// ---------------------------------------------------------------------------

function StepCard({
  number,
  title,
  description,
}: {
  number: number;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-600 text-lg font-bold text-white">
        {number}
      </div>
      <div>
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-gray-600">
          {description}
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Landing page component
// ---------------------------------------------------------------------------

function LandingPage() {
  const [formData, setFormData] = useState<FormData>({
    homeowner_name: "",
    address: "",
    city: "",
    state: "TX",
    zip: "",
    phone: "",
    email: "",
    roof_concerns: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error on change
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function handleBlur(
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    // Validate single field on blur
    const fieldErrors = validate(formData);
    const fieldError = fieldErrors[name as keyof FormErrors];
    setErrors((prev) => ({
      ...prev,
      [name]: fieldError,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const validationErrors = validate(formData);
    setErrors(validationErrors);
    // Mark all as touched
    setTouched({
      homeowner_name: true,
      address: true,
      city: true,
      zip: true,
      phone: true,
    });

    if (Object.keys(validationErrors).length > 0) return;

    setStatus("loading");

    try {
      await submitInspectionRequest({
        data: {
          homeowner_name: formData.homeowner_name.trim(),
          address: formData.address.trim(),
          city: formData.city.trim(),
          state: "TX",
          zip: formData.zip.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || undefined,
          roof_concerns: formData.roof_concerns.trim() || undefined,
        },
      });
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  function inputClass(name: keyof FormErrors) {
    const hasError = touched[name] && errors[name];
    return `h-12 w-full rounded-lg border px-4 text-base text-gray-900 placeholder-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      hasError
        ? "border-red-400 bg-red-50"
        : "border-gray-300 bg-white"
    }`;
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-16 pt-6">
      {/* ================================================================ */}
      {/* HERO */}
      {/* ================================================================ */}
      <section className="mb-10 text-center">
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-gray-900 sm:text-3xl">
          Is Your Roof Storm-Ready?
        </h1>
        <p className="mt-3 text-base leading-relaxed text-gray-600">
          Free roof inspection for Dallas-Fort Worth homeowners. No
          obligation.
        </p>

        {/* Trust badges */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <TrustBadge icon="🛡️" text="Licensed &amp; Insured" />
          <TrustBadge icon="📍" text="DFW Local" />
          <TrustBadge icon="✅" text="Free Inspection" />
        </div>

        {/* CTA — scrolls to form */}
        <a
          href="#inspection-form"
          className="mt-6 inline-block rounded-xl bg-blue-600 px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-200 active:scale-[0.98] active:bg-blue-800"
        >
          Get Your Free Inspection
        </a>
      </section>

      {/* ================================================================ */}
      {/* HOW IT WORKS */}
      {/* ================================================================ */}
      <section className="mb-10">
        <h2 className="mb-6 text-center text-lg font-bold text-gray-900">
          How It Works
        </h2>
        <div className="space-y-6">
          <StepCard
            number={1}
            title="Submit your info"
            description="Fill out the quick form below with your address and contact details. It takes less than a minute."
          />
          <StepCard
            number={2}
            title="We inspect your roof"
            description="Our licensed DFW roofing professional will conduct a thorough, no-cost assessment of your roof's condition."
          />
          <StepCard
            number={3}
            title="Get your report"
            description="You'll receive a detailed report and, if needed, a no-obligation quote — no pressure, just facts."
          />
        </div>
      </section>

      {/* ================================================================ */}
      {/* FORM */}
      {/* ================================================================ */}
      <section id="inspection-form" className="scroll-mt-20">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-1 text-lg font-bold text-gray-900">
            Request Your Free Inspection
          </h2>
          <p className="mb-5 text-sm text-gray-500">
            We&rsquo;ll contact you within 24 hours to schedule.
          </p>

          {status === "success" ? (
            /* ---------- SUCCESS STATE ---------- */
            <div className="flex flex-col items-center py-8 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <svg
                  className="h-8 w-8 text-green-600"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900">
                Thanks!
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-gray-600">
                We&rsquo;ll contact you within 24 hours to schedule your
                free inspection. No obligation — just a professional
                assessment of your roof.
              </p>
            </div>
          ) : (
            /* ---------- FORM ---------- */
            <form onSubmit={handleSubmit} noValidate>
              {/* Hidden lead source */}
              <input type="hidden" name="lead_source" value="inbound" />

              <div className="space-y-4">
                {/* Full Name */}
                <div>
                  <label
                    htmlFor="homeowner_name"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="homeowner_name"
                    name="homeowner_name"
                    type="text"
                    autoComplete="name"
                    placeholder="John Smith"
                    value={formData.homeowner_name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={inputClass("homeowner_name")}
                  />
                  {touched.homeowner_name && errors.homeowner_name && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.homeowner_name}
                    </p>
                  )}
                </div>

                {/* Street Address */}
                <div>
                  <label
                    htmlFor="address"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Street Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="address"
                    name="address"
                    type="text"
                    autoComplete="street-address"
                    placeholder="123 Main St"
                    value={formData.address}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={inputClass("address")}
                  />
                  {touched.address && errors.address && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.address}
                    </p>
                  )}
                </div>

                {/* City + State row */}
                <div className="grid grid-cols-5 gap-3">
                  <div className="col-span-3">
                    <label
                      htmlFor="city"
                      className="mb-1 block text-sm font-medium text-gray-700"
                    >
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Dallas"
                      value={formData.city}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={inputClass("city")}
                    />
                    {touched.city && errors.city && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.city}
                      </p>
                    )}
                  </div>
                  <div className="col-span-2">
                    <label
                      htmlFor="zip"
                      className="mb-1 block text-sm font-medium text-gray-700"
                    >
                      ZIP <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="zip"
                      name="zip"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="75201"
                      maxLength={10}
                      value={formData.zip}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      className={inputClass("zip")}
                    />
                    {touched.zip && errors.zip && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.zip}
                      </p>
                    )}
                  </div>
                </div>

                {/* State (readonly) */}
                <div className="hidden">
                  <input
                    id="state"
                    name="state"
                    type="text"
                    value="TX"
                    readOnly
                  />
                </div>

                {/* Phone */}
                <div>
                  <label
                    htmlFor="phone"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="(214) 555-0123"
                    value={formData.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={inputClass("phone")}
                  />
                  {touched.phone && errors.phone && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.phone}
                    </p>
                  )}
                </div>

                {/* Email (optional) */}
                <div>
                  <label
                    htmlFor="email"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Email <span className="text-gray-400">(optional)</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="john@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className="h-12 w-full rounded-lg border border-gray-300 bg-white px-4 text-base text-gray-900 placeholder-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Roof Concerns (optional) */}
                <div>
                  <label
                    htmlFor="roof_concerns"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Roof Concerns{" "}
                    <span className="text-gray-400">(optional)</span>
                  </label>
                  <textarea
                    id="roof_concerns"
                    name="roof_concerns"
                    rows={3}
                    placeholder="Hail damage, leaks, missing shingles, etc."
                    value={formData.roof_concerns}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-base text-gray-900 placeholder-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Error state */}
              {status === "error" && (
                <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                  Something went wrong. Please try again or call us
                  directly.
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={status === "loading"}
                className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-blue-600 text-base font-semibold text-white shadow-md shadow-blue-200 transition-all hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-200 active:scale-[0.98] active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === "loading" ? (
                  <span className="flex items-center gap-2">
                    <svg
                      className="h-5 w-5 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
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
                    Submitting&hellip;
                  </span>
                ) : (
                  "Get Your Free Inspection"
                )}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* ================================================================ */}
      {/* FOOTER */}
      {/* ================================================================ */}
      <footer className="mt-12 border-t border-gray-100 pt-6 text-center">
        <p className="text-sm text-gray-500">
          Serving Dallas-Fort Worth homeowners
        </p>
        <p className="mt-1 text-xs text-gray-400">
          &copy; 2026 Roofs R Us
        </p>
        <div className="mt-3 flex items-center justify-center gap-4 text-xs text-gray-400">
          <a href="#" className="hover:text-gray-600">
            Privacy
          </a>
          <span>&middot;</span>
          <a href="#" className="hover:text-gray-600">
            Terms
          </a>
          <span>&middot;</span>
          <Link
            to="/login"
            className="hover:text-blue-600"
          >
            PM Login
          </Link>
        </div>
      </footer>
    </div>
  );
}
