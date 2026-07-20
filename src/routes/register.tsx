import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { registerPM } from "~/services/auth";

// ---------------------------------------------------------------------------
// DFW Counties
// ---------------------------------------------------------------------------

const DFW_COUNTIES = [
  "Dallas",
  "Tarrant",
  "Collin",
  "Denton",
  "Rockwall",
  "Ellis",
  "Johnson",
  "Kaufman",
  "Parker",
  "Wise",
] as const;

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export const Route = createFileRoute("/register")({
  component: RegisterPage,
});

// ---------------------------------------------------------------------------
// Form state
// ---------------------------------------------------------------------------

interface FormData {
  name: string;
  company_name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  service_areas: string[];
}

interface FormErrors {
  name?: string;
  company_name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  service_areas?: string;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function validate(data: FormData): FormErrors {
  const errors: FormErrors = {};
  if (!data.name.trim()) errors.name = "Full name is required";
  if (!data.company_name.trim()) errors.company_name = "Company name is required";
  if (!data.email.trim()) {
    errors.email = "Email is required";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errors.email = "Enter a valid email address";
  }
  if (!data.phone.trim()) {
    errors.phone = "Phone number is required";
  } else if (!/^[\d\s\-().+]{7,}$/.test(data.phone.trim())) {
    errors.phone = "Enter a valid phone number";
  }
  if (!data.password) {
    errors.password = "Password is required";
  } else if (data.password.length < 8) {
    errors.password = "Password must be at least 8 characters";
  }
  if (data.password !== data.confirmPassword) {
    errors.confirmPassword = "Passwords do not match";
  }
  if (data.service_areas.length === 0) {
    errors.service_areas = "Select at least one service area";
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function RegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<FormData>({
    name: "",
    company_name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    service_areas: [],
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function toggleCounty(county: string) {
    setFormData((prev) => {
      const areas = prev.service_areas.includes(county)
        ? prev.service_areas.filter((c) => c !== county)
        : [...prev.service_areas, county];
      return { ...prev, service_areas: areas };
    });
    if (errors.service_areas) {
      setErrors((prev) => ({ ...prev, service_areas: undefined }));
    }
  }

  function toggleSelectAll() {
    setFormData((prev) => {
      const allSelected = DFW_COUNTIES.every((c) =>
        prev.service_areas.includes(c),
      );
      return {
        ...prev,
        service_areas: allSelected ? [] : [...DFW_COUNTIES],
      };
    });
    if (errors.service_areas) {
      setErrors((prev) => ({ ...prev, service_areas: undefined }));
    }
  }

  const allSelected = DFW_COUNTIES.every((c) =>
    formData.service_areas.includes(c),
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    const validationErrors = validate(formData);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);

    try {
      const result = await registerPM({
        data: {
          name: formData.name.trim(),
          company_name: formData.company_name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          password: formData.password,
          service_areas: formData.service_areas,
        },
      });

      // Store session in localStorage
      localStorage.setItem("rf_token", result.token);
      localStorage.setItem("rf_pm", JSON.stringify(result.pm));

      // Use window.location.replace for reliable full-page navigation
      try {
        window.location.replace("/leads");
      } catch (navErr) {
        console.error("[register] Redirect failed:", navErr);
        window.location.href = "/leads";
      }
    } catch (err) {
      console.error("[register] Registration failed:", err);
      setServerError(
        err instanceof Error ? err.message : "Registration failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function inputClass(field: keyof FormErrors) {
    const hasError = errors[field];
    return `h-12 w-full rounded-lg border px-4 text-base text-gray-900 placeholder-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      hasError ? "border-red-400 bg-red-50" : "border-gray-300 bg-white"
    }`;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-gray-50">
      {/* Header */}
      <header className="flex h-14 items-center border-b border-gray-200 bg-white px-4">
        <a href="/" className="flex items-center gap-2">
          <span className="text-xl" role="img" aria-label="Roofs R Us logo">
            🏠
          </span>
          <span className="text-lg font-bold tracking-tight text-gray-900">
            Roofs R Us
          </span>
        </a>
      </header>

      {/* Form */}
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-8">
        <div className="w-full max-w-sm">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h1 className="text-xl font-bold text-gray-900">Create Account</h1>
            <p className="mt-1 text-sm text-gray-500">
              Set up your PM profile to start receiving leads
            </p>

            {serverError && (
              <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Full Name */}
              <div>
                <label
                  htmlFor="name"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="John Smith"
                  value={formData.name}
                  onChange={handleChange}
                  className={inputClass("name")}
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-red-600">{errors.name}</p>
                )}
              </div>

              {/* Company Name */}
              <div>
                <label
                  htmlFor="company_name"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Company Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="company_name"
                  name="company_name"
                  type="text"
                  autoComplete="organization"
                  placeholder="ABC Roofing"
                  value={formData.company_name}
                  onChange={handleChange}
                  className={inputClass("company_name")}
                />
                {errors.company_name && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.company_name}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className={inputClass("email")}
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                )}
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
                  className={inputClass("phone")}
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-red-600">{errors.phone}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                  value={formData.password}
                  onChange={handleChange}
                  className={inputClass("password")}
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={inputClass("confirmPassword")}
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.confirmPassword}
                  </p>
                )}
              </div>

              {/* Service Areas */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Service Areas <span className="text-red-500">*</span>
                </label>

                {errors.service_areas && (
                  <p className="mb-2 text-xs text-red-600">
                    {errors.service_areas}
                  </p>
                )}

                {/* Select All toggle */}
                <label className="mb-2 flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    {allSelected ? "Deselect All" : "Select All"}
                  </span>
                </label>

                {/* County checkboxes */}
                <div className="grid grid-cols-2 gap-2">
                  {DFW_COUNTIES.map((county) => (
                    <label
                      key={county}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 hover:bg-gray-50 active:bg-gray-100"
                    >
                      <input
                        type="checkbox"
                        checked={formData.service_areas.includes(county)}
                        onChange={() => toggleCounty(county)}
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">{county}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex h-12 w-full items-center justify-center rounded-xl bg-blue-600 text-base font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.98] active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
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
                    Creating Account&hellip;
                  </span>
                ) : (
                  "Create Account"
                )}
              </button>
            </form>

            {/* Login link */}
            <p className="mt-4 text-center text-sm text-gray-500">
              Already have an account?{" "}
              <a
                href="/login"
                className="font-medium text-blue-600 hover:text-blue-700"
              >
                Sign in
              </a>
            </p>
          </div>

          {/* Back link */}
          <div className="mt-4 text-center">
            <a href="/" className="text-sm text-gray-400 hover:text-gray-600">
              &larr; Back to home
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
