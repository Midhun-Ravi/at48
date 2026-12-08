import { useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router';
import type { UserConstraints } from './types';
import HomeScreen from './screens/HomeScreen';
import InputScreen from './screens/InputScreen';
import CompareScreen from './screens/CompareScreen';
import ScheduleScreen from './screens/ScheduleScreen';
import ReviewScreen from './screens/ReviewScreen';
import PrototypeV2Screen from './prototype/PrototypeV2Screen';
import BottomNav from './components/BottomNav';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';
import TactileButton from './components/ui/TactileButton';

function upcomingWeekend(): [string, string] {
  const nowIST = new Date(Date.now() + 330 * 60_000);
  const dayUTC = nowIST.getUTCDay();
  let daysAhead = (6 - dayUTC + 7) % 7;
  if (dayUTC === 6 && nowIST.getUTCHours() >= 8) daysAhead = 7;
  const saturday = new Date(nowIST.getTime() + daysAhead * 86_400_000);
  const sunday = new Date(saturday.getTime() + 86_400_000);
  return [
    saturday.toISOString().slice(0, 10) + 'T08:00',
    sunday.toISOString().slice(0, 10) + 'T20:30',
  ];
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

  return (
    <div className="min-h-screen bg-surface-cream text-ink flex flex-col font-sans selection:bg-brand-strong selection:text-white">
      <ScrollToTop />
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-3 sm:px-4 py-3 sm:py-3.5">
          <Link
            to="/"
            className="relative flex items-center gap-2.5 sm:gap-3 group after:content-[''] after:absolute after:-inset-y-1.5 after:inset-x-0 after:min-h-[44px]"
          >
            <img
              src="/images/at48-logo.png"
              alt="@48 Logo"
              className="h-9 w-9 rounded-xl object-cover border border-border shadow-xs group-hover:scale-105 transition-transform"
            />
            <div className="flex flex-col">
              <span className="text-xl font-black tracking-tight leading-none text-ink">
                @48
              </span>
              <span className="text-xs text-muted font-medium hidden sm:inline mt-0.5">
                Road trips, without the guesswork.
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-4">
            <Link
              to="/compare"
              className="text-xs font-semibold text-ink hover:text-brand-strong transition-colors hidden sm:inline"
            >
              Destinations
            </Link>
            <a
              href="/#how-it-works"
              className="text-xs font-semibold text-ink hover:text-brand-strong transition-colors hidden sm:inline"
            >
              How It Works
            </a>
            <TactileButton
              variant="primary"
              size="sm"
              touchTarget="compact-44"
              to="/plan"
              className="!px-3 !py-1.5 text-xs"
            >
              Plan a Trip
            </TactileButton>
          </div>
        </div>
      </header>

      {/* Main Content Area (pb-28 reserves space for floating bottom navigation) */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 sm:px-4 py-6 sm:py-8 pb-28 overflow-x-clip">
        <ErrorBoundary resetKey={location.pathname + location.search}>
        <Routes>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/plan" element={<InputScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/compare" element={<CompareScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/schedule/:id" element={<ScheduleScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/review/:id" element={<ReviewScreen inputs={inputs} setInputs={setInputs} />} />
          <Route path="/prototype/v2" element={<PrototypeV2Screen />} />
          <Route
            path="*"
            element={
              <div className="rounded-2xl border border-border bg-white p-8 text-center space-y-3 shadow-sm">
                <p className="text-base font-bold text-ink">Page not found.</p>
                <Link to="/plan" className="inline-block text-sm font-semibold text-brand-strong hover:underline">
                  Return to planning
                </Link>
              </div>
            }
          />
        </Routes>
        </ErrorBoundary>
      </main>

      {/* Desktop Accessible Footer */}
      <footer className="mx-auto w-full max-w-5xl px-4 pb-20 pt-4 text-center text-xs text-muted border-t border-border hidden md:block">
        <p>
          @48 provides deterministic planning estimates from MG Road, Bengaluru. Always verify live highway conditions and attraction rules.
        </p>
      </footer>

      {/* Floating Rounded Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
