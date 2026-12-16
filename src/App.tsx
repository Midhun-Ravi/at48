import { useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import type { UserConstraints } from './types';
import InputScreen from './screens/InputScreen';
import CompareScreen from './screens/CompareScreen';
import ScheduleScreen from './screens/ScheduleScreen';
import ReviewScreen from './screens/ReviewScreen';
import BottomNav from './components/BottomNav';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';

export function upcomingWeekend(nowMs = Date.now(), offsetWeeks = 0): [string, string] {
  const nowIST = new Date(nowMs + 330 * 60_000);
  const dayUTC = nowIST.getUTCDay();
  let daysAhead = (6 - dayUTC + 7) % 7;
  if (dayUTC === 6 && nowIST.getUTCHours() >= 8) daysAhead = 7;
  daysAhead += offsetWeeks * 7;
  const saturday = new Date(nowIST.getTime() + daysAhead * 86_400_000);
  const sunday = new Date(saturday.getTime() + 86_400_000);
  return [
    saturday.toISOString().slice(0, 10) + 'T08:00',
    sunday.toISOString().slice(0, 10) + 'T20:30',
  ];
}

function PlanRedirect() {
  const loc = useLocation();
  return <Navigate to={{ pathname: '/', search: loc.search }} replace />;
}

const [departureDateTime, returnDeadlineDateTime] = upcomingWeekend();
const DEFAULTS: UserConstraints = {
  departureDateTime,
  returnDeadlineDateTime,
  pace: 'balanced',
  perPersonBudgetINR: 6000,
  partySize: 2,
  drivingAdjustmentMinutes: 0,
  simulateDelayMinutes: 0,
  disabledActivityIds: [],
  selectedPitstopIds: [],
  organizerName: '',
  planningMode: 'group',
  destinationAdjustments: {},
};

export default function App() {
  const [inputs, setInputs] = useState<UserConstraints>(DEFAULTS);
  const location = useLocation();
  const isScheduleRoute = location.pathname.startsWith('/schedule/');

  return (
    <div className="min-h-screen bg-surface-cream text-ink flex flex-col font-sans selection:bg-brand-strong selection:text-white">
      <ScrollToTop />
      {/* Sticky Top Header (shares --app-header-h with Trip mobile stage) */}
      <header className="sticky top-0 z-40 h-[var(--app-header-h)] border-b border-border bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-3 sm:px-4">
          <Link
            to="/"
            className="flex min-h-[44px] items-center gap-2.5 sm:gap-3 group"
          >
            <img
              src="/images/at48-logo.png"
              alt="@48 Logo"
              className="h-9 w-9 rounded-xl object-cover border border-border shadow-xs group-hover:scale-105 transition-transform"
            />
            <div className="flex flex-col">
              <span className="type-label text-muted font-medium hidden sm:inline">
                Road trips, without the guesswork.
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-4">
            <Link
              to="/compare"
              className="inline-flex min-h-[44px] items-center type-label font-semibold text-ink hover:text-brand-strong transition-colors hidden sm:inline-flex"
            >
              Destinations
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area (Trip stage is full-bleed edge-to-edge below < lg:; other screens clear BottomNav) */}
      <main
        className={
          isScheduleRoute
            ? 'mx-auto w-full max-w-5xl flex-1 px-0 py-0 pb-0 lg:px-4 lg:pt-4 lg:pb-0 overflow-x-clip'
            : 'mx-auto w-full max-w-5xl flex-1 px-3 sm:px-4 pt-6 sm:pt-8 pb-bottom-nav md:pb-8 overflow-x-clip'
        }
      >
        <ErrorBoundary resetKey={location.pathname + location.search}>
        <Routes>
          <Route path="/" element={<InputScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/plan" element={<PlanRedirect />} />
          <Route path="/compare" element={<CompareScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/schedule/:id" element={<ScheduleScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/review/:id" element={<ReviewScreen inputs={inputs} setInputs={setInputs} />} />
          <Route
            path="*"
            element={
              <div className="rounded-2xl border border-border bg-white p-8 text-center space-y-3 shadow-sm">
                <p className="type-title text-ink">Page not found.</p>
                <Link to="/" className="inline-block type-body font-semibold text-brand-strong hover:underline">
                  Return to planning
                </Link>
              </div>
            }
          />
        </Routes>
        </ErrorBoundary>
      </main>

      {/* Desktop Accessible Footer */}
      <footer
        className={`mx-auto w-full max-w-5xl px-4 pb-24 pt-4 text-center text-xs text-muted border-t border-border ${
          isScheduleRoute ? 'hidden' : 'hidden md:block'
        }`}
      >
        <p>
          @48 provides deterministic planning estimates from MG Road, Bengaluru. Always verify live highway conditions and attraction rules.
        </p>
      </footer>

      {/* Floating Rounded Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
