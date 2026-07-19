import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import { getLeads, type Lead } from "~/services/leads";
import { bookAppointment } from "~/services/appointments";

export const Route = createFileRoute("/calendar/book")({
  component: BookAppointmentPage,
});

// ---------------------------------------------------------------------------
// Status badge (reused from leads)
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  new: { label: "New", bg: "bg-gray-100", text: "text-gray-700" },
  contacted: { label: "Contacted", bg: "bg-blue-100", text: "text-blue-700" },
  qualified: { label: "Qualified", bg: "bg-green-100", text: "text-green-700" },
  appointment_booked: { label: "Appointment", bg: "bg-purple-100", text: "text-purple-700" },
  closed_won: { label: "Closed Won", bg: "bg-emerald-100", text: "text-emerald-700" },
  closed_lost: { label: "Closed Lost", bg: "bg-red-100", text: "text-red-700" },
};

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.new;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Calendar mini helpers
// ---------------------------------------------------------------------------

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function startDayOfWeek(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

function toDateString(year: number, month: number, day: number): string {
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function isToday(year: number, month: number, day: number): boolean {
  const now = new Date();
  return (
    now.getFullYear() === year &&
    now.getMonth() + 1 === month &&
    now.getDate() === day
  );
}

// ---------------------------------------------------------------------------
// Time slots
// ---------------------------------------------------------------------------

function generateTimeSlots(): string[] {
  const slots: string[] = [];
  for (let h = 8; h <= 18; h++) {
    const hour = h > 12 ? h - 12 : h;
    const ampm = h >= 12 ? "PM" : "AM";
    slots.push(`${hour}:00 ${ampm}`);
    if (h < 18) {
      slots.push(`${hour}:30 ${ampm}`);
    }
  }
  return slots;
}

const TIME_SLOTS = generateTimeSlots();
const DURATIONS = [30, 60, 90, 120];

// ---------------------------------------------------------------------------
// Step indicator
// ---------------------------------------------------------------------------

function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="mb-4 flex items-center justify-center gap-2">
      {[1, 2, 3].map((step) => (
        <div key={step} className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
              step <= currentStep
                ? "bg-blue-600 text-white"
                : "bg-gray-200 text-gray-500"
            }`}
          >
            {step < currentStep ? (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              step
            )}
          </div>
          {step < 3 && (
            <div className={`h-0.5 w-6 ${step < currentStep ? "bg-blue-600" : "bg-gray-200"}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

function BookAppointmentPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  // Step 1: Lead selection
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  // Step 2: Date & Time
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [duration, setDuration] = useState(60);

  // Step 3: Confirm
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchLeads() {
      try {
        const result = await getLeads();
        setLeads(result);
      } catch {
        setLeads([]);
      } finally {
        setLeadsLoading(false);
      }
    }
    fetchLeads();
  }, []);

  // Filter leads by search
  const filteredLeads = useMemo(() => {
    if (!searchQuery.trim()) return leads;
    const q = searchQuery.toLowerCase();
    return leads.filter(
      (l) =>
        (l.homeowner_name && l.homeowner_name.toLowerCase().includes(q)) ||
        l.address.toLowerCase().includes(q)
    );
  }, [leads, searchQuery]);

  // Calendar grid
  const calendarDays = useMemo(() => {
    const daysInM = daysInMonth(calYear, calMonth);
    const startDay = startDayOfWeek(calYear, calMonth);
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < startDay; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= daysInM; d++) {
      cells.push({ day: d, dateStr: toDateString(calYear, calMonth, d) });
    }
    return cells;
  }, [calYear, calMonth]);

  const goToPrevMonth = () => {
    if (calMonth === 1) { setCalYear(calYear - 1); setCalMonth(12); }
    else { setCalMonth(calMonth - 1); }
  };

  const goToNextMonth = () => {
    if (calMonth === 12) { setCalYear(calYear + 1); setCalMonth(1); }
    else { setCalMonth(calMonth + 1); }
  };

  // Build summary for step 3
  const summaryDate = useMemo(() => {
    if (selectedDay === null || !selectedTime) return null;
    const monthName = MONTHS[calMonth - 1];
    return `${monthName} ${selectedDay}, ${calYear} at ${selectedTime}`;
  }, [selectedDay, selectedTime, calMonth, calYear]);

  const selectedDateISO = useMemo(() => {
    if (selectedDay === null || !selectedTime) return null;
    // Parse the time slot like "10:30 AM"
    const timeMatch = selectedTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!timeMatch) return null;
    let hour = parseInt(timeMatch[1]);
    const min = parseInt(timeMatch[2]);
    const ampm = timeMatch[3].toUpperCase();
    if (ampm === "PM" && hour !== 12) hour += 12;
    if (ampm === "AM" && hour === 12) hour = 0;
    const d = new Date(calYear, calMonth - 1, selectedDay, hour, min);
    return d.toISOString();
  }, [selectedDay, selectedTime, calYear, calMonth]);

  const canGoNextStep1 = selectedLead !== null;
  const canGoNextStep2 = selectedDay !== null && selectedTime !== null;

  const handleBook = async () => {
    if (!selectedLead || !selectedDateISO) return;
    setBooking(true);
    setError(null);
    try {
      await bookAppointment({
        leadId: selectedLead.id,
        scheduledAt: selectedDateISO,
        durationMinutes: duration,
      });
      // Navigate to calendar showing the booked date
      const dateStr = toDateString(calYear, calMonth, selectedDay!);
      navigate({ to: "/calendar", search: { date: dateStr } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to book appointment");
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="px-4 py-4">
      {/* Back & title */}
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
        <h2 className="text-xl font-bold text-gray-900">Book Appointment</h2>
      </div>

      <StepIndicator currentStep={step} />

      {/* ================================================================ */}
      {/* STEP 1: Select Lead                                                */}
      {/* ================================================================ */}
      {step === 1 && (
        <div className="flex flex-col gap-4">
          {/* Search */}
          <div className="relative">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              placeholder="Search leads..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-4 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Leads list */}
          {leadsLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-xl border border-gray-200 bg-white p-4">
                  <div className="mb-2 h-5 w-32 rounded bg-gray-200" />
                  <div className="h-4 w-48 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-white px-4 py-12 text-center">
              <p className="text-sm text-gray-500">
                {leads.length === 0
                  ? "Add leads first from the Leads tab"
                  : "No matching leads found"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredLeads.map((lead) => (
                <button
                  key={lead.id}
                  onClick={() => setSelectedLead(lead)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selectedLead?.id === lead.id
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-base font-semibold text-gray-900">
                      {lead.homeowner_name || "Unknown"}
                    </p>
                    <StatusBadge status={lead.status} />
                  </div>
                  <p className="mt-0.5 truncate text-sm text-gray-500">
                    {lead.address}
                  </p>
                </button>
              ))}
            </div>
          )}

          {/* Next button */}
          <button
            onClick={() => setStep(2)}
            disabled={!canGoNextStep1}
            className={`flex h-12 w-full items-center justify-center rounded-xl text-base font-semibold shadow-sm ${
              canGoNextStep1
                ? "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800"
                : "cursor-not-allowed bg-gray-200 text-gray-400"
            }`}
          >
            Next: Pick Date & Time
          </button>
        </div>
      )}

      {/* ================================================================ */}
      {/* STEP 2: Select Date & Time                                         */}
      {/* ================================================================ */}
      {step === 2 && (
        <div className="flex flex-col gap-4">
          {/* Selected lead summary */}
          {selectedLead && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
              <p className="text-xs font-medium text-gray-400">LEAD</p>
              <p className="text-sm font-semibold text-gray-900">
                {selectedLead.homeowner_name || "Unknown"}
              </p>
              <p className="text-xs text-gray-500">{selectedLead.address}</p>
            </div>
          )}

          {/* Month picker */}
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <button onClick={goToPrevMonth} className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <span className="text-sm font-semibold text-gray-900">
                {MONTHS[calMonth - 1]} {calYear}
              </span>
              <button onClick={goToNextMonth} className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="m9 18 6-6-6-6" /></svg>
              </button>
            </div>

            {/* Weekday headers */}
            <div className="mb-1 grid grid-cols-7">
              {WEEKDAYS.map((d) => (
                <div key={d} className="flex h-6 items-center justify-center text-[10px] font-semibold text-gray-400">{d}</div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7">
              {calendarDays.map((cell, idx) => {
                if (cell.day === null) return <div key={`e-${idx}`} className="aspect-square" />;
                const d = cell.day;
                const todayFlag = isToday(calYear, calMonth, d);
                const selFlag = selectedDay === d;
                return (
                  <button
                    key={cell.dateStr}
                    onClick={() => setSelectedDay(d)}
                    className={`flex aspect-square items-center justify-center rounded-full text-sm font-medium transition-colors ${
                      selFlag
                        ? "bg-blue-600 text-white"
                        : todayFlag
                          ? "text-blue-600 font-bold"
                          : "text-gray-700 hover:bg-gray-100"
                    }`}
                    style={{ minWidth: "40px", minHeight: "40px" }}
                    aria-label={`${MONTHS[calMonth - 1]} ${d}`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time picker */}
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">
              {selectedDay
                ? `Pick a time for ${MONTHS[calMonth - 1]} ${selectedDay}`
                : "Select a date first"}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setSelectedTime(slot)}
                  disabled={selectedDay === null}
                  className={`flex h-12 items-center justify-center rounded-lg border text-sm font-medium transition-colors ${
                    selectedTime === slot
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  } ${selectedDay === null ? "cursor-not-allowed opacity-40" : ""}`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {/* Duration */}
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">Duration</p>
            <div className="flex gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  className={`flex h-12 flex-1 items-center justify-center rounded-lg border text-sm font-medium transition-colors ${
                    duration === d
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {d} min
                </button>
              ))}
            </div>
          </div>

          {/* Selected summary */}
          {selectedDay && selectedTime && (
            <div className="rounded-lg bg-blue-50 p-3 text-center">
              <p className="text-sm font-medium text-blue-700">
                {summaryDate} &middot; {duration} min
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="flex h-12 flex-1 items-center justify-center rounded-xl border border-gray-300 bg-white text-base font-semibold text-gray-700 hover:bg-gray-50"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              disabled={!canGoNextStep2}
              className={`flex h-12 flex-1 items-center justify-center rounded-xl text-base font-semibold shadow-sm ${
                canGoNextStep2
                  ? "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800"
                  : "cursor-not-allowed bg-gray-200 text-gray-400"
              }`}
            >
              Next: Confirm
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* STEP 3: Confirm                                                    */}
      {/* ================================================================ */}
      {step === 3 && selectedLead && summaryDate && (
        <div className="flex flex-col gap-4">
          {/* Summary card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="mb-4 text-base font-semibold text-gray-900">
              Appointment Summary
            </h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-blue-600">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
                <div>
                  <p className="text-base font-semibold text-gray-900">
                    {selectedLead.homeowner_name || "Unknown"}
                  </p>
                  <p className="text-sm text-gray-500">{selectedLead.address}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-blue-600">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>
                <div>
                  <p className="text-base font-semibold text-gray-900">{summaryDate}</p>
                  <p className="text-sm text-gray-500">{duration} minutes</p>
                </div>
              </div>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3">
            <button
              onClick={() => setStep(2)}
              className="flex h-12 flex-1 items-center justify-center rounded-xl border border-gray-300 bg-white text-base font-semibold text-gray-700 hover:bg-gray-50"
            >
              Back
            </button>
            <button
              onClick={handleBook}
              disabled={booking}
              className={`flex h-12 flex-1 items-center justify-center rounded-xl text-base font-semibold shadow-sm ${
                booking
                  ? "cursor-not-allowed bg-blue-400 text-white"
                  : "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800"
              }`}
            >
              {booking ? "Booking..." : "Book Appointment"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
