import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { CircleQuestionMark } from 'lucide-react';
import type { UserConstraints } from '../types';
import {
  deleteSavedTrip,
  getSavedTrips,
  subscribeSavedTripsChanged,
  type SavedTrip,
} from '../utils/savedTrips';
import HelpSheetModal from './HelpSheetModal';
import SavedTripsModal from './SavedTripsModal';

interface AppHeaderNavProps {
  inputs: UserConstraints;
  defaults: UserConstraints;
}

export function formatMyTripChipLabel(count: number): string {
  return count > 0 ? `My Trip (${count})` : 'My Trip';
}

/**
 * Resolve the Destinations header link href: hides on "/" when no custom or saved plan inputs exist,
 * and otherwise preserves active URL/constraint query parameters so Results matches the active trip window.
 */
export function resolveDestinationsHref(options: {
  pathname: string;
  search: string;
  inputs: UserConstraints;
  defaults: UserConstraints;
}): string | null {
  const { pathname, search, inputs, defaults } = options;
  const searchParams = new URLSearchParams(search);
  const urlHasDates = Boolean(searchParams.get('dep') && searchParams.get('ret'));
  const inputsCustomized =
    inputs.departureDateTime !== defaults.departureDateTime ||
    inputs.returnDeadlineDateTime !== defaults.returnDeadlineDateTime ||
    inputs.partySize !== defaults.partySize ||
    inputs.perPersonBudgetINR !== defaults.perPersonBudgetINR ||
    inputs.pace !== defaults.pace;

  if (pathname === '/' && !urlHasDates && !inputsCustomized) {
    return null;
  }

  const outParams = new URLSearchParams();
  if (urlHasDates) {
    outParams.set('dep', searchParams.get('dep')!);
    outParams.set('ret', searchParams.get('ret')!);
    const party = searchParams.get('party');
    const pace = searchParams.get('pace');
    const budget = searchParams.get('budget');
    if (party) outParams.set('party', party);
    if (pace) outParams.set('pace', pace);
    if (budget) outParams.set('budget', budget);
  } else {
    outParams.set('dep', inputs.departureDateTime);
    outParams.set('ret', inputs.returnDeadlineDateTime);
    outParams.set('party', String(inputs.partySize));
    outParams.set('pace', inputs.pace);
    outParams.set('budget', String(inputs.perPersonBudgetINR));
  }

  return `/compare?${outParams.toString()}`;
}

export default function AppHeaderNav({ inputs, defaults }: AppHeaderNavProps) {
  const location = useLocation();
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>(() => getSavedTrips());
  const [activeModal, setActiveModal] = useState<'mytrip' | 'help' | null>(null);

  useEffect(() => {
    setSavedTrips(getSavedTrips());
    return subscribeSavedTripsChanged(() => {
      setSavedTrips(getSavedTrips());
    });
  }, [location.key]);

  const handleOpenTrips = () => {
    setSavedTrips(getSavedTrips());
    setActiveModal(prev => (prev === 'mytrip' ? null : 'mytrip'));
  };

  const handleDeleteTrip = (id: string) => {
    setSavedTrips(deleteSavedTrip(id));
  };

  const destinationsHref = resolveDestinationsHref({
    pathname: location.pathname,
    search: location.search,
    inputs,
    defaults,
  });

  const savedCount = savedTrips.length;

  return (
    <>
      <nav aria-label="Header navigation" className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {destinationsHref && (
          <Link
            to={destinationsHref}
            aria-current={location.pathname === '/compare' ? 'page' : undefined}
            className="inline-flex min-h-[44px] items-center px-1.5 type-label font-semibold text-ink hover:text-brand-strong whitespace-nowrap transition-colors"
          >
            Destinations
          </Link>
        )}

        <button
          type="button"
          onClick={handleOpenTrips}
          aria-haspopup="dialog"
          aria-expanded={activeModal === 'mytrip'}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border-strong bg-white px-3 py-1.5 type-label font-semibold text-ink hover:bg-surface-peach whitespace-nowrap transition-colors cursor-pointer"
        >
          <span>My Trip</span>
          {savedCount > 0 && (
            <>
              {' '}
              <span className="ml-1 type-num text-brand-strong">({savedCount})</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveModal(prev => (prev === 'help' ? null : 'help'))}
          aria-label="Help and guide"
          aria-haspopup="dialog"
          aria-expanded={activeModal === 'help'}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border-strong bg-white text-ink hover:bg-surface-peach transition-colors cursor-pointer shrink-0"
        >
          <CircleQuestionMark className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </nav>

      <SavedTripsModal
        open={activeModal === 'mytrip'}
        savedTrips={savedTrips}
        onClose={() => setActiveModal(null)}
        onDelete={handleDeleteTrip}
      />

      <HelpSheetModal
        open={activeModal === 'help'}
        onClose={() => setActiveModal(null)}
      />
    </>
  );
}
