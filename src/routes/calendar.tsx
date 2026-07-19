import { createFileRoute, Link, Outlet, useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import {
  getAppointmentsForDate,
  getAppointmentsForMonth,
  type AppointmentWithLead,
} from "~/services/appointments";

export const Route = createFileRoute("/calendar")({
  component: CalendarPage,
  validateSearch: (params: Record<string, string>) => ({
    date: params.date ?? "",
  }),
});

// ---------------------------------------------------------------------------
// Status badge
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
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Date helpers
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

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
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
// Page component
// ---------------------------------------------------------------------------

function CalendarPage() {
  const location = useLocation();
  const search = useSearch({ from: "/calendar" });

  // If a child route is active, render the child (Outlet) instead of the calendar
  const isChildRoute = location.pathname !== "/calendar" && location.pathname !== "/calendar/";
  if (isChildRoute) {
    return (
      <div className="flex flex-col">
        <Outlet />
      </div>
    );
  }

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(
    search.date || toDateString(now.getFullYear(), now.getMonth() + 1, now.getDate())
  );

  const [monthAppts, setMonthAppts] = useState<AppointmentWithLead[]>([]);
  const [dayAppts, setDayAppts] = useState<AppointmentWithLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [dayLoading, setDayLoading] = useState(false);

  // Parse selectedDate into parts for highlighting
  const selParts = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    return { year: y, month: m, day: d };
  }, [selectedDate]);

  // Fetch month appointments
  const fetchMonth = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAppointmentsForMonth({
        year: viewYear,
        month: viewMonth,
      });
      setMonthAppts(result);
    } catch {
      // Silently fail — calendar still renders
    } finally {
      setLoading(false);
    }
  }, [viewYear, viewMonth]);

  // Fetch day appointments
  const fetchDay = useCallback(async (date: string) => {
    setDayLoading(true);
    try {
      const result = await getAppointmentsForDate({ data: date });
      setDayAppts(result);
    } catch {
      setDayAppts([]);
    } finally {
      setDayLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonth();
  }, [fetchMonth]);

  useEffect(() => {
    fetchDay(selectedDate);
  }, [selectedDate, fetchDay]);

  // Navigation
  const goToPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear(viewYear - 1);
      setViewMonth(12);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const goToNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear(viewYear + 1);
      setViewMonth(1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const goToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth() + 1);
    const todayStr = toDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
    setSelectedDate(todayStr);
  };

  // Build calendar grid
  const daysInSelectedMonth = daysInMonth(viewYear, viewMonth);
  const startDay = startDayOfWeek(viewYear, viewMonth);

  // Map dates that have appointments
  const datesWithAppts = useMemo(() => {
    const set = new Set<string>();
    for (const a of monthAppts) {
      const d = new Date(a.scheduled_at);
      const ds = toDateString(d.getFullYear(), d.getMonth() + 1, d.getDate());
      set.add(ds);
    }
    return set;
  }, [monthAppts]);

  const calendarDays: Array<{ day: number | null; dateStr: string | null }> = [];
  for (let i = 0; i < startDay; i++) {
    calendarDays.push({ day: null, dateStr: null });
  }
  for (let d = 1; d <= daysInSelectedMonth; d++) {
    calendarDays.push({
      day: d,
      dateStr: toDateString(viewYear, viewMonth, d),
    });
  }

  const handleDayTap = (dateStr: string) => {
    setSelectedDate(dateStr);
  };

  const selectedDateDisplay = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  }, [selectedDate]);

  return (
    <div className="flex flex-col">
      {/* Calendar section */}
      <div className="bg-white px-4 pb-3 pt-4 shadow-sm">
        {/* Month header */}
        <div className="mb-3 flex items-center justify-between">
          <button
            onClick={goToPrevMonth}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 active:bg-gray-200"
            aria-label="Previous month"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <div className="text-center">
            <h2 className="text-lg font-bold text-gray-900">
              {MONTHS[viewMonth - 1]} {viewYear}
            </h2>
            <button
              onClick={goToToday}
              className="mt-0.5 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Today
            </button>
          </div>
          <button
            onClick={goToNextMonth}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 active:bg-gray-200"
            aria-label="Next month"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        {/* Weekday headers */}
        <div className="mb-1 grid grid-cols-7">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="flex h-8 items-center justify-center text-xs font-semibold text-gray-400"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7">
          {calendarDays.map((cell, idx) => {
            if (cell.day === null) {
              return <div key={`empty-${idx}`} className="aspect-square" />;
            }

            const d = cell.day;
            const dateStr = cell.dateStr!;
            const isTodayDate = isToday(viewYear, viewMonth, d);
            const isSelected =
              selParts.year === viewYear &&
              selParts.month === viewMonth &&
              selParts.day === d;
            const hasAppt = datesWithAppts.has(dateStr);

            return (
              <button
                key={dateStr}
                onClick={() => handleDayTap(dateStr)}
                className={`relative flex aspect-square items-center justify-center rounded-full text-sm font-medium transition-colors
                  ${isSelected ? "bg-blue-600 text-white" : "hover:bg-gray-100 active:bg-gray-200"}
                  ${isTodayDate && !isSelected ? "text-blue-600" : isSelected ? "text-white" : "text-gray-700"}
                `}
                style={{ minWidth: "40px", minHeight: "40px" }}
                aria-label={`${MONTHS[viewMonth - 1]} ${d}`}
              >
                <span className={isTodayDate && !isSelected ? "font-bold" : ""}>
                  {d}
                </span>
                {/* Blue dot indicator for appointments */}
                {hasAppt && !isSelected && (
                  <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-blue-500" />
                )}
                {hasAppt && isSelected && (
                  <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Appointments list for selected day */}
      <div className="flex-1 px-4 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">
            {dayLoading ? (
              <span className="text-gray-400">Loading...</span>
            ) : dayAppts.length === 0 ? (
              "No appointments"
            ) : (
              `Appointments for ${selectedDateDisplay}`
            )}
          </h3>
          <span className="text-sm text-gray-400">
            {dayAppts.length > 0 ? `${dayAppts.length} total` : ""}
          </span>
        </div>

        {dayLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-2 h-5 w-20 rounded bg-gray-200" />
                <div className="mb-2 h-4 w-40 rounded bg-gray-100" />
                <div className="h-4 w-32 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : dayAppts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-white px-4 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 text-gray-400">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <p className="text-sm text-gray-500">No appointments on this day</p>
            <p className="mt-1 text-xs text-gray-400">
              Tap &ldquo;Book Appointment&rdquo; to schedule one
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {dayAppts.map((appt) => (
              <Link
                key={appt.id}
                to="/calendar/$id"
                params={{ id: String(appt.id) }}
                className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 hover:bg-gray-50 active:bg-gray-100"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-blue-50">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-blue-600">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-900">
                      {formatTime(appt.scheduled_at)}
                    </p>
                    <StatusBadge status={appt.status} />
                  </div>
                  <p className="mt-0.5 truncate text-sm text-gray-700">
                    {appt.lead?.homeowner_name || "Unknown"}
                  </p>
                  <p className="truncate text-xs text-gray-400">
                    {appt.lead?.address
                      ? appt.lead.address.split(",")[0].trim()
                      : "No address"}
                  </p>
                </div>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-2 h-5 w-5 flex-shrink-0 text-gray-300">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Book Appointment button */}
      <div className="sticky bottom-16 bg-gray-50 px-4 py-3">
        <Link
          to="/calendar/book"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Book Appointment
        </Link>
      </div>
    </div>
  );
}
