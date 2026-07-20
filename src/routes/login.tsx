import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { loginPM } from "~/services/auth";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await loginPM({
        data: { email: email.trim(), password },
      });

      // Store session in localStorage
      localStorage.setItem("rf_token", result.token);
      localStorage.setItem("rf_pm", JSON.stringify(result.pm));

      // Use window.location.replace for reliable full-page navigation
      // (avoids SSR conflicts and works even if href assignment is blocked)
      try {
        window.location.replace("/leads");
      } catch (navErr) {
        console.error("[login] Redirect failed:", navErr);
        window.location.href = "/leads";
      }
    } catch (err) {
      console.error("[login] Login failed:", err);
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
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
      <main className="flex flex-1 items-start justify-center px-4 pt-12">
        <div className="w-full max-w-sm">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h1 className="text-xl font-bold text-gray-900">PM Login</h1>
            <p className="mt-1 text-sm text-gray-500">
              Sign in to manage your roofing leads
            </p>

            {error && (
              <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 w-full rounded-lg border border-gray-300 bg-white px-4 text-base text-gray-900 placeholder-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 w-full rounded-lg border border-gray-300 bg-white px-4 text-base text-gray-900 placeholder-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Remember me */}
              <div className="flex items-center gap-2">
                <input
                  id="remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label
                  htmlFor="remember"
                  className="text-sm text-gray-600"
                >
                  Remember me
                </label>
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
                    Signing in&hellip;
                  </span>
                ) : (
                  "Sign In"
                )}
              </button>
            </form>

            {/* Register link */}
            <p className="mt-4 text-center text-sm text-gray-500">
              Don&rsquo;t have an account?{" "}
              <a
                href="/register"
                className="font-medium text-blue-600 hover:text-blue-700"
              >
                Register here
              </a>
            </p>
          </div>

          {/* Back link */}
          <div className="mt-4 text-center">
            <a
              href="/"
              className="text-sm text-gray-400 hover:text-gray-600"
            >
              &larr; Back to home
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
