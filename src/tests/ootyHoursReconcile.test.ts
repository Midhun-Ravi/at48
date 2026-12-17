import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/ui/Modal', () => ({
  default: ({ open, children }: { open: boolean; children: unknown }) => (open ? children : null),
}));

import { getDestination } from '../data/destinations';
import { OOTY_ATTRACTIONS } from '../data/ootyData';
import { evaluateFeasibility } from '../engine/scheduler';
import OotyCuratedPlacePicker from '../components/trip/OotyCuratedPlacePicker';
import VisitEditorModal from '../components/trip/VisitEditorModal';
import type { UserConstraints } from '../types';

function makeConstraintsForDay(days: 1 | 2 | 3 | 4): UserConstraints {
  const endByDays: Record<1 | 2 | 3 | 4, string> = {
    1: '2026-12-12',
    2: '2026-12-13',
    3: '2026-12-14',
    4: '2026-12-15',
  };
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: `${endByDays[days]}T20:30`,
    pace: 'balanced',
    perPersonBudgetINR: 25000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };
}

describe('Ooty reconciled default-stop hours & unified single unconfirmed-hours line (Commit 2)', () => {
  it('stores reconciled Botanical (08:00-18:30) and wider Doddabetta (08:00-18:00) hours in destinations.ts as assumptions', () => {
    const ooty = getDestination('ooty')!;
    const botanical = ooty.activities.find(a => a.id === 'ooty-botanical')!;
    const doddabetta = ooty.activities.find(a => a.id === 'ooty-doddabetta')!;

    expect(botanical.openTime).toBe('08:00');
    expect(botanical.closeTime).toBe('18:30');
    expect(botanical.openingHoursEvidence.level).toBe('assumption');

    expect(doddabetta.openTime).toBe('08:00');
    expect(doddabetta.closeTime).toBe('18:00');
    expect(doddabetta.openingHoursEvidence.level).toBe('assumption');
  });

  it('renders VisitEditorModal curated dropdown with 8:00 am-6:30 pm and 8:00 am-6:00 pm, and suppresses redundant plain hours line for Doddabetta & Avalanche', () => {
    const ooty = getDestination('ooty')!;
    const modalHtml = renderToStaticMarkup(
      createElement(VisitEditorModal, {
        open: true,
        editorMode: 'schedule_free',
        dest: ooty,
        selectedFreeWindowInfo: { start: '11:00', end: '14:00', mins: 180 },
        editorActivityType: 'curated',
        setEditorActivityType: () => {},
        editorActivityId: 'ooty-doddabetta',
        setEditorActivityId: () => {},
        editorName: '',
        setEditorName: () => {},
        editorVisitStartTime: '11:00',
        setEditorVisitStartTime: () => {},
        editorDurationMinutes: 90,
        setEditorDurationMinutes: () => {},
        editorTransferMinutes: 45,
        setEditorTransferMinutes: () => {},
        visitSchedulingPreview: null,
        onClose: () => {},
        onConfirm: () => {},
      })
    );

    expect(modalHtml).toContain('Government Botanical Garden (8:00 am–6:30 pm)');
    expect(modalHtml).toContain('Doddabetta Peak Viewpoint (8:00 am–6:00 pm)');
    expect(modalHtml).toContain(
      'Hours not confirmed: Google lists 8:00 am to 5:00 pm, while travel blogs say 7:00 am to 6:00 pm (seen Dec 2026, check locally)'
    );
    expect(modalHtml).not.toContain('Usually 8:00 am to 5:00 pm, seen Dec 2026, check locally');

    const pickerHtml = renderToStaticMarkup(
      createElement(OotyCuratedPlacePicker, {
        currentActiveDay: 2,
        maxFreeWindowMinutes: 400,
        existingCustomActivities: [],
        onAddCuratedStop: () => {},
      })
    );
    expect(pickerHtml).toContain(
      'Hours not confirmed: Eco Tourism office lists 9:30 am to 5:00 pm, about 2 km from the lake (seen Dec 2026, check locally)'
    );
    expect(pickerHtml).not.toContain(
      OOTY_ATTRACTIONS.find(a => a.id === 'ooty-avalanche')!.hours.displayText
    );
  });

  it('keeps 1-to-4 day default Ooty engine schedules unchanged after hours reconciliation', () => {
    const ooty = getDestination('ooty')!;

    const r1 = evaluateFeasibility(ooty, makeConstraintsForDay(1));
    expect(r1.rating).toBe('Not Recommended');
    expect(r1.destinationSlackMinutes).toBe(0);
    expect(r1.returnDeadlineMarginMinutes).toBe(-186);

    const r2 = evaluateFeasibility(ooty, makeConstraintsForDay(2));
    expect(r2.rating).toBe('Comfortable');
    expect(r2.destinationSlackMinutes).toBe(264);
    expect(r2.returnDeadlineMarginMinutes).toBe(120);
    expect(r2.timeline.filter(t => t.category === 'ACTIVITY').map(t => [t.activityId, t.startTime, t.endTime])).toEqual([
      ['ooty-botanical', '2026-12-13T08:15', '2026-12-13T10:15'],
    ]);

    const r3 = evaluateFeasibility(ooty, makeConstraintsForDay(3));
    expect(r3.rating).toBe('Comfortable');
    expect(r3.destinationSlackMinutes).toBe(879);
    expect(r3.returnDeadlineMarginMinutes).toBe(120);
    expect(r3.timeline.filter(t => t.category === 'ACTIVITY').map(t => [t.activityId, t.startTime, t.endTime])).toEqual([
      ['ooty-botanical', '2026-12-13T08:15', '2026-12-13T10:15'],
      ['ooty-doddabetta', '2026-12-13T11:00', '2026-12-13T12:30'],
    ]);

    const r4 = evaluateFeasibility(ooty, makeConstraintsForDay(4));
    expect(r4.rating).toBe('Comfortable');
    expect(r4.destinationSlackMinutes).toBe(1629);
    expect(r4.returnDeadlineMarginMinutes).toBe(120);
  });
});
